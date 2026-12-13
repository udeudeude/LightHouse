import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:file_picker/file_picker.dart';
import 'package:file_saver/file_saver.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter/scheduler.dart';
import 'package:screen_brightness/screen_brightness.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../application/app_language.dart';
import '../application/board_controller.dart';
import '../application/board_store.dart';
import '../application/remote_control_state.dart';
import '../application/remote_controller_ack_reconciler.dart';
import '../application/remote_board_privacy.dart';
import '../application/remote_session.dart';
import '../domain/board_state.dart';
import '../domain/board_underlay.dart';
import '../domain/convex_geometry.dart';
import '../domain/geometry.dart';
import '../domain/light_element.dart';
import '../domain/light_structure.dart';
import '../domain/physical_point.dart';
import '../platform/motion_permission.dart';
import 'board_painter.dart';
import 'credits_overlay.dart';
import 'dice_bubble.dart';
import 'footprint_priority_hit_test.dart';
import 'onboarding_overlay.dart';
import 'remote_board_viewport.dart';
import 'ripple_overlay.dart';
import 'pyramid_love_board_icon.dart';
import 'toy_needle_dial.dart';
import 'toy_overlay.dart';
import 'zendo_rule_library.dart';
import 'zendo_stones.dart';

enum _ToyKind {
  lightLottery('Light Lottery', Icons.auto_awesome, false),
  entropy('Entropy Delete', Icons.hourglass_bottom, false),
  turnTimer('Turn Timer', Icons.timer_outlined, false),
  redSweep('Red Sweep', Icons.swap_vert, false),
  ghostPaths('Ghost Paths', Icons.timeline, false),
  eventZone('Random Event Zone', Icons.adjust, false),
  breathing('Breathing', Icons.air, false),
  nestCycle('Nest Cycle', Icons.layers, false),
  radar('Radar', Icons.track_changes, false),
  wireDie('Dice Bubble', Icons.casino, false),
  sideGuns('Side Guns', Icons.gps_fixed, false),
  cornerRicochet('Corner Ricochet', Icons.radio_button_checked, false),
  hotPotato('Hot Potato', Icons.local_fire_department, false),
  constellationDraw('Constellation Draw', Icons.share, false),
  heartbeat('Heartbeat', Icons.favorite_border, false),
  triangleBounce('Triangle Bounce', Icons.change_history, false),
  squareChase('Square Chase', Icons.crop_square, false),
  zendoStones('Zendo Stones', Icons.circle_outlined, false);

  const _ToyKind(this.label, this.icon, this.defaultVisible);

  final String label;
  final IconData icon;
  final bool defaultVisible;

  String get preferenceKey => 'lighthouse.toy.$name.visible.v2';
}

enum _DesktopBoardTool { gestures, move, rotate }

enum _NeedleToy { turnTimer, redSweep }

class _RemoteTableConnection {
  _RemoteTableConnection(this.session, this.nickname, this.state);

  final RemoteSession session;
  String nickname;
  BoardState state;
  String? selectedId;
  Map<String, Object?>? runtime;
  RemoteBoardControlState control = const RemoteBoardControlState();
  double? widthMm;
  double? heightMm;
  double? pixelsPerMm;
  bool seedReceived = false;
  bool peerSeen = false;
  bool disconnected = false;
}

class BoardScreen extends StatefulWidget {
  const BoardScreen({
    super.key,
    required this.logicalPixelsPerMm,
    required this.initialState,
    required this.calibrationLabel,
    required this.onRecalibrate,
    this.remoteLaunch,
  });

  final double logicalPixelsPerMm;
  final BoardState initialState;
  final String calibrationLabel;
  final ValueChanged<BoardState> onRecalibrate;
  final RemoteLaunch? remoteLaunch;

  @override
  State<BoardScreen> createState() => _BoardScreenState();
}

