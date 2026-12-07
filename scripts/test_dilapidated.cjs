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
assert.equal(/\b(?:let|const|class)\s+|=>/.test(script), false,
  'Old Safari build should not acquire newer JavaScript syntax');
const ui = Object.create(null);
const events = Object.create(null);
const saved = Object.create(null);
const prompts = [];
const copies = [];
const drawing = {strokes:0, lines:0};
const canvasContext = {
  fillRect(){}, strokeRect(){drawing.strokes++;}, beginPath(){},
  moveTo(){drawing.lines++;}, lineTo(){drawing.lines++;},
  closePath(){}, fill(){}, stroke(){}, save(){}, restore(){},
  translate(){}, rotate(){}
};
const canvas = {
  width:0, height:0,
  getContext(){return canvasContext;},
  addEventListener(name, callback){events[name] = callback;}
};
const document = {
  body: {appendChild(){},removeChild(){}},
  createElement(){return {style:{},click(){}};},
  getElementById(id) {
    if(id==='c') return canvas;
    if(!ui[id]) {
      assert.ok(html.includes('id="'+id+'"'), 'Missing control '+id);
      ui[id]={style:{},value:'',innerHTML:'',onclick:null,onchange:null};
    }
    return ui[id];
  }
};
const window = {
  innerWidth:320,innerHeight:480,
  addEventListener(name,fn){events['window:'+name]=fn;}
};
const context = {
  window, document, navigator:{userAgent:'Mozilla/5.0 (iPad; CPU OS 9_3_5 like Mac OS X)'},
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
assert.equal(canvas.width,320);
assert.equal(canvas.height,480);
function click(id){assert.equal(typeof ui[id].onclick,'function',id+' click');ui[id].onclick();}
function exported(){click('export');return JSON.parse(copies.pop());}
function board(){return JSON.parse(saved['dilapidated-lighthouse-v1']);}
const original=exported();
assert.equal(original.version,4);
assert.deepEqual(Array.from(original.elements),[]);
click('add');
click('kind'); // pyramid -> wedge
click('flat');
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
// Named boards are independent, and restored pieces retain kind and shape.
canvas.onmousedown({clientX:160,clientY:240,shiftKey:false});
window.onmouseup({clientX:160,clientY:240});
click('kind'); // pyramid -> wedge
click('flat');
prompts.push('Snapshot A');
click('saveNamed');
assert.ok(saved['dilapidated-named-boards-v1'].includes('Snapshot A'));
click('size');
prompts.push('Snapshot A');
click('loadNamed');
assert.equal(exported().elements[0].kind,'wedge');
assert.equal(exported().elements[0].size,'small');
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
// Do not silently discard a modern underlay we cannot draw yet.
const wheel=JSON.parse(JSON.stringify(out));
wheel.underlay='wheel';
prompts.push(JSON.stringify(wheel));
click('import');
assert.equal(exported().underlay,'wheel');
assert.equal(ui.unrendered.style.display,'block');
// A rejected oversized import must leave the current board intact.
const beforeInvalid=JSON.stringify(board());
const oversized=JSON.parse(JSON.stringify(wheel));
oversized.elements=Array(301).fill(wheel.elements[0]);
prompts.push(JSON.stringify(oversized));
assert.throws(()=>click('import'),/Too many elements/);
assert.equal(JSON.stringify(board()),beforeInvalid);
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
assert.ok(!('abandoned-lighthouse-v1' in saved));
console.log('Dilapidated Lighthouse: interactions, data fidelity, saves and grids passed.');
