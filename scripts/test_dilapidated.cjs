// Smoke and data-integrity tests for the standalone, ES5-compatible
// Dilapidated Lighthouse board. Runs without Flutter or a real browser.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('dilapidated/board.html', 'utf8');
const match = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match, 'Playable board must contain a script');
const script = match[1];
new vm.Script(script, {filename:'dilapidated/board.html'});
const languageModule=fs.readFileSync('dilapidated/language-ui.js','utf8');
assert.ok(html.includes('src="language-ui.js"'),
  'Historical board must load the translation navigation script');
new vm.Script(languageModule,{filename:'dilapidated/language-ui.js'});
assert.equal(/\b(?:let|const|class)\s+|=>/.test(languageModule),false,
  'Historical language picker must not use modern JavaScript syntax');
for(const locale of ['en','es','ja','de','fr','nl','pt','zh','it','tok'])
  assert.ok(languageModule.includes('"'+locale+'":'),
    'Modern Lighthouse language is absent from historical menu: '+locale);

assert.equal(/\b(?:let|const|class)\s+|=>/.test(script), false,
  'Old Safari build should not acquire newer JavaScript syntax');
const ui = Object.create(null);
const events = Object.create(null);
const saved = Object.create(null);
const prompts = [];
const copies = [];
let fakeNow = Date.now();
const toyIntervals = new Map();
const toyIntervalDelays = new Map();
let toyIntervalId = 0;
class FakeDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fakeNow])); }
  static now() { return fakeNow; }
}
function advanceToys(milliseconds) {
  fakeNow += milliseconds;
  for(const callback of [...toyIntervals.values()]) callback();
}

const drawing = {strokes:0, lines:0, circles:0, curves:0, labels:0, roundedTips:0, transforms:0, dimmedFills:0, lightAlphas:[],bounceRects:[],chaseMarks:[],ghostStrokes:0,ghostFirstPoints:[],ricochetDraws:0,cornerGunCenters:[]};
const alphaStack=[];
const canvasContext = {
  globalAlpha:1,
  fillRect(x,y,w,h){if(this.fillStyle==='white')drawing.lightAlphas.push(this.globalAlpha);if(this.globalAlpha<.1)drawing.dimmedFills++;if(this._clipped)drawing.bounceRects.push({x,y,w,h});}, strokeRect(){drawing.strokes++;}, beginPath(){}, 
  moveTo(x,y){drawing.lines++;this._firstPoint=[x,y];}, lineTo(){drawing.lines++;},
  closePath(){}, fill(){if(this.fillStyle==='rgba(255,255,255,.72)')drawing.ricochetDraws++;if(this.fillStyle==='white')drawing.lightAlphas.push(this.globalAlpha);if(this.globalAlpha<.1)drawing.dimmedFills++;}, stroke(){if(this.strokeStyle==='white')drawing.chaseMarks.push({point:this._firstPoint.slice(),alpha:this.globalAlpha,width:this.lineWidth});if(this.strokeStyle==='rgba(255,255,255,.26)'){drawing.ghostStrokes++;drawing.ghostFirstPoints.push(this._firstPoint.slice());}},clip(){this._clipped=true;},
  save(){alphaStack.push([this.globalAlpha,!!this._clipped]);}, restore(){const state=alphaStack.pop();this.globalAlpha=state[0];this._clipped=state[1];},
  translate(){drawing.transforms++;}, rotate(){},
  arc(x,y,r){drawing.circles++;if(this.fillStyle==='rgba(255,255,255,.22)'&&r===3.2)drawing.cornerGunCenters.push([x,y]);}, clearRect(){},
  bezierCurveTo(){drawing.curves++;}, quadraticCurveTo(){drawing.roundedTips++;}, fillText(){drawing.labels++;}
};
const canvas = {
  width:0, height:0,
  getContext(){return canvasContext;},
  addEventListener(name, callback){events[name] = callback;}
};
const document = {
  hidden:false,
  addEventListener(name, callback){events['document:'+name]=callback;},
  body: {appendChild(){},removeChild(){}},
  createElement(){return {style:{},click(){}};},
  getElementById(id) {
    if(id==='c') return canvas;
    if(id==='needleDialCanvas') {
      if(!ui[id])ui[id]={style:{},getContext(){return canvasContext;},
        setAttribute(name,value){this[name]=value;},focus(){this.focused=true;},
        getBoundingClientRect(){return {left:0,top:0,width:280,height:200};}};
      return ui[id];
    }
    if(!ui[id]) {
      assert.ok(html.includes('id="'+id+'"'), 'Missing control '+id);
      ui[id]={style:id==='reference'?{display:'none'}:{},value:'',innerHTML:'',onclick:null,onchange:null,
        setAttribute(name,value){this[name]=String(value);},
        getBoundingClientRect(){
          return {left:id==='gun1'||id==='gun3'?canvas.width-132:0,
            top:id==='gun2'||id==='gun3'?canvas.height-132:0};
        }};
    }
    return ui[id];
  }
};
const window = {
  innerWidth:320,innerHeight:480,
  addEventListener(name,fn){events['window:'+name]=fn;}
};
const pendingFileReads = [];
class FakeFileReader {
  readAsText(file) {
    if(file.defer){pendingFileReads.push({reader:this,file});return;}
    if(file.fail){this.onerror();return;}
    this.result=file.contents;
    this.onload();
  }
}
const context = {
  window, document, Date:FakeDate, FileReader:FakeFileReader,
  setInterval(callback,delay) { const id=++toyIntervalId;toyIntervals.set(id,callback);toyIntervalDelays.set(id,delay);return id; },
  clearInterval(id) { toyIntervals.delete(id);toyIntervalDelays.delete(id); },
  navigator:{userAgent:'Mozilla/5.0 (iPad; CPU OS 9_3_5 like Mac OS X)'},
  localStorage:{
    setItem(key,value){saved[key]=String(value);},
    getItem(key){return Object.prototype.hasOwnProperty.call(saved,key)?saved[key]:null;}
  },
  prompt(message, value) {
    if(message.indexOf('Copy JSON:')===0) {copies.push(value);return value;}
    return prompts.length?prompts.shift():null;
  },
  confirm(){return true;},
  alert(message){throw Error('Unexpected alert: '+message);}
};
vm.runInNewContext(script,context,{filename:'dilapidated/board.html'});
function clickOneFingerMove(){
  assert.equal(typeof ui.gestureMode.onclick,'function');
  ui.gestureMode.onclick();
}
assert.equal(canvas.width,320);
assert.equal(canvas.height,480);
// Modern Lighthouse reserves one-finger cross-edge gestures for tipping and
// standing. The historical one-finger move remains an explicit device-local
// convenience, not the default or a portable board option.
assert.equal(ui.gestureMode.innerHTML,'One-finger: tip / stand');
assert.equal(saved['dilapidated-onefinger-mode-v1'],undefined);
clickOneFingerMove();
assert.equal(ui.gestureMode.innerHTML,'One-finger: move');
assert.equal(saved['dilapidated-onefinger-mode-v1'],'move');
function click(id){assert.equal(typeof ui[id].onclick,'function',id+' click');ui[id].onclick();}
function exported(){click('export');return JSON.parse(copies.pop());}
function board(){return JSON.parse(saved['dilapidated-lighthouse-v1']);}
const original=exported();
assert.equal(original.version,4);
assert.deepEqual(Array.from(original.elements),[]);
click('add');
click('kind'); // pyramid -> wedge
click('flat');
assert.ok(drawing.roundedTips>0, 'flat triangles need the rounded apex used by modern Lighthouse');
 
// Modern BoardPainter outlines selected flat triangles along their actual
// triangular perimeter, selected flat rectangular faces with an inflated
// rectangle, and upright pieces with a thinner inflated rectangle. The
// historical renderer previously added a misleading bounding rectangle to
// triangles and stroked both inner and outer edges of rectangular pieces.
// Record Canvas commands, not just a CSS/menu state.
function selectedOutlineSnapshot() {
  const records=[];
  const originalRect=canvasContext.strokeRect;
  const originalPath=canvasContext.stroke;
  canvasContext.strokeRect=function(x,y,w,h) {
    records.push({kind:'rectangle',x,y,w,h,width:this.lineWidth,
      alpha:this.globalAlpha,style:this.strokeStyle});
    return originalRect.apply(this,arguments);
  };
  canvasContext.stroke=function() {
    records.push({kind:'path',width:this.lineWidth,
      alpha:this.globalAlpha,style:this.strokeStyle});
    return originalPath.apply(this,arguments);
  };
  try { events['window:resize'](); } finally {
    canvasContext.strokeRect=originalRect;
    canvasContext.stroke=originalPath;
  }
  return records.filter(x=>x.style==='rgba(255,255,255,.34)');
}
let selectedOutline=selectedOutlineSnapshot();
assert.deepEqual(selectedOutline.map(x=>x.kind),['path'],
  'selected flat triangular piece must have one perimeter highlight, no bounding box');
assert.equal(selectedOutline[0].width,2,
  'selected flat triangle needs the modern two-pixel path stroke');
click('face');
selectedOutline=selectedOutlineSnapshot();
assert.deepEqual(selectedOutline.map(x=>x.kind),['rectangle'],
  'selected rectangular wedge face needs one outer highlight, no inner border');
assert.equal(selectedOutline[0].width,2);
assert.ok(selectedOutline[0].w>14.2875*(132/25.4),
  'flat rectangular face highlight must surround, not cross, the lit footprint');
click('face');
click('flat');
click('light');
selectedOutline=selectedOutlineSnapshot();
assert.deepEqual(selectedOutline.map(x=>x.kind),['rectangle'],
  'selected upright wall ring needs one external highlight');
assert.equal(selectedOutline[0].width,1,
  'upright selection outline must use the modern one-pixel stroke');
click('light');
click('flat');

// The triangular footprint must not be selectable in empty corners of
// its axis-aligned bounding rectangle. Hit testing uses screen-pixel
// tolerance, not the old six-millimeter-wide selection halo.
const originalSize=exported().elements[0].size;
const farCorner={clientX:160+6.4*(132/25.4),clientY:240-11.2*(132/25.4)};
canvas.onmousedown(farCorner);window.onmouseup(farCorner);
click('size');
assert.equal(exported().elements[0].size,originalSize,
  'tapping outside an actual flat triangle must not select it');
const center={clientX:160,clientY:240};
canvas.onmousedown(center);window.onmouseup(center);
click('size');
assert.equal(exported().elements[0].size,'medium',
  'tapping the real footprint should select it');
click('size');click('size'); // restore small for remaining compatibility checks
advanceToys(500); // end the double-tap window before later independent taps

click('face'); // triangular -> rectangular face
let out=exported();
assert.equal(out.elements[0].kind,'wedge');
assert.equal(out.elements[0].wedgeFlatFace,'rectangle');
assert.equal(out.elements[0].pose,'flat');
assert.equal(out.elements[0].size,'small');
assert.equal(board().shapes[0].kind,'wedge');
// Direct mouse rotation is undoable, including when piece was not selected.
click('kind'); // wedge -> block
click('kind'); // block -> pyramid
click('flat'); // upright
canvas.onmousedown({clientX:165,clientY:240,shiftKey:true});
window.onmousemove({clientX:160,clientY:260});
window.onmouseup({clientX:160,clientY:260});
assert.ok(exported().elements[0].headingDegrees>80);
click('undo');
assert.ok(Math.abs(exported().elements[0].headingDegrees)<1);
// Directional swipes tip around the base hinge without becoming drags.
// The explicit gesture mode keeps ordinary one-finger piece movement intact.
click('gestureMode');
assert.equal(ui.gestureMode.innerHTML,'One-finger: tip / stand');
const hinge=(14.2875+25.4)/2;
const pixelScale=132/25.4;
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:240,clientY:240});
window.onmouseup({clientX:240,clientY:240});
let tipped=exported();
assert.equal(tipped.elements[0].pose,'flat');
assert.ok(Math.abs(board().shapes[0].x-hinge)<.001,'tip must shift along drag direction by hinge travel');
assert.equal(tipped.elements[0].headingDegrees,90);
click('undo');
assert.equal(exported().elements[0].pose,'upright');
assert.ok(Math.abs(board().shapes[0].x)<.001);
click('redo');
assert.equal(exported().elements[0].pose,'flat');
// A swipe out through the tip cannot stand the piece.
let flatAt=160+hinge*pixelScale,previous=JSON.stringify(board());
canvas.onmousedown({clientX:flatAt,clientY:240});
window.onmousemove({clientX:flatAt+170,clientY:240});
window.onmouseup({clientX:flatAt+170,clientY:240});
assert.equal(JSON.stringify(board()),previous,'standing needs the actual flat base edge');
// Crossing the short base edge reverses the hinge translation.
canvas.onmousedown({clientX:flatAt,clientY:240});
window.onmousemove({clientX:flatAt-170,clientY:240});
window.onmouseup({clientX:flatAt-170,clientY:240});
assert.equal(exported().elements[0].pose,'upright');
assert.ok(Math.abs(board().shapes[0].x)<.001,'standing restores original hinge position');
click('undo');
assert.equal(exported().elements[0].pose,'flat');
click('redo');
assert.equal(exported().elements[0].pose,'upright');
// Wedge tipping selects its resting face from the quarter-turn direction.
advanceToys(500);
canvas.onmousedown({clientX:160,clientY:240});
window.onmouseup({clientX:160,clientY:240}); // Undo/Redo resets the selection.
click('kind'); // pyramid -> wedge
assert.equal(exported().elements[0].kind,'wedge');
if(exported().elements[0].wedgeFlatFace==='rectangle')click('face');
assert.equal(exported().elements[0].wedgeFlatFace,'triangle');
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:245,clientY:240});
window.onmouseup({clientX:245,clientY:240});
assert.equal(exported().elements[0].pose,'flat');
assert.equal(exported().elements[0].wedgeFlatFace,'rectangle');
assert.ok(board().shapes[0].x>(14.2875+25.4)/2);
click('undo');
assert.equal(exported().elements[0].wedgeFlatFace,'triangle');
advanceToys(500);
canvas.onmousedown({clientX:160,clientY:240});
window.onmouseup({clientX:160,clientY:240});
click('kind'); // wedge -> block
click('kind'); // block -> pyramid
// The same directional gesture works through the older Safari touch-event path.
const single=(x,y)=>({preventDefault(){},touches:[{clientX:x,clientY:y}],
  changedTouches:[{clientX:x,clientY:y}]});
events.touchstart(single(160,240));
events.touchmove(single(245,240));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:245,clientY:240}]});
assert.equal(exported().elements[0].pose,'flat','single-finger touch tip must work');
click('undo');
assert.equal(exported().elements[0].pose,'upright');
click('gestureMode');
// Plain dragging must still move the piece, not tip it.
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:165,clientY:250});
window.onmouseup({clientX:165,clientY:250});
assert.equal(exported().elements[0].pose,'upright');
click('undo');
// Touch cancellation must undo an interrupted pan.
const gesture = (x,y) => ({preventDefault(){},touches:[{clientX:x,clientY:y},{clientX:x+30,clientY:y}],
  changedTouches:[{clientX:x,clientY:y}]});
const before=JSON.stringify(board());
events.touchstart(gesture(100,120));
events.touchmove(gesture(150,160));
events.touchcancel();
assert.equal(JSON.stringify(board()),before);
// A complete pan must have its own undo entry.
events.touchstart(gesture(100,120));
events.touchmove(gesture(150,160));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:150,clientY:160}]});
assert.notEqual(JSON.stringify(board()),before);
click('undo');
assert.equal(JSON.stringify(board()),before);
// Two fingers on a pyramid directly rotate AND translate it in default Move
// mode. Blank-space two-finger gestures continue to pan the board.
const finger=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
const touchEvent=(touches,changedTouches=touches)=>({preventDefault(){},touches,changedTouches});
const beforeDirect=exported().elements[0];
events.touchstart(touchEvent([finger(41,160,240)]));
events.touchstart(touchEvent([finger(41,160,240),finger(42,190,240)]));
events.touchmove(touchEvent([finger(42,180,290),finger(41,180,260)]));
events.touchend(touchEvent([], [finger(41,180,260),finger(42,180,290)]));
const afterDirect=exported().elements[0];
assert.ok(Math.abs(afterDirect.headingDegrees-beforeDirect.headingDegrees)>30,
  'default two-finger manipulation rotates the touched pyramid');
assert.ok(Math.abs(afterDirect.position.xMm-beforeDirect.position.xMm)>1||
  Math.abs(afterDirect.position.yMm-beforeDirect.position.yMm)>1,
  'default two-finger manipulation translates the touched pyramid');
click('undo');
assert.equal(JSON.stringify(exported().elements[0]),JSON.stringify(beforeDirect),
  'combined move and rotate undo together');
// A first touch on empty space must not freeze a blank target when a second
// touch establishes a focal midpoint directly over the pyramid.
const sequentialBefore=exported().elements[0];
const focalX=sequentialBefore.position.xMm*pixelScale;
const focalY=sequentialBefore.position.yMm*pixelScale;
events.touchstart(touchEvent([finger(61,focalX-90,focalY)]));
events.touchstart(touchEvent([finger(61,focalX-90,focalY),
  finger(62,focalX+90,focalY)]));
events.touchmove(touchEvent([finger(62,focalX+105,focalY+18),
  finger(61,focalX-75,focalY+18)]));
events.touchend(touchEvent([], [finger(61,focalX-75,focalY+18),
  finger(62,focalX+105,focalY+18)]));
const sequentialAfter=exported().elements[0];
assert.ok(sequentialAfter.position.yMm>sequentialBefore.position.yMm+1,
  'second finger must acquire the pyramid through the focal midpoint');
click('undo');
assert.equal(JSON.stringify(exported().elements[0]),JSON.stringify(sequentialBefore),
  'sequential two-finger focal movement must have an atomic Undo');

// Named boards are independent, and restored pieces retain kind and shape.
advanceToys(500); // Separate this selection from the previous tap for double-tap timing.
canvas.onmousedown({clientX:160,clientY:240,shiftKey:false});
window.onmouseup({clientX:160,clientY:240});
click('kind'); // pyramid -> wedge
click('flat');
prompts.push('Snapshot A');
click('saveNamed');
assert.ok(saved['dilapidated-named-boards-v1'].includes('Snapshot A'));
click('size');
prompts.push('Snapshot A');
ui.namedPicker.value=''; // Exercise the legacy prompt fallback deliberately.
click('loadNamed');
assert.equal(exported().elements[0].kind,'wedge');
assert.equal(exported().elements[0].size,'small');
// A malformed named-board index must never be silently converted to an
// empty directory by Save, Open, or Delete. Copying must expose the raw bytes.
const namedKey='dilapidated-named-boards-v1';
const damagedNamedKey='dilapidated-named-boards-damaged-v1';
const validNamedDirectory=saved[namedKey];
// A modal confirmation can outlive another tab's named-board change.
// Neither replacing an existing board nor deleting it may discard a peer's
// new entries or resurrect old entries from the stale directory.
const peerNamedDirectory=JSON.stringify({
  ...JSON.parse(validNamedDirectory),
  'Created in another tab':JSON.parse(validNamedDirectory)['Snapshot A']
});
const originalNamedConfirm=context.confirm;
context.confirm=()=>{saved[namedKey]=peerNamedDirectory;return true;};
prompts.push('Snapshot A');
click('saveNamed');
assert.equal(saved[namedKey],peerNamedDirectory,
  'a replacement confirmation must not erase another tab\'s named boards');
assert.match(ui.namedStatus.textContent,/Another tab changed/);
saved[namedKey]=validNamedDirectory;
prompts.push('Snapshot A');
ui.namedPicker.value='';
click('deleteNamed');
assert.equal(saved[namedKey],peerNamedDirectory,
  'a deletion confirmation must not erase another tab\'s named boards');
assert.match(ui.namedStatus.textContent,/Another tab changed/);
context.confirm=originalNamedConfirm;
saved[namedKey]=validNamedDirectory;
const namedBaseline=JSON.stringify(board());
saved[namedKey]='{"truncated":';
// Archiving stale corruption cannot reset a directory that another tab has
// repaired during the confirmation, nor overwrite a new recovery archive.
context.confirm=()=>{saved[namedKey]=validNamedDirectory;return true;};
click('archiveDamagedNamed');
assert.equal(saved[namedKey],validNamedDirectory,
  'an archive confirmation must not reset a peer-repaired directory');
assert.equal(saved[damagedNamedKey],undefined);
assert.match(ui.namedStatus.textContent,/Another tab changed/);
// A different Safari tab may also install a new damaged-data archive while
// the confirmation is pending. Preserve the newer archive without resetting.
saved[namedKey]='{"truncated":';
context.confirm=()=>{saved[damagedNamedKey]='newer archive from peer';return true;};
click('archiveDamagedNamed');
assert.equal(saved[namedKey],'{"truncated":');
assert.equal(saved[damagedNamedKey],'newer archive from peer');
assert.match(ui.namedStatus.textContent,/Another tab changed/);
delete saved[damagedNamedKey];
// Even after writing the damaged archive, a peer may repair the directory
// before reset. Do not destroy the repair.
context.confirm=originalNamedConfirm;
const setWithPeerRepair=context.localStorage.setItem;
context.localStorage.setItem=(key,value)=>{
  setWithPeerRepair.call(context.localStorage,key,value);
  if(key===damagedNamedKey)saved[namedKey]=validNamedDirectory;
};
click('archiveDamagedNamed');
assert.equal(saved[namedKey],validNamedDirectory);
assert.equal(saved[damagedNamedKey],'{"truncated":');
assert.match(ui.namedStatus.textContent,/newer directory was preserved/);
context.localStorage.setItem=setWithPeerRepair;
delete saved[damagedNamedKey];
saved[namedKey]='{"truncated":';
prompts.push('New board after corruption');
click('saveNamed');
assert.equal(saved[namedKey],'{"truncated":','saving must not overwrite corrupt named-board data');
assert.match(ui.namedStatus.textContent,/damaged/);
click('loadNamed');
assert.equal(JSON.stringify(board()),namedBaseline,'failed named-board read must not change board');
click('deleteNamed');
assert.equal(saved[namedKey],'{"truncated":','delete must not erase damaged index');
click('copyNamedData');
assert.equal(saved[namedKey],'{"truncated":','raw copy must be read-only');
// Archival must succeed before the original damaged directory is reset.
// If storage is full, leave the original bytes untouched.
const normalSet=context.localStorage.setItem;
context.localStorage.setItem=(key,value)=>{
  if(key===damagedNamedKey) throw Error('simulated storage quota');
  normalSet.call(context.localStorage,key,value);
};
click('archiveDamagedNamed');
assert.equal(saved[namedKey],'{"truncated":','archive write failure preserves original');
assert.equal(saved[damagedNamedKey],undefined);
context.localStorage.setItem=(key,value)=>{
  if(key===namedKey&&value==='{}') throw Error('simulated reset quota');
  normalSet.call(context.localStorage,key,value);
};
click('archiveDamagedNamed');
assert.equal(saved[damagedNamedKey],'{"truncated":','archive succeeds despite reset failure');
assert.equal(saved[namedKey],'{"truncated":','failed reset cannot lose current catalogue');
context.localStorage.setItem=normalSet;
click('archiveDamagedNamed'); // Retry with the same archive bytes is safe.
assert.equal(saved[damagedNamedKey],'{"truncated":','raw corrupt index must be archived');
assert.equal(saved[namedKey],'{}','only after archival can a fresh list be started');
assert.match(ui.namedStatus.textContent,/archived/);
// Do not overwrite a prior damaged archive if another failure occurs.
saved[namedKey]='not json either';
click('archiveDamagedNamed');
assert.equal(saved[namedKey],'not json either');
assert.equal(saved[damagedNamedKey],'{"truncated":','prior archived damage must survive');
assert.match(ui.namedStatus.textContent,/already archived/);
// A structurally invalid index is unsafe to edit even when JSON parses.
saved[namedKey]='{"bad board":4}';
prompts.push('Cannot save over invalid entry');
click('saveNamed');
assert.equal(saved[namedKey],'{"bad board":4}');
assert.match(ui.namedStatus.textContent,/invalid entries/);
// A corrupt individual board must not damage the current one or the index.
saved[namedKey]=JSON.stringify({'Damaged snapshot':'{"shapes":['});
prompts.push('Damaged snapshot');
ui.namedPicker.value='';
click('loadNamed');
assert.equal(JSON.stringify(board()),namedBaseline);
assert.match(ui.namedStatus.textContent,/Could not open/);
saved[namedKey]=validNamedDirectory;
// A modern Lighthouse document must preserve the wedge, face and underlay.
const source=exported();
source.underlay='martianChessHalf';
source.tableData={checkerUnderlays:true,favoriteElementId:'keep-this-id',sessionNotes:'Retain modern metadata'};
source.title='Imported full Lighthouse board';
source.elements[0].id='keep-this-id';
source.elements[0].wedgeFlatFace='rectangle';
prompts.push(JSON.stringify(source));
click('import');
out=exported();
assert.equal(out.underlay,'martianChessHalf');
assert.equal(out.elements[0].kind,'wedge');
assert.equal(out.elements[0].wedgeFlatFace,'rectangle');
assert.equal(out.tableData.checkerUnderlays,true);
assert.equal(out.title,'Imported full Lighthouse board');
assert.equal(out.elements[0].id,'keep-this-id');
assert.equal(out.tableData.favoriteElementId,'keep-this-id');
assert.equal(out.tableData.sessionNotes,'Retain modern metadata');
// Do not silently discard a future underlay we cannot draw yet.
const unknown=JSON.parse(JSON.stringify(out));
unknown.underlay='futureBoardDesign';
prompts.push(JSON.stringify(unknown));
click('import');
assert.equal(exported().underlay,'futureBoardDesign');
assert.equal(ui.unrendered.style.display,'block');
// A rejected oversized import must leave the current board intact.
const beforeInvalid=JSON.stringify(board());
const oversized=JSON.parse(JSON.stringify(unknown));
oversized.elements=Array(301).fill(unknown.elements[0]);
prompts.push(JSON.stringify(oversized));
assert.throws(()=>click('import'),/Too many elements/);
assert.equal(JSON.stringify(board()),beforeInvalid);
// Reject files that this older renderer cannot represent faithfully, and
// reject geometry that would overflow an old WebKit Canvas transform.
for(const [label,mutate] of [
  ['future schema',d=>{d.version=999;}],
  ['extreme coordinate',d=>{d.elements[0].position.xMm=1e12;}],
  ['invalid heading',d=>{d.elements[0].headingDegrees='not-a-number';}],
  ['null physical coordinate',d=>{d.elements[0].position.xMm=null;}],
  ['blank physical coordinate',d=>{d.elements[0].position.yMm='  ';}],
  ['boolean physical coordinate',d=>{d.elements[0].position.xMm=false;}],
  ['null heading',d=>{d.elements[0].headingDegrees=null;}],
  ['unknown illumination',d=>{d.elements[0].illumination='future-glow';}]
]){
  const bad=JSON.parse(JSON.stringify(unknown));
  mutate(bad);
  prompts.push(JSON.stringify(bad));
  assert.throws(()=>click('import'),/original board unchanged|Unsupported element/,
    label+' must be rejected');
  assert.equal(JSON.stringify(board()),beforeInvalid,label+' must not mutate board');
}
const badLegacy=JSON.parse(JSON.stringify(board()));
badLegacy.shapes[0].angle='bad-angle';
prompts.push(JSON.stringify(badLegacy));
assert.throws(()=>click('import'),/Invalid saved piece/);
assert.equal(JSON.stringify(board()),beforeInvalid);
// A malformed legacy/local board must not silently clamp pyramid sizes,
// replace invalid group metadata, or produce duplicate export identifiers.
for(const [label,mutate] of [
 ['oversized piece',d=>{d.shapes[0].size=3;}],
 ['negative piece size',d=>{d.shapes[0].size=-1;}],
 ['fractional piece size',d=>{d.shapes[0].size=1.5;}],
 ['null x coordinate',d=>{d.shapes[0].x=null;}],
 ['blank y coordinate',d=>{d.shapes[0].y='  ';}],
 ['boolean x coordinate',d=>{d.shapes[0].x=false;}],
 ['null pyramid size',d=>{d.shapes[0].size=null;}],
 ['boolean pyramid size',d=>{d.shapes[0].size=true;}],
 ['null piece heading',d=>{d.shapes[0].angle=null;}],
 ['empty piece id',d=>{d.shapes[0].id='';}],
 ['invalid group id',d=>{d.shapes[0].group=72;}],
 ['invalid group kind',d=>{d.shapes[0].groupKind='invalid';}],
 ['duplicate piece ids',d=>{
   const duplicate={...d.shapes[0],x:d.shapes[0].x+40};
   d.shapes.push(duplicate);
 }]
]){
 const bad=JSON.parse(JSON.stringify(board()));
 mutate(bad);
 prompts.push(JSON.stringify(bad));
 assert.throws(()=>click('import'),/Invalid saved piece|Duplicate saved piece id/,
   label+' must fail before changing the working board');
 assert.equal(JSON.stringify(board()),beforeInvalid,
   label+' must preserve original piece data and Undo history');
}
// Reject legacy origin and calibration metadata that would relocate every piece.
for(const [label,mutate] of [
 ['null calibration',d=>{d.ppm=null;}],
 ['blank calibration',d=>{d.ppm='  ';}],
 ['zero calibration',d=>{d.ppm=0;}],
 ['invalid horizontal pan',d=>{d.ox='not-a-number';}],
 ['blank vertical pan',d=>{d.oy=' ';}],
 ['boolean vertical pan',d=>{d.oy=false;}]
]){
 const bad=JSON.parse(JSON.stringify(board()));
 mutate(bad);prompts.push(JSON.stringify(bad));
 assert.throws(()=>click('import'),/Invalid saved board calibration or pan/,
   label+' must reject invalid physical-origin metadata');
 assert.equal(JSON.stringify(board()),beforeInvalid,
   label+' must preserve all coordinates and Undo history');
}
// Numeric strings from older third-party exporters remain importable,
// but blank, boolean and null fields above must never become numeric zero.
const numericText=JSON.parse(JSON.stringify(board()));
numericText.shapes[0].x=String(numericText.shapes[0].x);
numericText.shapes[0].y=String(numericText.shapes[0].y);
numericText.shapes[0].size=String(numericText.shapes[0].size);
numericText.shapes[0].angle=String(numericText.shapes[0].angle);
numericText.ppm=String(numericText.ppm);
numericText.ox=String(numericText.ox);
numericText.oy=String(numericText.oy);
prompts.push(JSON.stringify(numericText));click('import');
assert.equal(JSON.stringify(board()),beforeInvalid,
  'losslessly numeric legacy strings must normalize to identical board data');
// Mixed-age backups can contain an explicit ID that equals the default
// fallback for a different, ID-less element. Never collapse their identities.
const recoveredMixed=JSON.parse(JSON.stringify(board()));
recoveredMixed.shapes=[
  {...recoveredMixed.shapes[0],id:'dilapidated-recovered-1'},
  {...recoveredMixed.shapes[0],x:recoveredMixed.shapes[0].x+48}
];
delete recoveredMixed.shapes[1].id;
prompts.push(JSON.stringify(recoveredMixed));click('import');
assert.deepEqual(Array.from(exported().elements,x=>x.id),
 ['dilapidated-recovered-1','dilapidated-recovered-1-1'],
 'missing local IDs must not overwrite explicitly assigned historical IDs');
click('undo');
assert.equal(JSON.stringify(board()),beforeInvalid,
 'undo must restore the original board after mixed-ID import');
// Appearance metadata must not quietly change a restored physical piece.
for(const [label,mutate] of [
 ['unsupported piece kind',d=>{d.shapes[0].kind='unknown-shape';}],
 ['unsupported wedge face',d=>{d.shapes[0].face='hexagon';}],
 ['nonboolean flat pose',d=>{d.shapes[0].flat='false';}],
 ['nonboolean outline illumination',d=>{d.shapes[0].outline='false';}]
]){
 const bad=JSON.parse(JSON.stringify(board()));mutate(bad);
 prompts.push(JSON.stringify(bad));
 assert.throws(()=>click('import'),/Invalid saved piece/,
  label+' must be rejected without silent conversion');
 assert.equal(JSON.stringify(board()),beforeInvalid,label+' must preserve the board');
}
const mixedModern=JSON.parse(JSON.stringify(unknown));
mixedModern.elements=[
 {...mixedModern.elements[0],id:'import-1'},
 {...mixedModern.elements[0],position:{xMm:190,yMm:200}}
];
delete mixedModern.elements[1].id;
prompts.push(JSON.stringify(mixedModern));click('import');
assert.deepEqual(Array.from(exported().elements,x=>x.id),['import-1','import-1-1'],
 'modern mixed-ID imports must reserve supplied IDs before generating missing ones');
click('undo');
assert.equal(JSON.stringify(board()),beforeInvalid);
const mixedStructureIds=JSON.parse(JSON.stringify(unknown));
mixedStructureIds.elements=['a','b','c','d'].map((id,i)=>({
 ...mixedStructureIds.elements[0],id,position:{xMm:200+40*i,yMm:200}
}));
mixedStructureIds.structures=[
 {id:'import-1',kind:'stack',memberIds:['a','b']},
 {kind:'stack',memberIds:['c','d']}
];
prompts.push(JSON.stringify(mixedStructureIds));click('import');
const structureIds=Array.from(exported().structures,x=>x.id).sort();
assert.deepEqual(structureIds,['import-1','import-1-1'],
 'missing structure IDs must not collide with explicit structure IDs');
click('undo');
assert.equal(JSON.stringify(board()),beforeInvalid);
// Ambiguous structure identifiers must not silently change a modern board.
// A valid pair of uniquely identified members must still round-trip and Undo.
const structured=JSON.parse(JSON.stringify(unknown));
structured.elements=[
  {...structured.elements[0],id:'element-one',size:'small',kind:'pyramid',
    pose:'upright',illumination:'wall'},
  {...structured.elements[0],id:'element-two',size:'large',kind:'pyramid',
    pose:'upright',illumination:'wall'}
];
structured.structures=[{id:'nest-one',kind:'nest',memberIds:['element-one','element-two']}];
prompts.push(JSON.stringify(structured));click('import');
const structuredOut=exported();
assert.equal(structuredOut.structures.length,1);
assert.equal(structuredOut.structures[0].kind,'nest');
assert.deepEqual(Array.from(structuredOut.structures[0].memberIds),
  ['element-one','element-two'],'valid memberships should not be dropped');
click('undo');
assert.equal(JSON.stringify(board()),beforeInvalid,
  'valid structure import must undo atomically');
for(const [label,mutate] of [
  ['duplicate element identifiers',d=>{d.elements[1].id=d.elements[0].id;}],
  ['invalid element identifier',d=>{d.elements[0].id=12;}],
  ['unknown structure member',d=>{d.structures[0].memberIds[1]='missing';}],
  ['repeated structure member',d=>{d.structures[0].memberIds[1]='element-one';}],
  ['invalid member list',d=>{d.structures[0].memberIds='element-one';}],
  ['unknown structure kind',d=>{d.structures[0].kind='future-kind';}],
  ['overlapping structures',d=>{d.structures.push({
    id:'nest-two',kind:'stack',memberIds:['element-one','element-two']});}],
  ['duplicate structure identifiers',d=>{d.structures.push({
    id:'nest-one',kind:'nest',memberIds:[]});}],
  ['non-array structures',d=>{d.structures={};}]
]){
  const invalid=JSON.parse(JSON.stringify(structured));
  mutate(invalid);
  prompts.push(JSON.stringify(invalid));
  assert.throws(()=>click('import'),
    /Duplicate or invalid|Invalid structure|Invalid or repeated/,
    label+' must reject ambiguous imported memberships');
  assert.equal(JSON.stringify(board()),beforeInvalid,
    label+' must leave the existing board unchanged');
}
// Older local snapshots can carry group membership that disagrees about
// stack/nest semantics or references only one piece. Reject these atomically.
const legacyNest=JSON.parse(JSON.stringify(board()));
const legacyPiece=legacyNest.shapes[0];
legacyNest.shapes=[
  {...legacyPiece,id:'legacy-small',size:0,kind:'pyramid',flat:false,
    outline:true,group:'legacy-nest',groupKind:'nest'},
  {...legacyPiece,id:'legacy-large',size:2,kind:'pyramid',flat:false,
    outline:true,group:'legacy-nest',groupKind:'nest'}
];
prompts.push(JSON.stringify(legacyNest));click('import');
assert.equal(exported().structures.length,1,'valid legacy hollow nest survives import');
click('undo');
assert.equal(JSON.stringify(board()),beforeInvalid,'valid legacy nest import remains undoable');
for(const [label,mutate] of [
  ['orphaned group',d=>{d.shapes.pop();}],
  ['mixed group semantics',d=>{d.shapes[1].groupKind='stack';}]
]){
  const invalid=JSON.parse(JSON.stringify(legacyNest));mutate(invalid);
  prompts.push(JSON.stringify(invalid));
  assert.throws(()=>click('import'),/Invalid saved structure membership/,
    label+' must reject inconsistent local group metadata');
  assert.equal(JSON.stringify(board()),beforeInvalid,
    label+' must not change the board or create a new Undo entry');
}
// Crucial modern parity: Lighthouse permits manually changing arbitrary
// stacks into nests, including solids and same-size pieces. Never reject
// those exported files or misclassify their recorded kind.
const permissiveLegacy=JSON.parse(JSON.stringify(legacyNest));
permissiveLegacy.shapes[0].outline=false;
permissiveLegacy.shapes[0].kind='wedge';
permissiveLegacy.shapes[1].size=0;
permissiveLegacy.shapes[1].flat=true;
prompts.push(JSON.stringify(permissiveLegacy));click('import');
let unconventional=exported();
assert.equal(unconventional.structures[0].kind,'nest');
assert.equal(unconventional.elements[0].kind,'wedge');
assert.equal(unconventional.elements[0].illumination,'full');
assert.equal(unconventional.elements[1].pose,'flat');
click('undo');assert.equal(JSON.stringify(board()),beforeInvalid);
const permissiveModern=JSON.parse(JSON.stringify(structured));
permissiveModern.elements[0].kind='wedge';
permissiveModern.elements[0].illumination='full';
permissiveModern.elements[1].size='small';
permissiveModern.elements[1].pose='flat';
prompts.push(JSON.stringify(permissiveModern));click('import');
unconventional=exported();
assert.equal(unconventional.structures[0].kind,'nest');
assert.equal(unconventional.elements[0].kind,'wedge');
assert.equal(unconventional.elements[1].pose,'flat');
assert.equal(unconventional.elements[1].size,'small');
click('undo');assert.equal(JSON.stringify(board()),beforeInvalid);
const invalidRemote=JSON.parse(JSON.stringify(structured));
invalidRemote.structures[0].memberIds[1]='missing';
assert.equal(window.DilapidatedRemoteBoard.applyProposal(invalidRemote,'seed'),false,
  'Remote seed with missing group member must be rejected');
assert.equal(window.DilapidatedRemoteBoard.applyProposal(invalidRemote,'state'),false,
  'authoritative Remote state must reject the same malformed structure');
assert.equal(JSON.stringify(board()),beforeInvalid,
  'bad Remote seeds and states must not alter the board or Undo history');
console.log('Dilapidated Lighthouse: orphan/mixed groups rejected; modern stack-to-nest files preserved.');

drawing.strokes=0;
ui.grid.value='martianHalf';
ui.grid.onchange();
assert.ok(drawing.strokes<=25, 'Finite grid must not draw thousands of cells');
assert.equal(ui.unrendered.style.display,'none', 'Choosing a new layout replaces unsupported one');
drawing.lines=0;
ui.grid.value='infiniteHex';
ui.grid.onchange();
assert.ok(drawing.lines>0 && drawing.lines<6000,
  'Infinite hex grid must be visible and viewport bounded');
assert.equal(exported().underlay,'infiniteHex');
// Specialized game boards must draw actual geometry, round-trip to modern
// Lighthouse underlay names, and provide genuine physical snap locations.
const specialExpected = [
  ['lunarInvaders1',2,0],
  ['lunarInvaders2',4,0],
  ['petalBattle',1,20],
  ['volcano',0,0]
];
for(const [name, minCircles, minCurves] of specialExpected){
  drawing.circles=0;drawing.curves=0;drawing.strokes=0;
  ui.grid.value=name;
  ui.grid.onchange();
  assert.equal(exported().underlay,name,'underlay '+name+' must round-trip');
  assert.equal(ui.unrendered.style.display,'none');
  assert.ok(drawing.circles>=minCircles,'missing circle geometry on '+name);
  assert.ok(drawing.curves>=minCurves,'missing petal geometry on '+name);
  if(name==='volcano') assert.ok(drawing.strokes>=2&&drawing.strokes<=5,
     'Volcano avoids per-cell rect strokes (selected pieces may add outlines)');
}
// Volcano guides must match the modern source's fixed-pixel, translucent
// directional arrowheads at 78% of the inner-to-outer guide, not the former
// bright, scale-dependent triangular marks at every outer endpoint.
const volcanoArrows=[];
const originalBeginPath=canvasContext.beginPath;
const originalMoveTo=canvasContext.moveTo;
const originalLineTo=canvasContext.lineTo;
const originalStroke=canvasContext.stroke;
let volcanoPath=[];
canvasContext.beginPath=function(){volcanoPath=[];return originalBeginPath.apply(this,arguments);};
canvasContext.moveTo=function(x,y){volcanoPath.push({command:'M',x,y});return originalMoveTo.apply(this,arguments);};
canvasContext.lineTo=function(x,y){volcanoPath.push({command:'L',x,y});return originalLineTo.apply(this,arguments);};
canvasContext.stroke=function(){
  if(this.strokeStyle==='rgba(255,255,255,.48)')
    volcanoArrows.push({points:volcanoPath.slice(),width:this.lineWidth});
  return originalStroke.apply(this,arguments);
};
try {
  ui.grid.value='volcano';ui.grid.onchange();
} finally {
  canvasContext.beginPath=originalBeginPath;
  canvasContext.moveTo=originalMoveTo;
  canvasContext.lineTo=originalLineTo;
  canvasContext.stroke=originalStroke;
}
assert.equal(volcanoArrows.length,8,
  'modern Volcano uses exactly eight .48-alpha guide arrowheads');
assert.ok(volcanoArrows.every(a=>a.points.length===4 &&
  a.points.map(p=>p.command).join('')==='MLML'),
  'each modern Volcano arrow is two unclosed line strokes');
const centerVolcano=board(),guideRadius=5*27*centerVolcano.ppm;
const expectedNorthY=canvas.height/2+centerVolcano.oy-
  guideRadius*(.53+(.60-.53)*.78);
assert.ok(Math.abs(volcanoArrows[0].points[0].x-
      (canvas.width/2+centerVolcano.ox))<.01 &&
  Math.abs(volcanoArrows[0].points[0].y-expectedNorthY)<.01,
  'modern Volcano first tip must lie 78% along the north guide');
console.log('Dilapidated Lighthouse: Volcano guide arrows match modern physical geometry and alpha.');
// Modern Lighthouse snaps every finished translated gesture to the nearest
// supported underlay location. Off-board movement remains available with
// snapping disabled; do not keep the historical 10 mm dead zone.
ui.grid.value='lunarInvaders1';ui.grid.onchange();
click('snap');
function dragTo(mmX,mmY) {
  const b=board(),shape=b.shapes[0],centerX=canvas.width/2+b.ox,centerY=canvas.height/2+b.oy;
  canvas.onmousedown({clientX:centerX+shape.x*b.ppm,clientY:centerY+shape.y*b.ppm,shiftKey:false});
  window.onmousemove({clientX:centerX+mmX*b.ppm,clientY:centerY+mmY*b.ppm});
  window.onmouseup({clientX:centerX+mmX*b.ppm,clientY:centerY+mmY*b.ppm});
  return board().shapes[0];
}
const atMoon=dragTo(4,3);
assert.ok(Math.abs(atMoon.x)<.0001&&Math.abs(atMoon.y)<.0001,'one moon should snap to its center');
const offMoon=dragTo(90,82);
const nearestMoon=48*.63/Math.sqrt(2);
assert.ok(Math.abs(offMoon.x-nearestMoon)<.001 &&
          Math.abs(offMoon.y-nearestMoon)<.001,
  'a distant piece must still snap to the nearest moon location');
click('snap'); // Off is the deliberate free-movement mode.
const freeMoon=dragTo(90,82);
assert.ok(Math.abs(freeMoon.x-90)<.001&&Math.abs(freeMoon.y-82)<.001,
  'snapping off must preserve arbitrary off-board movement');
click('snap');
ui.grid.value='grid3x3';ui.grid.onchange();
const finiteEdge=dragTo(220,180);
assert.ok(Math.abs(finiteEdge.x-27)<.001&&Math.abs(finiteEdge.y-27)<.001,
  'finite-grid snapping must clamp to the nearest outer cell');
ui.grid.value='infiniteHex';ui.grid.onchange();
const distantHex=dragTo(97,61);
assert.ok(Math.hypot(distantHex.x-97,distantHex.y-61)<17,
  'infinite hex must choose the nearest center even outside the old 10 mm halo');
// Modern BoardUnderlay.snapPoints includes an outer viewport-bounded halo
// rather than arbitrary targets at any distance. Test both infinite patterns,
// including negative coordinates, at the same physical calibration.
var hexScale=27*Math.sqrt(3)/2;
var limitHexColumns=Math.ceil(canvas.width/(board().ppm*hexScale))+3;
var limitHexRows=Math.ceil(canvas.height/(board().ppm*27))+3;
var farHex=dragTo(9000,-9000);
assert.ok(Math.abs(farHex.x-limitHexColumns*hexScale)<.001 &&
  Math.abs(farHex.y-(-limitHexRows*27+(limitHexColumns%2?13.5:0)))<.001,
  'infinite hex snap must match modern viewport-limited columns and staggered rows');
var negativeHex=dragTo(-9000,9000);
assert.ok(Math.abs(negativeHex.x+limitHexColumns*hexScale)<.001 &&
  Math.abs(negativeHex.y-(limitHexRows*27+(limitHexColumns%2?13.5:0)))<.001,
  'negative hex coordinates must use the same modern viewport bound');
ui.grid.value='square';ui.grid.onchange();
var limitSquareColumns=Math.ceil(canvas.width/(board().ppm*27))+2;
var limitSquareRows=Math.ceil(canvas.height/(board().ppm*27))+2;
var farSquare=dragTo(9000,-9000);
assert.ok(Math.abs(farSquare.x-limitSquareColumns*27)<.001 &&
  Math.abs(farSquare.y+limitSquareRows*27)<.001,
  'infinite square snap must stop at the modern outermost target');
ui.grid.value='checker';ui.grid.onchange();
var farChecker=dragTo(-9000,9000);
assert.ok(Math.abs(farChecker.x+limitSquareColumns*27)<.001 &&
  Math.abs(farChecker.y-limitSquareRows*27)<.001,
  'checker grid must share the modern infinite square snap target limits');
assert.equal(exported().underlay,'infiniteSquare',
  'bounded checker snapping must preserve modern export name');
console.log('Dilapidated Lighthouse: both infinite snap lattices match modern viewport limits.');
// Four more modern underlays use custom drawing, not plain 3x3 grids.
const moreLayouts = [
  {name:'launchpad23',minLines:12,minLabels:9,minCircles:0,minRects:0},
  {name:'twinWin',minLines:22,minLabels:0,minCircles:9,minRects:0},
  {name:'looneyLudo1',minLines:30,minLabels:0,minCircles:1,minRects:3},
  {name:'looneyLudo4',minLines:120,minLabels:0,minCircles:4,minRects:12}
];
for(const layout of moreLayouts){
  drawing.lines=0;drawing.labels=0;drawing.circles=0;drawing.strokes=0;
  ui.grid.value=layout.name;ui.grid.onchange();
  assert.equal(exported().underlay,layout.name);
  assert.equal(ui.unrendered.style.display,'none','must be supported: '+layout.name);
  assert.ok(drawing.lines>=layout.minLines,'missing topology for '+layout.name);
  assert.ok(drawing.labels>=layout.minLabels,'missing labeled nodes for '+layout.name);
  assert.ok(drawing.circles>=layout.minCircles,'missing geometry for '+layout.name);
  assert.ok(drawing.strokes>=layout.minRects,'missing cells for '+layout.name);
}
// The final four game underlays use their actual drawings and physical snap points.
for(const layout of [
  {name:'wheel',lines:40,circles:0,curves:0,labels:0},
  {name:'sandships',lines:40,circles:5,curves:0,labels:0},
  {name:'martianBackgammon',lines:10,circles:150,curves:4,labels:0},
  {name:'worldWar5',lines:45,circles:18,curves:0,labels:6}
]){
  drawing.lines=0;drawing.circles=0;drawing.curves=0;drawing.labels=0;
  ui.grid.value=layout.name;ui.grid.onchange();
  assert.equal(exported().underlay,layout.name);
  assert.equal(ui.unrendered.style.display,'none');
  assert.ok(drawing.lines>=layout.lines,'missing route geometry for '+layout.name);
  assert.ok(drawing.circles>=layout.circles,'missing node geometry for '+layout.name);
  assert.ok(drawing.curves>=layout.curves,'missing curves for '+layout.name);
  assert.ok(drawing.labels>=layout.labels,'missing labels for '+layout.name);
}
// Regression for the actual modern special-underlay layer hierarchy, not
// merely the presence of strokes somewhere on the board. Capture styles at
// stroke/fill time so later Canvas state changes cannot mask regressions.
function traceSpecialUnderlay(name){
  const records={strokes:[],fills:[],rects:[]};
  const stroke=canvasContext.stroke,strokeRect=canvasContext.strokeRect,
    fill=canvasContext.fill,fillRect=canvasContext.fillRect;
  canvasContext.stroke=function(){
    records.strokes.push({style:this.strokeStyle,width:this.lineWidth,
      cap:this.lineCap,join:this.lineJoin});
    return stroke.apply(this,arguments);
  };
  // Rectangles are also real stroked lines; count them in opacity tests.
  canvasContext.strokeRect=function(){
    records.strokes.push({style:this.strokeStyle,width:this.lineWidth,
      cap:this.lineCap,join:this.lineJoin});
    return strokeRect.apply(this,arguments);
  };
  canvasContext.fill=function(){
    records.fills.push(this.fillStyle);
    return fill.apply(this,arguments);
  };
  canvasContext.fillRect=function(){
    records.rects.push(this.fillStyle);
    return fillRect.apply(this,arguments);
  };
  try {
    ui.grid.value=name;ui.grid.onchange();
  } finally {
    canvasContext.stroke=stroke;
    canvasContext.strokeRect=strokeRect;
    canvasContext.fill=fill;
    canvasContext.fillRect=fillRect;
  }
  return records;
}
function strokesIn(trace,alpha){
  return trace.strokes.filter(x=>x.style==='rgba(255,255,255,'+alpha+')');
}
// Independent modern-source opacity layers, not merely nonempty geometry.
// This covers the remaining named illustrated boards after #209.
for(const data of [
  {name:'wheel',layers:[['.24',1],['.38',7]]},
  {name:'launchpad23',layers:[['.42',12],['.62',1],['.64',4],['.40',4],['.52',4]]},
  {name:'twinWin',layers:[['.42',12],['.48',24],['.66',1]]},
  {name:'lunarInvaders1',layers:[['.46',1],['.28',8],['.26',4],['.64',1],['.50',4]]},
  {name:'lunarInvaders2',layers:[['.46',2],['.28',16],['.26',8],['.64',2],['.50',8]]},
  {name:'petalBattle',layers:[['.46',10],['.24',1]]},
  {name:'looneyLudo1',layers:[['.22',1],['.34',9],['.52',20],['.46',3]]},
  {name:'looneyLudo4',layers:[['.22',4],['.34',36],['.52',80],['.46',12]]}
]){
  const trace=traceSpecialUnderlay(data.name);
  for(const [alpha,count] of data.layers)assert.ok(
    strokesIn(trace,alpha).length>=count,
    data.name+' modern opacity layer '+alpha+' has too few strokes');
}
const sandshipsTrace=traceSpecialUnderlay('sandships');
assert.ok(strokesIn(sandshipsTrace,'.30').length>=8,
  'Sandships needs eight subdued canals');
assert.ok(strokesIn(sandshipsTrace,'.66').length>=1 &&
          strokesIn(sandshipsTrace,'.52').length>=4 &&
          strokesIn(sandshipsTrace,'.46').length>=20,
  'Sandships city/port contrast must match the modern painter');
const warTrace=traceSpecialUnderlay('worldWar5');
assert.ok(strokesIn(warTrace,'.34').length>=6 &&
          strokesIn(warTrace,'.55').length>=18,
  'World War 5 continent triangles and nodes require distinct line weights');
assert.ok(strokesIn(warTrace,'.24').length>=14 &&
          strokesIn(warTrace,'.32').length>=2,
  'World War 5 must have fourteen subdued routes and two accented sea links');
const backgammonTrace=traceSpecialUnderlay('martianBackgammon');
assert.ok(backgammonTrace.rects.filter(x=>x==='rgba(255,255,255,.48)').length>=3,
  'Martian Backgammon needs the three modern blocker fills');
// Static paint declarations and computed alpha strings can serialize as
// either .62 or 0.62; Canvas interprets them identically.
function filledAtAlpha(trace,alpha){
  return trace.fills.filter(value=>{
    const match=/^rgba\(255,255,255,([0-9.]+)\)$/.exec(value||'');
    return match&&Math.abs(Number(match[1])-alpha)<.001;
  }).length;
}
assert.ok(filledAtAlpha(backgammonTrace,.62)>=2 &&
          filledAtAlpha(backgammonTrace,.34)>=2,
  'Martian Backgammon starting circles and arrowheads must be solid, not outlines');
assert.ok(strokesIn(backgammonTrace,'.46').length>=2,
  'Martian Backgammon needs both independently stroked corner triangles');
assert.ok(strokesIn(backgammonTrace,'.62').some(x=>x.cap==='round') &&
          strokesIn(backgammonTrace,'.34').some(x=>x.cap==='round'),
  'Both Martian Backgammon tracks require rounded modern strokes');

ui.grid.value='wheel';ui.grid.onchange();
const wheelX=(236.159564-147.6495)*127/141.2275;
const wheelY=(173.468715-146.4045)*127/141.2275;
const atWheel=dragTo(wheelX+2,wheelY+2);
const wheelElement=board().shapes[0];
const wheelLength=[25.4,34.925,44.45][wheelElement.size];
const wheelOffset=wheelElement.flat?wheelLength/6:0;
const wheelAngle=wheelElement.angle*Math.PI/180;
assert.ok(Math.abs(atWheel.x-(wheelX+Math.sin(wheelAngle)*wheelOffset))<.001 &&
          Math.abs(atWheel.y-(wheelY-Math.cos(wheelAngle)*wheelOffset))<.001,
  'Wheel must align a flat piece centroid, or an upright origin, to the reference region');
const beforeFlatWheel=exported();
const flatWheel=JSON.parse(JSON.stringify(beforeFlatWheel));
flatWheel.elements[0].kind='pyramid';
flatWheel.elements[0].pose='flat';
flatWheel.elements[0].size='small';
flatWheel.elements[0].headingDegrees=90;
prompts.push(JSON.stringify(flatWheel));click('import');
ui.grid.value='wheel';ui.grid.onchange();
const flatWheelResult=dragTo(wheelX+1,wheelY+1);
assert.ok(Math.abs(flatWheelResult.x-(wheelX+25.4/6))<.001 &&
          Math.abs(flatWheelResult.y-wheelY)<.001,
  'rotated flat Wheel piece must place its centroid on the region marker');
prompts.push(JSON.stringify(beforeFlatWheel));click('import');
ui.grid.value='wheel';ui.grid.onchange();

ui.grid.value='sandships';ui.grid.onchange();
const atCity=dragTo(-57,-47);
assert.equal(atCity.x,-58);assert.equal(atCity.y,-48);
const importedWheel=exported();importedWheel.underlay='wheel';
prompts.push(JSON.stringify(importedWheel));click('import');
assert.equal(ui.grid.value,'wheel');
assert.equal(ui.unrendered.style.display,'none');
ui.grid.value='looneyLudo4';ui.grid.onchange();
const ludoSnap=dragTo(55,53);
assert.ok(Math.abs(ludoSnap.x-50.8)<.0001 && Math.abs(ludoSnap.y-50.8)<.0001,
  'four tile Ludo must snap to physical tile centers');
// Imported modern files must restore these boards, not just preserve their names.
const newLayoutSource=exported();
newLayoutSource.underlay='launchpad23';
prompts.push(JSON.stringify(newLayoutSource));click('import');
assert.equal(ui.grid.value,'launchpad23');
assert.equal(ui.unrendered.style.display,'none');

// Modern imports for new game underlays must remain visible and editable.
const specialImport=exported();
specialImport.underlay='petalBattle';
prompts.push(JSON.stringify(specialImport));
click('import');
assert.equal(ui.grid.value,'petalBattle');
assert.equal(ui.unrendered.style.display,'none');
assert.equal(exported().underlay,'petalBattle');
assert.ok(!('abandoned-lighthouse-v1' in saved));
// Undo history is not a durable backup: previous autosave survives reloads
// and can be restored without overwriting the board being replaced.
const beforeRecovery=board();
click('add');
assert.equal(board().shapes.length,beforeRecovery.shapes.length+1);
const archived=JSON.parse(saved['dilapidated-lighthouse-previous-v1']);
assert.equal(archived.shapes.length,beforeRecovery.shapes.length);
click('restorePrevious');
assert.equal(board().shapes.length,beforeRecovery.shapes.length);
click('restorePrevious');
assert.equal(board().shapes.length,beforeRecovery.shapes.length+1,
  'Restoring the backup must itself preserve the replaced current board');
// Four modern-inspired toys render on the playable Canvas without altering the
// exported board document. Use a controlled clock, not real 30-second sleeps.
const toyBoardBefore = exported();
assert.ok(toyBoardBefore.elements.length>0,'toy test needs an existing piece');
click('lightLottery');
assert.match(ui.toyStatus.innerHTML,/Lottery: choosing/);
assert.ok(toyIntervals.size>0,'Light Lottery must start a bounded animation ticker');
advanceToys(11000);
assert.match(ui.toyStatus.innerHTML,/winner selected/);
advanceToys(2600);
assert.equal(ui.toyStatus.innerHTML,'Toys inactive.');
assert.deepEqual(Array.from(exported().elements, e=>e.id),
  Array.from(toyBoardBefore.elements, e=>e.id),'lottery must not change board data');
const localRuntimeBoard=window.DilapidatedRemoteBoard;
let localRuntimeUpdates=0;
localRuntimeBoard.onRuntimeChange(()=>{localRuntimeUpdates++;});
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),[]);
click('lightLottery');
const lotterySelecting=localRuntimeBoard.localRuntimeState();
assert.deepEqual(Array.from(lotterySelecting.activeToys),['lightLottery']);
assert.equal(lotterySelecting.lotteryChoiceId,null,
 'the opening 120 ms beat must leave all contestants dark');
assert.equal(lotterySelecting.lotteryWinnerAge,null);
const modernToySource=fs.readFileSync('lib/ui/board_screen.dart','utf8');
assert.match(modernToySource,/'effectOpacities': _effectOpacities/);
assert.match(modernToySource,/'burstCenter': _burstCenter/);
const firstLightId=toyBoardBefore.elements[0].id;
assert.equal(lotterySelecting.effectOpacities[firstLightId],0,
 'modern Remote must see the completely dark initial lottery frame');
assert.equal(lotterySelecting.burstCenter,null);
assert.equal(lotterySelecting.burstProgress,null);
advanceToys(120);
assert.equal(typeof localRuntimeBoard.localRuntimeState().lotteryChoiceId,'string',
 'the first contestant should light after the opening beat');
// Modern _randomizerRunning refuses a second Lottery or Potato run.
// Earlier lightweight buttons silently canceled the first live result.
const exclusiveLottery=JSON.stringify(localRuntimeBoard.localRuntimeState());
click('hotPotato');
click('lightLottery');
assert.equal(JSON.stringify(localRuntimeBoard.localRuntimeState()),exclusiveLottery,
 're-triggering either randomizer must not steal the running Lottery');
assert.match(ui.toyStatus.innerHTML,/Lottery: choosing/);
advanceToys(11000);
advanceToys(700);
const lotteryWinner=localRuntimeBoard.localRuntimeState();
assert.ok(lotteryWinner.burstCenter &&
 lotteryWinner.burstProgress>.82&&lotteryWinner.burstProgress<.85,
 'outbound modern Remote carries the moving 840 ms winner burst');
assert.equal(lotteryWinner.effectOpacities[lotteryWinner.lotteryChoiceId],1,
 'winner stays fully lit in the modern per-piece opacity map');
assert.ok(exported().elements.some(piece=>piece.id===lotteryWinner.lotteryChoiceId),
 'winner must be a current pyramid in the authoritative board');
assert.ok(lotteryWinner.lotteryWinnerAge>.32&&lotteryWinner.lotteryWinnerAge<.34);
// Compare actual local Canvas vector geometry with modern BoardPainter's
// 20-ray board-spanning burst. Remote already projected that geometry: the
// local table formerly displayed only a tiny circular ring.
const modernPainter=fs.readFileSync('lib/ui/board_painter.dart','utf8');
assert.match(modernPainter,/const rays = 20;/);
assert.match(modernPainter,/farthest \* \(0\.04 \+ progress \* 0\.96\)/);
const lotterySegments=[];
let lotteryPathPoint=null;
const originalLotteryMove=canvasContext.moveTo;
const originalLotteryLine=canvasContext.lineTo;
canvasContext.moveTo=function(x,y){
 lotteryPathPoint=[x,y];
 return originalLotteryMove.call(this,x,y);
};
canvasContext.lineTo=function(x,y){
 if(lotteryPathPoint)lotterySegments.push([lotteryPathPoint,[x,y]]);
 lotteryPathPoint=[x,y];
 return originalLotteryLine.call(this,x,y);
};
advanceToys(10);
canvasContext.moveTo=originalLotteryMove;
canvasContext.lineTo=originalLotteryLine;
const rayFrame=localRuntimeBoard.localRuntimeState();
assert.ok(rayFrame.burstProgress>.83&&rayFrame.burstProgress<.85);
const rayPpm=localRuntimeBoard.dimensions().pixelsPerMm;
const rayX=rayFrame.burstCenter.xMm*rayPpm;
const rayY=rayFrame.burstCenter.yMm*rayPpm;
const rayRadius=Math.sqrt(canvas.width*canvas.width+canvas.height*canvas.height)*
 (.04+rayFrame.burstProgress*.96);
function radiusFromCenter(point){
 return Math.sqrt(Math.pow(point[0]-rayX,2)+Math.pow(point[1]-rayY,2));
}
const lotteryRays=lotterySegments.filter(segment=>{
 const inner=radiusFromCenter(segment[0]);
 const outer=radiusFromCenter(segment[1]);
 return Math.abs(inner-rayRadius*.7)<.05&&
  (Math.abs(outer-rayRadius*.94)<.05||
   Math.abs(outer-rayRadius*1.06)<.05);
});
assert.equal(lotteryRays.length,20,
 'local winner burst must paint all 20 modern-source, board-wide Canvas rays');
assert.ok(localRuntimeUpdates>0,'lottery selection and result notify the Remote publisher');
click('stopLottery');
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),[],
 'stopping lottery publishes an empty visual frame');

// Timer and Sweep have source-matched logarithmic dials with real
// end-stop holds; the visible numeric controls remain a keyboard fallback.
const modernNeedle=fs.readFileSync('lib/ui/toy_needle_dial.dart','utf8');
assert.match(modernNeedle,/startAngle\s*=\s*math\.pi \* 1\.12/);
assert.match(modernNeedle,/sweepAngle\s*=\s*math\.pi \* 0\.76/);
assert.match(modernNeedle,/timerCenterSeconds\s*=\s*55/);
assert.match(modernNeedle,/sweepCenterSeconds\s*=\s*11/);
click('timerDialOpen');
assert.equal(ui.needleDialog.style.display,'block');
assert.ok(ui.needleDialCanvas.focused,'dial must be keyboard focusable');
ui.needleDialCanvas.onkeydown({key:'Home',preventDefault(){}});
assert.equal(Number(ui.timerSeconds.value),300);
ui.needleDialCanvas.onkeydown({key:'End',preventDefault(){}});
assert.equal(Number(ui.timerSeconds.value),10);
ui.needleDialCanvas.onmousedown({clientX:62,clientY:117,preventDefault(){}});
for(let needleTick=0;needleTick<7;needleTick++)advanceToys(80);
assert.ok(Number(ui.timerSeconds.value)>155&&Number(ui.timerSeconds.value)<180,
 'holding the long-duration stop should extend gradually after the initial 350 ms dwell');
events['document:mouseup']();
assert.equal(toyIntervals.size,0,'releasing the needle stops hold timer');
// A second finger must cancel an adjustment, never leave a hold ticker.
ui.needleDialCanvas.ontouchstart({touches:[{identifier:7,clientX:62,clientY:117}],preventDefault(){}});
assert.ok(toyIntervals.size>0);
ui.needleDialCanvas.ontouchmove({touches:[
 {identifier:7,clientX:62,clientY:117},{identifier:8,clientX:150,clientY:70}
],preventDefault(){}});
assert.equal(toyIntervals.size,0,'second touch cancels the held needle timer');
click('needleDialClose');
assert.equal(ui.needleDialog.style.display,'none');
click('sweepDialOpen');
ui.needleDialCanvas.onkeydown({key:'Home',preventDefault(){}});
assert.equal(Number(ui.sweepSeconds.value),60);
ui.needleDialCanvas.onkeydown({key:'End',preventDefault(){}});
assert.equal(Number(ui.sweepSeconds.value),2);
ui.needleDialCanvas.onmousedown({clientX:217,clientY:117,preventDefault(){}});
for(let needleTick=0;needleTick<7;needleTick++)advanceToys(80);
assert.ok(Number(ui.sweepSeconds.value)<4,
 'holding the short-duration stop must extend the 3.9-second central range');
events['document:mouseup']();
ui.needleDialCanvas.onkeydown({key:'End',preventDefault(){}});
click('needleDialClose');
assert.equal(toyIntervals.size,0);
ui.timerSeconds.value='10';
ui.timerSeconds.onchange();
click('turnTimer');
// Modern timer uses a physical 4.5 mm inset (at least 19 logical
// pixels), a 12% inactive rectangle and a 72% luminous active path.
const originalTimerRect=canvasContext.strokeRect,originalTimerStroke=canvasContext.stroke,
 timerRectangles=[],timerBrightStrokes=[];
canvasContext.strokeRect=function(x,y,w,h){
 if(this.strokeStyle==='rgba(255,255,255,.12)')
  timerRectangles.push({x,y,w,h,width:this.lineWidth});
 return originalTimerRect.apply(this,arguments);
};
canvasContext.stroke=function(){
 if(this.strokeStyle==='rgba(255,255,255,.72)')
  timerBrightStrokes.push(this.lineWidth);
 return originalTimerStroke.apply(this,arguments);
};
try{events['window:resize']();}
finally{canvasContext.strokeRect=originalTimerRect;canvasContext.stroke=originalTimerStroke;}
const expectedTimerInset=Math.max(19,window.DilapidatedRemoteBoard.dimensions().pixelsPerMm*4.5);
assert.equal(timerRectangles.length,1);
assert.ok(Math.abs(timerRectangles[0].x-expectedTimerInset)<1e-8);
assert.equal(timerRectangles[0].width,2);
assert.deepEqual(timerBrightStrokes,[3]);
const initialTimerFrame=localRuntimeBoard.localRuntimeState();
assert.deepEqual(Array.from(initialTimerFrame.activeToys),['turnTimer']);
assert.ok(initialTimerFrame.turnTimerProgress>.99&&initialTimerFrame.turnTimerProgress<=1);
assert.ok(localRuntimeUpdates>0,'starting a timer notifies the Remote publisher');
assert.match(ui.toyStatus.innerHTML,/Turn Timer: 10s/);
advanceToys(5000);
assert.match(ui.toyStatus.innerHTML,/Turn Timer: 5s/);
const midTimerFrame=localRuntimeBoard.localRuntimeState();
assert.ok(midTimerFrame.turnTimerProgress>.49&&midTimerFrame.turnTimerProgress<.51);
const timerUpdates=localRuntimeUpdates;
// Regression: an expired timer cannot leave its border frozen on the Canvas.
drawing.lightAlphas=[];
advanceToys(6000);
assert.ok(drawing.lightAlphas.length>0,
 'the last Turn Timer tick must repaint the unframed board');
assert.equal(ui.toyStatus.innerHTML,'Toys inactive.');
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),[],
 'expired timer emits an empty frame');
assert.ok(localRuntimeUpdates>timerUpdates,'expiry must notify the Remote peer');
assert.equal(JSON.parse(saved['dilapidated-toy-settings-v1']).timerSeconds,10);
ui.sweepSeconds.value='2';
ui.sweepSeconds.onchange();
click('redSweep');
assert.match(ui.toyStatus.innerHTML,/Red Sweep active/);
const sweepStart=localRuntimeBoard.localRuntimeState();
assert.deepEqual(Array.from(sweepStart.activeToys),['redSweep']);
assert.equal(sweepStart.redSweepY,0);
// Modern Red Sweep makes a continuous down-and-back traversal in one period,
// and lights only pyramids that intersect its actual horizontal scanline.
const dimmedBefore=drawing.dimmedFills;
advanceToys(100);
assert.ok(drawing.dimmedFills>dimmedBefore,
 'Red Sweep must dim out-of-beam pyramid fills, not merely draw a red line');
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.1)<.001);
advanceToys(900);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-1)<.001,
 'Red Sweep reaches the bottom at half the configured period');
advanceToys(200);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.8)<.001,
 'Red Sweep reverses rather than jumping from bottom to top');
advanceToys(300);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.5)<.001);
ui.sweepSeconds.value='4';
ui.sweepSeconds.onchange();
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.5)<.001,
 'Changing the cycle period must preserve the current sweep phase');
advanceToys(500);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.25)<.001);
advanceToys(500);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY)<.001,
 'Red Sweep returns to the top continuously at the end of the cycle');
advanceToys(500);
assert.ok(Math.abs(localRuntimeBoard.localRuntimeState().redSweepY-.25)<.001,
 'The next cycle must start moving down, including in Remote frames');
click('redSweep');
assert.equal(ui.toyStatus.innerHTML,'Toys inactive.');
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),[],
 'stopping the sweep emits a clear frame');
// Modern Lighthouse persists continuous toy activation in tableData, not in
// a private local menu setting. Restore each toy and never replay an old board's
// destructive or transient animation when a different board is opened.
const visualToyIds=['redSweep','breathing','nestCycle','radar','heartbeat',
  'triangleBounce','squareChase'];
for(const id of visualToyIds)click(id);
const visualBoard=localRuntimeBoard.exportState();
assert.deepEqual(Array.from(visualBoard.tableData.activeToys).sort(),
  visualToyIds.slice().sort(),'all continuous toy modes export losslessly');
assert.equal(localRuntimeBoard.applyProposal(visualBoard,'seed'),true);
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys).sort(),
  visualToyIds.slice().sort(),'import restarts all seven visual effects');
assert.ok(toyIntervals.size>0,'restored visual effects still have one bounded ticker');
const importedOnlyBreath=JSON.parse(JSON.stringify(visualBoard));
importedOnlyBreath.tableData.activeToys=['breathing','futureModernToy'];
importedOnlyBreath.tableData.redSweepPeriodSeconds=7.5;
importedOnlyBreath.tableData.turnTimerDurationSeconds=43;
assert.equal(localRuntimeBoard.applyProposal(importedOnlyBreath,'seed'),true);
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),['breathing'],
  'opening another board stops the previous continuous effects');
assert.ok(localRuntimeBoard.exportState().tableData.activeToys.includes('futureModernToy'),
  'future modern toy metadata is preserved');
assert.equal(Number(ui.sweepSeconds.value),7.5);
assert.equal(Number(ui.timerSeconds.value),43);
click('breathing');
assert.deepEqual(Array.from(localRuntimeBoard.exportState().tableData.activeToys),
  ['futureModernToy'],'turning off a visual toy retains unknown metadata');
const quietBoard=JSON.parse(JSON.stringify(localRuntimeBoard.exportState()));
quietBoard.tableData.activeToys=['futureModernToy'];
assert.equal(localRuntimeBoard.applyProposal(quietBoard,'seed'),true);
assert.equal(toyIntervals.size,0,'opening an inactive board releases the toy timer');
assert.deepEqual(Array.from(localRuntimeBoard.localRuntimeState().activeToys),[]);
// Undo a board-level Zendo toggle while retaining the original continuous
// clocks. The mode must revert; only running lighting is non-undoable.
const undoZendoBefore=JSON.stringify(localRuntimeBoard.exportState().tableData.activeToys);
click('zendoToggle');
assert.ok(localRuntimeBoard.exportState().tableData.activeToys.includes('zendoStones'),
  'Zendo visibility is a real undoable board setting');
click('undo');
assert.equal(JSON.stringify(localRuntimeBoard.exportState().tableData.activeToys),
  undoZendoBefore,'Undo must restore Zendo without erasing unrelated toy flags');

click('entropy');
assert.match(ui.toyStatus.innerHTML,/Entropy Delete: every 30s/);
const countBeforeEntropy=exported().elements.length;
advanceToys(30001);
advanceToys(1100);
assert.equal(exported().elements.length,countBeforeEntropy-1,
  'entropy should delete one piece only after its fade ends');
click('undo');
assert.equal(exported().elements.length,countBeforeEntropy,
  'entropy removal must be undoable');
click('entropy');
assert.equal(ui.toyStatus.innerHTML,'Toys inactive.');
assert.equal(toyIntervals.size,0,'stopping toys must release the animation timer');
// Old Safari file picker opens a real board document with undo and preserves
// the original board when the file is too large or cannot be parsed.
const beforeFileImport=exported();
const picked=JSON.parse(JSON.stringify(beforeFileImport));
picked.title='Opened from local file';
const pickedText=JSON.stringify(picked);
ui.importFile.files=[{name:'pyramids.json',size:pickedText.length,contents:pickedText}];
ui.importFile.onchange();
assert.equal(exported().title,'Opened from local file');
assert.match(ui.importStatus.textContent,/Opened pyramids\.json/);
click('undo');
assert.equal(exported().title,beforeFileImport.title);
const beforeBadFile=JSON.stringify(board());
ui.importFile.files=[{name:'bad.json',size:3,contents:'{x}'}];
ui.importFile.onchange();
assert.equal(JSON.stringify(board()),beforeBadFile,
  'malformed file must not alter the board');
assert.match(ui.importStatus.textContent,/Could not open file/);
ui.importFile.files=[{name:'huge.json',size:1048577,contents:'{}'}];
ui.importFile.onchange();
assert.equal(JSON.stringify(board()),beforeBadFile,
  'oversized file must not alter the board');
assert.match(ui.importStatus.textContent,/exceeds 1 MiB/);
// Rotation snapping is persistent and only applied after a rotation gesture.
ui.rotationSnap.value='30';
ui.rotationSnap.onchange();
assert.equal(saved['dilapidated-rotation-snap-v1'],'30');
const snapState=board(), snapPiece=snapState.shapes[0];
const px=canvas.width/2+snapState.ox+snapPiece.x*snapState.ppm;
const py=canvas.height/2+snapState.oy+snapPiece.y*snapState.ppm;
canvas.onmousedown({clientX:px+10,clientY:py,shiftKey:true});
window.onmousemove({clientX:px+7,clientY:py+7});
window.onmouseup({clientX:px+7,clientY:py+7});
let snapped=exported().elements[0].headingDegrees;
assert.ok(Math.abs(snapped/30-Math.round(snapped/30))<1e-8,
  'desktop shift-drag must end at 30 degree increment');
click('undo');
assert.ok(Math.abs(exported().elements[0].headingDegrees-snapPiece.angle)<1e-8,
  'rotation snap must be undoable');
canvas.onmousedown({clientX:px,clientY:py,shiftKey:false});
window.onmouseup({clientX:px,clientY:py});
click('rotateMode');
const rotateOnlyBefore=exported().elements[0].position;
events.touchstart({preventDefault(){},touches:[
  {clientX:px,clientY:py},{clientX:px+30,clientY:py}],changedTouches:[]});
events.touchmove({preventDefault(){},touches:[
  {clientX:px,clientY:py},{clientX:px+25,clientY:py+17}],changedTouches:[]});
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:px,clientY:py}]});
snapped=exported().elements[0].headingDegrees;
assert.ok(Math.abs(snapped/30-Math.round(snapped/30))<1e-8,
  'two-finger rotation must snap at gesture completion');
const rotateOnlyAfter=exported().elements[0].position;
assert.ok(Math.abs(rotateOnlyAfter.xMm-rotateOnlyBefore.xMm)<.001&&
  Math.abs(rotateOnlyAfter.yMm-rotateOnlyBefore.yMm)<.001,
  'rotate-only option cannot silently translate a piece');
// Modern Lighthouse can translate and rotate a selected piece simultaneously
// using two fingers. This mode must preserve grouped transforms, snapping and undo.
ui.grid.value='none';ui.grid.onchange();
const combinedBefore=board(),combinedPiece=combinedBefore.shapes[0],cx=canvas.width/2+combinedBefore.ox+combinedPiece.x*combinedBefore.ppm,
  cy=canvas.height/2+combinedBefore.oy+combinedPiece.y*combinedBefore.ppm;
canvas.onmousedown({clientX:cx,clientY:cy,shiftKey:false});
window.onmouseup({clientX:cx,clientY:cy});
click('rotateMode'); // rotate -> combined translate+rotate
assert.equal(ui.rotateMode.innerHTML,'Two-finger: move + rotate');
assert.equal(saved['dilapidated-gesture-mode-v1'],'2');
const combinedStart=board().shapes[0];
events.touchstart({preventDefault(){},touches:[
  {clientX:cx-15,clientY:cy},{clientX:cx+15,clientY:cy}],
  changedTouches:[]});
events.touchmove({preventDefault(){},touches:[
  {clientX:cx-5,clientY:cy+10},{clientX:cx+21,clientY:cy+27}],
  changedTouches:[]});
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:cx-5,clientY:cy+10}]});
const combinedAfter=board().shapes[0];
assert.ok(combinedAfter.x>combinedStart.x+1,
  'two-finger transformation should translate selected piece');
assert.ok(combinedAfter.y>combinedStart.y+1,
  'combined gesture should translate vertically');
assert.ok(Math.abs(combinedAfter.angle-combinedStart.angle)>10,
  'two-finger transformation should also rotate selected piece');
assert.ok(Math.abs(combinedAfter.angle/30-Math.round(combinedAfter.angle/30))<1e-8,
  'combined transform should honor 30 degree rotation snapping');
click('undo');
const undone=board().shapes[0];
assert.ok(Math.abs(undone.x-combinedStart.x)<1e-8&&
  Math.abs(undone.y-combinedStart.y)<1e-8&&
  Math.abs(undone.angle-combinedStart.angle)<1e-8,
  'combined translation+rotation must undo in one step');
// Zendo stones are carried in the same board document and Undo stack.
const preZendo=exported();
click('zendoToggle');
assert.equal(board().tableData.zendoVisible,true);
assert.ok(board().tableData.activeToys.indexOf('zendoStones')>=0);
click('undo');
assert.equal(!!board().tableData.zendoVisible,false);
const modernZendo={revision:7,stones:[{id:19,kind:'green',xFraction:.25,yFraction:.6}]};
const restoredZendo=JSON.parse(JSON.stringify(preZendo));
restoredZendo.tableData.zendo=modernZendo;
restoredZendo.tableData.activeToys=['zendoStones'];
restoredZendo.title='Imported Zendo board';
const jsonZendo=JSON.stringify(restoredZendo);
ui.importFile.files=[{name:'zendo.json',size:jsonZendo.length,contents:jsonZendo}];
ui.importFile.onchange();
assert.equal(board().tableData.zendo.stones[0].kind,'green');
assert.equal(exported().tableData.zendo.stones[0].id,19);
assert.equal(exported().tableData.activeToys[0],'zendoStones');
click('undo');
assert.equal(exported().title,preZendo.title,
  'Undo should restore the board before importing Zendo stones');
assert.ok(html.includes('src="zendo-stones.js"'));

 // Modern Zendo's three modes are functional piece-cycle rules, not merely
 // labels on the secret-rule picker. Exercise real canvas double taps.
 function importZendoCycleFixture(mode){
   const source=JSON.parse(JSON.stringify(preZendo));
   source.title='Zendo '+mode+' cycle acceptance';
   source.underlay='none';
   source.elements=[];source.structures=[];
   source.tableData={zendoPieceMode:mode,zendoRuleIndex:-1,
     zendoRuleVisible:false,zendoDifficulties:['easy'],activeToys:[]};
   prompts.push(JSON.stringify(source));click('import');
   assert.equal(exported().tableData.zendoPieceMode,mode);
   click('add');
   return board().shapes[0];
 }
 function doubleTapZendoElement(){
   const state=board(),a=state.shapes[0];
   assert.ok(a,'cycle expects one live piece');
   const x=canvas.width/2+state.ox+a.x*state.ppm,
     y=canvas.height/2+state.oy+a.y*state.ppm;
   for(let i=0;i<2;i++){
     canvas.onmousedown({clientX:x,clientY:y,shiftKey:false});
     window.onmouseup({clientX:x,clientY:y});
     advanceToys(80);
   }
   advanceToys(500);
 }
 for(const scenario of [
   {mode:'zendo20',initial:1,cycles:[
     ['wedge',1],['block',1],[null,null]]},
   {mode:'both',initial:0,cycles:[
     ['pyramid',1],['pyramid',2],['wedge',1],
     ['block',1],[null,null]]},
   {mode:'classic',initial:0,cycles:[
     ['pyramid',1],['pyramid',2],[null,null]]}
 ]){
   const added=importZendoCycleFixture(scenario.mode);
   assert.equal(added.kind,'pyramid');
   assert.equal(added.size,scenario.initial,
     scenario.mode+' newly added pyramid must match modern CreateAt');
   for(const [kind,size] of scenario.cycles){
     doubleTapZendoElement();
     const state=board();
     if(kind===null)assert.equal(state.shapes.length,0,
       scenario.mode+' final double tap must remove the piece');
     else{
       assert.equal(state.shapes[0].kind,kind,scenario.mode+' piece kind');
       assert.equal(state.shapes[0].size,size,scenario.mode+' piece size');
       assert.equal(state.shapes[0].flat,false,
         scenario.mode+' replacement must be upright');
       if(kind==='wedge')assert.equal(state.shapes[0].face,'triangle');
     }
     assert.equal(exported().tableData.zendoPieceMode,scenario.mode,
       'piece cycling must not change the Zendo mode');
   }
   click('undo');
   assert.equal(board().shapes[0].kind,scenario.cycles.at(-2)[0],
     'one Undo must restore the final replaced piece');
 }
 // Modern Zendo Off resets rule/mode/filter/overlay but deliberately keeps
 // existing marking stones and unrelated toys. The entire change is undoable.
 const zendoOffFixture=JSON.parse(JSON.stringify(preZendo));
 zendoOffFixture.tableData={
   zendo:modernZendo,zendoVisible:true,
   activeToys:['zendoStones','ghostPaths'],zendoPieceMode:'both',
   zendoRuleIndex:23,zendoRuleVisible:true,
   zendoDifficulties:['easy','hard']};
 prompts.push(JSON.stringify(zendoOffFixture));click('import');
 click('zendoOff');
 const afterZendoOff=exported().tableData;
 assert.equal(afterZendoOff.zendoVisible,false);
 assert.deepEqual(afterZendoOff.activeToys,['ghostPaths']);
 assert.equal(afterZendoOff.zendoPieceMode,'classic');
 assert.equal(afterZendoOff.zendoRuleIndex,-1);
 assert.equal(afterZendoOff.zendoRuleVisible,false);
 assert.deepEqual(afterZendoOff.zendoDifficulties,['easy']);
 assert.deepEqual(afterZendoOff.zendo,modernZendo,
   'Zendo Off must retain the marking-stone snapshot');
 click('undo');
 assert.equal(exported().tableData.zendoPieceMode,'both');
 assert.equal(exported().tableData.zendoRuleIndex,23);
 assert.equal(exported().tableData.zendoVisible,true);
 prompts.push(JSON.stringify(preZendo));click('import');
 console.log('Dilapidated Zendo: all three modern piece cycles, one-step Undo, secret-rule reset and stone preservation passed.');

// Calibration is device-scoped rather than overwritten by legacy board backups.
// Changing the display's pixels/mm must never mutate the portable board.
const physicalBeforeCalibration=exported().elements.map(element=>({
  id:element.id,x:element.position.xMm,y:element.position.yMm,
  heading:element.headingDegrees
}));
const oldCalibrationSnapshot=JSON.stringify(board());
function assertCalibrationPreservesPositions(label) {
  const elements=exported().elements;
  assert.equal(elements.length,physicalBeforeCalibration.length,label+' element count');
  for(let i=0;i<elements.length;i++){
    const expected=physicalBeforeCalibration[i],actual=elements[i];
    assert.equal(actual.id,expected.id,label+' identifier');
    assert.ok(Math.abs(actual.position.xMm-expected.x)<1e-8,label+' xMm '+i);
    assert.ok(Math.abs(actual.position.yMm-expected.y)<1e-8,label+' yMm '+i);
    assert.equal(actual.headingDegrees,expected.heading,label+' heading');
  }
}
ui.ppmSlider.value='6.5';
ui.ppmSlider.oninput();
assertCalibrationPreservesPositions('fine slider calibration');
assert.equal(saved['dilapidated-display-ppm-v1'],'6.5',
  'manual physical calibration must persist separately from a board');
assert.equal(ui.rulerReference.style.width,'325px',
  'ruler must accurately represent 50 millimeters at 6.5 logical pixels/mm');
assert.equal(ui.reference.style.width,'165.1px',
  'Large pyramid reference must exactly represent 25.4 millimeters');
assert.equal(ui.crosscheckReference.style.width,'162.5px',
  'modern Display cross-check must represent 25 millimeters');
click('ref');
assert.equal(ui.reference.style.display,'block',
  'physical size square must be revealed through the Display control');
assert.equal(ui.ref['aria-expanded'],'true',
  'physical size square toggle must expose its state to assistive technology');
click('ref');
assert.equal(ui.reference.style.display,'none',
  'physical size square must hide on the second activation');
assert.ok(Math.abs(Number(ui.ppm.value)-6.5)<1e-10,
  'numeric and fine calibration controls must stay synchronized');
// Reload a prior autosave made with a different pixels/mm value.
saved['dilapidated-lighthouse-v1']=oldCalibrationSnapshot;
click('load');
assertCalibrationPreservesPositions('cross-calibration autosave restoration');
ui.ppm.value='7.25';ui.ppm.onchange();
assertCalibrationPreservesPositions('numeric display calibration');
ui.ppmSlider.value='6.5';ui.ppmSlider.oninput();
assertCalibrationPreservesPositions('return calibration');
const otherCalibration=JSON.parse(saved['dilapidated-lighthouse-v1']);
const sourcePpm=otherCalibration.ppm,legacyPpm=3.1;
const sourceWidth=otherCalibration.viewportWidth||canvas.width;
const sourceHeight=otherCalibration.viewportHeight||canvas.height;
// A coherent older-calibration snapshot has pixel offsets at that scale.
otherCalibration.ox=(sourceWidth/2+otherCalibration.ox)*legacyPpm/sourcePpm-sourceWidth/2;
otherCalibration.oy=(sourceHeight/2+otherCalibration.oy)*legacyPpm/sourcePpm-sourceHeight/2;
otherCalibration.ppm=legacyPpm;
saved['dilapidated-lighthouse-v1']=JSON.stringify(otherCalibration);
click('load');
assertCalibrationPreservesPositions('previous device calibration snapshot');
assert.ok(Math.abs(Number(ui.ppm.value)-6.5)<1e-10,
  'loading a board must not overwrite device physical calibration');
click('auto');
assertCalibrationPreservesPositions('iPad preset calibration');
assert.ok(Math.abs(Number(saved['dilapidated-display-ppm-v1'])-132/25.4)<1e-10,
  'explicit iPad 2 calibration must persist');
// Draw a conservative, closed one-finger loop around an upright piece.
click('clear');click('add');
const fullBefore=exported().elements[0].illumination;
const physicalRadius=22,screenRadius=physicalRadius*Number(ui.ppm.value);
const loopBoard=board(),loopX=canvas.width/2+loopBoard.ox,
  loopY=canvas.height/2+loopBoard.oy;
canvas.onmousedown({clientX:loopX+screenRadius,clientY:loopY});
for(let k=1;k<=20;k++){
  const angle=2*Math.PI*k/20;
  window.onmousemove({clientX:loopX+screenRadius*Math.cos(angle),
    clientY:loopY+screenRadius*Math.sin(angle)});
}
window.onmouseup({clientX:loopX+screenRadius,clientY:loopY});
assert.notEqual(exported().elements[0].illumination,fullBefore,
  'encirclement must toggle illumination instead of silently doing nothing');
click('undo');
assert.equal(exported().elements[0].illumination,fullBefore,
  'encirclement must be undoable in one step');
canvas.onmousedown({clientX:20,clientY:70});
for(let k=1;k<=8;k++)window.onmousemove({clientX:20,clientY:70+k*12});
window.onmouseup({clientX:20,clientY:166});
assert.equal(exported().elements[0].illumination,fullBefore,
  'a nonclosed line must never count as encirclement');
// Mixed-size collision and automatic wall-only nesting must match modern Lighthouse.
function collisionScene({secondX=30, firstOutline=true, secondOutline=true, firstKind='pyramid'}={}) {
  const shape=(id,x,size,outline,kind)=>({id,x,y:0,size,angle:0,outline,
    flat:false,group:null,kind,face:'triangle',groupKind:'nest'});
  const data=JSON.stringify({shapes:[
    shape('small',0,0,firstOutline,firstKind),
    shape('large',secondX,2,secondOutline,'pyramid')],
    grid:'none',snap:false,ox:0,oy:0,checkerUnderlays:false,title:'Collision test'});
  ui.importFile.files=[{size:data.length,contents:data}];
  ui.importFile.onchange();
  assert.equal(board().shapes.length,2,'collision fixture must load without losing pieces');
}
const collisionScale=Number(ui.ppm.value),collisionCenter=canvas.width/2;
function moveCollisionSmall(mm) {
  canvas.onmousedown({clientX:collisionCenter,clientY:canvas.height/2});
  window.onmousemove({clientX:collisionCenter+mm*collisionScale,clientY:canvas.height/2});
  window.onmouseup({clientX:collisionCenter+mm*collisionScale,clientY:canvas.height/2});
}
click('collision');
collisionScene();
moveCollisionSmall(30);
let nested=board().shapes;
assert.equal(nested[0].group,nested[1].group,
  'overlapping different-size wall-only upright pyramids must automatically nest');
assert.ok(nested[0].group&&nested[0].groupKind==='nest');
assert.ok(Math.abs(nested[0].x-30)<1e-8&&Math.abs(nested[1].x-30)<1e-8,
  'automatic nests align to the largest pyramid footprint');
click('undo');
nested=board().shapes;
assert.equal(nested[0].group,null,'Undo must restore independent pieces');
assert.ok(Math.abs(nested[0].x)<1e-8,'Undo must restore pre-drag position');
click('redo');
assert.equal(board().shapes[0].group,board().shapes[1].group,
  'Redo must recreate automatic nesting');
assert.deepEqual(exported().structures[0].memberIds,['large','small'],
 'automatic nests export modern largest-first member order, not element order');
click('undo');
assert.equal(exported().structures.length,0,
 'Undo of ordered natural nest remains one atomic gesture');
click('redo');
collisionScene({secondX:23,firstOutline:false,secondOutline:false});
const collisionPixels=[];
const formerTranslate=canvasContext.translate;
canvasContext.translate=(x)=>collisionPixels.push(x);
canvas.onmousedown({clientX:collisionCenter,clientY:canvas.height/2});
window.onmousemove({clientX:collisionCenter+8*collisionScale,clientY:canvas.height/2});
assert.ok(collisionPixels.slice(-2)[1]>collisionCenter+23*collisionScale+.2,
  'mixed-size solid pieces should visibly push during the drag, not only after release');
window.onmouseup({clientX:collisionCenter+8*collisionScale,clientY:canvas.height/2});
canvasContext.translate=formerTranslate;
assert.ok(board().shapes[1].x>23.1,'mixed-size solid footprints must push apart');
assert.equal(board().shapes[1].group,null,'solid pieces must not auto-nest');
click('undo');
assert.ok(Math.abs(board().shapes[1].x-23)<1e-8,
  'Undo must restore the pushed stationary piece with the moving piece');
collisionScene({secondX:23,firstOutline:true,secondOutline:false});
moveCollisionSmall(8);
assert.ok(board().shapes[1].x>23.1,
  'a wall-only footprint cannot pass through a solid larger pyramid');
assert.equal(board().shapes[0].group,null);
collisionScene({secondX:23,firstOutline:true,secondOutline:true,firstKind:'wedge'});
moveCollisionSmall(8);
assert.ok(board().shapes[1].x>23.1,
  'wedges must collide instead of being treated as nestable pyramids');
click('collision');
collisionScene();
moveCollisionSmall(30);
assert.ok(board().shapes[0].group,
  'wall-only automatic nesting should work even when collision pushing is disabled');
// Test the complete structure when determining natural-nesting eligibility.
function groupedCollisionScene(externalSize,memberSizes,memberOutline) {
  const item=(id,x,size,outline,group)=>({id,x,y:0,size,angle:0,
    outline,flat:false,group,kind:'pyramid',face:'triangle',groupKind:'nest'});
  const shapes=[item('external',0,externalSize,true,null)];
  for(let k=0;k<memberSizes.length;k++)
    shapes.push(item('member-'+k,23,memberSizes[k],
      memberOutline===undefined?true:memberOutline[k],'rigid-nest'));
  const data=JSON.stringify({shapes,grid:'none',snap:false,ox:0,oy:0,
    title:'Nested collision integrity'});
  ui.importFile.files=[{size:data.length,contents:data}];
  ui.importFile.onchange();
}
click('collision');
groupedCollisionScene(1,[1,2]);
moveCollisionSmall(8);
let rigid=board().shapes;
assert.equal(rigid[0].group,null,
  'duplicate Medium size must prevent combining the two nests');
assert.equal(rigid[1].group,rigid[2].group,
  'a pushed existing nest must remain a rigid structure');
assert.ok(rigid[1].x>30,
  'pushing must clear both nested members, including the larger footprint');
assert.ok(Math.abs(rigid[1].x-rigid[2].x)<1e-8,
  'both nested members must translate by the same distance');
click('undo');
rigid=board().shapes;
assert.ok(Math.abs(rigid[0].x)<1e-8&&Math.abs(rigid[1].x-23)<1e-8&&
  Math.abs(rigid[2].x-23)<1e-8,
  'one Undo must restore the full pre-push group');
groupedCollisionScene(0,[1,2]);
moveCollisionSmall(23);
rigid=board().shapes;
assert.ok(rigid.every(p=>p.group===rigid[0].group&&p.group),
  'a valid three-size wall-only combination should still nest naturally');
assert.ok(rigid.every(p=>Math.abs(p.x-23)<1e-8),
  'a valid combined nest must align to the largest footprint');
groupedCollisionScene(0,[1,2],[false,true]);
moveCollisionSmall(8);
rigid=board().shapes;
assert.equal(rigid[0].group,null,
  'a solid member anywhere in the target structure must prevent nesting');
assert.ok(rigid[1].x>23&&Math.abs(rigid[1].x-rigid[2].x)<1e-8,
  'mixed solidity must push the entire nest together');
// Contact is transitive: first piece moves second, which moves third.
const chainItems=[
  {id:'chain-a',x:0,y:0,size:0,angle:0,outline:false,flat:false,kind:'pyramid'},
  {id:'chain-b',x:23,y:0,size:2,angle:0,outline:false,flat:false,kind:'pyramid'},
  {id:'chain-c',x:48,y:0,size:1,angle:0,outline:false,flat:false,kind:'pyramid'}
];
const chainText=JSON.stringify({shapes:chainItems,grid:'none',snap:false,ox:0,oy:0});
ui.importFile.files=[{size:chainText.length,contents:chainText}];
ui.importFile.onchange();
moveCollisionSmall(8);
rigid=board().shapes;
assert.ok(rigid[1].x>23&&rigid[2].x>48,
  'pushing through multiple contacts must propagate through the chain');
click('undo');
rigid=board().shapes;
assert.ok(Math.abs(rigid[0].x)<1e-8&&Math.abs(rigid[1].x-23)<1e-8&&
  Math.abs(rigid[2].x-48)<1e-8,
  'chain pushing should be one atomic Undo action');
// Collision broad phase must eliminate far-away polygon/SAT work without
// suppressing contact, transitively pushed pieces, or the Undo transaction.
const sparseShapes=[
  {id:'broad-moving',x:0,y:0,size:0,angle:0,outline:false,flat:false,kind:'pyramid'},
  {id:'broad-target',x:23,y:0,size:2,angle:37,outline:false,flat:false,kind:'pyramid'}
];
for(let k=0;k<260;k++)sparseShapes.push({
  id:'broad-distant-'+k,x:1000+k*28,y:950,size:k%3,angle:k%2?45:0,
  outline:false,flat:k%4===0,kind:k%5===0?'wedge':'pyramid',face:'triangle'
});
const broadText=JSON.stringify({shapes:sparseShapes,grid:'none',snap:false,ox:0,oy:0});
ui.importFile.files=[{size:broadText.length,contents:broadText}];
ui.importFile.onchange();
click('diagnostics');
const beforeBroad=Number(ui.diagnosticOutput.textContent.match(/Geometry broad-phase rejects: (\d+)/)[1]);
const beforeNarrow=Number(ui.diagnosticOutput.textContent.match(/Geometry narrow-phase checks: (\d+)/)[1]);
const beforeHit=Number(ui.diagnosticOutput.textContent.match(/Hit-test broad-phase rejects: (\d+)/)[1]);
moveCollisionSmall(8);
const sparseAfter=board().shapes;
assert.ok(sparseAfter[1].x>23,'rotated near-contact footprint must still be pushed');
assert.ok(sparseAfter.slice(2).every((p,k)=>p.x===1000+k*28&&p.y===950),
  'distant pieces must not move during collision propagation');
click('diagnostics');
const broadLog=ui.diagnosticOutput.textContent;
const broadRejects=Number(broadLog.match(/Geometry broad-phase rejects: (\d+)/)[1])-beforeBroad;
const narrowChecks=Number(broadLog.match(/Geometry narrow-phase checks: (\d+)/)[1])-beforeNarrow;
assert.ok(broadRejects>=260,'all distant shapes should bypass SAT');
assert.ok(narrowChecks>=1&&narrowChecks<30,
  'the actual contacting pair must use polygon SAT, without checking all distant pieces');
assert.ok(Number(broadLog.match(/Hit-test broad-phase rejects: (\d+)/)[1])>beforeHit+250,
  'hit testing must reject far pieces before constructing their polygons');
click('undo');
assert.ok(Math.abs(board().shapes[1].x-23)<1e-8,
  'a broad-phase-optimized push remains one undoable action');
click('collision');
// Modern BoardController.transformBy resolves collision contact on every
// touch frame, even without an optional legacy Move-mode pushing switch.
// Rotation-only gestures and Shift-mouse rotation likewise push atomically.
assert.match(ui.collision.innerHTML,/One-finger push: off/);
const sourceTransformLive=()=>window.DilapidatedRemoteBoard.exportState().elements;
const sourceTransformOriginX=canvas.width/(2*collisionScale),
  sourceTransformOriginY=canvas.height/(2*collisionScale);
const modernFinger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
const modernTouch=(type,touches,changed=touches)=>events[type]({
  preventDefault(){},touches,changedTouches:changed
});
collisionScene({secondX:23,firstOutline:false,secondOutline:false});
const pushCx=collisionCenter,pushCy=canvas.height/2,pushAdvance=8*collisionScale;
const left=modernFinger(81,pushCx,pushCy),right=modernFinger(82,pushCx+10,pushCy);
modernTouch('touchstart',[left]);
modernTouch('touchstart',[left,right]);
modernTouch('touchmove',[modernFinger(81,pushCx+pushAdvance,pushCy),
  modernFinger(82,pushCx+10+pushAdvance,pushCy)]);
assert.ok(sourceTransformLive()[1].position.xMm>sourceTransformOriginX+23.1,
  'modern two-finger translation pushes during the gesture with legacy switch off');
modernTouch('touchend',[],[left,right]);
assert.ok(board().shapes[1].x>23.1,
  'modern two-finger release keeps the fully separated neighbor');
click('undo');
assert.ok(Math.abs(board().shapes[0].x)<.001&&
  Math.abs(board().shapes[1].x-23)<.001,
  'one Undo restores both the moving piece and the pushed neighbor');
// A pushed nest stays rigid; cancellation rolls back the neighbor as well
// as the piece under the fingers. This must work with the switch still off.
groupedCollisionScene(1,[1,2]);
const beforeRigidTouch=JSON.stringify(sourceTransformLive());
const rigidP=modernFinger(85,pushCx,pushCy),rigidQ=modernFinger(86,pushCx+10,pushCy);
const rigidMovedP=modernFinger(85,pushCx+pushAdvance,pushCy),
  rigidMovedQ=modernFinger(86,pushCx+10+pushAdvance,pushCy);
modernTouch('touchstart',[rigidP]);modernTouch('touchstart',[rigidP,rigidQ]);
modernTouch('touchmove',[rigidMovedP,rigidMovedQ]);
assert.ok(sourceTransformLive()[1].position.xMm>sourceTransformOriginX+23.1&&
  Math.abs(sourceTransformLive()[1].position.xMm-
    sourceTransformLive()[2].position.xMm)<.001,
  'modern two-finger collision carries the complete target nest');
events.touchcancel();
assert.equal(JSON.stringify(sourceTransformLive()),beforeRigidTouch,
  'touch cancellation restores every pushed structure member exactly');
modernTouch('touchend',[],[rigidMovedP,rigidMovedQ]);
assert.equal(JSON.stringify(sourceTransformLive()),beforeRigidTouch,
  'late release after cancellation must not commit any pushed geometry');
collisionScene({secondX:18,firstOutline:false,secondOutline:false});
const rotA=modernFinger(83,pushCx-5,pushCy),rotB=modernFinger(84,pushCx+5,pushCy);
modernTouch('touchstart',[rotA]);modernTouch('touchstart',[rotA,rotB]);
modernTouch('touchmove',[modernFinger(83,pushCx-5,pushCy+5),
  modernFinger(84,pushCx+5,pushCy-5)]);
assert.ok(Math.abs(sourceTransformLive()[1].position.xMm-(sourceTransformOriginX+18))>.1||
  Math.abs(sourceTransformLive()[1].position.yMm-sourceTransformOriginY)>.1,
  'rotation-only gesture also resolves contact during movement');
modernTouch('touchend',[],[rotA,rotB]);
click('undo');
assert.ok(Math.abs(board().shapes[1].x-18)<.001&&
  Math.abs(board().shapes[1].y)<.001,
  'Undo restores collision effects of rotation-only gesture');
collisionScene({secondX:18,firstOutline:false,secondOutline:false});
canvas.onmousedown({clientX:pushCx-1,clientY:pushCy,shiftKey:true});
window.onmousemove({clientX:pushCx+20,clientY:pushCy+20});
assert.ok(Math.abs(sourceTransformLive()[1].position.xMm-(sourceTransformOriginX+18))>.1||
  Math.abs(sourceTransformLive()[1].position.yMm-sourceTransformOriginY)>.1,
  'Shift-mouse rotation pushes live, like the modern transform API');
window.onmouseup({clientX:pushCx+20,clientY:pushCy+20});
click('undo');
assert.ok(Math.abs(board().shapes[1].x-18)<.001&&
  Math.abs(board().shapes[1].y)<.001,
  'Shift-mouse rotation and its pushed neighbors undo together');
// A wall-only upright pyramid must not paint an opaque BLACK hole over a
// previously drawn solid pyramid. The modern renderer paints an even-odd
// white ring, so the interior must leave earlier pixels undisturbed.
const wallFixture=JSON.stringify({shapes:[
  {id:'solid-underneath',x:0,y:0,size:2,angle:0,outline:false,flat:false,kind:'pyramid'},
  {id:'wall-above',x:0,y:0,size:0,angle:0,outline:true,flat:false,kind:'pyramid'}
],grid:'none',snap:false,ox:0,oy:0,title:'Transparent wall compositing'});
const wallFills=[],oldFillRect=canvasContext.fillRect;
canvasContext.fillRect=function(x,y,w,h){
  wallFills.push({x,y,w,h,color:this.fillStyle});
  oldFillRect.call(this,x,y,w,h);
};
ui.importFile.files=[{size:wallFixture.length,contents:wallFixture}];
ui.importFile.onchange();
canvasContext.fillRect=oldFillRect;
const blackCutouts=wallFills.filter(p=>p.color==='#000'&&
  (p.w<canvas.width||p.h<canvas.height));
assert.equal(blackCutouts.length,0,
  'wall-only pyramid must not erase previously drawn solid light with black');
const whiteFills=wallFills.filter(p=>p.color==='white');
assert.equal(whiteFills.length,5,
  'the solid base must remain and four disjoint luminous wall bands must be painted');
const wallPpm=Number(ui.ppm.value);
const ringArea=14.2875*14.2875-(14.2875-2*3.175)*(14.2875-2*3.175);
const paintedWallArea=whiteFills.slice(1).reduce((sum,p)=>sum+p.w*p.h,0);
assert.ok(Math.abs(paintedWallArea-ringArea*wallPpm*wallPpm)<.0001,
  'the hollow wall has the physical 3.175 mm band area, with no double-painted corners');
assert.equal(board().shapes[1].outline,true,
  'the appearance correction must not change imported illumination data');
// Viewport culling must skip far-offscreen pieces without altering their saved data.
const farFixture=JSON.stringify({shapes:[
  {id:'visible',x:0,y:0,size:0,angle:0,outline:false,flat:false,kind:'pyramid'},
  {id:'hidden',x:4000,y:4000,size:2,angle:45,outline:false,flat:true,kind:'wedge',face:'rectangle'}],
  grid:'none',snap:false,ox:0,oy:0,title:'Culling verification'});
const transformsBeforeImport=drawing.transforms;
ui.importFile.files=[{size:farFixture.length,contents:farFixture}];
ui.importFile.onchange();
assert.equal(board().shapes.length,2,'offscreen pieces remain in saved board');
assert.ok(drawing.transforms-transformsBeforeImport>=1,
  'import paints the onscreen pyramid without drawing the offscreen wedge');
const transformsBeforeDiagnostics=drawing.transforms;
click('diagnostics');
assert.equal(drawing.transforms,transformsBeforeDiagnostics,
  'reading diagnostics is observational and must not repaint the board');
assert.match(ui.diagnosticOutput.textContent,/Visible pieces: 1/);
assert.match(ui.diagnosticOutput.textContent,/Offscreen skipped: 1/);
assert.match(ui.diagnosticOutput.textContent,/Repaints this session: [1-9]/);
const edgeFixture=JSON.stringify({shapes:[
  {id:'edge',x:200/Number(ui.ppm.value),y:0,size:2,angle:45,outline:false,
    flat:true,kind:'wedge',face:'rectangle'}],grid:'none',ox:0,oy:0});
const edgeBeforeImport=drawing.transforms;
ui.importFile.files=[{size:edgeFixture.length,contents:edgeFixture}];
ui.importFile.onchange();
assert.ok(drawing.transforms-edgeBeforeImport>=1,
  'import paints the rotated flat wedge intersecting the viewport edge');
const edgeBeforeDiagnostics=drawing.transforms;
click('diagnostics');
assert.equal(drawing.transforms,edgeBeforeDiagnostics,
  'diagnostic readback does not trigger another wedge repaint');

 
// A second finger joining a live one-finger drag must retain the original
// snapshot, even when the selected piece switches to move+rotate mode.
const gestureFixture=JSON.stringify({shapes:[{
  id:'transition-piece',x:0,y:0,size:0,angle:0,outline:false,
  flat:false,group:null,kind:'pyramid',face:'triangle',groupKind:'nest'
}],grid:'none',snap:false,ox:0,oy:0,title:'Gesture boundary tests'});
ui.importFile.files=[{name:'gesture.json',size:gestureFixture.length,contents:gestureFixture}];
ui.importFile.onchange();
advanceToys(500);
const gestureCenter={clientX:160,clientY:240};
canvas.onmousedown(gestureCenter);window.onmouseup(gestureCenter); // select
const atomicBefore=JSON.stringify(board());
events.touchstart(single(160,240));
events.touchmove(single(180,240));
events.touchstart(gesture(180,240)); // a second finger joins the ongoing drag
events.touchmove(gesture(195,255));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:195,clientY:255}]});
assert.notEqual(JSON.stringify(board()),atomicBefore,
  'transitioning to two-finger manipulation should transform the board');
click('undo');
assert.equal(JSON.stringify(board()),atomicBefore,
  'one Undo must restore the entire one-to-two-finger gesture, not only its latter half');
// A canceled transition must similarly roll back every movement.
events.touchstart(single(160,240));
events.touchmove(single(180,240));
events.touchstart(gesture(180,240));
events.touchmove(gesture(195,255));
events.touchcancel();
assert.equal(JSON.stringify(board()),atomicBefore,
  'touchcancel must restore the board from before the first finger moved');
// Browser focus loss must terminate an in-progress mouse drag without leaving
// a latent gesture that commits when the pointer is released later.
canvas.onmousedown(gestureCenter);
window.onmousemove({clientX:180,clientY:240});
assert.equal(typeof events['window:blur'],'function',
  'board should cancel an active mouse gesture when its window loses focus');
events['window:blur']();
window.onmouseup({clientX:180,clientY:240});
assert.equal(JSON.stringify(board()),atomicBefore,
  'blur and a subsequent mouseup must not commit an interrupted drag');
// Each kind of gesture must obey the existing 50-entry Undo memory cap,
// including repeated drag operations that bypass the checkpoint helper.
for(let k=0;k<60;k++){
  const fromX=k%2===0?160:180,toX=k%2===0?180:160;
  canvas.onmousedown({clientX:fromX,clientY:240});
  window.onmousemove({clientX:toX,clientY:240});
  window.onmouseup({clientX:toX,clientY:240});
}
for(let k=0;k<50;k++)click('undo');
const capState=JSON.stringify(board());
click('undo');
assert.equal(JSON.stringify(board()),capState,
  'a 51st Undo must not reach unbounded earlier drag history');

console.log('Dilapidated Lighthouse: gesture transitions, cancellation and bounded Undo passed.');

// Keyboard-assisted play and structure membership must preserve one-step Undo.
const keyboard=events['window:keydown'];
assert.equal(typeof keyboard,'function', 'keyboard shortcuts must be installed');
function pressKey(key,modifiers={}) {
  let prevented=false;
  keyboard({key,...modifiers,preventDefault(){prevented=true;}});
  return prevented;
}
function groupedFixture() {
  const shapes=[
    {id:'nested-small',x:0,y:0,size:0,angle:0,outline:true,flat:false,
      group:'nested-pair',kind:'pyramid',face:'triangle',groupKind:'nest'},
    {id:'nested-large',x:0,y:0,size:2,angle:0,outline:true,flat:false,
      group:'nested-pair',kind:'pyramid',face:'triangle',groupKind:'nest'}
  ];
  const data=JSON.stringify({shapes,grid:'none',snap:false,ox:0,oy:0,title:'Grouped keyboard test'});
  ui.importFile.files=[{name:'grouped.json',size:data.length,contents:data}];
  ui.importFile.onchange();
  advanceToys(500);
  canvas.onmousedown({clientX:160,clientY:240});
  window.onmouseup({clientX:160,clientY:240});
  assert.equal(board().shapes.length,2);
}
function selectGroupedPiece() {
  advanceToys(500);
  canvas.onmousedown({clientX:160,clientY:240});
  window.onmouseup({clientX:160,clientY:240});
}
groupedFixture();
const beforeKeyboard=JSON.stringify(board());
assert.equal(pressKey('ArrowRight'),true);
assert.equal(board().shapes[0].x,1,'keyboard movement moves the entire nest');
assert.equal(board().shapes[1].x,1,'keyboard movement maintains the nest geometry');
assert.equal(pressKey('z',{ctrlKey:true}),true);
assert.equal(JSON.stringify(board()),beforeKeyboard,'one keyboard Undo restores whole nest');
assert.equal(pressKey('Z',{metaKey:true,shiftKey:true}),true);
assert.equal(board().shapes[1].x,1,'Command-Shift-Z must redo keyboard movement');
pressKey('z',{metaKey:true});
selectGroupedPiece();
assert.equal(pressKey('ArrowDown',{shiftKey:true}),true);
assert.equal(board().shapes[0].y,5,'Shift arrows move five physical millimeters');
pressKey('z',{ctrlKey:true});
ui.rotationSnap.value='0';ui.rotationSnap.onchange();
selectGroupedPiece();
assert.equal(pressKey(']'),true);
assert.equal(board().shapes[0].angle,15,'rotation shortcut turns a nested structure');
assert.equal(board().shapes[1].angle,15);
pressKey('z',{ctrlKey:true});
assert.equal(JSON.stringify(board()),beforeKeyboard,'rotation Undo restores all members');
document.activeElement={tagName:'INPUT'};
assert.equal(pressKey('ArrowRight'),false, 'editing numeric controls must not move pieces');
assert.equal(JSON.stringify(board()),beforeKeyboard);
document.activeElement=null;
click('helpToggle');
assert.equal(ui.keyboardHelp.style.display,'block','help is accessible from the menu');
assert.equal(pressKey('Escape'),true);
assert.equal(ui.keyboardHelp.style.display,'none','Escape closes the help dialog');
assert.equal(pressKey('?'),true,'? opens help without a pointer');
assert.equal(ui.keyboardHelp.style.display,'block');
pressKey('Escape');
// Browser-focus interruption and Escape must both roll back gestures.
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:185,clientY:240});
assert.equal(pressKey('Escape'),true);
window.onmouseup({clientX:185,clientY:240});
assert.equal(JSON.stringify(board()),beforeKeyboard,'Escape must cancel the entire drag');
selectGroupedPiece();
// Removing or detaching one of exactly two nested pieces must clear the
// now-invalid singleton group, so no phantom structure survives in autosave.
click('detach');
assert.equal(board().shapes[0].group,null,'detaching a member clears orphan group');
assert.equal(board().shapes[1].group,null);
click('undo');
assert.equal(board().shapes[0].group,'nested-pair');
assert.equal(board().shapes[1].group,'nested-pair');
selectGroupedPiece();
assert.equal(pressKey('Delete'),true);
assert.equal(board().shapes.length,1,'Delete removes the selected pyramid');
assert.equal(board().shapes[0].group,null,'deleting a member clears orphan group');
click('undo');
assert.equal(board().shapes.length,2);
assert.equal(board().shapes[0].group,'nested-pair');
// Entropy Delete must not leave a singleton nest or stack after removing one
// member. The entire operation, including structure cleanup, is undoable.
const entropyGroup=JSON.stringify({shapes:[
 {id:'entropy-small',x:0,y:0,size:0,angle:0,outline:true,flat:false,
  kind:'pyramid',group:'entropy-nest',groupKind:'nest'},
 {id:'entropy-large',x:0,y:0,size:2,angle:0,outline:true,flat:false,
  kind:'pyramid',group:'entropy-nest',groupKind:'nest'}
],grid:'none',snap:false,ox:0,oy:0});
ui.importFile.files=[{name:'entropy-group.json',size:entropyGroup.length,contents:entropyGroup}];
ui.importFile.onchange();
click('entropy');
advanceToys(30001);advanceToys(1100);
assert.equal(board().shapes.length,1,'Entropy Delete removes one of two grouped pieces');
assert.equal(board().shapes[0].group,null,
 'Entropy Delete must not preserve orphan structure identifiers');
click('undo');
assert.equal(board().shapes.length,2);
assert.ok(board().shapes.every(p=>p.group==='entropy-nest'),
 'one Undo restores both grouped pieces and their membership');
click('entropy');

// Manual nesting must respect actual hollow upright geometry; explicit stacks
// may contain solid or repeated-size pieces without inventing natural nests.
function manualFixture(shapes) {
 const data=JSON.stringify({shapes,grid:'none',snap:false,ox:0,oy:0,title:'Manual grouping'});
 ui.importFile.files=[{name:'manual-groups.json',size:data.length,contents:data}];
 ui.importFile.onchange();
 advanceToys(500);
 canvas.onmousedown({clientX:160,clientY:240});
 window.onmouseup({clientX:160,clientY:240});
 assert.equal(board().shapes.length,shapes.length);
}
function manualPiece(id,size,outline=true,group=null,kind='pyramid',groupKind='nest') {
 return {id,x:0,y:0,size,angle:0,outline,flat:false,group,kind,
  face:'triangle',groupKind};
}
manualFixture([
 manualPiece('group-medium',1),manualPiece('group-large',2),manualPiece('group-small',0)
]);
click('stack');
let manualPieces=board().shapes;
assert.equal(new Set(manualPieces.map(p=>p.group)).size,1,
 'three different-size hollow pyramids may be nested manually');
assert.ok(manualPieces[0].group&&manualPieces.every(p=>p.groupKind==='nest'));
click('undo');
assert.ok(board().shapes.every(p=>!p.group),'manual nesting must be atomic Undo');
click('redo');
assert.ok(board().shapes.every(p=>p.group),'manual nesting must be atomic Redo');
// Rotated polygon overlap counts even when centers are farther apart than
// half the smaller pyramid's width (the previous false-negative heuristic).
manualFixture([Object.assign(manualPiece('offset-large',2),{x:13}),manualPiece('offset-small',0)]);
click('stack');
assert.ok(board().shapes.every(p=>p.group&&p.group===board().shapes[0].group),
 'manual nesting must use actual footprint overlap, not center-distance alone');
click('undo');
assert.equal(board().shapes[0].group,null);
manualFixture([manualPiece('same-size-a',1),manualPiece('same-size-b',1)]);
click('stack');
assert.ok(board().shapes.every(p=>!p.group),
 'two pyramids of the same size must never manually form a nest');
assert.match(ui.structureStatus.textContent,/No compatible/);
manualFixture([manualPiece('solid-a',1),manualPiece('solid-b',2,false)]);
click('stack');
assert.ok(board().shapes.every(p=>!p.group),
 'a solid member prevents manual nesting');
manualFixture([manualPiece('block-a',1,false,null,'block'),manualPiece('block-b',1,false,null,'block')]);
click('stack');
assert.ok(board().shapes.every(p=>!p.group),
 'blocks cannot masquerade as hollow pyramid nests');
click('stackSolid');
manualPieces=board().shapes;
assert.equal(manualPieces[0].group,manualPieces[1].group,
 'explicit stack supports two solid blocks of identical size');
assert.ok(manualPieces[0].group&&manualPieces.every(p=>p.groupKind==='stack'));
click('undo');
assert.ok(board().shapes.every(p=>!p.group),'stack creation has one Undo');
click('redo');
assert.ok(board().shapes.every(p=>p.groupKind==='stack'));
manualFixture([
 manualPiece('pair-small',0,true,'manual-pair'),
 manualPiece('pair-medium',1,true,'manual-pair'),
 manualPiece('separate-large',2)
]);
click('stack');
manualPieces=board().shapes;
assert.ok(manualPieces.every(p=>p.group&&p.group===manualPieces[0].group),
 'manual nesting must merge whole existing groups, not orphan a previous member');
click('undo');
assert.equal(board().shapes[0].group,'manual-pair');
assert.equal(board().shapes[1].group,'manual-pair');
assert.equal(board().shapes[2].group,null);
manualFixture([
 manualPiece('stack-small',0,true,'old-stack','pyramid','stack'),
 manualPiece('stack-large',2,true,'old-stack','pyramid','stack'),
 manualPiece('new-medium',1)
]);
click('stack');
assert.equal(board().shapes[2].group,null,
 'a deliberate stack cannot be silently converted into a natural nest');
assert.equal(board().shapes[0].group,'old-stack');
// A group remains physically valid after ordinary board editing and rotation.
manualFixture([manualPiece('edit-large',2),manualPiece('edit-small',0)]);
click('stack');
click('right');
assert.ok(board().shapes.every(p=>p.angle===45),
 'rotation buttons must turn a complete nest, not just the selected member');
click('undo');
assert.ok(board().shapes.every(p=>p.angle===0),
 'rotation Undo restores every member of a rigid nest');
selectGroupedPiece();
click('light');
assert.ok(board().shapes.every(p=>p.group),
 'modern Lighthouse preserves structures after changing illumination');
assert.equal(board().shapes[1].outline,false);
click('undo');
assert.ok(board().shapes.every(p=>p.group),'illumination Undo retains membership');
assert.equal(board().shapes[1].outline,true);
selectGroupedPiece();
click('size');
assert.equal(board().shapes[1].size,1);
assert.ok(board().shapes.every(p=>p.group),'size edits preserve structures');
click('size');
assert.equal(board().shapes[1].size,2);
assert.ok(board().shapes.every(p=>p.group),
 'duplicate-size explicit nests are permitted by modern Lighthouse');
assert.equal(exported().structures[0].memberIds.length,2);
click('undo');
assert.equal(board().shapes[1].size,1);
assert.ok(board().shapes.every(p=>p.group),'size Undo preserves membership');
// Physical pose changes still detach an individual member.
manualFixture([manualPiece('pose-large',2),manualPiece('pose-small',0)]);
click('stack');
selectGroupedPiece();
click('flat');
assert.ok(board().shapes.every(p=>!p.group),
 'tipping one member must remove orphan group metadata');
click('undo');
assert.ok(board().shapes.every(p=>p.group),'pose Undo restores grouping');
manualFixture([manualPiece('toggle-solid-a',1,false),manualPiece('toggle-solid-b',1,false)]);
click('stackSolid');
const solidBefore=board().shapes.map(p=>({x:p.x,y:p.y,angle:p.angle,size:p.size,outline:p.outline}));
click('structureKind');
assert.ok(board().shapes.every(p=>p.groupKind==='nest'),
 'same-size solid stacks may be explicitly relabeled as nests');
assert.deepEqual(board().shapes.map(p=>({x:p.x,y:p.y,angle:p.angle,size:p.size,outline:p.outline})),
 solidBefore,'relabel must not alter physical piece data');
assert.equal(exported().structures[0].kind,'nest');
click('undo');
assert.ok(board().shapes.every(p=>p.groupKind==='stack'),
 'unconventional kind conversion must be undoable');
manualFixture([manualPiece('toggle-hollow-a',1),manualPiece('toggle-hollow-b',2)]);
click('stackSolid');
click('structureKind');
assert.ok(board().shapes.every(p=>p.groupKind==='nest'),
 'different-size hollow stacks may become nests');
click('undo');
assert.ok(board().shapes.every(p=>p.groupKind==='stack'),
 'ordinary kind conversion remains undoable');
// An imported non-colocated stack must keep its exact poses during relabel.
manualFixture([
 Object.assign(manualPiece('imported-small',0,true,'offset-stack','pyramid','stack'),{x:-17,y:9,angle:30}),
 Object.assign(manualPiece('imported-large',2,true,'offset-stack','pyramid','stack'),{x:5,y:7,angle:90})
]);
const offsetBefore=board().shapes.map(p=>({x:p.x,y:p.y,angle:p.angle}));
click('structureKind');
assert.ok(board().shapes.every(p=>p.groupKind==='nest'));
assert.deepEqual(board().shapes.map(p=>({x:p.x,y:p.y,angle:p.angle})),
 offsetBefore,'relabel must not silently align imported member coordinates');
click('undo');
assert.deepEqual(board().shapes.map(p=>({x:p.x,y:p.y,angle:p.angle})),
 offsetBefore,'Undo restores imported poses exactly');
assert.ok(board().shapes.every(p=>p.groupKind==='stack'),
 'Undo restores imported stack type');
// Source-grounded modern BoardController.snapIntoNearestStructure acceptance.
// Modern selects exactly ONE nearest upright pyramid within 12 mm, regardless
// of full/wall illumination; it rejects duplicate sizes across full structures.
// The old overlap-based commands remain available for legacy arrangements.
manualFixture([
 Object.assign(manualPiece('far-large',2),{x:-13}),
 Object.assign(manualPiece('near-solid-medium',1,false),{x:10}),
 manualPiece('modern-small',0)
]);
const modernNearestBefore=exported();
click('snapNearestNest');
let modernNearest=exported();
assert.equal(modernNearest.structures.length,1,
 'source-modern snap should create a single structure');
assert.equal(modernNearest.structures[0].kind,'nest');
assert.deepEqual(Array.from(modernNearest.structures[0].memberIds).sort(),
 ['modern-small','near-solid-medium']);
assert.equal(modernNearest.elements.find(e=>e.id==='modern-small').position.xMm,
 modernNearest.elements.find(e=>e.id==='near-solid-medium').position.xMm,
 'all selected members align to their nearest target');
assert.equal(modernNearest.elements.find(e=>e.id==='far-large').position.xMm,
 modernNearestBefore.elements.find(e=>e.id==='far-large').position.xMm,
 'snap does not absorb farther overlapping pieces');
click('undo');
assert.deepEqual(exported().elements.map(e=>e.position),
 modernNearestBefore.elements.map(e=>e.position),
 'a source-modern snap can be undone in one step');
assert.equal(exported().structures.length,0);
click('redo');
assert.equal(exported().structures.length,1,'Redo restores modern snap membership');
manualFixture([
 Object.assign(manualPiece('out-of-range',2),{x:12.5}),
 manualPiece('range-small',0)
]);
const tooFar=JSON.stringify(exported());
click('snapNearestNest');
assert.equal(JSON.stringify(exported()),tooFar,
 'source-modern snap refuses a target even slightly past 12 mm');
manualFixture([
 Object.assign(manualPiece('same-size-neighbor',0),{x:8}),
 manualPiece('same-size-current',0)
]);
const duplicateBefore=JSON.stringify(exported());
click('snapNearestStack');
assert.equal(JSON.stringify(exported()),duplicateBefore,
 'duplicate size prevents modern nearest stack without saving Undo');
manualFixture([
 Object.assign(manualPiece('joined-large',2,true,'target-id','pyramid','stack'),{x:9}),
 Object.assign(manualPiece('joined-medium',1,false,'target-id','pyramid','stack'),{x:9}),
 manualPiece('joining-small',0)
]);
click('snapNearestStack');
const joinedModern=exported();
assert.equal(joinedModern.structures.length,1);
assert.equal(joinedModern.structures[0].id,'target-id',
 'nearest snap preserves an existing target structure identity');
assert.equal(joinedModern.structures[0].kind,'stack');
assert.equal(joinedModern.structures[0].memberIds.length,3);
assert.ok(joinedModern.elements.every(e=>e.position.xMm===
 joinedModern.elements[0].position.xMm),
 'the complete target structure is aligned rigidly');
click('undo');
assert.equal(exported().structures[0].memberIds.length,2,
 'Undo restores the target structure before merging');
manualFixture([
 Object.assign(manualPiece('flat-candidate',2),{flat:true,x:8}),
 manualPiece('upright-current',0)
]);
const flatCandidateBefore=JSON.stringify(exported());
click('snapNearestNest');
assert.equal(JSON.stringify(exported()),flatCandidateBefore,
 'a flat candidate may not join a modern snap structure');
// Modern target structures retain explicit imported member order even when
// elements appear in a different array order and their poses are offset.
// This is not cosmetic: BoardController anchors the entire snap to the
// first memberIds entry, then writes the new combined membership by size.
const importedAnchor=exported().elements.find(e=>e.id==='upright-current').position;
const makeOrdered=(id,size,x,angle)=>({
 id,size,pose:'upright',kind:'pyramid',wedgeFlatFace:'triangle',
 position:{xMm:importedAnchor.xMm+x,yMm:importedAnchor.yMm},
 headingDegrees:angle,illumination:'full'
});
const orderedBoard={
 format:'lighthouse-board',version:4,title:'Ordered import',
 underlay:'none',tableData:{},
 elements:[
  makeOrdered('order-large','large',8,45),
  makeOrdered('order-medium','medium',9,15),
  makeOrdered('order-small','small',0,0)
 ],
 structures:[{id:'ordered-target',kind:'stack',
   memberIds:['order-medium','order-large']}]
};
const orderedText=JSON.stringify(orderedBoard);
ui.importFile.files=[{name:'ordered-structure.json',size:orderedText.length,
 contents:orderedText}];
ui.importFile.onchange();
advanceToys(500);
assert.deepEqual(exported().structures[0].memberIds,
 ['order-medium','order-large'],
 'import/export preserves modern explicit member order');
canvas.onmousedown({clientX:160,clientY:240});
window.onmouseup({clientX:160,clientY:240});
click('snapNearestStack');
const orderedSnapped=exported();
assert.equal(orderedSnapped.structures.length,1);
assert.equal(orderedSnapped.structures[0].id,'ordered-target');
assert.deepEqual(orderedSnapped.structures[0].memberIds,
 ['order-large','order-medium','order-small'],
 'snapped structure membership follows modern descending size order');
assert.ok(orderedSnapped.elements.every(e=>
 Math.abs(e.position.xMm-(importedAnchor.xMm+9))<.001 &&
 Math.abs(e.headingDegrees-15)<.001),
 'nearest large candidate uses FIRST serialized medium member as anchor');
click('undo');
const orderedUndone=exported();
assert.deepEqual(orderedUndone.structures[0].memberIds,
 ['order-medium','order-large'],
 'Undo restores previous imported member ordering');
assert.ok(Math.abs(orderedUndone.elements[2].position.xMm-
 importedAnchor.xMm)<.001,'Undo restores ungrouped source pose');
click('redo');
assert.deepEqual(exported().structures[0].memberIds,
 ['order-large','order-medium','order-small'],
 'Redo restores modern structure membership order');

console.log('Dilapidated Lighthouse: nearest structure source-parity and Undo/Redo passed.');

console.log('Dilapidated Lighthouse: physically valid manual nests and explicit stacks passed.');

// Diagnostics retain a bounded window of paint durations and recent failures.
// Simulate slow paint clocks and unhandled exceptions without relying on sleep.
let diagnosticNow=0;
window.performance={now(){diagnosticNow+=44;return diagnosticNow;},
 memory:{usedJSHeapSize:10*1048576}};
for(let j=0;j<130;j++)events['window:resize']();
assert.equal(typeof window.onerror,'function');
for(let j=0;j<12;j++)window.onerror('test failure '+j,'board.html',j+1);
events['window:unhandledrejection']({reason:{message:'promise test failure'}});
click('diagnostics');
const diagnosticText=ui.diagnosticOutput.textContent;
assert.match(diagnosticText,/Recent paints sampled: 120 \/ 120/);
assert.match(diagnosticText,/Recent paint p95: 44\.0 ms/);
assert.match(diagnosticText,/Slow paints \(>33 ms\): [1-9][0-9]+/);
assert.match(diagnosticText,/JavaScript heap \(if available\): 10 MiB/);
assert.match(diagnosticText,/Runtime errors this session: 13/);
assert.match(diagnosticText,/promise test failure/);
assert.match(diagnosticText,/test failure 11/);
assert.doesNotMatch(diagnosticText,/test failure 0/,
 'only the eight latest errors are retained');

console.log('Dilapidated Lighthouse: diagnostics, toy integrity, and existing interaction regressions passed.');

// Older Safari may freeze background pages or restore them from its back-forward
// cache. Timed toys must preserve their deadlines and stop drawing in background.
assert.equal(typeof events['document:visibilitychange'],'function');
assert.equal(typeof events['window:pagehide'],'function');
assert.equal(typeof events['window:pageshow'],'function');
const backgroundFixture=JSON.stringify({shapes:[{
  id:'background-toy',x:0,y:0,size:0,angle:0,outline:false,
  flat:false,group:null,kind:'pyramid'
}],grid:'none',ox:0,oy:0});
ui.importFile.files=[{name:'background.json',size:backgroundFixture.length,
  contents:backgroundFixture}];
ui.importFile.onchange();
ui.timerSeconds.value='30';ui.timerSeconds.onchange();
click('turnTimer');
click('entropy');
assert.ok(toyIntervals.size>0,'live toys should have an active ticker');
document.hidden=true;
events['document:visibilitychange']();
events['window:pagehide'](); // duplicate suspension must be idempotent
assert.equal(toyIntervals.size,0,
  'no interval may repaint when the page becomes hidden');
advanceToys(65000);
assert.equal(board().shapes.length,1,
  'Entropy Delete must not remove pieces while Safari is in the background');
document.hidden=false;
events['window:pageshow']();
events['document:visibilitychange'](); // duplicate resume must be idempotent
assert.equal(toyIntervals.size,1,
  'resume should restore exactly one ticker');
assert.match(ui.toyStatus.innerHTML,/Turn Timer: 30s/,
  'time elapsed in the background must not consume the turn timer');
advanceToys(1000);
assert.equal(board().shapes.length,1,
  'a resumed entropy timer must not immediately delete a piece');
advanceToys(29001);
assert.equal(board().shapes.length,1,
  'Entropy Delete must still animate before removal');
advanceToys(1100);
assert.equal(board().shapes.length,0,
  'Entropy Delete resumes from its prior deadline after the tab returns');
click('entropy');
assert.equal(toyIntervals.size,0,
  'turn timer and entropy ticker should clean up when toys finish');
click('turnTimer');
events['window:pagehide'](); // Safari back-forward cache, even without hidden flag
assert.equal(toyIntervals.size,0);
advanceToys(120000);
events['window:pageshow']();
assert.equal(toyIntervals.size,1);
assert.match(ui.toyStatus.innerHTML,/Turn Timer: 30s/,
  'pagehide/pageshow should preserve the timer through back-forward cache');
click('stopTurnTimer');
assert.equal(toyIntervals.size,0);
// A removal animation already underway must be paused too, not completed
// immediately when Safari foregrounds the board.
ui.importFile.files=[{name:'fade.json',size:backgroundFixture.length,
  contents:backgroundFixture}];
ui.importFile.onchange();
click('entropy');
advanceToys(30001); // fade has begun; piece has not been deleted
document.hidden=true;
events['document:visibilitychange']();
advanceToys(60000);
document.hidden=false;
events['document:visibilitychange']();
advanceToys(1000);
assert.equal(board().shapes.length,1,
  'a partially completed deletion fade must survive a minute hidden');
advanceToys(81);
assert.equal(board().shapes.length,0,
  'the deletion fade should finish only after its remaining visible time');
click('entropy');
// Lottery should also retain its selection phase while tab visibility changes.
click('add');
click('lightLottery');
assert.match(ui.toyStatus.innerHTML,/Lottery: choosing/);
document.hidden=true;
events['document:visibilitychange']();
advanceToys(60000);
document.hidden=false;
events['document:visibilitychange']();
assert.match(ui.toyStatus.innerHTML,/Lottery: choosing/,
  'backgrounding must not silently select a winner');
// The randomized chase can last 10,120 ms before its final blackout;
// advance beyond that deadline to avoid a spurious random failure.
advanceToys(10600);
assert.match(ui.toyStatus.innerHTML,/Lottery: winner selected/);
click('stopLottery');
assert.equal(toyIntervals.size,0);
// Remote pairing must lock every local board mutation, not only canvas and
// keyboard gestures. This includes menu actions, underlays and file imports
// that finish after the lock has been enabled.
const remoteBoard=window.DilapidatedRemoteBoard;
assert.ok(remoteBoard&&remoteBoard.setRemotePaired);
const lockedBoard=exported();
const lockedDocument=JSON.stringify(lockedBoard);
click('entropy');
advanceToys(30001); // Start a destructive fade, but do not delete yet.
assert.equal(toyIntervals.size,1);
remoteBoard.setRemotePaired(true,'controller',false);
assert.equal(toyIntervals.size,0,
  'pairing stops destructive Entropy Delete work immediately');
advanceToys(2000);
assert.equal(JSON.stringify(exported()),lockedDocument,
  'pending Entropy Delete must not remove a piece after pairing');
click('add');click('clear');click('undo');click('zendoToggle');
click('entropy');advanceToys(35000);
assert.equal(JSON.stringify(exported()),lockedDocument,
  'Remote cannot start a delayed destructive toy');
assert.match(ui.remoteStatus.textContent,/Remote|Entropy Delete/);
click('save');click('saveNamed');click('deleteNamed');
click('archiveDamagedNamed');click('auto');click('resetView');
ui.ppm.value=8;ui.ppm.onchange();
ui.ppmSlider.value=7;ui.ppmSlider.oninput();
assert.equal(Number(ui.ppm.value),board().ppm,
  'locked calibration input must revert instead of changing physical scale');
assert.equal(JSON.stringify(exported()),lockedDocument,
  'locked storage and view controls must not replace a Remote board');
window.dilapidatedZendoBridge.patch({zendoVisible:true});
window.dilapidatedZendoBridge.changed({revision:42,stones:[]});
assert.equal(JSON.stringify(exported()),lockedDocument,
  'Zendo rule and stone bridge callbacks cannot bypass a Remote lock');
assert.equal(JSON.stringify(exported()),lockedDocument,
  'Controller pre-seed menu actions cannot modify the local or remote board');
ui.grid.value='chess8x8';ui.grid.onchange();
assert.equal(ui.grid.value,board().grid,'locked underlay selector restores its value');
const unsafeImport=JSON.stringify({...lockedBoard,elements:[]});
ui.importFile.files=[{name:'unsafe.json',size:unsafeImport.length,contents:unsafeImport}];
ui.importFile.onchange();
assert.equal(JSON.stringify(exported()),lockedDocument,
  'a file picker must not replace the board while waiting for a Remote seed');
assert.match(ui.importStatus.textContent,/Remote board editing is locked/);
remoteBoard.setRemotePaired(true,'controller',true);
click('entropy');
advanceToys(35000);
assert.equal(JSON.stringify(exported()),lockedDocument,
  'destructive toys stay disabled even after Controller receives a seed');
click('add');
assert.equal(exported().elements.length,lockedBoard.elements.length+1,
  'authorized Controller edit is available after an authoritative seed');
remoteBoard.setRemotePaired(false); // switching roles requires explicit disconnect
remoteBoard.setRemotePaired(true,'display',false);
// Paired Table Display input locks must not disable local visual-only toys;
// those timers and faces are independently projected to the Controller.
const tableBeforeToys=JSON.stringify(exported());
click('turnTimer');
assert.ok(remoteBoard.localRuntimeState().activeToys.includes('turnTimer'),
  'a locked Table Display can start a non-destructive timer');
click('redSweep');
assert.ok(remoteBoard.localRuntimeState().activeToys.includes('redSweep'),
  'a locked Table Display can start its local Red Sweep');
click('lightLottery');
assert.ok(remoteBoard.localRuntimeState().activeToys.includes('lightLottery'),
  'a locked Table Display can run a Light Lottery without board mutation');
assert.equal(JSON.stringify(exported()),tableBeforeToys,
  'visual-only toys must not change the authoritative board');
click('stopLottery');click('stopTurnTimer');click('redSweep');
assert.deepEqual(Array.from(remoteBoard.localRuntimeState().activeToys),[],
  'stopping all Display toys emits an empty runtime snapshot');
click('entropy');
assert.equal(JSON.stringify(exported()),tableBeforeToys,
  'a locked table still blocks destructive Entropy Delete');
assert.equal(remoteBoard.controlState().displayInteractionsEnabled,false,
  'allowing visual toy controls must not unlock pyramid editing');
// The real board command adapter must never coerce malformed packets into
// an input-unlock or an unauthorized visible-state mutation.
const initialRemoteControl=JSON.stringify(remoteBoard.controlState());
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayInteractions',enabled:'true'}),false);
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayShapesVisible',visible:null}),false);
assert.equal(remoteBoard.applyControlCommand({command:'setRipple',elementId:'missing',level:1}),false);
assert.equal(remoteBoard.applyControlCommand({command:'setRipple',elementId:'x'.repeat(129),level:1}),false);
assert.equal(remoteBoard.applyControlCommand({command:'setRipple',elementId:exported().elements[0].id,level:99}),false);
assert.equal(remoteBoard.applyControlCommand({command:'clearRipples',enabled:false,visible:1}),true,
  'known valid commands may contain ignored extra metadata');
assert.equal(JSON.stringify(remoteBoard.controlState()),initialRemoteControl,
  'rejected commands never alter display authority or ripple state');
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayShapesVisible',visible:false}),true);
assert.equal(remoteBoard.controlState().displayShapesVisible,false);
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayShapesVisible',visible:true}),true);
const rippleId=exported().elements[0].id;
assert.equal(remoteBoard.applyControlCommand({command:'setRipple',elementId:rippleId,level:2}),true);
assert.equal(remoteBoard.controlState().rippleLevels[rippleId],2);
assert.equal(remoteBoard.applyControlCommand({command:'setRipple',elementId:rippleId,level:0}),true);
assert.equal(remoteBoard.controlState().rippleLevels[rippleId],undefined);
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayInteractions',enabled:true}),true);
assert.equal(remoteBoard.controlState().displayInteractionsEnabled,true);
assert.equal(remoteBoard.applyControlCommand({command:'setDisplayInteractions',enabled:false}),true);
assert.equal(remoteBoard.controlState().displayInteractionsEnabled,false);
// Remote runtime frames are visual-only: no snapshots, Undo or toy tickers
// may be created by receiving an external timer or sweep frame.
const beforeRemoteToy=JSON.stringify(exported());
const remoteDieView={frame:null,clears:0};
window.DilapidatedDiceBubble={
 localRuntimeState(){return {kinds:['d20'],results:[19]};},
 validateRemote(value){
  if(!value||!Array.isArray(value.kinds)||!Array.isArray(value.results)||
     value.kinds.length!==1||value.kinds[0]!=='d20'||
     !Number.isInteger(value.results[0])||value.results[0]<0||
     value.results[0]>=20)return false;
  return {kinds:['d20'],results:[value.results[0]]};
 },
 applyRemote(value){remoteDieView.frame=JSON.stringify(value);return true;},
 clearRemote(){remoteDieView.frame=null;remoteDieView.clears++;}
};
assert.equal(remoteBoard.localRuntimeState().diceFaces.results[0],19,
 'local lightweight dice results are available as transient Remote state');
const beforeToyIntervalCount=toyIntervals.size;
assert.equal(remoteBoard.applyRuntime({
 origin:'modern-controller',activeToys:['turnTimer','redSweep'],
 turnTimerProgress:.5,redSweepY:.3}),true);
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.5);
const updatesBeforeReceive=localRuntimeUpdates;
assert.equal(remoteBoard.remoteRuntimeState().redSweepY,.3);
// Modern Controller publishes per-piece opacities and burst independently of
// activeToys, so one-shot Light Lottery/Hot Potato needs no compact hint.
const modernLightId=exported().elements[0].id;
const modernLightFrame={activeToys:[],effectOpacities:{
  [modernLightId]:.09},burstCenter:{xMm:60,yMm:80},burstProgress:.22};
assert.equal(remoteBoard.applyRuntime(modernLightFrame),true);
assert.equal(remoteBoard.remoteRuntimeState().effectOpacities[modernLightId],.09);
assert.equal(remoteBoard.remoteRuntimeState().burstProgress,.22);
assert.equal(remoteBoard.remoteRuntimeState().burstCenter.xMm,60);
assert.equal(remoteBoard.remoteRuntimeState().burstCenter.yMm,80);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 effectOpacities:{[modernLightId]:-1}}),false,
 'negative modern opacity must be rejected before changing the projection');
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 effectOpacities:{[modernLightId]:Infinity}}),false,
 'nonfinite modern intensity must never reach Canvas');
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 effectOpacities:{[modernLightId]:.5},burstProgress:.2}),false,
 'a winner burst with no center is invalid');
assert.equal(remoteBoard.remoteRuntimeState().burstProgress,.22,
 'invalid updates keep the previously valid winner burst');
assert.equal(remoteBoard.applyRuntime({activeToys:[],effectOpacities:{},
 burstCenter:null,burstProgress:null}),true);
assert.equal(remoteBoard.remoteRuntimeState().burstProgress,null);
assert.equal(Object.keys(remoteBoard.remoteRuntimeState().effectOpacities).length,0);
assert.equal(JSON.stringify(exported()),beforeRemoteToy,
 'incoming modern toy effects must never mutate board storage');
// Modern Ghost Paths are sent as a map of element IDs to PhysicalPoints,
// separately enabled by ghostTrailActive (not by the activeToys list).
const modernTrailAnchor=exported().elements[0].position;
const modernTrailFrame={activeToys:[],ghostTrailActive:true,ghostTrails:{
 [modernLightId]:[
  {xMm:modernTrailAnchor.xMm-20,yMm:modernTrailAnchor.yMm},
  {xMm:modernTrailAnchor.xMm-10,yMm:modernTrailAnchor.yMm},
  {xMm:modernTrailAnchor.xMm,yMm:modernTrailAnchor.yMm}]}};
assert.equal(remoteBoard.applyRuntime(modernTrailFrame),true);
assert.equal(remoteBoard.remoteRuntimeState().ghostPathsActive,true);
assert.equal(remoteBoard.remoteRuntimeState().ghostTrails[modernLightId].length,3);
assert.ok(Math.abs(
 remoteBoard.remoteRuntimeState().ghostTrails[modernLightId][0].xMm-
 remoteBoard.remoteRuntimeState().ghostTrails[modernLightId][2].xMm+20)<.01,
 'modern absolute trails must preserve a 20 mm displacement after origin conversion');
assert.equal(remoteBoard.applyRuntime({activeToys:[],ghostTrailActive:true,
 ghostTrails:{[modernLightId]:[
  {xMm:modernTrailAnchor.xMm,yMm:modernTrailAnchor.yMm},
  {xMm:Infinity,yMm:modernTrailAnchor.yMm}]}}),false);
assert.equal(remoteBoard.remoteRuntimeState().ghostTrails[modernLightId].length,3,
 'a corrupt modern trail cannot replace the last valid projection');
assert.equal(remoteBoard.applyRuntime({activeToys:[],ghostTrailActive:false,
 ghostTrails:{}}),true);
assert.equal(remoteBoard.remoteRuntimeState().ghostPathsActive,false);
// Modern transient Event Zone has no persistent activeToys entry either.
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 eventZoneCenter:{xMm:60,yMm:75},eventZoneRadiusMm:14,
 eventZoneProgress:.65,eventZoneDismiss:.2}),true);
assert.equal(remoteBoard.remoteRuntimeState().eventZone.radiusMm,14);
assert.equal(remoteBoard.remoteRuntimeState().eventZone.dismiss,.2);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 eventZoneCenter:{xMm:60,yMm:75},eventZoneRadiusMm:-1,
 eventZoneProgress:.65,eventZoneDismiss:.2}),false);
assert.equal(remoteBoard.remoteRuntimeState().eventZone.radiusMm,14);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 eventZoneCenter:null,eventZoneRadiusMm:null,eventZoneProgress:null,
 eventZoneDismiss:0}),true);
assert.equal(remoteBoard.remoteRuntimeState().eventZone,null);
// Actual Flutter Remote uses PhysicalPoint.toJson with x/y, NOT xMm/yMm.
// Mirror its source contract and test whole-frame atomicity for mixed aliases.
assert.match(modernToySource,/'x': point\.xMm/);
assert.match(modernToySource,/'y': point\.yMm/);
const trueModernBurst={activeToys:[],effectOpacities:{[modernLightId]:.31},
 burstCenter:{x:65,y:80},burstProgress:.35};
assert.equal(remoteBoard.applyRuntime(trueModernBurst),true);
assert.deepEqual(JSON.parse(JSON.stringify(remoteBoard.remoteRuntimeState().burstCenter)),
 {xMm:65,yMm:80});
const goodModernSnapshot=JSON.stringify(remoteBoard.remoteRuntimeState());
for(const bad of [{x:65,yMm:80},{x:65,y:80,xMm:61,yMm:80},
 {x:NaN,y:80},{x:65,y:Infinity},{x:10001,y:80}]){
 assert.equal(remoteBoard.applyRuntime({...trueModernBurst,burstCenter:bad}),false,
  'reject incomplete, contradictory and nonfinite modern PhysicalPoint bursts');
 assert.equal(JSON.stringify(remoteBoard.remoteRuntimeState()),goodModernSnapshot,
  'a bad modern burst must never erase the valid frame');
}
assert.equal(remoteBoard.applyRuntime({activeToys:[],ghostTrailActive:true,
 ghostTrails:{[modernLightId]:[
  {x:modernTrailAnchor.xMm-20,y:modernTrailAnchor.yMm},
  {x:modernTrailAnchor.xMm,y:modernTrailAnchor.yMm}]} }),true);
assert.equal(remoteBoard.remoteRuntimeState().ghostTrails[modernLightId].length,2);
const modernGhostSnapshot=JSON.stringify(remoteBoard.remoteRuntimeState());
assert.equal(remoteBoard.applyRuntime({activeToys:[],ghostTrailActive:true,
 ghostTrails:{[modernLightId]:[
  {x:modernTrailAnchor.xMm-20,y:modernTrailAnchor.yMm},
  {x:modernTrailAnchor.xMm,y:modernTrailAnchor.yMm,yMm:7}]}}),false);
assert.equal(JSON.stringify(remoteBoard.remoteRuntimeState()),modernGhostSnapshot);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 eventZoneCenter:{x:60,y:75},eventZoneRadiusMm:14,
 eventZoneProgress:.65,eventZoneDismiss:.2}),true);
assert.equal(remoteBoard.remoteRuntimeState().eventZone.center.xMm,60);
assert.equal(remoteBoard.remoteRuntimeState().eventZone.center.yMm,75);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 eventZoneCenter:{x:60,y:75,xMm:60,yMm:70},eventZoneRadiusMm:14,
 eventZoneProgress:.65,eventZoneDismiss:.2}),false);
const modernProjectileFrame={activeToys:[],projectiles:[{
 position:{x:28,y:34},velocity:{x:42,y:22},radiusMm:2.1,
 ricochet:true,edgeHits:2,escaping:false}],
 impacts:[{position:{x:35,y:45},lifeSeconds:.7}]};
assert.equal(remoteBoard.applyRuntime(modernProjectileFrame),true);
assert.equal(remoteBoard.remoteRuntimeState().projectiles[0].position.xMm,28);
assert.equal(remoteBoard.remoteRuntimeState().projectiles[0].velocity.yMm,22);
assert.equal(remoteBoard.remoteRuntimeState().impacts[0].position.xMm,35);
const modernProjectileSnapshot=JSON.stringify(remoteBoard.remoteRuntimeState());
assert.equal(remoteBoard.applyRuntime({...modernProjectileFrame,projectiles:[{
 ...modernProjectileFrame.projectiles[0],position:{x:28,y:34,xMm:99,yMm:34}}]}),false);
assert.equal(JSON.stringify(remoteBoard.remoteRuntimeState()),modernProjectileSnapshot);
assert.equal(remoteBoard.applyRuntime({activeToys:[]}),true);
assert.equal(JSON.stringify(exported()),beforeRemoteToy,
 'real modern x/y runtime cannot alter authoritative geometry or saves');
// Modern Constellation Draw is a transient selected-ID list, independent of
// activeToys. Ensure the same frame also clears and rejects unknown members.
const modernConstellationIds=exported().elements.slice(0,2).map(e=>e.id);
assert.equal(modernConstellationIds.length,2);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 constellationElementIds:modernConstellationIds}),true);
assert.deepEqual(Array.from(remoteBoard.remoteRuntimeState().constellationIds),
 modernConstellationIds);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 constellationElementIds:[modernConstellationIds[0],'missing-id']}),false);
assert.deepEqual(Array.from(remoteBoard.remoteRuntimeState().constellationIds),
 modernConstellationIds,'rejected Constellation frames keep the previous path');
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 constellationElementIds:[modernConstellationIds[0]]}),true,
 'a single surviving modern ID clears an unusable constellation');
assert.equal(remoteBoard.remoteRuntimeState().constellationIds.length,0);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 constellationElementIds:modernConstellationIds}),true);
assert.equal(remoteBoard.applyRuntime({activeToys:[],
 constellationElementIds:[]}),true);
assert.equal(remoteBoard.remoteRuntimeState().constellationIds.length,0);
// The modern Controller sends a continuously advancing toyClock. Preserve
// its absolute phase across reconnects rather than restarting animations.
assert.equal(remoteBoard.applyRuntime({activeToys:['triangleBounce','squareChase'],
 toyClock:17.25}),true);
assert.equal(remoteBoard.remoteRuntimeState().toyClock,17.25);
assert.equal(remoteBoard.applyRuntime({activeToys:['triangleBounce','squareChase'],
 toyClock:17.5}),true);
assert.equal(remoteBoard.remoteRuntimeState().toyClock,17.5);
assert.equal(remoteBoard.applyRuntime({activeToys:['triangleBounce'],
 toyClock:Infinity}),false);
assert.equal(remoteBoard.remoteRuntimeState().toyClock,17.5);
assert.equal(remoteBoard.applyRuntime({activeToys:[]}),true);
assert.equal(JSON.stringify(exported()),beforeRemoteToy,
 'modern traces, zones and synchronized animations must not mutate the board');

assert.equal(remoteBoard.applyRuntime({activeToys:['lightLottery'],
 lotteryChoiceId:rippleId,lotteryWinnerAge:null}),true);
assert.equal(remoteBoard.remoteRuntimeState().lotteryChoiceId,rippleId);
assert.match(ui.toyStatus.innerHTML,/Remote Lottery: choosing/);
assert.equal(remoteBoard.applyRuntime({activeToys:['lightLottery'],
 lotteryChoiceId:rippleId,lotteryWinnerAge:.4}),true);
assert.match(ui.toyStatus.innerHTML,/Remote Lottery: winner selected/);
assert.equal(remoteBoard.applyRuntime({activeToys:['lightLottery'],
 lotteryChoiceId:'not-a-real-piece',lotteryWinnerAge:.4}),false);
assert.equal(remoteBoard.applyRuntime({activeToys:['lightLottery'],
 lotteryChoiceId:rippleId,lotteryWinnerAge:2}),false);
assert.equal(remoteBoard.remoteRuntimeState().lotteryWinnerAge,.4,
 'invalid lottery frames cannot mutate the previous projection');
assert.equal(remoteBoard.applyRuntime({activeToys:['lightLottery','turnTimer'],
 turnTimerProgress:.6}),true,
 'modern Lottery without lightweight fields must not suppress supported timer visuals');
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.6);
assert.equal(remoteBoard.remoteRuntimeState().lotteryActive,false);
assert.equal(remoteBoard.applyRuntime({activeToys:['diceBubble','turnTimer'],
 diceFaces:{kinds:['d20'],results:[19]},turnTimerProgress:.4}),true);
assert.equal(remoteBoard.remoteRuntimeState().diceActive,true);
assert.equal(JSON.parse(remoteDieView.frame).results[0],19);
assert.equal(remoteBoard.applyRuntime({activeToys:['diceBubble','turnTimer'],
 diceFaces:{kinds:['d20'],results:[999]},turnTimerProgress:.8}),false);
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.4,
 'invalid dice must not partially replace the previous timer projection');
assert.equal(JSON.parse(remoteDieView.frame).results[0],19);
assert.equal(remoteBoard.applyRuntime({activeToys:['diceBubble','redSweep'],
 redSweepY:.7}),true,
 'modern Dice Bubble without lightweight face fields must not suppress other toys');
assert.equal(remoteBoard.remoteRuntimeState().diceActive,false);
assert.equal(remoteDieView.frame,null,'unsupported modern dice frames clear a stale remote die');
assert.equal(remoteBoard.applyRuntime({activeToys:['diceBubble'],
 diceFaces:{kinds:['d20'],results:[3]}}),true);
assert.equal(remoteBoard.remoteRuntimeState().diceFaces.results[0],3);
// Verify the board's Remote handler recognizes modern wireDie rather than
// silently hiding it, and preserves other toys on malformed frames.
let modernDiceConversions=0;
window.DilapidatedDiceBubble.validateModernRemote=function(frame){
 modernDiceConversions++;
 if(frame.diceBubbleCount!==2||!frame.dice||!frame.secondDice)return false;
 return {bubbles:[{kinds:['standard'],results:[5]},
                  {kinds:['d20'],results:[19]}]};
};
assert.equal(remoteBoard.applyRuntime({
 activeToys:['wireDie','turnTimer'],
 diceBubbleCount:2,
 dice:{selectedIds:['standard#1'],faces:{'standard#1':5}},
 secondDice:{selectedIds:['d20#1'],faces:{'d20#1':19}},
 turnTimerProgress:.6
}),true);
assert.equal(modernDiceConversions,1);
assert.equal(JSON.parse(remoteDieView.frame).bubbles.length,2,
 'modern paired dice must display both bubbles on the old table');
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.6);
assert.equal(remoteBoard.applyRuntime({
 activeToys:['wireDie','turnTimer'],
 diceBubbleCount:2,dice:{},turnTimerProgress:.9
}),false,'invalid modern dice must not partially replace the timer');
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.6);
assert.equal(remoteBoard.applyRuntime({activeToys:['turnTimer','redSweep'],
 turnTimerProgress:.5,redSweepY:.3}),true);
assert.match(ui.toyStatus.innerHTML,/Remote Turn Timer/);
assert.match(ui.toyStatus.innerHTML,/Remote Red Sweep/);
assert.equal(JSON.stringify(exported()),beforeRemoteToy);
assert.equal(toyIntervals.size,beforeToyIntervalCount,'remote visual frames create no timers');
assert.equal(remoteBoard.applyRuntime({
 activeToys:['turnTimer'],turnTimerProgress:3,redSweepY:.3}),false);
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,.5);
assert.equal(remoteBoard.applyRuntime({
 activeToys:['redSweep'],redSweepY:NaN}),false);
assert.equal(remoteBoard.remoteRuntimeState().redSweepY,.3);
assert.equal(remoteBoard.applyRuntime({activeToys:['redSweep'],redSweepY:.75}),true);
assert.equal(remoteBoard.remoteRuntimeState().turnTimerProgress,null);
remoteBoard.clearRemoteRuntime();
assert.equal(remoteBoard.remoteRuntimeState(),null);
assert.equal(remoteDieView.frame,null,'remote disconnect must clear the read-only dice');
assert.equal(localRuntimeUpdates,updatesBeforeReceive,
 'received toy visuals must never trigger a local runtime broadcast');
assert.doesNotMatch(ui.toyStatus.innerHTML,/Remote Turn Timer/);
assert.equal(JSON.stringify(exported()),beforeRemoteToy,
 'transient Remote runtime must not affect any saved board field');
click('clear');
assert.equal(exported().elements.length,lockedBoard.elements.length+1,
  'locked Table Display cannot clear the authoritative board via the menu');
remoteBoard.setRemotePaired(false);
click('undo');
assert.equal(exported().elements.length,lockedBoard.elements.length,
  'explicit Remote disconnect restores local board actions');
console.log('Dilapidated Remote: menu, underlay, file import and Undo authority guards passed.');

// Preserve absolute physical positions when Safari changes its logical
// viewport on orientation changes, toolbar collapse or a later reload.
const physicalOriginal=exported().elements.map(piece=>({
  id:piece.id,x:piece.position.xMm,y:piece.position.yMm
}));
const originalAutosave=saved['dilapidated-lighthouse-v1'];
const originalViewport=JSON.parse(originalAutosave);
assert.equal(originalViewport.viewportWidth,window.innerWidth);
assert.equal(originalViewport.viewportHeight,window.innerHeight);
function assertPhysicalPositions(label) {
  const actual=exported().elements;
  assert.equal(actual.length,physicalOriginal.length,label+' count');
  for(let i=0;i<actual.length;i++){
    assert.equal(actual[i].id,physicalOriginal[i].id,label+' piece identity');
    assert.ok(Math.abs(actual[i].position.xMm-physicalOriginal[i].x)<1e-7,
      label+' xMm '+i);
    assert.ok(Math.abs(actual[i].position.yMm-physicalOriginal[i].y)<1e-7,
      label+' yMm '+i);
  }
}
window.innerWidth=700;window.innerHeight=360;
events['window:resize']();
assertPhysicalPositions('portrait to landscape');
window.innerHeight=320; // Safari bars may change independently of width.
events['window:resize']();
assertPhysicalPositions('browser chrome collapse');
// Loading a snapshot written for another viewport must adapt immediately,
// not shift the absolute physical coordinates or corrupt the backup.
saved['dilapidated-lighthouse-v1']=originalAutosave;
click('load');
assertPhysicalPositions('reload saved portrait board in landscape');
assert.equal(JSON.parse(saved['dilapidated-lighthouse-v1']).viewportWidth,700);
assert.equal(JSON.parse(saved['dilapidated-lighthouse-v1']).viewportHeight,320);
// Combine cross-viewport recovery with a new device calibration. Both
// transformations must preserve the same physical origin, irrespective
// of the order in which they occur.
ui.ppm.value='7.5';ui.ppm.onchange();
assertPhysicalPositions('calibration after landscape restore');
saved['dilapidated-lighthouse-v1']=originalAutosave;
click('load');
assertPhysicalPositions('portrait snapshot at new calibration in landscape');
window.innerWidth=320;window.innerHeight=480;
events['window:resize']();
assertPhysicalPositions('return to portrait');
// Older backups lacked viewport dimensions. Continue opening them without
// interpreting their absent metadata as invalid.
const olderAutosave=JSON.parse(saved['dilapidated-lighthouse-v1']);
delete olderAutosave.viewportWidth;delete olderAutosave.viewportHeight;
saved['dilapidated-lighthouse-v1']=JSON.stringify(olderAutosave);
click('load');
assert.equal(JSON.parse(saved['dilapidated-lighthouse-v1']).viewportWidth,320);
console.log('Dilapidated Lighthouse: physical coordinates remain anchored across viewport changes, saved reloads and legacy snapshots.');

 
// FileReader is asynchronous on physical Safari devices. A late result must
// not undo edits made while reading or replace a more recent file selection.
function delayedFile(name, contents) {
  ui.importFile.files=[{name,size:contents.length,contents,defer:true}];
  ui.importFile.onchange();
  return pendingFileReads.shift();
}
function finishDelayedFile(pending) {
  pending.reader.result=pending.file.contents;
  pending.reader.onload();
}
const asynchronousBefore=JSON.stringify(board());
const asynchronousExport=exported();
const delayedOld=JSON.stringify({...asynchronousExport,title:'Late imported file'});
const lateAfterEdit=delayedFile('late.json',delayedOld);
assert.match(ui.importStatus.textContent,/Reading late\.json/);
click('add');
const editedWhileReading=JSON.stringify(board());
finishDelayedFile(lateAfterEdit);
assert.equal(JSON.stringify(board()),editedWhileReading,
  'late FileReader must not silently overwrite intervening pyramid edits');
assert.match(ui.importStatus.textContent,/Board or Remote session changed/);
click('undo');
assert.equal(JSON.stringify(board()),asynchronousBefore,
  'Undo restores the board after a refused stale file');

const slowFile=delayedFile('older.json',delayedOld);
const newerText=JSON.stringify({...asynchronousExport,title:'Latest selected file'});
const fastFile=delayedFile('newer.json',newerText);
finishDelayedFile(fastFile);
assert.equal(exported().title,'Latest selected file',
  'the most recently selected file may open before an older read finishes');
const latestMessage=ui.importStatus.textContent;
slowFile.reader.onerror();
assert.equal(ui.importStatus.textContent,latestMessage,
  'stale FileReader failures cannot replace the newer import status');
finishDelayedFile(slowFile);
assert.equal(exported().title,'Latest selected file',
  'an earlier file completing last must not overwrite the latest selection');
click('undo');
assert.equal(JSON.stringify(board()),asynchronousBefore);

const selectedBeforePairing=delayedFile('before-remote.json',delayedOld);
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
window.DilapidatedRemoteBoard.setRemotePaired(false);
finishDelayedFile(selectedBeforePairing);
assert.equal(JSON.stringify(board()),asynchronousBefore,
  'a file picked before a Remote pairing transition must not apply afterwards');
assert.match(ui.importStatus.textContent,/Board or Remote session changed/);

// An invalid later selection must also invalidate a pending earlier read.
const pendingBeforeOversize=delayedFile('pre-oversize.json',delayedOld);
ui.importFile.files=[{name:'too-large.json',size:1048577,contents:'{}'}];
ui.importFile.onchange();
finishDelayedFile(pendingBeforeOversize);
assert.equal(JSON.stringify(board()),asynchronousBefore);
assert.match(ui.importStatus.textContent,/exceeds 1 MiB/);
console.log('Dilapidated Lighthouse: asynchronous Safari file import ordering, Remote transitions and edit preservation passed.');

// An intervening drag, canceled gesture, or two-finger pan must invalidate
// the pending double-tap. Otherwise a subsequent single tap within 400 ms
// accidentally cycles the pyramid's size (or deletes a Large pyramid).
const tapFixture=JSON.stringify({shapes:[{
  id:'double-tap-boundary',x:0,y:0,size:0,angle:0,outline:false,
  flat:false,group:null,kind:'pyramid',face:'triangle',groupKind:'nest'
}],grid:'none',snap:false,ox:0,oy:0,title:'Tap gesture boundaries'});
ui.importFile.files=[{name:'tap-boundaries.json',size:tapFixture.length,contents:tapFixture}];
ui.importFile.onchange();
if(ui.gestureMode.innerHTML!=='One-finger: move')click('gestureMode');
advanceToys(500);
function quickTap(x,y){
  canvas.onmousedown({clientX:x,clientY:y});
  window.onmouseup({clientX:x,clientY:y});
}
quickTap(160,240); // establishes the first tap of a would-be double tap
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:183,clientY:240});
window.onmouseup({clientX:183,clientY:240});
const afterRealDrag=JSON.stringify(board());
assert.ok(board().shapes[0].x>3,'the intervening drag must really move the pyramid');
quickTap(183,240);
assert.equal(JSON.stringify(board()),afterRealDrag,
  'a single tap immediately after dragging must not resize the pyramid');
advanceToys(500);
quickTap(183,240);
const beforeCanceledDrag=JSON.stringify(board());
canvas.onmousedown({clientX:183,clientY:240});
window.onmousemove({clientX:203,clientY:240});
events['window:blur']();
window.onmouseup({clientX:203,clientY:240});
assert.equal(JSON.stringify(board()),beforeCanceledDrag,
  'focus loss must roll back the in-flight drag');
quickTap(183,240);
assert.equal(JSON.stringify(board()),beforeCanceledDrag,
  'a single tap after a canceled drag must not count as a double tap');
advanceToys(500);
quickTap(183,240);
const beforeTwoFingerPan=JSON.stringify(board());
events.touchstart(gesture(183,240));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:183,clientY:240}]});
quickTap(183,240);
assert.equal(JSON.stringify(board()),beforeTwoFingerPan,
  'ending a two-finger gesture must not preserve a stale double-tap window');
console.log('Dilapidated Lighthouse: completed and canceled gestures invalidate pending double taps.');

// Remote board changes used to fire from button handlers, but NOT from
// completed mouse drags, Shift-rotations or two-finger gestures. The pointer
// pipeline paints and saves directly, bypassing update()/onChange entirely.
const remoteGestureFixture=JSON.stringify({shapes:[{
  id:'remote-gesture-piece',x:0,y:0,size:0,angle:0,outline:false,
  flat:false,group:null,kind:'pyramid',face:'triangle',groupKind:'nest'
}],grid:'none',snap:false,ox:0,oy:0,title:'Remote pointer publication'});
ui.importFile.files=[{name:'remote-gesture.json',size:remoteGestureFixture.length,
  contents:remoteGestureFixture}];
ui.importFile.onchange();
if(ui.gestureMode.innerHTML!=='One-finger: move')click('gestureMode');
const remoteBridge=window.DilapidatedRemoteBoard, remotePublications=[];
remoteBridge.onChange(() => remotePublications.push(JSON.stringify(remoteBridge.exportState())));
advanceToys(600);
function remoteScreenPosition(){
  const state=board(),item=state.shapes[0];
  return {x:canvas.width/2+state.ox+item.x*state.ppm,
    y:canvas.height/2+state.oy+item.y*state.ppm};
}
let remoteAt=remoteScreenPosition();
canvas.onmousedown({clientX:remoteAt.x,clientY:remoteAt.y});
window.onmouseup({clientX:remoteAt.x,clientY:remoteAt.y});
assert.equal(remotePublications.length,0,'selection-only tap must not publish board');
canvas.onmousedown({clientX:remoteAt.x,clientY:remoteAt.y});
window.onmousemove({clientX:remoteAt.x+24,clientY:remoteAt.y});
window.onmouseup({clientX:remoteAt.x+24,clientY:remoteAt.y});
assert.equal(remotePublications.length,1,'committed drag must notify Remote once');
assert.equal(remotePublications[0],JSON.stringify(remoteBridge.exportState()),
  'Remote publication must contain the committed dragged position');
remotePublications.length=0;
remoteAt=remoteScreenPosition();
const beforeRemoteCancel=JSON.stringify(board());
canvas.onmousedown({clientX:remoteAt.x,clientY:remoteAt.y});
window.onmousemove({clientX:remoteAt.x+18,clientY:remoteAt.y});
events['window:blur']();
window.onmouseup({clientX:remoteAt.x+18,clientY:remoteAt.y});
assert.equal(JSON.stringify(board()),beforeRemoteCancel,'canceled Remote drag must roll back');
assert.equal(remotePublications.length,0,
  'canceled in-progress drag must not publish a transient board');
remoteAt=remoteScreenPosition();
canvas.onmousedown({clientX:remoteAt.x,clientY:remoteAt.y,shiftKey:true});
window.onmousemove({clientX:remoteAt.x,clientY:remoteAt.y+21});
window.onmouseup({clientX:remoteAt.x,clientY:remoteAt.y+21});
assert.equal(remotePublications.length,1,'completed Shift-rotation must notify Remote');
assert.notEqual(JSON.parse(remotePublications[0]).elements[0].headingDegrees,0,
  'Remote rotation notification must contain the changed heading');
remotePublications.length=0;
advanceToys(600);
remoteAt=remoteScreenPosition();
canvas.onmousedown({clientX:remoteAt.x,clientY:remoteAt.y});
window.onmouseup({clientX:remoteAt.x,clientY:remoteAt.y});
for(let mode=0;mode<3&&ui.rotateMode.innerHTML!=='Two-finger: rotate';mode++)click('rotateMode');
assert.equal(ui.rotateMode.innerHTML,'Two-finger: rotate');
remotePublications.length=0;
events.touchstart({preventDefault(){},touches:[
  {clientX:remoteAt.x-12,clientY:remoteAt.y},
  {clientX:remoteAt.x+12,clientY:remoteAt.y}],changedTouches:[]});
events.touchmove({preventDefault(){},touches:[
  {clientX:remoteAt.x-12,clientY:remoteAt.y},
  {clientX:remoteAt.x+1,clientY:remoteAt.y+22}],changedTouches:[]});
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:remoteAt.x-12,clientY:remoteAt.y}]});
assert.equal(remotePublications.length,1,'finished two-finger rotation must notify Remote');
remotePublications.length=0;
for(let mode=0;mode<3&&ui.rotateMode.innerHTML!=='Two-finger: direct';mode++)click('rotateMode');
assert.equal(ui.rotateMode.innerHTML,'Two-finger: direct');
remotePublications.length=0;
remoteAt=remoteScreenPosition();
function remoteTwoFinger(x,y){return {preventDefault(){},touches:[
  {clientX:x-12,clientY:y},{clientX:x+12,clientY:y}],changedTouches:[]};}
events.touchstart(remoteTwoFinger(remoteAt.x,remoteAt.y));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:remoteAt.x-12,clientY:remoteAt.y}]});
assert.equal(remotePublications.length,0,'stationary two-finger gesture must not notify');
events.touchstart(remoteTwoFinger(remoteAt.x,remoteAt.y));
events.touchmove(remoteTwoFinger(remoteAt.x+17,remoteAt.y+12));
events.touchend({preventDefault(){},touches:[],
  changedTouches:[{clientX:remoteAt.x+5,clientY:remoteAt.y+12}]});
assert.equal(remotePublications.length,1,'finished two-finger board pan must notify Remote');
assert.equal(remotePublications[0],JSON.stringify(remoteBridge.exportState()),
  'Remote pan publication must reflect the committed viewport origin');
remoteBridge.onChange(null);
console.log('Dilapidated Lighthouse: finished pointer gestures publish Remote state; canceled and stationary gestures do not.');

// The first touch in a two-finger gesture determines its piece. Previously,
 // the last tapped/selected pyramid rotated even when two fingers touched a
 // different pyramid, and touching blank space still rotated that stale piece.
const touchTargetFixture=JSON.stringify({shapes:[
 {id:'touch-left',x:-20,y:0,size:0,angle:0,outline:false,flat:false,group:null,kind:'pyramid',face:'triangle',groupKind:'nest'},
 {id:'touch-right',x:20,y:0,size:0,angle:0,outline:false,flat:false,group:null,kind:'pyramid',face:'triangle',groupKind:'nest'}
],grid:'none',snap:false,ox:0,oy:0,title:'Two-finger gesture target'});
ui.importFile.files=[{name:'touch-target.json',size:touchTargetFixture.length,contents:touchTargetFixture}];
ui.importFile.onchange();
if(ui.gestureMode.innerHTML!=='One-finger: move')click('gestureMode');
for(let t=0;t<3&&ui.rotateMode.innerHTML!=='Two-finger: rotate';t++)click('rotateMode');
assert.equal(ui.rotateMode.innerHTML,'Two-finger: rotate');
function targetScreen(id){
 const b=board(),a=b.shapes.find(item=>item.id===id);
 return {x:canvas.width/2+b.ox+a.x*b.ppm,y:canvas.height/2+b.oy+a.y*b.ppm};
}
function touchTargets(points){
 return {preventDefault(){},touches:points.map(p=>({clientX:p[0],clientY:p[1]})),
 changedTouches:points.map(p=>({clientX:p[0],clientY:p[1]}))};
}
function endTargetTouch(){
 events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:0,clientY:0}]});
}
const leftTarget=targetScreen('touch-left');
const rightTarget=targetScreen('touch-right');
advanceToys(600);
canvas.onmousedown({clientX:leftTarget.x,clientY:leftTarget.y});
window.onmouseup({clientX:leftTarget.x,clientY:leftTarget.y}); // select left
events.touchstart(touchTargets([[rightTarget.x-8,rightTarget.y]]));
events.touchstart(touchTargets([[rightTarget.x-8,rightTarget.y],[rightTarget.x+8,rightTarget.y]]));
events.touchmove(touchTargets([[rightTarget.x+8,rightTarget.y-8],[rightTarget.x+8,rightTarget.y+8]]));
endTargetTouch();
assert.ok(Math.abs(board().shapes[1].angle-90)<0.01,
 'two fingers on right must rotate right even if left was selected');
assert.equal(board().shapes[0].angle,0,'previous selection must not rotate');
const finishedRight=JSON.stringify(board());
click('undo');
assert.equal(board().shapes[1].angle,0,'gesture is a single Undo action');
click('redo');
assert.equal(JSON.stringify(board()),finishedRight,'Redo restores targeted rotation');

// Some touchscreens deliver both fingers in one touchstart event.
events.touchstart(touchTargets([[leftTarget.x-8,leftTarget.y],[leftTarget.x+8,leftTarget.y]]));
events.touchmove(touchTargets([[leftTarget.x+8,leftTarget.y-8],[leftTarget.x+8,leftTarget.y+8]]));
endTargetTouch();
assert.ok(Math.abs(board().shapes[0].angle-90)<0.01,
 'simultaneous two-finger touchstart must identify the touched left piece');
assert.ok(Math.abs(board().shapes[1].angle-90)<0.01,
 'simultaneous gesture must not rotate a previously selected right piece');

// A blank-space two-finger gesture pans regardless of selected piece.
const beforeBlankPan=board();
events.touchstart(touchTargets([[12,90]]));
events.touchstart(touchTargets([[12,90],[35,90]]));
events.touchmove(touchTargets([[52,110],[75,110]]));
endTargetTouch();
assert.ok(Math.abs(board().ox-beforeBlankPan.ox-40)<0.01,'blank touch pans horizontally');
assert.ok(Math.abs(board().oy-beforeBlankPan.oy-20)<0.01,'blank touch pans vertically');
assert.equal(board().shapes[0].angle,beforeBlankPan.shapes[0].angle);
assert.equal(board().shapes[1].angle,beforeBlankPan.shapes[1].angle);
click('undo');
assert.equal(board().ox,beforeBlankPan.ox,'Undo restores two-finger board pan');
assert.equal(board().oy,beforeBlankPan.oy);

// Default move-and-rotate mode must similarly target the touched piece.
for(let t=0;t<3&&ui.rotateMode.innerHTML!=='Two-finger: move + rotate';t++)click('rotateMode');
assert.equal(ui.rotateMode.innerHTML,'Two-finger: move + rotate');
const leftNow=targetScreen('touch-left');
const beforeCombined=board();
events.touchstart(touchTargets([[leftNow.x-8,leftNow.y]]));
events.touchstart(touchTargets([[leftNow.x-8,leftNow.y],[leftNow.x+8,leftNow.y]]));
events.touchmove(touchTargets([[leftNow.x+28,leftNow.y-8],[leftNow.x+28,leftNow.y+8]]));
endTargetTouch();
assert.ok(board().shapes[0].x>beforeCombined.shapes[0].x+3,
 'move-and-rotate translates the touched pyramid');
assert.ok(Math.abs(board().shapes[0].angle-beforeCombined.shapes[0].angle-90)<0.01,
 'move-and-rotate rotates the touched pyramid');
assert.equal(JSON.stringify(board().shapes[1]),JSON.stringify(beforeCombined.shapes[1]),
 'combined transform leaves the previously selected pyramid unchanged');

// Canceling an in-flight transform restores the board exactly.
const beforeCanceledTarget=JSON.stringify(board());
const lastLeft=targetScreen('touch-left');
events.touchstart(touchTargets([[lastLeft.x-8,lastLeft.y],[lastLeft.x+8,lastLeft.y]]));
events.touchmove(touchTargets([[lastLeft.x+28,lastLeft.y-8],[lastLeft.x+28,lastLeft.y+8]]));
events.touchcancel();
assert.equal(JSON.stringify(board()),beforeCanceledTarget,
 'touchcancel must restore moved and rotated pyramid without an Undo entry');
for(let t=0;t<3&&ui.rotateMode.innerHTML!=='Two-finger: direct';t++)click('rotateMode');
// Safari may background the page without touchcancel or blur. Treat both
// visibility loss and pagehide as interrupted gestures, never as commits.
const backgroundGestureBefore=JSON.stringify(board());
const backgroundLeft=targetScreen('touch-left');
events.touchstart(touchTargets([[backgroundLeft.x,backgroundLeft.y]]));
events.touchmove(touchTargets([[backgroundLeft.x+25,backgroundLeft.y+12]]));
// An in-progress drag intentionally has NOT been autosaved yet. Inspect the
// live Remote board projection, not the previous committed localStorage copy.
const draggedBeforeSuspend=window.DilapidatedRemoteBoard.exportState().elements[0].position.xMm;
const committedBeforeDrag=JSON.parse(backgroundGestureBefore).shapes[0].x+
  (canvas.width/2+JSON.parse(backgroundGestureBefore).ox)/JSON.parse(backgroundGestureBefore).ppm;
assert.ok(Math.abs(draggedBeforeSuspend-committedBeforeDrag)>1,
 'test must actually displace the touched pyramid before suspension');
assert.equal(JSON.stringify(board()),backgroundGestureBefore,
 'an unfinished drag must not overwrite the committed autosave');
document.hidden=true;
events['document:visibilitychange']();
assert.equal(JSON.stringify(board()),backgroundGestureBefore,
 'visibilitychange to hidden must roll back the unfinished drag');
document.hidden=false;
events['document:visibilitychange']();
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:backgroundLeft.x+25,clientY:backgroundLeft.y+12}]});
assert.equal(JSON.stringify(board()),backgroundGestureBefore,
 'late touchend after visibility loss must not re-commit a canceled drag');
for(let t=0;t<3&&ui.rotateMode.innerHTML!=='Two-finger: rotate';t++)click('rotateMode');
const backgroundRight=targetScreen('touch-right');
events.touchstart(touchTargets([[backgroundRight.x-8,backgroundRight.y]]));
events.touchstart(touchTargets([[backgroundRight.x-8,backgroundRight.y],[backgroundRight.x+8,backgroundRight.y]]));
events.touchmove(touchTargets([[backgroundRight.x+8,backgroundRight.y-8],[backgroundRight.x+8,backgroundRight.y+8]]));
assert.notEqual(window.DilapidatedRemoteBoard.exportState().elements[1].headingDegrees,
 JSON.parse(backgroundGestureBefore).shapes[1].angle,
 'test must actually rotate the second pyramid before pagehide');
events['window:pagehide']();
assert.equal(JSON.stringify(board()),backgroundGestureBefore,
 'pagehide must roll back unfinished two-finger rotation');
events['window:pageshow']();
for(let t=0;t<3&&ui.rotateMode.innerHTML!=='Two-finger: direct';t++)click('rotateMode');
console.log('Dilapidated Lighthouse: Safari visibility loss/pagehide roll back unfinished gestures.');

console.log('Dilapidated Lighthouse: two-finger gesture target, blank-space pan, simultaneous starts, Undo and cancellation passed.');

// Safari may reorder TouchList without changing finger identity. Rotations
// must not jump by 180 degrees; replaced or extra fingers must roll back
// the entire in-flight gesture without adding a saved Undo state.
const identityFixture=touchTargetFixture;
ui.importFile.files=[{name:'touch-identities.json',size:identityFixture.length,contents:identityFixture}];
ui.importFile.onchange();
if(ui.gestureMode.innerHTML!=='One-finger: move')click('gestureMode');
for(let n=0;n<3&&ui.rotateMode.innerHTML!=='Two-finger: rotate';n++)click('rotateMode');
function identified(points){
 return {preventDefault(){},touches:points.map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]})),
  changedTouches:points.map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]}))};
}
function endIdentified(id,x,y){
 events.touchend({preventDefault(){},touches:[],
  changedTouches:[{identifier:id,clientX:x,clientY:y}]});
}
let stableBoard=JSON.stringify(board()),stableLeft=targetScreen('touch-left');
events.touchstart(identified([[101,stableLeft.x-8,stableLeft.y],[102,stableLeft.x+8,stableLeft.y]]));
// In the move event the array order reverses, but identifier 101 remains
// the first finger. Only its actual angle to identifier 102 matters.
events.touchmove(identified([[102,stableLeft.x+8,stableLeft.y+8],
 [101,stableLeft.x+8,stableLeft.y-8]]));
endIdentified(101,stableLeft.x+8,stableLeft.y-8);
assert.ok(Math.abs(board().shapes[0].angle-90)<.01,
 'TouchList reordering must not reverse the direction of rotation');
click('undo');
assert.equal(JSON.stringify(board()),stableBoard,
 'reordered two-finger gesture should still have one coherent Undo');

// A different finger cannot hijack a drag when the original finger has
// disappeared from TouchList without touchend or touchcancel.
stableBoard=JSON.stringify(board());
stableLeft=targetScreen('touch-left');
const liveBeforeIdentityDrag=JSON.stringify(window.DilapidatedRemoteBoard.exportState());
events.touchstart(identified([[201,stableLeft.x,stableLeft.y]]));
events.touchmove(identified([[201,stableLeft.x+28,stableLeft.y+5]]));
assert.notEqual(JSON.stringify(window.DilapidatedRemoteBoard.exportState()),liveBeforeIdentityDrag,
 'identity test must first establish a real in-flight board movement');
events.touchmove(identified([[202,stableLeft.x+48,stableLeft.y+15]]));
endIdentified(202,stableLeft.x+48,stableLeft.y+15);
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.exportState()),liveBeforeIdentityDrag,
 'replacement finger must cancel and restore the original piece position');
assert.equal(JSON.stringify(board()),stableBoard,
 'replacement finger cannot commit a board autosave');

// More than two fingers cancel and block the gesture until every touch
// releases, rather than applying an arbitrary two-finger rotation.
const liveBeforeThird=JSON.stringify(window.DilapidatedRemoteBoard.exportState());
events.touchstart(identified([[301,stableLeft.x-8,stableLeft.y],[302,stableLeft.x+8,stableLeft.y]]));
events.touchmove(identified([[301,stableLeft.x+8,stableLeft.y-8],[302,stableLeft.x+8,stableLeft.y+8]]));
assert.notEqual(JSON.stringify(window.DilapidatedRemoteBoard.exportState()),liveBeforeThird,
 'third-finger test must first rotate the actual board');
events.touchstart(identified([[301,stableLeft.x+8,stableLeft.y-8],
 [302,stableLeft.x+8,stableLeft.y+8],[303,stableLeft.x+35,stableLeft.y+35]]));
events.touchmove(identified([[301,stableLeft.x+15,stableLeft.y-8],
 [302,stableLeft.x+15,stableLeft.y+8]]));
endIdentified(303,stableLeft.x+35,stableLeft.y+35);
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.exportState()),liveBeforeThird,
 'third finger and residual movements must not commit the canceled rotation');
assert.equal(JSON.stringify(board()),stableBoard);

// Ending one of two fingers and starting a replacement before the other
// releases also invalidates the original gesture.
events.touchstart(identified([[401,stableLeft.x-8,stableLeft.y],[402,stableLeft.x+8,stableLeft.y]]));
events.touchmove(identified([[401,stableLeft.x+8,stableLeft.y-8],[402,stableLeft.x+8,stableLeft.y+8]]));
events.touchend({preventDefault(){},touches:[
 {identifier:401,clientX:stableLeft.x+8,clientY:stableLeft.y-8}],
 changedTouches:[{identifier:402,clientX:stableLeft.x+8,clientY:stableLeft.y+8}]});
events.touchstart(identified([[401,stableLeft.x+8,stableLeft.y-8],
 [403,stableLeft.x+8,stableLeft.y+8]]));
endIdentified(403,stableLeft.x+8,stableLeft.y+8);
assert.equal(JSON.stringify(board()),stableBoard,
 'new second finger cannot silently take over a partly ended rotation');

// A fresh gesture after cancellation must work normally.
events.touchstart(identified([[501,stableLeft.x-8,stableLeft.y],[502,stableLeft.x+8,stableLeft.y]]));
events.touchmove(identified([[501,stableLeft.x+8,stableLeft.y-8],[502,stableLeft.x+8,stableLeft.y+8]]));
endIdentified(501,stableLeft.x+8,stableLeft.y-8);
assert.ok(Math.abs(board().shapes[0].angle-90)<.01,'touch tracking must reset after all fingers release');
click('undo');
assert.equal(JSON.stringify(board()),stableBoard);
console.log('Dilapidated Lighthouse: stable touch identifiers, replacement/third finger rollback, and fresh gesture recovery passed.');


console.log('Dilapidated Lighthouse: Safari background toy suspension and deadline recovery passed.');


// Modern BoardController.beginTransform drops imported structures whose members
// have different positions/headings or are flat. A lightweight gesture must
// never teleport the untouched members of such a record.
function offsetTransformFixture(){
 manualFixture([
  Object.assign(manualPiece('gesture-left',0,true,'gesture-offset','pyramid','stack'),
   {x:0,y:0,angle:0}),
  Object.assign(manualPiece('gesture-right',0,true,'gesture-offset','pyramid','stack'),
   {x:80,y:0,angle:45})
 ]);
 assert.equal(exported().structures.length,1,'offset structure imports intact');
 return JSON.stringify(board());
}
function gesturePosition(id){
 const state=board(),p=state.shapes.find(x=>x.id===id);
 assert.ok(p,'fixture piece '+id);
 return {x:canvas.width/2+state.ox+p.x*state.ppm,
   y:canvas.height/2+state.oy+p.y*state.ppm};
}
let initialOffset=offsetTransformFixture();
let origin=gesturePosition('gesture-left');
advanceToys(500);
canvas.onmousedown({clientX:origin.x,clientY:origin.y});
window.onmouseup({clientX:origin.x,clientY:origin.y});
assert.equal(exported().structures.length,1,'selection alone preserves unusual stack');
canvas.onmousedown({clientX:origin.x,clientY:origin.y});
window.onmousemove({clientX:origin.x+28,clientY:origin.y+12});
window.onmouseup({clientX:origin.x+28,clientY:origin.y+12});
let transformed=board().shapes;
assert.ok(transformed[0].x>3&&Math.abs(transformed[1].x-80)<.001,
 'dragging an offset stack moves only the actual touched pyramid');
assert.ok(transformed.every(x=>!x.group),
 'actual drag dissolves the entire unaligned structure');
assert.equal(exported().structures.length,0);
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'one Undo restores the entire structure and original coordinates');
click('redo');
assert.equal(exported().structures.length,0,'Redo reapplies the separated drag');
click('undo');
origin=gesturePosition('gesture-left');
canvas.onmousedown({clientX:origin.x,clientY:origin.y});
window.onmousemove({clientX:origin.x+22,clientY:origin.y+10});
assert.equal(window.DilapidatedRemoteBoard.exportState().structures.length,0,
 'unfinished drag actually removes the unaligned structure in live state');
events['window:blur']();
assert.equal(JSON.stringify(board()),initialOffset,
 'canceled drag must restore the original unaligned structure');
assert.equal(window.DilapidatedRemoteBoard.exportState().structures.length,1,
 'canceled drag restores structure to live export as well');

// A Shift-mouse rotation must detach only when a nonzero transform occurs.
initialOffset=offsetTransformFixture();
origin=gesturePosition('gesture-left');
canvas.onmousedown({clientX:origin.x+5,clientY:origin.y,shiftKey:true});
window.onmouseup({clientX:origin.x+5,clientY:origin.y});
assert.equal(exported().structures.length,1,
 'stationary Shift selection must preserve imported grouping');
canvas.onmousedown({clientX:origin.x+5,clientY:origin.y,shiftKey:true});
window.onmousemove({clientX:origin.x,clientY:origin.y+25});
window.onmouseup({clientX:origin.x,clientY:origin.y+25});
transformed=board().shapes;
assert.ok(transformed[0].angle>10&&transformed[1].angle===45,
 'Shift rotation affects only touched member of nonaligned group');
assert.equal(exported().structures.length,0);
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'Shift rotation Undo recovers original unaligned structure');

// Two-finger rotation has the same semantics, without moving other members.
initialOffset=offsetTransformFixture();
origin=gesturePosition('gesture-left');
for(let n=0;n<3&&ui.rotateMode.innerHTML!=='Two-finger: rotate';n++)click('rotateMode');
assert.equal(ui.rotateMode.innerHTML,'Two-finger: rotate');
events.touchstart(touchTargets([[origin.x-8,origin.y]]));
events.touchstart(touchTargets([[origin.x-8,origin.y],[origin.x+8,origin.y]]));
events.touchmove(touchTargets([[origin.x+8,origin.y-8],[origin.x+8,origin.y+8]]));
endTargetTouch();
transformed=board().shapes;
assert.ok(Math.abs(transformed[0].angle)>45&&transformed[1].angle===45,
 'two-finger rotation must not rotate the distant grouped element');
assert.equal(exported().structures.length,0);
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'two-finger Undo restores the structure and both member headings');

// Co-located, identically headed upright pieces do remain rigid.
manualFixture([
 manualPiece('aligned-big',2,true,'aligned-transform'),
 manualPiece('aligned-small',0,true,'aligned-transform')
]);
origin=gesturePosition('aligned-small');
canvas.onmousedown({clientX:origin.x,clientY:origin.y});
window.onmousemove({clientX:origin.x+28,clientY:origin.y+12});
window.onmouseup({clientX:origin.x+28,clientY:origin.y+12});
transformed=board().shapes;
assert.ok(Math.abs(transformed[0].x-transformed[1].x)<.001&&transformed[0].x>3,
 'aligned nest must translate rigidly');
assert.equal(exported().structures.length,1,
 'aligned nest remains grouped after drag');
console.log('Dilapidated Lighthouse: offset structures detach on drag and rotation; Undo, cancellation and aligned rigid gestures passed.');

// Modern BoardController.toggleIllumination refuses a flat piece. A no-op
// must also avoid creating an invisible Undo step or rewriting the board.
const beforeFlatLightImport=JSON.stringify(board());
manualFixture([Object.assign(manualPiece('illumination-flat',0,true),{flat:true})]);
const flatLightBefore=JSON.stringify(board());
assert.equal(window.DilapidatedRemoteBoard.selectedId(),'illumination-flat',
 'flat illumination fixture must select the actual flat piece');
click('light');
assert.equal(JSON.stringify(board()),flatLightBefore,
 'illumination on a flat pyramid must not change its saved pattern or pose');
assert.equal(exported().elements[0].illumination,'wall',
 'flat piece illumination metadata must be preserved for standing again');
click('undo');
assert.equal(JSON.stringify(board()),beforeFlatLightImport,
 'flat illumination no-op must not push a phantom Undo entry');
// The same illumination toggle is still permitted for upright shapes.
manualFixture([manualPiece('illumination-upright',0,true)]);
click('light');
assert.equal(exported().elements[0].illumination,'full',
 'upright illumination toggle must still change wall to full');
click('undo');
assert.equal(exported().elements[0].illumination,'wall',
 'upright illumination toggle must remain undoable');
console.log('Dilapidated Lighthouse: flat illumination is a non-mutating action; upright illumination remains undoable.');


// Import is a gesture boundary: a double-tap started on the outgoing board
// must not resize a new pyramid at the same physical screen coordinates.
manualFixture([manualPiece('outgoing-tap',0,false)]);
advanceToys(500);
let transitionTap=gesturePosition('outgoing-tap');
canvas.onmousedown({clientX:transitionTap.x,clientY:transitionTap.y});
window.onmouseup({clientX:transitionTap.x,clientY:transitionTap.y});
const newTapFixture=JSON.stringify({
  shapes:[manualPiece('incoming-tap',0,false)],grid:'none',snap:false,
  ox:0,oy:0,title:'Freshly imported'
});
ui.importFile.files=[{name:'incoming-tap.json',size:newTapFixture.length,
  contents:newTapFixture}];
ui.importFile.onchange();
transitionTap=gesturePosition('incoming-tap');
const beforeNewSelection=JSON.stringify(board());
canvas.onmousedown({clientX:transitionTap.x,clientY:transitionTap.y});
window.onmouseup({clientX:transitionTap.x,clientY:transitionTap.y});
assert.equal(JSON.stringify(board()),beforeNewSelection,
 'import must clear the previous board double-tap window before selection');
assert.equal(exported().elements[0].size,'small',
 'selecting new board immediately after import must never resize its piece');

// Re-importing a byte-identical board must also close the old tap window;
// it creates no Undo entry but is still a new user interaction boundary.
advanceToys(500);
transitionTap=gesturePosition('incoming-tap');
canvas.onmousedown({clientX:transitionTap.x,clientY:transitionTap.y});
window.onmouseup({clientX:transitionTap.x,clientY:transitionTap.y});
const identicalImport=JSON.stringify(board());
ui.importFile.files=[{name:'same-board.json',size:identicalImport.length,
  contents:identicalImport}];
ui.importFile.onchange();
const identicalBeforeTap=JSON.stringify(board());
canvas.onmousedown({clientX:transitionTap.x,clientY:transitionTap.y});
window.onmouseup({clientX:transitionTap.x,clientY:transitionTap.y});
assert.equal(JSON.stringify(board()),identicalBeforeTap,
 'byte-identical import must still clear the prior double-tap window');
console.log('Dilapidated Lighthouse: both changed and identical imports expire old double-taps.');


// Keyboard arrows, bracket rotation and toolbar rotations must not move or
// rotate untouched, displaced members of an imported structure. This is the
// same beginTransform alignment rule as one/two-finger drag and Shift-rotate.
initialOffset=offsetTransformFixture();
assert.equal(pressKey('ArrowRight'),true,'keyboard arrow is handled');
transformed=board().shapes;
assert.equal(transformed[0].x,1,'arrow nudges the selected imported member');
assert.equal(transformed[1].x,80,'arrow must leave the offset member untouched');
assert.equal(exported().structures.length,0,'arrow splits the unaligned structure');
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'one Undo restores the imported group and its exact positions after keyboard nudge');

initialOffset=offsetTransformFixture();
assert.equal(pressKey(']'),true,'bracket rotation is handled');
transformed=board().shapes;
assert.notEqual(transformed[0].angle,0,'keyboard rotates the selected member');
assert.equal(transformed[1].angle,45,'keyboard must not rotate distant member');
assert.equal(exported().structures.length,0,'keyboard rotation splits unaligned structure');
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'one Undo restores the whole imported group after keyboard rotation');

initialOffset=offsetTransformFixture();
click('right');
transformed=board().shapes;
assert.equal(transformed[0].angle,45,'right button rotates selected piece 45 degrees');
assert.equal(transformed[1].angle,45,'right button leaves distant member unchanged');
assert.equal(exported().structures.length,0,'toolbar rotation splits unaligned structure');
click('undo');
assert.equal(JSON.stringify(board()),initialOffset,
 'one Undo restores group membership and orientation after toolbar rotation');
console.log('Dilapidated Lighthouse: keyboard and toolbar transforms detach offset imported structures atomically.');


// A board replacement is a new tap sequence even if it occurs less than
// 400 ms after the preceding selection. This covers every load() caller,
// not only file imports, and new/clear which does not use load().
function tapAt(position){
 canvas.onmousedown({clientX:position.x,clientY:position.y});
 window.onmouseup({clientX:position.x,clientY:position.y});
}
manualFixture([manualPiece('tap-undo-boundary',0,false)]);
click('size');
advanceToys(500);
let loadBoundaryPosition=gesturePosition('tap-undo-boundary');
tapAt(loadBoundaryPosition);
click('undo');
const undoBoundary=JSON.stringify(board());
tapAt(gesturePosition('tap-undo-boundary'));
assert.equal(JSON.stringify(board()),undoBoundary,
 'first tap after Undo must select, not resize the restored board');
click('redo');
const redoBoundary=JSON.stringify(board());
tapAt(gesturePosition('tap-undo-boundary'));
assert.equal(JSON.stringify(board()),redoBoundary,
 'first tap after Redo must not count against the previous board');

manualFixture([manualPiece('tap-old-remote',0,false)]);
advanceToys(500);
tapAt(gesturePosition('tap-old-remote'));
const remoteTapSeed=exported();
remoteTapSeed.elements[0].id='tap-new-remote';
remoteTapSeed.title='Fresh Remote authority';
assert.equal(window.DilapidatedRemoteBoard.applyProposal(remoteTapSeed,'seed'),true);
const remoteTapBoundary=JSON.stringify(board());
tapAt(gesturePosition('tap-new-remote'));
assert.equal(JSON.stringify(board()),remoteTapBoundary,
 'the first tap after a Remote seed must not resize/delete its replacement');
assert.equal(exported().elements[0].size,'small');

manualFixture([manualPiece('tap-clear-boundary',0,false)]);
advanceToys(500);
tapAt(gesturePosition('tap-clear-boundary'));
click('clear');
assert.equal(board().shapes.length,0);
tapAt({x:canvas.width/2,y:canvas.height/2});
assert.equal(board().shapes.length,0,
 'first blank tap after New/Clear must not add a piece from the old double-tap');
console.log('Dilapidated Lighthouse: Undo, Redo, Remote seed and New/Clear expire prior double-tap state.');


// Replacing a board must invalidate the gesture's OLD piece index. Otherwise
// mouseup after a Remote seed could move or mutate a different new pyramid.
manualFixture([manualPiece('drag-old',0,false)]);
advanceToys(500);
let stalePointer=gesturePosition('drag-old');
canvas.onmousedown({clientX:stalePointer.x,clientY:stalePointer.y});
window.onmousemove({clientX:stalePointer.x+26,clientY:stalePointer.y+6});
const replacementMidDrag=exported();
replacementMidDrag.elements[0].id='drag-replacement';
replacementMidDrag.elements[0].position.xMm+=60;
assert.equal(remoteBoard.applyProposal(replacementMidDrag,'seed'),true,
 'Remote authoritative seed replaces the board during a local drag');
const afterRemoteReplacement=JSON.stringify(exported());
window.onmousemove({clientX:stalePointer.x+70,clientY:stalePointer.y+6});
window.onmouseup({clientX:stalePointer.x+70,clientY:stalePointer.y+6});
assert.equal(JSON.stringify(exported()),afterRemoteReplacement,
 'late mouse move/up cannot mutate a different piece on the replaced board');
assert.equal(exported().elements[0].id,'drag-replacement');

manualFixture([manualPiece('clear-in-progress',0,false)]);
const beforeClearInProgress=JSON.stringify(board());
advanceToys(500);
stalePointer=gesturePosition('clear-in-progress');
canvas.onmousedown({clientX:stalePointer.x,clientY:stalePointer.y});
window.onmousemove({clientX:stalePointer.x+28,clientY:stalePointer.y+7});
click('clear');
assert.equal(board().shapes.length,0);
window.onmousemove({clientX:stalePointer.x+60,clientY:stalePointer.y+7});
window.onmouseup({clientX:stalePointer.x+60,clientY:stalePointer.y+7});
assert.equal(board().shapes.length,0,
 'late mouseup following Clear cannot index or resurrect a removed pyramid');
click('undo');
assert.equal(JSON.stringify(board()),beforeClearInProgress,
 'one Undo restores the coherent pre-drag board, not a half-moved piece');

manualFixture([manualPiece('disconnect-in-progress',0,false)]);
remoteBoard.setRemotePaired(true,'controller',true);
const beforeDisconnectDrag=JSON.stringify(exported());
advanceToys(500);
stalePointer=gesturePosition('disconnect-in-progress');
canvas.onmousedown({clientX:stalePointer.x,clientY:stalePointer.y});
window.onmousemove({clientX:stalePointer.x+25,clientY:stalePointer.y});
remoteBoard.setRemotePaired(false);
window.onmouseup({clientX:stalePointer.x+25,clientY:stalePointer.y});
assert.equal(JSON.stringify(exported()),beforeDisconnectDrag,
 'disconnect during an active gesture rolls back rather than committing stale input');

// Snap is persisted board state, not a harmless local display preference.
// A pre-seed Controller or input-locked Display must not change it.
const beforeLockedSnap=JSON.stringify(board());
remoteBoard.setRemotePaired(true,'controller',false);
click('snap');
assert.equal(JSON.stringify(board()),beforeLockedSnap,
 'Remote edit lock blocks Snap and preserves the saved board and Undo history');
remoteBoard.setRemotePaired(true,'controller',true);
click('snap');
assert.notEqual(JSON.stringify(board()),beforeLockedSnap,
 'the authorized Controller may still change board Snap');
remoteBoard.setRemotePaired(false);
console.log('Dilapidated Lighthouse: replacement, Clear, Remote disconnect, and locked Snap isolate in-flight gestures.');


// Importing over an unfinished drag must record the previous committed pose
// for Undo, never the transient coordinates rendered during pointer movement.
manualFixture([manualPiece('before-mid-drag-import',0,false)]);
const stableBeforeMidDrag=JSON.stringify(board());
advanceToys(500);
stalePointer=gesturePosition('before-mid-drag-import');
canvas.onmousedown({clientX:stalePointer.x,clientY:stalePointer.y});
window.onmousemove({clientX:stalePointer.x+30,clientY:stalePointer.y+6});
const midDragImport=JSON.stringify({
 shapes:[manualPiece('after-mid-drag-import',0,false)],
 grid:'none',snap:false,ox:0,oy:0,title:'Import ends old gesture'
});
ui.importFile.files=[{name:'mid-drag-import.json',size:midDragImport.length,
 contents:midDragImport}];
ui.importFile.onchange();
window.onmouseup({clientX:stalePointer.x+30,clientY:stalePointer.y+6});
assert.equal(board().shapes[0].id,'after-mid-drag-import');
click('undo');
assert.equal(JSON.stringify(board()),stableBeforeMidDrag,
 'Undo after importing mid-drag restores the coherent original position');
console.log('Dilapidated Lighthouse: file import Undo excludes unfinished movement.');


// An already empty/new table has no new persisted state to clear. Repeating
// New must not place an empty phantom snapshot ahead of the real Undo target.
manualFixture([manualPiece('clear-once',0,false)]);
const beforeRepeatedClear=JSON.stringify(board());
click('clear');
assert.equal(board().shapes.length,0);
click('clear');
assert.equal(board().shapes.length,0);
click('undo');
assert.equal(JSON.stringify(board()),beforeRepeatedClear,
 'Undo after repeated New must restore the one real cleared board');
console.log('Dilapidated Lighthouse: repeated New does not consume a phantom Undo.');

// Keyboard nudges and rotations interrupt the tap sequence just as toolbar
// buttons do: first tap, key action, tap is NOT a same-target double tap.
manualFixture([manualPiece('tap-arrow',0,false)]);
advanceToys(500);
tapAt(gesturePosition('tap-arrow'));
assert.equal(pressKey('ArrowRight'),true);
const afterKeyboardNudge=JSON.stringify(board());
tapAt(gesturePosition('tap-arrow'));
assert.equal(JSON.stringify(board()),afterKeyboardNudge,
 'first tap after keyboard nudge selects without resizing the piece');

manualFixture([manualPiece('tap-bracket',0,false)]);
advanceToys(500);
tapAt(gesturePosition('tap-bracket'));
assert.equal(pressKey(']'),true);
const afterKeyboardTurn=JSON.stringify(board());
tapAt(gesturePosition('tap-bracket'));
assert.equal(JSON.stringify(board()),afterKeyboardTurn,
 'first tap after bracket rotation selects without resizing the piece');
console.log('Dilapidated Lighthouse: keyboard transforms end stale double-tap sequences.');

// Two adjacent footprints can be tapped fewer than 35 CSS pixels apart,
// without the taps addressing the same element. Selection must not turn
// into an accidental resize/delete merely because taps are close in time.
manualFixture([
 Object.assign(manualPiece('tap-neighbor-left',0,false),{x:-7.5}),
 Object.assign(manualPiece('tap-neighbor-right',0,false),{x:7.5})
]);
advanceToys(500);
const nearby=board(),tapOriginX=canvas.width/2+nearby.ox,
 tapOriginY=canvas.height/2+nearby.oy;
const leftEdgeTap={x:tapOriginX-2*nearby.ppm,y:tapOriginY};
const rightEdgeTap={x:tapOriginX+2*nearby.ppm,y:tapOriginY};
assert.ok(rightEdgeTap.x-leftEdgeTap.x<35,'edge taps satisfy old timing+distance test');
tapAt(leftEdgeTap);
const beforeNeighborTap=JSON.stringify(board());
tapAt(rightEdgeTap);
assert.equal(JSON.stringify(board()),beforeNeighborTap,
 'rapidly selecting a neighboring pyramid must not resize or delete it');
assert.equal(remoteBoard.selectedId(),'tap-neighbor-right',
 'second neighboring tap must select its actual target');
tapAt(rightEdgeTap);
assert.equal(board().shapes[0].size,0,
 'double tap on the right must not resize the left pyramid');
assert.equal(board().shapes[1].size,1,
 'two consecutive taps on the same right pyramid still resize it');
click('undo');
assert.equal(JSON.stringify(board()),beforeNeighborTap,
 'a real double-tap resize remains a single Undo operation');

// A nearby blank-to-piece transition must similarly select the piece, not
// double-tap it. Use a point beyond the hit tolerance near the lower edge.
advanceToys(500);
const justOutside={x:tapOriginX+7.5*nearby.ppm,y:tapOriginY+10*nearby.ppm};
const justInside={x:justOutside.x,y:tapOriginY+5*nearby.ppm};
tapAt(justOutside);
const beforeBlankToPiece=JSON.stringify(board());
tapAt(justInside);
assert.equal(JSON.stringify(board()),beforeBlankToPiece,
 'blank then nearby pyramid must be selection, not a double-tap mutation');
assert.equal(remoteBoard.selectedId(),'tap-neighbor-right');
console.log('Dilapidated Lighthouse: double taps require one stable piece identity (or two blank taps).');

// Repeating Nest or Stack on an already matching group, without acquiring
// another overlapping piece, cannot silently alter group IDs, physical poses
// or the Undo history of imported structures.
const beforeExistingNest=JSON.stringify(board());
manualFixture([
 manualPiece('no-op-nest-large',2,true,'stable-nest'),
 Object.assign(manualPiece('no-op-nest-small',0,true,'stable-nest'),{x:8})
]);
const existingNest=JSON.stringify(board());
click('stack');
assert.equal(JSON.stringify(board()),existingNest,
 'repeating Nest must preserve the existing group identity and physical poses');
click('undo');
assert.equal(JSON.stringify(board()),beforeExistingNest,
 'repeating Nest must not add a phantom Undo entry');

const beforeExistingStack=JSON.stringify(board());
manualFixture([
 Object.assign(manualPiece('no-op-stack-large',2,false,'stable-stack','pyramid','stack'),{x:0}),
 Object.assign(manualPiece('no-op-stack-small',0,false,'stable-stack','pyramid','stack'),{x:8})
]);
const existingStack=JSON.stringify(board());
click('stackSolid');
assert.equal(JSON.stringify(board()),existingStack,
 'repeating Stack must not recenter offset imported members');
click('undo');
assert.equal(JSON.stringify(board()),beforeExistingStack,
 'repeating Stack must not add a phantom Undo entry');

// Acquiring a genuinely additional overlapping member must still regroup.
manualFixture([
 manualPiece('expand-stack-large',2,false,'extend-stack','pyramid','stack'),
 manualPiece('expand-stack-medium',1,false,'extend-stack','pyramid','stack'),
 Object.assign(manualPiece('expand-stack-extra',0,false),{x:12})
]);
click('stackSolid');
assert.equal(exported().structures.length,1);
assert.equal(exported().structures[0].memberIds.length,3,
 'Stack must still acquire a new physically overlapping pyramid');
console.log('Dilapidated Lighthouse: repeated structure actions are non-mutating; genuine expansion still works.');

// A tap interrupted by a tool/menu action is no longer half of a future
// double tap, even if the next tap is nearby and only milliseconds later.
manualFixture([manualPiece('tap-then-button',0,false)]);
advanceToys(500);
tapAt(gesturePosition('tap-then-button'));
click('size'); // small -> medium
const afterSizeButton=JSON.stringify(board());
tapAt(gesturePosition('tap-then-button'));
assert.equal(JSON.stringify(board()),afterSizeButton,
 'tap, Size button, tap must not count as an unintended double-tap resize');

manualFixture([]);
advanceToys(500);
const blankNearToolbar={x:canvas.width/2-75,y:canvas.height/2};
tapAt(blankNearToolbar);
click('add'); // Adds one piece at the center, away from both blank taps.
const afterAddButton=JSON.stringify(board());
tapAt({x:blankNearToolbar.x+6,y:blankNearToolbar.y});
assert.equal(JSON.stringify(board()),afterAddButton,
 'tap on blank, Add button, tap on blank must not create a second piece');
console.log('Dilapidated Lighthouse: intervening tool commands expire pending double-taps.');


// Imported structures may keep deliberately offset member poses. A new piece
// touching a NON-selected member must still be eligible for Stack/Nest.
manualFixture([
 Object.assign(manualPiece('contact-stack-anchor',0,false,'reach-stack','pyramid','stack'),{x:0}),
 Object.assign(manualPiece('contact-stack-offset',1,false,'reach-stack','pyramid','stack'),{x:80,angle:45}),
 Object.assign(manualPiece('contact-stack-join',2,false),{x:80}),
 Object.assign(manualPiece('contact-stack-distant',0,false),{x:160})
]);
const beforeMemberStack=JSON.stringify(board());
click('stackSolid');
const extendedStack=board().shapes;
assert.ok(extendedStack[0].group&&extendedStack[0].group===extendedStack[1].group&&
 extendedStack[0].group===extendedStack[2].group,
 'Stack must acquire the piece touching the offset non-selected member');
assert.equal(extendedStack[3].group,null,
 'Stack must exclude distant pieces not touching any structure member');
assert.equal(extendedStack[3].x,160,
 'Stack must not displace a distant independent piece');
assert.equal(exported().structures[0].memberIds.length,3);
click('undo');
assert.equal(JSON.stringify(board()),beforeMemberStack,
 'one Undo restores every original imported stack pose, id and membership');

manualFixture([
 Object.assign(manualPiece('contact-nest-anchor',0,true,'reach-nest'),{x:0}),
 Object.assign(manualPiece('contact-nest-offset',1,true,'reach-nest'),{x:80}),
 Object.assign(manualPiece('contact-nest-join',2,true),{x:80}),
 Object.assign(manualPiece('contact-nest-distant',0,true),{x:160})
]);
const beforeMemberNest=JSON.stringify(board());
click('stack');
const extendedNest=board().shapes;
assert.ok(extendedNest[0].group&&extendedNest[0].group===extendedNest[1].group&&
 extendedNest[0].group===extendedNest[2].group,
 'Nest must acquire the wall-only pyramid touching an offset group member');
assert.equal(extendedNest[3].group,null,
 'Nest must leave a distant independent pyramid ungrouped');
assert.equal(exported().structures[0].memberIds.length,3);
click('undo');
assert.equal(JSON.stringify(board()),beforeMemberNest,
 'one Undo restores original nest positions, identifiers and group membership');
console.log('Dilapidated Lighthouse: offset member contact extends stacks/nests without absorbing distant pieces.');


// Preserve an existing structure ID when an ungrouped piece joins it. The
// current code must not invent a new ID that invalidates external references.
manualFixture([
 Object.assign(manualPiece('identity-anchor',0,false,'identity-stack','pyramid','stack'),{x:0}),
 Object.assign(manualPiece('identity-member',1,false,'identity-stack','pyramid','stack'),{x:80}),
 Object.assign(manualPiece('identity-joining',2,false),{x:80})
]);
const identityBeforeJoin=JSON.stringify(board());
click('stackSolid');
assert.equal(exported().structures[0].id,'identity-stack',
 'extending a selected stack with an ungrouped member preserves its ID');
assert.equal(exported().structures[0].memberIds.length,3);
click('undo');
assert.equal(JSON.stringify(board()),identityBeforeJoin,
 'one Undo restores the original identity and membership');

// If the selected piece has no structure but overlaps an existing stack,
// adopt the touched stack's identity, as modern Lighthouse does.
manualFixture([
 Object.assign(manualPiece('identity-single',0,false),{x:0}),
 Object.assign(manualPiece('identity-foreign-a',1,false,'identity-target','pyramid','stack'),{x:15}),
 Object.assign(manualPiece('identity-foreign-b',2,false,'identity-target','pyramid','stack'),{x:80})
]);
click('stackSolid');
assert.equal(exported().structures.length,1);
assert.equal(exported().structures[0].id,'identity-target',
 'stacking a single piece onto an existing stack must retain the target ID');
assert.equal(exported().structures[0].memberIds.length,3);

// Relabeling arbitrary flat/solid or duplicate-size groups as nests is legal
// in modern Lighthouse. Pressing Nest again must report an existing nest,
// without rewriting identity, geometry or creating an invisible Undo step.
const beforeNonstandardNest=JSON.stringify(board());
manualFixture([
 manualPiece('odd-nest-block-a',1,false,'nonstandard-nest','block','nest'),
 Object.assign(manualPiece('odd-nest-block-b',1,false,'nonstandard-nest','block','nest'),{x:18,flat:true})
]);
const nonstandardNest=JSON.stringify(board());
click('stack');
assert.equal(JSON.stringify(board()),nonstandardNest,
 'repeating Nest on a relabeled imported stack preserves arbitrary members');
assert.match(ui.structureStatus.textContent,/Already nested/,
 'an existing nonstandard nest is not an invalid import');
click('undo');
assert.equal(JSON.stringify(board()),beforeNonstandardNest,
 'a no-op on an imported nonstandard nest adds no Undo snapshot');
console.log('Dilapidated Lighthouse: structure expansion preserves identities and nonstandard relabeled nests.');


// Tool commands are atomic boundaries for unfinished one- and two-finger
// gestures. No stale mouseup/touchend may reapply transient transforms after
// a button, option change, Zendo edit, or file import.
manualFixture([manualPiece('atomic-tool',0)]);
const atomicBeforeSize=JSON.stringify(board());
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:190,clientY:240});
click('size');
window.onmouseup({clientX:190,clientY:240});
assert.equal(board().shapes[0].size,1,
 'Size still acts on the selected pyramid after canceling a drag');
assert.equal(board().shapes[0].x,0,
 'Size must not accidentally commit the half-dragged position');
click('undo');
assert.equal(JSON.stringify(board()),atomicBeforeSize,
 'one Undo must restore the whole pre-command board');
click('redo');
assert.equal(board().shapes[0].size,1);
assert.equal(board().shapes[0].x,0);

const beforeAtomicGrid=JSON.stringify(board());
const touchPair=(x,y)=>({preventDefault(){},
 touches:[{clientX:x,clientY:y},{clientX:x+30,clientY:y}],
 changedTouches:[{clientX:x,clientY:y}]});
events.touchstart(touchPair(35,45));
events.touchmove(touchPair(85,75));
ui.grid.value='grid3x3';ui.grid.onchange();
events.touchend({preventDefault(){},touches:[],
 changedTouches:[{clientX:85,clientY:75}]});
assert.equal(board().grid,'grid3x3');
assert.equal(board().ox,JSON.parse(beforeAtomicGrid).ox,
 'underlay change must cancel the unfinished two-finger pan');
assert.equal(board().oy,JSON.parse(beforeAtomicGrid).oy);
click('undo');
assert.equal(JSON.stringify(board()),beforeAtomicGrid,
 'one Undo must restore underlay and pre-pan origin');

const beforeAtomicZendo=JSON.stringify(board());
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:188,clientY:240});
window.dilapidatedZendoBridge.patch({zendoVisible:true});
window.onmouseup({clientX:188,clientY:240});
assert.equal(board().shapes[0].x,0,
 'a Zendo panel edit cannot commit an unfinished pyramid drag');
assert.equal(board().tableData.zendoVisible,true);
click('undo');
assert.equal(JSON.stringify(board()),beforeAtomicZendo,
 'Zendo changes must have one coherent Undo entry');

const beforeAtomicImport=JSON.stringify(board());
const importedAtomic={shapes:[manualPiece('atomic-file-replaced',1)],
 grid:'none',snap:false,ox:0,oy:0,title:'Imported atomic board'};
const importedText=JSON.stringify(importedAtomic);
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:187,clientY:240});
ui.importFile.files=[{name:'atomic.json',size:importedText.length,
 contents:importedText}];
ui.importFile.onchange();
window.onmouseup({clientX:187,clientY:240});
assert.equal(board().shapes[0].id,'atomic-file-replaced');
click('undo');
assert.equal(JSON.stringify(board()),beforeAtomicImport,
 'one Undo of import must restore the coherent pre-drag board');
console.log('Dilapidated Lighthouse: commands, underlays, Zendo and file imports are atomic gesture boundaries.');

const beforeAtomicCalibration=exported().elements[0].position.xMm;
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:184,clientY:240});
ui.ppm.value='5.5';ui.ppm.onchange();
window.onmouseup({clientX:184,clientY:240});
assert.equal(board().ppm,5.5,
 'physical calibration change must use the requested value, not the value restored during cancellation');
assert.equal(board().shapes[0].x,0,
 'calibration must not preserve a tentative drag');
assert.ok(Math.abs(exported().elements[0].position.xMm-beforeAtomicCalibration)<0.00001,
 'calibration must keep the exported physical origin fixed');
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:181,clientY:240});
ui.rotationSnap.value='30';ui.rotationSnap.onchange();
window.onmouseup({clientX:181,clientY:240});
assert.equal(saved['dilapidated-rotation-snap-v1'],'30',
 'rotation preference must keep the chosen value through a gesture cancellation');
console.log('Dilapidated Lighthouse: physical calibration and rotation preferences preserve requested values across cancellation.');


// Modern Lighthouse's Lottery blacks out all lights for 240 ms before
// selecting the winner, expands the winner ring for 840 ms, then restores
// other lights over 1296 ms. Test actual Canvas alpha, not just status text.
window.DilapidatedRemoteBoard.setRemotePaired(false);
click('clear');click('add');click('add');
const lotteryBaseline=JSON.stringify(exported().elements);
assert.equal(exported().elements.length,2);
click('lightLottery');
assert.equal(window.DilapidatedRemoteBoard.localRuntimeState().lotteryChoiceId,
 null, 'the lottery should begin with a 120 ms all-dark beat');
document.hidden=true;
events['document:visibilitychange']();
advanceToys(60000);
document.hidden=false;
events['document:visibilitychange']();
advanceToys(119);
assert.equal(window.DilapidatedRemoteBoard.localRuntimeState().lotteryChoiceId,
 null, 'a hidden Safari tab must not consume the opening 120 ms beat');
advanceToys(1);
assert.equal(typeof window.DilapidatedRemoteBoard.localRuntimeState().lotteryChoiceId,
 'string', 'the lottery should light a contestant after 120 visible ms');
let lotteryBlackout=false;
for(let lotteryStep=0;lotteryStep<96;lotteryStep++){
 drawing.lightAlphas=[];
 advanceToys(120);
 const frame=window.DilapidatedRemoteBoard.localRuntimeState();
 if(frame.activeToys.includes('lightLottery')&&
    frame.lotteryChoiceId===null&&frame.lotteryWinnerAge===null){
  lotteryBlackout=true;
  assert.ok(drawing.lightAlphas.length>=2,
   'both contestant pyramids should have been painted in the blackout');
  assert.ok(drawing.lightAlphas.every(alpha=>alpha===0),
   'the pre-winner pause must darken all physical pyramids');
  break;
 }
}
assert.ok(lotteryBlackout,'the final 240 ms blackout must occur on a 120 ms tick');
for(let lotteryStep=0;lotteryStep<5;lotteryStep++){
 if(window.DilapidatedRemoteBoard.localRuntimeState().lotteryWinnerAge!==null)break;
 advanceToys(120);
}
const chosen=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(chosen.lotteryWinnerAge!==null&&chosen.lotteryChoiceId,
 'the blackout must transition to a real winner');
drawing.lightAlphas=[];
advanceToys(480);
assert.ok(drawing.lightAlphas.includes(0),
 'during the 840 ms burst, losing pyramids must remain dark');
drawing.lightAlphas=[];
advanceToys(480);
assert.ok(drawing.lightAlphas.some(alpha=>alpha>0&&alpha<1),
 'after the burst, losing pyramids must fade back in gradually');
drawing.lightAlphas=[];
advanceToys(1300);
assert.ok(drawing.lightAlphas.length>=2&&
 drawing.lightAlphas.slice(-2).every(alpha=>alpha===1),
 'the final Lottery tick must repaint both pieces at full brightness');
assert.ok(!Array.from(window.DilapidatedRemoteBoard.localRuntimeState().activeToys).includes('lightLottery'),
 'the lottery must finish after the modern 840+1296 ms reveal, independently of other toys');
assert.equal(JSON.stringify(exported().elements),lotteryBaseline,
 'Light Lottery animation must not mutate the saved pyramid board');
console.log('Dilapidated Lighthouse: Lottery blackout, burst and gradual restoration match modern light timing.');
// A paired Remote Red Sweep is an illumination effect, not merely a red
// line overlay: on-beam pieces stay fully lit, while off-beam pieces dim.
// The authoritative board must remain byte-identical and removing the
// projection must repaint both pieces at full brightness.
if(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('redSweep'))
  click('redSweep');
click('stopLottery');
manualFixture([
 manualPiece('remote-sweep-on-beam',0,false),
 Object.assign(manualPiece('remote-sweep-off-beam',0,false),{y:-28})
]);
const sweepProjectionBaseline=JSON.stringify(exported());
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['redSweep'],redSweepY:.5
}),true,'valid Remote Red Sweep frame must be accepted');
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,.035],
 'projected sweep must leave the intersected piece lit and dim the distant piece');
assert.equal(JSON.stringify(exported()),sweepProjectionBaseline,
 'Remote sweep illumination must never mutate the saved board');
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'clearing the projected sweep must repaint both pyramids at full brightness');
window.DilapidatedRemoteBoard.setRemotePaired(false);
console.log('Dilapidated Lighthouse: Remote Red Sweep projects light as well as its visible line.');

// Safari orientation changes and toolbar chrome resize must cancel a pending
// edit BEFORE the resize announces its physical origin to Remote.
window.DilapidatedRemoteBoard.setRemotePaired(false);
manualFixture([manualPiece('resize-gesture-atomic',0,false)]);
assert.equal(window.DilapidatedRemoteBoard.controlState().displayInteractionsEnabled,true,
 'resize test requires local board input to be unlocked');
if(ui.gestureMode.innerHTML!=='One-finger: move')click('gestureMode');
for(let attempt=0;attempt<3&&ui.rotateMode.innerHTML!=='Two-finger: direct';attempt++)click('rotateMode');
const resizeInitial=JSON.stringify(exported().elements);
const resizeHistory=JSON.stringify(board());
const resizeAnnouncements=[];
remoteBridge.onChange(()=>resizeAnnouncements.push(JSON.stringify(remoteBridge.exportState().elements)));
advanceToys(500);
const resizeAt=gesturePosition('resize-gesture-atomic');
canvas.onmousedown({clientX:resizeAt.x,clientY:resizeAt.y});
window.onmousemove({clientX:resizeAt.x+35,clientY:resizeAt.y+10});
assert.notEqual(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'fixture must actually drag an unsaved piece');
window.innerWidth=370;window.innerHeight=520;
events['window:resize']();
assert.equal(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'a live drag cannot survive Safari viewport changes');
assert.deepEqual(resizeAnnouncements,[resizeInitial],
 'Remote must receive only the rolled-back physical board after resize');
window.onmouseup({clientX:resizeAt.x+35,clientY:resizeAt.y+10});
assert.equal(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'a late mouseup cannot reapply the old drag after resize');
assert.equal(resizeAnnouncements.length,1,'late mouseup must not republish');
const panTouches=(x,y)=>({preventDefault(){},touches:[
 {clientX:x,clientY:y},{clientX:x+20,clientY:y}],changedTouches:[]});
events.touchstart(panTouches(40,40));
events.touchmove(panTouches(95,65));
assert.notEqual(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'fixture must actually pan before rotating device');
window.innerWidth=320;window.innerHeight=480;
events['window:resize']();
assert.equal(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'two-finger pan canceled by resize must preserve physical coordinates');
events.touchend({preventDefault(){},touches:[],changedTouches:[
 {clientX:95,clientY:65}]});
assert.equal(JSON.stringify(remoteBridge.exportState().elements),resizeInitial,
 'stale two-finger touchend cannot commit a canceled pan');
assert.deepEqual(resizeAnnouncements,[resizeInitial,resizeInitial],
 'only coherent committed physical coordinates may be published on each resize');
assert.equal(JSON.stringify(board().shapes),JSON.stringify(JSON.parse(resizeHistory).shapes),
 'resizing mid-gesture must not dirty persisted piece positions');
remoteBridge.onChange(null);
console.log('Dilapidated Lighthouse: Safari resize cancels pending move/pan before Remote publication.');


// Modern Lighthouse illumination toys: each pyramid breathes with a size-
// specific period and Nest Cycle lights Large, Medium, Small in 580 ms steps.
// Animation frames are transient; the selected active toy mode is persistent
// table metadata, just as in modern Lighthouse. No piece geometry may change.
window.DilapidatedRemoteBoard.setRemotePaired(false);
click('stopLottery');
click('stopTurnTimer');
if(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('redSweep'))
 click('redSweep');
manualFixture([
 Object.assign(manualPiece('breath-small',0,false),{x:-14}),
 Object.assign(manualPiece('breath-large',2,false),{x:12})
]);
function toyGeometry(document){return JSON.stringify({
  elements:document.elements,structures:document.structures,
  underlay:document.underlay,title:document.title
 });}
const breathingBaseline=toyGeometry(exported());
click('breathing');
assert.match(ui.breathing.innerHTML,/Breathing: on/);
assert.ok(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('breathing'));
drawing.lightAlphas=[];
advanceToys(350);
const breathFirst=drawing.lightAlphas.slice(-2);
assert.equal(breathFirst.length,2);
assert.ok(breathFirst.every(value=>value>=.035&&value<=1));
drawing.lightAlphas=[];
advanceToys(620);
const breathSecond=drawing.lightAlphas.slice(-2);
assert.ok(breathSecond.some((value,i)=>Math.abs(value-breathFirst[i])>.01),
 'size-specific breathing must change actual pyramid illumination over time');
const breathAtHide=breathSecond.slice();
document.hidden=true;
events['document:visibilitychange']();
assert.equal(toyIntervals.size,0,'hidden Safari must not continue breathing paints');
advanceToys(7000);
document.hidden=false;
events['document:visibilitychange']();
const breathResumed=drawing.lightAlphas.slice(-2);
assert.ok(breathResumed.every((v,i)=>Math.abs(v-breathAtHide[i])<1e-8),
 'breathing resumes its paused phase instead of jumping seven seconds ahead');
assert.equal(toyGeometry(exported()),breathingBaseline,
 'Breathing changes activeToys metadata, never board geometry or structures');
click('breathing');
assert.equal(ui.breathing.innerHTML,'Breathing: off');
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'stopping Breathing restores fully illuminated pieces');

// Verify nested structures only: a stack or ordinary piece never cycles.
// Use solid upright shapes for a single measurable Canvas fill per piece.
manualFixture([
 manualPiece('cycle-large',2,false,'cycle-group','pyramid','nest'),
 manualPiece('cycle-medium',1,false,'cycle-group','pyramid','nest'),
 manualPiece('cycle-small',0,false,'cycle-group','pyramid','nest'),
 Object.assign(manualPiece('cycle-free',0,false),{x:18,y:22})
]);
const cycleBaseline=toyGeometry(exported());
click('nestCycle');
assert.match(ui.nestCycle.innerHTML,/Nest Cycle: on/);
assert.ok(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('nestCycle'));
drawing.lightAlphas=[];
advanceToys(100);
assert.deepEqual(drawing.lightAlphas.slice(-4),[1,.025,.025,1],
 'the first 580 ms phase illuminates only the Large nested member');
drawing.lightAlphas=[];
advanceToys(580);
assert.deepEqual(drawing.lightAlphas.slice(-4),[.025,1,.025,1],
 'the second phase illuminates the Medium nested member');
drawing.lightAlphas=[];
advanceToys(580);
assert.deepEqual(drawing.lightAlphas.slice(-4),[.025,.025,1,1],
 'the third phase illuminates the Small nested member');
click('breathing');
drawing.lightAlphas=[];
advanceToys(100);
assert.deepEqual(drawing.lightAlphas.slice(-3,-1).map(x=>x===1||x===.025),[true,true],
 'Nest Cycle must override Breathing for nested members');
click('breathing');
click('nestCycle');
assert.deepEqual(drawing.lightAlphas.slice(-4),[1,1,1,1],
 'stopping both toys must clear all illumination changes');
assert.equal(toyGeometry(exported()),cycleBaseline,
 'Nest Cycle must not change physical coordinates or structures');

// Imported stacks are not nests; even same-size grouped members stay lit.
manualFixture([
 manualPiece('cycle-stack-large',2,false,'stack-only','pyramid','stack'),
 manualPiece('cycle-stack-small',0,false,'stack-only','pyramid','stack')
]);
click('nestCycle');
drawing.lightAlphas=[];
advanceToys(700);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'Nest Cycle must never dim members of a Stack structure');
click('nestCycle');

// Lightweight Remote frames preserve active toy names and animate only
// projected light, never the authoritative board or persistence.
manualFixture([
 manualPiece('remote-cycle-large',2,false,'remote-nest','pyramid','nest'),
 manualPiece('remote-cycle-small',0,false,'remote-nest','pyramid','nest')
]);
const projectedCycleBaseline=JSON.stringify(exported());
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['nestCycle','breathing']
}),true);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,.025],
 'a projected Nest Cycle must light its Large member initially');
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().nestCycleActive,true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().breathingActive,true);
assert.ok(toyIntervals.size>0,
 'a projected continuous toy must keep repainting without new Remote frames');
drawing.lightAlphas=[];
advanceToys(1200);
assert.deepEqual(drawing.lightAlphas.slice(-2),[.025,1],
 'a projected Nest Cycle must advance to Medium/Small phases on its own clock');
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'stopping remote illumination restores both physical footprints');
assert.equal(JSON.stringify(exported()),projectedCycleBaseline);
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:['breathing']}),true);
assert.ok(toyIntervals.size>0,'projected Breathing requires an animation interval');
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(toyIntervals.size,0,'disconnecting Remote must stop unused projected clocks');
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'disconnecting Remote must restore local illumination immediately');
console.log('Dilapidated Lighthouse: Breathing and Nest Cycle geometry-safe, suspension-aware lighting and lightweight Remote parity.');


// Radar and Heartbeat match the modern continuous-light equations while
// persisting selected visual modes but never mutating piece geometry or Undo.
window.DilapidatedRemoteBoard.setRemotePaired(false);
manualFixture([
 Object.assign(manualPiece('radar-east',0,false),{x:30,y:0}),
 Object.assign(manualPiece('radar-west',0,false),{x:-30,y:0})
]);
const radarBaseline=toyGeometry(exported());
// Inspect Canvas strokes to prove that the modern 13-ray phosphor fan
// is actually painted; a toy flag and dimming equation alone are insufficient.
function radarBeamStrokes(){
 const strokes=[],previous=canvasContext.stroke;
 canvasContext.stroke=function(){
  if(typeof this.strokeStyle==='string'&&
     this.strokeStyle.indexOf('rgba(53,255,103,')===0)
   strokes.push({style:this.strokeStyle,width:this.lineWidth});
  return previous.apply(this,arguments);
 };
 try{events['window:resize']();}finally{canvasContext.stroke=previous;}
 return strokes;
}
click('radar');
assert.match(ui.radar.innerHTML,/Radar: on/);
assert.equal(toyIntervals.size>0,true);
assert.ok(Array.from(toyIntervalDelays.values()).includes(50),
 'Radar redraws at 20 fps so its twelve-ray afterglow does not jump between frames');
drawing.lightAlphas=[];
advanceToys(100);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,.035],
 'Radar starts illuminating its eastward beam, not the opposite footprint');
const localBeamStrokes=radarBeamStrokes();
assert.equal(localBeamStrokes.length,13,
 'Radar draws the modern twelve trailing phosphor rays plus the leading green ray');
assert.equal(localBeamStrokes[12].style,'rgba(53,255,103,0.72)');
assert.equal(localBeamStrokes[12].width,1.5);
assert.ok(localBeamStrokes[0].width<localBeamStrokes[12].width);

const radarPositionsBeforePan=JSON.stringify(exported().elements);
if(ui.rotateMode.innerHTML!=='Two-finger: direct')
 for(let i=0;i<3&&ui.rotateMode.innerHTML!=='Two-finger: direct';i++)click('rotateMode');
events.touchstart(panTouches(40,40));
events.touchmove(panTouches(70,45));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:70,clientY:45}]});
drawing.lightAlphas=[];
advanceToys(0);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,.035],
 'panning the camera must not rotate Radar relative to physical board coordinates');
const positionsAfterPan=exported().elements;
const positionsBeforePan=JSON.parse(radarPositionsBeforePan);
assert.ok(positionsAfterPan.every((piece,i)=>
 piece.position.xMm>positionsBeforePan[i].position.xMm+5 &&
 piece.position.yMm>positionsBeforePan[i].position.yMm),
 'board pan must move physical piece positions across the table, not just the camera');
// The inverse pan must restore both physical coordinates and the same Radar
// beam relationship. A table-centered Radar follows the physical board.
events.touchstart(panTouches(70,45));
events.touchmove(panTouches(40,40));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:40,clientY:40}]});
const positionsAfterReversePan=exported().elements;
assert.ok(positionsAfterReversePan.every((piece,i)=>
 Math.abs(piece.position.xMm-positionsBeforePan[i].position.xMm)<1e-8 &&
 Math.abs(piece.position.yMm-positionsBeforePan[i].position.yMm)<1e-8),
 'reverse board pan must restore exported physical coordinates');

drawing.lightAlphas=[];
advanceToys(3300);
assert.deepEqual(drawing.lightAlphas.slice(-2),[.035,1],
 'Radar beam must travel approximately 180 degrees in 3.3 seconds');
const radarAtHide=drawing.lightAlphas.slice(-2);
document.hidden=true;
events['document:visibilitychange']();
assert.equal(toyIntervals.size,0,'hidden Safari must suspend Radar');
advanceToys(7000);
document.hidden=false;
events['document:visibilitychange']();
assert.deepEqual(drawing.lightAlphas.slice(-2),radarAtHide,
 'Radar resumes its former angle without jumping seven seconds');
assert.equal(toyGeometry(exported()),radarBaseline);
click('radar');
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'stopping Radar restores full brightness');
assert.equal(radarBeamStrokes().length,0,'stopping Radar clears the phosphor fan');

manualFixture([
 Object.assign(manualPiece('heartbeat-first',0,false),{x:-25}),
 Object.assign(manualPiece('heartbeat-second',2,false),{x:25})
]);
const heartbeatBaseline=toyGeometry(exported());
click('heartbeat');
const heartbeatFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(heartbeatFrame.activeToys.includes('heartbeat'));
assert.ok(['heartbeat-first','heartbeat-second'].includes(heartbeatFrame.heartbeatOddId));
drawing.lightAlphas=[];
advanceToys(500);
const heartTogether=drawing.lightAlphas.slice(-2);
assert.ok(Math.abs(heartTogether[0]-heartTogether[1])<1e-10,
 'Heartbeat starts with synchronized illumination before the odd piece separates');
drawing.lightAlphas=[];
advanceToys(7000);
const heartApart=drawing.lightAlphas.slice(-2);
assert.ok(Math.abs(heartApart[0]-heartApart[1])>.05,
 'after four seconds the chosen pyramid must drift out of phase');
document.hidden=true;
events['document:visibilitychange']();
advanceToys(9000);
document.hidden=false;
events['document:visibilitychange']();
assert.ok(drawing.lightAlphas.slice(-2).every((v,i)=>Math.abs(v-heartApart[i])<1e-8),
 'Heartbeat must preserve both the pulse and odd-piece drift during suspension');
assert.equal(toyGeometry(exported()),heartbeatBaseline);
click('heartbeat');
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1],
 'stopping Heartbeat restores both pyramids');
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['radar','heartbeat'],radarAngleDegrees:0,
 heartbeatOddId:'heartbeat-first',heartbeatElapsedMs:8000
}),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().radarActive,true);
assert.equal(radarBeamStrokes().length,13,
 'a paired modern Controller projects its green Radar beam to this Display');
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().heartbeatActive,true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().heartbeatOddId,'heartbeat-first');
assert.ok(toyIntervals.size>0,'projected continuous lights require a live repaint timer');
assert.ok(Array.from(toyIntervalDelays.values()).includes(50),
 'a projected Radar beam uses the same bounded 50 ms repaint cadence');
const acceptedState=JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState());
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['radar'],radarAngleDegrees:720
}),false,'invalid Remote angles must not mutate the previous valid frame');
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState()),acceptedState);
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['heartbeat'],heartbeatOddId:'unknown-piece'
}),false,'unknown Remote heartbeat IDs must be rejected');
assert.equal(toyGeometry(exported()),heartbeatBaseline,
 'projected toys must never change saved geometry');
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
assert.deepEqual(drawing.lightAlphas.slice(-2),[1,1]);
assert.equal(radarBeamStrokes().length,0,
 'clearing the Remote runtime clears its previously projected phosphor beam');
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(toyIntervals.size,0,'disconnecting Remote must stop idle repaint intervals');
// A peer may omit optional angle data on subsequent runtime frames.
// Its Timer changes must not accelerate the existing Radar phase.
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:['radar']}),true);
drawing.lightAlphas=[];
advanceToys(800);
const unframedRadarAngle=drawing.lightAlphas.slice(-2);
drawing.lightAlphas=[];
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['radar','turnTimer'],turnTimerProgress:.75
}),true);
assert.ok(drawing.lightAlphas.slice(-2).every((v,i)=>Math.abs(v-unframedRadarAngle[i])<1e-9),
 'unrelated Remote Timer updates must not double-count Radar elapsed time');
window.DilapidatedRemoteBoard.setRemotePaired(false);
console.log('Dilapidated Lighthouse: Radar and Heartbeat light equations, suspension and guarded Remote regressions.');


// Use the authoritative version-4 import bridge rather than a file-input
// fixture: a prior async file selection may be pending in this long test.
function toyFixture(shapes){
 const source=exported();
 source.title='Toy lighting fixture';
 source.underlay='none';
 source.structures=[];
 const ppm=window.DilapidatedRemoteBoard.dimensions().pixelsPerMm;
 const centerX=canvas.width/(2*ppm),centerY=canvas.height/(2*ppm);
 source.elements=shapes.map(a=>({
  id:a.id,kind:a.kind||'pyramid',size:['small','medium','large'][a.size],
  pose:a.flat?'flat':'upright',headingDegrees:a.angle||0,
  illumination:a.outline?'wall':'full',
  wedgeFlatFace:a.face||'triangle',position:{xMm:centerX+a.x,yMm:centerY+a.y}
 }));
 assert.equal(window.DilapidatedRemoteBoard.applyProposal(source,'seed'),true,
  'accept valid toy test fixture from the authoritative board adapter');
 assert.deepEqual(exported().elements.map(e=>e.id),shapes.map(e=>e.id),
  'lighting test must render fresh imported element identities, not a stale board');
 click('resetView');
 assert.equal(board().ox,0,'reset test viewport to see center pieces');
 assert.equal(board().oy,0,'reset test viewport to see center pieces');
}

// Triangle Bounce scans the clipped triangular footprint, not the square
// bounding box. Square Chase dims only hollow upright walls and draws a
// moving 19%-perimeter stroke, leaving solid pyramids unaffected.
window.DilapidatedRemoteBoard.setRemotePaired(false);
toyFixture([
 Object.assign(manualPiece('bounce-pyramid',1,false),{flat:true,x:-20}),
 Object.assign(manualPiece('bounce-wedge',1,false,'','wedge'),{flat:true,x:20})
]);
const bounceBaseline=toyGeometry(exported());
click('triangleBounce');
assert.match(ui.triangleBounce.innerHTML,/Triangle Bounce: on/);
assert.ok(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('triangleBounce'));
drawing.lightAlphas=[];drawing.bounceRects=[];
advanceToys(100);
assert.ok(drawing.lightAlphas.some(v=>Math.abs(v-.045)<1e-9),
 'flat pyramid must retain a 4.5% dark background under the moving band');
assert.equal(drawing.bounceRects.length,1,
 'only flat pyramid triangles, not wedges, may receive a bounce band');
const bounceY=drawing.bounceRects[0].y;
drawing.bounceRects=[];
advanceToys(1000);
assert.equal(drawing.bounceRects.length,1);
assert.ok(Math.abs(drawing.bounceRects[0].y-bounceY)>3,
 'Triangle Bounce bright band must actually move across the shape');
const frozenBounceY=drawing.bounceRects[0].y;
document.hidden=true;events['document:visibilitychange']();
assert.equal(toyIntervals.size,0,'hidden Safari must stop bouncing paints');
advanceToys(8000);
document.hidden=false;events['document:visibilitychange']();
assert.ok(Math.abs(drawing.bounceRects.slice(-1)[0].y-frozenBounceY)<1e-9,
 'Triangle Bounce must resume its paused phase');
click('triangleBounce');
assert.equal(ui.triangleBounce.innerHTML,'Triangle Bounce: off');
assert.equal(toyGeometry(exported()),bounceBaseline);
drawing.bounceRects=[];advanceToys(100);
assert.equal(drawing.bounceRects.length,0,'stopped bounce must remove its clipping band');

toyFixture([
 Object.assign(manualPiece('chase-outline',2,true),{x:-30}),
 Object.assign(manualPiece('chase-solid',2,false),{x:30})
]);
const chaseBaseline=toyGeometry(exported());
click('squareChase');
assert.match(ui.squareChase.innerHTML,/Square Chase: on/);
const chaseFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(chaseFrame.activeToys.includes('squareChase'));
assert.ok(Number.isInteger(chaseFrame.squareChaseSeed));
drawing.lightAlphas=[];drawing.chaseMarks=[];
advanceToys(100);
assert.deepEqual(drawing.lightAlphas.slice(-5),[.055,.055,.055,.055,1],
 'upright hollow walls are dimmed to 5.5%, but solid pieces remain bright');
assert.equal(drawing.chaseMarks.length,1,'exactly one outline has a bright chasing segment');
assert.equal(drawing.chaseMarks[0].alpha,1);
const chaseStart=drawing.chaseMarks[0].point;
drawing.chaseMarks=[];
advanceToys(1350);
assert.equal(drawing.chaseMarks.length,1);
assert.ok(Math.hypot(drawing.chaseMarks[0].point[0]-chaseStart[0],
 drawing.chaseMarks[0].point[1]-chaseStart[1])>1,
 'Square Chase stroke must travel along the perimeter');
const chaseAtHide=drawing.chaseMarks[0].point;
document.hidden=true;events['document:visibilitychange']();
advanceToys(9000);
document.hidden=false;events['document:visibilitychange']();
assert.ok(Math.hypot(drawing.chaseMarks.slice(-1)[0].point[0]-chaseAtHide[0],
 drawing.chaseMarks.slice(-1)[0].point[1]-chaseAtHide[1])<1e-8,
 'Square Chase resumes the same path position after Safari suspension');
// Record the final stop repaint, not an idle timer tick: stopping the
// last active animation intentionally disposes of its repaint interval.
drawing.lightAlphas=[];drawing.chaseMarks=[];
click('squareChase');
assert.equal(toyGeometry(exported()),chaseBaseline);
assert.equal(drawing.chaseMarks.length,0,'stopping Square Chase removes its chasing segment');
assert.deepEqual(drawing.lightAlphas.slice(-5),[1,1,1,1,1],
 'stopping Square Chase immediately repaints each hollow wall at full brightness');
assert.equal(toyIntervals.size,0,'stopping the last toy must clear the animation interval');
drawing.lightAlphas=[];drawing.chaseMarks=[];
advanceToys(100);
assert.equal(drawing.chaseMarks.length,0,'stopped Square Chase must stay stopped');
assert.equal(drawing.lightAlphas.length,0,
 'idle animation must not repaint after the final stop frame');

// Non-destructive lightweight-to-lightweight projections validate the seed
// before touching the previous accepted runtime. Modern peers lacking seed
// data use a stable local fallback; neither mode writes into board exports.
window.DilapidatedRemoteBoard.setRemotePaired(true,'controller',false);
const projectedBaseline=JSON.stringify(exported());
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['triangleBounce','squareChase'],squareChaseSeed:170
}),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().triangleBounceActive,true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().squareChaseActive,true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().squareChaseSeed,170);
assert.ok(toyIntervals.size>0,'projected scan effects need repaint ticks');
const oldRuntime=JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState());
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['squareChase'],squareChaseSeed:-99
}),false,'invalid Remote seeds must be rejected atomically');
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState()),oldRuntime);
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
assert.equal(JSON.stringify(exported()),projectedBaseline);
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(toyIntervals.size,0,'Remote disconnect must stop orphaned scan intervals');
console.log('Dilapidated Lighthouse: Triangle Bounce and Square Chase geometry, suspension, Remote validation and storage regressions.');


// Ghost Paths matches modern Lighthouse's 2.4 mm sampling threshold,
// 84-point per-element bound, thin translucent stroke and 5-point markers.
// It is transient overlay data and never enters Undo or exported boards.
window.DilapidatedRemoteBoard.setRemotePaired(false);
toyFixture([Object.assign(manualPiece('ghost-track',1,false),{x:0,y:0})]);
const ghostBefore=JSON.stringify(exported());
assert.equal(window.DilapidatedRemoteBoard.ghostTrailState().active,false);
click('ghostPaths');
const ghostSeed=window.DilapidatedRemoteBoard.ghostTrailState();
assert.equal(ghostSeed.active,true);
assert.ok(window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('ghostPaths'));
assert.equal(ghostSeed.trails['ghost-track'].length,1,
 'enabling Ghost Paths seeds the exact starting physical position');
assert.equal(JSON.stringify(exported()),ghostBefore,
 'enabling a cosmetic movement overlay must not dirty saved board state');
const ghostOrigin=ghostSeed.trails['ghost-track'][0];
assert.ok(Math.abs(ghostOrigin.xMm)<1e-8&&
 Math.abs(ghostOrigin.yMm)<1e-8,
 'Ghost Paths must store board-local millimeters, not an initial screen origin');
const ghostStart=gesturePosition('ghost-track');
drawing.ghostStrokes=0;
canvas.onmousedown({clientX:ghostStart.x,clientY:ghostStart.y});
for(let ghostStep=0;ghostStep<110;ghostStep++)
 window.onmousemove({clientX:ghostStart.x+(ghostStep%2?30:0),
  clientY:ghostStart.y+Math.floor(ghostStep/2)*3});
window.onmouseup({clientX:ghostStart.x+30,clientY:ghostStart.y+165});
const ghostAfter=window.DilapidatedRemoteBoard.ghostTrailState();
const ghostTrail=ghostAfter.trails['ghost-track'];
const ghostFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(ghostFrame.activeToys.includes('ghostPaths'));
assert.equal(ghostFrame.ghostTrails.length,1,'one live trail is relayed');
assert.equal(ghostFrame.ghostTrailActive,true);
assert.equal(Object.keys(ghostFrame.ghostTrailsModern).length,1);
assert.equal(ghostFrame.ghostTrailsModern['ghost-track'].length,42);
assert.equal(typeof ghostFrame.ghostTrailsModern['ghost-track'][0].x,'number');
assert.equal(ghostFrame.ghostTrailsModern['ghost-track'][0].x,
 ghostFrame.ghostTrailsModern['ghost-track'][0].xMm);
assert.equal(ghostFrame.ghostTrailsModern['ghost-track'][0].y,
 ghostFrame.ghostTrailsModern['ghost-track'][0].yMm);
assert.equal(ghostFrame.ghostTrails[0].id,'ghost-track');
assert.equal(ghostFrame.ghostTrails[0].points.length,42,
 'lightweight Remote keeps a maximum of 42 recent samples');
assert.deepEqual(Array.from(ghostFrame.ghostTrails[0].points.at(-1)),
 [Math.round(ghostTrail.at(-1).xMm*10)/10,Math.round(ghostTrail.at(-1).yMm*10)/10],
 'last physical sample is included without mutating local history');
assert.equal(ghostTrail.length,84,
 'Ghost Paths must retain no more than 84 sampled points per piece');
assert.ok(drawing.ghostStrokes>0,
 'Ghost Paths must draw visible translucent strokes during movement');
assert.ok(ghostTrail.every((p,i)=>i===0||
 Math.hypot(p.xMm-ghostTrail[i-1].xMm,p.yMm-ghostTrail[i-1].yMm)>=2.4-1e-7),
 'Ghost Paths must sample no more densely than every 2.4 millimeters');
const ghostCommitted=JSON.stringify(exported());
const ghostTrace=JSON.stringify(ghostTrail);
const ghostFirstBeforePan=drawing.ghostFirstPoints[drawing.ghostFirstPoints.length-1];
function ghostTouch(x,y){return {clientX:x,clientY:y};}
function ghostTouchEvent(touches,changed){
 return {touches:touches,changedTouches:changed||touches,preventDefault(){}};
}
// Pan the board 25 pixels with two fingers, without touching a piece.
// A trail must translate with the board, not remain painted on the screen,
// and panning must not create phantom ghost samples.
events['touchstart'](ghostTouchEvent([ghostTouch(6,6),ghostTouch(28,6)]));
events['touchmove'](ghostTouchEvent([ghostTouch(31,6),ghostTouch(53,6)]));
events['touchend'](ghostTouchEvent([],[ghostTouch(31,6)]));
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.ghostTrailState().trails['ghost-track']),ghostTrace,
 'Pan must not create Ghost Paths movement samples');
const ghostFirstAfterPan=drawing.ghostFirstPoints[drawing.ghostFirstPoints.length-1];
assert.ok(Math.abs(ghostFirstAfterPan[0]-ghostFirstBeforePan[0]-25)<.00001&&
 Math.abs(ghostFirstAfterPan[1]-ghostFirstBeforePan[1])<.00001,
 'Ghost Paths canvas stroke must follow the 25-pixel pan with the pyramid');
const ghostCommittedAfterPan=JSON.stringify(exported());
window.innerWidth=370;window.innerHeight=520;
events['window:resize']();
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.ghostTrailState().trails['ghost-track']),
 ghostTrace,'Safari viewport rotation must not change physical trail coordinates');
assert.equal(JSON.stringify(exported()),ghostCommittedAfterPan,
 'Safari viewport rotation must not move physical pyramids or alter persistence');
// Remote may blank all pyramid shapes. Ghost trail pixels must obey the
// same visibility setting, without deleting the ephemeral trail data.
window.DilapidatedRemoteBoard.setRemotePaired(true,'display');
const remoteGhostWire={activeToys:['ghostPaths'],ghostTrails:ghostFrame.ghostTrails};
const remoteGhostBefore=drawing.ghostStrokes;
assert.equal(window.DilapidatedRemoteBoard.applyRuntime(remoteGhostWire),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().ghostPathsActive,true);
assert.equal(Object.keys(window.DilapidatedRemoteBoard.remoteRuntimeState().ghostTrails).length,1);
assert.ok(drawing.ghostStrokes>remoteGhostBefore,'received trail is painted');
const safeGhost=JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState());
for(const bad of [
 [{id:'ghost-track',points:[[1,1],[2,2]]},{id:'ghost-track',points:[[3,3],[4,4]]}],
 [{id:'missing',points:[[1,1],[2,2]]}],
 [{id:'ghost-track',points:[[1,1],[Infinity,2]]}],
 [{id:'ghost-track',points:new Array(43).fill([0,0])}],
 [{id:'ghost-track',points:[[1,1],[10001,2]]}],
 new Array(17).fill({id:'ghost-track',points:[[1,1],[2,2]]})
]){
 assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
  activeToys:['ghostPaths'],ghostTrails:bad}),false,'invalid remote trail is rejected');
 assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState()),safeGhost,
  'malformed frame cannot erase the prior projected trails');
}
const ghostBeforeHide=drawing.ghostStrokes;
assert.equal(window.DilapidatedRemoteBoard.applyControlCommand({
 command:'setDisplayShapesVisible',visible:false}),true);
assert.equal(drawing.ghostStrokes,ghostBeforeHide,
 'Remote hidden pyramids must not leak their positions through ghost trails');
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.ghostTrailState().trails['ghost-track']),
 ghostTrace,'Remote visibility must not erase Ghost Paths data');
assert.equal(window.DilapidatedRemoteBoard.applyControlCommand({
 command:'setDisplayShapesVisible',visible:true}),true);
assert.ok(drawing.ghostStrokes>ghostBeforeHide,
 'Remote visibility restore must repaint retained Ghost Paths');
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().ghostPathsActive,false);
window.DilapidatedRemoteBoard.setRemotePaired(false);
click('ghostPaths');
const ghostStopped=window.DilapidatedRemoteBoard.ghostTrailState();
assert.equal(ghostStopped.active,false);
assert.deepEqual(Object.keys(ghostStopped.trails),[],
 'turning Ghost Paths off clears retained trail memory');
assert.equal(JSON.stringify(exported()),ghostCommittedAfterPan,
 'turning Ghost Paths off must not change the saved board');
assert.ok(!window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('ghostPaths'));
console.log('Dilapidated Lighthouse: Ghost Paths samples in physical millimeters, stays bounded and restores cleanly.');


// Random Event Zone matches the 12-second fixed-gap clock and 650 ms
// dismissal in modern Lighthouse. It must not dirty board files or Undo.
const eventBaseline=JSON.stringify(exported());
const eventCircleCount=drawing.circles;
click('eventZone');
let eventFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(eventFrame.activeToys.includes('eventZone'));
assert.ok(eventFrame.eventZoneRadiusMm>=6&&eventFrame.eventZoneRadiusMm<=30);
assert.ok(eventFrame.eventZoneCenter.xMm>=eventFrame.eventZoneRadiusMm);
assert.ok(eventFrame.eventZoneCenter.yMm>=eventFrame.eventZoneRadiusMm);
assert.ok(eventFrame.eventZoneCenter.xMm+eventFrame.eventZoneRadiusMm<=
 canvas.width/window.DilapidatedRemoteBoard.dimensions().pixelsPerMm+1e-8);
assert.ok(eventFrame.eventZoneCenter.yMm+eventFrame.eventZoneRadiusMm<=
 canvas.height/window.DilapidatedRemoteBoard.dimensions().pixelsPerMm+1e-8);
assert.equal(eventFrame.eventZoneProgress,1);
assert.equal(eventFrame.eventZoneDismiss,0);
assert.ok(drawing.circles>eventCircleCount,'Event Zone must paint a Canvas ring');
assert.equal(JSON.stringify(exported()),eventBaseline);
assert.ok(toyIntervals.size>0,'Event Zone needs a bounded animation ticker');
advanceToys(6000);
eventFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(Math.abs(eventFrame.eventZoneProgress-.5)<1e-8);
document.hidden=true;events['document:visibilitychange']();
const eventSuspended=JSON.stringify(eventFrame);
advanceToys(25000);
document.hidden=false;events['document:visibilitychange']();
eventFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.equal(JSON.stringify(eventFrame),eventSuspended,
 'Safari background suspension must preserve the countdown position');
advanceToys(6000);
eventFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.equal(eventFrame.eventZoneProgress,0);
assert.equal(eventFrame.eventZoneDismiss,0);
// Inspect the four actual dismissal rays against the modern painter's
// radius fractions and drift, not merely the timer's state flags.
const priorZoneMove=canvasContext.moveTo,priorZoneLine=canvasContext.lineTo,
 zoneDismissRays=[];
canvasContext.moveTo=function(x,y){this._zoneFrom=[x,y];return priorZoneMove.apply(this,arguments);};
canvasContext.lineTo=function(x,y){
 if(this.strokeStyle==='rgba(255,255,255,0.325)'&&this.lineWidth===1.5)
  zoneDismissRays.push({start:this._zoneFrom.slice(),end:[x,y]});
 return priorZoneLine.apply(this,arguments);
};
try{advanceToys(325);}finally{
 canvasContext.moveTo=priorZoneMove;canvasContext.lineTo=priorZoneLine;
}
eventFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.equal(zoneDismissRays.length,4);
const zonePixelScale=window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,
 zoneRadius=eventFrame.eventZoneRadiusMm*zonePixelScale*(1-.5*.18),
 zoneX=eventFrame.eventZoneCenter.xMm*zonePixelScale,
 zoneY=eventFrame.eventZoneCenter.yMm*zonePixelScale;
assert.ok(Math.abs(zoneDismissRays[0].start[0]-
 (zoneX+Math.cos(.225)*zoneRadius*.725))<1e-6);
assert.ok(Math.abs(zoneDismissRays[0].end[1]-
 (zoneY+Math.sin(.225)*zoneRadius*1.075))<1e-6);
assert.ok(Math.abs(eventFrame.eventZoneDismiss-.5)<1e-8,
 'Event Zone contracts during the modern 650 ms dismissal');
advanceToys(325);
assert.ok(!window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('eventZone'));
assert.equal(toyIntervals.size,0,'expired zone must not leak a repaint timer');
assert.equal(JSON.stringify(exported()),eventBaseline,'Event Zone is a cosmetic overlay');
window.DilapidatedRemoteBoard.setRemotePaired(true,'display');
const zoneProjection={activeToys:['eventZone'],
 eventZoneCenter:{xMm:18,yMm:24},eventZoneRadiusMm:12,
 eventZoneProgress:.5,eventZoneDismiss:0};
assert.equal(window.DilapidatedRemoteBoard.applyRuntime(zoneProjection),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().eventZone.radiusMm,12);
const validZone=JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState());
assert.equal(window.DilapidatedRemoteBoard.applyRuntime(Object.assign({},zoneProjection,
 {eventZoneRadiusMm:Infinity})),false);
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState()),validZone,
 'malformed Remote event data cannot corrupt a valid accepted frame');
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(JSON.stringify(exported()),eventBaseline);
console.log('Dilapidated Lighthouse: Random Event Zone painting, suspended timing, Remote validation and persistence.');


// Hot Potato must follow modern Lighthouse's 30-hop accelerating clock.
// It is entirely transient: no save, Undo or structural mutation.
const potatoBaseline=JSON.stringify(exported());
assert.ok(exported().elements.length>0,'Hot Potato test requires a pyramid');
const potatoBeforeAlpha=drawing.lightAlphas.length;
click('hotPotato');
let potatoFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.ok(potatoFrame.activeToys.includes('hotPotato'));
const exclusivePotato=JSON.stringify(potatoFrame);
click('lightLottery');
click('hotPotato');
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.localRuntimeState()),exclusivePotato,
 're-triggering either randomizer must not cancel or restart Hot Potato');
assert.ok(exported().elements.some(e=>e.id===potatoFrame.hotPotatoChoiceId));
assert.ok(drawing.lightAlphas.length>potatoBeforeAlpha,
 'Hot Potato repaints real pyramid illumination');
assert.equal(JSON.stringify(exported()),potatoBaseline);
const potatoStepBefore=Number(ui.toyStatus.innerHTML.match(/Hot Potato: (\d+)\/30/)[1]);
advanceToys(390);
const potatoStepAfter=Number(ui.toyStatus.innerHTML.match(/Hot Potato: (\d+)\/30/)[1]);
assert.ok(potatoStepAfter>potatoStepBefore,'Hot Potato advances its hop clock');
document.hidden=true;events['document:visibilitychange']();
const pausedPotato=JSON.stringify(window.DilapidatedRemoteBoard.localRuntimeState());
advanceToys(25000);
document.hidden=false;events['document:visibilitychange']();
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.localRuntimeState()),pausedPotato,
 'Safari suspension must not skip Hot Potato hops');
advanceToys(30000);
assert.ok(!window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('hotPotato'),
 '30 hops and the 1350 ms hold should complete without lingering');
assert.equal(toyIntervals.size,0,'Hot Potato must release its interval');
assert.equal(JSON.stringify(exported()),potatoBaseline);
click('hotPotato');click('stopPotato');
assert.ok(!window.DilapidatedRemoteBoard.localRuntimeState().activeToys.includes('hotPotato'));
assert.equal(toyIntervals.size,0);
assert.equal(JSON.stringify(exported()),potatoBaseline);
const potatoId=exported().elements[0].id;
window.DilapidatedRemoteBoard.setRemotePaired(true,'display');
const potatoProjection={activeToys:['hotPotato'],hotPotatoChoiceId:potatoId,
 hotPotatoPreviousId:null};
assert.equal(window.DilapidatedRemoteBoard.applyRuntime(potatoProjection),true);
assert.equal(window.DilapidatedRemoteBoard.remoteRuntimeState().hotPotatoChoiceId,potatoId);
const beforeBadPotato=JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState());
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({
 activeToys:['hotPotato'],hotPotatoChoiceId:'unknown-piece',
 hotPotatoPreviousId:potatoId}),false);
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.remoteRuntimeState()),beforeBadPotato,
 'a malformed Remote hop cannot replace a valid illuminated frame');
assert.equal(window.DilapidatedRemoteBoard.applyRuntime({activeToys:[]}),true);
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(JSON.stringify(exported()),potatoBaseline);
console.log('Dilapidated Lighthouse: Hot Potato pacing, suspension, Remote validation and persistence.');

// Modern Constellation Draw: 2-5 live identities, Canvas strokes, no ticker
// or save mutation, plus atomic and hidden-shape Remote projections.
const constellationBridge=window.DilapidatedRemoteBoard;
const constellationSeed={format:'lighthouse-board',version:4,
 title:'Constellation regression',underlay:'none',elements:[
 {id:'const-a',kind:'pyramid',size:'small',pose:'upright',
  position:{xMm:20,yMm:30},headingDegrees:0,illumination:'full'},
 {id:'const-b',kind:'pyramid',size:'medium',pose:'flat',
  position:{xMm:50,yMm:50},headingDegrees:30,illumination:'full'},
 {id:'const-c',kind:'wedge',size:'large',pose:'flat',
  position:{xMm:70,yMm:80},headingDegrees:0,illumination:'wall'}],
 structures:[]};
assert.equal(constellationBridge.applyProposal(constellationSeed,'seed'),true);
const constellationSaved=JSON.stringify(board());
const constellationExport=JSON.stringify(exported());
const constellationLinesBefore=drawing.lines;
const constellationCirclesBefore=drawing.circles;
click('constellation');
let constellationFrame=constellationBridge.localRuntimeState();
assert.ok(constellationFrame.activeToys.includes('constellationDraw'));
assert.ok(constellationFrame.constellationElementIds.length>=2&&
 constellationFrame.constellationElementIds.length<=3);
assert.equal(new Set(constellationFrame.constellationElementIds).size,
 constellationFrame.constellationElementIds.length,'constellation IDs must be unique');
assert.ok(drawing.lines>constellationLinesBefore&&
 drawing.circles>constellationCirclesBefore,'constellation paints paths and nodes');
assert.equal(JSON.stringify(board()),constellationSaved,'cosmetic toggle cannot autosave');
assert.equal(JSON.stringify(exported()),constellationExport,'cosmetic toggle cannot export');
assert.equal(toyIntervals.size,0,'static constellation must never schedule a ticker');
click('constellation');
assert.ok(!constellationBridge.localRuntimeState().activeToys.includes('constellationDraw'));
assert.equal(JSON.stringify(board()),constellationSaved);
click('constellation');
constellationBridge.setRemotePaired(true,'display');
const constellationWire={activeToys:['constellationDraw'],
 constellationElementIds:['const-a','const-c']};
assert.equal(constellationBridge.applyRuntime(constellationWire),true);
assert.deepEqual(Array.from(constellationBridge.remoteRuntimeState().constellationIds),
 ['const-a','const-c']);
const validConstellation=JSON.stringify(constellationBridge.remoteRuntimeState());
for(const ids of [['const-a','const-a'],['const-a','missing'],
 ['const-a','const-b','const-c','d','e','f'],['const-b',43]]){
 assert.equal(constellationBridge.applyRuntime({
  activeToys:['constellationDraw'],constellationElementIds:ids}),false,
  'malformed or excessive remote constellations must be rejected');
 assert.equal(JSON.stringify(constellationBridge.remoteRuntimeState()),validConstellation,
  'a bad constellation cannot replace the previous valid remote frame');
}
const linesBeforeHide=drawing.lines;
assert.equal(constellationBridge.applyControlCommand({
 command:'setDisplayShapesVisible',visible:false}),true);
assert.equal(drawing.lines,linesBeforeHide,
 'hidden remote pyramids must not reveal positions through connecting strokes');
assert.equal(constellationBridge.applyControlCommand({
 command:'setDisplayShapesVisible',visible:true}),true);
assert.ok(drawing.lines>linesBeforeHide,'restored pieces reveal connecting strokes');
assert.equal(constellationBridge.applyRuntime({activeToys:[]}),true);
constellationBridge.setRemotePaired(false);
assert.equal(JSON.stringify(exported()),constellationExport,
 'remote constellation cannot mutate board exports');
assert.equal(constellationBridge.applyProposal({
 ...constellationSeed,elements:constellationSeed.elements.slice(0,1)},'seed'),true);
assert.ok(!constellationBridge.localRuntimeState().activeToys.includes('constellationDraw'),
 'replacing the board with one piece prunes stale constellation IDs');
console.log('Dilapidated Lighthouse: Constellation Draw identity, drawing, persistence and Remote passed.');

// Saturation: with 20 independently moving pieces, the 16-element relay cap
// must prioritize recently active pyramids, not the initial array order.
// Real gesture callbacks, not inaccessible closure-local test state.
// Wider viewport fits twenty non-overlapping physical pyramid targets.
window.innerWidth=900;window.innerHeight=580;
events['window:resize']();
const ghostCrowd=Array.from({length:20},(_,i)=>Object.assign(
 manualPiece('ghost-crowd-'+i,0,false),{
  x:(i%5)*25-50,y:Math.floor(i/5)*25-37.5
 }));
toyFixture(ghostCrowd);
click('ghostPaths');
for(let i=0;i<20;i++){
 const target=gesturePosition('ghost-crowd-'+i);
 canvas.onmousedown({clientX:target.x,clientY:target.y});
 window.onmousemove({clientX:target.x+25,clientY:target.y});
 window.onmouseup({clientX:target.x+25,clientY:target.y});
}
const crowdAfterMoves=JSON.stringify(exported());
const crowdFrame=window.DilapidatedRemoteBoard.localRuntimeState();
assert.equal(crowdFrame.ghostTrails.length,16);
assert.equal(Object.keys(crowdFrame.ghostTrailsModern).length,16);
assert.ok(crowdFrame.ghostTrailsModern['ghost-crowd-19'].length===2);
assert.ok(!crowdFrame.ghostTrailsModern['ghost-crowd-0']);
assert.equal(crowdFrame.ghostTrails[0].id,'ghost-crowd-19',
 'recently moved 17th through 20th pyramids must not be starved by first 16');
assert.ok(!crowdFrame.ghostTrails.some(t=>t.id==='ghost-crowd-0'));
assert.equal(crowdFrame.ghostTrails[0].points.length,2);
click('ghostPaths');
assert.equal(JSON.stringify(exported()),crowdAfterMoves,
 'capped lightweight visual relay may never alter saved geometry after moves');
console.log('Dilapidated Lighthouse: bounded Ghost Paths Remote favors recent pieces without persistence.');

// Corner Ricochet is a bounded transient physical overlay. Real Canvas
// drawing and momentum simulation must not change a saved board or Undo.
window.DilapidatedRemoteBoard.setRemotePaired(false);
const ricochetEmpty={format:'lighthouse-board',version:4,
 title:'Corner Ricochet regression',underlay:'none',elements:[],structures:[]};
assert.equal(window.DilapidatedRemoteBoard.applyProposal(ricochetEmpty,'seed'),true);
const ricochetBaseline=JSON.stringify(exported());
const ricochetDrawBefore=drawing.ricochetDraws;
click('cornerRicochet');
const ricochetStart=window.DilapidatedRemoteBoard.cornerRicochetState();
assert.equal(ricochetStart.length,4,'four physical corner projectiles are launched');
assert.ok(Math.abs(ricochetStart[0].xMm-2.25)<.0001&&
 Math.abs(ricochetStart[0].yMm-2.25)<.0001,
 'modern launch inset is 2.25 physical millimeters');
assert.deepEqual(drawing.cornerGunCenters.slice(-4),
 [[7,7],[canvas.width-7,7],[7,canvas.height-7],
  [canvas.width-7,canvas.height-7]],
 'all four fixed launchers must be painted at modern pixel centers');
assert.ok(drawing.ricochetDraws>=ricochetDrawBefore+4,
 'actual Canvas draws all four moving projectiles');
advanceToys(100);
const ricochetMoved=window.DilapidatedRemoteBoard.cornerRicochetState();
assert.ok(ricochetMoved[0].xMm>ricochetStart[0].xMm+2,
 'projectile travels in physical millimeters');
assert.equal(JSON.stringify(exported()),ricochetBaseline);
for(let i=0;i<5;i++)click('cornerRicochet');
assert.equal(window.DilapidatedRemoteBoard.cornerRicochetState().length,16,
 'rapid launches are capped to sixteen balls');
document.hidden=true;events['document:visibilitychange']();
const suspendedRicochet=JSON.stringify(window.DilapidatedRemoteBoard.cornerRicochetState());
advanceToys(30000);
document.hidden=false;events['document:visibilitychange']();
assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.cornerRicochetState()),
 suspendedRicochet,'Safari suspension must freeze projectile positions');
advanceToys(100);
assert.ok(toyIntervals.size>0,'running balls keep a real animation ticker');
click('stopRicochet');
assert.equal(window.DilapidatedRemoteBoard.cornerRicochetState().length,0);
assert.equal(toyIntervals.size,0,'stopping ricochets releases timer');
assert.equal(JSON.stringify(exported()),ricochetBaseline);
// A real rotated polygon is a reflection surface, not just a circular hit
// test. Place a large square directly in the first corner ball's trajectory.
const dims=window.DilapidatedRemoteBoard.dimensions();
toyFixture([Object.assign(manualPiece('ricochet-wall',2,false),{
 x:28-dims.widthMm/2,y:20-dims.heightMm/2})]);
const ricochetWallBaseline=JSON.stringify(exported());
click('cornerRicochet');
for(let i=0;i<4;i++)advanceToys(100);
const reflected=window.DilapidatedRemoteBoard.cornerRicochetState();
assert.ok(reflected.length>0&&reflected[0].velocityX<0,
 'rotated physical square wall must reflect incoming corner projectile');
assert.equal(JSON.stringify(exported()),ricochetWallBaseline,
 'projectile collisions must never delete or move physical board pieces');
click('stopRicochet');
assert.equal(toyIntervals.size,0);
assert.equal(JSON.stringify(exported()),ricochetWallBaseline);
const ricochetNoWall={...ricochetEmpty,title:'Ricochet lifetime'};
assert.equal(window.DilapidatedRemoteBoard.applyProposal(ricochetNoWall,'seed'),true);
click('cornerRicochet');
let ricochetTicks=0;
while(window.DilapidatedRemoteBoard.cornerRicochetState().length&&
 ricochetTicks++<400)advanceToys(100);
assert.equal(window.DilapidatedRemoteBoard.cornerRicochetState().length,0,
 'four edge collisions eventually release each ball from the board');
assert.equal(toyIntervals.size,0,
 'natural projectile expiration stops the animation ticker');
console.log('Dilapidated Lighthouse: bounded Corner Ricochet dynamics, suspension, Canvas and saved-board safety.');

 // Side Guns: unlike the cosmetic ricochets, these four real launchers
 // consume saved ammunition and destroy a physically intersected pyramid.
 const gunEmpty={format:'lighthouse-board',version:4,
   title:'Side Guns regression',underlay:'none',tableData:{},
   elements:[],structures:[]};
 assert.equal(window.DilapidatedRemoteBoard.applyProposal(gunEmpty,'seed'),true);
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().active,false);
 const gunDraws=drawing.circles;
 click('sideGuns');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().active,true);
 assert.deepEqual(Array.from(window.DilapidatedRemoteBoard.sideGunState().ammo),
   [5,5,5,5]);
 assert.ok(drawing.circles>gunDraws,'Canvas shows armed gun bodies and ammunition');
 assert.ok(exported().tableData.activeToys.includes('sideGuns'),
   'modern activeToys key persists');
 click('sideGuns'); // fully loaded toggle unloads exactly as modern does
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().active,false);
 click('sideGuns');
 const touch0=ui.gun0;
 const stopTouch={preventDefault(){}};
 touch0.ontouchstart({touches:[{clientX:32,clientY:32}],...stopTouch});
 touch0.ontouchmove({touches:[{clientX:58,clientY:35}],...stopTouch});
 touch0.ontouchcancel(stopTouch);
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().shots.length,0,
   'Safari touchcancel must never discharge');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5);
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().angles[0],45,
   'cancelled aim restores original angle');

 // Board commands and viewport changes cancel an unfinished Side Guns aim
 // before a late touchend can dispatch a round into a replaced board.
 touch0.ontouchstart({touches:[{clientX:60,clientY:48}],...stopTouch});
 click('export');
 touch0.ontouchend({touches:[],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'export during touch aim must not discharge');
 touch0.ontouchstart({touches:[{clientX:60,clientY:48}],...stopTouch});
 window.innerWidth=400;events['window:resize']();
 touch0.ontouchend({touches:[],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'Safari viewport change must cancel unfinished gun aim');
 window.innerWidth=320;events['window:resize']();
 touch0.ontouchstart({touches:[{clientX:60,clientY:48}],...stopTouch});
 events['window:blur']();
 touch0.ontouchend({touches:[],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'page blur must cancel aim without overriding board drag cancellation');

 // Physical touch identifiers matter: other fingers must not aim or fire.
 // A second contact on the canvas (outside the 132px gun target) must also
 // invalidate a gun gesture before the owner lifts.
 const gunFinger=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
 touch0.ontouchstart({touches:[gunFinger(501,32,32)],...stopTouch});
 touch0.ontouchmove({touches:[gunFinger(501,70,46)],...stopTouch});
 touch0.ontouchend({touches:[],
   changedTouches:[gunFinger(502,70,46)],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'lifting a different finger cannot discharge an owned gun gesture');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().angles[0],45,
   'ambiguous gun touch release restores the original aim');
 touch0.ontouchstart({touches:[gunFinger(511,33,33)],...stopTouch});
 touch0.ontouchmove({touches:[gunFinger(512,66,66)],...stopTouch});
 touch0.ontouchend({touches:[],
   changedTouches:[gunFinger(511,66,66)],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'a non-owner touch cannot move the launcher or fire on release');
 touch0.ontouchstart({touches:[gunFinger(521,34,34)],...stopTouch});
 touch0.ontouchmove({touches:[gunFinger(521,70,42)],...stopTouch});
 assert.equal(typeof events['window:touchstart'],'function',
   'Side Guns must watch for another finger outside the gun target');
 events['window:touchstart']({touches:[
   gunFinger(521,70,42),gunFinger(522,190,180)]});
 touch0.ontouchend({touches:[],
   changedTouches:[gunFinger(521,70,42)],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'a second finger anywhere cancels the gun rather than firing');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().angles[0],45);
 touch0.onmousedown({clientX:36,clientY:36,preventDefault(){}});
 events['window:mousemove']({clientX:40,clientY:40});
 events['window:mouseup']({});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],5,
   'Safari compatibility mouse events after touch must not double-fire');
 advanceToys(700); // allow a separate, intentional mouse gesture
 touch0.onmousedown({clientX:36,clientY:36,preventDefault(){}});
 events['window:mousemove']({clientX:38,clientY:38});
 events['window:mouseup']({});
 let gunState=window.DilapidatedRemoteBoard.sideGunState();
 assert.equal(gunState.ammo[0],4);
 assert.equal(gunState.shots.length,1);
 const localGunWire=window.DilapidatedRemoteBoard.localRuntimeState();
 assert.ok(localGunWire.activeToys.includes('sideGuns'));
 assert.deepEqual(Array.from(localGunWire.sideGunAmmo),[4,5,5,5]);
 assert.equal(localGunWire.projectiles.length,1);
 assert.equal(localGunWire.projectiles[0].ricochet,false);
 assert.equal(localGunWire.projectiles[0].radiusMm,.8);
assert.equal(localGunWire.projectiles[0].position.x,
 localGunWire.projectiles[0].position.xMm,
 'local shot provides modern x and older xMm for Remote interoperability');
assert.equal(localGunWire.projectiles[0].velocity.y,
 localGunWire.projectiles[0].velocity.yMm);
 assert.ok(Math.abs(Math.hypot(gunState.shots[0].vx,
   gunState.shots[0].vy)-85)<.00001);
 assert.equal(exported().elements.length,0,'firing at empty space is harmless');
 assert.deepEqual(Array.from(exported().tableData.sideGunAmmo),[4,5,5,5]);
 const gunInitialX=gunState.shots[0].xMm;
 advanceToys(100);
 assert.ok(window.DilapidatedRemoteBoard.sideGunState().shots[0].xMm>
   gunInitialX+5,'projectile travels in physical millimeters');
 document.hidden=true;events['document:visibilitychange']();
 const gunPaused=JSON.stringify(window.DilapidatedRemoteBoard.sideGunState().shots);
 advanceToys(20000);
 document.hidden=false;events['document:visibilitychange']();
 assert.equal(JSON.stringify(window.DilapidatedRemoteBoard.sideGunState().shots),
   gunPaused,'background Safari must freeze the shot');
 click('stopGuns');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().shots.length,0);
 assert.equal(toyIntervals.size,0,'unloading releases projectile timers');
 const gunTarget={...gunEmpty,title:'Side Guns impact',
   elements:[{id:'gun-target',size:'small',pose:'upright',
     headingDegrees:0,illumination:'full',
     position:{xMm:20,yMm:20}}]};
 assert.equal(window.DilapidatedRemoteBoard.applyProposal(gunTarget,'seed'),true);
 click('sideGuns');
 const gunTargetCount=exported().elements.length;
 // The real finger that started the aim releases it and fires exactly once.
 touch0.ontouchstart({touches:[gunFinger(600,38,38)],...stopTouch});
 touch0.ontouchend({touches:[],changedTouches:[gunFinger(600,38,38)],...stopTouch});
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().ammo[0],4);
 let gunTicks=0;
 while(exported().elements.length&&gunTicks++<35)advanceToys(100);
 assert.equal(exported().elements.length,0,
   'substepped round destroys the exact physical polygon it strikes');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().impacts,1,
   'impact ring is visible for 0.8 seconds');
 click('undo');
 assert.equal(exported().elements.length,gunTargetCount,
   'Side Guns destruction has one proper Undo checkpoint');
 click('stopGuns');
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().active,false);
 assert.deepEqual(Array.from(window.DilapidatedRemoteBoard.sideGunState().ammo),
   [0,0,0,0]);
 assert.equal(exported().tableData.sideGunAmmo[0],0);
 assert.ok(!exported().tableData.activeToys.includes('sideGuns'));
 // Match modern _tickProjectiles: the 0.8 mm painted circle does not
 // extend the destructive hitbox. The shot CENTER must cross the true
 // 14.2875 mm polygon; a visual graze remains harmless.
 for(const edge of [{offset:13.7,hit:true},{offset:14.8,hit:false},
   {offset:16.7,hit:false}]){
   const edgeTarget={...gunTarget,title:'Side Guns edge clearance '+edge.offset,
     elements:[{...gunTarget.elements[0],id:'edge-'+edge.offset,
       position:{xMm:20,yMm:20+edge.offset}}]};
   assert.equal(window.DilapidatedRemoteBoard.applyProposal(edgeTarget,'seed'),true);
   click('sideGuns');
   touch0.ontouchstart({touches:[{clientX:38,clientY:38}],...stopTouch});
   touch0.ontouchend({touches:[],...stopTouch});
   for(let t=0;t<20;t++)advanceToys(100);
   assert.equal(exported().elements.length,edge.hit?0:1,
     'disc-versus-polygon '+edge.offset+' mm offset');
   click('stopGuns');
 }
 const gunSaved=exported();
 assert.equal(window.DilapidatedRemoteBoard.applyProposal(gunSaved,'seed'),true);
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().active,false);
 // A round already in flight must not delete a remotely locked display.
 assert.equal(window.DilapidatedRemoteBoard.applyProposal(gunTarget,'seed'),true);
 click('sideGuns');
 touch0.ontouchstart({touches:[{clientX:38,clientY:38}],...stopTouch});
 touch0.ontouchend({touches:[],...stopTouch});
 window.DilapidatedRemoteBoard.setRemotePaired(true);
 advanceToys(500);
 assert.equal(window.DilapidatedRemoteBoard.sideGunState().shots.length,0,
   'locking Remote must disarm already launched bullets');
 assert.equal(exported().elements.length,1,'locked Remote board survives gun fire');
 window.DilapidatedRemoteBoard.setRemotePaired(false);
 click('stopGuns');
 assert.equal(toyIntervals.size,0);
 console.log('Dilapidated Lighthouse: Side Guns ammunition, physical impacts, Undo, Safari cancellation and Remote lock.');


const projectileBridge=window.DilapidatedRemoteBoard;
assert.equal(projectileBridge.applyProposal(gunEmpty,'seed'),true);
const projectileBaseline=JSON.stringify(projectileBridge.exportState());
projectileBridge.setRemotePaired(true,'display');
const wireFrame={activeToys:['sideGuns'],sideGunAnglesDegrees:[45,135,315,225],
 sideGunAmmo:[5,4,3,2],projectiles:[
  {position:{xMm:28,yMm:34},velocity:{xMm:42,yMm:22},
   radiusMm:2.1,ricochet:true,edgeHits:2,escaping:false},
  {position:{xMm:31,yMm:39},velocity:{xMm:85,yMm:0},
   radiusMm:.8,ricochet:false,edgeHits:0,escaping:false}
 ],impacts:[{position:{xMm:35,yMm:45},lifeSeconds:.7}]};
const beforeRemoteCircles=drawing.circles;
assert.equal(projectileBridge.applyRuntime(wireFrame),true);
const remoteView=projectileBridge.remoteRuntimeState();
assert.equal(remoteView.projectiles.length,2);
assert.equal(remoteView.impacts.length,1);
assert.equal(remoteView.sideGunsActive,true);
assert.deepEqual(Array.from(remoteView.sideGunAmmo),[5,4,3,2]);
assert.ok(drawing.circles>beforeRemoteCircles,'remote shot must draw');
const frameBaseline=JSON.stringify(remoteView);
for(const invalid of [
 {...wireFrame,projectiles:new Array(57).fill(wireFrame.projectiles[0])},
 {...wireFrame,projectiles:[{...wireFrame.projectiles[0],radiusMm:Infinity}]},
 {...wireFrame,projectiles:[{...wireFrame.projectiles[0],position:{xMm:10001,yMm:0}}]},
 {...wireFrame,projectiles:[{...wireFrame.projectiles[0],velocity:{xMm:2000,yMm:0}}]},
 {...wireFrame,impacts:new Array(41).fill(wireFrame.impacts[0])},
 {...wireFrame,impacts:[{position:{xMm:35,yMm:45},lifeSeconds:-1}]},
 {...wireFrame,sideGunAmmo:[5,5,9,5]},
 {...wireFrame,sideGunAnglesDegrees:[45,135,Infinity,225]}
]){
 assert.equal(projectileBridge.applyRuntime(invalid),false,
   'reject invalid or unbounded Remote projectile data');
 assert.equal(JSON.stringify(projectileBridge.remoteRuntimeState()),frameBaseline,
   'invalid runtime must not partially change projected visuals');
}
const beforeHiddenRemoteCircles=drawing.circles;
assert.equal(projectileBridge.applyControlCommand({command:'setDisplayShapesVisible',visible:false}),true);
assert.equal(drawing.circles,beforeHiddenRemoteCircles,'hidden shapes hide impact pixels');
assert.equal(projectileBridge.applyControlCommand({command:'setDisplayShapesVisible',visible:true}),true);
assert.ok(drawing.circles>beforeHiddenRemoteCircles,'visible again draws remote shots');
assert.equal(projectileBridge.applyRuntime({activeToys:[]}),true);
assert.equal(projectileBridge.remoteRuntimeState().projectiles.length,0);
assert.equal(projectileBridge.remoteRuntimeState().sideGunsActive,false);
assert.equal(JSON.stringify(projectileBridge.exportState()),projectileBaseline,
  'remote runtime must not mutate saved board data');
projectileBridge.setRemotePaired(false);
console.log('Dilapidated Lighthouse: bounded, read-only modern projectile projection and visual privacy.');


// A Remote Controller may hide every pyramid while continuing to send
// marker and toy commands. The Display must not reveal pyramid coordinates
// through either gold ripple rings or Lottery's winner ring.
const privateBridge=window.DilapidatedRemoteBoard;
const privateId='privacy-visible-then-hidden';
const privateSeed={format:'lighthouse-board',version:4,title:'Remote marker privacy',
  underlay:'none',elements:[{id:privateId,kind:'pyramid',size:'small',
    pose:'upright',position:{xMm:20,yMm:30},headingDegrees:0,
    illumination:'full'}],structures:[]};
assert.equal(privateBridge.applyProposal(privateSeed,'seed'),true);
privateBridge.setRemotePaired(true,'display',false);
const privatePpm=board().ppm;
const privateBase=14.2875*privatePpm/2;
function capturePrivateRadii(action){
  const arcs=[],oldArc=canvasContext.arc;
  canvasContext.arc=function(x,y,r){arcs.push(r);return oldArc.apply(this,arguments);};
  try{assert.equal(action(),true);}finally{canvasContext.arc=oldArc;}
  return arcs;
}
function radiusWasDrawn(arcs,r){
  return arcs.some(v=>Math.abs(v-r)<.001);
}
// Capture actual outline strokes instead of the obsolete gold circle radius.
function captureRipplePaths(action){
  const paths=[],oldMove=canvasContext.moveTo,oldLine=canvasContext.lineTo,
    oldStroke=canvasContext.stroke;
  let points=[];
  canvasContext.moveTo=function(x,y){points=[[x,y]];return oldMove.apply(this,arguments);};
  canvasContext.lineTo=function(x,y){points.push([x,y]);return oldLine.apply(this,arguments);};
  canvasContext.stroke=function(){
    if(typeof this.strokeStyle==='string'&&
      this.strokeStyle.indexOf('rgba(255,255,255,')===0&&
      (this.lineWidth===1.6||this.lineWidth===1)){
      paths.push({points:points.map(point=>point.slice()),
        alpha:Number(this.strokeStyle.split(',')[3].replace(')','')),
        width:this.lineWidth});
    }
    return oldStroke.apply(this,arguments);
  };
  try{assert.equal(action(),true);}finally{
    canvasContext.moveTo=oldMove;canvasContext.lineTo=oldLine;
    canvasContext.stroke=oldStroke;
  }
  return paths;
}
// At half-cycle, every square corner expands along its outward radial vector.
fakeNow=Math.floor(fakeNow/2250)*2250+1125;
const brightPaths=captureRipplePaths(()=>privateBridge.applyControlCommand({
  command:'setRipple',elementId:privateId,level:2}));
assert.equal(brightPaths.length,1,'normal Ripple must paint one polygon path');
assert.equal(brightPaths[0].points.length,4,'upright square has four vertices');
assert.equal(brightPaths[0].width,1.6);
const normalSpan=brightPaths[0].points[1][0]-brightPaths[0].points[0][0];
assert.ok(Math.abs(normalSpan-(14.2875+Math.SQRT2*8)*privatePpm)<.01,
  'normal Ripple expands 16 mm over a complete physical cycle');
const hiddenPaths=captureRipplePaths(()=>privateBridge.applyControlCommand({
  command:'setDisplayShapesVisible',visible:false}));
assert.equal(hiddenPaths.length,0,'hidden Table Display must not paint Ripple');
const hiddenNewPaths=captureRipplePaths(()=>privateBridge.applyControlCommand({
  command:'setRipple',elementId:privateId,level:1}));
assert.equal(hiddenNewPaths.length,0,'fresh hidden Ripple cannot reveal a piece');
const restoredPaths=captureRipplePaths(()=>privateBridge.applyControlCommand({
  command:'setDisplayShapesVisible',visible:true}));
assert.equal(restoredPaths.length,1,'showing shapes restores the retained Ripple');
assert.equal(restoredPaths[0].width,1,'dim Ripple uses one logical pixel');
const dimSpan=restoredPaths[0].points[1][0]-restoredPaths[0].points[0][0];
assert.ok(Math.abs(dimSpan-(14.2875+Math.SQRT2*5.2)*privatePpm)<.01,
  'dim Ripple expands 10.4 mm over a complete physical cycle');
assert.ok(restoredPaths[0].alpha<brightPaths[0].alpha,
  'dim Ripple must be fainter');
const outboundBeforeRipple=localRuntimeUpdates;
const animatedPaths=captureRipplePaths(()=>{advanceToys(180);return true;});
assert.ok(animatedPaths.length>0,'visible Ripple must keep repainting');
assert.equal(localRuntimeUpdates,outboundBeforeRipple,
  'read-only Ripple animation must never publish local Remote toy frames');
assert.ok(animatedPaths[0].points[1][0]-animatedPaths[0].points[0][0]>dimSpan,
  'Ripple must animate outward, not remain a stationary ring');
assert.equal(privateBridge.applyControlCommand({
  command:'setRipple',elementId:privateId,level:0}),true);
const ringAge=.2,ringRadius=privateBase+19+(ringAge*2136/840)*45;
const visibleWinner=capturePrivateRadii(()=>privateBridge.applyRuntime({
  activeToys:['lightLottery'],lotteryChoiceId:privateId,lotteryWinnerAge:ringAge}));
assert.ok(radiusWasDrawn(visibleWinner,ringRadius),
  'a visible winner has its animated Lottery ring');
const hiddenWinner=capturePrivateRadii(()=>privateBridge.applyControlCommand({
  command:'setDisplayShapesVisible',visible:false}));
assert.equal(radiusWasDrawn(hiddenWinner,ringRadius),false,
  'a hidden Table Display must not reveal the Lottery winner position');
const hiddenWinnerUpdate=capturePrivateRadii(()=>privateBridge.applyRuntime({
  activeToys:['lightLottery'],lotteryChoiceId:privateId,lotteryWinnerAge:ringAge}));
assert.equal(radiusWasDrawn(hiddenWinnerUpdate,ringRadius),false,
  'an updated winner frame cannot bypass Display visibility');
const restoredWinner=capturePrivateRadii(()=>privateBridge.applyControlCommand({
  command:'setDisplayShapesVisible',visible:true}));
assert.ok(radiusWasDrawn(restoredWinner,ringRadius));
assert.equal(privateBridge.exportState().elements.map(e=>e.id).join(','),privateId,
  'visual controls and projected winner cannot change the saved board');
assert.equal(privateBridge.applyRuntime({activeToys:[]}),true);
// Removing a piece must invalidate any stale marker, even if a subsequent
// imported board reuses its id.
assert.equal(privateBridge.applyControlCommand({
  command:'setRipple',elementId:privateId,level:2}),true);
const withoutPrivate=Object.assign({},privateSeed,{elements:[]});
assert.equal(privateBridge.applyProposal(withoutPrivate,'state'),true);
assert.equal(privateBridge.controlState().rippleLevels[privateId],undefined,
  'a deleted pyramid cannot leave an orphaned Remote Ripple');
assert.equal(privateBridge.applyProposal(privateSeed,'state'),true);
assert.equal(privateBridge.controlState().rippleLevels[privateId],undefined,
  'reimporting an id must not resurrect its previous owner marker');
// A tipped, rotated wedge uses a real triangle rather than the old circular
// marker. Its path must rotate with its physical shape, not the screen.
const rotatedSeed=Object.assign({},privateSeed,{elements:[Object.assign(
  {},privateSeed.elements[0],{kind:'wedge',pose:'flat',
    wedgeFlatFace:'triangle',headingDegrees:37})]});
assert.equal(privateBridge.applyProposal(rotatedSeed,'state'),true);
const rotatedPath=captureRipplePaths(()=>privateBridge.applyControlCommand({
  command:'setRipple',elementId:privateId,level:2}));
assert.equal(rotatedPath.length,1);
assert.equal(rotatedPath[0].points.length,3,
  'flat wedge Ripple must trace the three true polygon vertices');
assert.ok(Math.abs(rotatedPath[0].points[1][1]-rotatedPath[0].points[0][1])>.2,
  'rotated triangular Ripple edge must not remain horizontal');
assert.equal(privateBridge.applyControlCommand({
  command:'clearRipples'}),true);
privateBridge.setRemotePaired(false);
console.log('Dilapidated Lighthouse: hidden Remote ripple/Lottery privacy and stale-marker cleanup.');


// Modern Lighthouse stores manual web calibration in a path-wide cookie.
// A fresh lightweight installation may inherit that device measurement, but
// must prefer an existing Dilapidated manual value and never write the modern
// cookie back. Reboot the real board script for each startup case.
function rebootCalibration(cookie,localValue) {
  delete saved['dilapidated-lighthouse-v1'];
  delete saved['dilapidated-display-ppm-v1'];
  if(localValue!==null) saved['dilapidated-display-ppm-v1']=String(localValue);
  document.cookie=cookie;
  vm.runInNewContext(script,context,{filename:'dilapidated/board.html'});
  return window.DilapidatedRemoteBoard.dimensions().pixelsPerMm;
}
assert.equal(rebootCalibration('unrelated=1; lighthouse_calibration=6.125; other=2',null),6.125,
  'first-run calibration inherits the same-origin modern Lighthouse cookie');
assert.equal(saved['dilapidated-display-ppm-v1'],undefined,
  'reading the modern cookie must not silently overwrite lightweight settings');
const sharedCalibrationBridge=window.DilapidatedRemoteBoard;
const positionSeed={format:'lighthouse-board',version:4,title:'Physical calibration',
  underlay:'none',elements:[{id:'cookie-position',kind:'pyramid',size:'large',
  pose:'upright',position:{xMm:24.5,yMm:36.75},headingDegrees:45,
  illumination:'wall'}],structures:[]};
assert.equal(sharedCalibrationBridge.applyProposal(positionSeed,'seed'),true);
function sharedPosition(){
  return window.DilapidatedRemoteBoard.exportState().elements[0].position;
}
const positionFromCookie=sharedPosition();
assert.ok(Math.abs(positionFromCookie.xMm-24.5)<1e-8);
assert.ok(Math.abs(positionFromCookie.yMm-36.75)<1e-8);
assert.equal(rebootCalibration('lighthouse_calibration=6.125',3.75),3.75,
  'a local explicit calibration takes precedence over a modern cookie');
assert.equal(typeof ui.modernCalibration.onclick,'function',
  'modern calibration can be imported explicitly into an existing installation');
assert.equal(window.DilapidatedRemoteBoard.applyProposal(positionSeed,'seed'),true);
const beforeOptIn=sharedPosition();
click('modernCalibration');
assert.equal(window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,6.125);
assert.equal(saved['dilapidated-display-ppm-v1'],'6.125',
  'explicit opt-in persists a lightweight override');
assert.equal(document.cookie,'lighthouse_calibration=6.125',
  'the opt-in must not overwrite modern Lighthouse settings');
const afterOptIn=sharedPosition();
assert.ok(Math.abs(beforeOptIn.xMm-afterOptIn.xMm)<1e-8);
assert.ok(Math.abs(beforeOptIn.yMm-afterOptIn.yMm)<1e-8,
  'copying physical calibration preserves exported millimeter coordinates');
// A paired Display must never accept a local calibration edit while
// Controller authority keeps Table input locked.
document.cookie='lighthouse_calibration=7.5';
const lockedPpm=window.DilapidatedRemoteBoard.dimensions().pixelsPerMm;
const lockedLocal=saved['dilapidated-display-ppm-v1'];
window.DilapidatedRemoteBoard.setRemotePaired(true,'display',false);
click('modernCalibration');
assert.equal(window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,lockedPpm,
  'Remote input lock must reject explicit calibration transfer');
assert.equal(saved['dilapidated-display-ppm-v1'],lockedLocal,
  'Remote lock must not persist a new physical calibration');
assert.match(ui.calibrationStatus.textContent,/Remote board editing is locked/);
window.DilapidatedRemoteBoard.setRemotePaired(false);
assert.equal(rebootCalibration('lighthouse_calibration=1000',null),132/25.4,
  'implausible cookie calibration must be rejected');
assert.equal(rebootCalibration('lighthouse_calibration=%GG',null),132/25.4,
  'malformed cookie must not prevent the older-iPad fallback');
assert.equal(rebootCalibration('other_lighthouse_calibration=5',null),132/25.4,
  'partial cookie-name matches are forbidden');
const prior=window.DilapidatedRemoteBoard.dimensions().pixelsPerMm;
click('modernCalibration');
assert.equal(window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,prior,
  'an absent cookie must leave current calibration untouched');
assert.match(ui.calibrationStatus.textContent,/No usable modern Lighthouse calibration/);
console.log('Dilapidated Lighthouse: safe same-origin modern calibration fallback and explicit transfer.');


// A second tab must not overwrite this tab's board or one-step recovery
// backup. Simulate both delivered and missed storage events (old Safari can
// suspend the page before notifying it of writes from another tab).
const crossTabKey='dilapidated-lighthouse-v1';
const crossTabBackupKey='dilapidated-lighthouse-previous-v1';
// Earlier calibration tests deliberately delete the on-disk board and reboot
// the page. Create a fresh baseline in that final, live document first.
click('add');
const priorShared=JSON.parse(saved[crossTabKey]);
const otherTab=JSON.stringify({...priorShared,title:'Edited in another tab'});
const preservedBackup=saved[crossTabBackupKey];
const priorVisible=exported().elements.length;
saved[crossTabKey]=otherTab;
assert.equal(typeof events['window:storage'],'function',
  'cross-tab changes should raise a visible warning without replacing this tab');
events['window:storage']({key:crossTabKey,newValue:otherTab,storageArea:context.localStorage});
assert.match(ui.saveWarning.textContent,/Another tab changed/);
click('add');
assert.equal(saved[crossTabKey],otherTab,
  'local edits must not overwrite an externally changed autosave');
assert.equal(saved[crossTabBackupKey],preservedBackup,
  'a conflicting write must not destroy the previous recoverable version');
assert.equal(exported().elements.length,priorVisible+1,
  'the local unsaved work must remain exportable');
assert.match(ui.saveWarning.textContent,/Export this tab/);
// Explicit Load saved board intentionally chooses the other tab's version.
click('load');
assert.equal(exported().title,'Edited in another tab');
assert.equal(exported().elements.length,priorVisible);
assert.equal(ui.saveWarning.style.display,'none');
click('add');
assert.notEqual(saved[crossTabKey],otherTab,
  'normal autosaving must resume after explicitly loading the shared board');
// Also catch changes when Safari delivers no storage event.
const missedEvent=JSON.stringify({...JSON.parse(saved[crossTabKey]),title:'Changed while hidden'});
saved[crossTabKey]=missedEvent;
const previousBackup=saved[crossTabBackupKey];
click('add');
assert.equal(saved[crossTabKey],missedEvent,
  'read-before-write conflict detection must work without storage events');
assert.equal(saved[crossTabBackupKey],previousBackup);
assert.match(ui.saveWarning.textContent,/Another tab changed/);
click('load');
assert.equal(exported().title,'Changed while hidden');
click('add');
assert.notEqual(saved[crossTabKey],missedEvent,
  'reconciliation must restore ordinary autosave after a missed storage event');
console.log('Dilapidated Lighthouse: cross-tab autosave conflict detection, export and reconciliation.');


// Display parity: shape rendering is user-selectable, preserved in the
// portable board's table metadata, and included in coherent Undo/Redo.
// Calibration reboot tests above replace the bridge and all event handlers.
// Never assert against the stale bridge captured before those page reloads.
const displayBridge=window.DilapidatedRemoteBoard;
let displayRuntimeUpdates=0;
displayBridge.onRuntimeChange(function(){displayRuntimeUpdates++;});
click('clear');
// Earlier import/Remote tests may leave an explicit sharp-tip preference.
// Normalize the baseline rather than assuming a fresh browser profile.
if(ui.sharpTips.textContent==='Sharp triangle tips: on')click('sharpTips');
assert.equal(ui.sharpTips.textContent,'Sharp triangle tips: off',
  'Display regression must begin from an explicitly rounded board');
assert.equal(displayBridge.localRuntimeState().roundedTriangleTips,true,
  'outbound runtime must initially advertise the rounded appearance');
click('add');
click('flat');
const roundedTipBaseline=drawing.roundedTips;
assert.ok(roundedTipBaseline>0);
const beforeSharpRuntimeNotice=displayRuntimeUpdates;
click('sharpTips');
assert.equal(displayBridge.localRuntimeState().roundedTriangleTips,false,
 'outgoing runtime must reflect the physical sharp-tip appearance');
assert.ok(displayRuntimeUpdates>beforeSharpRuntimeNotice,
 'paired peers must be notified when the sharp-tip appearance changes');
assert.equal(ui.sharpTips.textContent,'Sharp triangle tips: on');
assert.equal(drawing.roundedTips,roundedTipBaseline,
  'sharp tips must draw actual vertices rather than a quadratic rounded tip');
assert.equal(exported().tableData.sharpTriangleTips,true,
  'modern Lighthouse should receive the sharp-tip setting in board metadata');
assert.equal(saved['dilapidated-sharp-tips-v1'],'true',
  'new boards should inherit the device appearance preference');
click('undo');
assert.equal(ui.sharpTips.textContent,'Sharp triangle tips: off',
  'Undo must restore the original rounded geometry');
assert.ok(drawing.roundedTips>roundedTipBaseline,
  'Undo must actually redraw a rounded apex');
click('redo');
assert.equal(ui.sharpTips.textContent,'Sharp triangle tips: on',
  'Redo must restore sharp triangle rendering');
// New must retain this device appearance setting and advertise the effective
// choice even before the first local toggle on that new board.
click('clear');
click('add');
click('flat');
assert.equal(exported().tableData.sharpTriangleTips,true,
  'new board export must include effective sharp-tip preference');

click('brightnessGuide');
assert.match(ui.displayGuideStatus.textContent,/Safari cannot change/);
click('orientationGuide');
assert.match(ui.displayGuideStatus.textContent,/rotation lock/);
click('fullscreenGuide');
assert.match(ui.displayGuideStatus.textContent,/Add to Home Screen/);
assert.equal(ui.displayGuideStatus.style.display,'block');
// Modern Remote runtime appearance is projected temporarily. It must not
// overwrite local device preferences, Undo history, or saved board geometry.
const localSharpBefore=ui.sharpTips.textContent;
const beforeRemoteTipPaint=drawing.roundedTips;
displayBridge.setRemotePaired(true,'display',false);
assert.equal(displayBridge.applyRuntime({activeToys:[],roundedTriangleTips:true}),true);
assert.equal(displayBridge.remoteRuntimeState().roundedTriangleTips,true);
assert.ok(drawing.roundedTips>beforeRemoteTipPaint,
 'modern Remote rounded-tip frame must actually change Canvas rendering');
assert.equal(ui.sharpTips.textContent,localSharpBefore,
 'Remote visual projection must not toggle local sharp-tip preference');
assert.equal(displayBridge.applyRuntime({activeToys:[],roundedTriangleTips:'yes'}),false);
assert.equal(displayBridge.remoteRuntimeState().roundedTriangleTips,true,
 'malformed Remote appearance field cannot replace the last valid frame');
displayBridge.clearRemoteRuntime();displayBridge.setRemotePaired(false);
assert.equal(ui.sharpTips.textContent,localSharpBefore);
console.log('Dilapidated Lighthouse: sharp/rounded triangle parity, Undo/Redo and Safari display guidance passed.');



// Saved boards now have a visible, searchable browser. The old prompt-based
// fallback remains usable when no row has been selected.
const libraryKey='dilapidated-named-boards-v1';
const savedCopyName='Boards & <Z>';
prompts.push('  '+savedCopyName+'  ');
click('saveNamed');
assert.ok(Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),savedCopyName));
assert.match(ui.namedPicker.innerHTML,/Boards &amp; &lt;Z&gt;/,
  'stored board names must render as text, not arbitrary HTML');
assert.equal(ui.namedPicker.value,savedCopyName,
  'newly saved board is selected without requiring another prompt');
assert.match(ui.namedPickerStatus.textContent,/saved boards shown/);
ui.namedFilter.value='nomatch';
ui.namedFilter.oninput();
assert.doesNotMatch(ui.namedPicker.innerHTML,/Boards &amp;/,
  'filter should hide names that do not match');
ui.namedFilter.value='boards';
ui.namedFilter.oninput();
assert.match(ui.namedPicker.innerHTML,/Boards &amp; &lt;Z&gt;/);
ui.namedFilter.value='';
ui.namedFilter.oninput();
ui.namedPicker.value=savedCopyName;
const libraryShapes=JSON.parse(JSON.parse(saved[libraryKey])[savedCopyName]).shapes.length;
click('add');
click('saveOverNamed');
assert.equal(JSON.parse(JSON.parse(saved[libraryKey])[savedCopyName]).shapes.length,libraryShapes+1,
  'save over selected must persist the current board, not another copy');
click('clear');
assert.equal(exported().elements.length,0);
ui.namedPicker.value=savedCopyName;
click('loadNamed');
assert.equal(exported().elements.length,libraryShapes+1,
  'opening a selected saved board must not require the name prompt');
ui.namedPicker.value=savedCopyName;
prompts.push('  Restored & <Z>  ');
click('renameSaved');
const renamedCopy='Restored & <Z>';
assert.ok(Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),renamedCopy));
assert.ok(!Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),savedCopyName),
  'renaming must remove the old directory entry');
assert.equal(ui.namedPicker.value,renamedCopy);
ui.namedPicker.value=renamedCopy;
prompts.push('Restored copy');
click('duplicateSaved');
assert.ok(Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),'Restored copy'));
assert.equal(ui.namedPicker.value,'Restored copy');
click('deleteNamed');
assert.ok(!Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),'Restored copy'));
assert.ok(Object.prototype.hasOwnProperty.call(JSON.parse(saved[libraryKey]),renamedCopy),
  'deletion of selected copy must preserve its original');
ui.namedPicker.value='';
click('saveOverNamed');
assert.match(ui.namedStatus.textContent,/Select an existing saved board/);
console.log('Dilapidated Lighthouse: searchable saved-board library, HTML safety, direct open, overwrite, rename, duplicate and delete passed.');

// Rectangular grids must share modern Lighthouse's one-stroke-per-boundary
// geometry. The previous per-cell strokeRect loop double-painted interior
// edges and performed 64 strokeRect calls drawing 256 edge segments on an 8x8 layout.
click('clear');
window.innerWidth=1000;window.innerHeight=1000;events['window:resize']();
if(board().checkerUnderlays)click('checkerUnderlays');
const gridLines=[];
const gridShades=[];
let gridRectangleStrokes=0,gridPathStrokes=0,gridMove=null;
const gridOldMove=canvasContext.moveTo,gridOldLine=canvasContext.lineTo;
const gridOldStroke=canvasContext.stroke,gridOldStrokeRect=canvasContext.strokeRect;
const gridOldFillRect=canvasContext.fillRect;
canvasContext.moveTo=function(x,y){
  gridMove=[x,y];return gridOldMove.call(this,x,y);
};
canvasContext.lineTo=function(x,y){
  if(gridMove)gridLines.push([gridMove[0],gridMove[1],x,y]);
  gridMove=[x,y];return gridOldLine.call(this,x,y);
};
canvasContext.stroke=function(){
  gridPathStrokes++;return gridOldStroke.call(this);
};
canvasContext.strokeRect=function(){
  gridRectangleStrokes++;return gridOldStrokeRect.apply(this,arguments);
};
canvasContext.fillRect=function(x,y,w,h){
  if(this.fillStyle==='rgba(255,255,255,0.0941176471)')
    gridShades.push([x,y,w,h]);
  return gridOldFillRect.call(this,x,y,w,h);
};
function sampleRectGrid(name){
  gridLines.length=0;gridShades.length=0;
  gridRectangleStrokes=0;gridPathStrokes=0;gridMove=null;
  ui.grid.value=name;ui.grid.onchange();
  return gridLines.slice();
}
function gridAxisLines(lines,axis){
  return lines.filter(p=>Math.abs(axis==='vertical'?p[0]-p[2]:p[1]-p[3])<1e-6);
}
let drawnGrid=sampleRectGrid('martianHalf');
assert.equal(drawnGrid.length,10,'4x4 board has 5 vertical and 5 horizontal boundaries');
assert.equal(gridAxisLines(drawnGrid,'vertical').length,5);
assert.equal(gridAxisLines(drawnGrid,'horizontal').length,5);
assert.equal(gridRectangleStrokes,0,'no duplicated cell-perimeter strokes');
assert.equal(gridPathStrokes,1,'all regular grid lines form a single Canvas stroke');
drawnGrid=sampleRectGrid('chess8x8');
assert.equal(drawnGrid.length,18,'8x8 grid should paint 18 boundaries, not 256 cells');
assert.equal(gridRectangleStrokes,0);
assert.equal(gridPathStrokes,1);
drawnGrid=sampleRectGrid('grid3x4');
assert.equal(drawnGrid.length,9,'3x4 has four vertical and five horizontal lines');
assert.equal(gridAxisLines(drawnGrid,'vertical').length,4);
assert.equal(gridAxisLines(drawnGrid,'horizontal').length,5);
click('checkerUnderlays');
drawnGrid=sampleRectGrid('grid4x4');
assert.equal(drawnGrid.length,10);
assert.equal(gridShades.length,8,'a 4x4 checker has exactly eight semi-transparent dark-board tiles');
assert.equal(gridRectangleStrokes,0,'checker shading must not double-stroke grid edges');
assert.equal(exported().tableData.checkerUnderlays,true,'checker overlay preference is portable');
drawnGrid=sampleRectGrid('volcano');
assert.equal(gridRectangleStrokes,2,'Volcano adds only perimeter and shrine accent rectangles');
assert.ok(drawnGrid.length>=12,'Volcano shared five-by-five boundaries remain visible');
assert.ok(gridShades.length>=8&&gridShades.length<=12,
 'Volcano paints only visible shaded cells, culling tiles beyond the viewport');
drawnGrid=sampleRectGrid('square');
assert.ok(drawnGrid.length>4&&drawnGrid.length<90,
  'infinite square grid uses a viewport-bounded number of lines');
assert.equal(gridRectangleStrokes,0,'infinite square grid must not render each cell separately');
assert.ok(gridShades.length>0,'infinite square checker shading still paints real cells');
canvasContext.moveTo=gridOldMove;canvasContext.lineTo=gridOldLine;
canvasContext.stroke=gridOldStroke;canvasContext.strokeRect=gridOldStrokeRect;
canvasContext.fillRect=gridOldFillRect;
console.log('Dilapidated Lighthouse: modern rectangular underlay line weights, exact boundary counts, checker shading and bounded Canvas work.');


// Ten minutes of simulated *active* Safari time: prove that the fast 50-ms
// Canvas clock does not issue 12,000 expensive UI reflows, leak retained
// samples, save board edits, or keep repainting after the toy is stopped.
// This is algorithmic software acceptance, not a real iPad battery test.
click('clear');
ui.grid.value='none';ui.grid.onchange();
const soakBoardBefore=exported();
click('redSweep');click('radar');
assert.equal(toyIntervals.size,1,'two continuous effects share one ticker');
assert.equal(Array.from(toyIntervalDelays.values())[0],50);
function soakMetrics(){
  // The playable board keeps its clocks inside an immediately invoked
  // function. The real Diagnostics UI is the supported observation boundary.
  click('diagnostics');
  const report=String(ui.diagnosticOutput.textContent||'');
  function number(label){
    const start=report.indexOf(label+': ');
    assert.ok(start>=0,'Missing performance metric: '+label);
    const value=parseInt(report.slice(start+label.length+2),10);
    assert.ok(Number.isFinite(value),'Invalid performance metric: '+label);
    return value;
  }
  return {painted:number('Repaints this session'),
    ui:number('Toy UI refreshes'),
    writes:number('Changed-value toy UI writes'),
    samples:number('Recent paints sampled'),
    ticker:number('Toy clock interval'),report};
}
const beforeSoak=soakMetrics();
for(let soakTick=0;soakTick<12000;soakTick++)advanceToys(50);
const afterSoak=soakMetrics();
const soakUiCost=afterSoak.ui-beforeSoak.ui;
const soakWrites=afterSoak.writes-beforeSoak.writes;
assert.ok(afterSoak.painted-beforeSoak.painted>=11999,
  'ten-minute visible animation should continue painting');
assert.ok(soakUiCost>1000&&soakUiCost<=2500,
  'fifty-millisecond Canvas should not force equally fast menu refreshes: '+soakUiCost);
assert.ok(soakWrites<=6,
  'stable toy controls should not repeatedly replace identical HTML: '+soakWrites);
assert.ok(afterSoak.samples<=120,
  'long-lived drawing histories must stay bounded');
assert.deepEqual(exported().elements,soakBoardBefore.elements,
  'a visual-only continuous toy must not alter the saved physical board');
document.hidden=true;events['document:visibilitychange']();
assert.equal(toyIntervals.size,0,'hidden Safari stops the animation interval');
// Gesture cancellation can repaint once at the visibility transition.
// Measure after that transition to isolate the hidden clock's behavior.
const paintedAtSuspend=soakMetrics().painted;
assert.ok(paintedAtSuspend-afterSoak.painted<=1,
  'suspending must not run a series of additional Canvas frames');
for(let hiddenTick=0;hiddenTick<100;hiddenTick++)advanceToys(50);
assert.equal(soakMetrics().painted,paintedAtSuspend,
  'hidden time must not consume Canvas paint cycles');
document.hidden=false;events['document:visibilitychange']();
assert.equal(toyIntervals.size,1,'visible Safari resumes one shared ticker');
click('radar');click('redSweep');
assert.equal(toyIntervals.size,0,'stopping all effects releases the clock');
const stoppedPaints=soakMetrics().painted;
for(let idleTick=0;idleTick<200;idleTick++)advanceToys(50);
assert.equal(soakMetrics().painted,stoppedPaints,
  'idle board must not keep repainting after its last animation ends');
assert.equal(soakMetrics().ticker,0);
assert.match(ui.toyStatus.innerHTML,/Toys inactive/);
console.log('Dilapidated Lighthouse: 10-minute virtual-time Canvas soak, throttled DOM, bounded memory, background pause and true idle passed.');
