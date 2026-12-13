import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/application/remote_controller_ack_reconciler.dart';

void main() {
  test('delayed and reordered acknowledgements cannot undo newer proposals', () {
    final gate = RemoteControllerAckReconciler();
    gate.localChanged('board-A');
    gate.proposed('board-A');
    gate.localChanged('board-B');
    expect(gate.wouldRollback('board-A', 'board-B'), isTrue);
    gate.proposed('board-B');
    expect(gate.wouldRollback('board-A', 'board-B'), isTrue);
    expect(gate.wouldRollback('board-B', 'board-B'), isFalse);
    expect(gate.wouldRollback('display-authoritative', 'board-B'), isFalse);
    gate.localChanged('board-C');
    expect(gate.wouldRollback('board-B', 'board-C'), isTrue);
    gate.proposed('board-C');
    expect(gate.wouldRollback('board-A', 'board-C'), isTrue);
    expect(gate.wouldRollback('board-B', 'board-C'), isTrue);
    expect(gate.wouldRollback('board-C', 'board-C'), isFalse);
  });

  test('fresh seed resets old proposal window and held local gestures', () {
    final gate = RemoteControllerAckReconciler();
    gate.localChanged('old');
    gate.proposed('old');
    gate.localChanged('new');
    gate.proposed('new');
    expect(gate.wouldRollback('old', 'new'), isTrue);
    gate.reset();
    expect(gate.wouldRollback('old', 'new'), isFalse);
  });

  test('large snapshots cannot cause unbounded reconciliation retention', () {
    final gate = RemoteControllerAckReconciler();
    for (var i = 0; i < 100; i++) {
      gate.proposed('board-$i');
    }
    expect(gate.wouldRollback('board-0', 'board-99'), isFalse);
    expect(gate.wouldRollback('board-90', 'board-99'), isTrue);
    gate.proposed('x' * (RemoteControllerAckReconciler.maximumCharacters + 1));
    expect(gate.wouldRollback('board-90', 'board-99'), isFalse);
  });
}
