// Failure-injection tests for older-Safari autosave recovery. No browser required.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('dilapidated/board.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
assert.equal(/\b(?:let|const|class)\s+|=>/.test(script), false,
  'Shipped board code must remain compatible with older Safari');
const primary='dilapidated-lighthouse-v1';
const previous='dilapidated-lighthouse-previous-v1';
const damaged='dilapidated-lighthouse-damaged-v1';
function snapshot(title, pieces) {
  return JSON.stringify({shapes: pieces || [], ppm:4, grid:'none', ox:0, oy:0,
    snap:false, checkerUnderlays:false, title, tableData:{}, unrenderedUnderlay:''});
}
function piece() {
  return {id:'piece-1',x:0,y:0,size:0,angle:0,outline:false,flat:false,
    group:null,kind:'pyramid',face:'triangle',groupKind:'nest'};
}
function launch(initial, failKey, failReads) {
  const saved=Object.assign(Object.create(null),initial||{});
  const ui=Object.create(null), prompts=[], alerts=[];
  const graphics=new Proxy({}, {get(target,prop) {
    return target[prop] || function(){return {width:0};};
  }});
  const canvas={width:0,height:0,getContext(){return graphics;},
    addEventListener(){}};
  const document={
    // The needle dialog listens at document level so mouse releases outside
    // its Canvas end a gesture. The recovery-only DOM mock has no events.
    addEventListener(){},
    body:{appendChild(){},removeChild(){}},
    createElement(){return {style:{},click(){}};},
    getElementById(id) {
      if(id==='c')return canvas;
      assert.ok(html.includes('id="'+id+'"'),'missing control '+id);
      if(!ui[id])ui[id]={style:{display:(id==='recoveryPanel'||id==='saveWarning')?'none':''},value:'',innerHTML:'',textContent:'',
        onclick:null,onchange:null};
      return ui[id];
    }
  };
  const window={innerWidth:320,innerHeight:480,addEventListener(){}};
  const storage={
    getItem(key){if(failReads)throw Error('read unavailable');
      return Object.prototype.hasOwnProperty.call(saved,key)?saved[key]:null;},
    setItem(key,value){if(key===failKey)throw Error('quota exceeded');
      saved[key]=String(value);}
  };
  const context={window,document,navigator:{userAgent:'iPad OS 9_3_5'},
    localStorage:storage,Date,Math,JSON,
    setInterval(){return 1;},clearInterval(){},
    prompt(message,value){prompts.push({message,value});return null;},
    confirm(){return true;},alert(message){alerts.push(message);}};
  document.getElementById('recoveryPanel');document.getElementById('saveWarning');
  vm.runInNewContext(script,context,{filename:'dilapidated/board.html'});
  return {saved,ui,prompts,alerts,context,click(id){
    assert.equal(typeof ui[id].onclick,'function',id+' must be clickable');
    ui[id].onclick();
  }};
}
const original=snapshot('Good current board',[piece()]);
const backup=snapshot('Previous playable board',[piece()]);
// A readable primary is opened ordinarily, with no recovery interruption.
let app=launch({[primary]:original,[previous]:backup});
assert.equal(app.ui.recoveryPanel.style.display,'none');
assert.equal(app.saved[primary],original);
assert.equal(app.ui.saveWarning.style.display,'none');
// Startup first loads a saved board while canvas dimensions are still zero.
// Keep the old origin until initial sizing, then reanchor it to current
// viewport dimensions without rewriting the original backup.
const landscapeSnapshot=JSON.parse(original);
landscapeSnapshot.viewportWidth=700;
landscapeSnapshot.viewportHeight=360;
app=launch({[primary]:JSON.stringify(landscapeSnapshot)});
assert.equal(JSON.parse(app.saved[primary]).viewportWidth,700,
  'initial loading should preserve the original viewport until the first update');
app.click('export');
const resumed=JSON.parse(app.prompts[app.prompts.length-1].value);
assert.ok(Math.abs(resumed.elements[0].position.xMm-87.5)<1e-7,
  'startup must preserve the old landscape physical x-coordinate');
assert.ok(Math.abs(resumed.elements[0].position.yMm-45)<1e-7,
  'startup must preserve the old landscape physical y-coordinate');
assert.equal(JSON.parse(app.saved[primary]).viewportWidth,320,
  'the first explicit update may persist the corrected current viewport');