class _BoardScreenState extends State<BoardScreen>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  static const double _interactionHaloMm = 7;
  static const double _tapTravelMm = 2;
  static const double _minimumLineGestureMm = 1.5;
  static const Duration _onboardingWait = Duration(seconds: 35);
  static const Duration _onboardingHintDuration = Duration(seconds: 8);
  static const Duration _onboardingHaikuHold = Duration(seconds: 7);
  static const Duration _onboardingTransformWait = Duration(seconds: 60);
  static const Duration _onboardingMenuWait = Duration(seconds: 90);
  static const Duration _onboardingMenuCueDuration = Duration(seconds: 7);
  static const String _onboardingCreatedKey =
      'lighthouse.onboarding.created.v1';
  static const String _onboardingTippedKey =
      'lighthouse.onboarding.tipped.v1';
  static const String _onboardingHollowedKey =
      'lighthouse.onboarding.hollowed.v1';
  static const String _onboardingTransformedKey =
      'lighthouse.onboarding.transformed.v1';
  static const String _onboardingMenuOpenedKey =
      'lighthouse.onboarding.menuOpened.v1';
  static const MethodChannel _displayChannel = MethodChannel(
    'lighthouse/display',
  );

  late final BoardController _controller;
  final BoardStore _store = BoardStore();
  final GlobalKey _boardInputKey = GlobalKey();

  LightElement? _transformTarget;
  LightElement? _preciseTarget;
  PhysicalPoint? _oneFingerStart;
  PhysicalPoint? _oneFingerLast;
  final List<PhysicalPoint> _oneFingerPath = [];
  double _lastRotation = 0;
  bool _transformStarted = false;
  bool _transformRotated = false;

  String? _selectedId;
  String? _activeSavedId;

  bool _mouseTransform = false;
  bool _mouseEditTransform = false;
  PhysicalPoint? _mouseLast;
  _DesktopBoardTool _desktopBoardTool = _DesktopBoardTool.move;
  _DesktopBoardTool _desktopDragTool = _DesktopBoardTool.gestures;

  bool get _desktopPointerPlatform =>
      kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.macOS ||
          defaultTargetPlatform == TargetPlatform.windows ||
          defaultTargetPlatform == TargetPlatform.linux);

  bool _trackpadTransform = false;
  double _trackpadLastRotation = 0;
  bool _desktopScrollTransform = false;
  LightElement? _desktopScrollTarget;
  Timer? _desktopScrollEndTimer;

  double _brightness = 1.0;
  bool _orientationLocked = false;
  double? _rotationSnapDegrees;
  bool _gridSnapEnabled = false;
  bool _checkerUnderlays = false;
  bool _transformTranslated = false;
  PhysicalPoint _pendingTransformDelta = PhysicalPoint.zero;
  double _pendingTransformRotation = 0;
  bool _transformFrameScheduled = false;

  final math.Random _random = math.Random();
  Map<String, double> _effectOpacities = const {};
  PhysicalPoint? _burstCenter;
  double? _burstProgress;
  bool _randomizerRunning = false;
  bool _entropyEnabled = false;
  final Map<_ToyKind, bool> _toyVisible = {
    for (final toy in _ToyKind.values) toy: toy.defaultVisible,
  };
  final Set<_ToyKind> _activeToys = {};
  Timer? _entropyTimer;
  Timer? _toyTicker;
  DateTime? _lastToyTickAt;
  final ValueNotifier<int> _toyRevision = ValueNotifier<int>(0);
  int _effectGeneration = 0;
  int _entropyGeneration = 0;
  double _toyClock = 0;
  int _squareChaseSeed = 0;
  double _radarAngleDegrees = 0;
  double _redSweepY = 0;
  double _redSweepPeriodSeconds = 13.33;
  bool _redSweepNeedleVisible = false;
  DateTime? _eventZoneEndsAt;
  PhysicalPoint? _eventZoneCenter;
  double? _eventZoneRadiusMm;
  double? _eventZoneProgress;
  double _eventZoneDismiss = 0;
  DateTime? _turnTimerEndsAt;
  double? _turnTimerProgress;
  double _turnTimerDurationSeconds = 30;
  double _turnTimerActiveDurationSeconds = 30;
  bool _timerNeedleVisible = false;
  Timer? _needleHoldTimer;
  _NeedleToy? _adjustingNeedleToy;
  int _needleHeldEdge = 0;
  DateTime? _needleEdgeReachedAt;
  DateTime? _needleLastHoldTick;
  List<ToyProjectile> _projectiles = const [];
  List<ToyImpact> _impacts = const [];
  final List<double> _sideGunAnglesDegrees = [45, 135, 315, 225];
  final List<int> _sideGunAmmo = [0, 0, 0, 0];
  List<String> _constellationElementIds = const [];
  String? _heartbeatOddId;
  double _heartbeatStartedAt = 0;
  final Map<String, List<PhysicalPoint>> _ghostTrails = {};
  final Map<String, ({double minY, double maxY})> _elementVerticalBounds = {};
  bool _ghostTrailActive = false;

  StreamSubscription<AccelerometerEvent>? _accelerometerSubscription;
  Timer? _webMotionTimer;
  Timer? _faceDownTimer;
  bool _faceDownLatched = false;
  bool _creditsVisible = false;
  bool _instructionsVisible = false;
  bool _motionPermissionAttempted = false;
  bool _roundedTriangleTips = true;
  bool _historyControlsVisible = false;
  Timer? _historyControlsTimer;
  final Map<BoardState, VoidCallback> _newBoardRestorations = Map.identity();
  final Set<BoardState> _newBoardClears = Set.identity();
  Timer? _saveDebounceTimer;
  bool _savePending = false;
  RemoteSession? _remoteSession;
  final Map<RemoteSession, _RemoteTableConnection> _remoteTables = {};
  int _nextRemoteTableNumber = 1;
  final Map<RemoteSession, StreamSubscription<RemoteAppMessage>>
  _remoteSubscriptions = {};
  final Map<RemoteSession, Future<void>> _remoteMessageQueues = {};
  final Map<RemoteSession, VoidCallback> _remoteListeners = {};
  Timer? _remotePublishTimer;
  BoardState? _remotePendingState;
  Timer? _remoteRuntimeTimer;
  Timer? _remoteMetricsTimer;
  ({double width, double height})? _lastBroadcastDisplaySize;
  String? _lastRemoteRuntimeJson;
  RemoteBoardControlState _remoteControlState = const RemoteBoardControlState();
  Timer? _rippleTimer;
  DateTime? _lastRippleTickAt;
  double _rippleClock = 0;
  DiceBubbleSnapshot _diceSnapshot = DiceBubbleSnapshot.initial;
  static const DiceBubbleSnapshot _initialSecondDiceSnapshot =
      DiceBubbleSnapshot(
    revision: 0,
    rollSerial: 0,
    selectedIds: ['standard#1'],
    faces: {'standard#1': 0},
    xFraction: 0.78,
    yFraction: 0.14,
  );
  DiceBubbleSnapshot _secondDiceSnapshot = _initialSecondDiceSnapshot;
  // 0: off, 1: first, 2: both, 3: second.
  int _diceBubbleCount = 0;
  ZendoStonesSnapshot _zendoSnapshot = ZendoStonesSnapshot.initial;
  PieceCycleMode _zendoPieceMode = PieceCycleMode.classic;
  int _zendoRuleIndex = -1;
  bool _zendoRuleVisible = false;
  Set<ZendoRuleDifficulty> _zendoDifficulties = {ZendoRuleDifficulty.easy};
  bool _applyingRemoteState = false;
  bool _remoteSeedReceived = false;
  bool _remotePeerSeen = false;
  final RemoteControllerAckReconciler _remoteControllerAck =
      RemoteControllerAckReconciler();
  final Map<RemoteSession, int> _remoteRelayEpochs = {};
  double? _remoteDisplayWidthMm;
  double? _remoteDisplayHeightMm;
  double? _remoteDisplayPixelsPerMm;
  RemoteViewTransform _remoteView = const RemoteViewTransform();
  bool _remotePanMode = false;
  double _remoteGestureStartZoom = 1;
  double? _faceUpZSign;
  double? _faceUpCandidateSign;
  int _faceUpStableSamples = 0;
  double? _lastDominantZSign;

  late final AnimationController _onboardingAnimation;
  SharedPreferences? _onboardingPreferences;
  Timer? _onboardingHaikuTimer;
  Timer? _onboardingCreateTimer;
  Timer? _onboardingTipTimer;
  Timer? _onboardingHollowTimer;
  Timer? _onboardingTransformTimer;
  Timer? _onboardingMenuTimer;
  Timer? _onboardingMenuHideTimer;
  Timer? _onboardingHintHideTimer;
  final List<Timer> _onboardingReplayTimers = [];
  bool _onboardingInitialized = false;
  bool _onboardingCreated = false;
  bool _onboardingTipped = false;
  bool _onboardingHollowed = false;
  bool _onboardingTransformed = false;
  bool _onboardingMenuOpened = false;
  bool _onboardingTransformHintShown = false;
  bool _onboardingHaikuVisible = false;
  bool _onboardingTapTapVisible = false;
  bool _onboardingMenuCueVisible = false;
  String? _onboardingTipTargetId;
  String? _onboardingHollowTargetId;
  String? _onboardingTransformTargetId;
  Map<String, LightElement> _onboardingPreviousElements = const {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _controller = BoardController(initialState: widget.initialState)
      ..addListener(_refresh);
    _onboardingAnimation = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 3),
    );
    _onboardingPreviousElements = {
      for (final element in widget.initialState.elements) element.id: element,
    };
    _restoreTableData(widget.initialState.tableData);
    WakelockPlus.enable();
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _applyBrightness();
      _loadInteractionPreferences();
      if (!kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) {
        _startFaceDownMonitoring();
      }
      final launch = widget.remoteLaunch;
      if (launch != null) {
        unawaited(_startRemoteSession(RemoteSession.fromLaunch(launch)));
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_orientationLocked || kIsWeb) return;
    _orientationLocked = true;
    final orientation = MediaQuery.orientationOf(context);
    SystemChrome.setPreferredOrientations([
      orientation == Orientation.portrait
          ? DeviceOrientation.portraitUp
          : DeviceOrientation.landscapeLeft,
    ]);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      if (!kIsWeb) unawaited(_applyBrightness());
      if (kIsWeb &&
          defaultTargetPlatform == TargetPlatform.iOS &&
          _motionPermissionAttempted) {
        _startWebMotionMonitoring();
      } else if (!kIsWeb) {
        _startFaceDownMonitoring();
      }
      if (_needsToyTicker && !_remoteDisplayMode) _ensureToyTicker();
      return;
    }

    _webMotionTimer?.cancel();
    _webMotionTimer = null;
    final subscription = _accelerometerSubscription;
    _accelerometerSubscription = null;
    if (subscription != null) unawaited(subscription.cancel());
    _toyTicker?.cancel();
    _toyTicker = null;
    _lastToyTickAt = null;
    unawaited(_flushPendingSave());
    if (!kIsWeb) {
      unawaited(ScreenBrightness.instance.resetApplicationScreenBrightness());
    }
  }

  @override
  void didChangeMetrics() {
    _remoteMetricsTimer?.cancel();
    _remoteMetricsTimer = Timer(const Duration(milliseconds: 120), () {
      if (!mounted) return;
      setState(() {});
      if (!_remoteDisplayMode) return;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_remoteDisplayMode) return;
        final size = _physicalBoardSize();
        if (size == _lastBroadcastDisplaySize) return;
        _lastBroadcastDisplaySize = size;
        unawaited(_sendRemoteHello());
        unawaited(_sendRemoteState('state'));
      });
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _faceDownTimer?.cancel();
    _webMotionTimer?.cancel();
    _onboardingHaikuTimer?.cancel();
    _onboardingCreateTimer?.cancel();
    _onboardingTipTimer?.cancel();
    _onboardingHollowTimer?.cancel();
    _onboardingTransformTimer?.cancel();
    _onboardingMenuTimer?.cancel();
    _onboardingMenuHideTimer?.cancel();
    _onboardingHintHideTimer?.cancel();
    for (final timer in _onboardingReplayTimers) {
      timer.cancel();
    }
    _saveDebounceTimer?.cancel();
    _remotePublishTimer?.cancel();
    _remoteRuntimeTimer?.cancel();
    _remoteMetricsTimer?.cancel();
    _rippleTimer?.cancel();
    for (final entry in _remoteSubscriptions.entries) {
      unawaited(entry.value.cancel());
      entry.key.removeListener(_remoteListeners[entry.key]!);
      unawaited(entry.key.close());
    }
    unawaited(_flushPendingSave());
    _desktopScrollEndTimer?.cancel();
    _historyControlsTimer?.cancel();
    _entropyTimer?.cancel();
    _toyTicker?.cancel();
    _needleHoldTimer?.cancel();
    _toyRevision.dispose();
    _onboardingAnimation.dispose();
    _effectGeneration += 1;
    _entropyGeneration += 1;
    _accelerometerSubscription?.cancel();
    _controller.removeListener(_refresh);
    _controller.dispose();
    WakelockPlus.disable();
    if (!kIsWeb) {
      ScreenBrightness.instance.resetApplicationScreenBrightness();
    }
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations(DeviceOrientation.values);
    super.dispose();
  }

  Map<String, Object?> _persistentTableData() => {
    'activeToys': [for (final toy in _activeToys) toy.name],
    'dice': _diceSnapshot.toJson(),
    'secondDice': _secondDiceSnapshot.toJson(),
    'diceBubbleCount': _diceBubbleCount,
    'zendo': _zendoSnapshot.toJson(),
    'zendoPieceMode': _zendoPieceMode.name,
    'zendoRuleIndex': _zendoRuleIndex,
    'zendoRuleVisible': _zendoRuleVisible,
    'zendoDifficulties': [
      for (final difficulty in ZendoRuleDifficulty.values)
        if (_zendoDifficulties.contains(difficulty)) difficulty.name,
    ],
    'checkerUnderlays': _checkerUnderlays,
    'roundedTriangleTips': _roundedTriangleTips,
    'sharpTriangleTips': !_roundedTriangleTips,
    'sideGunAnglesDegrees': List<double>.from(_sideGunAnglesDegrees),
    'sideGunAmmo': List<int>.from(_sideGunAmmo),
    'turnTimerDurationSeconds': _turnTimerDurationSeconds,
    'redSweepPeriodSeconds': _redSweepPeriodSeconds,
  };

  BoardState _stateForPersistence() =>
      _controller.state.copyWith(tableData: _persistentTableData());

  void _restoreTableData(Map<String, Object?> data) {
    if (data.isEmpty) return;

    final activeNames =
        (data['activeToys'] as List?)?.whereType<String>() ?? const <String>[];
    _activeToys
      ..clear()
      ..addAll([
        for (final name in activeNames)
          if (_ToyKind.values.where((toy) => toy.name == name).firstOrNull
              case final toy?)
            toy,
      ]);

    final dice = DiceBubbleSnapshot.fromJson(data['dice']);
    if (dice != null) _diceSnapshot = dice;
    final secondDice = DiceBubbleSnapshot.fromJson(data['secondDice']);
    if (secondDice != null) _secondDiceSnapshot = secondDice;
    _diceBubbleCount = ((data['diceBubbleCount'] as num?)?.toInt() ??
            (_activeToys.contains(_ToyKind.wireDie) ? 1 : 0))
        .clamp(0, 3)
        .toInt();
    final zendo = ZendoStonesSnapshot.fromJson(data['zendo']);
    if (zendo != null) _zendoSnapshot = zendo;

    final pieceModeName = data['zendoPieceMode'];
    if (pieceModeName is String) {
      _zendoPieceMode =
          PieceCycleMode.values
              .where((value) => value.name == pieceModeName)
              .firstOrNull ??
          _zendoPieceMode;
    }
    _zendoRuleIndex = (data['zendoRuleIndex'] as num?)?.toInt() ?? -1;
    _zendoRuleVisible = data['zendoRuleVisible'] == true;
    final difficultyNames = data['zendoDifficulties'];
    if (difficultyNames is List) {
      _zendoDifficulties = {
        for (final name in difficultyNames)
          if (name is String)
            ...ZendoRuleDifficulty.values.where((value) => value.name == name),
      };
    } else {
      final legacyName = data['zendoRuleDifficulty'];
      final legacyDifficulty = ZendoRuleDifficulty.values
          .where((value) => value.name == legacyName)
          .firstOrNull;
      _zendoDifficulties = {
        if (data['zendoComplexRules'] == true && legacyDifficulty != null)
          legacyDifficulty
        else
          ZendoRuleDifficulty.easy,
      };
    }

    _checkerUnderlays = data['checkerUnderlays'] == true;
    if (data.containsKey('sharpTriangleTips')) {
      _roundedTriangleTips = data['sharpTriangleTips'] != true;
    }
    _turnTimerDurationSeconds =
        ((data['turnTimerDurationSeconds'] as num?)?.toDouble() ??
                _turnTimerDurationSeconds)
            .clamp(10.0, 300.0)
            .toDouble();
    _turnTimerActiveDurationSeconds = _turnTimerDurationSeconds;
    _redSweepPeriodSeconds =
        ((data['redSweepPeriodSeconds'] as num?)?.toDouble() ??
                _redSweepPeriodSeconds)
            .clamp(2.0, 60.0)
            .toDouble();

    final angles = (data['sideGunAnglesDegrees'] as List?)
        ?.whereType<num>()
        .map((value) => value.toDouble())
        .toList();
    if (angles != null && angles.length == _sideGunAnglesDegrees.length) {
      for (var i = 0; i < angles.length; i += 1) {
        _sideGunAnglesDegrees[i] = angles[i];
      }
    }
    final ammo = (data['sideGunAmmo'] as List?)
        ?.whereType<num>()
        .map((value) => value.toInt())
        .toList();
    if (ammo != null && ammo.length == _sideGunAmmo.length) {
      for (var i = 0; i < ammo.length; i += 1) {
        _sideGunAmmo[i] = ammo[i];
      }
    }

    if (_activeToys.contains(_ToyKind.squareChase)) {
      _squareChaseSeed = _random.nextInt(0x7fffffff);
    }
  }

  void _initializeOnboarding(SharedPreferences preferences) {
    if (_onboardingInitialized || widget.remoteLaunch != null || !mounted) {
      return;
    }

    _onboardingPreferences = preferences;
    final elements = _controller.state.elements;
    final hasFootprint = elements.isNotEmpty;
    final hasFlat = elements.any((element) => element.pose == PyramidPose.flat);
    final hasHollow = elements.any(
      (element) => element.illumination == IlluminationPattern.wall,
    );

    _onboardingCreated =
        preferences.getBool(_onboardingCreatedKey) == true || hasFootprint;
    _onboardingTipped =
        preferences.getBool(_onboardingTippedKey) == true || hasFlat;
    _onboardingHollowed =
        preferences.getBool(_onboardingHollowedKey) == true || hasHollow;
    _onboardingTransformed =
        preferences.getBool(_onboardingTransformedKey) == true;
    _onboardingMenuOpened =
        preferences.getBool(_onboardingMenuOpenedKey) == true;
    _onboardingPreviousElements = {
      for (final element in elements) element.id: element,
    };
    _onboardingInitialized = true;

    if (hasFootprint && preferences.getBool(_onboardingCreatedKey) != true) {
      unawaited(preferences.setBool(_onboardingCreatedKey, true));
    }
    if (hasFlat && preferences.getBool(_onboardingTippedKey) != true) {
      unawaited(preferences.setBool(_onboardingTippedKey, true));
    }
    if (hasHollow && preferences.getBool(_onboardingHollowedKey) != true) {
      unawaited(preferences.setBool(_onboardingHollowedKey, true));
    }

    if (!hasFootprint) {
      setState(() => _onboardingHaikuVisible = true);
      _onboardingHaikuTimer = Timer(_onboardingHaikuHold, () {
        if (!mounted) return;
        setState(() => _onboardingHaikuVisible = false);
      });
    }

    if (!_onboardingCreated) {
      _scheduleCreateHint();
    } else if (!_onboardingTipped) {
      _scheduleTipHintIfPossible();
    } else if (!_onboardingHollowed) {
      _scheduleHollowHintIfPossible();
    } else if (!_onboardingTransformed) {
      _scheduleTransformHintIfPossible();
    }
    _scheduleMenuCueIfNeeded();
  }

  LightElement? get _onboardingSquare => _controller.state.elements
      .where(
        (element) =>
            element.kind == LightPieceKind.pyramid &&
            element.pose == PyramidPose.upright,
      )
      .firstOrNull;

  void _scheduleCreateHint() {
    if (!_onboardingInitialized ||
        _onboardingCreated ||
        _onboardingTapTapVisible ||
        _onboardingCreateTimer != null) {
      return;
    }
    _onboardingCreateTimer = Timer(_onboardingWait, () {
      _onboardingCreateTimer = null;
      if (!mounted ||
          _onboardingCreated ||
          _controller.state.elements.isNotEmpty) {
        return;
      }
      setState(() => _onboardingTapTapVisible = true);
      _showOnboardingHintFor(_onboardingHintDuration);
    });
  }

  void _scheduleTipHintIfPossible() {
    if (!_onboardingInitialized ||
        !_onboardingCreated ||
        _onboardingTipped ||
        _onboardingTipTargetId != null ||
        _onboardingTipTimer != null ||
        _onboardingSquare == null) {
      return;
    }
    _onboardingTipTimer = Timer(_onboardingWait, () {
      _onboardingTipTimer = null;
      if (!mounted || _onboardingTipped) return;
      final target = _onboardingSquare;
      if (target == null) return;
      setState(() => _onboardingTipTargetId = target.id);
      _showOnboardingHintFor(_onboardingHintDuration);
    });
  }

  void _scheduleHollowHintIfPossible() {
    if (!_onboardingInitialized ||
        !_onboardingTipped ||
        _onboardingHollowed ||
        _onboardingHollowTargetId != null ||
        _onboardingHollowTimer != null ||
        _onboardingSquare == null) {
      return;
    }
    _onboardingHollowTimer = Timer(_onboardingWait, () {
      _onboardingHollowTimer = null;
      if (!mounted || _onboardingHollowed) return;
      final target = _onboardingSquare;
      if (target == null) return;
      setState(() => _onboardingHollowTargetId = target.id);
      _showOnboardingHintFor(_onboardingHintDuration);
    });
  }

  void _showOnboardingHintFor(Duration duration) {
    _onboardingHintHideTimer?.cancel();
    _syncOnboardingAnimation();
    _onboardingHintHideTimer = Timer(duration, () {
      if (!mounted) return;
      setState(() {
        _onboardingTapTapVisible = false;
        _onboardingTipTargetId = null;
        _onboardingHollowTargetId = null;
        _onboardingTransformTargetId = null;
      });
      _syncOnboardingAnimation();
      _scheduleNextOnboardingHint();
    });
  }

  void _scheduleNextOnboardingHint() {
    if (!_onboardingCreated) {
      _scheduleCreateHint();
    } else if (!_onboardingTipped) {
      _scheduleTipHintIfPossible();
    } else if (!_onboardingHollowed) {
      _scheduleHollowHintIfPossible();
    } else if (!_onboardingTransformed) {
      _scheduleTransformHintIfPossible();
    }
  }

  void _syncOnboardingAnimation() {
    final active =
        _onboardingTapTapVisible ||
        _onboardingTipTargetId != null ||
        _onboardingHollowTargetId != null ||
        _onboardingTransformTargetId != null ||
        _onboardingMenuCueVisible;
    if (active) {
      if (!_onboardingAnimation.isAnimating) {
        _onboardingAnimation.repeat();
      }
    } else {
      _onboardingAnimation.stop();
      _onboardingAnimation.value = 0;
    }
  }

  void _recordOnboardingCreated() {
    if (!_onboardingInitialized || _onboardingCreated) return;
    _cancelOnboardingReplay();
    _onboardingCreated = true;
    _onboardingCreateTimer?.cancel();
    _onboardingCreateTimer = null;
    _onboardingHintHideTimer?.cancel();
    _onboardingHintHideTimer = null;
    if (mounted) {
      setState(() => _onboardingTapTapVisible = false);
    }
    _syncOnboardingAnimation();
    final preferences = _onboardingPreferences;
    if (preferences != null) {
      unawaited(preferences.setBool(_onboardingCreatedKey, true));
    }
    _scheduleTipHintIfPossible();
  }

  void _recordOnboardingTipped() {
    if (!_onboardingInitialized || _onboardingTipped) return;
    _cancelOnboardingReplay();
    _onboardingTipped = true;
    _onboardingTipTimer?.cancel();
    _onboardingTipTimer = null;
    _onboardingHintHideTimer?.cancel();
    _onboardingHintHideTimer = null;
    if (mounted) {
      setState(() => _onboardingTipTargetId = null);
    }
    _syncOnboardingAnimation();
    final preferences = _onboardingPreferences;
    if (preferences != null) {
      unawaited(preferences.setBool(_onboardingTippedKey, true));
    }
    _scheduleHollowHintIfPossible();
  }

  void _recordOnboardingHollowed() {
    if (!_onboardingInitialized || _onboardingHollowed) return;
    _cancelOnboardingReplay();
    _onboardingHollowed = true;
    _onboardingHollowTimer?.cancel();
    _onboardingHollowTimer = null;
    _onboardingHintHideTimer?.cancel();
    _onboardingHintHideTimer = null;
    if (mounted) {
      setState(() => _onboardingHollowTargetId = null);
    }
    _syncOnboardingAnimation();
    final preferences = _onboardingPreferences;
    if (preferences != null) {
      unawaited(preferences.setBool(_onboardingHollowedKey, true));
    }
    _scheduleTransformHintIfPossible();
  }

  void _scheduleTransformHintIfPossible() {
    if (!_onboardingInitialized ||
        !_onboardingHollowed ||
        _onboardingTransformed ||
        _onboardingTransformTargetId != null ||
        _onboardingTransformTimer != null ||
        _onboardingSquare == null ||
        (!_desktopPointerPlatform &&
            defaultTargetPlatform != TargetPlatform.iOS &&
            defaultTargetPlatform != TargetPlatform.android)) {
      return;
    }
    _onboardingTransformTimer = Timer(
      _onboardingTransformHintShown ? _onboardingWait : _onboardingTransformWait,
      () {
        _onboardingTransformTimer = null;
        if (!mounted || _onboardingTransformed) return;
        final target = _onboardingSquare;
        if (target == null) return;
        _onboardingTransformHintShown = true;
        setState(() => _onboardingTransformTargetId = target.id);
        _showOnboardingHintFor(_onboardingHintDuration);
      },
    );
  }

  void _recordOnboardingTransformed() {
    if (!_onboardingInitialized || _onboardingTransformed) return;
    _cancelOnboardingReplay();
    _onboardingTransformed = true;
    _onboardingTransformTimer?.cancel();
    _onboardingTransformTimer = null;
    _onboardingHintHideTimer?.cancel();
    _onboardingHintHideTimer = null;
    if (mounted) {
      setState(() => _onboardingTransformTargetId = null);
    }
    _syncOnboardingAnimation();
    final preferences = _onboardingPreferences;
    if (preferences != null) {
      unawaited(preferences.setBool(_onboardingTransformedKey, true));
    }
  }

  void _scheduleMenuCueIfNeeded() {
    if (!_onboardingInitialized ||
        _onboardingMenuOpened ||
        _onboardingMenuTimer != null) {
      return;
    }
    _onboardingMenuTimer = Timer(_onboardingMenuWait, () {
      _onboardingMenuTimer = null;
      if (!mounted || _onboardingMenuOpened) return;
      setState(() => _onboardingMenuCueVisible = true);
      _syncOnboardingAnimation();
      _onboardingMenuHideTimer?.cancel();
      _onboardingMenuHideTimer = Timer(_onboardingMenuCueDuration, () {
        if (!mounted) return;
        setState(() => _onboardingMenuCueVisible = false);
        _syncOnboardingAnimation();
      });
    });
  }

  void _recordOnboardingMenuOpened() {
    if (!_onboardingInitialized || _onboardingMenuOpened) return;
    _onboardingMenuOpened = true;
    _onboardingMenuTimer?.cancel();
    _onboardingMenuTimer = null;
    _onboardingMenuHideTimer?.cancel();
    _onboardingMenuHideTimer = null;
    if (mounted) {
      setState(() => _onboardingMenuCueVisible = false);
    }
    _syncOnboardingAnimation();
    final preferences = _onboardingPreferences;
    if (preferences != null) {
      unawaited(preferences.setBool(_onboardingMenuOpenedKey, true));
    }
  }

  void _cancelOnboardingReplay() {
    for (final timer in _onboardingReplayTimers) {
      timer.cancel();
    }
    _onboardingReplayTimers.clear();
  }

  void _replayOnboardingGestures() {
    _cancelOnboardingReplay();
    _onboardingCreateTimer?.cancel();
    _onboardingCreateTimer = null;
    _onboardingTipTimer?.cancel();
    _onboardingTipTimer = null;
    _onboardingHollowTimer?.cancel();
    _onboardingHollowTimer = null;
    _onboardingTransformTimer?.cancel();
    _onboardingTransformTimer = null;
    _onboardingHintHideTimer?.cancel();
    _onboardingHintHideTimer = null;
    final target = _onboardingSquare;
    final targetId = target?.id;

    setState(() {
      _instructionsVisible = false;
      _onboardingTapTapVisible = true;
      _onboardingTipTargetId = null;
      _onboardingHollowTargetId = null;
      _onboardingTransformTargetId = null;
    });
    _syncOnboardingAnimation();

    if (targetId == null) {
      _onboardingReplayTimers.add(
        Timer(const Duration(seconds: 4), () {
          if (!mounted) return;
          setState(() => _onboardingTapTapVisible = false);
          _syncOnboardingAnimation();
          _scheduleNextOnboardingHint();
        }),
      );
      return;
    }

    _onboardingReplayTimers.add(
      Timer(const Duration(milliseconds: 2400), () {
        if (!mounted) return;
        setState(() {
          _onboardingTapTapVisible = false;
          _onboardingTipTargetId = targetId;
        });
      }),
    );
    _onboardingReplayTimers.add(
      Timer(const Duration(milliseconds: 5400), () {
        if (!mounted) return;
        setState(() {
          _onboardingTipTargetId = null;
          _onboardingHollowTargetId = targetId;
        });
      }),
    );
    _onboardingReplayTimers.add(
      Timer(const Duration(milliseconds: 8400), () {
        if (!mounted) return;
        setState(() {
          _onboardingHollowTargetId = null;
          _onboardingTransformTargetId = targetId;
        });
      }),
    );
    _onboardingReplayTimers.add(
      Timer(const Duration(milliseconds: 12400), () {
        if (!mounted) return;
        setState(() => _onboardingTransformTargetId = null);
        _syncOnboardingAnimation();
        _scheduleNextOnboardingHint();
      }),
    );
  }

  void _observeOnboardingState() {
    final current = {
      for (final element in _controller.state.elements) element.id: element,
    };
    final previous = _onboardingPreviousElements;
    _onboardingPreviousElements = current;
    if (!_onboardingInitialized) return;

    if (!_onboardingCreated && current.length > previous.length) {
      _recordOnboardingCreated();
    }

    if (!_onboardingTipped) {
      for (final entry in current.entries) {
        final before = previous[entry.key];
        if (before != null &&
            before.pose == PyramidPose.upright &&
            entry.value.pose == PyramidPose.flat) {
          _recordOnboardingTipped();
          break;
        }
      }
    }

    if (!_onboardingHollowed) {
      for (final entry in current.entries) {
        final before = previous[entry.key];
        if (before != null &&
            before.illumination != IlluminationPattern.wall &&
            entry.value.illumination == IlluminationPattern.wall) {
          _recordOnboardingHollowed();
          break;
        }
      }
    }

    if (_onboardingCreated && !_onboardingTipped) {
      _scheduleTipHintIfPossible();
    } else if (_onboardingTipped && !_onboardingHollowed) {
      _scheduleHollowHintIfPossible();
    } else if (_onboardingHollowed && !_onboardingTransformed) {
      _scheduleTransformHintIfPossible();
    }
  }

  Future<void> _applyBrightness() async {
    if (kIsWeb) return;
    try {
      await ScreenBrightness.instance.setApplicationScreenBrightness(
        _brightness,
      );
    } on Object {
      // Brightness control is optional.
    }
  }

  void _startFaceDownMonitoring() {
    if (defaultTargetPlatform != TargetPlatform.iOS &&
        defaultTargetPlatform != TargetPlatform.android) {
      return;
    }
    if (kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) {
      _startWebMotionMonitoring();
      return;
    }
    if (_accelerometerSubscription != null) return;
    _accelerometerSubscription = accelerometerEventStream(
      samplingPeriod: const Duration(milliseconds: 180),
    ).listen(_handleAccelerometer, onError: (_) {});
  }

  void _startWebMotionMonitoring() {
    if (!kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) return;
    _webMotionTimer?.cancel();
    _webMotionTimer = Timer.periodic(const Duration(milliseconds: 200), (_) {
      final sample = currentWebMotionSample();
      if (sample != null) {
        _handleAcceleration(sample.x, sample.y, sample.z);
      }
    });
  }

  Future<void> _ensureMotionPermission({bool force = false}) async {
    if (!kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) {
      _startFaceDownMonitoring();
      return;
    }
    if (_motionPermissionAttempted && !force) return;
    _motionPermissionAttempted = true;
    final granted = await requestWebMotionPermission();
    if (!mounted) return;
    if (granted) {
      _faceUpZSign = null;
      _faceUpCandidateSign = null;
      _faceUpStableSamples = 0;
      _startWebMotionMonitoring();
    } else {
      _motionPermissionAttempted = false;
      if (!force) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(tr('Motion access was not granted.'))),
      );
    }
  }

  void _handleAccelerometer(AccelerometerEvent event) {
    _handleAcceleration(event.x, event.y, event.z);
  }

  void _handleAcceleration(double x, double y, double z) {
    final zDominant =
        z.abs() > 6.0 && z.abs() > x.abs() * 1.05 && z.abs() > y.abs() * 1.05;
    if (!zDominant) {
      _faceDownTimer?.cancel();
      _faceDownTimer = null;
      return;
    }

    final sign = z.sign;
    _lastDominantZSign = sign;
    if (_faceUpZSign == null) {
      if (_faceUpCandidateSign == sign) {
        _faceUpStableSamples += 1;
      } else {
        _faceUpCandidateSign = sign;
        _faceUpStableSamples = 1;
      }
      if (_faceUpStableSamples >= 3) {
        _faceUpZSign = sign;
      }
      return;
    }

    final faceDown = sign != _faceUpZSign;
    if (!faceDown) {
      _faceDownTimer?.cancel();
      _faceDownTimer = null;
      _faceDownLatched = false;
      if (_creditsVisible && mounted) {
        setState(() => _creditsVisible = false);
      }
      return;
    }
    if (_faceDownLatched || _faceDownTimer != null) return;

    _faceDownTimer = Timer(const Duration(milliseconds: 360), () {
      _faceDownTimer = null;
      if (!mounted) return;
      _faceDownLatched = true;
      setState(() => _creditsVisible = true);
    });
  }

  Future<void> _loadInteractionPreferences() async {
    final preferences = await SharedPreferences.getInstance();
    if (!mounted) return;
    final snap = preferences.getDouble('lighthouse.rotationSnapDegrees.v1');
    setState(() {
      _rotationSnapDegrees = snap != null && snap > 0 ? snap : null;
      _gridSnapEnabled =
          preferences.getBool('lighthouse.gridSnapEnabled.v1') ?? false;
      _checkerUnderlays =
          preferences.getBool('lighthouse.checkerUnderlays.v1') ?? false;
      _roundedTriangleTips =
          !(preferences.getBool('lighthouse.sharpTriangleTips.v1') ?? false);
      _turnTimerDurationSeconds =
          (preferences.getDouble('lighthouse.turnTimerSeconds.v1') ?? 30)
              .clamp(10, 300)
              .toDouble();
      _turnTimerActiveDurationSeconds = _turnTimerDurationSeconds;
      _redSweepPeriodSeconds =
          (preferences.getDouble('lighthouse.redSweepPeriodSeconds.v1') ??
                  13.33)
              .clamp(2, 60)
              .toDouble();
      for (final toy in _ToyKind.values) {
        _toyVisible[toy] =
            preferences.getBool(toy.preferenceKey) ?? toy.defaultVisible;
      }
    });
    if (widget.initialState.tableData.isNotEmpty && mounted) {
      setState(() => _restoreTableData(widget.initialState.tableData));
      if (_needsToyTicker && !_remoteDisplayMode) _ensureToyTicker();
    }
    _initializeOnboarding(preferences);
  }

  Future<void> _setRotationSnap(double? degrees) async {
    setState(() => _rotationSnapDegrees = degrees);
    final preferences = await SharedPreferences.getInstance();
    if (degrees == null) {
      await preferences.remove('lighthouse.rotationSnapDegrees.v1');
    } else {
      await preferences.setDouble('lighthouse.rotationSnapDegrees.v1', degrees);
    }
  }

  Future<void> _toggleGridSnap() async {
    setState(() => _gridSnapEnabled = !_gridSnapEnabled);
    final preferences = await SharedPreferences.getInstance();
    await preferences.setBool(
      'lighthouse.gridSnapEnabled.v1',
      _gridSnapEnabled,
    );
  }

  Future<void> _toggleCheckerUnderlays() async {
    setState(() => _checkerUnderlays = !_checkerUnderlays);
    final preferences = await SharedPreferences.getInstance();
    await preferences.setBool(
      'lighthouse.checkerUnderlays.v1',
      _checkerUnderlays,
    );
    _scheduleSave();
  }

  Future<void> _toggleSharpTriangleTips() async {
    setState(() => _roundedTriangleTips = !_roundedTriangleTips);
    final preferences = await SharedPreferences.getInstance();
    await preferences.setBool(
      'lighthouse.sharpTriangleTips.v1',
      !_roundedTriangleTips,
    );
    _scheduleSave();
  }

  Future<void> _saveTurnTimerDuration() async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.setDouble(
      'lighthouse.turnTimerSeconds.v1',
      _turnTimerDurationSeconds,
    );
  }

  Future<void> _saveRedSweepPeriod() async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.setDouble(
      'lighthouse.redSweepPeriodSeconds.v1',
      _redSweepPeriodSeconds,
    );
  }

  Future<void> _toggleToyVisibility(_ToyKind toy) async {
    final next = !(_toyVisible[toy] ?? toy.defaultVisible);
    if (!next) _deactivateToy(toy);
    setState(() => _toyVisible[toy] = next);
    final preferences = await SharedPreferences.getInstance();
    await preferences.setBool(toy.preferenceKey, next);
  }

  static const Set<_ToyKind> _continuousLightToys = {
    _ToyKind.breathing,
    _ToyKind.nestCycle,
    _ToyKind.radar,
    _ToyKind.redSweep,
    _ToyKind.heartbeat,
    _ToyKind.triangleBounce,
    _ToyKind.squareChase,
  };

  void _deactivateToy(_ToyKind toy) {
    _activeToys.remove(toy);
    switch (toy) {
      case _ToyKind.lightLottery:
      case _ToyKind.hotPotato:
        _effectGeneration += 1;
        _randomizerRunning = false;
        _effectOpacities = const {};
        _burstCenter = null;
        _burstProgress = null;
      case _ToyKind.entropy:
        if (_entropyEnabled) _toggleEntropy();
      case _ToyKind.ghostPaths:
        _ghostTrailActive = false;
        _ghostTrails.clear();
      case _ToyKind.eventZone:
        _eventZoneEndsAt = null;
        _eventZoneCenter = null;
        _eventZoneRadiusMm = null;
        _eventZoneProgress = null;
        _eventZoneDismiss = 0;
      case _ToyKind.turnTimer:
        _turnTimerEndsAt = null;
        _turnTimerProgress = null;
        _timerNeedleVisible = false;
      case _ToyKind.wireDie:
      case _ToyKind.zendoStones:
      case _ToyKind.sideGuns:
        _projectiles = _projectiles.where((p) => p.ricochet).toList();
        for (var i = 0; i < _sideGunAmmo.length; i += 1) {
          _sideGunAmmo[i] = 0;
        }
      case _ToyKind.cornerRicochet:
        _projectiles = _projectiles.where((p) => !p.ricochet).toList();
      case _ToyKind.constellationDraw:
        _constellationElementIds = const [];
      case _ToyKind.breathing:
      case _ToyKind.nestCycle:
      case _ToyKind.radar:
      case _ToyKind.redSweep:
      case _ToyKind.heartbeat:
      case _ToyKind.triangleBounce:
      case _ToyKind.squareChase:
        if (!_randomizerRunning) _effectOpacities = const {};
    }
    _maybeStopToyTicker();
    if (mounted) setState(() {});
    _scheduleSave();
  }

  void _activateToy(_ToyKind toy) {
    switch (toy) {
      case _ToyKind.lightLottery:
        _runLightRandomizer();
      case _ToyKind.entropy:
        _toggleEntropy();
      case _ToyKind.ghostPaths:
        _toggleGhostPaths();
      case _ToyKind.eventZone:
        _placeRandomEventZone();
      case _ToyKind.turnTimer:
        _startTurnTimer();
      case _ToyKind.breathing:
      case _ToyKind.nestCycle:
      case _ToyKind.radar:
      case _ToyKind.redSweep:
      case _ToyKind.heartbeat:
      case _ToyKind.triangleBounce:
      case _ToyKind.squareChase:
        _toggleContinuousLightToy(toy);
      case _ToyKind.wireDie:
        _toggleDie();
      case _ToyKind.sideGuns:
        _loadSideGuns();
      case _ToyKind.cornerRicochet:
        _launchCornerRicochets();
      case _ToyKind.hotPotato:
        _runHotPotato();
      case _ToyKind.constellationDraw:
        _toggleConstellation();
      case _ToyKind.zendoStones:
        _toggleOverlayToy(toy);
    }
    _scheduleSave();
  }

  bool _toyIsActive(_ToyKind toy) {
    if (_activeToys.contains(toy)) return true;
    return switch (toy) {
      _ToyKind.lightLottery || _ToyKind.hotPotato => _randomizerRunning,
      _ToyKind.entropy => _entropyEnabled,
      _ToyKind.ghostPaths => _ghostTrailActive,
      _ToyKind.eventZone => _eventZoneCenter != null,
      _ToyKind.turnTimer => _turnTimerProgress != null,
      _ToyKind.wireDie => _activeToys.contains(_ToyKind.wireDie),
      _ToyKind.sideGuns => _activeToys.contains(_ToyKind.sideGuns),
      _ToyKind.cornerRicochet => _projectiles.any((p) => p.ricochet),
      _ToyKind.constellationDraw => _constellationElementIds.isNotEmpty,
      _ToyKind.zendoStones => _activeToys.contains(_ToyKind.zendoStones),
      _ToyKind.breathing ||
      _ToyKind.nestCycle ||
      _ToyKind.radar ||
      _ToyKind.redSweep ||
      _ToyKind.heartbeat ||
      _ToyKind.triangleBounce ||
      _ToyKind.squareChase => _activeToys.contains(toy),
    };
  }

  bool get _remoteDisplayMode => _remoteSession?.role == RemoteRole.display;

  bool get _remoteControllerMode =>
      _remoteSession?.role == RemoteRole.controller;

  bool get _remoteDisplayInputBlocked =>
      _remoteDisplayMode && !_remoteControlState.displayInteractionsEnabled;

  // Losing the relay revokes the prior Display seed immediately.
  bool get _remoteControllerInputBlocked =>
      _remoteControllerMode &&
      (!_remoteSeedReceived || _remoteSession?.peerSeen != true);

  double get _remoteUiScale {
    if (!_remoteControllerMode) return 1;
    final displayPixelsPerMm = _remoteDisplayPixelsPerMm;
    if (displayPixelsPerMm == null || displayPixelsPerMm <= 0) return 1;
    return (_pixelsPerMm / displayPixelsPerMm).clamp(0.25, 4.0).toDouble();
  }

  bool get _showRemoteTableSidebar =>
      _remoteControllerMode && _remoteTables.length > 1 &&
      MediaQuery.sizeOf(context).width >= 900;

  double get _remoteSidebarWidth =>
      _showRemoteTableSidebar
          ? math.min(300.0, MediaQuery.sizeOf(context).width * 0.28)
          : 0;

  Rect? _fittedRemoteBoardRect(BuildContext surfaceContext) {
    final widthMm = _remoteDisplayWidthMm;
    final heightMm = _remoteDisplayHeightMm;
    if (!_remoteControllerMode || widthMm == null || heightMm == null) {
      return null;
    }
    return fitRemoteBoardRect(
      hostSize: MediaQuery.sizeOf(surfaceContext),
      safePadding: MediaQuery.viewPaddingOf(surfaceContext).copyWith(
        right: MediaQuery.viewPaddingOf(surfaceContext).right +
            _remoteSidebarWidth,
      ),
      remoteSize: Size(widthMm, heightMm),
    );
  }

  Rect? _remoteBoardRect(BuildContext surfaceContext) {
    final fitted = _fittedRemoteBoardRect(surfaceContext);
    return fitted == null ? null : _remoteView.displayRect(fitted);
  }

  double get _pixelsPerMm {
    final widthMm = _remoteDisplayWidthMm;
    final rect = _remoteBoardRect(context);
    if (!_remoteControllerMode || widthMm == null || rect == null) {
      return widget.logicalPixelsPerMm;
    }
    return math.max(0.1, rect.width / widthMm);
  }

  EdgeInsets _boardSurfacePadding(BuildContext surfaceContext) {
    final remoteRect = _fittedRemoteBoardRect(surfaceContext);
    if (remoteRect == null) return MediaQuery.viewPaddingOf(surfaceContext);
    final size = MediaQuery.sizeOf(surfaceContext);
    return EdgeInsets.fromLTRB(
      remoteRect.left,
      remoteRect.top,
      math.max(0.0, size.width - remoteRect.right),
      math.max(0.0, size.height - remoteRect.bottom),
    );
  }

  void _resetRemoteView() {
    _remoteView = const RemoteViewTransform();
    _remotePanMode = false;
  }

  void _rememberActiveTable() {
    final connection = _remoteTables[_remoteSession];
    if (connection == null) return;
    connection.state = _controller.state;
    connection.selectedId = _selectedId;
    connection.runtime = _remoteRuntimePayload();
    connection.control = _remoteControlState;
    connection.widthMm = _remoteDisplayWidthMm;
    connection.heightMm = _remoteDisplayHeightMm;
    connection.pixelsPerMm = _remoteDisplayPixelsPerMm;
    connection.seedReceived = _remoteSeedReceived;
  }

  Future<void> _selectRemoteTable(_RemoteTableConnection connection) async {
    if (_remoteSession == connection.session) return;
    await _flushRemotePublish();
    _rememberActiveTable();
    _remoteControllerAck.reset();
    _remoteRuntimeTimer?.cancel();
    _remoteRuntimeTimer = null;
    _lastRemoteRuntimeJson = null;
    _applyingRemoteState = true;
    setState(() {
      _remoteSession = connection.session;
      _remoteSeedReceived = connection.seedReceived;
      _remotePeerSeen = connection.session.peerSeen;
      _remoteDisplayWidthMm = connection.widthMm;
      _remoteDisplayHeightMm = connection.heightMm;
      _remoteDisplayPixelsPerMm = connection.pixelsPerMm;
      _remoteControlState = connection.control;
      _selectedId = connection.selectedId;
      _resetRemoteView();
    });
    _controller.replaceState(connection.state);
    _applyingRemoteState = false;
    if (connection.runtime case final runtime?) {
      await _applyRemoteRuntime(runtime);
    } else {
      await _applyRemoteRuntime({'activeToys': <String>[]});
    }
    _syncRippleTicker();
    _startRemoteRuntimePublisher();
    await _sendRemoteHello();
  }

  Widget _remoteViewportLayer({
    Key? key,
    required EdgeInsets padding,
    required Widget child,
  }) {
    final rect = _remoteBoardRect(context);
    if (rect == null) {
      return Padding(key: key, padding: padding, child: child);
    }
    return Positioned.fromRect(key: key, rect: rect, child: child);
  }

  void _changeRemoteZoom(double factor) {
    final rect = _fittedRemoteBoardRect(context);
    if (rect == null) return;
    setState(() {
      _remoteView = _remoteView.zoomAt(
        rect.size,
        _remoteView.zoom * factor,
        rect.size.center(Offset.zero),
      );
    });
  }

  void _updateRemoteView(ScaleUpdateDetails details, Size size) {
    final fitted = _fittedRemoteBoardRect(context);
    if (fitted == null) return;
    setState(() {
      _remoteView = _remoteView
          .zoomAt(size, _remoteGestureStartZoom * details.scale,
              details.localFocalPoint - fitted.topLeft)
          .panBy(size, details.focalPointDelta);
    });
  }

  ({double width, double height}) _physicalBoardSize() {
    final remoteWidth = _remoteDisplayWidthMm;
    final remoteHeight = _remoteDisplayHeightMm;
    if (_remoteControllerMode && remoteWidth != null && remoteHeight != null) {
      return (width: remoteWidth, height: remoteHeight);
    }
    final size = MediaQuery.sizeOf(context);
    final padding = MediaQuery.viewPaddingOf(context);
    return (
      width: math.max(1.0, (size.width - padding.horizontal) / _pixelsPerMm),
      height: math.max(1.0, (size.height - padding.vertical) / _pixelsPerMm),
    );
  }

  void _toggleContinuousLightToy(_ToyKind toy) {
    if (_activeToys.contains(toy)) {
      _activeToys.remove(toy);
      if (!_randomizerRunning) _effectOpacities = const {};
      _maybeStopToyTicker();
      setState(() {});
      _scheduleSave();
      return;
    }
    _activeToys.add(toy);
    if (toy == _ToyKind.squareChase) {
      _squareChaseSeed = _random.nextInt(0x7fffffff);
    }
    if (toy == _ToyKind.heartbeat) {
      final elements = _controller.state.elements;
      _heartbeatOddId = elements.isEmpty
          ? null
          : elements[_random.nextInt(elements.length)].id;
      _heartbeatStartedAt = _toyClock;
    }
    _ensureToyTicker();
    setState(() {});
    _scheduleSave();
  }

  void _toggleGhostPaths() {
    setState(() {
      _ghostTrailActive = !_ghostTrailActive;
      _ghostTrails.clear();
      if (_ghostTrailActive) {
        for (final element in _controller.state.elements) {
          _ghostTrails[element.id] = [element.position];
        }
      }
    });
  }

  void _placeRandomEventZone() {
    final board = _physicalBoardSize();
    final maximumRadius = math.max(
      6.0,
      math.min(board.width, board.height) * 0.24,
    );
    final radius = math.min(maximumRadius, 12 + _random.nextDouble() * 18);
    final xSpan = math.max(0.0, board.width - radius * 2);
    final ySpan = math.max(0.0, board.height - radius * 2);
    setState(() {
      _eventZoneCenter = PhysicalPoint(
        radius + _random.nextDouble() * xSpan,
        radius + _random.nextDouble() * ySpan,
      );
      _eventZoneRadiusMm = radius;
      _eventZoneProgress = 1;
      _eventZoneDismiss = 0;
      _eventZoneEndsAt = DateTime.now().add(const Duration(seconds: 12));
    });
    _ensureToyTicker();
  }

  void _startTurnTimer() {
    setState(() {
      _turnTimerActiveDurationSeconds = _turnTimerDurationSeconds;
      _turnTimerEndsAt = DateTime.now().add(
        Duration(milliseconds: (_turnTimerDurationSeconds * 1000).round()),
      );
      _turnTimerProgress = 1;
    });
    _ensureToyTicker();
  }

  // The needle follows the absolute finger angle, not horizontal drag
  // distance. Reaching an end stop and keeping the finger there extends the
  // logarithmic range until its actual minimum or maximum is reached.
  void _beginNeedleAdjustment(_NeedleToy toy, Offset finger) {
    _needleHoldTimer?.cancel();
    _adjustingNeedleToy = toy;
    _needleHeldEdge = 0;
    _needleEdgeReachedAt = null;
    _needleLastHoldTick = null;
    setState(() {
      if (toy == _NeedleToy.turnTimer) {
        _timerNeedleVisible = true;
      } else {
        _redSweepNeedleVisible = true;
      }
    });
    _needleHoldTimer = Timer.periodic(
      const Duration(milliseconds: 80),
      _tickNeedleEndHold,
    );
    _updateNeedleFromFinger(toy, finger);
  }

  double _needleCenterSeconds(_NeedleToy toy) =>
      toy == _NeedleToy.turnTimer
          ? ToyNeedleDial.timerCenterSeconds
          : ToyNeedleDial.sweepCenterSeconds;

  double _needleSeconds(_NeedleToy toy) =>
      toy == _NeedleToy.turnTimer
          ? _turnTimerDurationSeconds
          : _redSweepPeriodSeconds;

  void _setNeedleSeconds(_NeedleToy toy, double next) {
    final minimum = toy == _NeedleToy.turnTimer ? 10.0 : 2.0;
    final maximum = toy == _NeedleToy.turnTimer ? 300.0 : 60.0;
    final clamped = next.clamp(minimum, maximum).toDouble();
    if (_needleSeconds(toy) == clamped) return;
    setState(() {
      if (toy == _NeedleToy.redSweep) {
        _redSweepPeriodSeconds = clamped;
      } else {
        final progress = _turnTimerProgress;
        _turnTimerDurationSeconds = clamped;
        if (_turnTimerEndsAt != null && progress != null) {
          _turnTimerActiveDurationSeconds = clamped;
          _turnTimerEndsAt = DateTime.now().add(
            Duration(milliseconds: (clamped * 1000 * progress).round()),
          );
        }
      }
    });
  }

  void _updateNeedleFromFinger(_NeedleToy toy, Offset finger) {
    if (_adjustingNeedleToy != toy) return;
    final fraction = ToyNeedleDial.fractionForFinger(finger);
    if (fraction == null) {
      _needleHeldEdge = 0;
      _needleEdgeReachedAt = null;
      return;
    }
    final edge = fraction <= ToyNeedleDial.edgeThreshold
        ? -1
        : fraction >= 1 - ToyNeedleDial.edgeThreshold
        ? 1
        : 0;
    final center = _needleCenterSeconds(toy);
    if (edge == 0) {
      _needleHeldEdge = 0;
      _needleEdgeReachedAt = null;
      _setNeedleSeconds(toy, ToyNeedleDial.secondsForFraction(fraction, center));
      return;
    }

    if (edge != _needleHeldEdge) {
      _needleHeldEdge = edge;
      final now = DateTime.now();
      _needleEdgeReachedAt = now;
      _needleLastHoldTick = now;
      final endValue = ToyNeedleDial.secondsForFraction(
        edge == -1 ? 0 : 1,
        center,
      );
      final current = _needleSeconds(toy);
      // Do not destroy an already extended setting just because the finger
      // landed on the corresponding end stop again.
      final beyondEnd = edge == -1 ? current > endValue : current < endValue;
      if (!beyondEnd) _setNeedleSeconds(toy, endValue);
    }
  }

  void _tickNeedleEndHold(Timer timer) {
    final toy = _adjustingNeedleToy;
    final started = _needleEdgeReachedAt;
    if (toy == null || started == null || _needleHeldEdge == 0 || !mounted) {
      return;
    }
    final now = DateTime.now();
    final last = _needleLastHoldTick ?? now;
    _needleLastHoldTick = now;
    if (now.difference(started) < const Duration(milliseconds: 350)) return;
    final elapsed = now.difference(last).inMicroseconds / 1000000;
    _setNeedleSeconds(
      toy,
      ToyNeedleDial.extendAtEdge(
        _needleSeconds(toy),
        faster: _needleHeldEdge == 1,
        elapsedSeconds: elapsed,
        minimumSeconds: toy == _NeedleToy.turnTimer ? 10 : 2,
        maximumSeconds: toy == _NeedleToy.turnTimer ? 300 : 60,
      ),
    );
  }

  void _finishNeedleAdjustment(_NeedleToy toy) {
    if (_adjustingNeedleToy != toy) return;
    _needleHoldTimer?.cancel();
    _needleHoldTimer = null;
    _adjustingNeedleToy = null;
    _needleHeldEdge = 0;
    _needleEdgeReachedAt = null;
    _needleLastHoldTick = null;
    setState(() {
      if (toy == _NeedleToy.turnTimer) {
        _timerNeedleVisible = false;
      } else {
        _redSweepNeedleVisible = false;
      }
    });
    if (toy == _NeedleToy.turnTimer) {
      unawaited(_saveTurnTimerDuration());
    } else {
      unawaited(_saveRedSweepPeriod());
    }
    _scheduleSave();
  }

  void _beginTimerAdjustment(LongPressStartDetails details) =>
      _beginNeedleAdjustment(_NeedleToy.turnTimer, details.localPosition);

  void _updateTimerAdjustment(LongPressMoveUpdateDetails details) =>
      _updateNeedleFromFinger(_NeedleToy.turnTimer, details.localPosition);

  void _endTimerAdjustment(LongPressEndDetails details) =>
      _finishNeedleAdjustment(_NeedleToy.turnTimer);

  void _cancelTimerAdjustment() =>
      _finishNeedleAdjustment(_NeedleToy.turnTimer);

  void _beginRedSweepAdjustment(LongPressStartDetails details) =>
      _beginNeedleAdjustment(_NeedleToy.redSweep, details.localPosition);

  void _updateRedSweepAdjustment(LongPressMoveUpdateDetails details) =>
      _updateNeedleFromFinger(_NeedleToy.redSweep, details.localPosition);

  void _endRedSweepAdjustment(LongPressEndDetails details) =>
      _finishNeedleAdjustment(_NeedleToy.redSweep);

  void _cancelRedSweepAdjustment() =>
      _finishNeedleAdjustment(_NeedleToy.redSweep);

  void _toggleOverlayToy(_ToyKind toy) {
    setState(() {
      if (!_activeToys.add(toy)) _activeToys.remove(toy);
    });
  }

  void _toggleDie() {
    setState(() {
      _diceBubbleCount = (_diceBubbleCount + 1) % 4;
      if (_diceBubbleCount == 0) {
        _activeToys.remove(_ToyKind.wireDie);
      } else {
        _activeToys.add(_ToyKind.wireDie);
      }
    });
    unawaited(_sendRemoteRuntimeIfChanged());
  }

  void _loadSideGuns() {
    final fullyLoaded =
        _activeToys.contains(_ToyKind.sideGuns) &&
        _sideGunAmmo.every((rounds) => rounds >= 5);
    if (fullyLoaded) {
      _deactivateToy(_ToyKind.sideGuns);
      unawaited(_sendRemoteRuntimeIfChanged(force: true));
      return;
    }
    _activeToys.add(_ToyKind.sideGuns);
    for (var i = 0; i < _sideGunAmmo.length; i += 1) {
      _sideGunAmmo[i] = 5;
    }
    HapticFeedback.selectionClick();
    setState(() {});
    unawaited(_sendRemoteRuntimeIfChanged(force: true));
  }

  PhysicalPoint _velocityForDegrees(double degrees, double speed) {
    final radians = degrees * math.pi / 180;
    return PhysicalPoint(math.cos(radians) * speed, math.sin(radians) * speed);
  }

  void _fireSideGun(int index) {
    if (!_activeToys.contains(_ToyKind.sideGuns) ||
        index < 0 ||
        index >= _sideGunAmmo.length ||
        _sideGunAmmo[index] <= 0) {
      HapticFeedback.selectionClick();
      return;
    }
    final table = _physicalBoardSize();
    const speed = 85.0;
    final scale = _remoteUiScale;
    final topInset = 18 * scale / _pixelsPerMm;
    final bottomInset = 68 * scale / _pixelsPerMm;
    final position = switch (index) {
      0 => PhysicalPoint(topInset, topInset),
      1 => PhysicalPoint(table.width - topInset, topInset),
      2 => PhysicalPoint(topInset, table.height - bottomInset),
      _ => PhysicalPoint(table.width - topInset, table.height - bottomInset),
    };
    _sideGunAmmo[index] -= 1;
    _projectiles = [
      ..._projectiles,
      ToyProjectile(
        position: position,
        velocity: _velocityForDegrees(_sideGunAnglesDegrees[index], speed),
        radiusMm: 0.8,
      ),
    ];
    HapticFeedback.lightImpact();
    _ensureToyTicker();
    setState(() {});
    _scheduleSave();
    unawaited(_sendRemoteRuntimeIfChanged(force: true));
  }

  void _aimGunFromLocal(int gunIndex, Offset localPosition) {
    final scale = _remoteUiScale;
    final box = 132.0 * scale;
    final topInset = 18.0 * scale;
    final bottomInset = 68.0 * scale;
    final center = switch (gunIndex) {
      0 => Offset(topInset, topInset),
      1 => Offset(box - topInset, topInset),
      2 => Offset(topInset, box - bottomInset),
      _ => Offset(box - topInset, box - bottomInset),
    };
    final base = <double>[45, 135, 315, 225][gunIndex];
    final raw = normalizeDegrees(
      math.atan2(localPosition.dy - center.dy, localPosition.dx - center.dx) *
          180 /
          math.pi,
    );
    final offset = ((raw - base + 540) % 360) - 180;
    setState(() {
      _sideGunAnglesDegrees[gunIndex] = normalizeDegrees(
        base + offset.clamp(-72, 72).toDouble(),
      );
    });
    _scheduleSave();
    unawaited(_sendRemoteRuntimeIfChanged());
  }

  void _launchCornerRicochets() {
    final board = _physicalBoardSize();
    const speed = 42.0;
    _projectiles = [
      ..._projectiles,
      ToyProjectile(
        position: const PhysicalPoint(2.25, 2.25),
        velocity: const PhysicalPoint(speed, speed * 0.73),
        radiusMm: 2.1,
        ricochet: true,
      ),
      ToyProjectile(
        position: PhysicalPoint(board.width - 2.25, 2.25),
        velocity: const PhysicalPoint(-speed * 0.81, speed),
        radiusMm: 2.1,
        ricochet: true,
      ),
      ToyProjectile(
        position: PhysicalPoint(2.25, board.height - 2.25),
        velocity: const PhysicalPoint(speed, -speed * 0.86),
        radiusMm: 2.1,
        ricochet: true,
      ),
      ToyProjectile(
        position: PhysicalPoint(board.width - 2.25, board.height - 2.25),
        velocity: const PhysicalPoint(-speed, -speed * 0.69),
        radiusMm: 2.1,
        ricochet: true,
      ),
    ];
    _ensureToyTicker();
    setState(() {});
    unawaited(_sendRemoteRuntimeIfChanged(force: true));
  }

  void _ensureToyTicker() {
    if (_remoteDisplayMode || _toyTicker != null) return;
    _lastToyTickAt = DateTime.now();
    _toyTicker = Timer.periodic(const Duration(milliseconds: 33), (_) {
      final now = DateTime.now();
      final previous = _lastToyTickAt;
      _lastToyTickAt = now;
      final elapsedSeconds = previous == null
          ? 0.033
          : now.difference(previous).inMicroseconds / 1000000;
      _tickToys(elapsedSeconds.clamp(0.0, 0.1).toDouble());
    });
  }

  bool get _needsToyTicker =>
      _activeToys.any(_continuousLightToys.contains) ||
      _eventZoneCenter != null ||
      _turnTimerProgress != null ||
      _projectiles.isNotEmpty ||
      _impacts.isNotEmpty;

  void _maybeStopToyTicker() {
    if (_needsToyTicker) return;
    _toyTicker?.cancel();
    _toyTicker = null;
    _lastToyTickAt = null;
  }

  void _tickToys(double dt) {
    if (!mounted) return;
    final eventWasActive = _eventZoneCenter != null;
    final timerWasActive = _turnTimerProgress != null;
    final ricochetWasActive = _projectiles.any((p) => p.ricochet);
    _toyClock += dt;
    final now = DateTime.now();

    final eventEnds = _eventZoneEndsAt;
    if (eventEnds != null) {
      final remaining = eventEnds.difference(now).inMilliseconds / 1000;
      if (remaining <= 0) {
        _eventZoneProgress = 0;
        _eventZoneDismiss += dt / 0.65;
        if (_eventZoneDismiss >= 1) {
          _eventZoneEndsAt = null;
          _eventZoneCenter = null;
          _eventZoneRadiusMm = null;
          _eventZoneProgress = null;
          _eventZoneDismiss = 0;
        }
      } else {
        _eventZoneProgress = (remaining / 12).clamp(0, 1).toDouble();
      }
    }

    final turnEnds = _turnTimerEndsAt;
    if (turnEnds != null) {
      final remaining = turnEnds.difference(now).inMilliseconds;
      if (remaining <= 0) {
        _turnTimerEndsAt = null;
        _turnTimerProgress = null;
        HapticFeedback.mediumImpact();
      } else {
        _turnTimerProgress =
            (remaining / (_turnTimerActiveDurationSeconds * 1000))
                .clamp(0, 1)
                .toDouble();
      }
    }

    _tickProjectiles(dt);
    _updateContinuousLighting(dt);
    _toyRevision.value += 1;
    _maybeStopToyTicker();

    final controlStateChanged =
        eventWasActive != (_eventZoneCenter != null) ||
        timerWasActive != (_turnTimerProgress != null) ||
        ricochetWasActive != _projectiles.any((p) => p.ricochet);
    if (controlStateChanged && mounted) setState(() {});
  }

  ({double minY, double maxY}) _verticalBoundsFor(LightElement element) {
    final cached = _elementVerticalBounds[element.id];
    if (cached != null) return cached;
    final polygon = polygonForElement(element, _controller.geometry);
    var minY = double.infinity;
    var maxY = double.negativeInfinity;
    for (final point in polygon) {
      minY = math.min(minY, point.yMm);
      maxY = math.max(maxY, point.yMm);
    }
    final bounds = (minY: minY, maxY: maxY);
    _elementVerticalBounds[element.id] = bounds;
    return bounds;
  }

  void _updateContinuousLighting(double dt) {
    final elements = _controller.state.elements;
    if (elements.isEmpty) {
      _effectOpacities = const {};
      return;
    }
    if (_randomizerRunning) return;

    final radarOn = _activeToys.contains(_ToyKind.radar);
    final sweepOn = _activeToys.contains(_ToyKind.redSweep);
    final breathingOn = _activeToys.contains(_ToyKind.breathing);
    final heartbeatOn = _activeToys.contains(_ToyKind.heartbeat);
    if (!radarOn && !sweepOn && !breathingOn && !heartbeatOn) {
      _effectOpacities = const {};
      return;
    }

    final table = _physicalBoardSize();
    final center = PhysicalPoint(table.width / 2, table.height / 2);
    if (radarOn) {
      _radarAngleDegrees = normalizeDegrees(
        _radarAngleDegrees + (1.8 / 0.033) * dt,
      );
    }
    if (sweepOn) {
      final phase = (_toyClock * 2 / _redSweepPeriodSeconds) % 2;
      _redSweepY = phase <= 1 ? phase : 2 - phase;
    }
    final lineY = table.height * _redSweepY;
    final elapsedHeartbeat = _toyClock - _heartbeatStartedAt;

    final next = <String, double>{};
    for (final element in elements) {
      var opacity = 1.0;
      if (breathingOn) opacity = math.min(opacity, _breathOpacity(element));
      if (radarOn) {
        opacity = math.min(
          opacity,
          _radarOpacity(element.position, center, _radarAngleDegrees),
        );
      }
      if (sweepOn) {
        final bounds = _verticalBoundsFor(element);
        opacity = math.min(
          opacity,
          lineY >= bounds.minY && lineY <= bounds.maxY ? 1.0 : 0.035,
        );
      }
      if (heartbeatOn) {
        opacity = math.min(
          opacity,
          _heartbeatOpacity(element.id == _heartbeatOddId, elapsedHeartbeat),
        );
      }
      next[element.id] = opacity;
    }
    _effectOpacities = next;
  }

  Map<String, double> get _paintElementOpacities {
    final result = Map<String, double>.from(_effectOpacities);
    if (_activeToys.contains(_ToyKind.nestCycle)) {
      final phase = ((_toyClock / 0.58).floor()) % 3;
      final wanted = [
        PyramidSize.large,
        PyramidSize.medium,
        PyramidSize.small,
      ][phase];
      for (final structure in _controller.state.structures) {
        if (structure.kind != StructureKind.nest) continue;
        for (final id in structure.memberIds) {
          final element = _controller.state.elementById(id);
          if (element != null) {
            result[id] = element.size == wanted ? 1.0 : 0.025;
          }
        }
      }
    }
    if (_remoteDisplayMode && !_remoteControlState.displayShapesVisible) {
      for (final element in _controller.state.elements) {
        result[element.id] = 0;
      }
    }
    return result;
  }

  double _breathOpacity(LightElement element) {
    final period = switch (element.size) {
      PyramidSize.small => 2.5,
      PyramidSize.medium => 3.6,
      PyramidSize.large => 5.0,
    };
    final phase = (element.id.hashCode.abs() % 1000) / 1000 * math.pi * 2;
    final wave = 0.5 + 0.5 * math.sin(_toyClock * math.pi * 2 / period + phase);
    return 0.035 + 0.965 * wave;
  }

  double _radarOpacity(
    PhysicalPoint point,
    PhysicalPoint center,
    double angle,
  ) {
    final dx = point.xMm - center.xMm;
    final dy = point.yMm - center.yMm;
    final elementAngle = normalizeDegrees(math.atan2(dy, dx) * 180 / math.pi);
    final behind = normalizeDegrees(angle - elementAngle);
    if (behind <= 18) return 1;
    if (behind <= 62) return 1 - (behind - 18) / 44 * 0.965;
    return 0.035;
  }

  double _heartbeatOpacity(bool odd, double elapsed) {
    final separationTime = math.max(0.0, elapsed - 4.0);
    final drift = odd ? math.min(math.pi, separationTime * 0.23) : 0.0;
    final pulse = 0.5 + 0.5 * math.sin(_toyClock * math.pi * 1.7 + drift);
    return 0.04 + pulse * 0.96;
  }

  double _elementBoundingRadiusMm(LightElement element) {
    final halfBase = _controller.geometry.baseMm(element.size) / 2;
    if (element.pose == PyramidPose.upright) {
      return math.sqrt(halfBase * halfBase * 2);
    }
    final halfLength = _controller.geometry.flatLengthMm(element.size) / 2;
    return math.sqrt(halfBase * halfBase + halfLength * halfLength);
  }

  bool _couldProjectileTouch(
    LightElement element,
    PhysicalPoint point,
    double extraRadiusMm,
  ) =>
      element.position.distanceTo(point) <=
      _elementBoundingRadiusMm(element) + extraRadiusMm;

  ({PhysicalPoint contact, PhysicalPoint normal, double distance})
  _nearestBoundary(LightElement element, PhysicalPoint point) {
    final polygon = polygonForElement(element, _controller.geometry);
    var cx = 0.0;
    var cy = 0.0;
    for (final p in polygon) {
      cx += p.xMm;
      cy += p.yMm;
    }
    final centroid = PhysicalPoint(cx / polygon.length, cy / polygon.length);
    var bestDistance = double.infinity;
    var bestContact = polygon.first;
    var bestOutward = const PhysicalPoint(1, 0);
    for (var i = 0; i < polygon.length; i += 1) {
      final a = polygon[i];
      final b = polygon[(i + 1) % polygon.length];
      final ex = b.xMm - a.xMm;
      final ey = b.yMm - a.yMm;
      final length2 = ex * ex + ey * ey;
      final t = length2 <= 0
          ? 0.0
          : (((point.xMm - a.xMm) * ex + (point.yMm - a.yMm) * ey) / length2)
                .clamp(0.0, 1.0)
                .toDouble();
      final q = PhysicalPoint(a.xMm + ex * t, a.yMm + ey * t);
      final dx = point.xMm - q.xMm;
      final dy = point.yMm - q.yMm;
      final distance = math.sqrt(dx * dx + dy * dy);
      if (distance >= bestDistance) continue;
      final edgeLength = math.max(0.0001, math.sqrt(length2));
      var nx = ey / edgeLength;
      var ny = -ex / edgeLength;
      final mx = (a.xMm + b.xMm) / 2;
      final my = (a.yMm + b.yMm) / 2;
      if ((centroid.xMm - mx) * nx + (centroid.yMm - my) * ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      bestDistance = distance;
      bestContact = q;
      bestOutward = PhysicalPoint(nx, ny);
    }
    if (!_containsPoint(element, point) && bestDistance > 0.001) {
      final dx = point.xMm - bestContact.xMm;
      final dy = point.yMm - bestContact.yMm;
      bestOutward = PhysicalPoint(dx / bestDistance, dy / bestDistance);
    }
    return (contact: bestContact, normal: bestOutward, distance: bestDistance);
  }

  void _tickProjectiles(double dt) {
    if (_projectiles.isEmpty && _impacts.isEmpty) return;
    final table = _physicalBoardSize();
    final next = <ToyProjectile>[];
    final hitIds = <String>{};
    final impacts = <ToyImpact>[
      for (final impact in _impacts)
        if (impact.lifeSeconds - dt > 0)
          impact.copyWith(lifeSeconds: impact.lifeSeconds - dt),
    ];

    for (final projectile in _projectiles) {
      var position = projectile.position;
      var velocity = projectile.velocity;
      var edgeHits = projectile.edgeHits;
      var escaping = projectile.escaping;
      final speed = math.sqrt(
        velocity.xMm * velocity.xMm + velocity.yMm * velocity.yMm,
      );
      final stepDistance = math.max(0.55, projectile.radiusMm * 0.55);
      final steps = math.max(1, (speed * dt / stepDistance).ceil());
      final stepDt = dt / steps;
      var consumed = false;

      for (var step = 0; step < steps && !consumed; step += 1) {
        position =
            position +
            PhysicalPoint(velocity.xMm * stepDt, velocity.yMm * stepDt);

        if (projectile.ricochet) {
          if (!escaping) {
            final radius = projectile.radiusMm;
            final hitLeft = position.xMm <= radius;
            final hitRight = position.xMm >= table.width - radius;
            final hitTop = position.yMm <= radius;
            final hitBottom = position.yMm >= table.height - radius;
            if (hitLeft || hitRight || hitTop || hitBottom) {
              edgeHits += 1;
              if (edgeHits >= 4) {
                escaping = true;
              } else {
                if (hitLeft || hitRight) {
                  velocity = PhysicalPoint(-velocity.xMm, velocity.yMm);
                }
                if (hitTop || hitBottom) {
                  velocity = PhysicalPoint(velocity.xMm, -velocity.yMm);
                }
                position = PhysicalPoint(
                  position.xMm.clamp(radius, table.width - radius).toDouble(),
                  position.yMm.clamp(radius, table.height - radius).toDouble(),
                );
              }
            }

            if (!escaping) {
              for (final element in _controller.state.elements) {
                if (!_couldProjectileTouch(
                  element,
                  position,
                  projectile.radiusMm,
                )) {
                  continue;
                }
                final boundary = _nearestBoundary(element, position);
                final inside = _containsPoint(element, position);
                if (!inside && boundary.distance > projectile.radiusMm)
                  continue;
                final normal = boundary.normal;
                final dot =
                    velocity.xMm * normal.xMm + velocity.yMm * normal.yMm;
                if (dot < 0) {
                  velocity = PhysicalPoint(
                    velocity.xMm - 2 * dot * normal.xMm,
                    velocity.yMm - 2 * dot * normal.yMm,
                  );
                }
                position = PhysicalPoint(
                  boundary.contact.xMm +
                      normal.xMm * (projectile.radiusMm + 0.18),
                  boundary.contact.yMm +
                      normal.yMm * (projectile.radiusMm + 0.18),
                );
                break;
              }
            }
          }
        } else {
          for (final element in _controller.state.elements) {
            if (!_couldProjectileTouch(
              element,
              position,
              projectile.radiusMm,
            )) {
              continue;
            }
            if (!_containsPoint(element, position)) continue;
            hitIds.add(element.id);
            impacts.add(ToyImpact(position: position, lifeSeconds: 0.8));
            consumed = true;
            break;
          }
        }
      }

      if (consumed) continue;
      final margin = projectile.ricochet ? 7.0 : 2.0;
      final outside =
          position.xMm < -margin ||
          position.xMm > table.width + margin ||
          position.yMm < -margin ||
          position.yMm > table.height + margin;
      if (!outside) {
        next.add(
          projectile.copyWith(
            position: position,
            velocity: velocity,
            edgeHits: edgeHits,
            escaping: escaping,
          ),
        );
      }
    }

    _projectiles = next;
    _impacts = impacts;
    for (final id in hitIds) {
      final element = _controller.state.elementById(id);
      if (element != null) _controller.deleteElement(element);
    }
  }

  Future<void> _runHotPotato() async {
    if (_randomizerRunning || _controller.state.elements.isEmpty) return;
    final generation = ++_effectGeneration;
    _randomizerRunning = true;
    var current = _controller
        .state
        .elements[_random.nextInt(_controller.state.elements.length)];
    final recent = <String>[current.id];
    var delay = 390;
    for (var i = 0; i < 30; i += 1) {
      if (!mounted || generation != _effectGeneration) return;
      final elements = _controller.state.elements;
      if (elements.isEmpty) break;
      final available = elements.where((e) => e.id != current.id).toList()
        ..sort(
          (a, b) => current.position
              .distanceTo(a.position)
              .compareTo(current.position.distanceTo(b.position)),
        );
      if (available.isNotEmpty) {
        final fresh = available.where((e) => !recent.contains(e.id)).toList();
        final pool = fresh.isNotEmpty
            ? fresh.take(2).toList()
            : available.take(2).toList();
        current = pool[_random.nextInt(pool.length)];
      }
      recent.add(current.id);
      if (recent.length > 4) recent.removeAt(0);
      final previous = recent.length >= 2 ? recent[recent.length - 2] : null;
      setState(() {
        _effectOpacities = {
          for (final e in elements)
            e.id: e.id == current.id
                ? 1.0
                : e.id == previous
                ? 0.28
                : 0.035,
        };
      });
      await Future<void>.delayed(Duration(milliseconds: delay));
      delay = math.max(80, (delay * 0.92).round());
    }
    await Future<void>.delayed(const Duration(milliseconds: 1350));
    if (!mounted || generation != _effectGeneration) return;
    setState(() {
      _randomizerRunning = false;
      _effectOpacities = const {};
    });
  }

  void _toggleConstellation() {
    if (_constellationElementIds.isNotEmpty) {
      setState(() => _constellationElementIds = const []);
      return;
    }
    final elements = [..._controller.state.elements]..shuffle(_random);
    if (elements.length < 2) return;
    final count = math.min(elements.length, 2 + _random.nextInt(4));
    setState(() {
      _constellationElementIds = [for (final e in elements.take(count)) e.id];
    });
  }

  List<PhysicalPoint> get _constellationPoints => [
    for (final id in _constellationElementIds)
      if (_controller.state.elementById(id) case final element?)
        element.position,
  ];

  PhysicalPoint? _nearestUnderlaySnapPoint() {
    if (!_gridSnapEnabled || !_transformTranslated) return null;
    final targetId = _transformTarget?.id ?? _desktopScrollTarget?.id;
    if (targetId == null) return null;
    final target = _controller.state.elementById(targetId);
    if (target == null || !_controller.state.underlay.isVisible) return null;
    final board = _physicalBoardSize();
    final snap = _controller.state.underlay.nearestSnapPoint(
      target.position,
      boardWidthMm: board.width,
      boardHeightMm: board.height,
    );
    if (snap == null ||
        _controller.state.underlay != BoardUnderlay.wheel ||
        target.pose != PyramidPose.flat)
      return snap;
    final centroidOffset = rotateVector(
      PhysicalPoint(0, _controller.geometry.flatLengthMm(target.size) / 6),
      target.headingDegrees,
    );
    return snap - centroidOffset;
  }

  void _endTransformWithSnaps({bool includeGrid = true}) {
    final usedTransform = _transformTranslated || _transformRotated;
    _controller.endTransform(
      snapDegrees: _rotationSnapDegrees,
      snapPosition: includeGrid ? _nearestUnderlaySnapPoint() : null,
    );
    if (usedTransform) _recordOnboardingTransformed();
    _transformTranslated = false;
    _transformRotated = false;
  }

  Future<void> _runLightRandomizer() async {
    if (_randomizerRunning || _controller.state.elements.isEmpty) return;
    final generation = ++_effectGeneration;
    setState(() {
      _randomizerRunning = true;
      _effectOpacities = {
        for (final element in _controller.state.elements) element.id: 0.0,
      };
      _burstCenter = null;
      _burstProgress = null;
    });

    Future<bool> wait(Duration duration) async {
      await Future<void>.delayed(duration);
      return mounted && generation == _effectGeneration;
    }

    const beat = Duration(milliseconds: 120);
    if (!await wait(beat)) return;
    final milliseconds = 3000 + _random.nextInt(7001);
    final endAt = DateTime.now().add(Duration(milliseconds: milliseconds));
    String? previousId;
    while (DateTime.now().isBefore(endAt)) {
      final elements = _controller.state.elements;
      if (elements.isEmpty) break;
      final candidates = previousId == null || elements.length == 1
          ? elements
          : elements.where((element) => element.id != previousId).toList();
      final element = candidates[_random.nextInt(candidates.length)];
      if (!mounted || generation != _effectGeneration) return;
      setState(() {
        _effectOpacities = {
          for (final current in elements)
            current.id: current.id == element.id ? 1.0 : 0.0,
        };
      });
      previousId = element.id;
      if (!await wait(beat)) return;
    }
    final elements = _controller.state.elements;
    if (elements.isEmpty || !mounted || generation != _effectGeneration) {
      if (mounted) {
        setState(() {
          _randomizerRunning = false;
          _effectOpacities = const {};
        });
      }
      return;
    }

    setState(() {
      _effectOpacities = {for (final element in elements) element.id: 0};
    });
    if (!await wait(const Duration(milliseconds: 240))) return;

    final winner = elements[_random.nextInt(elements.length)];
    setState(() {
      _effectOpacities = {
        for (final element in elements)
          element.id: element.id == winner.id ? 1.0 : 0.0,
      };
      _burstCenter = winner.position;
      _burstProgress = 0.0;
    });

    for (var frame = 0; frame <= 42; frame += 1) {
      if (!mounted || generation != _effectGeneration) return;
      setState(() => _burstProgress = frame / 42);
      if (!await wait(const Duration(milliseconds: 20))) return;
    }
    setState(() => _burstProgress = null);

    for (var frame = 0; frame <= 36; frame += 1) {
      if (!mounted || generation != _effectGeneration) return;
      final opacity = frame / 36;
      final currentIds = _controller.state.elements.map((e) => e.id).toSet();
      setState(() {
        _effectOpacities = {
          for (final id in currentIds) id: id == winner.id ? 1 : opacity,
        };
      });
      if (!await wait(const Duration(milliseconds: 36))) return;
    }

    if (!mounted || generation != _effectGeneration) return;
    setState(() {
      _randomizerRunning = false;
      _effectOpacities = const {};
      _burstCenter = null;
      _burstProgress = null;
    });
  }

  void _toggleEntropy() {
    _entropyGeneration += 1;
    _entropyTimer?.cancel();
    setState(() => _entropyEnabled = !_entropyEnabled);
    if (!_entropyEnabled) return;
    _entropyTimer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => _fadeAndDeleteRandomElement(),
    );
  }

  Future<void> _fadeAndDeleteRandomElement() async {
    if (!_entropyEnabled || _randomizerRunning) return;
    final elements = _controller.state.elements;
    if (elements.isEmpty) return;
    final generation = _entropyGeneration;
    final victim = elements[_random.nextInt(elements.length)];
    for (var frame = 0; frame <= 24; frame += 1) {
      if (!mounted ||
          generation != _entropyGeneration ||
          !_entropyEnabled ||
          _randomizerRunning) {
        return;
      }
      final opacity = 1 - frame / 24;
      setState(() {
        _effectOpacities = {..._effectOpacities, victim.id: opacity};
      });
      await Future<void>.delayed(const Duration(milliseconds: 45));
    }
    if (!mounted || generation != _entropyGeneration || !_entropyEnabled)
      return;
    final current = _controller.state.elementById(victim.id);
    if (current != null) _controller.deleteElement(current);
    if (mounted) {
      setState(() {
        final next = Map<String, double>.from(_effectOpacities)
          ..remove(victim.id);
        _effectOpacities = next;
      });
    }
  }

  Map<String, Object?> _remotePoint(PhysicalPoint point) => {
    'x': point.xMm,
    'y': point.yMm,
  };

  PhysicalPoint? _pointFromRemote(Object? raw) {
    if (raw is! Map) return null;
    final x = raw['x'];
    final y = raw['y'];
    if (x is! num || y is! num) return null;
    return PhysicalPoint(x.toDouble(), y.toDouble());
  }

  void _syncRippleTicker() {
    if (_remoteControlState.rippleLevels.isEmpty) {
      _rippleTimer?.cancel();
      _rippleTimer = null;
      _lastRippleTickAt = null;
      return;
    }
    if (_rippleTimer != null) return;
    _lastRippleTickAt = DateTime.now();
    _rippleTimer = Timer.periodic(const Duration(milliseconds: 33), (_) {
      final now = DateTime.now();
      final previous = _lastRippleTickAt;
      _lastRippleTickAt = now;
      final dt = previous == null
          ? 0.033
          : now.difference(previous).inMicroseconds / 1000000;
      _rippleClock += dt.clamp(0.0, 0.1).toDouble();
      _toyRevision.value += 1;
    });
  }

  void _setRemoteControlState(RemoteBoardControlState next) {
    final liveIds = _controller.state.elements
        .map((element) => element.id)
        .toSet();
    final retained = next.retainElementIds(liveIds);
    setState(() => _remoteControlState = retained);
    _syncRippleTicker();
  }

  Future<void> _broadcastRemoteControlState() async {
    final session = _remoteSession;
    if (session == null || session.role != RemoteRole.display) return;
    await session.sendApp('controlState', {
      'role': session.role.name,
      'control': _remoteControlState.toJson(),
    });
  }

  Future<void> _sendRemoteControlCommand(
    String command, {
    Map<String, Object?> payload = const {},
  }) async {
    final session = _remoteSession;
    if (session == null || session.role != RemoteRole.controller) return;
    await session.sendApp('controlCommand', {'command': command, ...payload});
  }

  Future<void> _setBoardUnitInteractions(bool enabled) async {
    _setRemoteControlState(
      _remoteControlState.copyWith(displayInteractionsEnabled: enabled),
    );
    await _sendRemoteControlCommand(
      'setDisplayInteractions',
      payload: {'enabled': enabled},
    );
  }

  Future<void> _setBoardUnitShapesVisible(bool visible) async {
    _setRemoteControlState(
      _remoteControlState.copyWith(displayShapesVisible: visible),
    );
    await _sendRemoteControlCommand(
      'setDisplayShapesVisible',
      payload: {'visible': visible},
    );
  }

  Future<void> _toggleRippleFromLongPress(Offset localPosition) async {
    if (!_remoteControllerMode) return;
    final point = _toPhysical(localPosition);
    final target = _controller.hitTest(point, haloMm: _interactionHaloMm);
    if (target == null) return;
    final ripples = Map<String, RemoteRippleLevel>.from(
      _remoteControlState.rippleLevels,
    );
    final currentlyOn = ripples.containsKey(target.id);
    if (currentlyOn) {
      ripples.remove(target.id);
    } else {
      ripples[target.id] = RemoteRippleLevel.normal;
    }
    _setRemoteControlState(
      _remoteControlState.copyWith(rippleLevels: Map.unmodifiable(ripples)),
    );
    await _sendRemoteControlCommand(
      'setRipple',
      payload: {
        'elementId': target.id,
        'level': currentlyOn ? 0 : RemoteRippleLevel.normal.wireValue,
      },
    );
    HapticFeedback.mediumImpact();
  }

  Future<void> _clearAllRipples() async {
    _setRemoteControlState(_remoteControlState.clearRipples());
    await _sendRemoteControlCommand('clearRipples');
  }

  Future<void> _applyRemoteControlCommand(Map<String, Object?> payload) async {
    if (!_remoteDisplayMode) return;
    final command = payload['command'];
    var next = _remoteControlState;
    switch (command) {
      case 'setDisplayInteractions':
        next = next.copyWith(
          displayInteractionsEnabled: payload['enabled'] == true,
        );
      case 'setDisplayShapesVisible':
        next = next.copyWith(displayShapesVisible: payload['visible'] != false);
      case 'setRipple':
        final elementId = payload['elementId'];
        if (elementId is! String ||
            _controller.state.elementById(elementId) == null) {
          return;
        }
        final level = RemoteRippleLevel.fromWireValue(payload['level']);
        final ripples = Map<String, RemoteRippleLevel>.from(next.rippleLevels);
        if (level == null) {
          ripples.remove(elementId);
        } else {
          ripples[elementId] = level;
        }
        next = next.copyWith(rippleLevels: Map.unmodifiable(ripples));
      case 'clearRipples':
        next = next.clearRipples();
      default:
        return;
    }
    _setRemoteControlState(next);
    await _broadcastRemoteControlState();
  }

  void _applyRemoteControlState(Map<String, Object?> payload) {
    final raw = payload['control'];
    if (raw == null) return;
    _setRemoteControlState(RemoteBoardControlState.fromJson(raw));
  }

  Map<String, Object?> _remoteRuntimePayload() => {
    'origin': _remoteSession?.clientId,
    'activeToys': [for (final toy in _activeToys) toy.name],
    'toyClock': _toyClock,
    'effectOpacities': _effectOpacities,
    'burstCenter': _burstCenter == null ? null : _remotePoint(_burstCenter!),
    'burstProgress': _burstProgress,
    'ghostTrailActive': _ghostTrailActive,
    'ghostTrails': {
      for (final entry in _ghostTrails.entries)
        entry.key: [for (final point in entry.value) _remotePoint(point)],
    },
    'eventZoneCenter': _eventZoneCenter == null
        ? null
        : _remotePoint(_eventZoneCenter!),
    'eventZoneRadiusMm': _eventZoneRadiusMm,
    'eventZoneProgress': _eventZoneProgress,
    'eventZoneDismiss': _eventZoneDismiss,
    'turnTimerProgress': _turnTimerProgress,
    'radarAngleDegrees': _radarAngleDegrees,
    'redSweepY': _redSweepY,
    'projectiles': [
      for (final projectile in _projectiles)
        {
          'position': _remotePoint(projectile.position),
          'velocity': _remotePoint(projectile.velocity),
          'radiusMm': projectile.radiusMm,
          'ricochet': projectile.ricochet,
          'edgeHits': projectile.edgeHits,
          'escaping': projectile.escaping,
        },
    ],
    'impacts': [
      for (final impact in _impacts)
        {
          'position': _remotePoint(impact.position),
          'lifeSeconds': impact.lifeSeconds,
        },
    ],
    'sideGunAnglesDegrees': _sideGunAnglesDegrees,
    'sideGunAmmo': _sideGunAmmo,
    'constellationElementIds': _constellationElementIds,
    'checkerUnderlays': _checkerUnderlays,
    'roundedTriangleTips': _roundedTriangleTips,
    'dice': _diceSnapshot.toJson(),
    'secondDice': _secondDiceSnapshot.toJson(),
    'diceBubbleCount': _diceBubbleCount,
    'zendo': _zendoSnapshot.toJson(),
  };

  void _startRemoteRuntimePublisher() {
    _remoteRuntimeTimer?.cancel();
    _remoteRuntimeTimer = null;
    _lastRemoteRuntimeJson = null;
    if (_remoteSession?.role != RemoteRole.controller) return;
    _remoteRuntimeTimer = Timer.periodic(
      const Duration(milliseconds: 50),
      (_) => unawaited(_sendRemoteRuntimeIfChanged()),
    );
    unawaited(_sendRemoteRuntimeIfChanged(force: true));
  }

  Future<void> _sendRemoteRuntimeIfChanged({bool force = false}) async {
    final session = _remoteSession;
    if (session == null || session.role != RemoteRole.controller) return;
    if (!_remoteSeedReceived || !session.peerSeen) return;
    final payload = _remoteRuntimePayload();
    final encoded = jsonEncode(payload);
    if (!force && encoded == _lastRemoteRuntimeJson) return;
    _lastRemoteRuntimeJson = encoded;
    await session.sendApp('runtimeProposal', payload);
  }

  void _handleDiceSnapshot(DiceBubbleSnapshot snapshot) {
    _diceSnapshot = snapshot;
    _scheduleSave();
    unawaited(_sendRemoteRuntimeIfChanged());
  }

  void _handleSecondDiceSnapshot(DiceBubbleSnapshot snapshot) {
    _secondDiceSnapshot = snapshot;
    _scheduleSave();
    unawaited(_sendRemoteRuntimeIfChanged());
  }

  void _handleZendoSnapshot(ZendoStonesSnapshot snapshot) {
    _zendoSnapshot = snapshot;
    _scheduleSave();
    unawaited(_sendRemoteRuntimeIfChanged());
  }

  Future<void> _applyRemoteRuntime(Map<String, Object?> payload) async {
    if (_remoteSession == null || !mounted) return;
    final activeNames =
        (payload['activeToys'] as List?)?.whereType<String>() ??
        const Iterable<String>.empty();
    final active = <_ToyKind>{};
    for (final name in activeNames) {
      for (final toy in _ToyKind.values) {
        if (toy.name == name) active.add(toy);
      }
    }

    final opacities = <String, double>{};
    final rawOpacities = payload['effectOpacities'];
    if (rawOpacities is Map) {
      for (final entry in rawOpacities.entries) {
        if (entry.key is String && entry.value is num) {
          opacities[entry.key as String] = (entry.value as num).toDouble();
        }
      }
    }

    final trails = <String, List<PhysicalPoint>>{};
    final rawTrails = payload['ghostTrails'];
    if (rawTrails is Map) {
      for (final entry in rawTrails.entries) {
        if (entry.key is! String || entry.value is! List) continue;
        trails[entry.key as String] = [
          for (final rawPoint in entry.value as List)
            if (_pointFromRemote(rawPoint) case final point?) point,
        ];
      }
    }

    final projectiles = <ToyProjectile>[];
    final rawProjectiles = payload['projectiles'];
    if (rawProjectiles is List) {
      for (final raw in rawProjectiles) {
        if (raw is! Map) continue;
        final position = _pointFromRemote(raw['position']);
        final velocity = _pointFromRemote(raw['velocity']);
        final radius = raw['radiusMm'];
        if (position == null || velocity == null || radius is! num) continue;
        projectiles.add(
          ToyProjectile(
            position: position,
            velocity: velocity,
            radiusMm: radius.toDouble(),
            ricochet: raw['ricochet'] == true,
            edgeHits: (raw['edgeHits'] as num?)?.toInt() ?? 0,
            escaping: raw['escaping'] == true,
          ),
        );
      }
    }

    final impacts = <ToyImpact>[];
    final rawImpacts = payload['impacts'];
    if (rawImpacts is List) {
      for (final raw in rawImpacts) {
        if (raw is! Map) continue;
        final position = _pointFromRemote(raw['position']);
        final life = raw['lifeSeconds'];
        if (position == null || life is! num) continue;
        impacts.add(
          ToyImpact(position: position, lifeSeconds: life.toDouble()),
        );
      }
    }

    final angles = (payload['sideGunAnglesDegrees'] as List?)
        ?.whereType<num>()
        .map((value) => value.toDouble())
        .toList();
    final ammo = (payload['sideGunAmmo'] as List?)
        ?.whereType<num>()
        .map((value) => value.toInt())
        .toList();
    final constellation =
        (payload['constellationElementIds'] as List?)
            ?.whereType<String>()
            .toList() ??
        const <String>[];
    final dice = DiceBubbleSnapshot.fromJson(payload['dice']);
    final secondDice = DiceBubbleSnapshot.fromJson(payload['secondDice']);
    final zendo = ZendoStonesSnapshot.fromJson(payload['zendo']);

    _toyTicker?.cancel();
    _toyTicker = null;
    _lastToyTickAt = null;
    setState(() {
      _activeToys
        ..clear()
        ..addAll(active);
      _toyClock = (payload['toyClock'] as num?)?.toDouble() ?? _toyClock;
      _effectOpacities = opacities;
      _burstCenter = _pointFromRemote(payload['burstCenter']);
      _burstProgress = (payload['burstProgress'] as num?)?.toDouble();
      _ghostTrailActive = payload['ghostTrailActive'] == true;
      _ghostTrails
        ..clear()
        ..addAll(trails);
      _eventZoneCenter = _pointFromRemote(payload['eventZoneCenter']);
      _eventZoneRadiusMm = (payload['eventZoneRadiusMm'] as num?)?.toDouble();
      _eventZoneProgress = (payload['eventZoneProgress'] as num?)?.toDouble();
      _eventZoneDismiss =
          (payload['eventZoneDismiss'] as num?)?.toDouble() ?? 0;
      _turnTimerProgress = (payload['turnTimerProgress'] as num?)?.toDouble();
      _radarAngleDegrees =
          (payload['radarAngleDegrees'] as num?)?.toDouble() ?? 0;
      _redSweepY = (payload['redSweepY'] as num?)?.toDouble() ?? 0;
      _projectiles = projectiles;
      _impacts = impacts;
      if (angles != null && angles.length == _sideGunAnglesDegrees.length) {
        for (var i = 0; i < angles.length; i += 1) {
          _sideGunAnglesDegrees[i] = angles[i];
        }
      }
      if (ammo != null && ammo.length == _sideGunAmmo.length) {
        for (var i = 0; i < ammo.length; i += 1) {
          _sideGunAmmo[i] = ammo[i];
        }
      }
      _constellationElementIds = constellation;
      _checkerUnderlays = payload['checkerUnderlays'] == true;
      _roundedTriangleTips = payload['roundedTriangleTips'] != false;
      if (dice != null) _diceSnapshot = dice;
      if (secondDice != null) _secondDiceSnapshot = secondDice;
      _diceBubbleCount = ((payload['diceBubbleCount'] as num?)?.toInt() ??
              (active.contains(_ToyKind.wireDie) ? 1 : 0))
          .clamp(0, 3)
          .toInt();
      if (zendo != null) _zendoSnapshot = zendo;
    });
    _toyRevision.value += 1;
  }

  Future<void> _startRemoteSession(
    RemoteSession session, {
    bool showPairingDialog = true,
    String? pairingCode,
  }) async {
    final old = _remoteSession;
    final addTable = old?.role == RemoteRole.controller &&
        session.role == RemoteRole.controller;
    if (addTable) {
      final existing = _remoteTables.values
          .where((table) => table.session.roomId == session.roomId)
          .firstOrNull;
      if (existing != null) {
        await session.close();
        await _selectRemoteTable(existing);
        return;
      }
      await _flushRemotePublish();
      _rememberActiveTable();
    } else {
      for (final previous in _remoteSubscriptions.keys.toList()) {
        await _closeRemoteConnection(previous);
      }
    }
    if (!mounted) return;
    _remoteControllerAck.reset();
    if (session.role == RemoteRole.controller) {
      _remoteTables[session] = _RemoteTableConnection(
        session,
        '${tr('Table Display')} ${_nextRemoteTableNumber++}',
        BoardState.empty(),
      );
    }
    setState(() {
      _remoteSession = session;
      _remoteSeedReceived = session.role == RemoteRole.display;
      _remotePeerSeen = session.peerSeen;
      _remoteDisplayWidthMm = null;
      _remoteDisplayHeightMm = null;
      _remoteDisplayPixelsPerMm = null;
      _remoteControlState = const RemoteBoardControlState();
      _resetRemoteView();
    });
    if (addTable) {
      _applyingRemoteState = true;
      _controller.replaceState(BoardState.empty());
      _applyingRemoteState = false;
      await _applyRemoteRuntime({'activeToys': <String>[]});
    }
    _syncRippleTicker();
    _remoteRelayEpochs[session] = session.relayReconnectEpoch;
    final listener = () => _remoteSessionChanged(session);
    _remoteListeners[session] = listener;
    session.addListener(listener);
    final subscription = session.messages.listen((message) {
      // Preserve proposal -> authoritative state acknowledgement order. The
      // stream emits in order, but unawaited asynchronous handlers can cross.
      final previous = _remoteMessageQueues[session] ?? Future<void>.value();
      _remoteMessageQueues[session] = previous
          .then((_) => _handleRemoteMessage(message, session))
          .catchError((Object error, StackTrace stack) {
            debugPrint('Remote application message rejected: $error');
          });
    });
    _remoteSubscriptions[session] = subscription;
    final table = _remoteTables[session];
    if (table != null) {
      table.peerSeen = session.peerSeen;
    }
    await session.connect();
    if (!mounted || _remoteSession != session) return;
    _startRemoteRuntimePublisher();
    await _sendRemoteHello();
    if (showPairingDialog && pairingCode != null) {
      await _showPairingDialog(session, pairingCode: pairingCode);
    }
  }

  void _remoteSessionChanged(RemoteSession session) {
    if (!mounted) return;
    final lastRelayEpoch = _remoteRelayEpochs[session] ?? 0;
    final resubscribed = session.relayReconnectEpoch > lastRelayEpoch;
    if (resubscribed) {
      _remoteRelayEpochs[session] = session.relayReconnectEpoch;
    }
    if (_remoteSession != session) {
      final table = _remoteTables[session];
      final appeared = session.peerSeen && table?.peerSeen == false;
      if (table != null) {
        // A background Table connection must not retain editable authority
        // while its socket is disconnected.
        if (!session.peerSeen) table.seedReceived = false;
        table.peerSeen = session.peerSeen;
      }
      setState(() {});
      if (appeared || resubscribed) {
        unawaited(_sendRemoteHelloFor(session));
      }
      return;
    }
    final peerJustAppeared = session.peerSeen && !_remotePeerSeen;
    final peerJustLost = !session.peerSeen && _remotePeerSeen;
    _remotePeerSeen = session.peerSeen;
    if (peerJustLost && session.role == RemoteRole.controller) {
      _remoteControllerAck.reset();
      _remoteSeedReceived = false;
      _remotePublishTimer?.cancel();
      _remotePublishTimer = null;
      _remotePendingState = null;
      _remoteRuntimeTimer?.cancel();
      _remoteRuntimeTimer = null;
      _lastRemoteRuntimeJson = null;
      // An ongoing drag must not finalize into a ghost board proposal.
      _controller.cancelTransform();
      _clearGesture();
      _mouseTransform = false;
      _mouseEditTransform = false;
      _trackpadTransform = false;
      _desktopScrollEndTimer?.cancel();
      _desktopScrollEndTimer = null;
      _desktopScrollTransform = false;
    }
    final table = _remoteTables[session];
    if (table != null) table.peerSeen = session.peerSeen;
    setState(() {});
    if (resubscribed) {
      unawaited(_resendRemoteHandshake(session, afterRelayReconnect: true));
    } else if (peerJustAppeared) {
      unawaited(_resendRemoteHandshake(session));
    }
  }

  Future<void> _resendRemoteHandshake(
    RemoteSession session, {
    bool afterRelayReconnect = false,
  }) async {
    if (!mounted || _remoteSession != session ||
        (!session.peerSeen && !afterRelayReconnect)) return;
    await _sendRemoteHello();
    if (!mounted || _remoteSession != session) return;
    if (session.role == RemoteRole.display) {
      await _sendRemoteState('seed');
      await session.sendApp('runtime', _remoteRuntimePayload());
      await _broadcastRemoteControlState();
    }
  }

  Future<void> _sendRemoteHelloFor(RemoteSession session) async {
    await session.sendApp('hello', {
      'role': session.role.name,
      'creator': session.isCreator,
    });
  }

  void _captureRemoteDisplayMetrics(
    Map<String, Object?> payload, {
    RemoteRole? senderRole,
  }) {
    if (!_remoteControllerMode) return;
    final payloadRoleName = payload['role'];
    final payloadRole = RemoteRole.values
        .where((value) => value.name == payloadRoleName)
        .firstOrNull;
    final effectiveRole = payloadRole ?? senderRole;
    if (effectiveRole != RemoteRole.display) return;
    final width = (payload['widthMm'] as num?)?.toDouble();
    final height = (payload['heightMm'] as num?)?.toDouble();
    final pixelsPerMm = (payload['pixelsPerMm'] as num?)?.toDouble();
    if (width == null || height == null || width <= 0 || height <= 0) {
      return;
    }
    if (_remoteDisplayWidthMm == width &&
        _remoteDisplayHeightMm == height &&
        _remoteDisplayPixelsPerMm == pixelsPerMm) {
      return;
    }
    setState(() {
      _remoteDisplayWidthMm = width;
      _remoteDisplayHeightMm = height;
      _resetRemoteView();
      if (pixelsPerMm != null && pixelsPerMm > 0) {
        _remoteDisplayPixelsPerMm = pixelsPerMm;
      }
    });
    final table = _remoteTables[_remoteSession];
    if (table != null) {
      table.widthMm = width;
      table.heightMm = height;
      table.pixelsPerMm = pixelsPerMm;
    }
  }

  Future<void> _sendRemoteHello() async {
    final session = _remoteSession;
    if (session == null) return;
    final board = _physicalBoardSize();
    await session.sendApp('hello', {
      'role': session.role.name,
      'creator': session.isCreator,
      if (session.role == RemoteRole.display) 'widthMm': board.width,
      if (session.role == RemoteRole.display) 'heightMm': board.height,
      if (session.role == RemoteRole.display)
        'pixelsPerMm': widget.logicalPixelsPerMm,
    });
  }

  Future<void> _handleRemoteMessage(
    RemoteAppMessage message,
    RemoteSession session,
  ) async {
    if (!mounted || !_remoteSubscriptions.containsKey(session)) return;
    if (_remoteSession != session) {
      await _handleInactiveTableMessage(message, session);
      return;
    }

    switch (message.kind) {
      case 'hello':
        final table = _remoteTables[session];
        if (table != null) table.disconnected = false;
        final peerRoleName = message.payload['role'];
        final peerRole = RemoteRole.values
            .where((value) => value.name == peerRoleName)
            .firstOrNull;
        _captureRemoteDisplayMetrics(message.payload, senderRole: peerRole);
        if (session.role == RemoteRole.controller &&
            peerRole == RemoteRole.display) {
          await _sendRemoteHello();
        }
        if (session.role == RemoteRole.display &&
            peerRole == RemoteRole.controller) {
          await _sendRemoteState('seed');
          await session.sendApp('runtime', _remoteRuntimePayload());
          await _broadcastRemoteControlState();
        }

      case 'seed':
        if (session.role != RemoteRole.controller || !session.peerSeen ||
            _remoteSeedReceived) return;
        _captureRemoteDisplayMetrics(
          message.payload,
          senderRole: RemoteRole.display,
        );
        if (!await _applyRemoteState(message.payload)) return;
        _remoteControllerAck.reset();
        _applyRemoteControlState(message.payload);
        _remoteSeedReceived = true;
        _rememberActiveTable();
        _startRemoteRuntimePublisher();

      case 'proposal':
        if (session.role != RemoteRole.display || !session.peerSeen) return;
        if (!await _applyRemoteState(message.payload)) return;
        await _sendRemoteState('state');

      case 'state':
        // A late acknowledgement is not an initial seed. Reject it during
        // reconnect and do not roll back a newer Controller gesture.
        if (session.role != RemoteRole.controller ||
            !_remoteSeedReceived || !session.peerSeen) return;
        final rawAckState = message.payload['state'];
        if (rawAckState is! Map) return;
        try {
          final canonical = jsonEncode(
            RemoteBoardPrivacy.outbound(
              BoardState.fromJson(rawAckState.cast<String, Object?>()),
            ).toJson(),
          );
          if (_remoteControllerAck.wouldRollback(
              canonical,
              jsonEncode(RemoteBoardPrivacy.outbound(_controller.state).toJson()),
            )) return;
        } on Object {
          return;
        }
        _captureRemoteDisplayMetrics(
          message.payload,
          senderRole: RemoteRole.display,
        );
        if (!await _applyRemoteState(message.payload)) return;
        _applyRemoteControlState(message.payload);
        _rememberActiveTable();

      case 'runtimeProposal':
        if (session.role != RemoteRole.display) return;
        await _applyRemoteRuntime(message.payload);
        await session.sendApp('runtime', message.payload);

      case 'runtime':
        if (session.role != RemoteRole.controller) return;
        final origin = message.payload['origin'];
        if (origin != session.clientId) {
          await _applyRemoteRuntime(message.payload);
          final table = _remoteTables[session];
          if (table != null) table.runtime = message.payload;
        }

      case 'controlCommand':
        if (session.role == RemoteRole.display) {
          await _applyRemoteControlCommand(message.payload);
        }

      case 'controlState':
        if (session.role == RemoteRole.controller) {
          _applyRemoteControlState(message.payload);
        }

      case 'role':
        if (session.multipleControllers) return;
        final peerRoleName = message.payload['role'];
        final peerRole = RemoteRole.values
            .where((value) => value.name == peerRoleName)
            .firstOrNull;
        if (peerRole == null) return;
        for (final other in _remoteTables.keys.toList()) {
          if (other != session) await _closeRemoteConnection(other);
        }
        _remoteControllerAck.reset();
        await session.setRole(peerRole.other, announce: false);
        _updateRemoteTableRole(session);
        setState(() {
          _remoteSeedReceived = session.role == RemoteRole.display;
          _remoteDisplayWidthMm = null;
          _remoteDisplayHeightMm = null;
          _remoteDisplayPixelsPerMm = null;
          _remoteControlState = const RemoteBoardControlState();
          _resetRemoteView();
        });
        _syncRippleTicker();
        _startRemoteRuntimePublisher();
        await _sendRemoteHello();
        if (session.role == RemoteRole.display) {
          await _sendRemoteState('seed');
          await session.sendApp('runtime', _remoteRuntimePayload());
          await _broadcastRemoteControlState();
        }

      case 'disconnect':
        final table = _remoteTables[session];
        if (table != null) setState(() => table.disconnected = true);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                tr(
                  session.multipleControllers
                      ? 'A Remote controller disconnected.'
                      : 'Remote device disconnected.',
                ),
              ),
            ),
          );
        }
    }
  }

  Future<void> _handleInactiveTableMessage(
    RemoteAppMessage message,
    RemoteSession session,
  ) async {
    final table = _remoteTables[session];
    if (table == null) return;
    switch (message.kind) {
      case 'hello':
        table.disconnected = false;
        _captureInactiveTableMetrics(table, message.payload);
        await _sendRemoteHelloFor(session);
      case 'seed':
      case 'state':
        // An inactive Controller also requires a genuine initial seed after
        // reconnect. A state echo cannot establish board authority.
        if (!session.peerSeen ||
            (message.kind == 'state' && !table.seedReceived) ||
            (message.kind == 'seed' && table.seedReceived)) return;
        table.disconnected = false;
        _captureInactiveTableMetrics(table, message.payload);
        final raw = message.payload['state'];
        if (raw is! Map) return;
        try {
          table.state = RemoteBoardPrivacy.inbound(
            BoardState.fromJson(raw.cast<String, Object?>()),
            table.state,
          );
        } on Object {
          return;
        }
        final selected = message.payload['selectedId'];
        table.selectedId = selected is String ? selected : null;
        final control = message.payload['control'];
        if (control != null) {
          table.control = RemoteBoardControlState.fromJson(control);
        }
        table.seedReceived = true;
        if (mounted) setState(() {});
      case 'runtime':
        table.disconnected = false;
        if (message.payload['origin'] != session.clientId) {
          table.runtime = message.payload;
        }
      case 'controlState':
        final control = message.payload['control'];
        if (control != null) {
          table.control = RemoteBoardControlState.fromJson(control);
        }
      case 'role':
        await _selectRemoteTable(table);
        if (mounted && _remoteSession == session) {
          await _handleRemoteMessage(message, session);
        }
      case 'disconnect':
        setState(() => table.disconnected = true);
      default:
        break;
    }
  }

  void _captureInactiveTableMetrics(
    _RemoteTableConnection table,
    Map<String, Object?> payload,
  ) {
    final width = (payload['widthMm'] as num?)?.toDouble();
    final height = (payload['heightMm'] as num?)?.toDouble();
    if (width == null || height == null || width <= 0 || height <= 0) return;
    table.widthMm = width;
    table.heightMm = height;
    table.pixelsPerMm = (payload['pixelsPerMm'] as num?)?.toDouble();
  }

  Future<bool> _applyRemoteState(Map<String, Object?> payload) async {
    final rawState = payload['state'];
    if (rawState is! Map) return false;
    try {
      final state = RemoteBoardPrivacy.inbound(
        BoardState.fromJson(rawState.cast<String, Object?>()),
        _controller.state,
      );
      _applyingRemoteState = true;
      _controller.replaceState(state);
      final selected = payload['selectedId'];
      setState(() => _selectedId = selected is String ? selected : null);
      return true;
    } on Object {
      // A malformed packet must never unlock or overwrite Remote authority.
      return false;
    } finally {
      _applyingRemoteState = false;
    }
  }

  void _scheduleRemotePublish() {
    final session = _remoteSession;
    if (session == null || _applyingRemoteState) return;
    if (session.role == RemoteRole.controller &&
        (!_remoteSeedReceived || !session.peerSeen)) {
      return;
    }

    _remotePendingState = _controller.state;
    if (session.role == RemoteRole.controller) {
      _remoteControllerAck.localChanged(
        jsonEncode(RemoteBoardPrivacy.outbound(_remotePendingState!).toJson()),
      );
    }
    if (_remotePublishTimer != null) return;
    _remotePublishTimer = Timer(const Duration(milliseconds: 50), () {
      _remotePublishTimer = null;
      unawaited(_flushRemotePublish());
    });
  }

  Future<void> _flushRemotePublish() async {
    final state = _remotePendingState;
    _remotePendingState = null;
    final session = _remoteSession;
    if (state == null || session == null) return;
    if (session.role == RemoteRole.controller &&
        (!_remoteSeedReceived || !session.peerSeen)) {
      return;
    }

    await _sendRemoteState(
      session.role == RemoteRole.display ? 'state' : 'proposal',
      state: state,
    );
  }

  Future<void> _sendRemoteState(String kind, {BoardState? state}) async {
    final session = _remoteSession;
    if (session == null) return;
    if (kind == 'proposal' &&
        session.role == RemoteRole.controller &&
        (!_remoteSeedReceived || !session.peerSeen)) {
      return;
    }
    if (kind == 'proposal' && session.role == RemoteRole.controller) {
      _remoteControllerAck.proposed(
        jsonEncode(RemoteBoardPrivacy.outbound(state ?? _controller.state).toJson()),
      );
    }
    final board = _physicalBoardSize();
    await session.sendApp(kind, {
      'role': session.role.name,
      'origin': session.clientId,
      'state': RemoteBoardPrivacy.outbound(state ?? _controller.state).toJson(),
      'selectedId': _selectedId,
      if (session.role == RemoteRole.display) 'widthMm': board.width,
      if (session.role == RemoteRole.display) 'heightMm': board.height,
      if (session.role == RemoteRole.display)
        'pixelsPerMm': widget.logicalPixelsPerMm,
      if (session.role == RemoteRole.display)
        'control': _remoteControlState.toJson(),
    });
  }

  Future<void> _showPairingDialog(
    RemoteSession session, {
    required String pairingCode,
  }) async {
    if (!mounted || _remoteSession != session) return;
    final normalizedCode = RemoteSession.normalizePairingCode(pairingCode);
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AnimatedBuilder(
        animation: session,
        builder: (context, _) => AlertDialog(
          title: Text(
            tr(
              session.role == RemoteRole.display
                  ? (session.peerSeen ? 'Add Controller' : 'Pair Controller')
                  : 'Pair Table Display',
            ),
          ),
          content: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 340),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  tr(
                    'Enter this same code on the other device and choose the opposite role.',
                  ),
                  textAlign: TextAlign.center,
                ),
                if (session.role == RemoteRole.controller &&
                    _remoteTables.length > 1) ...[
                  const SizedBox(height: 8),
                  Text(
                    tr('Use a different code for each Table Display.'),
                    textAlign: TextAlign.center,
                  ),
                ],
                const SizedBox(height: 12),
                SelectableText(
                  normalizedCode,
                  style: const TextStyle(
                    fontSize: 34,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 7,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  session.peerSeen
                      ? '${tr('Paired')} · ${_translatedRemoteTransportLabel(session)}'
                      : session.phase == RemoteConnectionPhase.failed
                      ? tr('Pairing service unavailable.')
                      : '${tr('Waiting for the other device')} · ${_translatedRemoteTransportLabel(session)}',
                  textAlign: TextAlign.center,
                ),
                if (session.errorMessage case final error?) ...[
                  const SizedBox(height: 8),
                  Text(
                    tr(error),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Colors.orangeAccent),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton.icon(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: normalizedCode));
                if (!dialogContext.mounted) return;
                ScaffoldMessenger.of(dialogContext).showSnackBar(
                  SnackBar(content: Text(tr('Pairing code copied.'))),
                );
              },
              icon: const Icon(Icons.copy),
              label: Text(tr('Copy Code')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text(tr(session.peerSeen ? 'Done' : 'Hide')),
            ),
          ],
        ),
      ),
    );
  }

  Future<String?> _requestRemotePairingCode(RemoteRole role) async {
    final controller = TextEditingController();
    String? validationError;
    final code = await showDialog<String>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) {
          void submit() {
            final normalized = RemoteSession.normalizePairingCode(
              controller.text,
            );
            if (!RemoteSession.isValidPairingCode(normalized)) {
              setDialogState(() {
                validationError = tr('Enter exactly 6 letters or digits.');
              });
              return;
            }
            Navigator.pop(dialogContext, normalized);
          }

          return AlertDialog(
            title: Text('${tr(role.label)} · ${tr('Pair by Code')}'),
            content: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 340),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (role == RemoteRole.controller &&
                      _remoteTables.isNotEmpty) ...[
                    Text(
                      tr('Use a different code for each Table Display.'),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 8),
                  ],
                  Text(
                    tr('Type the same 6-character code on both devices.'),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: controller,
                    autofocus: true,
                    textCapitalization: TextCapitalization.characters,
                    autocorrect: false,
                    enableSuggestions: false,
                    maxLength: RemoteSession.pairingCodeLength,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                      LengthLimitingTextInputFormatter(
                        RemoteSession.pairingCodeLength,
                      ),
                    ],
                    decoration: InputDecoration(
                      labelText: tr('Pairing code'),
                      hintText: 'K7M4Q2',
                      errorText: validationError,
                    ),
                    onChanged: (_) {
                      if (validationError != null) {
                        setDialogState(() => validationError = null);
                      }
                    },
                    onSubmitted: (_) => submit(),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: Text(tr('Cancel')),
              ),
              FilledButton(onPressed: submit, child: Text(tr('Pair'))),
            ],
          );
        },
      ),
    );
    controller.dispose();
    return code;
  }

  Future<void> _startRemoteByCode(RemoteRole role) async {
    final code = await _requestRemotePairingCode(role);
    if (!mounted || code == null) return;
    final session = await RemoteSession.fromPairingCode(code, role);
    if (!mounted) {
      await session.close();
      return;
    }
    await _startRemoteSession(session, pairingCode: code);
  }

  Future<void> _showRemoteSetup(RemoteRole role) =>
      _startRemoteByCode(role);

  Future<void> _closeRemoteConnection(RemoteSession session) async {
    _remoteRelayEpochs.remove(session);
    _remoteMessageQueues.remove(session);
    final subscription = _remoteSubscriptions.remove(session);
    if (subscription != null) await subscription.cancel();
    final listener = _remoteListeners.remove(session);
    if (listener != null) session.removeListener(listener);
    _remoteTables.remove(session);
    await session.close();
  }

  Future<void> _disconnectRemote() async {
    final session = _remoteSession;
    if (session == null) return;
    await _flushRemotePublish();
    await _closeRemoteConnection(session);
    _remotePublishTimer?.cancel();
    _remotePublishTimer = null;
    _remoteRuntimeTimer?.cancel();
    _remoteRuntimeTimer = null;
    _lastRemoteRuntimeJson = null;
    _remotePendingState = null;
    if (!mounted) return;
    final next = _remoteTables.values.firstOrNull;
    if (next != null) {
      setState(() => _remoteSession = null);
      await _selectRemoteTable(next);
      return;
    }
    setState(() {
      _remoteSession = null;
      _remoteSeedReceived = false;
      _remotePeerSeen = false;
      _remoteDisplayWidthMm = null;
      _remoteDisplayHeightMm = null;
      _remoteDisplayPixelsPerMm = null;
      _remoteControlState = const RemoteBoardControlState();
      _resetRemoteView();
    });
    _syncRippleTicker();
  }

  Future<void> _swapRemoteRoles() async {
    final session = _remoteSession;
    if (session == null || session.multipleControllers ||
        _remoteTables.length > 1) return;
    _remoteControllerAck.reset();
    await session.setRole(session.role.other);
    _updateRemoteTableRole(session);
    setState(() {
      _remoteSeedReceived = session.role == RemoteRole.display;
      _remoteDisplayWidthMm = null;
      _remoteDisplayHeightMm = null;
      _remoteDisplayPixelsPerMm = null;
      _remoteControlState = const RemoteBoardControlState();
      _resetRemoteView();
    });
    _syncRippleTicker();
    _startRemoteRuntimePublisher();
    await _sendRemoteHello();
    if (session.role == RemoteRole.display) {
      await _sendRemoteState('seed');
      await session.sendApp('runtime', _remoteRuntimePayload());
      await _broadcastRemoteControlState();
    }
  }

  void _updateRemoteTableRole(RemoteSession session) {
    if (session.role == RemoteRole.display) {
      _remoteTables.remove(session);
    } else {
      _remoteTables.putIfAbsent(
        session,
        () => _RemoteTableConnection(
          session,
          tr('Table Display'),
          _controller.state,
        ),
      );
    }
  }

  Future<void> _showAddControllerPairing(RemoteSession session) async {
    final code = session.pairingCode;
    if (code == null) return;
    await _showPairingDialog(session, pairingCode: code);
  }

  Future<void> _renameRemoteTable(_RemoteTableConnection table) async {
    final controller = TextEditingController(text: table.nickname);
    final name = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(tr('Table Display')),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 32,
          decoration: InputDecoration(labelText: tr('Nickname')),
          onSubmitted: (value) => Navigator.pop(dialogContext, value.trim()),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(tr('Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, controller.text.trim()),
            child: Text(tr('Save')),
          ),
        ],
      ),
    );
    controller.dispose();
    if (mounted && name != null && name.isNotEmpty &&
        _remoteTables.containsKey(table.session)) {
      setState(() => table.nickname = name);
    }
  }

  Widget _remoteTableStrip() {
    if (!_remoteControllerMode) return const SizedBox.shrink();
    final tables = _remoteTables.values.toList();
    return Material(
      color: const Color(0xC9171717),
      borderRadius: BorderRadius.circular(10),
      child: SizedBox(
        width: math.min(320.0, MediaQuery.sizeOf(context).width - 16),
        height: 88,
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: [
            for (final table in tables)
              InkWell(
                onTap: () => unawaited(_selectRemoteTable(table)),
                onLongPress: () => unawaited(_renameRemoteTable(table)),
                child: Container(
                  width: 90,
                  margin: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    border: Border.all(
                      color: table.session == _remoteSession
                          ? Colors.white
                          : const Color(0xFF777777),
                      width: table.session == _remoteSession ? 2 : 1,
                    ),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Column(
                    children: [
                      SizedBox(
                        width: 80,
                        height: 53,
                        child: ClipRect(
                          child: FittedBox(
                            fit: BoxFit.contain,
                            child: SizedBox(
                              width: table.widthMm ?? 200.0,
                              height: table.heightMm ?? 120.0,
                              child: CustomPaint(
                                painter: BoardPainter(
                                  state: table.session == _remoteSession
                                      ? _controller.state
                                      : table.state,
                                  logicalPixelsPerMm: 1,
                                  geometry: _controller.geometry,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      Row(
                        children: [
                          Icon(Icons.circle, size: 7,
                            color: table.session.peerSeen && !table.disconnected
                                ? Colors.lightGreenAccent
                                : Colors.orangeAccent),
                          const SizedBox(width: 3),
                          Expanded(
                            child: Text(table.nickname,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            IconButton(
              tooltip: tr('Pair Table Display'),
              onPressed: () => unawaited(_startRemoteByCode(RemoteRole.controller)),
              icon: const Icon(Icons.add),
            ),
          ],
        ),
      ),
    );
  }

  Widget _remoteTableSidebar() {
    final width = _remoteSidebarWidth;
    final safe = MediaQuery.viewPaddingOf(context);
    return Positioned(
      top: safe.top + 8,
      right: safe.right + 8,
      bottom: safe.bottom + 8,
      width: width - 16,
      child: Material(
        color: const Color(0xC9171717),
        borderRadius: BorderRadius.circular(10),
        child: ListView(
          padding: const EdgeInsets.all(8),
          children: [
            for (final table in _remoteTables.values)
              if (table.session != _remoteSession)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: InkWell(
                    onTap: () => unawaited(_selectRemoteTable(table)),
                    onLongPress: () => unawaited(_renameRemoteTable(table)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          table.nickname,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 13),
                        ),
                        const SizedBox(height: 4),
                        Container(
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: const Color(0xFF777777),
                              width: 1,
                            ),
                          ),
                          child: AspectRatio(
                            aspectRatio: (table.widthMm ?? 200.0) /
                                (table.heightMm ?? 120.0),
                            child: FittedBox(
                              fit: BoxFit.fill,
                              child: SizedBox(
                                width: table.widthMm ?? 200.0,
                                height: table.heightMm ?? 120.0,
                                child: CustomPaint(
                                  painter: BoardPainter(
                                    state: table.state,
                                    logicalPixelsPerMm: 1,
                                    geometry: _controller.geometry,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            TextButton.icon(
              onPressed: () =>
                  unawaited(_startRemoteByCode(RemoteRole.controller)),
              icon: const Icon(Icons.add),
              label: Text(tr('Pair Table Display')),
            ),
          ],
        ),
      ),
    );
  }

  String _translatedRemoteTransportLabel(RemoteSession session) {
    final raw = session.transportLabel;
    final countMatch = RegExp(
      r'^Encrypted relay · (\d+) controllers$',
    ).firstMatch(raw);
    if (countMatch != null) {
      return '${tr('Encrypted relay')} · ${countMatch.group(1)} ${tr('controllers')}';
    }
    if (raw == 'Encrypted relay · multiple controllers') {
      return '${tr('Encrypted relay')} · ${tr('multiple controllers')}';
    }
    return tr(raw);
  }

  String _translatedRemoteStatus(RemoteSession session) =>
      '${tr(session.role.label)} · ${_translatedRemoteTransportLabel(session)}';

  Future<void> _showRemoteMenu() async {
    final session = _remoteSession;
    if (session == null) {
      final choice = await _showCompactMenu([
        _compactMenuItem(
          'display',
          Icons.desktop_windows_outlined,
          'This Device: Table Display',
        ),
        _compactMenuItem('controller', Icons.tune, 'This Device: Controller'),
      ]);
      if (!mounted || choice == null) return;
      final role = choice == 'display'
          ? RemoteRole.display
          : RemoteRole.controller;
      await _showRemoteSetup(role);
      return;
    }

    final items = <PopupMenuEntry<String>>[
      _compactMenuItem(
        'status',
        Icons.link,
        _translatedRemoteStatus(session),
        enabled: false,
      ),
      if (!session.peerSeen)
        _compactMenuItem(
          'code',
          Icons.pin_outlined,
          'Pair with 6-Character Code',
        ),
      if (session.role == RemoteRole.display &&
          session.peerSeen &&
          session.pairingCode != null)
        _compactMenuItem(
          'addController',
          Icons.person_add_alt_1_outlined,
          'Add Another Controller',
        ),
      if (session.role == RemoteRole.controller && session.peerSeen) ...[
        _compactMenuItem(
          'boardInteraction',
          Icons.touch_app_outlined,
          'Table Display Shape Interaction',
          checked: _remoteControlState.displayInteractionsEnabled,
        ),
        _compactMenuItem(
          'shapeVisibility',
          Icons.visibility_outlined,
          'Table Display Shapes Visible',
          checked: _remoteControlState.displayShapesVisible,
        ),
        _compactMenuItem(
          'clearRipples',
          Icons.waves_outlined,
          'Turn Off All Ripples',
          enabled: _remoteControlState.rippleLevels.isNotEmpty,
        ),
      ],
      if (session.role == RemoteRole.controller)
        _compactMenuItem('addTable', Icons.add_to_photos_outlined,
          'Pair Table Display'),
      if (session.role == RemoteRole.controller)
        _compactMenuItem('nickname', Icons.edit_outlined, 'Nickname'),
      _compactMenuItem(
        'swap',
        Icons.swap_horiz,
        'Swap Roles',
        enabled: !session.multipleControllers && _remoteTables.length <= 1,
      ),
      _compactMenuItem('disconnect', Icons.link_off, 'Disconnect'),
    ];

    final choice = await _showCompactMenu(items);
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'code':
        await _disconnectRemote();
        if (!mounted) return;
        await _startRemoteByCode(session.role);
      case 'addTable':
        await _startRemoteByCode(RemoteRole.controller);
      case 'nickname':
        final table = _remoteTables[session];
        if (table != null) await _renameRemoteTable(table);
      case 'addController':
        await _showAddControllerPairing(session);
      case 'boardInteraction':
        await _setBoardUnitInteractions(
          !_remoteControlState.displayInteractionsEnabled,
        );
      case 'shapeVisibility':
        await _setBoardUnitShapesVisible(
          !_remoteControlState.displayShapesVisible,
        );
      case 'clearRipples':
        await _clearAllRipples();
      case 'swap':
        await _swapRemoteRoles();
      case 'disconnect':
        await _disconnectRemote();
    }
  }

  Widget _remoteStatusButton() {
    final session = _remoteSession;
    if (session == null) return const SizedBox.shrink();
    final status = IconButton(
      tooltip: _translatedRemoteStatus(session),
      onPressed: _showRemoteMenu,
      icon: Icon(
        session.peerSeen ? Icons.link : Icons.link_off,
        color: session.peerSeen ? Colors.white70 : Colors.orangeAccent,
      ),
    );
    if (session.role != RemoteRole.display) return status;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        status,
        IconButton(
          tooltip: tr('Disconnect Table Display'),
          visualDensity: VisualDensity.compact,
          onPressed: _disconnectRemote,
          icon: const Icon(Icons.link_off, color: Colors.white70),
        ),
      ],
    );
  }

  Widget _remoteControllerQuickControls() {
    if (_remoteControllerInputBlocked ||
        !_remoteControllerMode ||
        _remoteSession?.peerSeen != true) {
      return const SizedBox.shrink();
    }
    return Material(
      color: const Color(0xAA171717),
      borderRadius: BorderRadius.circular(10),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            tooltip: tr('Table Display shape interaction'),
            visualDensity: VisualDensity.compact,
            onPressed: () => unawaited(
              _setBoardUnitInteractions(
                !_remoteControlState.displayInteractionsEnabled,
              ),
            ),
            icon: Icon(
              Icons.touch_app_outlined,
              color: _remoteControlState.displayInteractionsEnabled
                  ? Colors.white
                  : Colors.white54,
            ),
          ),
          IconButton(
            tooltip: tr('Table Display shapes visible'),
            visualDensity: VisualDensity.compact,
            onPressed: () => unawaited(
              _setBoardUnitShapesVisible(
                !_remoteControlState.displayShapesVisible,
              ),
            ),
            icon: Icon(
              _remoteControlState.displayShapesVisible
                  ? Icons.visibility_outlined
                  : Icons.visibility_off_outlined,
              color: _remoteControlState.displayShapesVisible
                  ? Colors.white
                  : Colors.white54,
            ),
          ),
          IconButton(
            tooltip: tr('Turn off all ripples'),
            visualDensity: VisualDensity.compact,
            onPressed: _remoteControlState.rippleLevels.isEmpty
                ? null
                : () => unawaited(_clearAllRipples()),
            icon: const Icon(Icons.waves_outlined),
          ),
        ],
      ),
    );
  }

  Widget _remoteViewControls() => Material(
    color: const Color(0xAA171717),
    borderRadius: BorderRadius.circular(10),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: tr('Zoom out'),
          visualDensity: VisualDensity.compact,
          onPressed: _remoteView.zoom <= RemoteViewTransform.minZoom
              ? null
              : () => _changeRemoteZoom(1 / 1.5),
          icon: const Icon(Icons.remove),
        ),
        Text('${(_remoteView.zoom * 100).round()}%'),
        IconButton(
          tooltip: tr('Zoom in'),
          visualDensity: VisualDensity.compact,
          onPressed: _remoteView.zoom >= RemoteViewTransform.maxZoom
              ? null
              : () => _changeRemoteZoom(1.5),
          icon: const Icon(Icons.add),
        ),
        IconButton(
          tooltip: tr('Pan view'),
          visualDensity: VisualDensity.compact,
          onPressed: () => setState(() => _remotePanMode = !_remotePanMode),
          icon: Icon(
            Icons.pan_tool_alt_outlined,
            color: _remotePanMode ? Colors.white : Colors.white54,
          ),
        ),
        IconButton(
          tooltip: tr('Reset view'),
          visualDensity: VisualDensity.compact,
          onPressed: _remoteView.zoom == 1 && _remoteView.pan == Offset.zero
              ? null
              : () => setState(() => _remoteView = const RemoteViewTransform()),
          icon: const Icon(Icons.center_focus_weak),
        ),
      ],
    ),
  );

  void _scheduleSave() {
    // Do not rebuild the full persisted board on every drag frame.
    _savePending = true;
    _saveDebounceTimer?.cancel();
    _saveDebounceTimer = Timer(const Duration(milliseconds: 400), () {
      _saveDebounceTimer = null;
      unawaited(_flushPendingSave());
    });
  }

  Future<void> _flushPendingSave() async {
    _saveDebounceTimer?.cancel();
    _saveDebounceTimer = null;
    if (!_savePending) return;
    _savePending = false;
    try {
      await _store.save(_stateForPersistence());
    } on Object {
      // Persistence must never block interaction. A later state change retries.
    }
  }

  void _refresh() {
    if (!mounted) return;
    _observeOnboardingState();
    _elementVerticalBounds.clear();
    if (_ghostTrailActive) {
      final liveIds = _controller.state.elements
          .map((element) => element.id)
          .toSet();
      _ghostTrails.removeWhere((id, _) => !liveIds.contains(id));
      for (final element in _controller.state.elements) {
        final trail = _ghostTrails.putIfAbsent(
          element.id,
          () => <PhysicalPoint>[],
        );
        if (trail.isEmpty || trail.last.distanceTo(element.position) >= 2.4) {
          trail.add(element.position);
          if (trail.length > 84) trail.removeAt(0);
        }
      }
    }
    final liveIds = _controller.state.elements.map((e) => e.id).toSet();
    _constellationElementIds = [
      for (final id in _constellationElementIds)
        if (liveIds.contains(id)) id,
    ];
    final retainedControls = _remoteControlState.retainElementIds(liveIds);
    final ripplesChanged = !identical(retainedControls, _remoteControlState);
    setState(() {
      if (_selectedId != null &&
          _controller.state.elementById(_selectedId!) == null) {
        _selectedId = null;
      }
      if (ripplesChanged) _remoteControlState = retainedControls;
    });
    if (ripplesChanged) {
      _syncRippleTicker();
      if (_remoteDisplayMode) unawaited(_broadcastRemoteControlState());
    }
    _scheduleSave();
    _scheduleRemotePublish();
  }

  PhysicalPoint _toPhysical(Offset point) =>
      PhysicalPoint(point.dx / _pixelsPerMm, point.dy / _pixelsPerMm);

  LightElement? get _selected =>
      _selectedId == null ? null : _controller.state.elementById(_selectedId!);

  bool _containsPoint(LightElement element, PhysicalPoint point) {
    final polygon = polygonForElement(element, _controller.geometry);
    double? sign;
    for (var i = 0; i < polygon.length; i += 1) {
      final a = polygon[i];
      final b = polygon[(i + 1) % polygon.length];
      final cross =
          (b.xMm - a.xMm) * (point.yMm - a.yMm) -
          (b.yMm - a.yMm) * (point.xMm - a.xMm);
      if (cross.abs() < 0.0001) continue;
      final currentSign = cross.sign;
      sign ??= currentSign;
      if (currentSign != sign) return false;
    }
    return true;
  }

  LightElement? _exactHit(PhysicalPoint point) {
    for (final element in _controller.state.elements.reversed) {
      if (_containsPoint(element, point)) return element;
    }
    return null;
  }

  bool _footprintAtGlobalPosition(Offset globalPosition) {
    final board = _boardInputKey.currentContext?.findRenderObject();
    if (board is! RenderBox || !board.hasSize) return false;
    final point = board.globalToLocal(globalPosition);
    if (!board.size.contains(point)) return false;
    // The visible polygon, not the gesture halo or a rectangular button
    // boundary, decides whether a toy control yields to the footprint.
    return _exactHit(_toPhysical(point)) != null;
  }

  void _handleDoubleTapDown(TapDownDetails details) {
    if (_creditsVisible) return;
    final point = _toPhysical(details.localPosition);
    final target = _controller.hitTest(point, haloMm: _interactionHaloMm);
    if (target == null) {
      _controller.createAt(point, mode: _zendoPieceMode);
    } else {
      _controller.cycleSizeOrDelete(target, mode: _zendoPieceMode);
    }
    HapticFeedback.selectionClick();
  }

  void _onScaleStart(ScaleStartDetails details) {
    if (_mouseTransform || _creditsVisible) return;
    final point = _toPhysical(details.localFocalPoint);
    _preciseTarget = _exactHit(point);
    _transformTarget = _controller.hitTest(point, haloMm: _interactionHaloMm);
    _oneFingerStart = point;
    _oneFingerLast = point;
    _oneFingerPath
      ..clear()
      ..add(point);
    _lastRotation = 0;
    _transformStarted = false;
    _transformTranslated = false;
    if (_transformTarget != null) {
      setState(() => _selectedId = _transformTarget!.id);
    }

    if (details.pointerCount >= 2 && _transformTarget != null) {
      _controller.beginTransform(_transformTarget!);
      _transformStarted = true;
    }
  }

  void _onScaleUpdate(ScaleUpdateDetails details) {
    if (_mouseTransform || _creditsVisible) return;
    final current = _toPhysical(details.localFocalPoint);

    if (details.pointerCount >= 2) {
      _transformTarget ??= _controller.hitTest(
        current,
        haloMm: _interactionHaloMm,
      );
      final target = _transformTarget;
      if (target == null) return;
      if (!_transformStarted) {
        _controller.beginTransform(target);
        _transformStarted = true;
        _lastRotation = details.rotation;
        return;
      }
      final delta = PhysicalPoint(
        details.focalPointDelta.dx / _pixelsPerMm,
        details.focalPointDelta.dy / _pixelsPerMm,
      );
      final rotationDelta = details.rotation - _lastRotation;
      _lastRotation = details.rotation;
      if (delta.distanceTo(PhysicalPoint.zero) > 0.35) {
        _transformTranslated = true;
      }
      if (rotationDelta.abs() > 0.025) {
        _transformRotated = true;
      }
      _queueTransform(delta, rotationDelta);
      return;
    }

    if (_transformStarted) return;
    _oneFingerLast = current;
    if (_oneFingerPath.isEmpty ||
        _oneFingerPath.last.distanceTo(current) >= 0.7) {
      _oneFingerPath.add(current);
    }
  }

  void _queueTransform(PhysicalPoint delta, double rotationDelta) {
    _pendingTransformDelta = _pendingTransformDelta + delta;
    _pendingTransformRotation += rotationDelta;
    if (_transformFrameScheduled) return;
    _transformFrameScheduled = true;
    SchedulerBinding.instance.scheduleFrameCallback((_) {
      _transformFrameScheduled = false;
      _flushQueuedTransform();
    });
  }

  void _flushQueuedTransform() {
    final delta = _pendingTransformDelta;
    final rotation = _pendingTransformRotation;
    _pendingTransformDelta = PhysicalPoint.zero;
    _pendingTransformRotation = 0;
    if (!_transformStarted ||
        (delta == PhysicalPoint.zero && rotation.abs() < 0.000001)) {
      return;
    }
    _controller.transformBy(delta, rotation);
  }

  void _onScaleEnd(ScaleEndDetails details) {
    if (_mouseTransform || _creditsVisible) return;
    if (_transformStarted) {
      _flushQueuedTransform();
      _endTransformWithSnaps();
      HapticFeedback.lightImpact();
      _clearGesture();
      return;
    }

    final start = _oneFingerStart;
    final end = _oneFingerLast;
    if (start == null || end == null) {
      _clearGesture();
      return;
    }

    // Include the final touch position even when it was below the sampling
    // threshold, so a fast loop is not incorrectly treated as open.
    if (_oneFingerPath.isNotEmpty &&
        _oneFingerPath.last.distanceTo(end) > 0.01) {
      _oneFingerPath.add(end);
    }
    final encircled = _recognizeEncirclement();
    if (encircled != null) {
      _controller.toggleIllumination(encircled);
      HapticFeedback.selectionClick();
      _clearGesture();
      return;
    }

    final drag = end - start;
    final displacement = start.distanceTo(end);
    final exact = _preciseTarget;

    if (exact != null &&
        exact.pose == PyramidPose.upright &&
        displacement >= _minimumLineGestureMm &&
        !_containsPoint(exact, end)) {
      // Tip: begin inside the actual square and cross its real edge. No halo.
      _controller.tipOrStand(exact, drag);
      HapticFeedback.mediumImpact();
      _clearGesture();
      return;
    }

    if (exact != null &&
        exact.pose == PyramidPose.flat &&
        displacement >= _minimumLineGestureMm &&
        _crossesFlatBaseEdge(exact, start, end)) {
      // Stand: begin inside the actual triangle and cross its short base
      // edge. This mirrors tipping: inside-to-outside, with no halo.
      _controller.tipOrStand(exact, drag);
      HapticFeedback.mediumImpact();
      _clearGesture();
      return;
    }

    if (displacement <= _tapTravelMm) {
      final tapped = _controller.hitTest(start, haloMm: _interactionHaloMm);
      setState(() => _selectedId = tapped?.id);
    }
    _clearGesture();
  }

  double _flatFootprintLengthMm(LightElement element) {
    final base = _controller.geometry.baseMm(element.size);
    final height = _controller.geometry.flatLengthMm(element.size);
    return switch (element.kind) {
      LightPieceKind.pyramid || LightPieceKind.block => height,
      LightPieceKind.wedge =>
        element.wedgeFlatFace == WedgeFlatFace.rectangle
            ? math.sqrt(base * base + height * height)
            : height,
    };
  }

  bool _crossesFlatBaseEdge(
    LightElement element,
    PhysicalPoint start,
    PhysicalPoint end,
  ) {
    if (!_containsPoint(element, start) || _containsPoint(element, end)) {
      return false;
    }
    final localStart = rotateVector(
      start - element.position,
      -element.headingDegrees,
    );
    final localEnd = rotateVector(
      end - element.position,
      -element.headingDegrees,
    );
    final halfLength = _flatFootprintLengthMm(element) / 2;
    final halfBase = _controller.geometry.baseMm(element.size) / 2;
    final deltaY = localEnd.yMm - localStart.yMm;
    if (deltaY <= 0 || localEnd.yMm <= halfLength) return false;

    final crossing = (halfLength - localStart.yMm) / deltaY;
    if (crossing <= 0 || crossing >= 1) return false;
    final xAtBase = localStart.xMm + (localEnd.xMm - localStart.xMm) * crossing;
    return xAtBase.abs() <= halfBase;
  }

  LightElement? _recognizeEncirclement() {
    // Fast gestures on older touchscreens may deliver very few samples.
    if (_oneFingerPath.length < 5) return null;

    LightElement? best;
    var bestScore = double.negativeInfinity;

    for (final element in _controller.state.elements.reversed) {
      if (element.pose != PyramidPose.upright) continue;
      final base = _controller.geometry.baseMm(element.size);
      var winding = 0.0;
      var pathLength = 0.0;
      var radiusTotal = 0.0;
      var minimumRadius = double.infinity;

      for (var i = 1; i < _oneFingerPath.length; i += 1) {
        final previous = _oneFingerPath[i - 1];
        final current = _oneFingerPath[i];
        pathLength += previous.distanceTo(current);

        final a = previous - element.position;
        final b = current - element.position;
        final radiusA = math.sqrt(a.xMm * a.xMm + a.yMm * a.yMm);
        final radiusB = math.sqrt(b.xMm * b.xMm + b.yMm * b.yMm);
        minimumRadius = math.min(minimumRadius, math.min(radiusA, radiusB));
        radiusTotal += radiusB;

        if (radiusA < 0.5 || radiusB < 0.5) continue;
        final angleA = math.atan2(a.yMm, a.xMm);
        final angleB = math.atan2(b.yMm, b.xMm);
        winding += normalizeRadians(angleB - angleA);
      }

      final closure = _oneFingerPath.first.distanceTo(_oneFingerPath.last);
      final averageRadius = radiusTotal / (_oneFingerPath.length - 1);
      final enoughTurn = winding.abs() >= math.pi * 1.45;
      final enoughPath = pathLength >= base * 2.4;
      final reasonablyClosed = closure <= math.max(14, base * 1.2);
      final staysAroundCenter = minimumRadius >= base * 0.28;
      final notRemote = averageRadius <= base * 1.8 + 18;

      if (!enoughTurn ||
          !enoughPath ||
          !reasonablyClosed ||
          !staysAroundCenter ||
          !notRemote) {
        continue;
      }

      // Winding angle is the important signal. Radius only breaks ties when a
      // loop happens to surround more than one footprint.
      final score = winding.abs() * 10 - averageRadius;
      if (score > bestScore) {
        best = element;
        bestScore = score;
      }
    }
    return best;
  }

  void _onPointerDown(PointerDownEvent event) {
    // Safari will not expose motion data until permission is requested from a
    // real user gesture. Piggyback that handshake on the first ordinary board
    // touch so the face-down behavior stays undisclosed in the interface.
    if (kIsWeb &&
        defaultTargetPlatform == TargetPlatform.iOS &&
        !_motionPermissionAttempted) {
      unawaited(_ensureMotionPermission());
    }

    if (_creditsVisible ||
        event.kind != PointerDeviceKind.mouse ||
        event.buttons != kPrimaryMouseButton) {
      return;
    }
    final point = _toPhysical(event.localPosition);
    _mouseTransform = true;
    _mouseLast = point;
    _preciseTarget = _exactHit(point);
    _transformTarget = _controller.hitTest(point, haloMm: _interactionHaloMm);
    _oneFingerStart = point;
    _oneFingerLast = point;
    _oneFingerPath
      ..clear()
      ..add(point);
    final keys = HardwareKeyboard.instance.logicalKeysPressed;
    final tool = keys.contains(LogicalKeyboardKey.altLeft) ||
            keys.contains(LogicalKeyboardKey.altRight)
        ? _DesktopBoardTool.gestures
        : keys.contains(LogicalKeyboardKey.shiftLeft) ||
              keys.contains(LogicalKeyboardKey.shiftRight)
        ? _DesktopBoardTool.move
        : _desktopBoardTool;
    _mouseEditTransform = false;
    if (_desktopPointerPlatform && tool != _DesktopBoardTool.gestures) {
      final target = _transformTarget;
      if (target != null) {
        _finishDesktopScrollTransform();
        _transformStarted = true;
        _mouseEditTransform = true;
        _desktopDragTool = tool;
        setState(() => _selectedId = target.id);
        _controller.beginTransform(target);
      }
    }
  }

  void _onPointerMove(PointerMoveEvent event) {
    if (!_mouseTransform || event.kind != PointerDeviceKind.mouse) return;
    final current = _toPhysical(event.localPosition);
    final last = _mouseLast;
    if (last == null) return;
    _mouseLast = current;
    _oneFingerLast = current;
    if (_mouseEditTransform) {
      final delta = current - last;
      if (_desktopDragTool == _DesktopBoardTool.move) {
        if (delta.distanceTo(PhysicalPoint.zero) > 0.01) {
          _transformTranslated = true;
          _controller.transformBy(delta, 0);
        }
      } else if (_desktopDragTool == _DesktopBoardTool.rotate) {
        final target = _transformTarget;
        if (target == null) return;
        final offset = current - target.position;
        if (offset.distanceTo(PhysicalPoint.zero) < 0.5) return;
        final angle = math.atan2(offset.yMm, offset.xMm);
        // A zero-degree triangle points up on the board.
        final desiredHeading = angle + math.pi / 2;
        final rotation = normalizeRadians(
          desiredHeading - target.headingDegrees * math.pi / 180,
        );
        if (rotation.abs() > 0.0001) {
          _transformRotated = true;
          _controller.transformBy(PhysicalPoint.zero, rotation);
        }
      }
      return;
    }
    if (_oneFingerPath.isEmpty ||
        _oneFingerPath.last.distanceTo(current) >= 0.7) {
      _oneFingerPath.add(current);
    }
  }

  void _onPointerUp(PointerUpEvent event) {
    if (!_mouseTransform || event.kind != PointerDeviceKind.mouse) return;
    if (_mouseEditTransform) {
      _endTransformWithSnaps();
      _mouseTransform = false;
      _mouseEditTransform = false;
      _mouseLast = null;
      _clearGesture();
      return;
    }
    final start = _oneFingerStart;
    final end = _oneFingerLast;
    final exact = _preciseTarget;

    if (start != null && end != null) {
      final encircled = _recognizeEncirclement();
      if (encircled != null) {
        _controller.toggleIllumination(encircled);
      } else {
        final drag = end - start;
        final displacement = start.distanceTo(end);
        if (exact != null &&
            exact.pose == PyramidPose.upright &&
            displacement >= _minimumLineGestureMm &&
            !_containsPoint(exact, end)) {
          _controller.tipOrStand(exact, drag);
        } else if (exact != null &&
            exact.pose == PyramidPose.flat &&
            displacement >= _minimumLineGestureMm &&
            _crossesFlatBaseEdge(exact, start, end)) {
          _controller.tipOrStand(exact, drag);
        } else if (displacement <= _tapTravelMm) {
          final tapped = _controller.hitTest(start, haloMm: _interactionHaloMm);
          setState(() => _selectedId = tapped?.id);
        }
      }
    }

    _mouseTransform = false;
    _mouseLast = null;
    _clearGesture();
  }

  void _onPointerPanZoomStart(PointerPanZoomStartEvent event) {
    if (!kIsWeb || _creditsVisible) return;
    final point = _toPhysical(event.localPosition);
    final target =
        _controller.hitTest(point, haloMm: _interactionHaloMm) ?? _selected;
    if (target == null) return;
    _finishDesktopScrollTransform();
    _trackpadTransform = true;
    _trackpadLastRotation = 0;
    _transformTarget = target;
    setState(() => _selectedId = target.id);
    _controller.beginTransform(target);
  }

  void _onPointerPanZoomUpdate(PointerPanZoomUpdateEvent event) {
    if (!_trackpadTransform || !kIsWeb) return;
    final delta = PhysicalPoint(
      event.panDelta.dx / _pixelsPerMm,
      event.panDelta.dy / _pixelsPerMm,
    );
    final rotationDelta = event.rotation - _trackpadLastRotation;
    _trackpadLastRotation = event.rotation;
    if (delta.distanceTo(PhysicalPoint.zero) > 0.35) {
      _transformTranslated = true;
    }
    if (rotationDelta.abs() > 0.025) {
      _transformRotated = true;
    }
    _controller.transformBy(delta, rotationDelta);
  }

  void _onPointerPanZoomEnd(PointerPanZoomEndEvent event) {
    if (!_trackpadTransform || !kIsWeb) return;
    _endTransformWithSnaps();
    _trackpadTransform = false;
    _trackpadLastRotation = 0;
    _transformTarget = null;
  }

  void _onPointerSignal(PointerSignalEvent event) {
    if (!kIsWeb ||
        _creditsVisible ||
        _trackpadTransform ||
        event is! PointerScrollEvent) {
      return;
    }
    final point = _toPhysical(event.localPosition);
    final target =
        _controller.hitTest(point, haloMm: _interactionHaloMm) ?? _selected;
    if (target == null) return;

    if (!_desktopScrollTransform || _desktopScrollTarget?.id != target.id) {
      _finishDesktopScrollTransform();
      _desktopScrollTransform = true;
      _desktopScrollTarget = target;
      setState(() => _selectedId = target.id);
      _controller.beginTransform(target);
    }

    final keys = HardwareKeyboard.instance.logicalKeysPressed;
    final rotate =
        keys.contains(LogicalKeyboardKey.shiftLeft) ||
        keys.contains(LogicalKeyboardKey.shiftRight);
    if (rotate) {
      final scroll = event.scrollDelta.dy.abs() >= event.scrollDelta.dx.abs()
          ? event.scrollDelta.dy
          : event.scrollDelta.dx;
      if (scroll.abs() > 0.5) _transformRotated = true;
      _controller.transformBy(const PhysicalPoint(0, 0), -scroll * 0.008);
    } else {
      final delta = PhysicalPoint(
        -event.scrollDelta.dx / _pixelsPerMm,
        -event.scrollDelta.dy / _pixelsPerMm,
      );
      if (delta.distanceTo(PhysicalPoint.zero) > 0.35) {
        _transformTranslated = true;
      }
      _controller.transformBy(delta, 0);
    }
    _desktopScrollEndTimer?.cancel();
    _desktopScrollEndTimer = Timer(
      const Duration(milliseconds: 180),
      _finishDesktopScrollTransform,
    );
  }

  void _finishDesktopScrollTransform() {
    _desktopScrollEndTimer?.cancel();
    _desktopScrollEndTimer = null;
    if (!_desktopScrollTransform) return;
    _endTransformWithSnaps();
    _desktopScrollTransform = false;
    _desktopScrollTarget = null;
  }

  void _onPointerCancel(PointerCancelEvent event) {
    _controller.cancelTransform();
    _mouseTransform = false;
    _mouseEditTransform = false;
    _mouseLast = null;
    _clearGesture();
  }

  void _clearGesture() {
    _transformTarget = null;
    _preciseTarget = null;
    _oneFingerStart = null;
    _oneFingerLast = null;
    _oneFingerPath.clear();
    _lastRotation = 0;
    _transformStarted = false;
    _transformTranslated = false;
    _transformRotated = false;
    _pendingTransformDelta = PhysicalPoint.zero;
    _pendingTransformRotation = 0;
  }

  Future<String?> _askForTitle(String initial) async {
    final controller = TextEditingController(text: initial);
    final result = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(tr('Table name')),
        content: TextField(
          controller: controller,
          autofocus: true,
          selectAllOnFocus: true,
          onSubmitted: (value) => Navigator.pop(context, value),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(tr('Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text),
            child: Text(tr('OK')),
          ),
        ],
      ),
    );
    controller.dispose();
    return result;
  }

  Future<void> _restoreAutosaveBackup(BoardState backup) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(tr('Restore previous autosave?')),
        content: Text(
          tr('Replace the current table with the previous autosaved snapshot? You can use Undo immediately afterward to return to the current table.'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(tr('Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(tr('Restore')),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    _controller.restoreState(backup);
    setState(() {
      _restoreTableData(backup.tableData);
      _activeSavedId = null;
    });
    if (_needsToyTicker && !_remoteDisplayMode) _ensureToyTicker();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(tr('Previous autosave restored. Undo can reverse it.')),
      ),
    );
  }

  String _defaultTableTitle([DateTime? timestamp]) {
    final now = timestamp ?? DateTime.now();
    String two(int value) => value.toString().padLeft(2, '0');
    return 'Table ${two(now.hour)}:${two(now.minute)} '
        '${two(now.month)}/${two(now.day)}/${now.year}';
  }

  bool _isUntitledTableName(String value) {
    final title = value.trim();
    return title.isEmpty ||
        title == 'Untitled Board' ||
        title == 'Untitled Table';
  }

  Future<void> _saveBoard({bool asCopy = false}) async {
    final currentTitle = _controller.state.title;
    final title = await _askForTitle(
      _isUntitledTableName(currentTitle) ? _defaultTableTitle() : currentTitle,
    );
    if (title == null || title.trim().isEmpty) return;
    _controller.renameBoard(title);
    final id = await _store.saveNamed(
      _stateForPersistence(),
      id: asCopy ? null : _activeSavedId,
    );
    if (!mounted) return;
    setState(() => _activeSavedId = id);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(tr(asCopy ? 'Saved a copy.' : 'Table saved.'))),
    );
  }

  Future<void> _manageSavedBoards() async {
    final summaries = await _store.listSavedBoards();
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setSheetState) => SafeArea(
          child: SizedBox(
            height: math.min(MediaQuery.sizeOf(context).height * 0.7, 520),
            child: summaries.isEmpty
                ? Center(child: Text(tr('No saved tables yet.')))
                : ListView.builder(
                    itemCount: summaries.length,
                    itemBuilder: (context, index) {
                      final item = summaries[index];
                      return ListTile(
                        title: Text(item.title),
                        subtitle: Text(item.updatedAt.toLocal().toString()),
                        onTap: () async {
                          final board = await _store.loadNamed(item.id);
                          if (board == null || !mounted) return;
                          _controller.replaceState(board);
                          setState(() {
                            _restoreTableData(board.tableData);
                            _activeSavedId = item.id;
                          });
                          if (_needsToyTicker && !_remoteDisplayMode) {
                            _ensureToyTicker();
                          }
                          if (sheetContext.mounted) {
                            Navigator.pop(sheetContext);
                          }
                        },
                        trailing: IconButton(
                          tooltip: tr('Delete saved table'),
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            await _store.deleteNamed(item.id);
                            summaries.removeAt(index);
                            setSheetState(() {});
                          },
                        ),
                      );
                    },
                  ),
          ),
        ),
      ),
    );
  }

  Future<void> _exportTableFile() async {
    final raw = _store.exportJson(_stateForPersistence());
    final cleaned = _controller.state.title
        .trim()
        .replaceAll(RegExp(r'[^A-Za-z0-9._-]+'), '_')
        .replaceAll(RegExp(r'^_+|_+$'), '');
    final name = cleaned.isEmpty ? 'lighthouse-table' : cleaned;
    final saved = await FileSaver.instance.saveAs(
      name: name,
      bytes: Uint8List.fromList(utf8.encode(raw)),
      fileExtension: 'json',
      mimeType: MimeType.json,
    );
    if (!mounted || saved == null) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(tr('Table JSON saved.'))));
  }

  Future<void> _importTableFile() async {
    final file = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: const ['json'],
    );
    if (file == null) return;
    try {
      final raw = utf8.decode(await file.readAsBytes());
      final table = _store.importJson(raw);
      if (!mounted) return;
      if (table == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(tr('That file is not a LightHouse table.'))),
        );
        return;
      }
      _controller.replaceState(table);
      setState(() {
        _restoreTableData(table.tableData);
        _activeSavedId = null;
      });
      if (_needsToyTicker && !_remoteDisplayMode) _ensureToyTicker();
    } on Object {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(tr('Could not read that table file.'))),
      );
    }
  }

  Future<void> _renameBoard() async {
    final title = await _askForTitle(_controller.state.title);
    if (title == null) return;
    _controller.renameBoard(title);
  }

  void _selectUnderlay(BoardUnderlay underlay) {
    _controller.setUnderlay(underlay);
  }

  Future<void> _openAndroidDisplaySettings() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    try {
      await _displayChannel.invokeMethod<bool>('openDisplaySettings');
    } on Object {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(tr('Could not open Android display settings.')),
        ),
      );
    }
  }

  Future<void> _showOrientationLockInfo() async {
    final isAndroid =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
    final isIos = defaultTargetPlatform == TargetPlatform.iOS;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(tr('Orientation lock')),
        content: Text(
          tr(
            isAndroid
                ? 'LightHouse locks the table to one orientation while it is open. Android can open the system Display settings directly.'
                : isIos
                ? 'LightHouse locks the table while it is open. iOS does not provide a supported app link to Rotation Lock; change it in Control Center.'
                : 'Orientation locking depends on browser and platform support.',
          ),
        ),
        actions: [
          if (isAndroid)
            TextButton(
              onPressed: () {
                Navigator.pop(dialogContext);
                _openAndroidDisplaySettings();
              },
              child: Text(tr('Display settings')),
            ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(tr('Done')),
          ),
        ],
      ),
    );
  }

  Future<void> _showBrightnessDialog() async {
    if (kIsWeb) {
      await showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(tr('Brightness')),
          content: Text(
            tr('Browsers cannot control screen brightness. Use the device brightness control.'),
          ),
        ),
      );
      return;
    }

    final isAndroid = defaultTargetPlatform == TargetPlatform.android;
    var value = _brightness;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(tr('Table brightness')),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Slider(
                min: 0.25,
                max: 1,
                value: value,
                onChanged: (next) {
                  value = next;
                  setDialogState(() {});
                  setState(() => _brightness = next);
                  _applyBrightness();
                },
              ),
              if (defaultTargetPlatform == TargetPlatform.iOS)
                Text(
                  tr('iOS does not expose a supported deep link to its Brightness panel; use Control Center for the system setting.'),
                  style: const TextStyle(color: Colors.white60, fontSize: 12),
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () async {
                await ScreenBrightness.instance
                    .resetApplicationScreenBrightness();
                if (dialogContext.mounted) Navigator.pop(dialogContext);
              },
              child: Text(tr('Use system')),
            ),
            if (isAndroid)
              TextButton(
                onPressed: () {
                  Navigator.pop(dialogContext);
                  _openAndroidDisplaySettings();
                },
                child: Text(tr('Display settings')),
              ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text(tr('Done')),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showCalibrationCheck() async {
    final pixelsPerMm = _pixelsPerMm;
    final largeBase = _controller.geometry.baseMm(PyramidSize.large);
    final recalibrate = await showModalBottomSheet<bool>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              tr('Size'),
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 14),
            Text(tr('A Large upright pyramid should fit this square:')),
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.bottomLeft,
              child: SizedBox(
                width: largeBase * pixelsPerMm,
                height: largeBase * pixelsPerMm,
                child: const ColoredBox(color: Colors.white),
              ),
            ),
            const SizedBox(height: 18),
            Text(tr('Cross-check: this bar should measure exactly 25 mm:')),
            const SizedBox(height: 10),
            Container(width: 25 * pixelsPerMm, height: 6, color: Colors.white),
            const SizedBox(height: 10),
            Text(tr(widget.calibrationLabel)),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(
                  onPressed: () => Navigator.pop(sheetContext, true),
                  child: Text(tr('Recalibrate')),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  onPressed: () => Navigator.pop(sheetContext, false),
                  child: Text(tr('Looks right')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
    if (recalibrate == true) widget.onRecalibrate(_controller.state);
  }

  Future<void> _showWebInstallHelp() async {
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(tr('Full-screen')),
        content: Text(
          tr('On iPhone or iPad, open this site in Safari, tap Share, then Add to Home Screen. On desktop browsers, use the browser install-app command when offered.'),
        ),
      ),
    );
  }

  void _newBoard() {
    final before = _stateForPersistence();
    final savedId = _activeSavedId;
    final selectedId = _selectedId;
    final runtime = (
      activeToys: Set<_ToyKind>.of(_activeToys),
      effectOpacities: Map<String, double>.of(_effectOpacities),
      burstCenter: _burstCenter,
      burstProgress: _burstProgress,
      entropyEnabled: _entropyEnabled,
      toyClock: _toyClock,
      squareChaseSeed: _squareChaseSeed,
      radarAngleDegrees: _radarAngleDegrees,
      redSweepY: _redSweepY,
      redSweepNeedleVisible: _redSweepNeedleVisible,
      eventZoneEndsAt: _eventZoneEndsAt,
      eventZoneCenter: _eventZoneCenter,
      eventZoneRadiusMm: _eventZoneRadiusMm,
      eventZoneProgress: _eventZoneProgress,
      eventZoneDismiss: _eventZoneDismiss,
      turnTimerEndsAt: _turnTimerEndsAt,
      turnTimerProgress: _turnTimerProgress,
      turnTimerActiveDurationSeconds: _turnTimerActiveDurationSeconds,
      timerNeedleVisible: _timerNeedleVisible,
      projectiles: List<ToyProjectile>.of(_projectiles),
      impacts: List<ToyImpact>.of(_impacts),
      constellationElementIds: List<String>.of(_constellationElementIds),
      heartbeatOddId: _heartbeatOddId,
      heartbeatStartedAt: _heartbeatStartedAt,
      ghostTrailActive: _ghostTrailActive,
      ghostTrails: {
        for (final entry in _ghostTrails.entries)
          entry.key: List<PhysicalPoint>.of(entry.value),
      },
      remoteControlState: _remoteControlState,
    );
    _newBoardRestorations[before] = () {
      _restoreTableData(before.tableData);
      _activeToys
        ..clear()
        ..addAll(runtime.activeToys);
      _effectOpacities = runtime.effectOpacities;
      _burstCenter = runtime.burstCenter;
      _burstProgress = runtime.burstProgress;
      _entropyEnabled = runtime.entropyEnabled;
      if (_entropyEnabled) {
        _entropyTimer = Timer.periodic(
          const Duration(seconds: 30),
          (_) => _fadeAndDeleteRandomElement(),
        );
      }
      _toyClock = runtime.toyClock;
      _squareChaseSeed = runtime.squareChaseSeed;
      _radarAngleDegrees = runtime.radarAngleDegrees;
      _redSweepY = runtime.redSweepY;
      _redSweepNeedleVisible = runtime.redSweepNeedleVisible;
      _eventZoneEndsAt = runtime.eventZoneEndsAt;
      _eventZoneCenter = runtime.eventZoneCenter;
      _eventZoneRadiusMm = runtime.eventZoneRadiusMm;
      _eventZoneProgress = runtime.eventZoneProgress;
      _eventZoneDismiss = runtime.eventZoneDismiss;
      _turnTimerEndsAt = runtime.turnTimerEndsAt;
      _turnTimerProgress = runtime.turnTimerProgress;
      _turnTimerActiveDurationSeconds = runtime.turnTimerActiveDurationSeconds;
      _timerNeedleVisible = runtime.timerNeedleVisible;
      _projectiles = List<ToyProjectile>.of(runtime.projectiles);
      _impacts = List<ToyImpact>.of(runtime.impacts);
      _constellationElementIds = List<String>.of(runtime.constellationElementIds);
      _heartbeatOddId = runtime.heartbeatOddId;
      _heartbeatStartedAt = runtime.heartbeatStartedAt;
      _ghostTrailActive = runtime.ghostTrailActive;
      _ghostTrails
        ..clear()
        ..addAll({
          for (final entry in runtime.ghostTrails.entries)
            entry.key: List<PhysicalPoint>.of(entry.value),
        });
      _remoteControlState = runtime.remoteControlState;
      _syncRippleTicker();
      _activeSavedId = savedId;
      _selectedId = selectedId;
      if (_needsToyTicker && !_remoteDisplayMode) _ensureToyTicker();
    };
    _clearBoardRuntime();
    _controller.newBoard(before: before);
    _newBoardClears.add(_controller.state);
    _showHistoryControls();
    _scheduleSave();
    _toyRevision.value += 1;
    unawaited(_sendRemoteRuntimeIfChanged(force: true));
    unawaited(_sendRemoteControlCommand('clearRipples'));
  }

  void _clearBoardRuntime() {
    _effectGeneration += 1;
    _entropyGeneration += 1;
    _entropyTimer?.cancel();
    _entropyTimer = null;
    _toyTicker?.cancel();
    _toyTicker = null;
    _lastToyTickAt = null;

    _activeToys.clear();
    _randomizerRunning = false;
    _entropyEnabled = false;
    _effectOpacities = const {};
    _burstCenter = null;
    _burstProgress = null;
    _toyClock = 0;
    _squareChaseSeed = 0;
    _radarAngleDegrees = 0;
    _redSweepY = 0;
    _redSweepNeedleVisible = false;
    _eventZoneEndsAt = null;
    _eventZoneCenter = null;
    _eventZoneRadiusMm = null;
    _eventZoneProgress = null;
    _eventZoneDismiss = 0;
    _turnTimerEndsAt = null;
    _turnTimerProgress = null;
    _timerNeedleVisible = false;
    _projectiles = const [];
    _impacts = const [];
    _sideGunAnglesDegrees.setAll(0, [45, 135, 315, 225]);
    _sideGunAmmo.fillRange(0, _sideGunAmmo.length, 0);
    _constellationElementIds = const [];
    _heartbeatOddId = null;
    _heartbeatStartedAt = 0;
    _ghostTrailActive = false;
    _ghostTrails.clear();
    _elementVerticalBounds.clear();
    _checkerUnderlays = false;
    _diceSnapshot = DiceBubbleSnapshot.initial;
    _secondDiceSnapshot = _initialSecondDiceSnapshot;
    _diceBubbleCount = 0;
    _zendoSnapshot = ZendoStonesSnapshot.initial;
    _zendoPieceMode = PieceCycleMode.classic;
    _zendoRuleIndex = -1;
    _zendoRuleVisible = false;
    _zendoDifficulties = {ZendoRuleDifficulty.easy};
    _remoteControlState = _remoteControlState.clearRipples();
    _syncRippleTicker();
    _activeSavedId = null;
    _selectedId = null;
  }

  Widget _menu() => AnimatedBuilder(
    animation: _onboardingAnimation,
    builder: (context, child) {
      final breath = _onboardingMenuCueVisible
          ? 0.5 - 0.5 * math.cos(_onboardingAnimation.value * math.pi * 2)
          : 0.0;
      return Transform.scale(
        scale: 1 + breath * 0.08,
        child: Opacity(
          opacity: 0.82 + breath * 0.18,
          child: child,
        ),
      );
    },
    child: IconButton(
      tooltip: tr('Menu'),
      onPressed: _showMainMenu,
      icon: SizedBox(
        width: 36,
        height: 36,
        child: CustomPaint(
          painter: _MenuCirclePainter(snapDegrees: _rotationSnapDegrees),
        ),
      ),
    ),
  );

  PopupMenuItem<String> _compactMenuItem(
    String value,
    IconData icon,
    String label, {
    bool enabled = true,
    bool checked = false,
    Widget? leading,
  }) => PopupMenuItem<String>(
    value: value,
    enabled: enabled,
    height: 40,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (checked)
          const Icon(Icons.check, size: 19)
        else
          leading ?? Icon(icon, size: 19),
        const SizedBox(width: 10),
        Text(tr(label)),
      ],
    ),
  );

  Future<String?> _showCompactMenu(List<PopupMenuEntry<String>> items) =>
      showModalBottomSheet<String>(
        context: context,
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width,
        ),
        backgroundColor: Colors.transparent,
        barrierColor: Colors.transparent,
        isDismissible: true,
        enableDrag: true,
        useSafeArea: true,
        isScrollControlled: true,
        builder: (sheetContext) => Stack(
          fit: StackFit.expand,
          children: [
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => Navigator.pop(sheetContext),
              child: const SizedBox.expand(),
            ),
            Align(
              alignment: Alignment.bottomLeft,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(8, 8, 8, 50),
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () {},
                  child: Material(
                    color: const Color(0xFF202020),
                    elevation: 10,
                    borderRadius: BorderRadius.circular(8),
                    clipBehavior: Clip.antiAlias,
                    child: IntrinsicWidth(
                      child: ConstrainedBox(
                        constraints: BoxConstraints(
                          maxHeight: math.max(
                            120.0,
                            MediaQuery.sizeOf(sheetContext).height - 80,
                          ),
                        ),
                        child: SingleChildScrollView(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: items,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      );

  Future<void> _showMainMenu() async {
    _recordOnboardingMenuOpened();
    await _ensureMotionPermission();
    if (!mounted) return;
    final choice = await _showCompactMenu([
      _compactMenuItem('file', Icons.folder_outlined, 'File'),
      _compactMenuItem('edit', Icons.edit_outlined, 'Edit'),
      _compactMenuItem('boards', Icons.grid_on, 'Boards'),
      _compactMenuItem('toys', Icons.toys_outlined, 'Toys'),
      _compactMenuItem('zendo', Icons.change_history_outlined, 'ZENDO'),
      _compactMenuItem('display', Icons.display_settings, 'Display'),
      _compactMenuItem('remote', Icons.devices_outlined, 'Remote'),
      _compactMenuItem('instructions', Icons.help_outline, 'Instructions'),
    ]);
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'file':
        await _showFileMenu();
      case 'edit':
        await _showEditMenu();
      case 'boards':
        await _showBoardsMenu();
      case 'toys':
        await _showToyMenu();
      case 'zendo':
        await _showZendoMenu();
      case 'display':
        await _showDisplayMenu();
      case 'remote':
        await _showRemoteMenu();
      case 'instructions':
        setState(() => _instructionsVisible = true);
    }
  }

  Future<void> _showZendoMenu() async {
    while (mounted) {
      final ruleActive = _zendoRuleIndex >= 0;
      final choice = await _showCompactMenu([
        _compactMenuItem(
          'zendoOff',
          Icons.power_settings_new,
          'Zendo Off · Normal LightHouse',
        ),
        const PopupMenuDivider(),
        _compactMenuItem(
          'stones',
          Icons.circle_outlined,
          'Zendo Stones',
          checked: _activeToys.contains(_ToyKind.zendoStones),
        ),
        const PopupMenuDivider(),
        _compactMenuItem(
          'classic',
          Icons.change_history_outlined,
          'Classic',
          checked: _zendoPieceMode == PieceCycleMode.classic,
        ),
        _compactMenuItem(
          'zendo20',
          Icons.category_outlined,
          'Zendo 2.0',
          checked: _zendoPieceMode == PieceCycleMode.zendo20,
        ),
        _compactMenuItem(
          'both',
          Icons.view_comfy_alt_outlined,
          'Classic + Zendo 2.0',
          checked: _zendoPieceMode == PieceCycleMode.both,
        ),
        const PopupMenuDivider(),
        _compactMenuItem(
          'newRule',
          Icons.shuffle,
          ruleActive ? 'Different Zendo Rule' : 'Zendo Rule',
        ),
        _compactMenuItem(
          'difficulty',
          Icons.tune,
          'Difficulty',
        ),
        if (ruleActive)
          _compactMenuItem(
            'ruleVisibility',
            _zendoRuleVisible ? Icons.visibility_off : Icons.visibility,
            _zendoRuleVisible ? 'Hide Active Rule' : 'Show Active Rule',
          ),
      ]);
      if (!mounted || choice == null) return;
      switch (choice) {
        case 'zendoOff':
          _turnOffZendo();
          _scheduleSave();
          return;
        case 'stones':
          _toggleOverlayToy(_ToyKind.zendoStones);
          unawaited(_sendRemoteRuntimeIfChanged(force: true));
        case 'classic':
          setState(() => _zendoPieceMode = PieceCycleMode.classic);
        case 'zendo20':
          setState(() => _zendoPieceMode = PieceCycleMode.zendo20);
          _ensureRuleStillCompatible();
        case 'both':
          setState(() => _zendoPieceMode = PieceCycleMode.both);
        case 'newRule':
          _chooseNextZendoRule();
        case 'difficulty':
          await _showZendoDifficultyMenu();
          return;
        case 'ruleVisibility':
          setState(() => _zendoRuleVisible = !_zendoRuleVisible);
      }
      _scheduleSave();
    }
  }

  void _turnOffZendo() {
    final stonesWereActive = _activeToys.remove(_ToyKind.zendoStones);
    setState(() {
      _zendoPieceMode = PieceCycleMode.classic;
      _zendoRuleIndex = -1;
      _zendoRuleVisible = false;
      _zendoDifficulties = {ZendoRuleDifficulty.easy};
    });
    if (stonesWereActive) {
      unawaited(_sendRemoteRuntimeIfChanged(force: true));
    }
  }

  Future<void> _showZendoDifficultyMenu() async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF202020),
      useSafeArea: true,
      isScrollControlled: true,
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, refreshSheet) => ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * 0.85,
          ),
          child: SingleChildScrollView(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    tr('Difficulty'),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  for (final difficulty in ZendoRuleDifficulty.values)
                    CheckboxListTile(
                      dense: true,
                      title: Text(tr(difficulty.label)),
                      value: _zendoDifficulties.contains(difficulty),
                      onChanged: (checked) {
                        setState(() {
                          _zendoDifficulties = {..._zendoDifficulties};
                          if (checked == true) {
                            _zendoDifficulties.add(difficulty);
                          } else {
                            _zendoDifficulties.remove(difficulty);
                          }
                        });
                        _ensureRuleStillCompatible();
                        _scheduleSave();
                        refreshSheet(() {});
                      },
                    ),
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton(
                      onPressed: () => Navigator.pop(sheetContext),
                      child: Text(tr('Done')),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  bool _ruleCompatible(ZendoRule rule) {
    if (!_zendoDifficulties.contains(rule.difficulty)) return false;
    if (_zendoPieceMode == PieceCycleMode.zendo20 && !rule.suitableForZendo20) {
      return false;
    }
    return true;
  }

  void _ensureRuleStillCompatible() {
    final index = _zendoRuleIndex;
    if (index < 0 || index >= zendoRules.length) return;
    if (_ruleCompatible(zendoRules[index])) return;
    _chooseNextZendoRule();
  }

  void _chooseNextZendoRule() {
    final compatible = <int>[
      for (var i = 0; i < zendoRules.length; i += 1)
        if (_ruleCompatible(zendoRules[i])) i,
    ];
    if (compatible.isEmpty) {
      setState(() {
        _zendoRuleIndex = -1;
        _zendoRuleVisible = false;
      });
      return;
    }
    final withoutCurrent = compatible
        .where((index) => index != _zendoRuleIndex)
        .toList(growable: false);
    final pool = withoutCurrent.isEmpty ? compatible : withoutCurrent;
    final next = pool[_random.nextInt(pool.length)];
    setState(() {
      _zendoRuleIndex = next;
      _zendoRuleVisible = true;
    });
  }

  Widget _zendoRuleCard() {
    if (!_zendoRuleVisible ||
        _zendoRuleIndex < 0 ||
        _zendoRuleIndex >= zendoRules.length ||
        _remoteDisplayMode) {
      return const SizedBox.shrink();
    }
    final rule = zendoRules[_zendoRuleIndex];
    return SafeArea(
      child: Align(
        alignment: Alignment.bottomCenter,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(70, 8, 70, 62),
          child: Material(
            color: const Color(0xED171717),
            elevation: 8,
            borderRadius: BorderRadius.circular(10),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 9, 4, 9),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${tr('Zendo Rule').toUpperCase()} · '
                            '${tr(rule.difficulty.label).toUpperCase()}',
                            style: const TextStyle(
                              color: Colors.white54,
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.0,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            rule.text,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            rule.source,
                            style: const TextStyle(
                              color: Colors.white38,
                              fontSize: 9,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: tr('Different rule'),
                      visualDensity: VisualDensity.compact,
                      onPressed: _chooseNextZendoRule,
                      icon: const Icon(Icons.shuffle, size: 18),
                    ),
                    IconButton(
                      tooltip: tr('Hide rule'),
                      visualDensity: VisualDensity.compact,
                      onPressed: () =>
                          setState(() => _zendoRuleVisible = false),
                      icon: const Icon(Icons.visibility_off, size: 18),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _showFileMenu() async {
    await _flushPendingSave();
    final backup = await _store.loadBackup();
    if (!mounted) return;
    final choice = await _showCompactMenu([
      _compactMenuItem('new', Icons.note_add_outlined, 'New'),
      _compactMenuItem('open', Icons.folder_open, 'Open…'),
      _compactMenuItem(
        'restore',
        Icons.history,
        'Restore Previous Autosave…',
        enabled: backup != null,
      ),
      _compactMenuItem('save', Icons.save_outlined, 'Save'),
      _compactMenuItem('copy', Icons.copy, 'Save a Copy…'),
      _compactMenuItem('rename', Icons.drive_file_rename_outline, 'Rename…'),
      _compactMenuItem(
        'import',
        Icons.file_open_outlined,
        'Import Table JSON…',
      ),
      _compactMenuItem('export', Icons.download_outlined, 'Export Table JSON…'),
    ]);
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'new':
        _newBoard();
      case 'open':
        await _manageSavedBoards();
      case 'restore':
        if (backup != null) await _restoreAutosaveBackup(backup);
      case 'save':
        await _saveBoard();
      case 'copy':
        await _saveBoard(asCopy: true);
      case 'rename':
        await _renameBoard();
      case 'import':
        await _importTableFile();
      case 'export':
        await _exportTableFile();
    }
  }

  Future<void> _showEditMenu() async {
    final choice = await _showCompactMenu([
      _compactMenuItem(
        'undo',
        Icons.undo,
        'Undo',
        enabled: _controller.canUndo,
      ),
      _compactMenuItem(
        'redo',
        Icons.redo,
        'Redo',
        enabled: _controller.canRedo,
      ),
      _compactMenuItem('snap', Icons.rotate_90_degrees_ccw, 'Rotation Snap'),
      _compactMenuItem(
        'free',
        Icons.gesture,
        'Free Rotation',
        checked: _rotationSnapDegrees == null,
      ),
    ]);
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'undo':
        _undoFromUi();
      case 'redo':
        _redoFromUi();
      case 'snap':
        await _showRotationSnapMenu();
      case 'free':
        await _setRotationSnap(null);
    }
  }

  Future<void> _showRotationSnapMenu() async {
    const options = <double>[15, 30, 45, 90];
    while (mounted) {
      final degrees = _rotationSnapDegrees;
      final choice = await _showCompactMenu([
        for (final option in options)
          _compactMenuItem(
            's${option.toInt()}',
            Icons.radio_button_unchecked,
            '${option.toInt()}° ${tr('increments')}',
            checked: degrees == option,
          ),
        const PopupMenuDivider(),
        _compactMenuItem(
          'now',
          Icons.auto_fix_high,
          'Snap Now',
          enabled: degrees != null,
        ),
      ]);
      if (!mounted || choice == null) return;
      if (choice == 'now') {
        final snap = _rotationSnapDegrees;
        if (snap != null) {
          _controller.snapAllHeadings(snap);
          HapticFeedback.selectionClick();
        }
      } else {
        await _setRotationSnap(double.parse(choice.substring(1)));
      }
    }
  }

  void _toggleUnderlaySelection(BoardUnderlay underlay) {
    _selectUnderlay(
      _controller.state.underlay == underlay ? BoardUnderlay.none : underlay,
    );
  }

  Future<void> _showBoardsMenu() async {
    while (mounted) {
      final choice = await _showCompactMenu([
        _compactMenuItem(
          'games',
          Icons.dashboard_customize_outlined,
          'Game Boards',
        ),
        _compactMenuItem('grids', Icons.grid_4x4, 'Grids'),
        _compactMenuItem('chess', Icons.grid_view, 'Martian Chess'),
        const PopupMenuDivider(),
        _compactMenuItem(
          'snap',
          Icons.center_focus_strong,
          'Snap pieces to board',
          checked: _gridSnapEnabled,
        ),
        _compactMenuItem(
          'none',
          Icons.layers_clear_outlined,
          'None',
          checked: _controller.state.underlay == BoardUnderlay.none,
        ),
        _compactMenuItem(
          'checker',
          Icons.grid_on,
          'Checker Shading',
          checked: _checkerUnderlays,
        ),
      ]);
      if (!mounted || choice == null) return;
      switch (choice) {
        case 'games':
          await _showBoardGroup(BoardUnderlayGroup.games);
        case 'grids':
          await _showBoardGroup(BoardUnderlayGroup.grids);
        case 'chess':
          await _showBoardGroup(BoardUnderlayGroup.chess);
        case 'checker':
          await _toggleCheckerUnderlays();
        case 'snap':
          await _toggleGridSnap();
        case 'none':
          _selectUnderlay(BoardUnderlay.none);
      }
    }
  }

  PyramidLoveBoardIconKind? _boardMenuArtwork(BoardUnderlay underlay) =>
      switch (underlay) {
        BoardUnderlay.wheel => PyramidLoveBoardIconKind.wheel,
        BoardUnderlay.launchpad23 => PyramidLoveBoardIconKind.launchpad,
        BoardUnderlay.twinWin => PyramidLoveBoardIconKind.twinWin,
        BoardUnderlay.looneyLudo1 ||
        BoardUnderlay.looneyLudo4 => PyramidLoveBoardIconKind.ludo,
        BoardUnderlay.volcano => PyramidLoveBoardIconKind.volcano,
        BoardUnderlay.lunarInvaders1 ||
        BoardUnderlay.lunarInvaders2 => PyramidLoveBoardIconKind.lunar,
        BoardUnderlay.petalBattle => PyramidLoveBoardIconKind.petal,
        BoardUnderlay.worldWar5 => PyramidLoveBoardIconKind.worldWar,
        BoardUnderlay.martianChessHalf ||
        BoardUnderlay.martianChess2 ||
        BoardUnderlay.chess8x8 => PyramidLoveBoardIconKind.martianChess,
        _ => null,
      };

  Future<void> _showBoardGroup(BoardUnderlayGroup group) async {
    final boards = BoardUnderlay.values
        .where((underlay) => underlay.group == group)
        .toList();
    final choice = await _showCompactMenu([
      for (final underlay in boards)
        _compactMenuItem(
          'u${underlay.index}',
          group == BoardUnderlayGroup.chess
              ? Icons.grid_view
              : group == BoardUnderlayGroup.grids
              ? Icons.grid_4x4
              : Icons.dashboard_outlined,
          underlay.menuLabel,
          checked: _controller.state.underlay == underlay,
          leading: _boardMenuArtwork(underlay) == null
              ? null
              : PyramidLoveBoardIcon(_boardMenuArtwork(underlay)!),
        ),
    ]);
    if (!mounted || choice == null) return;
    final underlay = BoardUnderlay.values[int.parse(choice.substring(1))];
    _toggleUnderlaySelection(underlay);
  }

  Widget _toyIcon(_ToyKind toy, Color color, {required bool inMenu}) {
    switch (toy) {
      case _ToyKind.nestCycle:
        return Center(
          child: Text(
            '⧈',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: color,
              fontSize: 23,
              height: 1,
              fontWeight: FontWeight.w500,
            ),
          ),
        );
      case _ToyKind.zendoStones:
        return Icon(Icons.circle_outlined, size: 18, color: color);
      case _ToyKind.triangleBounce:
        return Icon(Icons.change_history, size: 18, color: color);
      default:
        final icon = toy == _ToyKind.entropy
            ? (_entropyEnabled ? Icons.hourglass_top : Icons.hourglass_bottom)
            : toy.icon;
        return Icon(icon, size: 21, color: color);
    }
  }

  Future<void> _showToyMenu() async {
    await showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close Toys',
      barrierColor: Colors.transparent,
      transitionDuration: const Duration(milliseconds: 120),
      pageBuilder: (dialogContext, _, __) => SafeArea(
        child: Align(
          alignment: Alignment.bottomLeft,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
            child: StatefulBuilder(
              builder: (context, setDialogState) => Material(
                color: const Color(0xFF202020),
                elevation: 10,
                borderRadius: BorderRadius.circular(8),
                child: Padding(
                  padding: const EdgeInsets.all(7),
                  child: SizedBox(
                    width: 270,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Wrap(
                          spacing: 2,
                          runSpacing: 2,
                          children: [
                            for (final toy in _ToyKind.values)
                              Tooltip(
                                message: tr(toy.label),
                                preferBelow: false,
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(6),
                                  onTap: () async {
                                    await _toggleToyVisibility(toy);
                                    if (dialogContext.mounted)
                                      setDialogState(() {});
                                  },
                                  child: AnimatedContainer(
                                    duration: const Duration(milliseconds: 120),
                                    width: 40,
                                    height: 40,
                                    decoration: BoxDecoration(
                                      color:
                                          (_toyVisible[toy] ??
                                              toy.defaultVisible)
                                          ? Colors.white.withValues(alpha: 0.13)
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(6),
                                      border: Border.all(
                                        color:
                                            (_toyVisible[toy] ??
                                                toy.defaultVisible)
                                            ? Colors.white38
                                            : Colors.transparent,
                                      ),
                                    ),
                                    child: _toyIcon(
                                      toy,
                                      (_toyVisible[toy] ?? toy.defaultVisible)
                                          ? Colors.white
                                          : Colors.white38,
                                      inMenu: true,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _showDisplayMenu() async {
    final choice = await _showCompactMenu([
      _compactMenuItem('size', Icons.straighten, 'Size'),
      _compactMenuItem(
        'round',
        Icons.change_history,
        'Sharp Tips',
        checked: !_roundedTriangleTips,
      ),
      if (!_desktopPointerPlatform) ...[
        _compactMenuItem('brightness', Icons.brightness_6_outlined, 'Brightness'),
        _compactMenuItem(
          'orientation',
          Icons.screen_lock_rotation,
          'Orientation Lock',
        ),
      ],
      if (kIsWeb && !_desktopPointerPlatform)
        _compactMenuItem('fullscreen', Icons.fullscreen, 'Full-screen'),
    ]);
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'size':
        await _showCalibrationCheck();
      case 'brightness':
        await _showBrightnessDialog();
      case 'orientation':
        await _showOrientationLockInfo();
      case 'round':
        await _toggleSharpTriangleTips();
      case 'fullscreen':
        await _showWebInstallHelp();
    }
  }

  void _showHistoryControls() {
    _historyControlsTimer?.cancel();
    setState(() => _historyControlsVisible = true);
    _historyControlsTimer = Timer(const Duration(seconds: 57), () {
      if (mounted) setState(() => _historyControlsVisible = false);
    });
  }

  void _undoFromUi() {
    if (!_controller.canUndo) return;
    _controller.undo();
    final restore = _newBoardRestorations[_controller.state];
    if (restore != null) {
      setState(restore);
      _scheduleSave();
      _toyRevision.value += 1;
      unawaited(_sendRemoteRuntimeIfChanged(force: true));
      if (_remoteDisplayMode) unawaited(_broadcastRemoteControlState());
    }
    _showHistoryControls();
  }

  void _redoFromUi() {
    if (!_controller.canRedo) return;
    _controller.redo();
    if (_newBoardClears.contains(_controller.state)) {
      setState(_clearBoardRuntime);
      _scheduleSave();
      _toyRevision.value += 1;
      unawaited(_sendRemoteRuntimeIfChanged(force: true));
      unawaited(_sendRemoteControlCommand('clearRipples'));
    }
    _showHistoryControls();
  }

  Future<void> _showLanguageMenu() async {
    final selected = await showModalBottomSheet<AppLanguage>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: const Color(0xFF202020),
      builder: (sheetContext) => LayoutBuilder(
        builder: (context, constraints) {
          final columns = constraints.maxWidth >= 620 ? 3 : 2;
          return Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(8, 4, 8, 12),
                  child: Text(
                    tr('Thanks for playing with LightHouse!'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: AppLanguage.values.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: columns,
                    mainAxisSpacing: 6,
                    crossAxisSpacing: 6,
                    mainAxisExtent: 52,
                  ),
                  itemBuilder: (context, index) {
                    final language = AppLanguage.values[index];
                    final selected =
                        language == AppLanguageController.current;
                    return Material(
                      color: selected
                          ? Colors.white.withValues(alpha: 0.10)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => Navigator.pop(sheetContext, language),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  language.selfName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (selected) const Icon(Icons.check, size: 18),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          );
        },
      ),
    );
    if (selected == null) return;
    await AppLanguageController.set(selected);
    if (mounted) setState(() {});
  }

  Widget _instructionsPane() {
    final size = MediaQuery.sizeOf(context);
    final isDesktop = _desktopPointerPlatform;
    final isIos = defaultTargetPlatform == TargetPlatform.iOS;
    final isTablet = size.shortestSide >= 600;
    final deviceName = isDesktop
        ? 'Desktop / trackpad'
        : isIos
        ? (isTablet ? 'iPad' : 'iPhone')
        : defaultTargetPlatform == TargetPlatform.android
        ? (isTablet ? 'Android tablet' : 'Android phone')
        : 'Touch device';

    final instructions = isDesktop
        ? <(String, String)>[
            ('Create / resize / delete', 'Double-click'),
            ('Tip / stand', 'Choose Orientation or hold Option/Alt, then drag through the footprint edge'),
            ('Full / wall light', 'Choose Orientation, then draw a loop around an upright footprint'),
            ('Move', 'Choose Move, then drag a piece'),
            ('Rotate', 'Choose Rotate, then drag around a piece'),
            (
              'Rotation snap',
              'Edit > Rotation Snap; Snap Now aligns every shape immediately',
            ),
            ('Board snap', 'Boards > Snap pieces to board'),
            (
              'Dice bubble',
              'Click to roll; drag the bubble to move; click the handle for dice choices',
            ),
            (
              'Zendo stones',
              'Tap or drag from tray; drag stones; double-click to remove',
            ),
            (
              'Remote ripple',
              'On a Controller, hold a shape to start its ripple; hold again to stop it',
            ),
            ('Toys', 'Toys chooses controls; hold an icon for its name'),
          ]
        : <(String, String)>[
            ('Create / resize / delete', 'Double-tap'),
            ('Tip / stand', 'Drag through the footprint edge'),
            ('Full / wall light', 'Draw a loop around an upright footprint'),
            ('Move + rotate', 'Two-finger drag and twist'),
            (
              'Rotation snap',
              'Edit > Rotation Snap; Snap Now aligns every shape immediately',
            ),
            ('Board snap', 'Boards > Snap pieces to board'),
            (
              'Dice bubble',
              'Tap or hold/release to roll; two-finger drag moves; pinch resizes; latch tiles cycle die counts',
            ),
            (
              'Zendo stones',
              'Tap or drag from tray; drag stones; double-tap to remove',
            ),
            (
              'Remote ripple',
              'On a Controller, hold a shape to start its ripple; hold again to stop it',
            ),
            ('Toys', 'Toys chooses controls; hold an icon for its name'),
          ];

    return SafeArea(
      child: Align(
        alignment: Alignment.bottomLeft,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 62),
          child: Material(
            color: const Color(0xEE171717),
            elevation: 8,
            borderRadius: BorderRadius.circular(12),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 350),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 8, 14),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${tr('Instructions')} · ${tr(deviceName)}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: tr('Close instructions'),
                          visualDensity: VisualDensity.compact,
                          onPressed: () =>
                              setState(() => _instructionsVisible = false),
                          icon: const Icon(Icons.close, color: Colors.white70),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Flexible(
                      child: SingleChildScrollView(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            for (final item in instructions)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 7),
                                child: Text.rich(
                                  TextSpan(
                                    style: const TextStyle(
                                      color: Colors.white70,
                                      fontSize: 13,
                                      height: 1.25,
                                    ),
                                    children: [
                                      TextSpan(
                                        text: '${tr(item.$1)}: ',
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      TextSpan(text: tr(item.$2)),
                                    ],
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        style: TextButton.styleFrom(
                          foregroundColor: Colors.white60,
                          visualDensity: VisualDensity.compact,
                        ),
                        onPressed: _replayOnboardingGestures,
                        icon: const Icon(Icons.gesture, size: 17),
                        label: Text(tr('Show gesture hints again')),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Align(
                      alignment: Alignment.center,
                      child: TextButton(
                        onPressed: _showLanguageMenu,
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'A',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            SizedBox(
                              width: 22,
                              height: 16,
                              child: CustomPaint(
                                painter: _LanguageArrowPainter(),
                              ),
                            ),
                            Text(
                              'あ',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _toyControl(_ToyKind toy) {
    final active = _toyIsActive(toy);
    if (toy == _ToyKind.turnTimer) {
      return SizedBox(
          width: 40,
          height: 40,
          child: Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              Semantics(
                button: true,
                label:
                    'Turn Timer. Hold, aim the needle, or hold an end to extend its range.',
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: _startTurnTimer,
                  onLongPressStart: _beginTimerAdjustment,
                  onLongPressMoveUpdate: _updateTimerAdjustment,
                  onLongPressEnd: _endTimerAdjustment,
                  onLongPressCancel: _cancelTimerAdjustment,
                  onHorizontalDragStart: _desktopPointerPlatform
                      ? (details) => _beginNeedleAdjustment(
                          _NeedleToy.turnTimer,
                          details.localPosition,
                        )
                      : null,
                  onHorizontalDragUpdate: _desktopPointerPlatform
                      ? (details) => _updateNeedleFromFinger(
                          _NeedleToy.turnTimer,
                          details.localPosition,
                        )
                      : null,
                  onHorizontalDragEnd: _desktopPointerPlatform
                      ? (_) => _finishNeedleAdjustment(_NeedleToy.turnTimer)
                      : null,
                  onHorizontalDragCancel: _desktopPointerPlatform
                      ? () => _finishNeedleAdjustment(_NeedleToy.turnTimer)
                      : null,
                  child: SizedBox(
                    width: 40,
                    height: 40,
                    child: _toyIcon(
                      toy,
                      active ? Colors.white : Colors.white70,
                      inMenu: false,
                    ),
                  ),
                ),
              ),
              if (_timerNeedleVisible)
                Positioned(
                  bottom: 34,
                  child: IgnorePointer(
                    child: SizedBox(
                      width: 92,
                      height: 66,
                      child: CustomPaint(
                        painter: _TimerNeedlePainter(
                          durationSeconds: _turnTimerDurationSeconds,
                          centerSeconds: ToyNeedleDial.timerCenterSeconds,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
      );
    }
    if (toy == _ToyKind.redSweep) {
      return Tooltip(
        message: tr(toy.label),
        triggerMode: TooltipTriggerMode.longPress,
        child: SizedBox(
          width: 40,
          height: 40,
          child: Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              Semantics(
                button: true,
                label:
                    'Red Sweep. Hold, aim the needle, or hold an end to extend its range.',
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => _activateToy(toy),
                  onLongPressStart: _beginRedSweepAdjustment,
                  onLongPressMoveUpdate: _updateRedSweepAdjustment,
                  onLongPressEnd: _endRedSweepAdjustment,
                  onLongPressCancel: _cancelRedSweepAdjustment,
                  onHorizontalDragStart: _desktopPointerPlatform
                      ? (details) => _beginNeedleAdjustment(
                          _NeedleToy.redSweep,
                          details.localPosition,
                        )
                      : null,
                  onHorizontalDragUpdate: _desktopPointerPlatform
                      ? (details) => _updateNeedleFromFinger(
                          _NeedleToy.redSweep,
                          details.localPosition,
                        )
                      : null,
                  onHorizontalDragEnd: _desktopPointerPlatform
                      ? (_) => _finishNeedleAdjustment(_NeedleToy.redSweep)
                      : null,
                  onHorizontalDragCancel: _desktopPointerPlatform
                      ? () => _finishNeedleAdjustment(_NeedleToy.redSweep)
                      : null,
                  child: SizedBox(
                    width: 40,
                    height: 40,
                    child: _toyIcon(
                      toy,
                      active ? Colors.white : Colors.white70,
                      inMenu: false,
                    ),
                  ),
                ),
              ),
              if (_redSweepNeedleVisible)
                Positioned(
                  bottom: 34,
                  child: IgnorePointer(
                    child: SizedBox(
                      width: 92,
                      height: 66,
                      child: CustomPaint(
                        painter: _TimerNeedlePainter(
                          durationSeconds: _redSweepPeriodSeconds,
                          centerSeconds: ToyNeedleDial.sweepCenterSeconds,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
    }
    return IconButton(
      tooltip: tr(toy.label),
      visualDensity: VisualDensity.compact,
      onPressed:
          _randomizerRunning &&
              {_ToyKind.lightLottery, _ToyKind.hotPotato}.contains(toy)
          ? null
          : () => _activateToy(toy),
      icon: _toyIcon(
        toy,
        active ? Colors.white : Colors.white70,
        inMenu: false,
      ),
    );
  }

  Widget _toyControls() {
    const columns = 6;
    final toys = [
      for (final toy in _ToyKind.values)
        if (_toyVisible[toy] ?? toy.defaultVisible) toy,
    ];
    final rows = <Widget>[];
    for (var start = 0; start < toys.length; start += columns) {
      final end = math.min(start + columns, toys.length);
      rows.add(
        Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            for (final toy in toys.sublist(start, end)) _toyControl(toy),
          ],
        ),
      );
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: rows,
    );
  }

  Widget _gunAimHandle(int index, Alignment alignment) {
    final size = 132.0 * _remoteUiScale;
    return Align(
      alignment: alignment,
      child: SizedBox(
        width: size,
        height: size,
        child: GestureDetector(
          behavior: HitTestBehavior.translucent,
          onPanDown: (details) =>
              _aimGunFromLocal(index, details.localPosition),
          onPanUpdate: (details) =>
              _aimGunFromLocal(index, details.localPosition),
          onPanEnd: (_) => _fireSideGun(index),
          onTapUp: (_) => _fireSideGun(index),
        ),
      ),
    );
  }

  Widget _sideGunAimHandles() => Stack(
    children: [
      _gunAimHandle(0, Alignment.topLeft),
      _gunAimHandle(1, Alignment.topRight),
      _gunAimHandle(2, Alignment.bottomLeft),
      _gunAimHandle(3, Alignment.bottomRight),
    ],
  );

  Widget _historyControls() => AnimatedOpacity(
    opacity: _historyControlsVisible ? 1 : 0,
    duration: const Duration(seconds: 3),
    curve: Curves.easeOut,
    child: IgnorePointer(
      ignoring: !_historyControlsVisible,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            tooltip: tr('Undo'),
            visualDensity: VisualDensity.compact,
            onPressed: _controller.canUndo ? _undoFromUi : null,
            icon: const Icon(Icons.undo, size: 21),
          ),
          IconButton(
            tooltip: tr('Redo'),
            visualDensity: VisualDensity.compact,
            onPressed: _controller.canRedo ? _redoFromUi : null,
            icon: const Icon(Icons.redo, size: 21),
          ),
        ],
      ),
    ),
  );

  Widget _desktopBoardTools() => Material(
    color: const Color(0xCC171717),
    borderRadius: BorderRadius.circular(12),
    child: Padding(
      padding: const EdgeInsets.all(3),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final (tool, icon, label) in <(_DesktopBoardTool, IconData, String)>[
            (_DesktopBoardTool.move, Icons.open_with, 'Move'),
            (_DesktopBoardTool.gestures, Icons.change_history, 'Orientation'),
            (_DesktopBoardTool.rotate, Icons.rotate_right, 'Rotate'),
          ])
            Tooltip(
              message: tr(label),
              child: TextButton.icon(
                style: TextButton.styleFrom(
                  backgroundColor: _desktopBoardTool == tool
                      ? Colors.white24
                      : Colors.transparent,
                  foregroundColor: Colors.white,
                  visualDensity: VisualDensity.compact,
                  padding: const EdgeInsets.symmetric(horizontal: 7),
                ),
                onPressed: () => setState(() => _desktopBoardTool = tool),
                icon: Icon(icon, size: 21),
                label: Text(tr(label)),
              ),
            ),
        ],
      ),
    ),
  );

  Future<void> _openGithub() async {
    final uri = Uri.parse('https://github.com/udeudeude/LightHouse');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  void _dismissCreditsAndRecalibrate() {
    _faceDownTimer?.cancel();
    _faceDownTimer = null;
    final sign = _lastDominantZSign;
    setState(() {
      if (sign != null) _faceUpZSign = sign;
      _faceUpCandidateSign = null;
      _faceUpStableSamples = 0;
      _faceDownLatched = false;
      _creditsVisible = false;
    });
  }

  Widget _credits() => CreditsOverlay(
    onCloseAndRecalibrate: _dismissCreditsAndRecalibrate,
    onOpenGithub: () => unawaited(_openGithub()),
  );

  Widget _buildBoardSurface(BuildContext surfaceContext) {
    final safePadding = _boardSurfacePadding(surfaceContext);
    final remoteRect = _remoteBoardRect(surfaceContext);

    return Stack(
      fit: StackFit.expand,
      children: [
        _remoteViewportLayer(
          padding: safePadding,
          child: IgnorePointer(
            ignoring: _remoteDisplayInputBlocked ||
                _remoteControllerInputBlocked,
            child: Listener(
              key: _boardInputKey,
              onPointerDown: _onPointerDown,
              onPointerMove: _onPointerMove,
              onPointerUp: _onPointerUp,
              onPointerCancel: _onPointerCancel,
              onPointerSignal: _onPointerSignal,
              onPointerPanZoomStart: _onPointerPanZoomStart,
              onPointerPanZoomUpdate: _onPointerPanZoomUpdate,
              onPointerPanZoomEnd: _onPointerPanZoomEnd,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onDoubleTapDown: _handleDoubleTapDown,
                onLongPressStart: (details) => unawaited(
                  _toggleRippleFromLongPress(details.localPosition),
                ),
                onScaleStart: _onScaleStart,
                onScaleUpdate: _onScaleUpdate,
                onScaleEnd: _onScaleEnd,
                child: ValueListenableBuilder<int>(
                  valueListenable: _toyRevision,
                  builder: (context, revision, child) => RepaintBoundary(
                    child: CustomPaint(
                      painter: BoardPainter(
                        state: _controller.state,
                        logicalPixelsPerMm: _pixelsPerMm,
                        geometry: _controller.geometry,
                        selectedId:
                            _remoteDisplayMode &&
                                !_remoteControlState.displayShapesVisible
                            ? null
                            : _selectedId,
                        elementOpacities: _paintElementOpacities,
                        burstCenter: _burstCenter,
                        triangleBouncePhase:
                            _activeToys.contains(_ToyKind.triangleBounce)
                            ? 0.5 - 0.5 * math.cos(_toyClock * math.pi * 0.9)
                            : null,
                        squareChasePhase:
                            _activeToys.contains(_ToyKind.squareChase)
                            ? (_toyClock * 0.24) % 1
                            : null,
                        squareChaseSeed: _squareChaseSeed,
                        roundTriangleTips: _roundedTriangleTips,
                        checkerUnderlays: _checkerUnderlays,
                        burstProgress: _burstProgress,
                      ),
                      child: const SizedBox.expand(),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        if (_remoteControlState.rippleLevels.isNotEmpty)
          _remoteViewportLayer(
            padding: safePadding,
            child: IgnorePointer(
              child: ValueListenableBuilder<int>(
                valueListenable: _toyRevision,
                builder: (context, revision, child) => RepaintBoundary(
                  child: CustomPaint(
                    painter: RippleOverlayPainter(
                      elements: _controller.state.elements,
                      levels: _remoteControlState.rippleLevels,
                      logicalPixelsPerMm: _pixelsPerMm,
                      phaseSeconds: _rippleClock,
                      geometry: _controller.geometry,
                    ),
                    child: const SizedBox.expand(),
                  ),
                ),
              ),
            ),
          ),
        _remoteViewportLayer(
          padding: safePadding,
          child: IgnorePointer(
            child: ValueListenableBuilder<int>(
              valueListenable: _toyRevision,
              builder: (context, revision, child) => RepaintBoundary(
                child: CustomPaint(
                  painter: ToyOverlayPainter(
                    logicalPixelsPerMm: _pixelsPerMm,
                    geometry: _controller.geometry,
                    elements: _controller.state.elements,
                    ghostTrails: _ghostTrails,
                    ghostTrailsVisible: _ghostTrailActive,
                    eventZoneCenter: _eventZoneCenter,
                    eventZoneRadiusMm: _eventZoneRadiusMm,
                    eventZoneProgress: _eventZoneProgress,
                    eventZoneDismiss: _eventZoneDismiss,
                    turnTimerProgress: _turnTimerProgress,
                    radarAngleDegrees: _activeToys.contains(_ToyKind.radar)
                        ? _radarAngleDegrees
                        : null,
                    redSweepY: _activeToys.contains(_ToyKind.redSweep)
                        ? _redSweepY
                        : null,
                    dieValue: null,
                    dieRollPhase: 0,
                    dieRollProgress: 1,
                    diePressed: false,
                    projectiles: _projectiles,
                    impacts: _impacts,
                    sideGunsVisible: _activeToys.contains(_ToyKind.sideGuns),
                    sideGunAnglesDegrees: List<double>.unmodifiable(
                      _sideGunAnglesDegrees,
                    ),
                    sideGunAmmo: List<int>.unmodifiable(_sideGunAmmo),
                    cornerGunsVisible:
                        _activeToys.contains(_ToyKind.cornerRicochet) ||
                        _projectiles.any((p) => p.ricochet),
                    constellation: _constellationPoints,
                    uiScale: _remoteUiScale,
                  ),
                  child: const SizedBox.expand(),
                ),
              ),
            ),
          ),
        ),
        _remoteViewportLayer(
          padding: safePadding,
          child: OnboardingOverlay(
            animation: _onboardingAnimation,
            logicalPixelsPerMm: _pixelsPerMm,
            geometry: _controller.geometry,
            desktopMode: _desktopPointerPlatform,
            showHaiku: _onboardingHaikuVisible,
            showTapTap: _onboardingTapTapVisible,
            tipTarget: _onboardingTipTargetId == null
                ? null
                : _controller.state.elementById(_onboardingTipTargetId!),
            hollowTarget: _onboardingHollowTargetId == null
                ? null
                : _controller.state.elementById(_onboardingHollowTargetId!),
            transformTarget: _onboardingTransformTargetId == null
                ? null
                : _controller.state.elementById(_onboardingTransformTargetId!),
          ),
        ),
        if (_diceBubbleCount == 1 || _diceBubbleCount == 2)
          _remoteViewportLayer(
            key: const ValueKey('dice-bubble-one'),
            padding: _remoteControllerMode ? safePadding : EdgeInsets.zero,
            child: IgnorePointer(
              ignoring: _remoteDisplayMode || _remoteControllerInputBlocked,
              child: DiceBubble(
                snapshot: _diceSnapshot,
                onChanged: _remoteDisplayMode ? null : _handleDiceSnapshot,
                scale: _remoteUiScale,
              ),
            ),
          ),
        if (_diceBubbleCount == 2 || _diceBubbleCount == 3)
          _remoteViewportLayer(
            key: const ValueKey('dice-bubble-two'),
            padding: _remoteControllerMode ? safePadding : EdgeInsets.zero,
            child: IgnorePointer(
              ignoring: _remoteDisplayMode || _remoteControllerInputBlocked,
              child: DiceBubble(
                snapshot: _secondDiceSnapshot,
                onChanged:
                    _remoteDisplayMode ? null : _handleSecondDiceSnapshot,
                scale: _remoteUiScale,
              ),
            ),
          ),
        if (_activeToys.contains(_ToyKind.zendoStones))
          _remoteViewportLayer(
            padding: _remoteControllerMode ? safePadding : EdgeInsets.zero,
            child: IgnorePointer(
              ignoring: _remoteDisplayMode || _remoteControllerInputBlocked,
              child: ZendoStonesWidget(
                snapshot: _zendoSnapshot,
                onChanged: _remoteDisplayMode ? null : _handleZendoSnapshot,
                scale: _remoteUiScale,
              ),
            ),
          ),
        if (_activeToys.contains(_ToyKind.sideGuns) && !_remoteDisplayMode)
          _remoteViewportLayer(
            padding: safePadding,
            child: _sideGunAimHandles(),
          ),
        if (_remoteControllerMode &&
            _remoteDisplayWidthMm != null &&
            _remoteDisplayHeightMm != null) ...[
          if (_remotePanMode && remoteRect != null)
            Positioned.fill(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onScaleStart: (_) =>
                    _remoteGestureStartZoom = _remoteView.zoom,
                onScaleUpdate: (details) =>
                    _updateRemoteView(
                      details,
                      _fittedRemoteBoardRect(surfaceContext)!.size,
                    ),
              ),
            ),
          if (remoteRect != null)
            Positioned.fromRect(
              rect: remoteRect,
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    border: Border.all(
                      color: const Color(0xFF777777),
                      width: 1,
                    ),
                  ),
                ),
              ),
            ),
          SafeArea(
            child: Align(
              alignment: Alignment.topLeft,
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: _remoteViewControls(),
              ),
            ),
          ),
        ],
        if (_showRemoteTableSidebar)
          _remoteTableSidebar()
        else if (_remoteControllerMode)
          SafeArea(
            child: Align(
              alignment: Alignment.topRight,
              child: Padding(
                padding: const EdgeInsets.only(top: 60, right: 8),
                child: _remoteTableStrip(),
              ),
            ),
          ),
        SafeArea(
          child: Align(
            alignment: Alignment.bottomLeft,
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (_remoteControllerMode &&
                      _remoteSession?.peerSeen == true) ...[
                    _remoteControllerQuickControls(),
                    const SizedBox(height: 6),
                  ],
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_remoteDisplayMode)
                        _remoteStatusButton()
                      else ...[
                        _menu(),
                        if (_desktopPointerPlatform) ...[
                          const SizedBox(width: 6),
                          _desktopBoardTools(),
                        ],
                        _historyControls(),
                        if (_remoteSession != null) _remoteStatusButton(),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
        if (!_remoteDisplayMode)
          SafeArea(
            child: Align(
              alignment: Alignment.bottomRight,
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: FootprintPriorityHitTest(
                  isFootprintAtGlobalPosition: _footprintAtGlobalPosition,
                  child: IgnorePointer(
                    ignoring: _remoteControllerInputBlocked,
                    child: _toyControls(),
                  ),
                ),
              ),
            ),
          ),
        _zendoRuleCard(),
        if (_instructionsVisible) _instructionsPane(),
        if (_creditsVisible) Positioned.fill(child: _credits()),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => TooltipTheme(
    data: const TooltipThemeData(preferBelow: false),
    child: Scaffold(
      backgroundColor: Colors.black,
      body: _buildBoardSurface(context),
    ),
  );
}


class _LanguageArrowPainter extends CustomPainter {
  const _LanguageArrowPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final centerY = size.height / 2;
    final left = 2.0;
    final right = size.width - 2.0;
    final paint = Paint()
      ..color = Colors.white70
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    const head = 4.0;

    canvas.drawLine(Offset(left, centerY), Offset(right, centerY), paint);
    canvas.drawLine(
      Offset(left, centerY),
      Offset(left + head, centerY - head),
      paint,
    );
    canvas.drawLine(
      Offset(left, centerY),
      Offset(left + head, centerY + head),
      paint,
    );
    canvas.drawLine(
      Offset(right, centerY),
      Offset(right - head, centerY - head),
      paint,
    );
    canvas.drawLine(
      Offset(right, centerY),
      Offset(right - head, centerY + head),
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant _LanguageArrowPainter oldDelegate) => false;
}

class _MenuCirclePainter extends CustomPainter {
  const _MenuCirclePainter({required this.snapDegrees});

  final double? snapDegrees;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 1;
    final paint = Paint()
      ..color = Colors.white70
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.7;
    canvas.drawCircle(center, radius, paint);

    final degrees = snapDegrees;
    if (degrees == null || degrees <= 0) return;
    final tickCount = (360 / degrees).round().clamp(4, 24);
    for (var i = 0; i < tickCount; i += 1) {
      final angle = -math.pi / 2 + 2 * math.pi * i / tickCount;
      final outer = radius - 0.35;
      final inner = radius - (i % 2 == 0 ? 4.5 : 3.5);
      canvas.drawLine(
        Offset(
          center.dx + inner * math.cos(angle),
          center.dy + inner * math.sin(angle),
        ),
        Offset(
          center.dx + outer * math.cos(angle),
          center.dy + outer * math.sin(angle),
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_MenuCirclePainter oldDelegate) =>
      oldDelegate.snapDegrees != snapDegrees;
}

class _TimerNeedlePainter extends CustomPainter {
  const _TimerNeedlePainter({
    required this.durationSeconds,
    required this.centerSeconds,
  });

  final double durationSeconds;
  final double centerSeconds;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height - 7);
    final gauge = Paint()
      ..color = Colors.white54
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    final rect = Rect.fromCircle(
      center: center,
      radius: ToyNeedleDial.painterRadius,
    );
    canvas.drawArc(
      rect,
      ToyNeedleDial.startAngle,
      ToyNeedleDial.sweepAngle,
      false,
      gauge,
    );
    final fraction = ToyNeedleDial.fractionForSeconds(
      durationSeconds,
      centerSeconds,
    );
    final angle =
        ToyNeedleDial.startAngle + ToyNeedleDial.sweepAngle * fraction;
    final tip = Offset(
      center.dx + math.cos(angle) * 27,
      center.dy + math.sin(angle) * 27,
    );
    canvas.drawLine(
      center,
      tip,
      Paint()
        ..color = Colors.white
        ..strokeWidth = 2
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(center, 2.2, Paint()..color = Colors.white);
    final label = TextPainter(
      text: TextSpan(
        text: durationSeconds < 10
            ? '${durationSeconds.toStringAsFixed(1)}s'
            : '${durationSeconds.round()}s',
        style: const TextStyle(color: Colors.white70, fontSize: 11),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    label.paint(canvas, Offset(center.dx - label.width / 2, 0));
  }

  @override
  bool shouldRepaint(_TimerNeedlePainter oldDelegate) =>
      oldDelegate.durationSeconds != durationSeconds ||
      oldDelegate.centerSeconds != centerSeconds;
}
