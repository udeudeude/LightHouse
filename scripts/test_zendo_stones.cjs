// Deterministic ES5, snapshot, event and rollback checks for Zendo stones.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('dilapidated/zendo-stones.js','utf8');
new vm.Script(source,{filename:'dilapidated/zendo-stones.js'});
assert.equal(/\b(?:let|const|class)\s+|=>/.test(source),false,
  'Zendo script must remain compatible with older Safari');
const elements={};
const events={},documentEvents={};
let clock=1000000;
function TestDate(){this.getTime=()=>clock;}
function element(id){
  if(elements[id])return elements[id];
  const e={
    id,style:{},textContent:'',disabled:false,children:[],listeners:{},
    setAttribute(k,v){this[k]=v;},
    addEventListener(k,v){this.listeners[k]=v;},
    appendChild(child){this.children.push(child);this.firstChild=this.children[0];},
    removeChild(child){
      const i=this.children.indexOf(child);if(i>=0)this.children.splice(i,1);
      this.firstChild=this.children[0]||null;
    }
  };
  elements[id]=e;return e;
}
for(const id of ['zendoLayer','zendoTray','zendoSurface','zendoWhite',
  'zendoBlack','zendoGreen','zendoRemove','zendoStatus','zendoToggle'])element(id);
const initial={revision:12,stones:[
  {id:41,kind:'green',xFraction:.3,yFraction:.4}]};
let current=JSON.parse(JSON.stringify(initial));
const changes=[];
const window={
  innerWidth:400,innerHeight:600,
  addEventListener(k,v){events[k]=v;},
  dilapidatedZendoBridge:{
    state(){return current;},
    visible(){return true;},
    changed(next){current=JSON.parse(JSON.stringify(next));changes.push(current);}
  }
};
const document={
  hidden:false,
  getElementById:element,
  createElement(){return element('created-'+Object.keys(elements).length);},
  addEventListener(k,v){documentEvents[k]=v;}
};
vm.runInNewContext(source,{document,window,Date:TestDate,Math,isFinite,JSON});
const api=window.DilapidatedZendo;
assert.ok(api,'Zendo should expose board bridge');
assert.equal(element('zendoLayer').style.display,'block');
assert.equal(api.snapshot().stones[0].id,41);
assert.equal(element('zendoSurface').children.length,1);
assert.equal(changes.length,0,'restore must not manufacture a board edit');
element('zendoWhite').onclick();element('zendoBlack').onclick();
element('zendoGreen').onclick();
assert.equal(current.stones.length,4);
assert.deepEqual(Array.from(current.stones,stone=>stone.kind),
  ['green','white','black','green']);
const oldX=current.stones[3].xFraction;
const stone=element('zendoSurface').children[3];
const makeEvent=(x,y)=>({
  clientX:x,clientY:y,preventDefault(){},stopPropagation(){}
});
stone.onmousedown(makeEvent(200,300));
events.mousemove(makeEvent(285,325));
events.mouseup(makeEvent(285,325));
assert.ok(current.stones[3].xFraction>oldX+.1);
const count=changes.length;
const cancelStone=element('zendoSurface').children[3];
const touch=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
cancelStone.listeners.touchstart({
  touches:[touch(7,200,300)],preventDefault(){},stopPropagation(){}
});
events.touchmove({touches:[touch(7,280,340)],preventDefault(){}});
events.touchcancel({changedTouches:[touch(7,280,340)],preventDefault(){}});
assert.equal(changes.length,count,'cancellation must not persist');
assert.equal(api.snapshot().stones[3].xFraction,current.stones[3].xFraction,
  'cancellation should restore original location');