// Invalid current data must remain intact, even if the board is edited.
const bad='{"shapes":[{"size":"not-a-number"}]}';
app=launch({[primary]:bad,[previous]:backup});
assert.equal(app.ui.recoveryPanel.style.display,'block');
app.click('add');
assert.equal(app.saved[primary],bad,'normal edits must never overwrite a damaged autosave');
app.click('copyDamaged');
assert.equal(app.prompts[0].value,bad,'damaged data must be available for manual rescue');
app.click('recoverPreviousStartup');
assert.equal(app.ui.recoveryPanel.style.display,'none');
assert.equal(JSON.parse(app.saved[primary]).title,'Previous playable board');
assert.equal(app.saved[previous],backup,
  'recovering must preserve the valid previous backup');
assert.equal(app.ui.saveWarning.style.display,'none');
// Numeric nulls, blank strings and booleans are not legitimate saved
// coordinates. Older JavaScript's isFinite(null) otherwise interpreted
// these as zero and could silently relocate a physical pyramid.
for(const [label,mutate] of [
 ['null position',d=>{d.shapes[0].x=null;}],
 ['blank position',d=>{d.shapes[0].y=' ';}],
 ['boolean pyramid size',d=>{d.shapes[0].size=false;}],
 ['null calibration',d=>{d.ppm=null;}],
 ['blank horizontal pan',d=>{d.ox=' ';}]
]){
 const damagedCopy=JSON.parse(original);
 mutate(damagedCopy);
 const raw=JSON.stringify(damagedCopy);
 app=launch({[primary]:raw,[previous]:backup});
 assert.equal(app.ui.recoveryPanel.style.display,'block',label+' must trigger recovery');
 assert.equal(app.saved[primary],raw,label+' must not rewrite damaged primary');
 app.click('recoverPreviousStartup');
 assert.equal(JSON.parse(app.saved[primary]).title,'Previous playable board');
}
// A corrupt on-disk current board, introduced by another tab while this one
// is open, must not overwrite the known-good previous autosave OR the corrupt
// original bytes. Keep this tab's unsaved edits exportable instead.
app=launch({[primary]:original,[previous]:backup});
const corruptBackupCandidate=JSON.parse(original);
corruptBackupCandidate.shapes[0].id='';
const externalCorruption=JSON.stringify(corruptBackupCandidate);
app.saved[primary]=externalCorruption;
app.click('add');
assert.equal(app.saved[previous],backup,'invalid external board must not poison recovery');
assert.equal(app.saved[primary],externalCorruption,
  'a stale tab must not overwrite even corrupt external autosaves');
assert.match(app.ui.saveWarning.textContent,/Another tab changed/);
app.click('export');
assert.equal(JSON.parse(app.prompts[app.prompts.length-1].value).elements.length,2,
  'both locally edited pieces must remain available to export');
// A malformed prior backup cannot dismiss the recovery screen.
app=launch({[primary]:bad,[previous]:'{broken'});
app.click('recoverPreviousStartup');
assert.equal(app.saved[primary],bad);
assert.equal(app.ui.recoveryPanel.style.display,'block');
assert.match(app.ui.recoveryReason.textContent,/could not be loaded/);
// Discard must archive bytes before writing a new empty board.
app=launch({[primary]:bad});
app.click('discardDamaged');
assert.equal(app.ui.recoveryPanel.style.display,'none');
assert.equal(app.saved[damaged],bad);
assert.equal(JSON.parse(app.saved[primary]).shapes.length,0);
// If the archive write fails, do NOT destroy the original autosave.
app=launch({[primary]:bad},damaged);
app.click('discardDamaged');
assert.equal(app.ui.recoveryPanel.style.display,'block');
assert.equal(app.saved[primary],bad);
assert.match(app.ui.recoveryReason.textContent,/could not be archived/);
// In private browsing / full storage, report unsaved changes on the board.
app=launch({[primary]:original},primary);
app.click('add');
assert.equal(app.saved[primary],original);
assert.match(app.ui.saveWarning.textContent,/Autosave failed/);
assert.equal(app.ui.saveWarning.style.display,'block');
// A failing optional previous-copy write must not prevent the primary save.
app=launch({[primary]:original},previous);
app.click('add');
assert.equal(JSON.parse(app.saved[primary]).shapes.length,2);
assert.match(app.ui.saveWarning.textContent,/previous-board backup/);
// Storage read failures must leave the board usable, with a visible warning.
app=launch({},null,true);
assert.equal(app.ui.recoveryPanel.style.display,'none');
assert.match(app.ui.saveWarning.textContent,/Local storage is unavailable/);
console.log('Dilapidated autosave recovery and quota-failure tests passed');
