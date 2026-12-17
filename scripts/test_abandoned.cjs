// Regression harness for Abandoned Lighthouse's ES5 Canvas interactions.
// This verifies the iOS-9-compatible event path, not physical old-iPad behavior.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('legacy/index.html','utf8');
const match=html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match,'legacy board must contain inline script');
const source=match[1];
new vm.Script(source,{filename:'legacy/index.html'});
assert.equal(/\b(?:let|const|class)\s+|=>/.test(source),false,'keep ES5 syntax');
const events=Object.create(null),ui=Object.create(null),storage=Object.create(null);
const g={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},
 fill(){},stroke(){},save(){},restore(){},translate(){},rotate(){}};
const canvas={width:0,height:0,getContext(){return g;},
 addEventListener(k,fn){events[k]=fn;}};
const document={body:{appendChild(){},removeChild(){}},
 createElement(){return {style:{},click(){}};},
 getElementById(id){if(id==='c')return canvas;
  if(!ui[id]){assert.ok(html.includes('id="'+id+'"'),'missing UI '+id);
   ui[id]={style:{},value:'',innerHTML:'',onclick:null,onchange:null};}
  return ui[id];}};
const window={innerWidth:320,innerHeight:480,addEventListener(k,fn){events['window:'+k]=fn;}};
const context={window,document,navigator:{userAgent:'iPad CPU OS 9_3_5'},
 localStorage:{getItem(k){return Object.prototype.hasOwnProperty.call(storage,k)?storage[k]:null;},
 setItem(k,v){storage[k]=String(v);}},
 prompt(){return null;},alert(s){throw Error('Unexpected alert '+s);},confirm(){return true;},
 setTimeout(){return 0;}};
vm.runInNewContext(source,context,{filename:'legacy/index.html'});
function click(id){assert.equal(typeof ui[id].onclick,'function',id+' button');ui[id].onclick();}
function board(){return JSON.parse(storage['abandoned-lighthouse-v1']);}
function near(actual,expected,label){assert.ok(Math.abs(actual-expected)<0.0001,label+': '+actual+' versus '+expected);}
function event(points){return{preventDefault(){},touches:points.map(p=>({clientX:p[0],clientY:p[1]})),
 changedTouches:points.map(p=>({clientX:p[0],clientY:p[1]}))};}
function twinStart(x,y){
 events.touchstart(event([[x-12,y]]));
 events.touchstart(event([[x-12,y],[x+12,y]]));
}
function twinMove(x,y,dx,dy,rotate){
 // Two initial touches span a horizontal segment of 24 pixels.
 const a=rotate*Math.PI/180,rx=12*Math.cos(a),ry=12*Math.sin(a);
 events.touchmove(event([[x+dx-rx,y+dy-ry],[x+dx+rx,y+dy+ry]]));
}
function twinEnd(){events.touchend(event([]));}
assert.equal(canvas.width,320);assert.equal(canvas.height,480);
assert.ok(Math.abs(Number(ui.ppm.value)-132/25.4)<1e-6,'iPad 2 calibration field must match physical scale at first launch');
assert.ok(Math.abs(parseFloat(ui.reference.style.width)-132)<1e-6,'first-launch 25.4 mm square must be 132 CSS pixels on iPad 2');
assert.match(ui.rotateMode.innerHTML||html,/Two-finger: move \+ rotate/);
click('add');const ppm=board().ppm;
twinStart(160,240);twinMove(160,240,20,10,90);twinEnd();
near(board().shapes[0].x,20/ppm,'simultaneous translation x');
near(board().shapes[0].y,10/ppm,'simultaneous translation y');
near(board().shapes[0].angle,90,'simultaneous rotation');
click('undo');near(board().shapes[0].x,0,'single Undo translation');
near(board().shapes[0].angle,0,'single Undo rotation');
click('redo');near(board().shapes[0].x,20/ppm,'Redo translation');
near(board().shapes[0].angle,90,'Redo rotation');
// Touching empty space must pan instead of moving a previously selected piece.
const previous=board();
twinStart(28,35);twinMove(28,35,30,14,0);twinEnd();
near(board().ox,previous.ox+30,'empty-space board pan x');
near(board().oy,previous.oy+14,'empty-space board pan y');
near(board().shapes[0].x,previous.shapes[0].x,'board pan preserves piece geometry');
click('undo');near(board().ox,previous.ox,'board pan is one Undo');
// An explicit board-pan mode retains the legacy gesture.
click('rotateMode');
assert.match(ui.rotateMode.innerHTML,/pan board/);
const beforePan=board(),cx=160+beforePan.shapes[0].x*ppm,cy=240+beforePan.shapes[0].y*ppm;
twinStart(cx,cy);twinMove(cx,cy,18,0,45);twinEnd();
near(board().ox,beforePan.ox+18,'explicit pan');
near(board().shapes[0].angle,beforePan.shapes[0].angle,'pan cannot rotate piece');
click('undo');
// Rotate-only mode leaves physical center fixed.
click('rotateMode');
assert.match(ui.rotateMode.innerHTML,/rotate only/);
const beforeRotate=board(),px=160+beforeRotate.shapes[0].x*ppm,py=240+beforeRotate.shapes[0].y*ppm;
twinStart(px,py);twinMove(px,py,20,12,-90);twinEnd();
near(board().shapes[0].x,beforeRotate.shapes[0].x,'rotate only x');
near(board().shapes[0].y,beforeRotate.shapes[0].y,'rotate only y');
near(board().shapes[0].angle,beforeRotate.shapes[0].angle-90,'rotate only heading');
click('undo');click('rotateMode');
assert.match(ui.rotateMode.innerHTML,/move \+ rotate/);
// Cancellation rolls back both pose and origin, with no partial autosave.
const stable=JSON.stringify(board());
const stableCenter={x:160+board().shapes[0].x*ppm,y:240+board().shapes[0].y*ppm};
twinStart(stableCenter.x,stableCenter.y);
twinMove(stableCenter.x,stableCenter.y,23,9,70);
events.touchcancel();
assert.equal(JSON.stringify(board()),stable,'touch cancellation restores board');
twinStart(28,35);twinMove(28,35,25,12,0);
events['window:blur']();
events.touchend(event([])); // after browser blur, all contacts must be released before a new gesture
assert.equal(JSON.stringify(board()),stable,'window blur restores panning');
// Nested pyramids must move and rotate together, with one Undo.
click('undo'); // undo the initial transformed pose, leaving its piece centered
click('add');click('size');click('stack');
let nested=board();
assert.ok(nested.shapes[0].group&&nested.shapes[0].group===nested.shapes[1].group);
twinStart(160,240);twinMove(160,240,14,8,45);twinEnd();
nested=board();
console.log('rigid movement diagnostic',JSON.stringify(nested.shapes));
for(const item of nested.shapes){near(item.x,14/ppm,'group x');near(item.y,8/ppm,'group y');
 near(item.angle,45,'group angle');}
