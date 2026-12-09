// Deterministic tests for the independent ES5 Dice Bubble module.
// Deliberately runs without Flutter, Playwright, or a modern DOM implementation.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('dilapidated/board.html','utf8');
const js=fs.readFileSync('dilapidated/dice-bubble.js','utf8');
assert.match(html, /<script src="dice-bubble\.js"><\/script>/);
new vm.Script(js,{filename:'dilapidated/dice-bubble.js'});
assert.equal(/\b(?:let|const|class)\s+|=>|\?\.|\?\?/.test(js),false,
  'Dice Bubble must preserve ES5-compatible syntax');
const store={};
function mount(storageFails){
  const nodes={},listeners={},intervals=new Map();
  let nextInterval=0,notifications=0;
  function element(id){
    const node={id:id||'',style:{},children:[],disabled:false,value:'',
      textContent:'',title:'',className:'',offsetWidth:260,offsetHeight:210,
      offsetLeft:0,offsetTop:0,
      appendChild(child){this.children.push(child);return child;},
      removeChild(child){const i=this.children.indexOf(child);assert.ok(i>=0);this.children.splice(i,1);},
      get firstChild(){return this.children[0]||null;},
      addEventListener(name,callback){(this.events||(this.events={}))[name]=callback;}
    };
    return node;
  }
  for(const id of ['diceBubble','diceToggle','diceChoice','diceFaces','diceStatus',
    'diceHeader','diceClose','diceAdd','diceRemove','diceRoll',
    'remoteDiceBubble','remoteDiceFaces']){
    assert.ok(html.includes('id="'+id+'"'),'Missing '+id);
    nodes[id]=element(id);
  }
  const document={
    getElementById(id){return nodes[id]||null;},
    createElement(tag){return element(tag);},
    addEventListener(type,cb){listeners[type]=cb;}
  };
  const window={innerWidth:320,innerHeight:480,
    DilapidatedRemoteUI:{notifyLocalRuntimeChanged(){notifications++;}},
    addEventListener(type,cb){listeners['window:'+type]=cb;}};
  const sandbox={
    document,window,Math,JSON,isFinite,localStorage:{
      getItem(k){if(storageFails)throw Error('Storage unavailable');return Object.prototype.hasOwnProperty.call(store,k)?store[k]:null;},
      setItem(k,v){if(storageFails)throw Error('Storage unavailable');store[k]=String(v);}
    },
    setInterval(cb){const i=++nextInterval;intervals.set(i,cb);return i;},
    clearInterval(i){intervals.delete(i);}
  };
  vm.runInNewContext(js,sandbox,{filename:'dilapidated/dice-bubble.js'});
  function click(id){assert.equal(typeof nodes[id].onclick,'function',id);nodes[id].onclick();}
  function saved(){return JSON.parse(store['dilapidated-dice-bubble-v1']);}
  function ticks(n){for(let i=0;i<n;i++)for(const fn of Array.from(intervals.values()))fn();}
  return {nodes,listeners,intervals,click,saved,ticks,
    remote:window.DilapidatedDiceBubble,get notifications(){return notifications;}};
}
let t=mount();
assert.equal(t.nodes.diceChoice.children.length,12,
  'All modern die kinds must be available');
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.nodes.diceFaces.children.length,1);
t.click('diceToggle');
assert.equal(t.nodes.diceBubble.style.display,'block');
assert.equal(t.saved().visible,true);
t.nodes.diceChoice.value='d20';
t.click('diceAdd');
t.nodes.diceChoice.value='fate';
t.click('diceAdd');
assert.equal(t.nodes.diceFaces.children.length,3);
assert.equal(t.nodes.diceAdd.disabled,true);
t.click('diceAdd');
assert.equal(t.nodes.diceFaces.children.length,3,'Cannot add a fourth die');
t.click('diceRoll');
assert.equal(t.intervals.size,1,'Animation runs on one timer');
assert.equal(t.saved().results.length,3,'Roll results persisted before animation');
t.ticks(8);
assert.equal(t.intervals.size,0,'Finished roll must release timer');
assert.equal(t.nodes.diceRoll.disabled,false);
let data=t.saved();
assert.deepEqual(data.kinds,['standard','d20','fate']);
assert.equal(data.results[0]>=0&&data.results[0]<6,true);
assert.equal(data.results[1]>=0&&data.results[1]<20,true);
assert.equal(data.results[2]>=0&&data.results[2]<6,true);
assert.match(t.nodes.diceFaces.children[1].textContent,/^(?:[1-9]|1[0-9]|20)$/);
assert.match(t.nodes.diceFaces.children[2].textContent,/^[+−·]$/);
assert.ok(t.notifications>0,'local dice changes notify the Remote publisher');
const beforeProjection=JSON.stringify(t.saved()),priorCount=t.notifications;
assert.deepEqual(JSON.parse(JSON.stringify(t.remote.localRuntimeState())),
 {kinds:['standard','d20','fate'],results:t.saved().results});
