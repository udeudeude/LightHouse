// Deterministic UI-level Remote Table Display integration. No network,
// physical device, or modern Controller used; these remain acceptance tests.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const controls={},timers=new Map(),messages=[],sessions=[];
let next=0,boardChanged=null,nextSendFails=false,remotePaired=false,remoteControls={displayInteractionsEnabled:true,displayShapesVisible:true,rippleLevels:{}},documentState={format:'lighthouse-board',version:4,
 title:'Test table',elements:[],structures:[]},allowCrypto=true;
for(const id of ['remoteStatus','remoteConnect','remoteDisconnect','remoteCode']){
 controls[id]={id,textContent:'',value:'',onclick:null};
}
const board={
 exportState:()=>JSON.parse(JSON.stringify(documentState)),
 dimensions:()=>({widthMm:88,heightMm:142,pixelsPerMm:4}),
 selectedId:()=>null,
 onChange:callback=>{boardChanged=callback;},
 setRemotePaired:value=>{
  remotePaired=value;
  if(!value)remoteControls={displayInteractionsEnabled:true,displayShapesVisible:true,rippleLevels:{}};
  else remoteControls={displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}};
 },
 controlState:()=>remoteControls,
 applyControlCommand:payload=>{
  if(!remotePaired)return false;
  if(payload.command==='setDisplayInteractions')remoteControls.displayInteractionsEnabled=payload.enabled===true;
  else if(payload.command==='setDisplayShapesVisible')remoteControls.displayShapesVisible=payload.visible!==false;
  else if(payload.command==='clearRipples')remoteControls.rippleLevels={};
  else if(payload.command==='setRipple')remoteControls.rippleLevels[payload.elementId]=payload.level;
  else return false;
  return true;
 },
 applyProposal:incoming=>{
  if(!incoming||incoming.format!=='lighthouse-board'||!Array.isArray(incoming.elements))return false;
  documentState=JSON.parse(JSON.stringify(incoming));
  return true;
 }
};
const root={window:null,document:{getElementById:id=>controls[id]},
 DilapidatedRemoteBoard:board,
 DilapidatedRemoteWire:{
  supported:()=>allowCrypto,
  normalizeCode:code=>String(code).replace(/[^A-Za-z0-9]/g,'').toUpperCase()
 },
 DilapidatedRemoteSession:{
  create(code,role,callbacks){
   assert.equal(code,'ABC234');assert.equal(role,'display');
   const session={callbacks,closed:false,paired:false,clientId:'display-client',
    close(){this.closed=true;this.paired=false;},
    disconnect(){this.disconnected=true;this.close();return Promise.resolve();},
    connected(){return this.paired;},
    sendApp(kind,payload){
     messages.push({kind,payload});
     const succeeded=!nextSendFails;nextSendFails=false;
     return Promise.resolve(succeeded);
    }
   };
   sessions.push(session);
   return session;
  }
 },
 setTimeout(fn){let id=++next;timers.set(id,fn);return id;},
 clearTimeout(id){timers.delete(id);},
 Promise,JSON};
root.window=root;
vm.runInNewContext(fs.readFileSync('dilapidated/remote-ui.js','utf8'),root,{
 filename:'dilapidated/remote-ui.js'});
