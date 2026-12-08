/* Experimental encrypted Remote Table Display and Controller for the lightweight board.
 * The Table Display owns authoritative board data. A Controller must receive
 * a valid seed before it may edit and propose changes to that board.
 * Transport is encrypted and relay-only; toy runtime is not yet synchronized.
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
 var active=null,role='display',seeded=false,scheduled=null,lastSent=null;
 function notice(message){status.textContent=message;}
 function cancelPublish(){
  if(scheduled!==null){clearTimeout(scheduled);scheduled=null;}
 }
 function outbound(kind){
  var session=active;
  if(!session||!session.connected()||(role==='controller'&&!seeded))return;
  var state=board.exportState(),snapshot=JSON.stringify(state);
  if((kind==='state'||kind==='proposal')&&snapshot===lastSent)return;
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
   if(active!==session)return;
   if(sent)lastSent=snapshot;
   else notice('Remote could not send board state. Check connection.');
  },function(){if(active===session)notice('Remote board delivery failed.');});
 }
 function changed(){
  if(!active||!active.connected()||(role==='controller'&&!seeded))return;
  if(scheduled!==null)return;
  scheduled=setTimeout(function(){
   scheduled=null;outbound(role==='display'?'state':'proposal');
  },80);
 }
 function clearSession(){
  cancelPublish();lastSent=null;seeded=false;
  board.setRemotePaired(false);
  var old=active;active=null;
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
      seeded=false;cancelPublish();lastSent=null;
      board.setRemotePaired(role==='controller','controller',false);
     }
     if(value==='paired'){
      seeded=role==='display';
      board.setRemotePaired(true,role,false);
      lastSent=null;
      if(role==='display'){
       notice('Remote paired. This tablet is the Table Display.');
       outbound('seed');
      }else{
       notice('Remote paired. Waiting for the Table Display board...');
       // The modern Display responds to Controller hello with its seed.
       session.sendApp('hello',{role:'controller',creator:false});
      }
     }else if(value==='waiting')notice('Connected to encrypted relay. Waiting for peer...');
     else if(value==='connecting'||value==='handshaking')
      notice('Connecting to encrypted relay...');
     else if(value==='closed')notice('Remote disconnected.');
     else notice('Remote: '+value+'. Retry or disconnect if needed.');
    },
    onError:function(error){
     if(active===session)notice('Encrypted Remote unavailable: '+String(error.message||error)+
      '. Disconnect Remote to edit locally.');
    },
    onApp:function(kind,payload){
     if(active!==session)return;
     if(role==='display'){
      if(kind==='hello'&&payload.role==='controller'){
       lastSent=null;outbound('seed');
      }else if(kind==='proposal'&&payload.role==='controller'){
       if(!board.applyProposal(payload.state)){
        notice('Remote proposal rejected (unsupported or invalid board).');return;
       }
       lastSent=null;outbound('state');
      }else if(kind==='controlCommand'){
       if(board.applyControlCommand(payload))
        session.sendApp('controlState',{role:'display',control:board.controlState()});
      }
     }else if(role==='controller'){
      if((kind==='seed'||kind==='state')&&payload.role==='display'){
       if(!board.applyProposal(payload.state,kind)){
        notice('Remote board rejected (unsupported or invalid board).');return;
       }
       seeded=true;
       board.setRemotePaired(true,'controller',true);
       lastSent=JSON.stringify(board.exportState());
       notice('Controller connected. Changes are sent to the Table Display.');
      }else if(kind==='hello'&&payload.role==='display'&&!seeded){
       session.sendApp('hello',{role:'controller',creator:false});
      }
     }
     if(kind==='disconnect'){
      seeded=false;cancelPublish();lastSent=null;
      board.setRemotePaired(role==='controller','controller',false);
      notice(role==='controller'
       ?'Display disconnected. Controller editing paused until a new seed. Disconnect Remote to edit locally.'
       :'Peer disconnected. Waiting for a new peer...');
     }
    }
   });
  }catch(e){
   board.setRemotePaired(false);
   notice('Could not start Remote: '+String(e.message||e));return;
  }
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
