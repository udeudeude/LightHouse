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
function mount(storageFails,portable){
  const nodes={},listeners={},intervals=new Map();
  let boardWrites=0,readOnly=false;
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
    'diceBubbleSecond','diceToggleSecond','diceChoiceSecond','diceFacesSecond','diceStatusSecond',
    'diceHeaderSecond','diceCloseSecond','diceAddSecond','diceRemoveSecond','diceRollSecond',
    'remoteDiceBubble','remoteDiceFaces']){
    assert.ok(html.includes('id="'+id+'"'),'Missing '+id);
    nodes[id]=element(id);
  }
  const document={
    getElementById(id){return nodes[id]||null;},
    createElement(tag){return element(tag);},
    addEventListener(type,cb){
      const previous=listeners[type];
      listeners[type]=previous?function(event){previous(event);cb(event);}:cb;
    }
  };
  const window={innerWidth:320,innerHeight:480,
    DilapidatedRemoteBoard:portable?{
      exportState(){return {tableData:portable};},
      diceWritable(){return !readOnly;},
      patchDiceState(snapshot,visible,slot){
        if(readOnly)return false;
        boardWrites++;
        const count=portable.diceBubbleCount||0;
        let first=count===1||count===2,second=count===2||count===3;
        if(slot===2)second=!!visible;else first=!!visible;
        const next=first?(second?2:1):second?3:0;
        portable[slot===2?'secondDice':'dice']=JSON.parse(JSON.stringify(snapshot));
        portable.diceBubbleCount=next;
        portable.activeToys=(portable.activeToys||[]).filter(x=>x!=='wireDie');
        if(next)portable.activeToys.push('wireDie');
        return true;
      }
    }:null,
    DilapidatedRemoteUI:{notifyLocalRuntimeChanged(){notifications++;}},
    addEventListener(type,cb){
      const key='window:'+type,previous=listeners[key];
      listeners[key]=previous?function(event){previous(event);cb(event);}:cb;
    }};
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
  return {nodes,listeners,intervals,document,click,saved,ticks,
    remote:window.DilapidatedDiceBubble,second:window.DilapidatedSecondDiceBubble,
    setReadOnly(value){readOnly=!!value;},
    get boardWrites(){return boardWrites;},
    get notifications(){return notifications;}};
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
const committedRoll=JSON.stringify(t.saved());
const emittedRoll=t.notifications;
t.ticks(4);
assert.equal(JSON.stringify(t.saved()),committedRoll,
 'In-flight spinning must never replace the committed faces');
assert.equal(t.notifications,emittedRoll,
 'Visual frames must not broadcast random Remote results');
t.ticks(4);
assert.equal(JSON.stringify(t.saved()),committedRoll,
 'Completing the roll must not create a second board revision');
assert.equal(t.notifications,emittedRoll,
 'Only the actual roll is transmitted, not its final animation frame');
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
// Modern Lighthouse's wireDie runtime uses instance IDs and can display
// two independent bubbles. Convert both without changing local dice.
const modernWire={
 diceBubbleCount:2,
 dice:{selectedIds:['standard#1','d20#2'],faces:{'standard#1':5,'d20#2':19}},
 secondDice:{selectedIds:['color#1'],faces:{'color#1':1}}
};
const translated=t.remote.validateModernRemote(modernWire);
assert.deepEqual(JSON.parse(JSON.stringify(translated)),{bubbles:[
 {kinds:['standard','d20'],results:[5,19]},
 {kinds:['color'],results:[1]}
]});
const secondOnly=t.remote.validateModernRemote({
 diceBubbleCount:3,secondDice:modernWire.secondDice
});
assert.deepEqual(JSON.parse(JSON.stringify(secondOnly)),{
 bubbles:[{kinds:['color'],results:[1]}]
},'modern second-only mode must not silently display the first bubble');
assert.equal(t.remote.applyRemote(translated),true);
assert.equal(t.nodes.remoteDiceFaces.children.length,4);
assert.equal(t.nodes.remoteDiceFaces.children[0].textContent,'Bubble 1');
assert.equal(t.nodes.remoteDiceFaces.children[1].children.length,2);
assert.equal(t.nodes.remoteDiceFaces.children[1].children[0].textContent,'6');
assert.equal(t.nodes.remoteDiceFaces.children[1].children[1].textContent,'20');
assert.equal(t.nodes.remoteDiceFaces.children[2].textContent,'Bubble 2');
assert.equal(t.nodes.remoteDiceFaces.children[3].children[0].textContent,'♥');
assert.equal(t.remote.validateModernRemote({
 diceBubbleCount:1,dice:{selectedIds:['d20#1'],faces:{'d20#1':20}}
}),false,'invalid modern face must never be shown');
assert.equal(t.remote.validateModernRemote({
 diceBubbleCount:1,dice:{selectedIds:['unknown#1'],faces:{'unknown#1':0}}
}),false);
assert.equal(t.remote.validateModernRemote({
 diceBubbleCount:2,dice:modernWire.dice
}),false,'missing second bubble must not produce a partial projection');
assert.equal(t.remote.validateModernRemote({
 diceBubbleCount:1,dice:{selectedIds:['d4#1','d4#1'],faces:{'d4#1':0}}
}),false,'duplicate instance names must be rejected');
assert.equal(JSON.stringify(t.saved()),beforeProjection,
 'modern Remote dice cannot mutate local stored dice');
