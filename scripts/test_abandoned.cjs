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
assert.equal(JSON.stringify(board()),stable,'window blur restores panning');
// Nested pyramids must move and rotate together, with one Undo.
click('undo'); // undo the initial transformed pose, leaving its piece centered
click('add');click('size');click('stack');
let nested=board();
assert.ok(nested.shapes[0].group&&nested.shapes[0].group===nested.shapes[1].group);
twinStart(160,240);twinMove(160,240,14,8,45);twinEnd();
nested=board();
for(const item of nested.shapes){near(item.x,14/ppm,'group x');near(item.y,8/ppm,'group y');
 near(item.angle,45,'group angle');}
click('undo');for(const item of board().shapes){near(item.x,0,'nested Undo x');near(item.angle,0,'nested Undo angle');}
// Ordinary mouse dragging remains functional.
canvas.onmousedown({clientX:160,clientY:240});
window.onmousemove({clientX:182,clientY:240});
window.onmouseup({clientX:182,clientY:240});
near(board().shapes[0].x,22/ppm,'mouse drag remains intact');
click('undo');near(board().shapes[0].x,0,'mouse Undo');
// A tap, an intervening two-finger gesture and another tap cannot resize via stale double-tap.
const beforeTap=board().shapes[0].size;
events.touchstart(event([[160,240]]));events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:160,clientY:240}]});
twinStart(160,240);twinMove(160,240,0,0,5);twinEnd();
events.touchstart(event([[160,240]]));events.touchend({preventDefault(){},touches:[],changedTouches:[{clientX:160,clientY:240}]});
assert.equal(board().shapes[0].size,beforeTap,'intervening multi-touch clears double-tap');
console.log('Abandoned Lighthouse: simultaneous transform, nesting, pan/rotate modes, Undo/Redo, cancellation, and mouse parity passed.');
