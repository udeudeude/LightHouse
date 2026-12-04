import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/ui/footprint_priority_hit_test.dart';

void main() {
  testWidgets('a footprint receives taps instead of an overlapping toy', (
    tester,
  ) async {
    var boardTaps = 0;
    var toyTaps = 0;
    var footprintPresent = true;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 300,
            height: 300,
            child: Stack(
              children: [
                Positioned.fill(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => boardTaps++,
                    child: const ColoredBox(color: Colors.black),
                  ),
                ),
                Positioned(
                  left: 180,
                  top: 180,
                  child: FootprintPriorityHitTest(
                    isFootprintAtGlobalPosition: (point) =>
                        footprintPresent &&
                        point.dx >= 200 &&
                        point.dx < 240 &&
                        point.dy >= 200 &&
                        point.dy < 240,
                    child: SizedBox(
                      width: 110,
                      height: 110,
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => toyTaps++,
                        child: const ColoredBox(color: Colors.grey),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    await tester.tapAt(const Offset(215, 215));
    await tester.pumpAndSettle();
    expect(boardTaps, 1);
    expect(toyTaps, 0);

    // The parts of the same button outside the footprint still activate it.
    await tester.tapAt(const Offset(270, 270));
    await tester.pumpAndSettle();
    expect(boardTaps, 1);
    expect(toyTaps, 1);

    // Once the footprint is removed, its old region is a normal toy control.
    footprintPresent = false;
    await tester.tapAt(const Offset(215, 215));
    await tester.pumpAndSettle();
    expect(toyTaps, 2);
    expect(boardTaps, 1);
  });

  testWidgets('a drag that begins on a footprint belongs to the board', (
    tester,
  ) async {
    var boardDrags = 0;
    var toyDrags = 0;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 300,
            height: 300,
            child: Stack(
              children: [
                Positioned.fill(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onPanStart: (_) => boardDrags++,
                    child: const ColoredBox(color: Colors.black),
                  ),
                ),
                Positioned(
                  left: 180,
                  top: 180,
                  child: FootprintPriorityHitTest(
                    isFootprintAtGlobalPosition: (point) =>
                        point.dx >= 200 &&
                        point.dx < 240 &&
                        point.dy >= 200 &&
                        point.dy < 240,
                    child: SizedBox(
                      width: 110,
                      height: 110,
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onPanStart: (_) => toyDrags++,
                        child: const ColoredBox(color: Colors.grey),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    await tester.dragFrom(const Offset(215, 215), const Offset(45, 45));
    await tester.pumpAndSettle();
    expect(boardDrags, 1);
    expect(toyDrags, 0);

    await tester.dragFrom(const Offset(270, 270), const Offset(-45, -45));
    await tester.pumpAndSettle();
    expect(boardDrags, 1);
    expect(toyDrags, 1);
  });
}
