import '../domain/board_state.dart';

/// Secret Zendo Master rule selection belongs to this device, not to a
/// paired board. Remote peers need shared pieces and toys, never the answer.
class RemoteBoardPrivacy {
  static const privateKeys = <String>[
    'zendoRuleIndex',
    'zendoRuleVisible',
  ];

  /// This is only a wire projection. Local saved-board exports stay complete.
  static BoardState outbound(BoardState source) {
    if (!privateKeys.any(source.tableData.containsKey)) return source;
    final shared = Map<String, Object?>.of(source.tableData);
    for (final key in privateKeys) {
      shared.remove(key);
    }
    return source.copyWith(tableData: shared);
  }

  /// A remote seed or proposal may replace the shared board, but never a
  /// device's own Master rule (and never import another device's secret).
  static BoardState inbound(BoardState remote, BoardState local) {
    final shared = Map<String, Object?>.of(remote.tableData);
    for (final key in privateKeys) {
      shared.remove(key);
      if (local.tableData.containsKey(key)) {
        shared[key] = local.tableData[key];
      }
    }
    return remote.copyWith(tableData: shared);
  }
}
