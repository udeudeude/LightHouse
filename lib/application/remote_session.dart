import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:cryptography/cryptography.dart';
import 'package:flutter/foundation.dart';
import 'package:mqtt_client/mqtt_client.dart';

import '../platform/remote_mqtt.dart';
import 'remote_transport.dart';

enum RemoteRole {
  display,
  controller;

  RemoteRole get other =>
      this == RemoteRole.display ? RemoteRole.controller : RemoteRole.display;

  String get label =>
      this == RemoteRole.display ? 'Table Display' : 'Controller';
}

class RemoteLaunch {
  const RemoteLaunch({
    required this.roomId,
    required this.keyBytes,
    required this.role,
  });

  static const roomParameter = 'lhRoom';
  static const keyParameter = 'lhKey';
  static const roleParameter = 'lhRole';

  final String roomId;
  final List<int> keyBytes;
  final RemoteRole role;

  static RemoteLaunch? fromUri(Uri uri) {
    final fragmentParameters = _fragmentParameters(uri);
    final room =
        fragmentParameters[roomParameter] ?? uri.queryParameters[roomParameter];
    final encodedKey =
        fragmentParameters[keyParameter] ?? uri.queryParameters[keyParameter];
    final roleName =
        fragmentParameters[roleParameter] ?? uri.queryParameters[roleParameter];
    if (room == null || encodedKey == null || roleName == null) return null;
    final role = RemoteRole.values
        .where((value) => value.name == roleName)
        .firstOrNull;
    if (role == null) return null;
    try {
      final key = base64Url.decode(_paddedBase64(encodedKey));
      if (key.length != 32 || room.length < 12) return null;
      return RemoteLaunch(roomId: room, keyBytes: key, role: role);
    } on FormatException {
      return null;
    }
  }

  static Map<String, String> _fragmentParameters(Uri uri) {
    if (uri.fragment.isEmpty) return const {};
    try {
      return Uri.splitQueryString(uri.fragment);
    } on FormatException {
      return const {};
    }
  }

  static String _paddedBase64(String value) {
    final remainder = value.length % 4;
    if (remainder == 0) return value;
    return value + ('=' * (4 - remainder));
  }
}

class RemoteAppMessage {
  const RemoteAppMessage(this.kind, this.payload, {this.senderId});

  final String kind;
  final Map<String, Object?> payload;
  final String? senderId;
}

enum RemoteConnectionPhase {
  disconnected,
  connecting,
  waiting,
  connected,
  failed,
}

class RemoteSession extends ChangeNotifier {
  RemoteSession._({
    required this.roomId,
    required List<int> keyBytes,
    required this.role,
    required this.isCreator,
    this.pairingCode,
  }) : _keyBytes = List<int>.unmodifiable(keyBytes),
       _clientId = _newToken(9) {
    _transportRouter = RemoteTransportRouter([
      CallbackRemoteAppTransport(
        kind: RemoteTransportKind.encryptedRelay,
        label: 'Encrypted relay',
        isAvailable: () => _mqttConnected,
        sender: _sendRelayTransport,
      ),
    ]);
  }

  static const int pairingCodeLength = 6;
  static const String _pairingAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  static String generatePairingCode() => List<String>.generate(
    pairingCodeLength,
    (_) => _pairingAlphabet[_random.nextInt(_pairingAlphabet.length)],
  ).join();

  static final Pbkdf2 _pairingCodeKdf = Pbkdf2(
    macAlgorithm: Hmac.sha256(),
    iterations: 100000,
    bits: 384,
  );

  static String normalizePairingCode(String value) =>
      value.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');

  static bool isValidPairingCode(String value) =>
      normalizePairingCode(value).length == pairingCodeLength;

  static Future<RemoteSession> fromPairingCode(
    String code,
    RemoteRole role,
  ) async {
    final normalized = normalizePairingCode(code);
    if (normalized.length != pairingCodeLength) {
      throw ArgumentError.value(
        code,
        'code',
        'Pairing codes must contain exactly $pairingCodeLength letters or digits.',
      );
    }
    final derived = await _pairingCodeKdf.deriveKeyFromPassword(
      password: normalized,
      nonce: utf8.encode('LightHouse Remote pairing code v1'),
    );
    final bytes = await derived.extractBytes();
    final roomId = base64UrlEncode(bytes.sublist(0, 12)).replaceAll('=', '');
    return RemoteSession._(
      roomId: roomId,
      keyBytes: bytes.sublist(16, 48),
      role: role,
      // Manual-code pairing has no link opener to establish creator status.
      // The Table Display is the stable authority, so it initiates WebRTC.
      isCreator: role == RemoteRole.display,
      pairingCode: normalized,
    );
  }

