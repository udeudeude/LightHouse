// Deterministic UI-level Remote Table Display integration. No network,
// physical device, or modern Controller used; these remain acceptance tests.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const controls={},timers=new Map(),messages=[],sessions=[];
let next=0,selected=null,boardChanged=null,localToyChanged=null,nextSendFails=false,remotePaired=false,
 delayedRuntimeFrames=0,deferredRuntimeResolutions=[],delayedBoardFrames=0,
 deferredBoardResolutions=[],remoteRuntime=null,localToyFrame={activeToys:[]},remoteControls={displayInteractionsEnabled:true,displayShapesVisible:true,rippleLevels:{}},documentState={format:'lighthouse-board',version:4,
 title:'Test table',elements:[],structures:[]},allowCrypto=true;
for(const id of ['remoteStatus','remoteConnect','remoteDisconnect','remoteCode','remoteRole',
 'remoteControllerControls','remoteAllowInput','remoteShowShapes','remoteRippleSelected',
 'remoteRippleDimSelected','remoteRippleOffSelected','remoteClearRipples','remoteControlStatus']){
 controls[id]={id,textContent:'',value:'',onclick:null,style:{display:'none'},disabled:false};
}
const board={
 exportState:()=>JSON.parse(JSON.stringify(documentState)),
 dimensions:()=>({widthMm:88,heightMm:142,pixelsPerMm:4}),
 selectedId:()=>selected,
 onChange:callback=>{boardChanged=callback;},
 onRuntimeChange:callback=>{localToyChanged=callback;},
 localRuntimeState:()=>JSON.parse(JSON.stringify(localToyFrame)),
 setRemotePaired:(value,role,interactive)=>{
  remotePaired=value;
  if(!value)remoteControls={displayInteractionsEnabled:true,displayShapesVisible:true,rippleLevels:{}};
  else if(role==='controller')remoteControls.displayInteractionsEnabled=interactive===true;
  else remoteControls={displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}};
 },
 controlState:()=>remoteControls,
 clearRemoteRuntime(){remoteRuntime=null;},
 applyRuntime(payload){
  if(!remotePaired||!payload||!Array.isArray(payload.activeToys))return false;
  if(payload.activeToys.includes('turnTimer')&&
     (typeof payload.turnTimerProgress!=='number'||payload.turnTimerProgress<0||payload.turnTimerProgress>1))return false;
  remoteRuntime=JSON.parse(JSON.stringify(payload));return true;
 },
 applyControlCommand:payload=>{
  if(!remotePaired)return false;
  if(payload.command==='setDisplayInteractions')remoteControls.displayInteractionsEnabled=payload.enabled===true;
  else if(payload.command==='setDisplayShapesVisible')remoteControls.displayShapesVisible=payload.visible!==false;
  else if(payload.command==='clearRipples')remoteControls.rippleLevels={};
  else if(payload.command==='setRipple'){
    if(payload.level===0)delete remoteControls.rippleLevels[payload.elementId];
    else remoteControls.rippleLevels[payload.elementId]=payload.level;
   }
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
   assert.equal(code,'ABC234');assert.ok(role==='display'||role==='controller');
   const session={callbacks,closed:false,paired:false,clientId:'display-client',role,
    close(){this.closed=true;this.paired=false;},
    disconnect(){this.disconnected=true;this.close();return Promise.resolve();},
    connected(){return this.paired;},
    sendApp(kind,payload){
     messages.push({kind,payload});
     if((kind==='seed'||kind==='state'||kind==='proposal')&&delayedBoardFrames>0){
      delayedBoardFrames--;
      return new Promise(resolve=>deferredBoardResolutions.push(resolve));
     }
     if((kind==='runtime'||kind==='runtimeProposal')&&delayedRuntimeFrames>0){
      delayedRuntimeFrames--;
      return new Promise(resolve=>deferredRuntimeResolutions.push(resolve));
     }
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
 assert.equal(typeof localToyChanged,'function');
 controls.remoteRole.value='display';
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
 // The authoritative Display also publishes its own transient toy visuals.
 // It must use runtime (not runtimeProposal), never a board proposal.
 await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.equal(messages.at(-1).payload.role,'display');
 assert.equal(messages.at(-1).payload.runtimeSerial,1,'first frame starts a pairing epoch');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[]);
 const initialDisplayRuntimeCount=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,initialDisplayRuntimeCount,
  'unchanged Display visuals must not flood the relay');
 localToyFrame={activeToys:['turnTimer','redSweep'],
  turnTimerProgress:.82,redSweepY:.26};
 const beforeDisplayBoard=JSON.stringify(documentState);
 localToyChanged();localToyChanged();
 assert.equal(timers.size,1,'Display timer ticks must coalesce');
 await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.equal(messages.at(-1).payload.role,'display');
 assert.equal(messages.at(-1).payload.origin,session.clientId);
 assert.equal(messages.at(-1).payload.turnTimerProgress,.82);
 assert.equal(messages.at(-1).payload.redSweepY,.26);
 // Appearance is shared as an ephemeral runtime attribute, not as a board edit.
 localToyFrame.roundedTriangleTips=false;
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.equal(messages.at(-1).payload.roundedTriangleTips,false,
  'modern peers must receive the lightweight tablet sharp-tip preference');
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'Display toy visual announcements do not edit the board');
 nextSendFails=true;
 localToyFrame.turnTimerProgress=.5;localToyChanged();await fireTimers();
 assert.match(controls.remoteStatus.textContent,/toy visual could not be delivered/i);
 const failedDisplayRuntimeCount=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,failedDisplayRuntimeCount+1,
  'failed Display toy messages remain retryable');
 localToyFrame={activeToys:['diceBubble','lightLottery'],
  diceFaces:{kinds:['d12'],results:[11]},
  lotteryChoiceId:'pyramid-1',lotteryWinnerAge:.25};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.diceFaces)),
  {kinds:['d12'],results:[11]});
 assert.equal(messages.at(-1).payload.lotteryChoiceId,'pyramid-1');
 // Radar and Heartbeat require exact transient phase fields, rather than
 // merely advertising a toy name while the peer paints the wrong phase.
 localToyFrame={activeToys:['radar','heartbeat'],
  radarAngleDegrees:118.25,heartbeatOddId:'pyramid-1',
  heartbeatElapsedMs:9400};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),
  ['radar','heartbeat']);
 assert.equal(messages.at(-1).payload.radarAngleDegrees,118.25);
 assert.equal(messages.at(-1).payload.heartbeatOddId,'pyramid-1');
 assert.equal(messages.at(-1).payload.heartbeatElapsedMs,9400);
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'projected light clocks cannot change authoritative board state');
 // Random Event Zone requires its physical millimeters and countdown frame,
 // not merely an active toy name. The relay must not drop those four fields.
 localToyFrame={activeToys:['eventZone'],eventZoneCenter:{xMm:42,yMm:36},
  eventZoneRadiusMm:20,eventZoneProgress:.75,eventZoneDismiss:0};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.eventZoneCenter)),
  {xMm:42,yMm:36});
 assert.equal(messages.at(-1).payload.eventZoneRadiusMm,20);
 assert.equal(messages.at(-1).payload.eventZoneProgress,.75);
 assert.equal(messages.at(-1).payload.eventZoneDismiss,0);
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'Remote Random Event Zone must not change the authoritative board');

 // Compact Ghost Paths carry bounded physical samples, not just a flag.
 localToyFrame={activeToys:['ghostPaths'],ghostTrails:[
  {id:'pyramid-1',points:[[1.2,-3.4],[5.6,7.8]]}]};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.ghostTrails)),
  [{id:'pyramid-1',points:[[1.2,-3.4],[5.6,7.8]]}]);
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'Remote ghost trails must never mutate a saved board');
 localToyFrame={activeToys:[]};localToyChanged();await fireTimers();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[],
  'Remote Ghost Paths stop sends a terminal clear');
 assert.equal(messages.at(-1).payload.ghostTrails,undefined,
  'terminal clear does not leak old movement samples');

 // Actual Flutter receivers need spatial coordinates, intensity and bursts.
 // Previously the encrypted Remote silently dropped these computed fields.
 localToyFrame={activeToys:[],effectOpacities:{'pyramid-1':.22},
  burstCenter:{x:42,y:36,xMm:42,yMm:36},burstProgress:.4,
  ghostTrailActive:true,ghostTrails:[{id:'pyramid-1',points:[[1,2],[3,4]]}],
  ghostTrailsModern:{'pyramid-1':[{x:42,y:36,xMm:42,yMm:36},
                                 {x:43,y:36,xMm:43,yMm:36}]}};
 localToyChanged();await fireTimers();
 const spatialPacket=messages.at(-1).payload;
 assert.equal(spatialPacket.effectOpacities['pyramid-1'],.22);
 assert.equal(spatialPacket.burstCenter.x,42);
 assert.equal(spatialPacket.burstProgress,.4);
 assert.equal(spatialPacket.ghostTrailActive,true);
 assert.equal(spatialPacket.ghostTrails['pyramid-1'][1].x,43);
 assert.equal(Array.isArray(spatialPacket.ghostTrails),false,
  'modern peer requires a PhysicalPoint map, not the compact legacy array');
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'spatial toy projection cannot edit Display board');
 // Static Constellation Draw needs the ordered IDs, not just an activity bit.
 localToyFrame={activeToys:['constellationDraw'],
  constellationElementIds:['pyramid-1','pyramid-2']};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.constellationElementIds)),
  ['pyramid-1','pyramid-2']);
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'Constellation Draw Remote frames must not edit authoritative state');
 localToyFrame={activeToys:['hotPotato'],hotPotatoChoiceId:'pyramid-1',
  hotPotatoPreviousId:null};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.equal(messages.at(-1).payload.hotPotatoChoiceId,'pyramid-1');
 assert.equal(messages.at(-1).payload.hotPotatoPreviousId,null);
 assert.equal(JSON.stringify(documentState),beforeDisplayBoard,
  'Hot Potato Remote frames cannot change the saved document');
 localToyFrame={activeToys:[]};localToyChanged();await fireTimers();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[],
  'Display stopping toys must explicitly clear remote projections');
 // Sends may resolve out of order; late acknowledgments must not revert dedup.
 delayedRuntimeFrames=2;
 localToyFrame={activeToys:['turnTimer'],turnTimerProgress:.91};
 localToyChanged();await fireTimers();
 const olderRuntimeSerial=messages.at(-1).payload.runtimeSerial;
 localToyFrame={activeToys:['turnTimer'],turnTimerProgress:.72};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).payload.runtimeSerial,olderRuntimeSerial+1);
 deferredRuntimeResolutions[1](true);await tick();
 deferredRuntimeResolutions[0](true);await tick();
 const afterReorderedAcks=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,afterReorderedAcks,
  'late acknowledgment must not mark an old toy snapshot as latest');
 // Restore the local toy state for the Controller seed/reconnect tests.
 localToyFrame={activeToys:[]};localToyChanged();await fireTimers();
 // A previously acknowledged empty frame is not enough to suppress a
 // terminal clear while an intervening active frame remains in flight.
 delayedRuntimeFrames=1;
 localToyFrame={activeToys:['turnTimer'],turnTimerProgress:.12};
 localToyChanged();await fireTimers();
 const pendingStartSerial=messages.at(-1).payload.runtimeSerial;
 localToyFrame={activeToys:[]};localToyChanged();await fireTimers();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[],
  'stop must send a clear even if the last acknowledged state was empty');
 assert.equal(messages.at(-1).payload.runtimeSerial,pendingStartSerial+1);
 deferredRuntimeResolutions[2](true);await tick();
 const beforeTerminalDedup=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,beforeTerminalDedup,'old active acknowledgment must not resurrect a toy');
 // A failed final clear has no running toy clock to trigger another tick;
 // the publisher therefore retries on its own with bounded backoff.
 nextSendFails=true;
 localToyFrame={activeToys:['lightLottery'],lotteryChoiceId:'pyramid-1'};
 localToyChanged();await fireTimers();
 assert.ok(timers.size>0,'failed sends should schedule a retry');
 const beforeAutomaticRetry=messages.length;
 await fireTimers();
 assert.equal(messages.length,beforeAutomaticRetry+1,
  'retry proceeds without requiring another UI event');
 localToyFrame={activeToys:[]};localToyChanged();await fireTimers();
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
 session.callbacks.onApp('controlCommand',{command:'setRipple',elementId:'other',level:1});
 await tick();assert.equal(remoteControls.rippleLevels.other,1);
 session.callbacks.onApp('controlCommand',{command:'setRipple',elementId:'sample',level:0});
 await tick();
 assert.equal(remoteControls.rippleLevels.sample,undefined,
  'removing a selected Ripple deletes its single element entry');
 assert.equal(remoteControls.rippleLevels.other,1,
  'removing one Ripple preserves an unrelated pyramid marker');
 session.callbacks.onApp('controlCommand',{command:'clearRipples'});
 await tick();assert.deepEqual(remoteControls.rippleLevels,{});
 const originalDocument=JSON.stringify(documentState);
 const runtimeFrame={origin:'modern-controller',activeToys:['turnTimer','redSweep'],
  turnTimerProgress:.5,redSweepY:.37};
 session.callbacks.onApp('runtimeProposal',runtimeFrame);
 await tick();
 assert.equal(messages.at(-1).kind,'runtime',
  'modern Controller runtime proposals must be acknowledged by the Display');
 assert.equal(remoteRuntime.turnTimerProgress,.5);
 assert.equal(remoteRuntime.redSweepY,.37);
 assert.equal(JSON.stringify(documentState),originalDocument,
  'transient Remote toys must never change the board document');
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  activeToys:['lightLottery'],lotteryChoiceId:'pyramid-1',lotteryWinnerAge:.4});
 await tick();
 assert.equal(messages.at(-1).kind,'runtime');
 assert.equal(remoteRuntime.lotteryChoiceId,'pyramid-1');
 assert.equal(remoteRuntime.lotteryWinnerAge,.4);
 const runtimeCount=messages.length;
 session.callbacks.onApp('runtimeProposal',{origin:'modern-controller',activeToys:['turnTimer'],
  turnTimerProgress:900});
 await tick();
 assert.equal(messages.length,runtimeCount,'invalid runtime frames are not acknowledged');
 assert.equal(remoteRuntime.lotteryChoiceId,'pyramid-1','invalid frames leave the latest lottery visual intact');
 // Ignore stale, duplicate and malformed serials without advancing the
 // visual watermark or acknowledging an out-of-date Controller frame.
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:.41,runtimeSerial:12});
 assert.equal(remoteRuntime.turnTimerProgress,.41);
 const beforeOldRuntime=messages.length;
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:.2,runtimeSerial:11});
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:.1,runtimeSerial:12});
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:.9,runtimeSerial:12.5});
 assert.equal(remoteRuntime.turnTimerProgress,.41);
 assert.equal(messages.length,beforeOldRuntime,'stale or fractional runtime serials are not echoed');
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:9,runtimeSerial:13});
 assert.equal(remoteRuntime.turnTimerProgress,.41,'invalid frame cannot advance serial');
 session.callbacks.onApp('runtimeProposal',{origin:'lightweight-controller',
  role:'controller',activeToys:['turnTimer'],turnTimerProgress:.37,runtimeSerial:13});
 assert.equal(remoteRuntime.turnTimerProgress,.37,
  'a repaired frame with the same serial is still accepted');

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
 // A lost terminal board update must retry without a further user action.
 documentState.title='Retry autonomously';nextSendFails=true;
 boardChanged();await fireTimers();
 assert.ok(timers.size>0,'failed board state schedules its own bounded retry');
 const beforeAutoBoardRetry=messages.length;
 await fireTimers();
 assert.equal(messages.length,beforeAutoBoardRetry+1,'failed board sends retry automatically');
 assert.equal(messages.at(-1).payload.state.title,'Retry autonomously');
 // A slower older success cannot replace the deduplication watermark for
 // a more recently acknowledged board.
 delayedBoardFrames=2;
 documentState.title='Older in flight';boardChanged();await fireTimers();
 documentState.title='Newer delivered';boardChanged();await fireTimers();
 assert.equal(deferredBoardResolutions.length,2);
 deferredBoardResolutions[1](true);await tick();
 deferredBoardResolutions[0](true);await tick();
 const afterReorderedBoardAcks=messages.length;
 boardChanged();await fireTimers();
 assert.equal(messages.length,afterReorderedBoardAcks,
  'late board acknowledgments must not cause redundant or stale retransmission');
 // Applying a newer authoritative Controller proposal must invalidate
 // acknowledgments of older board sends that are still in flight.
 delayedBoardFrames=1;
 documentState.title='Pre-proposal in flight';boardChanged();await fireTimers();
 assert.equal(deferredBoardResolutions.length,3);
 const proposal={format:'lighthouse-board',version:4,title:'Changed by Controller',
  elements:[],structures:[]};
 session.callbacks.onApp('proposal',{role:'controller',state:proposal});
 await tick();
 assert.equal(documentState.title,'Changed by Controller');
 assert.equal(messages.at(-1).kind,'state');
 assert.equal(messages.at(-1).payload.state.title,'Changed by Controller');
 deferredBoardResolutions[2](true);await tick();
 const afterOldProposalAck=messages.length;
 boardChanged();await fireTimers();
 assert.equal(messages.length,afterOldProposalAck,
  'old in-flight board success cannot overwrite the authoritative proposal ack');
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
 assert.equal(remoteRuntime,null,'disconnect clears all transient Remote toy projections');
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
 // As Controller, the local board is locked until the Display seed arrives.
 allowCrypto=true;
 controls.remoteRole.value='controller';
 controls.remoteConnect.onclick();
 assert.equal(remotePaired,true,'waiting Controller locks local editing before pairing');
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 assert.equal(controls.remoteAllowInput.disabled,true,'no table commands before Controller seed');
  assert.equal(controls.remoteRippleOffSelected.disabled,true,
   'a waiting Controller cannot erase a Display marker');
 assert.equal(sessions.length,2);
 const controller=sessions[1];
 assert.equal(controller.role,'controller');
 controller.paired=true;controller.callbacks.onStatus('paired');
 assert.equal(remotePaired,true);
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 assert.equal(messages.at(-1).kind,'hello');
 assert.equal(messages.at(-1).payload.role,'controller');
 const beforeSeed=messages.length;
 assert.equal(timers.size,1,'Controller schedules another seed request while awaiting its board');
 documentState.title='Unsynced local state';
 boardChanged();await fireTimers();
 assert.equal(messages.length,beforeSeed+1,'unsynchronized Controller only retries hello, never proposes its old board');
 assert.equal(messages.at(-1).kind,'hello','lost MQTT seed is requested again');
 assert.equal(messages.at(-1).payload.role,'controller');
 controller.callbacks.onApp('seed',{role:'controller',state:proposal});
 assert.equal(remoteControls.displayInteractionsEnabled,false,'wrong-role seed ignored');
 controller.callbacks.onApp('seed',{role:'display',state:{bad:true}});
 assert.match(controls.remoteStatus.textContent,/board rejected/);
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 assert.equal(timers.size,1,'invalid seeds must not stop the seed-request retry');
 const seed={format:'lighthouse-board',version:4,title:'Authoritative Display',
  elements:[],structures:[]};
 // Ignore runtime prior to a validated authoritative seed.
 controller.callbacks.onApp('runtime',runtimeFrame);
 assert.equal(remoteRuntime,null);
 controller.callbacks.onApp('seed',{role:'display',state:seed});
 controller.callbacks.onApp('runtime',{origin:'modern-display',activeToys:['turnTimer'],
  turnTimerProgress:.25,redSweepY:.7});
 assert.equal(remoteRuntime.turnTimerProgress,.25,
  'Controller mirrors modern Display timer frames after receiving its board');
 controller.callbacks.onApp('runtime',{origin:'display-client',activeToys:['redSweep'],
  redSweepY:.2});
 assert.equal(remoteRuntime.turnTimerProgress,.25,
  'Controller ignores its own echoed runtime proposal');
 controller.callbacks.onApp('runtime',{origin:'display-peer',role:'display',
  activeToys:['turnTimer'],turnTimerProgress:.67,runtimeSerial:8});
 controller.callbacks.onApp('runtime',{origin:'display-peer',role:'display',
  activeToys:['turnTimer'],turnTimerProgress:.22,runtimeSerial:7});
 assert.equal(remoteRuntime.turnTimerProgress,.67,
  'Controller rejects delayed Display frames instead of rewinding a timer');
 // Late responses to an earlier hello retry are not new authorities: they
 // must not erase an unsent local gesture after the first valid seed.
 documentState.title='Local gesture after seed';
 controller.callbacks.onApp('seed',{role:'display',state:seed});
 assert.equal(documentState.title,'Local gesture after seed',
  'a delayed duplicate seed cannot overwrite Controller edits');
 controller.callbacks.onApp('state',{role:'display',state:seed});
 assert.equal(documentState.title,'Authoritative Display',
  'normal ongoing Display states remain authoritative');

 assert.equal(remoteControls.displayInteractionsEnabled,true,'seed unlocks Controller');
 assert.equal(messages.length,beforeSeed+1,'seed is not echoed as a proposal');
 assert.equal(timers.size,1,'successful seed cancels hello retry, leaving only toy projection');
 const helloAfterSeed=messages.filter(m=>m.kind==='hello').length;
 await fireTimers();
 assert.equal(messages.filter(m=>m.kind==='hello').length,helloAfterSeed,
  'no more hello requests after valid authoritative seed');
 assert.equal(messages.at(-1).kind,'runtimeProposal',
  'Controller announces its local toy state only after Display seed');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[]);
 const emptyStatePublished=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,emptyStatePublished,
  'unchanged empty toy runtime is not continuously republished');
 localToyFrame={activeToys:['turnTimer','redSweep'],turnTimerProgress:.75,redSweepY:.21};
 localToyChanged();localToyChanged();
 assert.equal(timers.size,1,'two toy ticks coalesce into a single relay frame');
 await fireTimers();
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.equal(messages.at(-1).payload.origin,controller.clientId);
 assert.equal(messages.at(-1).payload.role,'controller');
 assert.equal(messages.at(-1).payload.turnTimerProgress,.75);
 assert.equal(messages.at(-1).payload.redSweepY,.21);
 const beforeDuplicateToy=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,beforeDuplicateToy,'identical toy progress deduplicates');
 nextSendFails=true;
 localToyFrame.turnTimerProgress=.5;
 localToyChanged();await fireTimers();
 assert.match(controls.remoteStatus.textContent,/toy visual could not be delivered/i);
 const afterToySendFailure=messages.length;
 localToyChanged();await fireTimers();
 assert.equal(messages.length,afterToySendFailure+1,
  'failed ephemeral toy frames must be retryable');
 localToyFrame={activeToys:['lightLottery'],lotteryChoiceId:'pyramid-1',lotteryWinnerAge:.3};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.equal(messages.at(-1).payload.lotteryChoiceId,'pyramid-1');
 assert.equal(messages.at(-1).payload.lotteryWinnerAge,.3);
 assert.equal(typeof root.DilapidatedRemoteUI.notifyLocalRuntimeChanged,'function');
 localToyFrame={activeToys:['diceBubble'],diceFaces:{kinds:['d20','color'],results:[19,4]}};
 root.DilapidatedRemoteUI.notifyLocalRuntimeChanged();
 await fireTimers();
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.diceFaces)),
  {kinds:['d20','color'],results:[19,4]});
 localToyFrame={activeToys:[],effectOpacities:{'pyramid-1':.09},
  burstCenter:{x:60,y:75,xMm:60,yMm:75},burstProgress:.83};
 localToyChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.equal(messages.at(-1).payload.effectOpacities['pyramid-1'],.09);
 assert.equal(messages.at(-1).payload.burstCenter.y,75);
 assert.equal(messages.at(-1).payload.burstProgress,.83);
 const modernFirst={revision:2,rollSerial:3,selectedIds:['d20#1'],
  faces:{'d20#1':19},xFraction:.12,yFraction:.14,sizeScale:1};
 const modernSecond={revision:4,rollSerial:6,selectedIds:['color#1'],
  faces:{'color#1':1},xFraction:.78,yFraction:.14,sizeScale:1};
 localToyFrame={activeToys:['diceBubble','wireDie'],diceBubbleCount:2,
  diceFaces:{kinds:['d20'],results:[19]},
  dice:modernFirst,secondDice:modernSecond};
 root.DilapidatedRemoteUI.notifyLocalRuntimeChanged();
 await fireTimers();
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 const dualPacket=messages.at(-1).payload;
 assert.equal(dualPacket.diceBubbleCount,2);
 assert.deepEqual(JSON.parse(JSON.stringify(dualPacket.dice)),modernFirst);
 assert.deepEqual(JSON.parse(JSON.stringify(dualPacket.secondDice)),modernSecond);
 assert.deepEqual(JSON.parse(JSON.stringify(dualPacket.diceFaces)),
  {kinds:['d20'],results:[19]},
  'old compact dice receivers remain supported alongside both modern snapshots');
 const lastDiceCount=messages.length;
 root.DilapidatedRemoteUI.notifyLocalRuntimeChanged();
 await fireTimers();
 assert.equal(messages.length,lastDiceCount,'unchanged dice faces do not flood the relay');
 // Geometry-bearing toy frames must reach the modern receiver unchanged.
 localToyFrame={activeToys:['sideGuns'],
  sideGunAnglesDegrees:[45,135,315,225],sideGunAmmo:[4,5,5,5],
  projectiles:[{position:{xMm:20,yMm:20},velocity:{xMm:60,yMm:60},
   radiusMm:.8,ricochet:false,edgeHits:0,escaping:false}],
  impacts:[{position:{xMm:22,yMm:22},lifeSeconds:.5}]};
 localToyChanged();await fireTimers();
 const shotPacket=messages.at(-1).payload;
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.equal(shotPacket.projectiles.length,1);
 assert.equal(shotPacket.projectiles[0].radiusMm,.8);
 assert.equal(shotPacket.impacts[0].lifeSeconds,.5);
 assert.deepEqual(Array.from(shotPacket.sideGunAnglesDegrees),[45,135,315,225]);
 assert.deepEqual(Array.from(shotPacket.sideGunAmmo),[4,5,5,5]);
 localToyFrame={activeToys:[]};
 localToyChanged();await fireTimers();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload.activeToys)),[],
  'stopping toys sends an explicit clear frame');
 assert.equal(messages.at(-1).kind,'runtimeProposal');
 assert.equal(documentState.title,'Authoritative Display',
  'publishing toy frames does not modify board data');
 assert.equal(controls.remoteControllerControls.style.display,'block');
 assert.equal(controls.remoteAllowInput.disabled,false,'Controller commands unlock after seed');
  assert.equal(controls.remoteRippleOffSelected.disabled,false,
   'selected-marker removal unlocks with the authoritative Controller seed');
 controls.remoteAllowInput.onclick();
 await tick();
 assert.equal(messages.at(-1).kind,'controlCommand');
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload)),
  {command:'setDisplayInteractions',enabled:true});
 controller.callbacks.onApp('controlState',{role:'controller',control:{
  displayInteractionsEnabled:true,displayShapesVisible:false}});
 assert.match(controls.remoteAllowInput.textContent,/locked/,'ignore wrong-role acknowledgments');
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:true,displayShapesVisible:false,rippleLevels:{}}});
 assert.match(controls.remoteAllowInput.textContent,/enabled/);
 assert.match(controls.remoteShowShapes.textContent,/hidden/);
 // Malformed acknowledgements must not speculatively change controls.
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{'piece-1':99}}});
 assert.match(controls.remoteAllowInput.textContent,/enabled/,
  'reject an invalid ripple level and preserve the last acknowledged controls');
 assert.match(controls.remoteShowShapes.textContent,/hidden/);
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:[]}});
 assert.match(controls.remoteAllowInput.textContent,/enabled/,
  'reject array-valued ripple maps');
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:
   Object.fromEntries(Array.from({length:301},(_,i)=>['piece-'+i,1]))}});
 assert.match(controls.remoteAllowInput.textContent,/enabled/,
  'reject oversized ripple acknowledgements');
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{'piece-1':2}}});
 assert.match(controls.remoteAllowInput.textContent,/locked/,
  'accept a valid update after rejecting malformed acknowledgements');
 controller.callbacks.onApp('controlState',{role:'display',control:{
  displayInteractionsEnabled:true,displayShapesVisible:false,rippleLevels:{}}});
 controls.remoteShowShapes.onclick();await tick();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload)),
  {command:'setDisplayShapesVisible',visible:true});
 const beforeRipple=messages.length;
 controls.remoteRippleSelected.onclick();
 assert.equal(messages.length,beforeRipple,'no ripple command without a selected pyramid');
 assert.match(controls.remoteControlStatus.textContent,/Select a pyramid/);
 selected='pyramid-1';
 controls.remoteRippleSelected.onclick();await tick();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload)),
  {command:'setRipple',elementId:'pyramid-1',level:2},
  'normal Ripple must use modern wire value 2, not dim value 1');
 controls.remoteRippleDimSelected.onclick();await tick();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload)),
  {command:'setRipple',elementId:'pyramid-1',level:1},
  'dim Ripple must use modern wire value 1');
 controls.remoteRippleOffSelected.onclick();await tick();
 assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).payload)),
  {command:'setRipple',elementId:'pyramid-1',level:0},
  'remove selected must not clear every table ripple');
 controls.remoteClearRipples.onclick();await tick();
 assert.equal(messages.at(-1).payload.command,'clearRipples');
 selected=null;
 documentState.title='Edited by Controller';boardChanged();await fireTimers();
 assert.equal(messages.at(-1).kind,'proposal');
 assert.equal(messages.at(-1).payload.role,'controller');
 assert.equal(messages.at(-1).payload.state.title,'Edited by Controller');
 const afterControllerProposal=messages.length;
 controller.callbacks.onApp('state',{role:'display',state:{
  format:'lighthouse-board',version:4,title:'Confirmed by Display',elements:[],structures:[]}});
 assert.equal(documentState.title,'Confirmed by Display');
 boardChanged();await fireTimers();
 assert.equal(messages.length,afterControllerProposal,'acknowledged board state does not echo');
 // A delayed Display acknowledgement must not erase a newer Controller edit
 // while that edit is still coalescing or being transmitted.
 const acknowledgedState=JSON.parse(JSON.stringify(documentState));
 documentState.title='Controller edit not yet sent';boardChanged();
 const beforeStaleState=messages.length;
 controller.callbacks.onApp('state',{role:'display',state:acknowledgedState,
  control:{displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}}});
 assert.match(controls.remoteAllowInput.textContent,/locked/,
  'stale board echoes must still enforce current Display input restrictions');
 assert.equal(documentState.title,'Controller edit not yet sent',
  'a delayed Display state cannot erase the pending Controller gesture');
 assert.equal(messages.length,beforeStaleState,'pending gesture remains coalesced');
 await fireTimers();
 assert.equal(messages.at(-1).kind,'proposal');
 assert.equal(messages.at(-1).payload.state.title,'Controller edit not yet sent');
 const olderProposal=JSON.parse(JSON.stringify(documentState));
 documentState.title='Controller newer edit';boardChanged();await fireTimers();
 assert.equal(messages.at(-1).payload.state.title,'Controller newer edit');
 controller.callbacks.onApp('state',{role:'display',state:olderProposal});
 assert.equal(documentState.title,'Controller newer edit',
  'a late echo of the prior proposal must not roll back a later sent proposal');
 controller.callbacks.onApp('state',{role:'display',state:
  JSON.parse(JSON.stringify(documentState))});
 assert.equal(documentState.title,'Controller newer edit',
  'the current confirmed proposal is still accepted');
 controller.callbacks.onApp('state',{role:'display',state:{
  format:'lighthouse-board',version:4,title:'Fresh authoritative Display edit',
  elements:[],structures:[]}});
 assert.equal(documentState.title,'Fresh authoritative Display edit',
  'an independent Display update is accepted after local convergence');
 nextSendFails=true;documentState.title='Retry Controller edit';
 boardChanged();await fireTimers();
 assert.match(controls.remoteStatus.textContent,/could not send board state/);
 const afterFailure=messages.length;
 boardChanged();await fireTimers();
 assert.equal(messages.length,afterFailure+1,'failed Controller proposals must retry');
 const beforeWrongProposal=messages.length;
 controller.callbacks.onApp('proposal',{role:'controller',state:seed});
 assert.equal(messages.length,beforeWrongProposal,'Controllers ignore peer proposals');
 localToyFrame={activeToys:['turnTimer'],turnTimerProgress:.8};
 localToyChanged();assert.equal(timers.size,1);
 controller.callbacks.onApp('disconnect',{});
 assert.equal(timers.size,0,'disconnect cancels pending toy frame');
 assert.equal(remoteRuntime,null,'peer loss clears stale transient overlays');
 assert.equal(controls.remoteAllowInput.disabled,true,'peer loss locks table commands');
 assert.equal(remotePaired,true,'Controller remains safely locked after peer loss');
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 const afterDrop=messages.length;
 documentState.title='Unsafe offline edit';
 boardChanged();await fireTimers();
 assert.equal(messages.length,afterDrop,'Controller cannot publish without reseeding');
 localToyChanged();await fireTimers();
 assert.equal(messages.length,afterDrop,'unseeded Controller cannot publish toy frames');
 controller.callbacks.onStatus('paired');
 assert.equal(remoteControls.displayInteractionsEnabled,false);
 controller.callbacks.onApp('seed',{role:'display',state:seed});
 assert.equal(documentState.title,'Authoritative Display');
 assert.equal(remoteControls.displayInteractionsEnabled,true,'reconnection reseed unlocks editing');
 controller.callbacks.onApp('runtime',{origin:'display-peer',role:'display',
  activeToys:['turnTimer'],turnTimerProgress:.93,runtimeSerial:1});
 assert.equal(remoteRuntime.turnTimerProgress,.93,
  'reconnected peer starts a new runtime sequence');
 // Modern Lighthouse supports dynamic role switching. The lightweight
 // board must not continue as an unsynchronized second Controller or Display.
 controller.callbacks.onApp('role',{role:'display'});
 assert.equal(controller.disconnected,true,
  'a peer role transition must close the unsupported live session safely');
 assert.equal(remotePaired,false,'unsupported role swapping releases local input');
 assert.equal(root.DilapidatedRemoteUI.active(),false);
 assert.match(controls.remoteStatus.textContent,/Peer changed Remote roles/);
 assert.equal(documentState.title,'Authoritative Display',
  'the local board survives a peer role transition unchanged');
 assert.equal(controls.remoteControllerControls.style.display,'none');
 // Explicit reconnect remains possible after the safe role-transition stop.
 controls.remoteConnect.onclick();
 const reconnect=sessions.at(-1);
 reconnect.paired=true;reconnect.callbacks.onStatus('paired');
 assert.equal(remotePaired,true);
 assert.equal(remoteControls.displayInteractionsEnabled,false,
  'Controller must await a fresh Display seed after role-change reconnect');
 // Modern Lighthouse announces multiple Controllers using a dedicated
 // authenticated signal. Lightweight Remote cannot arbitrate that mode.
 const beforeMultipleBoard=JSON.stringify(documentState);
 reconnect.callbacks.onMulti();
 assert.equal(reconnect.disconnected,true,'a second Controller ends the existing session');
 assert.equal(remotePaired,false,'multiple-Controller mode releases the stale pairing');
 assert.equal(root.DilapidatedRemoteUI.active(),false);
 assert.equal(timers.size,0,'multiple-Controller stop clears seed and toy timers');
 assert.match(controls.remoteStatus.textContent,/Multiple Remote Controllers detected/);
 assert.equal(JSON.stringify(documentState),beforeMultipleBoard,
  'refusing multiple Controllers must not mutate the board');
 controls.remoteRole.value='display';
 controls.remoteConnect.onclick();
 const displayAfterMulti=sessions.at(-1);
 displayAfterMulti.paired=true;displayAfterMulti.callbacks.onStatus('paired');
 assert.equal(root.DilapidatedRemoteUI.active(),true);
 reconnect.callbacks.onMulti();
 assert.equal(root.DilapidatedRemoteUI.active(),true,
  'late multiple-controller callbacks from a retired session are ignored');
 displayAfterMulti.callbacks.onMulti();
 assert.equal(displayAfterMulti.disconnected,true,
  'an authoritative Display also refuses unsupported multiple-controller mode');
 assert.equal(remotePaired,false);
 assert.match(controls.remoteStatus.textContent,/Multiple Remote Controllers detected/);
 controls.remoteRole.value='controller';
 controls.remoteConnect.onclick();
 const finalReconnect=sessions.at(-1);
 finalReconnect.paired=true;finalReconnect.callbacks.onStatus('paired');
 controls.remoteDisconnect.onclick();
 assert.equal(remotePaired,false,'explicit disconnect releases Controller input');
 assert.equal(finalReconnect.disconnected,true);
 assert.equal(timers.size,0,'manual disconnect cancels pending seed requests');
 console.log('Dilapidated Remote roles: persistent seed requests, multiple-Controller fail-closed, resilient board delivery and safe role transitions passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
