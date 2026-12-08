/* Experimental encrypted Remote Table Display for Dilapidated Lighthouse.
 * Deliberately only a Table Display: controllers use modern Lighthouse.
 * Board edits remain in local storage and support Undo. This does not yet
 * synchronize toys, ripple controls, WebRTC or full modern feature parity.
 * Never stores pairing codes in localStorage.
 */
(function(root){
 'use strict';
 var board=root.DilapidatedRemoteBoard,remote=root.DilapidatedRemoteSession;
 var status=document.getElementById('remoteStatus'),
  button=document.getElementById('remoteConnect'),
  stop=document.getElementById('remoteDisconnect'),
  input=document.getElementById('remoteCode');
 if(!board||!remote||!status||!button||!stop||!input)return;
 var active=null,scheduled=null,lastSent=null;
 function notice(message){status.textContent=message;}
 function cancelPublish(){
  if(scheduled!==null){clearTimeout(scheduled);scheduled=null;}
 }
 function outbound(kind){
  var session=active;
  if(!session||!session.connected())return;
  var state=board.exportState(),snapshot=JSON.stringify(state);
  if(kind==='state'&&snapshot===lastSent)return;
  var metrics=board.dimensions();
  var payload={
   role:'display',origin:session.clientId,state:state,
   selectedId:board.selectedId(),
   widthMm:metrics.widthMm,heightMm:metrics.heightMm,
   pixelsPerMm:metrics.pixelsPerMm,
   control:board.controlState()
  };
  session.sendApp(kind,payload).then(function(sent){
   if(active!==session)return;
   if(sent)lastSent=snapshot;
   else notice('Remote could not send board state. Check connection.');
  },function(){if(active===session)notice('Remote board delivery failed.');});
 }
 function changed(){
  if(!active||!active.connected())return;
  if(scheduled!==null)return;
  scheduled=setTimeout(function(){
   scheduled=null;outbound('state');
  },80);
 }
 function clearSession(){
  cancelPublish();lastSent=null;
  board.setRemotePaired(false);
  var old=active;active=null;
  if(old){
   // Relay the modern protocol's authenticated bye before closing the socket.
   // Close still happens if the notification cannot be delivered.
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
  input.value=code;
  notice('Deriving encrypted pairing key...');
  var session;
  try{
   session=remote.create(code,'display',{
    onStatus:function(value){
     if(active!==session)return;
     if(value!=='paired')board.setRemotePaired(false);
     if(value==='paired'){
      board.setRemotePaired(true);
      notice('Remote paired. This tablet is the Table Display.');
      lastSent=null;outbound('seed');
     }else if(value==='waiting')notice('Connected to encrypted relay. Waiting for Controller...');
     else if(value==='connecting'||value==='handshaking')
      notice('Connecting to encrypted relay...');
     else if(value==='closed')notice('Remote disconnected.');
     else notice('Remote: '+value+'. Retry or disconnect if needed.');
    },
    onError:function(error){
     if(active===session)notice('Encrypted Remote unavailable: '+String(error.message||error));
    },
    onApp:function(kind,payload){
     if(active!==session)return;
     if(kind==='hello'&&payload.role==='controller'){
      lastSent=null;outbound('seed');
     }else if(kind==='proposal'&&payload.role==='controller'){
      if(!board.applyProposal(payload.state)){
       notice('Remote proposal rejected (unsupported or invalid board).');return;
      }
      lastSent=null;outbound('state');
     }else if(kind==='controlCommand'){
      if(board.applyControlCommand(payload))
       session.sendApp('controlState',{control:board.controlState()});
     }else if(kind==='disconnect'){
      board.setRemotePaired(false);
      notice('Controller disconnected. Waiting for another Controller...');
     }
    }
   });
  }catch(e){notice('Could not start Remote: '+String(e.message||e));return;}
  active=session;
 }
 button.onclick=connect;
 stop.onclick=function(){clearSession();notice('Remote disconnected.');};
 board.onChange(changed);
 if(!root.DilapidatedRemoteWire||!root.DilapidatedRemoteWire.supported())
  notice('Remote requires browser Web Crypto. Older Safari may not support it.');
 root.DilapidatedRemoteUI={
  disconnect:function(){stop.onclick();},
  active:function(){return !!active&&active.connected();}
 };
})(typeof window!=='undefined'?window:this);
