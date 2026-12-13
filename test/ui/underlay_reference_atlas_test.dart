// Render the genuine modern Flutter BoardPainter into fixed, calibrated
// screenshots. Dilapidated browser captures use the exact same 414x896
// logical viewport, black backdrop, no pieces, and 2 / 1 pixels per mm.
// These are references, not reimplementations of underlay geometry.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/domain/board_state.dart';
import 'package:lighthouse/domain/board_underlay.dart';
import 'package:lighthouse/domain/pyramid_geometry.dart';
import 'package:lighthouse/ui/board_painter.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'modern source renders every visible underlay at matched scales',
    () async {
      const width = 414;
      const height = 896;
      const size = ui.Size(414, 896);
      final underlays = BoardUnderlay.values.where((value) => value.isVisible);
      expect(underlays, hasLength(22));
      final save = Platform.environment['RUN_MODERN_UNDERLAY_ATLAS'] == '1';
      if (save) {
        // The default FlutterTest typeface draws solid rectangles for
        // every glyph. Those are NOT modern UI labels and would manufacture
        // a false underlay discrepancy against real Safari/Chromium text.
        // Register the Flutter SDK's own Roboto as the test default before
        // rendering the real BoardPainter (which uses an implicit family).
        final sdk = Platform.environment['FLUTTER_ROOT'];
        if (sdk == null || sdk.isEmpty) {
          throw StateError('FLUTTER_ROOT is required for actual font goldens.');
        }
        final font = File(
          '$sdk/bin/cache/artifacts/material_fonts/Roboto-Regular.ttf',
        );
        if (!font.existsSync()) {
          throw StateError('Flutter SDK Roboto font unavailable: ${font.path}');
        }
        final loader = FontLoader('FlutterTest')
          ..addFont(
            font.readAsBytes().then((bytes) => ByteData.sublistView(bytes)),
          );
        await loader.load();
      }
      final output = Directory('modern-underlay-atlas');
      if (save) output.createSync(recursive: true);
      final metadata = <Map<String, Object>>[];

      for (final underlay in underlays) {
        for (final scale in <int>[2, 1]) {
          final recorder = ui.PictureRecorder();
          BoardPainter(
            state: BoardState(underlay: underlay),
            logicalPixelsPerMm: scale.toDouble(),
            geometry: PyramidGeometryProfile.prototype2025,
            checkerUnderlays: false,
          ).paint(ui.Canvas(recorder), size);
          final image = await recorder.endRecording().toImage(width, height);
          final rgba = await image.toByteData(
            format: ui.ImageByteFormat.rawRgba,
          );
          expect(rgba, isNotNull, reason: '${underlay.name} at ${scale}px/mm');
          var bright = 0;
          // Check actual pixels, not merely successful Canvas commands.
          for (var y = 0; y < height; y += 5) {
            for (var x = 0; x < width; x += 5) {
              final index = (y * width + x) * 4;
              if (rgba!.getUint8(index) > 24) bright += 1;
            }
          }
          expect(
            bright,
            greaterThan(4),
            reason: 'Empty modern ${underlay.name} painter at ${scale}px/mm',
          );
          final filename = '${underlay.name}${scale == 1 ? '-fit' : ''}.png';
          metadata.add({
            'underlay': underlay.name,
            'pixelsPerMm': scale,
            'file': filename,
            'sampledBrightPixels': bright,
            'width': width,
            'height': height,
          });
          if (save) {
            final bytes = await image.toByteData(
              format: ui.ImageByteFormat.png,
            );
            expect(bytes, isNotNull);
            final target = File('${output.path}/$filename');
            target.writeAsBytesSync(bytes!.buffer.asUint8List());
          }
          image.dispose();
        }
      }
      if (save) {
        final manifest = File('${output.path}/metadata.json');
        const encoder = JsonEncoder.withIndent('  ');
        manifest.writeAsStringSync(encoder.convert(metadata));
      }
    },
  );
}