  factory RemoteSession.fromLaunch(RemoteLaunch launch) => RemoteSession._(
    roomId: launch.roomId,
    keyBytes: launch.keyBytes,
    role: launch.role,
    isCreator: false,
    pairingCode: null,
  );

  static final math.Random _random = math.Random.secure();
  static final AesGcm _cipher = AesGcm.with256bits();

  final String roomId;
  final List<int> _keyBytes;
  final String _clientId;
  final bool isCreator;
  final String? pairingCode;
  final StreamController<RemoteAppMessage> _messages =
      StreamController<RemoteAppMessage>.broadcast();
  late final RemoteTransportRouter _transportRouter;

  RemoteRole role;
  RemoteConnectionPhase phase = RemoteConnectionPhase.disconnected;
  String? errorMessage;
  bool peerSeen = false;
  bool directConnected = false;
  bool multipleControllers = false;

  MqttClient? _mqtt;
  StreamSubscription<List<MqttReceivedMessage<MqttMessage?>>>?
  _mqttSubscription;
  bool _closed = false;
  int _signalSequence = 0;
  Future<void>? _relayConnectFuture;
  Timer? _pairingAnnouncementTimer;
  final Set<String> _knownControllerIds = <String>{};

  Stream<RemoteAppMessage> get messages => _messages.stream;
  String get clientId => _clientId;
  int get controllerCount => role == RemoteRole.display
      ? _knownControllerIds.length
      : (multipleControllers ? 2 : (peerSeen ? 1 : 0));

  String get transportLabel {
    if (multipleControllers && _mqttConnected) {
      if (role == RemoteRole.display) {
        return 'Encrypted relay · ${controllerCount} controllers';
      }
      return 'Encrypted relay · multiple controllers';
    }
    final preferred = _transportRouter.preferredAvailable;
    if (preferred?.kind == RemoteTransportKind.direct) return preferred!.label;
    if (peerSeen && preferred?.kind == RemoteTransportKind.encryptedRelay) {
      return preferred!.label;
    }
    if (_mqttConnected) return 'Waiting for peer';
    if (phase == RemoteConnectionPhase.connecting) return 'Connecting';
    return 'Offline';
  }

  bool get _mqttConnected =>
      _mqtt?.connectionStatus?.state == MqttConnectionState.connected;

  String get _topic => 'lighthouse/remote/v1/$roomId';

  Future<void> connect() {
    if (_closed || directConnected || _mqttConnected) {
      return Future<void>.value();
    }
    final pending = _relayConnectFuture;
    if (pending != null) return pending;
    final future = _connectRelay();
    _relayConnectFuture = future;
    return future.whenComplete(() {
      if (identical(_relayConnectFuture, future)) {
        _relayConnectFuture = null;
      }
    });
  }

  Future<void> _connectRelay() async {
    if (_closed || directConnected || _mqttConnected) return;
    phase = RemoteConnectionPhase.connecting;
    errorMessage = null;
    notifyListeners();

    final client = createRemoteMqttClient('lh-${_clientId.substring(0, 9)}');
    _mqtt = client;
    client
      ..logging(on: false)
      ..setProtocolV311()
      ..keepAlivePeriod = 20
      ..connectTimeoutPeriod = 6000
      ..autoReconnect = true
      ..resubscribeOnAutoReconnect = true;
    client.connectionMessage = MqttConnectMessage()
        .withClientIdentifier('lh-${_clientId.substring(0, 9)}')
        .startClean()
        .withWillQos(MqttQos.atMostOnce);
    client.onDisconnected = _handleMqttDisconnected;
    client.onAutoReconnected = () {
      if (_closed) return;
      phase = peerSeen
          ? RemoteConnectionPhase.connected
          : RemoteConnectionPhase.waiting;
      notifyListeners();
      if (!peerSeen) {
        _startPairingAnnouncements();
      }
      unawaited(_announceOnSignalChannel());
    };
    client.onSubscribed = (topic) {
      if (_closed || topic != _topic) return;
      if (!peerSeen) {
        _startPairingAnnouncements();
      }
      unawaited(_announceOnSignalChannel());
    };

    try {
      await client.connect();
    } on Object catch (error) {
      if (_closed) return;
      debugPrint('Remote pairing service connection failed: $error');
      phase = RemoteConnectionPhase.failed;
      errorMessage = 'Could not reach the pairing service.';
      notifyListeners();
      return;
    }

    if (!_mqttConnected) {
      phase = RemoteConnectionPhase.failed;
      errorMessage = 'Could not reach the pairing service.';
      notifyListeners();
      return;
    }

    client.subscribe(_topic, MqttQos.atLeastOnce);
    final updates = client.updates;
    if (updates != null) {
      _mqttSubscription = updates.listen((batch) {
        for (final received in batch) {
          final message = received.payload;
          if (message is! MqttPublishMessage) continue;
          final payload = MqttPublishPayload.bytesToStringAsString(
            message.payload.message,
          );
          unawaited(_handleEncryptedSignal(payload));
        }
      });
    }
    phase = RemoteConnectionPhase.waiting;
    notifyListeners();
    _startPairingAnnouncements();
    await _announceOnSignalChannel();
  }