assert.equal(t.notifications,priorCount,
 'modern Remote dice cannot echo a local outbound update');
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
// Older Safari may suspend an animated roll when the page is hidden or
// enters the back-forward cache. No offscreen ticks, lost results or timers.
t=mount();
if(t.nodes.diceBubble.style.display!=='block')t.click('diceToggle');
t.document.hidden=false;
t.click('diceRoll');
t.ticks(3);
const visibleAtPause=t.nodes.diceFaces.children.map(node=>node.textContent);
t.document.hidden=true;
t.listeners.visibilitychange();
const beforeHidden=JSON.stringify(t.saved().results);
assert.deepEqual(t.nodes.diceFaces.children.map(node=>node.textContent),visibleAtPause,
 'Suspension must persist the last actually visible die faces');
assert.equal(t.intervals.size,0,'Hidden Dice Bubble must release its timer');
assert.equal(t.nodes.diceRoll.disabled,true,'Paused roll is not complete');
t.ticks(20);
assert.equal(JSON.stringify(t.saved().results),beforeHidden,
 'No hidden roll may alter the persisted dice');
t.document.hidden=false;
t.listeners.visibilitychange();
assert.equal(t.intervals.size,1,'Returning to the page resumes remaining ticks');
t.ticks(4);
assert.equal(t.intervals.size,1,'A paused 3-tick roll needs five more ticks');
t.ticks(1);
assert.equal(t.intervals.size,0,'The final visible tick releases the timer');
assert.equal(t.nodes.diceRoll.disabled,false);
t.click('diceRoll');
t.ticks(1);
t.listeners['window:pagehide']();
const beforePagehide=JSON.stringify(t.saved().results);
assert.equal(t.intervals.size,0,'Pagehide must suspend a rolling die');
t.ticks(10);
assert.equal(JSON.stringify(t.saved().results),beforePagehide);
t.listeners['window:pageshow']();
t.ticks(7);
assert.equal(t.intervals.size,0,'Pageshow completes only remaining roll ticks');
t.click('diceRoll');
t.document.hidden=true;
t.listeners.visibilitychange();
t.click('diceClose');
t.document.hidden=false;
t.listeners.visibilitychange();
assert.equal(t.intervals.size,0,'Closing a paused bubble must not restart it');
assert.equal(t.nodes.diceRoll.disabled,false);

// Touch gestures are transactions: moving is provisional until the owner
// releases, while second fingers, cancellations, rotation and pagehide roll
// back both visual and persisted coordinates.
t.click('diceToggle');
const initialDicePosition=t.saved();
const originLeft=t.nodes.diceBubble.style.left;
const originTop=t.nodes.diceBubble.style.top;
const originNotifications=t.notifications;
const first={identifier:41,clientX:20,clientY:30};
t.nodes.diceHeader.events.touchstart({touches:[first],preventDefault(){}});
t.listeners.touchmove({touches:[{identifier:41,clientX:65,clientY:80}],
 preventDefault(){}});
assert.notEqual(t.nodes.diceBubble.style.left,originLeft,
 'Active drag must still move the bubble visually');
t.listeners.touchstart({touches:[first,{identifier:42,clientX:180,clientY:120}]});
t.listeners.touchmove({touches:[{identifier:42,clientX:270,clientY:220}],
 preventDefault(){}});
