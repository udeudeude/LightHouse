import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Lets touches on actual board footprints pass through overlaid toy controls.
///
/// The decision happens during hit testing, before Flutter's gesture arena
/// assigns a tap or drag to the toy. A gesture that starts on a footprint
/// therefore remains a board gesture even if it moves across a toy button.
/// Empty portions of the toy controls remain fully interactive.
class FootprintPriorityHitTest extends SingleChildRenderObjectWidget {
  const FootprintPriorityHitTest({
    super.key,
    required this.isFootprintAtGlobalPosition,
    required super.child,
  });

  final bool Function(Offset globalPosition) isFootprintAtGlobalPosition;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _FootprintPriorityRenderBox(isFootprintAtGlobalPosition);

  @override
  void updateRenderObject(
    BuildContext context,
    covariant _FootprintPriorityRenderBox renderObject,
  ) {
    renderObject.isFootprintAtGlobalPosition = isFootprintAtGlobalPosition;
  }
}

class _FootprintPriorityRenderBox extends RenderProxyBox {
  _FootprintPriorityRenderBox(this._isFootprintAtGlobalPosition);

  bool Function(Offset globalPosition) _isFootprintAtGlobalPosition;

  set isFootprintAtGlobalPosition(bool Function(Offset) callback) {
    _isFootprintAtGlobalPosition = callback;
  }

  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (size.contains(position) &&
        _isFootprintAtGlobalPosition(localToGlobal(position))) {
      // Return false rather than merely ignoring a callback: the Stack must
      // continue hit testing the underlying board for taps and gestures.
      return false;
    }
    return super.hitTest(result, position: position);
  }
}