  void _startPairingAnnouncements() {
    _pairingAnnouncementTimer?.cancel();
    if (_closed || peerSeen || !_mqttConnected) return;
    _pairingAnnouncementTimer = Timer.periodic(
      const Duration(milliseconds: 1400),
      (_) {
        if (_closed || peerSeen || !_mqttConnected) {
          _stopPairingAnnouncements();
          return;
        }
        unawaited(_announceOnSignalChannel());
      },
    );
  }

  void _stopPairingAnnouncements() {
    _pairingAnnouncementTimer?.cancel();
    _pairingAnnouncementTimer = null;
  }

  Future<void> _announceOnSignalChannel() async {
    final identity = {'role': role.name};
    await _publishSignal('presence', identity);
    if (!isCreator) await _publishSignal('join', identity);
    if (multipleControllers) {
      await _publishSignal('multi', identity);
    }
  }

  void _handleMqttDisconnected() {
    _stopPairingAnnouncements();
    if (_closed) return;
    if (!directConnected) {
      phase = RemoteConnectionPhase.disconnected;
    }
    notifyListeners();
  }

  Future<void> _rememberRelayPeer(
    String sender,
    Map<String, Object?> payload,
  ) async {
    final roleName = payload['role'];
    final peerRole = RemoteRole.values
        .where((value) => value.name == roleName)
        .firstOrNull;
    if (role != RemoteRole.display || peerRole != RemoteRole.controller) return;
    final added = _knownControllerIds.add(sender);
    if (added) notifyListeners();
    if (multipleControllers) {
      await _publishSignal('multi', {'role': role.name});
      return;
    }
    if (added && _knownControllerIds.length > 1) {
      await _enterMultipleControllerMode();
    }
  }

  Future<void> _enterMultipleControllerMode({bool announce = true}) async {
    if (multipleControllers || _closed) return;
    multipleControllers = true;

    if (!_mqttConnected) await connect();
    if (announce && _mqttConnected) {
      await _publishSignal('multi', {'role': role.name});
    }
    notifyListeners();
  }

  Future<void> _handleEncryptedSignal(String encoded) async {
    if (_closed) return;
    final envelope = await _decryptMap(encoded);
    if (envelope == null || envelope['sender'] == _clientId) return;
    final sender = envelope['sender'];
    final kind = envelope['kind'];
    final rawPayload = envelope['payload'];
    if (sender is! String || kind is! String || rawPayload is! Map) return;
    final payload = rawPayload.cast<String, Object?>();
    if (kind == 'presence' || kind == 'join') {
      final roleName = payload['role'];
      final peerRole = RemoteRole.values
          .where((value) => value.name == roleName)
          .firstOrNull;
      if (peerRole == role) {
        errorMessage =
            'Both devices chose the same role. Choose opposite roles.';
        notifyListeners();
        return;
      }
      await _rememberRelayPeer(sender, payload);
      if (peerRole == role.other && !peerSeen) {
        peerSeen = true;
        _stopPairingAnnouncements();
        phase = RemoteConnectionPhase.connected;
        errorMessage = null;
        notifyListeners();
      }
    } else if (!peerSeen) {
      peerSeen = true;
      _stopPairingAnnouncements();
      phase = RemoteConnectionPhase.connected;
      errorMessage = null;
      notifyListeners();
    }

    switch (kind) {
      case 'presence':
        if (!isCreator && !directConnected) {
          await _publishSignal('join', {'role': role.name});
        }
      case 'join':
        // The encrypted relay connects both roles without peer negotiation.
        break;
      case 'offer':
      case 'answer':
      case 'candidate':
        // Modern Lighthouse may offer direct WebRTC; older iOS uses the
        // existing interoperable encrypted relay instead.
        break;
      case 'multi':
        await _enterMultipleControllerMode(announce: false);
      case 'bye':
        if (_knownControllerIds.remove(sender)) notifyListeners();
      case 'app':
        _deliverAppPayload(payload, senderId: sender);
    }
  }

