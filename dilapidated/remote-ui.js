/* Experimental encrypted Remote Table Display and Controller for the lightweight board.
 * The Table Display owns authoritative board data. A Controller must receive
 * a valid seed before it may edit and propose changes to that board.
 * Transport is encrypted and relay-only; Timer/Red Sweep and lightweight
 * Light Lottery and read-only lightweight Dice Bubble visuals can be mirrored.
 * Both lightweight roles can project local toy visuals to the other role;
 * board authority stays exclusively with the Table Display. Full modern
 * runtime authority remains pending.
 * Pairing codes are not stored in localStorage.
 */
(function(root){
 'use strict';
 var board=root.DilapidatedRemoteBoard,remote=root.DilapidatedRemoteSession;
 var status=document.getElementById('remoteStatus'),
  button=document.getElementById('remoteConnect'),
  stop=document.getElementById('remoteDisconnect'),
  input=document.getElementById('remoteCode'),
  roleInput=document.getElementById('remoteRole');
 if(!board||!remote||!status||!button||!stop||!input||!roleInput)return;
 var active=null,role='display',seeded=false,scheduled=null,lastSent=null,
  boardDeliveryGeneration=0,boardDeliveryAttempt=0,boardDeliveryFailures=0,
  controllerSeedTimer=null,scheduledRuntime=null,lastRuntimeSent=null,lastRuntimeAttempted=null,
  runtimeInFlight=false,runtimeFailures=0,
  runtimeGeneration=0,runtimePublishSerial=0,runtimeAttempt=0,
  lastPeerRuntimeSerial=null,
  controllerPendingSnapshot=null,controllerRecentProposals=[],
  controllerProposalChars=0,maxControllerProposalChars=262144;
 var commandBox=document.getElementById('remoteControllerControls');
 var allowInput=document.getElementById('remoteAllowInput');
 var showShapes=document.getElementById('remoteShowShapes');
 var rippleNormal=document.getElementById('remoteRippleSelected');
 var rippleDim=document.getElementById('remoteRippleDimSelected');
 var rippleOff=document.getElementById('remoteRippleOffSelected');
 var clearRipples=document.getElementById('remoteClearRipples');
 var commandStatus=document.getElementById('remoteControlStatus');
 var viewControl={displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}};
 // Master rule choice is local to this device. The Controller's secret must
 // never appear in an encrypted board message, and Display proposals must not
 // silently wipe an independently chosen local secret.
 function stateForWire(){
  var state=board.exportState();
  if(state.tableData){
   delete state.tableData.zendoRuleIndex;
   delete state.tableData.zendoRuleVisible;
  }
  return state;
 }
 function preserveLocalMasterRule(incoming){
  if(!incoming||typeof incoming!=='object')return incoming;
  var state=JSON.parse(JSON.stringify(incoming));
  if(!state.tableData||Object.prototype.toString.call(state.tableData)!=='[object Object]')
   state.tableData={};
  var local=board.exportState().tableData||{};
  delete state.tableData.zendoRuleIndex;
  delete state.tableData.zendoRuleVisible;
  if(Object.prototype.hasOwnProperty.call(local,'zendoRuleIndex'))
   state.tableData.zendoRuleIndex=local.zendoRuleIndex;
  if(Object.prototype.hasOwnProperty.call(local,'zendoRuleVisible'))
   state.tableData.zendoRuleVisible=local.zendoRuleVisible;
  return state;
 }
 function resetViewControl(){
  viewControl={displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}};
 }
 function syncViewControl(value){
  if(!value||Object.prototype.toString.call(value)!=='[object Object]'||
     typeof value.displayInteractionsEnabled!=='boolean'||
     typeof value.displayShapesVisible!=='boolean')return false;
  // Never trust a ControlState acknowledgement merely because the packet
  // decrypted. Invalid or oversized ripple dictionaries must not be stored.
  var raw=value.rippleLevels,levels=Object.create(null),keys=[],i,key;
  if(raw!==undefined&&raw!==null){
   if(Object.prototype.toString.call(raw)!=='[object Object]')return false;
   keys=Object.keys(raw);
   if(keys.length>300)return false;
   for(i=0;i<keys.length;i++){
    key=keys[i];
    if(!key||key.length>128||(raw[key]!==1&&raw[key]!==2))return false;
    levels[key]=raw[key];
   }
  }
  viewControl={
   displayInteractionsEnabled:value.displayInteractionsEnabled,
   displayShapesVisible:value.displayShapesVisible,
   rippleLevels:levels
  };
  showCommandControls();
  return true;
 }
 function showCommandControls(){
  if(!commandBox)return;
  var visible=role==='controller'&&!!active;
  commandBox.style.display=visible?'block':'none';
  var ready=visible&&seeded&&active.connected();
  var buttons=[allowInput,showShapes,rippleNormal,rippleDim,rippleOff,clearRipples];
  for(var i=0;i<buttons.length;i++)if(buttons[i])buttons[i].disabled=!ready;
  if(allowInput)allowInput.textContent='Table input: '+
   (viewControl.displayInteractionsEnabled?'enabled':'locked');
  if(showShapes)showShapes.textContent='Table pyramids: '+
   (viewControl.displayShapesVisible?'visible':'hidden');
  if(commandStatus)commandStatus.textContent=ready?
   'Select a pyramid on this Controller to target a ripple.':
   'Display controls unlock after an authoritative board seed.';
 }
 function sendControlCommand(command){
  if(role!=='controller'||!active||!active.connected()||!seeded){
   notice('Connect as Controller and receive the Display board first.');return;
  }
  var session=active;
  session.sendApp('controlCommand',command).then(function(sent){
   if(active===session&&!sent)notice('Remote display command was not delivered.');
  },function(){if(active===session)notice('Remote display command failed.');});
 }
 if(allowInput)allowInput.onclick=function(){
  sendControlCommand({command:'setDisplayInteractions',
   enabled:!viewControl.displayInteractionsEnabled});
 };
 if(showShapes)showShapes.onclick=function(){
  sendControlCommand({command:'setDisplayShapesVisible',
   visible:!viewControl.displayShapesVisible});
 };
 function selectedRipple(level){
  var id=board.selectedId();
  if(typeof id!=='string'||!id){
   if(commandStatus)commandStatus.textContent='Select a pyramid on the Controller board first.';
   return;
  }
  sendControlCommand({command:'setRipple',elementId:id,level:level});
 }
 // Modern Lighthouse's RemoteRippleLevel wire values are normal=2,
 // dim=1, and 0 removes only the selected pyramid's marker.
 if(rippleNormal)rippleNormal.onclick=function(){selectedRipple(2);};
 if(rippleDim)rippleDim.onclick=function(){selectedRipple(1);};
 if(rippleOff)rippleOff.onclick=function(){selectedRipple(0);};
 if(clearRipples)clearRipples.onclick=function(){sendControlCommand({command:'clearRipples'});};
 function notice(message){status.textContent=message;}
 // MQTT relay application packets are sent at most once. Pairing may succeed
 // while its initial board seed is lost. Keep requesting it until a valid
 // authoritative Display board arrives; do not unlock editing prematurely.
 function cancelSeedRequest(){
  if(controllerSeedTimer!==null){clearTimeout(controllerSeedTimer);controllerSeedTimer=null;}
 }
 function requestControllerSeed(session){
  if(active!==session||role!=='controller'||seeded||!session.connected())return;
  cancelSeedRequest();
  session.sendApp('hello',{role:'controller',creator:false}).then(null,function(){
   if(active===session&&!seeded)notice('Waiting for Display board; retrying seed request...');
  });
  controllerSeedTimer=setTimeout(function(){
   controllerSeedTimer=null;requestControllerSeed(session);
  },2500);
 }
 // Board sends are asynchronous. An older success must not mark a newer
 // board as delivered, particularly across a Controller reseed or peer loss.
 // Preserve a bounded history of Controller proposals. Both lightweight and
 // modern Display state packets omit proposal identifiers, so a late echo
 // of an older proposal must not roll back a newer local edit.
 function resetControllerReconciliation(){
  controllerPendingSnapshot=null;controllerRecentProposals=[];controllerProposalChars=0;
 }
 function rememberControllerProposal(snapshot){
  // Historical Safari can run out of memory on long sessions. Limit both
  // history length and actual retained UTF-16 characters, not just entries.
  if(snapshot.length>maxControllerProposalChars){
   controllerRecentProposals=[];controllerProposalChars=0;return;
  }
  if(controllerRecentProposals[controllerRecentProposals.length-1]===snapshot)return;
  while(controllerRecentProposals.length>=16||
        controllerProposalChars+snapshot.length>maxControllerProposalChars){
   controllerProposalChars-=controllerRecentProposals.shift().length;
  }
  controllerRecentProposals.push(snapshot);controllerProposalChars+=snapshot.length;
 }
 function controllerStateWouldRollback(state){
  var incoming=JSON.stringify(state),current=JSON.stringify(stateForWire());
  if(incoming===current)return false;
  // A board gesture has not reached (or finished reaching) the Display yet.
  // Preserve it and let the already scheduled/in-flight proposal complete.
  if(controllerPendingSnapshot===current&&current!==lastSent)return true;
  // Two proposals may be encrypted or relayed in order, but acknowledgements
  // can arrive after newer local gestures. Do not apply obsolete known echoes.
  var previous=controllerRecentProposals.lastIndexOf(incoming);
  return previous!==-1&&previous<controllerRecentProposals.length-1;
 }
 function resetBoardDelivery(){
  boardDeliveryGeneration++;boardDeliveryAttempt=0;boardDeliveryFailures=0;lastSent=null;
  if(scheduled!==null){clearTimeout(scheduled);scheduled=null;}
 }
 // An isolated failed New, Undo or gesture must recover even if nothing
 // else changes on the board. Retries always snapshot the *current* board.
 function retryBoardDelivery(kind){
  if(!active||!active.connected()||(role==='controller'&&!seeded)||
     scheduled!==null)return;
  boardDeliveryFailures=Math.min(boardDeliveryFailures+1,5);
  var generation=boardDeliveryGeneration;
  scheduled=setTimeout(function(){
   scheduled=null;
   if(generation===boardDeliveryGeneration)outbound(kind);
  },Math.min(3000,180*Math.pow(2,boardDeliveryFailures)));
 }
 // New peer or new pairing epoch: discard old receive and publish watermarks.
 function resetRuntimeOrder(){
  runtimeGeneration++;runtimePublishSerial=0;
  lastPeerRuntimeSerial=null;lastRuntimeSent=null;
  lastRuntimeAttempted=null;runtimeInFlight=false;runtimeFailures=0;
 }
 // Frames sent by a lightweight peer carry a monotonically increasing serial.
 // Modern peers omit it: preserve their existing protocol behavior.
 function applyOrderedRuntime(payload){
  if(!payload||!board.applyRuntime)return false;
  var serial=payload.runtimeSerial;
  if(serial!==undefined){
   if(typeof serial!=='number'||!isFinite(serial)||serial<1||
      serial>2147483647||Math.floor(serial)!==serial||
      lastPeerRuntimeSerial!==null&&serial<=lastPeerRuntimeSerial)return false;
  }
  if(!board.applyRuntime(payload))return false;
  if(serial!==undefined)lastPeerRuntimeSerial=serial;
  return true;
 }
 // A stopped toy needs a final clear even when the previously acknowledged
 // empty frame matches: an intervening active frame may still be in flight.
 function scheduleRuntimeRetry(){
  if(!active||!active.connected()||(role==='controller'&&!seeded)||
     scheduledRuntime!==null)return;
  runtimeFailures=Math.min(runtimeFailures+1,5);
  scheduledRuntime=setTimeout(function(){scheduledRuntime=null;outboundRuntime();},
   Math.min(3000,180*Math.pow(2,runtimeFailures)));
 }
 function cancelPublish(){
  if(scheduled!==null){clearTimeout(scheduled);scheduled=null;}
  if(scheduledRuntime!==null){clearTimeout(scheduledRuntime);scheduledRuntime=null;}
 }
 function outbound(kind){
  var session=active;
  if(!session||!session.connected()||(role==='controller'&&!seeded))return;
  var state=stateForWire(),snapshot=JSON.stringify(state);
  if((kind==='state'||kind==='proposal')&&snapshot===lastSent)return;
  if(role==='controller'&&kind==='proposal')rememberControllerProposal(snapshot);
  var generation=boardDeliveryGeneration,attempt=++boardDeliveryAttempt;
  var payload={
   role:role,origin:session.clientId,state:state,
   selectedId:board.selectedId()
  };
  if(role==='display'){
   var metrics=board.dimensions();
   payload.widthMm=metrics.widthMm;
   payload.heightMm=metrics.heightMm;
   payload.pixelsPerMm=metrics.pixelsPerMm;
   payload.control=board.controlState();
  }
  session.sendApp(kind,payload).then(function(sent){
   if(active!==session||generation!==boardDeliveryGeneration||
      attempt!==boardDeliveryAttempt)return;
   if(sent){lastSent=snapshot;boardDeliveryFailures=0;}
   else{
    notice('Remote could not send board state. Check connection.');
    retryBoardDelivery(kind);
   }
  },function(){
   if(active===session&&generation===boardDeliveryGeneration&&
      attempt===boardDeliveryAttempt){
    notice('Remote board delivery failed.');
    retryBoardDelivery(kind);
   }
  });
 }
 // Both roles can publish their own local toy visuals. Only Controllers
 // propose board changes; Display runtime updates are read-only messages,
 // independent of the authoritative board. Coalesce ticks to avoid flooding
 // the encrypted relay and older Safari repaint pipeline.
 function outboundRuntime(){
  var session=active;
  if(!session||!session.connected()||(role==='controller'&&!seeded)||
     !board.localRuntimeState)return;
  var frame=board.localRuntimeState();
  if(!frame||Object.prototype.toString.call(frame.activeToys)!=='[object Array]')return;
  var snapshot=JSON.stringify(frame),generation=runtimeGeneration;
  if(snapshot===lastRuntimeAttempted&&
     (runtimeInFlight||snapshot===lastRuntimeSent))return;
  var attempt=++runtimeAttempt;
  lastRuntimeAttempted=snapshot;runtimeInFlight=true;
  var payload={role:role,origin:session.clientId,
   activeToys:frame.activeToys,runtimeSerial:++runtimePublishSerial};
  if(frame.turnTimerProgress!==undefined)payload.turnTimerProgress=frame.turnTimerProgress;
  if(frame.redSweepY!==undefined)payload.redSweepY=frame.redSweepY;
  if(frame.lotteryChoiceId!==undefined)payload.lotteryChoiceId=frame.lotteryChoiceId;
  if(frame.lotteryWinnerAge!==undefined)payload.lotteryWinnerAge=frame.lotteryWinnerAge;
  if(frame.hotPotatoChoiceId!==undefined)payload.hotPotatoChoiceId=frame.hotPotatoChoiceId;
  if(frame.hotPotatoPreviousId!==undefined)payload.hotPotatoPreviousId=frame.hotPotatoPreviousId;
  if(frame.constellationElementIds!==undefined)payload.constellationElementIds=frame.constellationElementIds;
   // Publish the actual Flutter-compatible spatial runtime, not merely
   // legacy toy flags. Painting in modern Lighthouse consumes these fields.
   if(frame.effectOpacities!==undefined)payload.effectOpacities=frame.effectOpacities;
   if(frame.burstCenter!==undefined)payload.burstCenter=frame.burstCenter;
   if(frame.burstProgress!==undefined)payload.burstProgress=frame.burstProgress;
   if(frame.ghostTrailActive!==undefined)payload.ghostTrailActive=frame.ghostTrailActive;
   if(frame.ghostTrailsModern!==undefined)
    payload.ghostTrails=frame.ghostTrailsModern;
   else if(frame.ghostTrails!==undefined)payload.ghostTrails=frame.ghostTrails;
  if(frame.diceFaces!==undefined)payload.diceFaces=frame.diceFaces;
  // Retain legacy compact dice for old peers, but also send the actual
  // modern first/second snapshots so paired editions can show both windows.
  if(frame.diceBubbleCount!==undefined)payload.diceBubbleCount=frame.diceBubbleCount;
  if(frame.dice!==undefined)payload.dice=frame.dice;
  if(frame.secondDice!==undefined)payload.secondDice=frame.secondDice;
  if(frame.roundedTriangleTips!==undefined)payload.roundedTriangleTips=frame.roundedTriangleTips;
  if(frame.radarAngleDegrees!==undefined)payload.radarAngleDegrees=frame.radarAngleDegrees;
  if(frame.heartbeatOddId!==undefined)payload.heartbeatOddId=frame.heartbeatOddId;
  if(frame.heartbeatElapsedMs!==undefined)payload.heartbeatElapsedMs=frame.heartbeatElapsedMs;
  if(frame.eventZoneCenter!==undefined)payload.eventZoneCenter=frame.eventZoneCenter;
  if(frame.eventZoneRadiusMm!==undefined)payload.eventZoneRadiusMm=frame.eventZoneRadiusMm;
  if(frame.eventZoneProgress!==undefined)payload.eventZoneProgress=frame.eventZoneProgress;
  if(frame.eventZoneDismiss!==undefined)payload.eventZoneDismiss=frame.eventZoneDismiss;
  if(frame.projectiles!==undefined)payload.projectiles=frame.projectiles;
  if(frame.impacts!==undefined)payload.impacts=frame.impacts;
  if(frame.sideGunAnglesDegrees!==undefined)payload.sideGunAnglesDegrees=frame.sideGunAnglesDegrees;
  if(frame.sideGunAmmo!==undefined)payload.sideGunAmmo=frame.sideGunAmmo;
  session.sendApp(role==='controller'?'runtimeProposal':'runtime',payload).then(function(sent){
   if(active!==session||generation!==runtimeGeneration||attempt!==runtimeAttempt)return;
   runtimeInFlight=false;
   if(sent){lastRuntimeSent=snapshot;runtimeFailures=0;}
   else{notice('Remote toy visual could not be delivered.');scheduleRuntimeRetry();}
  },function(){
   if(active===session&&generation===runtimeGeneration&&attempt===runtimeAttempt)
    {runtimeInFlight=false;
     notice('Remote toy visual delivery failed.');scheduleRuntimeRetry();}
  });
 }
 function runtimeChanged(){
  if(!active||!active.connected()||(role==='controller'&&!seeded)||
     scheduledRuntime!==null)return;
  scheduledRuntime=setTimeout(function(){
   scheduledRuntime=null;outboundRuntime();
  },180);
 }
 function changed(){
  if(!active||!active.connected()||(role==='controller'&&!seeded))return;
  if(role==='controller')controllerPendingSnapshot=JSON.stringify(stateForWire());
  if(scheduled!==null)return;
  scheduled=setTimeout(function(){
   scheduled=null;outbound(role==='display'?'state':'proposal');
  },80);
 }
 function clearSession(){
  cancelSeedRequest();cancelPublish();resetBoardDelivery();resetRuntimeOrder();resetControllerReconciliation();seeded=false;resetViewControl();
  if(board.clearRemoteRuntime)board.clearRemoteRuntime();
  board.setRemotePaired(false);
  var old=active;active=null;showCommandControls();
  if(old){
   // Publish authenticated bye before closing the socket, if possible.
   try{
    var pending=old.disconnect();
    if(pending&&typeof pending.then==='function')
     pending.then(null,function(){old.close();});
   }catch(e){old.close();}
  }
 }
 function connect(){
  clearSession();
  if(!root.DilapidatedRemoteWire||!root.DilapidatedRemoteWire.supported()){
   notice('Encrypted Remote needs Web Crypto (PBKDF2 and AES-GCM), unavailable in this browser.');return;
  }
  var code=root.DilapidatedRemoteWire.normalizeCode(input.value);
  if(code.length!==6){notice('Enter a six-character pairing code.');return;}
  role=roleInput.value;
  if(role!=='display'&&role!=='controller'){notice('Select a valid Remote role.');return;}
  input.value=code;
  // A Controller must not modify its local board while waiting for a seed,
  // including during pairing and temporary relay disconnections.
  if(role==='controller')board.setRemotePaired(true,'controller',false);
  notice('Deriving encrypted pairing key...');
  var session;
  try{
   session=remote.create(code,role,{
    onStatus:function(value){
     if(active!==session)return;
     if(value!=='paired'){
      cancelSeedRequest();seeded=false;cancelPublish();resetBoardDelivery();resetRuntimeOrder();resetControllerReconciliation();resetViewControl();
      if(board.clearRemoteRuntime)board.clearRemoteRuntime();
      board.setRemotePaired(role==='controller','controller',false);
     }
     if(value==='paired'){
      cancelSeedRequest();resetRuntimeOrder();resetBoardDelivery();resetControllerReconciliation();
      seeded=role==='display';
      board.setRemotePaired(true,role,false);
      if(role==='display'){
       notice('Remote paired. This tablet is the Table Display.');
       outbound('seed');
       runtimeChanged();
      }else{
       notice('Remote paired. Waiting for the Table Display board...');
       // A lost initial seed must be requested again without user input.
       requestControllerSeed(session);
      }
     }else if(value==='waiting')notice('Connected to encrypted relay. Waiting for peer...');
     else if(value==='connecting'||value==='handshaking')
      notice('Connecting to encrypted relay...');
     else if(value==='closed')notice('Remote disconnected.');
     else notice('Remote: '+value+'. Retry or disconnect if needed.');
     showCommandControls();
    },
    onError:function(error){
     if(active===session)notice('Encrypted Remote unavailable: '+String(error.message||error)+
      '. Disconnect Remote to edit locally.');
    },
    onMulti:function(){
     if(active!==session)return;
     // The modern edition can advertise multiple Controllers; this edition
     // cannot safely arbitrate simultaneous authoritative board proposals.
     // End the authenticated session instead of silently keeping stale locks.
     clearSession();
     notice('Multiple Remote Controllers detected. Lightweight Remote supports one Controller per session. Reconnect using a new pairing code.');
    },
    onApp:function(kind,payload){
     if(active!==session)return;
     // Modern Lighthouse can change Remote roles mid-session. The
     // lightweight edition cannot negotiate a safe authoritative handoff.
     // Fail closed instead of allowing two Controllers or two Displays to
     // edit independently under the same pairing code.
     if(kind==='role'&&(payload.role==='display'||payload.role==='controller')){
      clearSession();
      notice('Peer changed Remote roles. Disconnect and reconnect with opposite roles. Local board preserved.');
      return;
     }
     if(role==='display'){
      if(kind==='hello'&&payload.role==='controller'){
       resetBoardDelivery();outbound('seed');
      }else if(kind==='proposal'&&payload.role==='controller'){
       if(!board.applyProposal(preserveLocalMasterRule(payload.state))){
        notice('Remote proposal rejected (unsupported or invalid board).');return;
       }
       resetBoardDelivery();outbound('state');
      }else if(kind==='controlCommand'){
       if(board.applyControlCommand(payload))
        session.sendApp('controlState',{role:'display',control:board.controlState()});
      }else if(kind==='runtimeProposal'&&board.applyRuntime){
       // Modern Controller publishes ephemeral toy frames separately from
       // board state. Mirror only supported visuals without modifying saves.
       if(applyOrderedRuntime(payload))session.sendApp('runtime',payload);
      }
     }else if(role==='controller'){
      if((kind==='seed'||kind==='state')&&payload.role==='display'){
       // A delayed acknowledgement cannot establish authority after a socket
       // drop. Await a new Display seed before unlocking Controller edits.
       if(kind==='state'&&!seeded)return;
       // Extra responses to earlier hello retries must not overwrite
       // edits made after the first authoritative seed was accepted.
       if(kind==='seed'&&seeded)return;
       if(kind==='state'&&controllerStateWouldRollback(payload.state)){
        // Preserve Display control restrictions even if its board echo is old.
        syncViewControl(payload.control);
        // Do not destroy a newer Controller gesture or its pending delivery.
        return;
       }
       if(!board.applyProposal(preserveLocalMasterRule(payload.state),kind)){
        notice('Remote board rejected (unsupported or invalid board).');return;
       }
       seeded=true;cancelSeedRequest();
       resetBoardDelivery();controllerPendingSnapshot=null;syncViewControl(payload.control);
       board.setRemotePaired(true,'controller',true);
       showCommandControls();
       lastSent=JSON.stringify(stateForWire());
       notice('Controller connected. Changes and timer/sweep visuals are sent to the Table Display.');
       runtimeChanged();
      }else if(kind==='controlState'&&payload.role==='display'){
       syncViewControl(payload.control);
      }else if(kind==='runtime'&&seeded&&board.applyRuntime){
       // An echoed frame originating here must not supersede the Display.
       if(payload.origin!==session.clientId)applyOrderedRuntime(payload);
      }else if(kind==='hello'&&payload.role==='display'&&!seeded){
       requestControllerSeed(session);
      }
     }
     if(kind==='disconnect'){
      cancelSeedRequest();seeded=false;cancelPublish();resetBoardDelivery();resetRuntimeOrder();resetControllerReconciliation();resetViewControl();
      if(board.clearRemoteRuntime)board.clearRemoteRuntime();
      board.setRemotePaired(role==='controller','controller',false);
      notice(role==='controller'
       ?'Display disconnected. Controller editing paused until a new seed. Disconnect Remote to edit locally.'
       :'Peer disconnected. Waiting for a new peer...');
      showCommandControls();
     }
    }
   });
  }catch(e){
   board.setRemotePaired(false);
   notice('Could not start Remote: '+String(e.message||e));return;
  }
  active=session;showCommandControls();
 }
 button.onclick=connect;
 stop.onclick=function(){clearSession();notice('Remote disconnected.');};
 board.onChange(changed);
 if(board.onRuntimeChange)board.onRuntimeChange(runtimeChanged);
 if(!root.DilapidatedRemoteWire||!root.DilapidatedRemoteWire.supported())
  notice('Remote requires browser Web Crypto. Older Safari may not support it.');
 root.DilapidatedRemoteUI={
  disconnect:function(){stop.onclick();},
  active:function(){return !!active&&active.connected();},
  notifyLocalRuntimeChanged:runtimeChanged
 };
})(typeof window!=='undefined'?window:this);