assert.equal(t.remote.applyRemote({kinds:['color','d20'],results:[1,19]}),true);
assert.equal(t.nodes.remoteDiceBubble.style.display,'block');
assert.equal(t.nodes.remoteDiceFaces.children.length,2);
assert.equal(t.nodes.remoteDiceFaces.children[0].textContent,'♥');
assert.equal(t.nodes.remoteDiceFaces.children[1].textContent,'20');
assert.equal(t.remote.applyRemote({kinds:['d4'],results:[9]}),false,
 'out of range faces cannot replace a valid remote roll');
assert.equal(t.remote.applyRemote({kinds:['unknown'],results:[1]}),false);
assert.equal(t.remote.applyRemote({kinds:['d6'],results:[1,2]}),false);
assert.equal(t.remote.applyRemote({kinds:['d20','d4','d8','d10'],results:[0,0,0,0]}),false);
assert.equal(t.remote.applyRemote({kinds:['d4'],results:[NaN]}),false);
assert.equal(t.nodes.remoteDiceFaces.children[1].textContent,'20',
 'malformed frames preserve the previous read-only projection');
assert.equal(JSON.stringify(t.saved()),beforeProjection,
 'remote dice cannot alter local saved dice');
assert.equal(t.notifications,priorCount,'remote projection cannot echo as a local change');
t.remote.clearRemote();
assert.equal(t.nodes.remoteDiceBubble.style.display,'none');
assert.equal(t.nodes.remoteDiceFaces.children.length,0);
assert.equal(JSON.stringify(t.saved()),beforeProjection,
 'clearing a remote projection must not alter local dice');
t.nodes.diceHeader.onmousedown({clientX:20,clientY:30,preventDefault(){}});
t.listeners.mousemove({clientX:65,clientY:90});
t.listeners.mouseup();
data=t.saved();
assert.ok(data.xFraction>0 && data.yFraction>0,
  'Dragging a bubble persists relative viewport position');
t.click('diceClose');
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.saved().visible,false);
assert.equal(t.intervals.size,0,'Closing must release animation');
t=mount();
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.nodes.diceFaces.children.length,3,'Selected dice restored');
assert.equal(t.nodes.diceFaces.children[1].textContent,
  String(t.saved().results[1]+1));
t.click('diceToggle');
assert.notEqual(t.nodes.diceBubble.style.left,'0px',
  'Drag position is restored after reload');
t.click('diceRemove');
t.click('diceRemove');
t.click('diceRemove');
assert.equal(t.nodes.diceFaces.children.length,1,'At least one die remains');
assert.equal(t.nodes.diceRemove.disabled,true);
t.nodes.diceChoice.value='dPercentile';
t.click('diceAdd');
t.click('diceRoll');
t.ticks(8);
assert.match(t.nodes.diceFaces.children[1].textContent,/^(?:00|10|20|30|40|50|60|70|80|90)$/);
assert.equal(Object.keys(store).filter(k=>k==='dilapidated-lighthouse-v1').length,0,
  'Dice operations cannot mutate the piece board autosave');
store['dilapidated-dice-bubble-v1']=JSON.stringify({
  version:1,kinds:['unknown','d4','d20','fate','d12'],
  results:[999,99,-1,2,1],xFraction:500,yFraction:NaN,visible:true
});
t=mount();
assert.equal(t.nodes.diceFaces.children.length,3,'Malformed kinds filtered and count limited');
assert.equal(t.nodes.diceFaces.children[0].textContent,'1','Invalid D4 face reset');
// The modern Color die is Pyramid Love's six marks, not six plain colors.
for(let i=0;i<6;i++){
  store['dilapidated-dice-bubble-v1']=JSON.stringify({
    version:1,kinds:['color'],results:[i],xFraction:.2,yFraction:.2,visible:true
  });
  t=mount();
  assert.equal(t.nodes.diceFaces.children[0].textContent,['♠','♥','♦','♣','★','⚛'][i],
    'Modern Color die face '+i+' must carry its actual game symbol');
}
// Safari private-browsing/storage failures must not crash the dice controls.
t=mount(true);
t.click('diceToggle');
t.click('diceRoll');
t.ticks(8);
assert.equal(t.intervals.size,0);
assert.equal(t.nodes.diceFaces.children.length,1);
console.log('Dice Bubble: 12 kinds, limits, rolls, animation, persistence, dragging, storage failure and isolation passed.');
