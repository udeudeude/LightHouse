import 'dart:math' as math;

import 'package:flutter/painting.dart';

/// Shared geometry and time scaling for Turn Timer and Red Sweep needles.
///
/// The dial is anchored just above its 40px toy icon. Its useful arc occupies
/// the upper 137 degrees. Values change logarithmically, with the end stops
/// reserved for holding to reach less common extreme durations.
class ToyNeedleDial {
  const ToyNeedleDial._();

  static const double startAngle = math.pi * 1.12;
  static const double sweepAngle = math.pi * 0.76;
  static const Offset painterCenter = Offset(46, 59);
  static const Offset buttonCenter = Offset(20, -1);
  static const double painterRadius = 32;
  static const double edgeThreshold = 0.035;

  // Both dials have a comfortable central working range. Continuing to hold
  // at either end extends it to the independently configured true limits.
  static const double timerCenterSeconds = 55;
  static const double sweepCenterSeconds = 11;

  /// A finger below the dial (still pressing the toy button) changes nothing.
  /// Once dragged above the dial pivot, the angle determines the needle.
  static double? fractionForFinger(Offset localPosition) {
    final delta = localPosition - buttonCenter;
    if (delta.dy > -4 || delta.distance < 12) return null;
    final angle = math.atan2(delta.dy, delta.dx);
    final positiveAngle = angle < 0 ? angle + math.pi * 2 : angle;
    return ((positiveAngle - startAngle) / sweepAngle)
        .clamp(0.0, 1.0)
        .toDouble();
  }

  static double fractionForSeconds(double seconds, double centerSeconds) {
    return ((1.5 + math.log(centerSeconds / seconds) / math.ln2) / 3)
        .clamp(0.0, 1.0)
        .toDouble();
  }

  static double secondsForFraction(double fraction, double centerSeconds) {
    return centerSeconds *
        math.pow(2, 1.5 - 3 * fraction.clamp(0.0, 1.0)).toDouble();
  }

  /// Exponential end-stop acceleration, independent of animation frame rate.
  /// The needle stays on its stop while the numerical duration continues.
  static double extendAtEdge(
    double seconds, {
    required bool faster,
    required double elapsedSeconds,
    required double minimumSeconds,
    required double maximumSeconds,
  }) {
    final factor = math.pow(2, elapsedSeconds.clamp(0.0, 1.0) / 1.7).toDouble();
    return (faster ? seconds / factor : seconds * factor)
        .clamp(minimumSeconds, maximumSeconds)
        .toDouble();
  }
}