const imported={revision:21,stones:[
  {id:3,kind:'black',xFraction:.7,yFraction:.1},
  {id:3,kind:'white',xFraction:.4,yFraction:.4},
  {id:4,kind:'unsupported',xFraction:.1,yFraction:.2}
]};
api.load(imported);
assert.equal(api.snapshot().revision,21);
assert.equal(api.snapshot().stones.length,1,'invalid duplicate/kind rejected');
assert.equal(changes.length,count,'external loading is not a user edit');
api.setVisible(false);
assert.equal(element('zendoLayer').style.display,'none');
api.setVisible(true);
assert.equal(element('zendoLayer').style.display,'block');
element('zendoRemove').onclick();
assert.equal(changes.length,count,'nothing selected after load');
element('zendoWhite').onclick();
element('zendoRemove').onclick();
assert.equal(api.snapshot().stones.length,1,'remove selected removes only one stone');
assert.equal(current.stones[0].id,3);
// Remote permission changes must block marker creation, deletion and dragging.
// Revoking permission halfway through a drag must restore its original pose.
clock+=1000; // A genuine mouse gesture later than Safari's compatibility-mouse window.
const beforeRemoteLock=JSON.stringify(api.snapshot()),publishedBeforeLock=changes.length;
const movingBeforeLock=element('zendoSurface').children[0];
movingBeforeLock.onmousedown(makeEvent(180,220));
events.mousemove(makeEvent(280,260));
assert.notEqual(JSON.stringify(api.snapshot()),beforeRemoteLock);
api.setInteractive(false);
assert.equal(JSON.stringify(api.snapshot()),beforeRemoteLock,
 'remote lock cancels and rolls back an in-flight marking-stone drag');
assert.equal(changes.length,publishedBeforeLock,'lock rollback must not publish');
assert.equal(element('zendoWhite').disabled,true);
assert.equal(element('zendoRemove').disabled,true);
element('zendoWhite').onclick();
element('zendoRemove').onclick();
element('zendoSurface').children[0].onmousedown(makeEvent(200,200));
events.mousemove(makeEvent(300,300));
events.mouseup(makeEvent(300,300));
assert.equal(JSON.stringify(api.snapshot()),beforeRemoteLock,
 'remote-locked Zendo overlay remains completely read-only');
api.setInteractive(true);
assert.equal(element('zendoWhite').disabled,false);
element('zendoWhite').onclick();
assert.equal(api.snapshot().stones.length,2,'unlock enables Zendo controls again');
element('zendoRemove').onclick();
assert.equal(api.snapshot().stones.length,1);
console.log('Zendo Remote lock: read-only controls and interrupted drags passed.');

// Safari gesture ownership: no second finger, unrelated release, synthesized
// mouse event, page suspension or hidden overlay may commit a partial move.
const physical=()=>JSON.stringify(api.snapshot());
const expected=physical(),beforeGesture=changes.length;
let activeStone=element('zendoSurface').children[0];
activeStone.listeners.touchstart({
  touches:[touch(51,125,210)],preventDefault(){},stopPropagation(){}
});
events.touchmove({touches:[touch(51,225,280)],preventDefault(){}});
assert.notEqual(physical(),expected);
events.touchend({changedTouches:[touch(52,310,340)],
  touches:[touch(51,225,280)],preventDefault(){}});
assert.notEqual(physical(),expected,
  'a release from an unrelated finger must not finish another touch');
events.touchcancel({changedTouches:[touch(51,225,280)],preventDefault(){}});
assert.equal(physical(),expected,'canceled touch restores the original pose');
assert.equal(changes.length,beforeGesture,'canceled touch publishes nothing');

// Start a touch, move it and introduce a second finger: no ghost relocation.
activeStone=element('zendoSurface').children[0];
activeStone.listeners.touchstart({
  touches:[touch(60,100,100)],preventDefault(){},stopPropagation(){}
});
events.touchmove({touches:[touch(60,170,170)],preventDefault(){}});
events.touchstart({touches:[touch(60,170,170),touch(61,300,300)]});
assert.equal(physical(),expected,'second finger rolls back active drag');
events.touchend({changedTouches:[touch(60,170,170)],touches:[],preventDefault(){}});
assert.equal(changes.length,beforeGesture,'second finger never commits');