assert.equal(t.nodes.diceBubble.style.left,originLeft,
 'Another finger must roll back the position, not commit the half-drag');
assert.equal(t.nodes.diceBubble.style.top,originTop);
assert.deepEqual(t.saved(),initialDicePosition,'Cancelled drag must not persist');
assert.equal(t.notifications,originNotifications,
 'Cancelled drag must not publish a Remote runtime update');
t.listeners.touchend({touches:[],changedTouches:[first]});
// Safari synthesizes a mouse down after touch. It must not start a new drag.
t.nodes.diceHeader.onmousedown({clientX:20,clientY:20,preventDefault(){}});
t.listeners.mousemove({clientX:300,clientY:300});
t.listeners.mouseup();
assert.equal(t.nodes.diceBubble.style.left,originLeft,
 'Compatibility mouse events must not move a touch-dragged bubble');
assert.deepEqual(t.saved(),initialDicePosition);
t.nodes.diceHeader.events.touchstart({touches:[
 {identifier:56,clientX:30,clientY:30}],preventDefault(){}});
t.listeners.touchmove({touches:[
 {identifier:56,clientX:45,clientY:50}],preventDefault(){}});
t.listeners.touchcancel({});
t.listeners.touchmove({touches:[{identifier:56,clientX:300,clientY:150}],
 preventDefault(){}});
assert.equal(t.nodes.diceBubble.style.left,originLeft,
 'Touchcancel must restore the original position');
assert.deepEqual(t.saved(),initialDicePosition);
// An unrelated touch ending must not complete the owner's move.
const owner={identifier:57,clientX:30,clientY:30};
t.nodes.diceHeader.events.touchstart({touches:[owner],preventDefault(){}});
t.listeners.touchmove({touches:[{identifier:57,clientX:60,clientY:60}],
 preventDefault(){}});
const provisionalLeft=t.nodes.diceBubble.style.left;
t.listeners.touchend({touches:[owner],changedTouches:[
 {identifier:99,clientX:120,clientY:120}]});
assert.equal(t.nodes.diceBubble.style.left,provisionalLeft,
 'A foreign touchend cannot release the owner');
assert.deepEqual(t.saved(),initialDicePosition);
t.listeners.touchend({touches:[],changedTouches:[
 {identifier:57,clientX:60,clientY:60}]});
assert.notDeepEqual(t.saved(),initialDicePosition,
 'An owner touchend must commit a legitimate drag');
assert.ok(t.notifications>originNotifications,
 'A committed drag publishes the new position');
const committed=t.saved(),committedLeft=t.nodes.diceBubble.style.left;
t.nodes.diceHeader.onmousedown({clientX:20,clientY:20,preventDefault(){}});
t.listeners.mousemove({clientX:300,clientY:300});
t.listeners.mouseup();
assert.deepEqual(t.saved(),committed,
 'Post-touch compatibility mouse gestures must not create a second edit');
const rotationTouch={identifier:58,clientX:20,clientY:30};
t.nodes.diceHeader.events.touchstart({touches:[rotationTouch],preventDefault(){}});
t.listeners.touchmove({touches:[
 {identifier:58,clientX:57,clientY:72}],preventDefault(){}});
t.listeners['window:orientationchange']();
assert.equal(t.nodes.diceBubble.style.left,committedLeft,
 'Orientation changes must cancel stale pixel coordinates');
assert.deepEqual(t.saved(),committed);
const hideTouch={identifier:59,clientX:20,clientY:30};
t.nodes.diceHeader.events.touchstart({touches:[hideTouch],preventDefault(){}});
t.listeners.touchmove({touches:[
 {identifier:59,clientX:57,clientY:72}],preventDefault(){}});
t.listeners['window:pagehide']();
assert.deepEqual(t.saved(),committed,'Pagehide must cancel a provisional drag');
t.listeners['window:pageshow']();
const blurTouch={identifier:60,clientX:20,clientY:30};
t.nodes.diceHeader.events.touchstart({touches:[blurTouch],preventDefault(){}});
t.listeners.touchmove({touches:[
 {identifier:60,clientX:57,clientY:72}],preventDefault(){}});
t.listeners['window:blur']();
assert.deepEqual(t.saved(),committed,'Blur must roll back an interrupted drag');
assert.equal(Object.keys(store).filter(k=>k==='dilapidated-lighthouse-v1').length,0,
 'Dice gesture and suspension handling cannot change the pyramid board');
