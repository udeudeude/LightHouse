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
const events={};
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
  getElementById:element,
  createElement(){return element('created-'+Object.keys(elements).length);}
};
vm.runInNewContext(source,{document,window,Date,Math,isFinite,JSON});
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
cancelStone.listeners.touchstart({
  touches:[makeEvent(200,300)],preventDefault(){},stopPropagation(){}
});
events.touchmove({touches:[makeEvent(280,340)],preventDefault(){}});
events.touchcancel({changedTouches:[makeEvent(280,340)],preventDefault(){}});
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

console.log('Zendo stones: ES5, colors, movement, cancellation, persistence and import passed.');
