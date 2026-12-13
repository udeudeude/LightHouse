// Render the genuine modern Flutter BoardPainter into fixed, calibrated
// screenshots. Dilapidated browser captures use the exact same 414x896
// logical viewport, black backdrop, no pieces, and 2 / 1 pixels per mm.
// These are references, not reimplementations of underlay geometry.
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/domain/board_state.dart';
import 'package:lighthouse/domain/light_element.dart';
import 'package:lighthouse/domain/physical_point.dart';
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
        // The production painter keeps its implicit platform font. Register
        // SDK Roboto and inject it only in this reference render, because
        // FlutterTest's built-in default cannot be replaced by FontLoader.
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
        final loader = FontLoader('Roboto')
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
            referenceLabelFontFamily: save ? 'Roboto' : null,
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

  test('modern piece geometry and illumination reference scenes', () async {
    // The same serialized board is imported by each real browser below.
    // This covers illumination, physical geometry and visual overlap without
    // guessing either implementation's element-position conversions.
    LightElement piece(
      String id,
      PyramidSize size,
      PyramidPose pose,
      double x,
      double y, {
      IlluminationPattern illumination = IlluminationPattern.full,
      LightPieceKind kind = LightPieceKind.pyramid,
      WedgeFlatFace face = WedgeFlatFace.triangle,
      double heading = 0,
    }) => LightElement(
      id: id,
      size: size,
      pose: pose,
      position: PhysicalPoint(x, y),
      headingDegrees: heading,
      illumination: illumination,
      kind: kind,
      wedgeFlatFace: face,
    );

    final scenes = <(String, BoardState)>[
      (
        'upright-full-sizes',
        BoardState(
          elements: [
            piece('s', PyramidSize.small, PyramidPose.upright, 70, 224),
            piece('m', PyramidSize.medium, PyramidPose.upright, 103.5, 224),
            piece('l', PyramidSize.large, PyramidPose.upright, 137, 224),
          ],
        ),
      ),
      (
        'upright-wall-sizes',
        BoardState(
          elements: [
            piece(
              's',
              PyramidSize.small,
              PyramidPose.upright,
              70,
              224,
              illumination: IlluminationPattern.wall,
            ),
            piece(
              'm',
              PyramidSize.medium,
              PyramidPose.upright,
              103.5,
              224,
              illumination: IlluminationPattern.wall,
            ),
            piece(
              'l',
              PyramidSize.large,
              PyramidPose.upright,
              137,
              224,
              illumination: IlluminationPattern.wall,
            ),
          ],
        ),
      ),
      (
        'flat-triangles-rotated',
        BoardState(
          elements: [
            piece('s', PyramidSize.small, PyramidPose.flat, 70, 224),
            piece(
              'm',
              PyramidSize.medium,
              PyramidPose.flat,
              103.5,
              224,
              heading: 33,
            ),
            piece(
              'l',
              PyramidSize.large,
              PyramidPose.flat,
              137,
              224,
              heading: 90,
            ),
          ],
        ),
      ),
      (
        'wedge-faces-and-block',
        BoardState(
          elements: [
            piece(
              'w1',
              PyramidSize.small,
              PyramidPose.flat,
              70,
              224,
              kind: LightPieceKind.wedge,
            ),
            piece(
              'w2',
              PyramidSize.medium,
              PyramidPose.flat,
              103.5,
              224,
              kind: LightPieceKind.wedge,
              face: WedgeFlatFace.rectangle,
            ),
            piece(
              'b',
              PyramidSize.large,
              PyramidPose.flat,
              137,
              224,
              kind: LightPieceKind.block,
              heading: -28,
            ),
          ],
        ),
      ),
      (
        'overlapping-filled-and-hollow',
        BoardState(
          elements: [
            piece('under', PyramidSize.large, PyramidPose.upright, 103.5, 224),
            piece(
              'over',
              PyramidSize.medium,
              PyramidPose.upright,
              103.5,
              224,
              illumination: IlluminationPattern.wall,
            ),
          ],
        ),
      ),
      (
        'rotated-hollow-and-flat',
        BoardState(
          elements: [
            piece(
              'a',
              PyramidSize.large,
              PyramidPose.upright,
              88,
              224,
              illumination: IlluminationPattern.wall,
              heading: 27,
            ),
            piece(
              'b',
              PyramidSize.medium,
              PyramidPose.flat,
              119,
              224,
              heading: 64,
            ),
          ],
        ),
      ),
      (
        'grid-overlap',
        BoardState(
          underlay: BoardUnderlay.grid4x4,
          tableData: {'checkerUnderlays': true},
          elements: [
            piece('p', PyramidSize.large, PyramidPose.upright, 103.5, 224),
            piece(
              'q',
              PyramidSize.small,
              PyramidPose.flat,
              119,
              237,
              heading: 25,
            ),
          ],
        ),
      ),
      (
        'mixed-piece-cluster',
        BoardState(
          elements: [
            piece(
              'a',
              PyramidSize.large,
              PyramidPose.upright,
              97,
              218,
              illumination: IlluminationPattern.wall,
              heading: 8,
            ),
            piece('b', PyramidSize.small, PyramidPose.upright, 105, 224),
            piece(
              'c',
              PyramidSize.medium,
              PyramidPose.flat,
              115,
              230,
              heading: -42,
            ),
          ],
        ),
      ),
    ];
    final save = Platform.environment['RUN_MODERN_UNDERLAY_ATLAS'] == '1';
    final directory = Directory('modern-piece-atlas');
    if (save) directory.createSync(recursive: true);
    final manifest = <Map<String, Object>>[];
    const size = ui.Size(414, 896);
    for (final (name, board) in scenes) {
      final recorder = ui.PictureRecorder();
      BoardPainter(
        state: board,
        logicalPixelsPerMm: 2,
        geometry: PyramidGeometryProfile.prototype2025,
        checkerUnderlays: board.tableData['checkerUnderlays'] == true,
      ).paint(ui.Canvas(recorder), size);
      final image = await recorder.endRecording().toImage(414, 896);
      final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
      expect(bytes, isNotNull, reason: name);
      final file = 'piece-$name.png';
      manifest.add({'name': name, 'file': file, 'board': board.toJson()});
      if (save) {
        File('${directory.path}/$file')
            .writeAsBytesSync(bytes!.buffer.asUint8List());
      }
      image.dispose();
    }
    expect(manifest, hasLength(8));
    if (save) {
      final encoder = JsonEncoder.withIndent('  ');
      final file = File('${directory.path}/manifest.json');
      file.writeAsStringSync(encoder.convert(manifest));
    }
  });
}