async function tick(){await new Promise(resolve=>setImmediate(resolve));}
async function fireTimers(){
 const pending=Array.from(timers.values());timers.clear();
 for(const fn of pending)fn();
 await tick();
}
async function main(){
 assert.equal(typeof boardChanged,'function');
 controls.remoteCode.value='ab-c234';
 controls.remoteConnect.onclick();
 assert.equal(sessions.length,1);
 assert.equal(controls.remoteCode.value,'ABC234');
 const session=sessions[0];session.paired=true;session.callbacks.onStatus('paired');
 assert.equal(remotePaired,true);
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 await tick();
 assert.equal(messages.length,1);
 assert.equal(messages[0].kind,'seed');
 assert.equal(messages[0].payload.state.title,'Test table');
 assert.equal(messages[0].payload.widthMm,88);
 assert.equal(messages[0].payload.origin,'display-client');
 assert.equal(messages[0].payload.control.displayInteractionsEnabled,false);
 session.callbacks.onApp('controlCommand',{command:'setDisplayInteractions',enabled:true});
 await tick();
 assert.equal(remoteControls.displayInteractionsEnabled,true);
 assert.equal(messages.at(-1).kind,'controlState');
 assert.equal(messages.at(-1).payload.control.displayInteractionsEnabled,true);
 session.callbacks.onApp('controlCommand',{command:'setDisplayShapesVisible',visible:false});
 await tick();
 assert.equal(remoteControls.displayShapesVisible,false);
 assert.equal(messages.at(-1).payload.control.displayShapesVisible,false);
 session.callbacks.onApp('controlCommand',{command:'setRipple',elementId:'sample',level:2});
 await tick();assert.equal(remoteControls.rippleLevels.sample,2);
 session.callbacks.onApp('controlCommand',{command:'clearRipples'});
 await tick();assert.deepEqual(remoteControls.rippleLevels,{});

 documentState.title='Changed locally';
 boardChanged();boardChanged();
 assert.equal(timers.size,1,'board changes are debounced');
 await fireTimers();
 assert.equal(messages.at(-1).kind,'state');
 assert.equal(messages.at(-1).payload.state.title,'Changed locally');
 // A failed relay publish cannot advance the state deduplication watermark.
 documentState.title='Needs retry';nextSendFails=true;boardChanged();await fireTimers();
 assert.match(controls.remoteStatus.textContent,/could not send board state/i);
 const failedCount=messages.length;
 boardChanged();await fireTimers();
 assert.equal(messages.length,failedCount+1,'unchanged state must retry after failed send');
 assert.equal(messages.at(-1).payload.state.title,'Needs retry');
 const unchanged=messages.length;boardChanged();await fireTimers();
 assert.equal(messages.length,unchanged,'unchanged board is not rebroadcast');
 const proposal={format:'lighthouse-board',version:4,title:'Changed by Controller',
  elements:[],structures:[]};
 session.callbacks.onApp('proposal',{role:'controller',state:proposal});
 await tick();
 assert.equal(documentState.title,'Changed by Controller');
 assert.equal(messages.at(-1).kind,'state');
 assert.equal(messages.at(-1).payload.state.title,'Changed by Controller');
 const afterProposal=messages.length;
 session.callbacks.onApp('proposal',{role:'display',state:proposal});
 await tick();assert.equal(messages.length,afterProposal,'wrong-role proposals ignored');
 session.callbacks.onApp('proposal',{role:'controller',state:{bad:true}});
 assert.match(controls.remoteStatus.textContent,/rejected/);
 assert.equal(documentState.title,'Changed by Controller',
  'invalid proposal cannot mutate board');
 session.callbacks.onApp('hello',{role:'controller'});
 await tick();assert.equal(messages.at(-1).kind,'seed',
  'new controller receives authoritative seed');
 controls.remoteDisconnect.onclick();
 assert.equal(session.closed,true);
 assert.equal(session.disconnected,true,'disconnect must send authenticated bye');
 assert.equal(remotePaired,false,'disconnect must unlock local gestures');
 assert.equal(root.DilapidatedRemoteUI.active(),false);
 assert.equal(timers.size,0);
 assert.equal(controls.remoteStatus.textContent,'Remote disconnected.');
 allowCrypto=false;
 controls.remoteConnect.onclick();
 assert.equal(sessions.length,1,'unsupported browser does not start session');
 assert.match(controls.remoteStatus.textContent,/Web Crypto/);
 console.log('Dilapidated Remote Table Display: pairing UI, seed, proposals, debounce and disconnect passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