// Modern board tableData is portable. An imported board must override stale
// device preferences, including duplicated die kinds and the portableSecond snapshot,
// without publishing an imported roll or rewriting another Remote board.
assert.match(html,/patchDiceState:function/);
assert.match(html,/DilapidatedDiceBubble\.loadBoardState\(tableData\)/);
const portableFirst={
  revision:6,rollSerial:4,selectedIds:['standard#1','standard#2'],
  faces:{'standard#1':1,'standard#2':5},xFraction:.43,yFraction:.31,sizeScale:1.4
};
const portableSecond={
  revision:8,rollSerial:3,selectedIds:['d20#1'],
  faces:{'d20#1':19},xFraction:.66,yFraction:.24,sizeScale:1.2
};
const portable={diceBubbleCount:2,activeToys:['wireDie','futureToy'],
  dice:JSON.parse(JSON.stringify(portableFirst)),secondDice:JSON.parse(JSON.stringify(portableSecond))};
t=mount(false,portable);
assert.equal(t.boardWrites,0,'imported board metadata must not trigger autosave');
assert.equal(t.notifications,0,'board seeding must not echo a Remote dice frame');
assert.equal(t.nodes.diceBubble.style.display,'block');
assert.deepEqual(t.nodes.diceFaces.children.map(x=>x.textContent),['2','6']);
assert.deepEqual(JSON.parse(JSON.stringify(t.remote.modernSnapshot())),portableFirst,
  'initial imported modern die identifiers, faces and position survive');
t.click('diceRoll');t.ticks(8);
assert.equal(portable.diceBubbleCount,2,'editing portableFirst die preserves both bubble mode');
assert.deepEqual(portable.secondDice,portableSecond,'editing portableFirst die cannot erase portableSecond');
assert.deepEqual(portable.activeToys,['futureToy','wireDie'],
  'future toy flags and wireDie activation remain portable');
assert.ok(t.boardWrites>0,'rolling a local die writes portable tableData');
assert.equal(portable.dice.rollSerial,5);
t.click('diceClose');
assert.equal(portable.diceBubbleCount,3,
  'closing first of two bubbles must retain second-only mode');
assert.equal(t.nodes.diceBubble.style.display,'none',
  'closing bubble one must not silently reuse its editor for bubble two');
assert.equal(t.nodes.diceBubbleSecond.style.display,'block',
  'remaining second bubble must stay independently visible');
assert.equal(t.nodes.diceFacesSecond.children[0].textContent,'20');
t.click('diceCloseSecond');
assert.equal(portable.diceBubbleCount,0);
assert.equal(t.nodes.diceBubbleSecond.style.display,'none');
const afterRoll=JSON.parse(JSON.stringify(portable.dice));
const writesBeforeRestore=t.boardWrites,notificationsBeforeRestore=t.notifications;
t.remote.loadBoardState({
  diceBubbleCount:1,dice:portableFirst,activeToys:['wireDie']});
assert.equal(t.boardWrites,writesBeforeRestore,
  'file import must never rewrite the board it is loading');
assert.equal(t.notifications,notificationsBeforeRestore,
  'file import must not echo its dice snapshot as a new toy frame');
assert.equal(t.nodes.diceFaces.children[0].textContent,'2');
t.remote.loadBoardState({diceBubbleCount:1,dice:afterRoll,activeToys:['wireDie']});
assert.deepEqual(JSON.parse(JSON.stringify(t.remote.modernSnapshot())),afterRoll,
  'importing the prior board restores all its rolled faces');
const portableSecondOnly={diceBubbleCount:3,activeToys:['wireDie'],dice:portableFirst,
  secondDice:JSON.parse(JSON.stringify(portableSecond))};
t=mount(false,portableSecondOnly);
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.nodes.diceBubbleSecond.style.display,'block');
assert.equal(t.nodes.diceFacesSecond.children[0].textContent,'20',
  'portableSecond-only modern mode opens its independent second window');
t.nodes.diceChoiceSecond.value='fate';t.click('diceAddSecond');
assert.equal(portableSecondOnly.diceBubbleCount,3);
assert.deepEqual(portableSecondOnly.dice,portableFirst,
  'portableSecond-only editing must leave the portableFirst die untouched');
