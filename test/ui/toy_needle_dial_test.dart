import 'dart:math' as math;

import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/ui/toy_needle_dial.dart';

Offset fingerAt(double fraction, {double radius = 32}) {
  final angle =
      ToyNeedleDial.startAngle + ToyNeedleDial.sweepAngle * fraction;
  return ToyNeedleDial.buttonCenter +
      Offset(math.cos(angle) * radius, math.sin(angle) * radius);
}

void main() {
  test('finger direction selects the needle angle, not drag distance', () {
    for (final fraction in [0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0]) {
      expect(
        ToyNeedleDial.fractionForFinger(fingerAt(fraction)),
        closeTo(fraction, 0.0001),
      );
    }
    expect(
      ToyNeedleDial.fractionForFinger(fingerAt(0.25, radius: 85)),
      closeTo(0.25, 0.0001),
    );
  });

  test('pressing the icon alone does not send the needle to an end', () {
    expect(ToyNeedleDial.fractionForFinger(const Offset(20, 20)), isNull);
    expect(ToyNeedleDial.fractionForFinger(const Offset(20, 5)), isNull);
    expect(ToyNeedleDial.fractionForFinger(const Offset(20, -5)), isNull);
  });

  test('outside the arc clamps to its nearest end without wrapping', () {
    expect(
      ToyNeedleDial.fractionForFinger(const Offset(-70, -11)),
      0,
    );
    expect(
      ToyNeedleDial.fractionForFinger(const Offset(110, -11)),
      1,
    );
  });

  test('timer and sweep needles use the same invertible logarithmic arc', () {
    for (final center in [
      ToyNeedleDial.timerCenterSeconds,
      ToyNeedleDial.sweepCenterSeconds,
    ]) {
      for (final fraction in [0.0, 0.2, 0.5, 0.8, 1.0]) {
        final seconds = ToyNeedleDial.secondsForFraction(fraction, center);
        expect(
          ToyNeedleDial.fractionForSeconds(seconds, center),
          closeTo(fraction, 0.000001),
        );
      }
    }
  });

  test('end-stop hold continues smoothly past the usual dial range', () {
    final high = ToyNeedleDial.secondsForFraction(
      0,
      ToyNeedleDial.timerCenterSeconds,
    );
    final low = ToyNeedleDial.secondsForFraction(
      1,
      ToyNeedleDial.timerCenterSeconds,
    );
    var slower = high;
    var faster = low;
    for (var i = 0; i < 80; i++) {
      slower = ToyNeedleDial.extendAtEdge(
        slower,
        faster: false,
        elapsedSeconds: 0.08,
        minimumSeconds: 10,
        maximumSeconds: 300,
      );
      faster = ToyNeedleDial.extendAtEdge(
        faster,
        faster: true,
        elapsedSeconds: 0.08,
        minimumSeconds: 10,
        maximumSeconds: 300,
      );
    }
    expect(slower, 300);
    expect(faster, 10);
    expect(ToyNeedleDial.fractionForSeconds(slower, 55), 0);
    expect(ToyNeedleDial.fractionForSeconds(faster, 55), 1);
  });

  test('red sweep reaches its own independent 2–60 second extremes', () {
    final center = ToyNeedleDial.sweepCenterSeconds;
    var slower = ToyNeedleDial.secondsForFraction(0, center);
    var faster = ToyNeedleDial.secondsForFraction(1, center);
    for (var i = 0; i < 90; i++) {
      slower = ToyNeedleDial.extendAtEdge(
        slower,
        faster: false,
        elapsedSeconds: 0.08,
        minimumSeconds: 2,
        maximumSeconds: 60,
      );
      faster = ToyNeedleDial.extendAtEdge(
        faster,
        faster: true,
        elapsedSeconds: 0.08,
        minimumSeconds: 2,
        maximumSeconds: 60,
      );
    }
    expect(slower, 60);
    expect(faster, 2);
  });

  test('hold rate depends on elapsed time, not frame count', () {
    final once = ToyNeedleDial.extendAtEdge(
      30,
      faster: false,
      elapsedSeconds: 0.8,
      minimumSeconds: 2,
      maximumSeconds: 300,
    );
    var eightTicks = 30.0;
    for (var i = 0; i < 8; i++) {
      eightTicks = ToyNeedleDial.extendAtEdge(
        eightTicks,
        faster: false,
        elapsedSeconds: 0.1,
        minimumSeconds: 2,
        maximumSeconds: 300,
      );
    }
    expect(eightTicks, closeTo(once, 0.000001));
  });
}
