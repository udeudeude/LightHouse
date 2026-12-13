/// Prevents an older Remote Display echo from rolling back a newer local edit.
///
/// The existing cross-edition wire contract does not attach proposal IDs to
/// authoritative `state` messages. We can reject known obsolete echoes,
/// preserving a pending gesture until it has been proposed, without treating
/// unknown Display updates as stale. Reset on a fresh authoritative seed.
class RemoteControllerAckReconciler {
  static const int maximumSnapshots = 16;
  static const int maximumCharacters = 262144;

  final List<String> _proposals = <String>[];
  int _retainedCharacters = 0;
  String? _pending;

  void reset() {
    _proposals.clear();
    _retainedCharacters = 0;
    _pending = null;
  }

  void localChanged(String canonicalBoard) {
    _pending = canonicalBoard;
  }

  void proposed(String canonicalBoard) {
    if (_pending == canonicalBoard) _pending = null;
    if (_proposals.isNotEmpty && _proposals.last == canonicalBoard) return;
    if (canonicalBoard.length > maximumCharacters) {
      _proposals.clear();
      _retainedCharacters = 0;
      return;
    }
    while (_proposals.length >= maximumSnapshots ||
        _retainedCharacters + canonicalBoard.length > maximumCharacters) {
      _retainedCharacters -= _proposals.removeAt(0).length;
    }
    _proposals.add(canonicalBoard);
    _retainedCharacters += canonicalBoard.length;
  }

  bool wouldRollback(String incoming, String current) {
    if (incoming == current) return false;
    if (_pending == current) return true;
    final old = _proposals.lastIndexOf(incoming);
    return old >= 0 && old < _proposals.length - 1;
  }
}
