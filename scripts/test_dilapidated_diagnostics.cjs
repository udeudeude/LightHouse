// Deterministic, old-browser diagnostics and Canvas soak regressions.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('dilapidated/index.html','utf8');
const match=html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match,'Diagnostics must contain executable JavaScript');
const script=match[1];
new vm.Script(script,{filename:'dilapidated/index.html'});
assert.equal(/\b(?:let|const|class)\s+|=>|\?\./.test(script),false,
  'Diagnostics must remain ES5 for historical Safari');
const elements=Object.create(null),handlers=Object.create(null),scheduled=[];
let time=1000,paintCount=0,reads=0,prompts=0;
const storage=Object.create(null);
class FakeDate extends Date {
  constructor(...args){super(...(args.length?args:[time]));}
  static now(){return time;}
}
const graphics={
  fillRect(){paintCount++;},beginPath(){},moveTo(){},lineTo(){},
  closePath(){},stroke(){},fill(){},save(){},restore(){},translate(){},rotate(){},
  getImageData(x,y){
    reads++;
    if(x===14&&y===14||x===120&&y===50)return {data:[255,255,255,255]};
    if(x===35&&y===35)return {data:[0,0,0,255]};
    return {data:[0,0,0,255]};
  }
};
const canvas={getContext(type){return type==='2d'?graphics:null;}};
for(const id of ['run','copy','bench','stop','duration','status','output']){
  elements[id]={disabled:false,value:id==='duration'?'10000':'',textContent:'',onclick:null};
}
elements.c=canvas;
const document={
  hidden:false,webkitHidden:false,
  getElementById(id){assert.ok(elements[id],id);return elements[id];},
  createElement(){return {getContext(){return null;}};},
  addEventListener(name,fn){handlers['document:'+name]=fn;}
};
const window={
  innerWidth:320,innerHeight:480,devicePixelRatio:2,
  localStorage:{
    setItem(k,v){storage[k]=v;},getItem(k){return storage[k]||null;},
    removeItem(k){delete storage[k];}
  },
  performance:{now(){return time;},memory:{usedJSHeapSize:1048576*7}},
  requestAnimationFrame(callback){scheduled.push(callback);},
  addEventListener(name,fn){handlers['window:'+name]=fn;},
  prompt(label,value){assert.ok(label.includes('diagnostic'));prompts++;return value;}
};
function step(ms){
  assert.ok(scheduled.length,'animation frame expected');
  time+=ms;
  scheduled.shift()();
}
vm.runInNewContext(script,{Date:FakeDate,document,window,
  navigator:{userAgent:'Older iPad test'},
},{filename:'dilapidated/index.html'});
assert.ok(elements.output.textContent.includes('Canvas pixel readback: pass'));
assert.ok(elements.output.textContent.includes('Web Crypto: false'));
assert.ok(elements.output.textContent.includes('Local storage: read/write pass'));
assert.equal(reads,3);
assert.equal(Object.keys(storage).length,0,'diagnostic storage key must be removed');
elements.bench.onclick();
assert.equal(elements.stop.disabled,false);
assert.equal(elements.bench.disabled,true);
for(let i=0;i<30;i++)step(20);
assert.ok(elements.output.textContent.includes('Canvas exercise: running'));
document.webkitHidden=true;
handlers['document:webkitvisibilitychange']();
const paintAtPause=paintCount;
const stale=scheduled.shift();
time+=300000;
if(stale)stale();
assert.equal(paintCount,paintAtPause,'background must not paint');
document.webkitHidden=false;
handlers['document:visibilitychange']();
for(let i=0;i<210;i++)step(20);
assert.ok(elements.output.textContent.includes('Recent frame gaps: 180 / 180'));
assert.ok(elements.output.textContent.includes('Worst visible frame gap: 20.0 ms'),
  'background time must not become a frame stall');
assert.ok(!elements.output.textContent.includes('Gaps over 150 ms: 1'));
elements.stop.onclick();
const paintedBeforeStoppedCallback=paintCount;
while(scheduled.length)scheduled.shift()();
assert.equal(paintCount,paintedBeforeStoppedCallback,
  'cancelled animations must not draw another frame');
assert.equal(elements.stop.disabled,true);
assert.ok(elements.status.textContent.includes('stopped by user'));
assert.ok(elements.output.textContent.includes('Canvas exercise: stopped'));
assert.ok(elements.output.textContent.includes('JavaScript heap (when available): 7 MiB'));
elements.duration.value='10000';
elements.bench.onclick();
for(let i=0;i<12&&!elements.stop.disabled;i++)step(1000);
assert.ok(elements.status.textContent.includes('complete'),'exercise must end at chosen visible duration');
assert.equal(elements.stop.disabled,true);
assert.ok(elements.output.textContent.includes('Gaps over 150 ms:'));
const earlier=elements.output.textContent;
handlers['window:pagehide']();
assert.equal(elements.output.textContent,earlier,'finished exercise must ignore pagehide');
window.onerror('example diagnostic failure','source.js',12);
handlers['window:unhandledrejection']({reason:{message:'rejected'}});
elements.copy.onclick();
assert.equal(prompts,1);
assert.ok(elements.output.textContent.includes('Runtime errors: 2'));
assert.ok(!elements.output.textContent.includes('pairing code v1'));
graphics.getImageData=function(){return {data:[0,0,0,255]};};
elements.run.onclick();
assert.ok(elements.output.textContent.includes('Canvas pixel readback: FAIL'));
console.log('Dilapidated diagnostics: readback, ES5, bounded soak, pause, report and cancellation passed.');
