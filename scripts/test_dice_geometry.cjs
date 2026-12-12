// Geometry and semantics acceptance for the ES5 2D polyhedral Dice Bubble.
// Modern source: lib/ui/dice_bubble.dart (_tetrahedronMesh, _octahedronMesh,
// _d10Mesh, _icosahedronMesh, _buildDodecahedronMesh).
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync('dilapidated/dice-geometry.js','utf8');
new vm.Script(script);
assert.equal(/\b(?:let|const|class)\s+|=>|\?\.|\?\?/.test(script),false,
  'Older WebKit requires ES5 geometry syntax');
const scope={window:{},Math,isFinite};
vm.runInNewContext(script,scope);
const art=scope.window.DilapidatedDiceArt;
const shapes={d4:[4,4,3],d8:[6,8,3],d10:[12,10,4],
  dPercentile:[12,10,4],d12:[20,12,5],d20:[12,20,3]};
function fakeCanvas(){
  const marks={polygons:0,labels:[],fills:0,strokes:0};
  const ctx={
    beginPath(){},moveTo(){},lineTo(){},closePath(){},
    arc(){},clearRect(){},fill(){marks.fills++;},stroke(){marks.strokes++;},
    fillText(value,x,y){marks.labels.push({value,x,y});},
    measureText(value){return {width:String(value).length*8};}
  };
  return {canvas:{width:65,height:65,getContext(){return ctx;}},marks};
}
for(const [kind,details] of Object.entries(shapes)){
  assert.deepEqual(JSON.parse(JSON.stringify(art.describe(kind))),
    {vertices:details[0],faces:details[1],sides:details[2]},
    'Modern '+kind+' must retain its actual polyhedral topology');
  for(let face=0;face<details[1];face++){
    const x=fakeCanvas();
    assert.equal(art.paint(x.canvas,kind,face,0),true,kind+' '+face);
    assert.ok(x.marks.fills>=2,kind+' must paint 3D facets and the bubble');
    assert.ok(x.marks.strokes>=3,kind+' must paint facets and bubble rims');
    const expected=kind==='dPercentile'?String(face*10).padStart(2,'0'):
      kind==='d10'?String((face+1)%10):String(face+1);
    assert.ok(x.marks.labels.some(label=>label.value===expected),
      kind+' face '+face+' must show '+expected);
    assert.ok(x.marks.labels.every(label=>
      Number.isFinite(label.x)&&Number.isFinite(label.y)&&
      label.x>=0&&label.x<=65&&label.y>=0&&label.y<=65),
      kind+' must not paint labels outside the die viewport');
    if(face===0){
      const spin=fakeCanvas();
      assert.equal(art.paint(spin.canvas,kind,face,4),true,
        kind+' should paint a real in-flight orientation');
      assert.ok(spin.marks.fills>1);
    }
  }
}
// Modern rolls ease from the previous committed face toward the new face,
// rather than broadcasting eight unrelated random face values.
const inFlightStart=fakeCanvas();
const inFlightEnd=fakeCanvas();
assert.equal(art.paint(inFlightStart.canvas,'d20',19,0,0),true);
assert.equal(art.paint(inFlightEnd.canvas,'d20',19,8,0),true);
assert.ok(inFlightStart.marks.labels.some(mark=>mark.value==='1'),
  'The orientation at animation start must show the previous face');
assert.ok(inFlightEnd.marks.labels.some(mark=>mark.value==='20'),
  'The orientation at animation completion must show the committed face');
const inFlightMid=fakeCanvas();
assert.equal(art.paint(inFlightMid.canvas,'d20',19,4,0),true);
assert.ok(inFlightMid.marks.fills>1&&inFlightMid.marks.strokes>1,
  'Halfway through the cubic-eased spin the mesh must remain drawable');
assert.equal(art.describe('unknown'),null);
assert.equal(art.paint(fakeCanvas().canvas,'unknown',0),false);
assert.equal(art.paint(fakeCanvas().canvas,'d20',20),false);
assert.equal(art.paint(fakeCanvas().canvas,'d4',-1),false);
assert.equal(art.paint(fakeCanvas().canvas,'d12',NaN),false);
assert.equal(art.paint({getContext(){throw Error('unavailable');}},'d8',1),false,
  'A failed context must allow the plain-text fallback');
assert.equal(art.paint({getContext(){return null;}},'d8',1),false);
console.log('Polyhedral Dice Bubble Canvas topology, faces, spinning and fallback passed.');