click('undo');for(const item of board().shapes){near(item.x,0,'nested Undo x');near(item.angle,0,'nested Undo angle');}
// Desktop mouse remains usable after the compatibility-touch suppression interval.
context.Date=class TestLaterDate extends Date{getTime(){return super.getTime()+2000;}};
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:182,clientY:240});
window.onmouseup({clientX:182,clientY:240});
delete context.Date;
near(board().shapes[0].x,22/ppm,'mouse drag remains intact');
click('undo');near(board().shapes[0].x,0,'mouse Undo');
// A tap, an intervening two-finger gesture and another tap cannot resize via stale double-tap.
const beforeTap=board().shapes[0].size;
events.touchstart(event([[160,240]]));events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:160,clientY:240}]});
twinStart(160,240);twinMove(160,240,0,0,5);twinEnd();
events.touchstart(event([[160,240]]));events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:160,clientY:240}]});
assert.equal(board().shapes[0].size,beforeTap,'intervening multi-touch clears double-tap');
// Lighthouse geometry: outward directional drag tips about the base hinge.
click('clear');click('add');
const centerX=160,centerY=240;
events.touchstart(event([[centerX,centerY]]));
events.touchmove(event([[centerX+110,centerY]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:centerX+110,clientY:centerY}]});
let tipped=board();
assert.equal(tipped.shapes[0].flat,true,'outward one-finger drag tips upright footprint');
near(tipped.shapes[0].x,(14.2875+25.4)/2,'tipping moves footprint center by hinge length');
near(tipped.shapes[0].angle,90,'tipped footprint points along drag');
click('undo');assert.equal(board().shapes[0].flat,false,'Undo reverses one-finger tip');
click('redo');assert.equal(board().shapes[0].flat,true,'Redo restores tip');
// Stand by dragging from inside the flat triangle across its wide base.
const flatCenterX=centerX+tipped.shapes[0].x*ppm;
events.touchstart(event([[flatCenterX,centerY]]));
events.touchmove(event([[centerX-30,centerY]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:centerX-30,clientY:centerY}]});
assert.equal(board().shapes[0].flat,false,'base-crossing flat gesture stands piece');
near(board().shapes[0].x,0,'standing returns center to hinge');
click('undo');assert.equal(board().shapes[0].flat,true,'stand is one Undo');
click('redo');assert.equal(board().shapes[0].flat,false,'stand is one Redo');
// Dragging only inside a footprint or tangentially must never tip it.
events.touchstart(event([[centerX,centerY]]));
events.touchmove(event([[centerX+10,centerY]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:centerX+10,clientY:centerY}]});
assert.equal(board().shapes[0].flat,false,'insufficient travel does not tip');
// Distinct nearby pieces must not count as a double tap.
click('clear');click('add');click('add');
twinStart(160,240);twinMove(160,240,65,0,0);twinEnd();
let separated=board();assert.equal(separated.shapes.length,2);
const firstSize=separated.shapes[0].size,secondSize=separated.shapes[1].size;
events.touchstart(event([[179,240]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:179,clientY:240}]});
events.touchstart(event([[207,240]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:207,clientY:240}]});
assert.equal(board().shapes[0].size,firstSize,'first piece unchanged by next-piece tap');
assert.equal(board().shapes[1].size,secondSize,'nearby distinct piece must not cycle');
// Automatic nesting is exclusive to different-size wall outlines.
click('clear');click('add');click('light');click('add');click('size');click('light');
twinStart(160,240);twinMove(160,240,8,0,0);twinEnd();
let autoNested=board();
assert.ok(autoNested.shapes[0].group&&autoNested.shapes[0].group===autoNested.shapes[1].group,
 'two nested hollow footprints form a rigid group');