// A long press can outlast the compatibility-mouse suppression window;
// measure from touch completion, not the initial touchstart.
activeStone=element('zendoSurface').children[0];
activeStone.listeners.touchstart({
  touches:[touch(71,125,200)],preventDefault(){},stopPropagation(){}
});
clock+=2500;
events.touchcancel({changedTouches:[touch(71,125,200)],preventDefault(){}});
assert.equal(physical(),expected,'long canceled touch preserves original pose');
// Synthetic mouse input after touch must not select or move the same stone.
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.mouseup(makeEvent(260,350));
assert.equal(physical(),expected,'synthetic mouse events cannot reopen touch drag');
clock+=1000;
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.pagehide();
assert.equal(physical(),expected,'pagehide rolls back in-flight mouse movement');
assert.equal(changes.length,beforeGesture,'pagehide must not publish');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.blur();
assert.equal(physical(),expected,'blur rolls back in-flight mouse movement');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
document.hidden=true;documentEvents.visibilitychange();document.hidden=false;
assert.equal(physical(),expected,'backgrounding restores original pose');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
api.setVisible(false);
assert.equal(physical(),expected,'hiding stones cancels an active drag');
api.setVisible(true);
assert.equal(changes.length,beforeGesture,'interruption tests preserve saved state');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.resize();
assert.equal(physical(),expected,'resize cancels a drag and restores coordinates');
assert.equal(changes.length,beforeGesture,'resize cancellation must not save');
activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.orientationchange();
assert.equal(physical(),expected,'rotation cancels a drag without publishing');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mouseup(makeEvent(150,200));
api.setVisible(false);api.setVisible(true);
activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mouseup(makeEvent(150,200));
assert.equal(physical(),expected,'hide/reopen resets double-tap deletion window');
assert.equal(changes.length,beforeGesture,'separate taps must not delete a stone');

activeStone=element('zendoSurface').children[0];
activeStone.onmousedown(makeEvent(150,200));
events.mousemove(makeEvent(260,350));
events.mouseup(makeEvent(260,350));
assert.notEqual(physical(),expected,'ordinary mouse drag must still commit');
assert.equal(changes.length,beforeGesture+1);
console.log('Zendo gesture identity, second-finger rollback, Safari lifecycle and mouse suppression passed.');

// The modern Zendo tray permits drag-to-place, not just button presses.
// Provisional pieces must never leak into saved state on cancellation.
const beforeTrayCount=changes.length;
const beforeTrayStones=api.snapshot().stones.length;
clock+=1000;
element('zendoGreen').onmousedown(makeEvent(370,550));
events.mousemove(makeEvent(240,330));
assert.equal(api.snapshot().stones.length,beforeTrayStones+1,
  'dragging out of the palette shows a live, movable green marker');
assert.equal(changes.length,beforeTrayCount,
  'an uncommitted tray placement must not update storage');
events.mousemove(makeEvent(180,220));
events.mouseup(makeEvent(180,220));
assert.equal(changes.length,beforeTrayCount+1,
  'releasing a tray drag publishes exactly one board change');
assert.equal(api.snapshot().stones.at(-1).kind,'green');
assert.ok(Math.abs(api.snapshot().stones.at(-1).xFraction-.45)<.01);
assert.ok(Math.abs(api.snapshot().stones.at(-1).yFraction-220/600)<.01);
element('zendoGreen').onclick();
assert.equal(api.snapshot().stones.length,beforeTrayStones+1,
  'compatibility click after a drag must not create a duplicate stone');
clock+=1000;
element('zendoGreen').onclick();
assert.equal(api.snapshot().stones.length,beforeTrayStones+2,
  'a subsequent deliberate palette tap must still add a marker');

const beforeTrayCancel=physical(),beforeTraySave=changes.length;
const startTrayTouch=(id)=>element('zendoWhite').listeners.touchstart({
  touches:[touch(id,350,560)],preventDefault(){},stopPropagation(){}
});
startTrayTouch(91);
events.touchmove({touches:[touch(91,175,280)],preventDefault(){}});
assert.notEqual(physical(),beforeTrayCancel);
events.touchcancel({changedTouches:[touch(91,175,280)],preventDefault(){}});
assert.equal(physical(),beforeTrayCancel,
  'canceled palette placement removes the provisional stone');
assert.equal(changes.length,beforeTraySave,
  'canceled palette drag must not persist');

startTrayTouch(92);
events.touchmove({touches:[touch(92,170,230)],preventDefault(){}});
events.touchstart({touches:[touch(92,170,230),touch(93,300,300)]});
assert.equal(physical(),beforeTrayCancel,
  'a second finger cancels an in-progress palette placement');
