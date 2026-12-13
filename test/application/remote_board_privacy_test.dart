import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/application/remote_board_privacy.dart';
import 'package:lighthouse/domain/board_state.dart';

void main() {
  test('Remote encrypted state never discloses a local Master rule', () {
    final local = BoardState(
      title: 'My table',
      tableData: {
        'zendoRuleIndex': 47,
        'zendoRuleVisible': true,
        'activeToys': <String>['zendoStones', 'redSweep'],
        'redSweepPeriodSeconds': 14,
      },
    );
    final wire = RemoteBoardPrivacy.outbound(local);
    expect(wire.tableData.containsKey('zendoRuleIndex'), isFalse);
    expect(wire.tableData.containsKey('zendoRuleVisible'), isFalse);
    expect(wire.tableData['activeToys'], ['zendoStones', 'redSweep']);
    expect(wire.tableData['redSweepPeriodSeconds'], 14);
    // Board-file saves and exports must still keep the chosen rule.
    expect(local.tableData['zendoRuleIndex'], 47);
  });

  test('Remote proposals cannot overwrite or erase local Master rule', () {
    final privateLocal = BoardState(
      tableData: {
        'zendoRuleIndex': 29,
        'zendoRuleVisible': false,
        'activeToys': <String>['zendoStones'],
      },
    );
    final hostilePeer = BoardState(
      title: 'New public board',
      tableData: {
        'zendoRuleIndex': 42,
        'zendoRuleVisible': true,
        'activeToys': <String>['redSweep'],
      },
    );
    final received = RemoteBoardPrivacy.inbound(hostilePeer, privateLocal);
    expect(received.title, 'New public board');
    expect(received.tableData['activeToys'], ['redSweep']);
    expect(received.tableData['zendoRuleIndex'], 29);
    expect(received.tableData['zendoRuleVisible'], isFalse);
  });

  test('Remote seeds do not import a Master rule into a new device', () {
    final incoming = BoardState(
      tableData: {
        'zendoRuleIndex': 7,
        'zendoRuleVisible': true,
        'activeToys': <String>['zendoStones'],
      },
    );
    final clean = RemoteBoardPrivacy.inbound(incoming, BoardState.empty());
    expect(clean.tableData.containsKey('zendoRuleIndex'), isFalse);
    expect(clean.tableData.containsKey('zendoRuleVisible'), isFalse);
    expect(clean.tableData['activeToys'], ['zendoStones']);
    expect(RemoteBoardPrivacy.outbound(clean).tableData, clean.tableData);
  });
}