near(autoNested.shapes[0].x,autoNested.shapes[1].x,'auto-nest x alignment');
click('undo');assert.equal(board().shapes[0].group,null,'auto-nest is one Undo');
click('redo');assert.ok(board().shapes[0].group,'auto-nest is one Redo');
// Solid footprints must push rather than turn into a hollow nesting structure.
click('clear');click('add');click('add');click('size');
twinStart(160,240);twinMove(160,240,8,0,0);twinEnd();
const pushed=board();
assert.equal(pushed.shapes[0].group,null,'solid footprints do not auto-nest');
assert.equal(pushed.shapes[1].group,null,'solid overlap does not invent group');
assert.ok(Math.abs(pushed.shapes[0].x)+Math.abs(pushed.shapes[0].y)>1,
 'modern two-finger transform pushes different-size solid neighbor');
click('undo');near(board().shapes[0].x,0,'one Undo restores pushed neighbor');
function identified(touches,changed){return{preventDefault(){},
 touches:touches.map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]})),
 changedTouches:(changed||touches).map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]}))};}
// Reordering actual Touch.identifier values cannot invert rotation.
click('clear');click('add');
events.touchstart(identified([[11,148,240]]));
events.touchstart(identified([[11,148,240],[22,172,240]]));
events.touchmove(identified([[22,160,252],[11,160,228]]));
events.touchend(identified([[22,160,252]],[[11,160,228]]));
assert.equal(board().shapes[0].angle,0,'lifting one contact must not prematurely commit transform');
events.touchend(identified([],[[22,160,252]]));
near(board().shapes[0].angle,90,'reordered finger list keeps rotation sign');
// Replacement after partial lift must roll back the whole gesture, not transform under new ownership.
const ownedBefore=JSON.stringify(board());
events.touchstart(identified([[11,148,240]]));
events.touchstart(identified([[11,148,240],[22,172,240]]));
events.touchmove(identified([[11,145,245],[22,180,256]]));
events.touchend(identified([[22,180,256]],[[11,145,245]]));
events.touchstart(identified([[22,180,256],[33,210,250]],[[33,210,250]]));
events.touchmove(identified([[22,182,250],[33,230,260]]));
events.touchend(identified([],[[22,182,250],[33,230,260]]));
assert.equal(JSON.stringify(board()),ownedBefore,'contact replacement cancels and rolls back');
// Modern Lighthouse never shoves neighboring pieces as a consequence of tipping.
// The collision option controls legacy mouse conveniences, not pose changes.
click('clear');click('add');click('add');
twinStart(160,240);twinMove(160,240,100,0,0);twinEnd();
let poseNeighbor=board().shapes[1].x;
click('collision');
events.touchstart(event([[160,240]]));
events.touchmove(event([[270,240]]));
events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:270,clientY:240}]});
assert.equal(board().shapes[0].flat,true,'one finger tipping succeeds with pushing option enabled');
near(board().shapes[1].x,poseNeighbor,'tipping must not push a neighbor');
click('undo');assert.equal(board().shapes[0].flat,false,'tipping remains one Undo');
click('collision');
// A hollow pyramid must nest when stood upright. Making a nest member flat,
// solid, resized or deleted must never leave stale singleton group metadata.
click('clear');click('add');click('light');click('add');click('size');click('flat');click('light');
assert.equal(board().shapes[1].group,null,'flat outline cannot nest');
click('flat');assert.ok(board().shapes[0].group&&board().shapes[0].group===board().shapes[1].group,
 'standing hollow pyramid automatically nests');