events.touchend({touches:[],changedTouches:[touch(92,170,230)],preventDefault(){}});
assert.equal(changes.length,beforeTraySave);
clock+=1000;
element('zendoWhite').onmousedown(makeEvent(340,550));
events.mousemove(makeEvent(180,240));
api.setInteractive(false);
assert.equal(physical(),beforeTrayCancel,'Remote lock removes a provisional tray piece');
assert.equal(changes.length,beforeTraySave);
events.mouseup(makeEvent(180,240));
api.setInteractive(true);
clock+=1000;
element('zendoWhite').onmousedown(makeEvent(350,550));
events.mousemove(makeEvent(160,240));
events.pagehide();
assert.equal(physical(),beforeTrayCancel,'page suspension cancels tray placement');
assert.equal(changes.length,beforeTraySave);
clock+=1000;
element('zendoWhite').onmousedown(makeEvent(350,550));
events.mousemove(makeEvent(160,240));
events.resize();
assert.equal(physical(),beforeTrayCancel,'rotation/resize cancels tray placement');
assert.equal(changes.length,beforeTraySave);

// A sustained touch on a placed stone matches modern long-press deletion.
// It is one committed change, whereas canceled long presses are no-ops.
const longCount=changes.length,preLong=api.snapshot().stones.length;
activeStone=element('zendoSurface').children[0];
activeStone.listeners.touchstart({
  touches:[touch(101,120,190)],preventDefault(){},stopPropagation(){}
});
clock+=850;
events.touchend({touches:[],changedTouches:[touch(101,120,190)],preventDefault(){}});
assert.equal(api.snapshot().stones.length,preLong-1,
  'long pressing a placed stone removes it');
assert.equal(changes.length,longCount+1);
console.log('Zendo tray: real drag placement, single publish, ghost click, cancellation, Remote lock and long press passed.');

// Modern Zendo clamps the 42px disk inside the display without mutating
// an imported board on load. Edge gestures save the bounded center.
const edgeSaves=changes.length;
api.load({revision:90,stones:[{id:201,kind:'white',xFraction:0,yFraction:1}]});
assert.equal(changes.length,edgeSaves,'displaying an imported edge position must not save');
assert.equal(element('zendoSurface').children[0].style.left,'0px');
assert.equal(element('zendoSurface').children[0].style.top,'558px');
clock+=1000;
const edgeStone=element('zendoSurface').children[0];
edgeStone.onmousedown(makeEvent(21,579));
events.mousemove(makeEvent(33,579));
events.blur();
assert.equal(api.snapshot().stones[0].xFraction,0,
  'cancel of an imported edge drag must restore the actual raw stored fraction');
assert.equal(api.snapshot().stones[0].yFraction,1);
assert.equal(changes.length,edgeSaves,'canceled edge drag must not save');
assert.equal(edgeStone.style.left,'0px');
edgeStone.onmousedown(makeEvent(21,579));
events.mousemove(makeEvent(33,579));
assert.equal(edgeStone.style.left,'12px',
  'dragging an imported edge position must move immediately, without a 21px dead zone');
events.mousemove(makeEvent(-100,800));
events.mouseup(makeEvent(-100,800));
assert.equal(api.snapshot().stones[0].xFraction,0,
  'out-and-back drag must preserve imported raw edge fractions');
assert.equal(api.snapshot().stones[0].yFraction,1);
assert.equal(element('zendoSurface').children[0].style.left,'0px');
assert.equal(element('zendoSurface').children[0].style.top,'558px');
assert.equal(changes.length,edgeSaves,'returning to same visible point is a no-op');
clock+=1000;
edgeStone.onmousedown(makeEvent(21,579));
events.mousemove(makeEvent(43,575));
events.mouseup(makeEvent(43,575));
assert.ok(Math.abs(api.snapshot().stones[0].xFraction-43/400)<.001);
assert.ok(Math.abs(api.snapshot().stones[0].yFraction-575/600)<.001);
assert.equal(changes.length,edgeSaves+1,'real displacement publishes once');
console.log('Zendo stones: ES5, colors, movement, edge geometry, cancellation, persistence and import passed.');