  void _deliverAppPayload(Map<String, Object?> payload, {String? senderId}) {
    final kind = payload['kind'];
    final raw = payload['payload'];
    if (kind is String && raw is Map) {
      final appPayload = raw.cast<String, Object?>();
      if (senderId != null && kind == 'hello') {
        unawaited(_rememberRelayPeer(senderId, appPayload));
      }
      if (senderId != null &&
          kind == 'disconnect' &&
          _knownControllerIds.remove(senderId)) {
        notifyListeners();
      }
      _messages.add(RemoteAppMessage(kind, appPayload, senderId: senderId));
    }
  }

  Future<void> _sendRelayTransport(RemoteTransportMessage message) async {
    if (!_mqttConnected) {
      throw StateError('Relay transport is unavailable.');
    }
    await _publishSignal('app', {
      'kind': message.kind,
      'payload': message.payload,
    });
  }

  Future<void> sendApp(String kind, Map<String, Object?> payload) async {
    if (_closed) return;
    final message = RemoteTransportMessage(kind, payload);
    final sent = await _transportRouter.send(message);
    if (sent != null || _closed || directConnected) return;

    await connect();
    await _transportRouter.send(message);
  }

  Future<void> _publishSignal(String kind, Map<String, Object?> payload) async {
    final client = _mqtt;
    if (_closed ||
        client == null ||
        client.connectionStatus?.state != MqttConnectionState.connected) {
      return;
    }
    final envelope = <String, Object?>{
      'sender': _clientId,
      'sequence': ++_signalSequence,
      'kind': kind,
      'payload': payload,
    };
    final encoded = await _encryptMap(envelope);
    final builder = MqttClientPayloadBuilder()..addString(encoded);
    final bytes = builder.payload;
    if (bytes == null) return;
    client.publishMessage(_topic, MqttQos.atMostOnce, bytes);
  }

  Future<String> _encryptMap(Map<String, Object?> value) async {
    final nonce = _cipher.newNonce();
    final box = await _cipher.encrypt(
      utf8.encode(jsonEncode(value)),
      secretKey: SecretKey(_keyBytes),
      nonce: nonce,
    );
    return base64UrlEncode([...nonce, ...box.mac.bytes, ...box.cipherText])
        .replaceAll('=', '');
  }

  Future<Map<String, Object?>?> _decryptMap(String value) async {
    try {
      final bytes = base64Url.decode(_paddedBase64(value));
      if (bytes.length < 29) return null;
      final clear = await _cipher.decrypt(
        SecretBox(
          bytes.sublist(28),
          nonce: bytes.sublist(0, 12),
          mac: Mac(bytes.sublist(12, 28)),
        ),
        secretKey: SecretKey(_keyBytes),
      );
      final decoded = jsonDecode(utf8.decode(clear));
      if (decoded is! Map) return null;
      return decoded.cast<String, Object?>();
    } on Object {
      return null;
    }
  }

  static String _paddedBase64(String value) {
    final remainder = value.length % 4;
    if (remainder == 0) return value;
    return value + ('=' * (4 - remainder));
  }

  Future<void> setRole(RemoteRole next, {bool announce = true}) async {
    if (role == next) return;
    role = next;
    notifyListeners();
    if (announce) {
      await sendApp('role', {'role': next.name});
    }
  }

  Future<void> close() async {
    if (_closed) return;
    try {
      await sendApp('disconnect', const {});
      if (_mqttConnected) {
        await _publishSignal('bye', {'role': role.name});
      }
    } on Object {
      // Best-effort notification.
    }
    _closed = true;
    _stopPairingAnnouncements();
    phase = RemoteConnectionPhase.disconnected;
    peerSeen = false;
    await _mqttSubscription?.cancel();
    _mqttSubscription = null;
    _mqtt?.disconnect();
    _mqtt = null;
    await _messages.close();
    notifyListeners();
  }

  static List<int> _randomBytes(int length) =>
      List<int>.generate(length, (_) => _random.nextInt(256), growable: false);

  static String _newToken(int bytes) =>
      base64UrlEncode(_randomBytes(bytes)).replaceAll('=', '');
}