click('size');assert.equal(board().shapes[0].group,null,'resizing member clears remaining singleton');
assert.equal(board().shapes[1].group,null,'resized member detaches from nest');
click('undo');assert.ok(board().shapes[0].group,'resizing and detaching are a single Undo');
click('clear');click('add');click('add');click('size');click('stack');
assert.ok(board().shapes[0].group&&board().shapes[1].group,'manual nest exists');
click('detach');assert.equal(board().shapes[0].group,null,'detached member leaves no singleton group');
assert.equal(board().shapes[1].group,null,'remaining singleton group is removed');
click('undo');assert.ok(board().shapes[0].group&&board().shapes[0].group===board().shapes[1].group,
 'detaching a nested member is a single Undo');
console.log('Abandoned Lighthouse: directional hinge tipping/standing, distinct double taps, wall nesting, cross-size pushing, touch ownership, cancellation, and desktop mouse passed.');

// Invalid imported backups must never destroy the live board or its Undo history.
// Previously load() cleared s before validating a null shape, and the import
// handler's update() then overwrote the valid saved board.
const recoverBefore=JSON.stringify(board());
const savedPrompt=context.prompt,savedAlert=context.alert;
const recoveryMessages=[];
context.alert=message=>recoveryMessages.push(String(message));
context.prompt=()=>JSON.stringify({shapes:[null],ppm:4,grid:'none'});
click('import');
assert.match(recoveryMessages.pop(),/No usable footprints/);
assert.equal(JSON.stringify(board()),recoverBefore,'bad legacy backup leaves saved board untouched');
click('add');
assert.equal(board().shapes.length,JSON.parse(recoverBefore).shapes.length+1,
 'bad legacy backup must not clear the in-memory board');
click('undo');
assert.equal(JSON.stringify(board()),recoverBefore,'Undo works after rejected import');
context.prompt=()=>JSON.stringify({format:'lighthouse-board',elements:[null]});
click('import');
assert.match(recoveryMessages.pop(),/No usable Lighthouse elements/);
assert.equal(JSON.stringify(board()),recoverBefore,'bad Lighthouse board must not change current board');
// Malformed numeric metadata can throw after valid footprint parsing; the
// transaction must not have changed the live board before that conversion.
context.prompt=()=>JSON.stringify({shapes:[{x:0,y:0,size:0}],ppm:{toString:null},grid:'none'});
click('import');
assert.match(recoveryMessages.pop(),/Invalid board/);
assert.equal(JSON.stringify(board()),recoverBefore,'bad calibration cannot partially replace the board');
context.prompt=savedPrompt;
const priorSetItem=context.localStorage.setItem;
context.localStorage.setItem=()=>{throw Error('storage quota exceeded');};
click('save');
assert.match(recoveryMessages.pop(),/Local storage unavailable/,'manual save must disclose storage failure');
context.localStorage.setItem=priorSetItem;
context.alert=savedAlert;
console.log('Abandoned Lighthouse: atomic malformed-board import and storage-failure notice passed.');


// A closed empty-origin loop toggles only the enclosed upright footprint.
// Open arcs, short scribbles and a gesture beginning on a piece do not toggle.
click('clear');click('add');
const ringCenter={x:160,y:240},ringRadius=48;
function circleStroke(fraction){
 const points=[],steps=24;
 for(let i=0;i<=steps;i++){const angle=-Math.PI/2+Math.PI*2*fraction*i/steps;
  points.push([ringCenter.x+ringRadius*Math.cos(angle),ringCenter.y+ringRadius*Math.sin(angle)]);}
 events.touchstart(event([points[0]]));
 for(let i=1;i<points.length;i++)events.touchmove(event([points[i]]));
 events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:points[points.length-1][0],clientY:points[points.length-1][1]}]});
}
assert.equal(board().shapes[0].outline,false);
circleStroke(1);
assert.equal(board().shapes[0].outline,true,'closed circle makes footprint hollow');
click('undo');assert.equal(board().shapes[0].outline,false,'circle is one Undo');
click('redo');assert.equal(board().shapes[0].outline,true,'circle is one Redo');
circleStroke(0.5);
assert.equal(board().shapes[0].outline,true,'open semicircle must not toggle');
circleStroke(1);
assert.equal(board().shapes[0].outline,false,'second circle restores solid');
console.log('Abandoned Lighthouse: encirclement illumination and negative open-arc test passed.');