assert.deepEqual(portableSecondOnly.secondDice.selectedIds,['d20#1','fate#1']);
t.setReadOnly(true);
const beforeLocked=JSON.stringify(portableSecondOnly),lockedWrites=t.boardWrites;
t.click('diceRollSecond');t.click('diceAddSecond');t.click('diceToggleSecond');
assert.equal(JSON.stringify(portableSecondOnly),beforeLocked,
  'locked Remote Display must not alter authoritative dice');
assert.equal(t.boardWrites,lockedWrites);
assert.equal(t.nodes.diceBubbleSecond.style.display,'block');
t.setReadOnly(false);
t.click('diceCloseSecond');
assert.equal(portableSecondOnly.diceBubbleCount,0,
  'closing portableSecond-only bubble removes its active toy, preserving snapshots');
assert.deepEqual(portableSecondOnly.dice,portableFirst);
// Replacing an older board with no dice metadata must also clear the
// former device-only visible tray across a subsequent reload.
store['dilapidated-dice-bubble-v1']=JSON.stringify({
 version:1,kinds:['d20'],results:[19],xFraction:.4,yFraction:.3,visible:true
});
t=mount(false,{activeToys:[]});
assert.equal(t.nodes.diceBubble.style.display,'block',
 'legacy users must retain device-local dice before importing another board');
t.remote.loadBoardState({activeToys:[]});
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.saved().visible,false,'empty-board import clears old visible preference');
t=mount(false,{activeToys:[]});
assert.equal(t.nodes.diceBubble.style.display,'none',
 'the empty imported board must remain free of old dice after reload');
t=mount(false,{diceBubbleCount:0,dice:portableFirst,activeToys:[]});
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.deepEqual(t.remote.modernSnapshot().selectedIds,['standard#1','standard#2'],
  'a hidden modern bubble retains its selection for later opening');

 // Two independent live editors are necessary to reach modern states 0,1,2,3
 // without destroying either set of dice or conflating roll timers.
const both={diceBubbleCount:2,activeToys:['wireDie','futureToy'],
 dice:JSON.parse(JSON.stringify(portableFirst)),
 secondDice:JSON.parse(JSON.stringify(portableSecond))};
t=mount(false,both);
assert.equal(t.nodes.diceBubble.style.display,'block');
assert.equal(t.nodes.diceBubbleSecond.style.display,'block');
assert.deepEqual(t.nodes.diceFacesSecond.children.map(x=>x.textContent),['20']);
const firstBefore=JSON.stringify(both.dice),secondBefore=JSON.stringify(both.secondDice);
t.click('diceRoll');
t.click('diceRollSecond');
assert.equal(t.intervals.size,2,'simultaneous dice animations need independent timers');
t.ticks(8);
assert.equal(t.intervals.size,0,'both independent rolls must terminate');
assert.equal(both.dice.rollSerial,5);
assert.equal(both.secondDice.rollSerial,4);
assert.equal(both.diceBubbleCount,2);
assert.deepEqual(both.activeToys,['futureToy','wireDie']);
t.nodes.diceChoiceSecond.value='fate';
t.click('diceAddSecond');
assert.equal(both.secondDice.selectedIds.join('|'),'d20#1|fate#1');
assert.deepEqual(JSON.parse(JSON.stringify(both.dice.selectedIds)),
 ['standard#1','standard#2'],'editing the second bubble cannot change the first');
const firstAfter=JSON.stringify(both.dice),secondAfter=JSON.stringify(both.secondDice);
t.click('diceClose');
assert.equal(both.diceBubbleCount,3,'closing first leaves second active');
assert.equal(t.nodes.diceBubbleSecond.style.display,'block');
assert.equal(JSON.stringify(both.dice),firstAfter);
t.click('diceToggle');
assert.equal(both.diceBubbleCount,2,'reopening first restores both');
t.click('diceCloseSecond');
assert.equal(both.diceBubbleCount,1,'closing second leaves first active');
assert.equal(t.nodes.diceBubble.style.display,'block');
t.click('diceToggleSecond');
assert.equal(both.diceBubbleCount,2,'reopening second restores both');
t.setReadOnly(true);
const beforeRemoteLock=JSON.stringify(both),countBeforeLock=t.boardWrites;
t.click('diceRoll');t.click('diceRollSecond');
t.click('diceClose');t.click('diceCloseSecond');
assert.equal(JSON.stringify(both),beforeRemoteLock,
 'locked Controller must not mutate either authoritative snapshot');
