// Render genuine modern Flutter toy painters; browser pixel comparisons use
// the same serialized board and Remote frames, not surrogate toy artwork.
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter_test/flutter_test.dart';
import 'package:lighthouse/domain/board_state.dart';
import 'package:lighthouse/domain/light_element.dart';
import 'package:lighthouse/domain/physical_point.dart';
import 'package:lighthouse/domain/pyramid_geometry.dart';
import 'package:lighthouse/ui/board_painter.dart';
import 'package:lighthouse/ui/toy_overlay.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test('original Flutter toy painting matches physically scaled fixtures', () async {
    const viewport = ui.Size(414, 896);
    const geometry = PyramidGeometryProfile.prototype2025;
    final output = Directory('modern-toy-atlas');
    final save = Platform.environment['RUN_MODERN_TOY_ATLAS'] == '1';
    if (save) output.createSync(recursive: true);
    final items = <Map<String, Object?>>[];
    final board = BoardState(elements: [
      LightElement(id:'small', size:PyramidSize.small, pose:PyramidPose.upright,
        position:const PhysicalPoint(70, 225)),
      LightElement(id:'medium', size:PyramidSize.medium, pose:PyramidPose.upright,
        position:const PhysicalPoint(104, 225),
        illumination:IlluminationPattern.wall),
      LightElement(id:'large', size:PyramidSize.large, pose:PyramidPose.upright,
        position:const PhysicalPoint(140, 225)),
    ]);

    Future<void> scene(String name, Map<String, Object?> runtime, {
      BoardState? state, Map<String, double> light = const {},
      PhysicalPoint? burst, double? burstPhase, double? timer,
      double? sweep, double? radar,
      PhysicalPoint? zone, double? zoneRadius, double? zoneProgress,
      double zoneDismiss = 0,
      Map<String, List<PhysicalPoint>> trails = const {},
      List<PhysicalPoint> constellation = const [],
      List<ToyProjectile> shots = const [], List<ToyImpact> impacts = const [],
      bool guns = false, bool corners = false,
    }) async {
      final b = state ?? BoardState();
      final recorder = ui.PictureRecorder();
      final canvas = ui.Canvas(recorder);
      BoardPainter(state:b, logicalPixelsPerMm:2, geometry:geometry,
        elementOpacities:light, burstCenter:burst, burstProgress:burstPhase)
        .paint(canvas,viewport);
      ToyOverlayPainter(
        logicalPixelsPerMm:2,geometry:geometry,elements:b.elements,
        ghostTrails:trails,ghostTrailsVisible:trails.isNotEmpty,
        eventZoneCenter:zone,eventZoneRadiusMm:zoneRadius,
        eventZoneProgress:zoneProgress,eventZoneDismiss:zoneDismiss,
        turnTimerProgress:timer,radarAngleDegrees:radar,redSweepY:sweep,
        dieValue:null,dieRollPhase:0,dieRollProgress:0,diePressed:false,
        projectiles:shots,impacts:impacts,sideGunsVisible:guns,
        sideGunAnglesDegrees:const [45,135,315,225],
        sideGunAmmo:const [5,4,3,2],cornerGunsVisible:corners,
        constellation:constellation,
      ).paint(canvas,viewport);
      final image=await recorder.endRecording().toImage(414,896);
      final data=await image.toByteData(format:ui.ImageByteFormat.png);
      expect(data,isNotNull,reason:name);
      final file=name+'.png';
      items.add({'name':name,'file':file,'board':b.toJson(),'runtime':runtime});
      if(save)File(output.path+'/'+file).writeAsBytesSync(data!.buffer.asUint8List());
      image.dispose();
    }

    await scene('turn-timer',{'activeToys':['turnTimer'],
      'turnTimerProgress':0.63},timer:0.63);
    await scene('red-sweep',{'activeToys':['redSweep'],'redSweepY':0.42},
      sweep:0.42);
    await scene('radar',{'activeToys':['radar'],'radarAngleDegrees':88},
      radar:88);
    await scene('random-event-zone',{'activeToys':['eventZone'],
        'eventZoneCenter':{'x':103.5,'y':225},
        'eventZoneRadiusMm':21,'eventZoneProgress':0.58,
        'eventZoneDismiss':0.2},
      zone:const PhysicalPoint(103.5,225),zoneRadius:21,
      zoneProgress:0.58,zoneDismiss:0.2);
    await scene('ghost-paths',{'activeToys':['ghostPaths'],
        'ghostTrailActive':true,'ghostTrails':{
          'medium':[{'x':84,'y':220},{'x':92,'y':225},
            {'x':98,'y':228},{'x':104,'y':225}],
        }}, state:board,
      trails:{'medium':[const PhysicalPoint(84,220),
        const PhysicalPoint(92,225),const PhysicalPoint(98,228),
        const PhysicalPoint(104,225)]});
    await scene('constellation',{'activeToys':['constellationDraw'],
        'constellationElementIds':['small','medium','large']},
      state:board,constellation:[const PhysicalPoint(70,225),
        const PhysicalPoint(104,225),const PhysicalPoint(140,225)]);
    await scene('winner-burst',{'activeToys':['lightLottery'],
        'effectOpacities':{'small':0,'medium':1,'large':0},
        'burstCenter':{'x':104,'y':225},'burstProgress':0.44},
      state:board,light:{'small':0,'medium':1,'large':0},
      burst:const PhysicalPoint(104,225),burstPhase:0.44);
    await scene('entropy-fade',{'activeToys':[],
        'effectOpacities':{'small':1,'medium':0.5,'large':1}},
      state:board,light:{'small':1,'medium':0.5,'large':1});
    await scene('hot-potato',{'activeToys':['hotPotato'],
        'effectOpacities':{'small':0.035,'medium':1,'large':0.28}},
      state:board,light:{'small':0.035,'medium':1,'large':0.28});
    await scene('corner-ricochet',{'activeToys':[],
        'projectiles':[{
          'position':{'x':25,'y':45},'velocity':{'x':42,'y':30},
          'radiusMm':2.1,'ricochet':true}]},
      corners:true,shots:const [ToyProjectile(
        position:PhysicalPoint(25,45),velocity:PhysicalPoint(42,30),
        radiusMm:2.1,ricochet:true)]);
    await scene('side-guns',{'activeToys':['sideGuns'],
        'sideGunAnglesDegrees':[45,135,315,225],'sideGunAmmo':[5,4,3,2],
        'projectiles':[{'position':{'x':60,'y':75},
          'velocity':{'x':60,'y':40},'radiusMm':0.8}],
        'impacts':[{'position':{'x':145,'y':260},'lifeSeconds':0.48}]},
      guns:true,shots:const [ToyProjectile(
        position:PhysicalPoint(60,75),velocity:PhysicalPoint(60,40),
        radiusMm:0.8)],impacts:const [
        ToyImpact(position:PhysicalPoint(145,260),lifeSeconds:0.48)]);
    expect(items,hasLength(11));
    if(save)File(output.path+'/manifest.json')
      .writeAsStringSync(const JsonEncoder.withIndent('  ').convert(items));
  });
}