assert.equal(t.boardWrites,countBeforeLock);
t.setReadOnly(false);
const beforeSeedWrites=t.boardWrites;
t.remote.loadBoardState({diceBubbleCount:3,dice:portableFirst,
 secondDice:portableSecond,activeToys:['wireDie']});
t.second.loadBoardState({diceBubbleCount:3,dice:portableFirst,
 secondDice:portableSecond,activeToys:['wireDie']});
assert.equal(t.nodes.diceBubble.style.display,'none');
assert.equal(t.nodes.diceBubbleSecond.style.display,'block');
assert.equal(t.boardWrites,beforeSeedWrites,
 'importing both windows cannot trigger incidental board writes');
assert.deepEqual(JSON.parse(JSON.stringify(t.second.modernSnapshot())),portableSecond,
 'second-only import restores the second snapshot, not the first');
assert.deepEqual(JSON.parse(JSON.stringify(t.remote.modernSnapshot())),portableFirst,
 'hidden first snapshot remains available for next toggle');
assert.notEqual(firstBefore,firstAfter,'first die rolled independently');
assert.notEqual(secondBefore,secondAfter,'second die rolled and changed independently');

// The modern bubble itself can roll on tap or keyboard activation. A real
// touch must commit exactly one roll, reject foreign endings/second contacts,
// and suppress Safari's following compatibility click.
const tapping=mount();
if(tapping.nodes.diceBubble.style.display==='none')tapping.click('diceToggle');
const oldTapSerial=tapping.remote.modernSnapshot().rollSerial;
tapping.click('diceFaces');
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+1,
  'tapping visible artwork rolls once');
assert.equal(tapping.intervals.size,1,'fallback eight-tick animation remains bounded');
tapping.ticks(8);
tapping.nodes.diceFaces.onkeydown({key:'Enter',preventDefault(){}});
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+2,
  'Enter on artwork rolls one complete selection');
tapping.ticks(8);
const touchFace=tapping.nodes.diceFaces.events.touchstart;
const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
touchFace({touches:[finger(61,25,22)],preventDefault(){}});
tapping.listeners.touchend({touches:[],changedTouches:[finger(61,25,22)]});
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+3,
  'valid owner release rolls once');
tapping.click('diceFaces');
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+3,
  'Safari ghost mouse click must not roll again');
tapping.ticks(8);
touchFace({touches:[finger(62,25,22)],preventDefault(){}});
tapping.listeners.touchstart({touches:[finger(62,25,22),finger(63,40,30)]});
tapping.listeners.touchend({touches:[],changedTouches:[finger(62,25,22)]});
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+3,
  'a second finger anywhere cancels the tap, without consuming a roll');
touchFace({touches:[finger(64,25,22)],preventDefault(){}});
tapping.listeners.touchmove({touches:[finger(64,55,55)]});
tapping.listeners.touchend({touches:[],changedTouches:[finger(64,55,55)]});
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+3,
  'moving beyond the tap threshold cannot roll');
touchFace({touches:[finger(65,25,22)],preventDefault(){}});
tapping.listeners.touchend({touches:[finger(65,25,22)],
  changedTouches:[finger(99,35,35)]});
assert.equal(tapping.remote.modernSnapshot().rollSerial,oldTapSerial+3,
  'foreign release does not fire a die roll');
tapping.click('diceClose');
const hiddenSerial=tapping.remote.modernSnapshot().rollSerial;
tapping.click('diceFaces');
assert.equal(tapping.remote.modernSnapshot().rollSerial,hiddenSerial,
  'hidden artwork cannot trigger a roll');
console.log('Dice Bubble: artwork tap and keyboard rolls, touch ownership, ghost-click suppression and cancellation passed.');

console.log('Dice Bubble: dual independent editors, timers, all four modes, Remote locking and board imports passed.');
console.log('Dice Bubble: modern board import, local portable rolls, portableSecond-only preservation, Remote lock and silent replacement passed.');
console.log('Dice Bubble: interrupted drags roll back, legitimate touches commit, and Safari ghost mice are ignored.');
console.log('Dice Bubble: 12 kinds, limits, rolls, animation, persistence, dragging, storage failure and isolation passed.');
