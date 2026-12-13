/* Encrypted Remote pairing and application messages for the lightweight board.
 * Uses the same relay protocol as modern Lighthouse, with a relay-only
 * transport. This module does not read board data or modify application UI.
 * The caller must explicitly install its own state/interaction handling.
 */
(function(root){
 'use strict';
 function randomToken(){
  if(!root.crypto||!root.crypto.getRandomValues)throw Error('Cryptographic random values unavailable.');
  var bytes=new Uint8Array(9),hex='';
  root.crypto.getRandomValues(bytes);
  for(var i=0;i<bytes.length;i++)hex+=('0'+bytes[i].toString(16)).slice(-2);
  return hex;
 }
 function create(code,role,callbacks){
  if(role!=='display'&&role!=='controller')throw Error('Remote role must be display or controller.');
  callbacks=callbacks||{};
  var wire=root.DilapidatedRemoteWire,relayModule=root.DilapidatedRemoteRelay;
  if(!wire||!relayModule)throw Error('Encrypted Remote modules unavailable.');
  if(!wire.supported())throw Error('This browser lacks Web Crypto for encrypted Remote.');
  var closed=false,peer=false,peerId=null,ready=false,transport=null,secret=null,retry=null,announcer=null,
   clientId=randomToken(),sequence=0,receiving=Promise.resolve(),sending=Promise.resolve(),
   transportGeneration=0,
   highestBySender=Object.create(null),retryCount=0,phase='deriving',
   queuedDecrypts=0,queuedCipherBytes=0,queuedSeals=0,queuedPlainBytes=0;
  // Relay buffering alone does not limit Web Crypto's asynchronous work.
  // Older Safari may suspend encryption/decryption while Remote events
  // continue to arrive. Bound queue length and bytes in both directions.
  var maxQueuedDecrypts=24,maxQueuedCipherBytes=2*1024*1024,
      maxQueuedSeals=24,maxQueuedPlainBytes=2*1024*1024;
  function utf8ByteLength(value){
   // Count the actual Web Crypto input bytes without allocating a second
   // megabyte-scale Uint8Array just for measuring queue pressure.
   var total=0,code,next,i;
   for(i=0;i<value.length;i++){
    code=value.charCodeAt(i);
    if(code<128)total++;
    else if(code<2048)total+=2;
    else if(code>=0xD800&&code<=0xDBFF&&i+1<value.length&&
      (next=value.charCodeAt(i+1))>=0xDC00&&next<=0xDFFF){
     total+=4;i++;
    }else total+=3;
   }
   return total;
  }
  function emit(status){
   phase=status;if(callbacks.onStatus)callbacks.onStatus(status);
  }
  function clearTimer(){
   if(retry!==null){root.clearTimeout(retry);retry=null;}
   if(announcer!==null){root.clearInterval(announcer);announcer=null;}
  }
  // Bound individual cryptographic operations, not just queued message
  // counts. A single Safari Web Crypto promise can remain suspended forever,
  // leaving a paired Controller unable to send edits without hitting the cap.
  var pendingCrypto=[];
  function cancelPendingCrypto(){
   var pending=pendingCrypto.slice();
   for(var i=0;i<pending.length;i++)pending[i]();
  }
  function cryptoWithDeadline(start,generation){
   return new Promise(function(resolve,reject){
    var timer=null,finished=false;
    function finish(ok,value){
     if(finished)return;
     finished=true;
     if(timer!==null){root.clearTimeout(timer);timer=null;}
     var index=pendingCrypto.indexOf(cancel);
     if(index!==-1)pendingCrypto.splice(index,1);
     if(ok)resolve(value);else reject(value);
    }
    function cancel(){finish(true,null);}
    pendingCrypto.push(cancel);
    timer=root.setTimeout(function(){
     // A timed-out edit/seed cannot be discarded safely while retaining
     // the same peer. Force a new handshake and authoritative Display seed.
     if(!closed&&generation===transportGeneration)
      retireTransport('cryptography timeout');
     finish(true,null);
    },15000);
    try{
     Promise.resolve(start()).then(function(value){finish(true,value);},
      function(error){finish(false,error);});
    }catch(error){finish(false,error);}
   });
  }
  function scheduleRetry(){
   if(closed||retry!==null)return;
   var delay=Math.min(30000,1000*Math.pow(2,Math.min(retryCount,5)));
   retryCount++;
   retry=root.setTimeout(function(){retry=null;if(!closed)connect();},delay);
  }
  function sendSignal(kind,payload){
   if(closed||!ready||!secret||!transport||!transport.connected())return Promise.resolve(false);
   // Capture the original socket: an encrypted send can finish after a
   // network failure and must never publish an obsolete board update on a
   // replacement connection before the fresh authoritative Display seed.
   var message={sender:clientId,sequence:++sequence,kind:kind,payload:payload};
   var size;
   try{size=utf8ByteLength(JSON.stringify(message));}
   catch(e){return Promise.resolve(false);}
   if(queuedSeals>=maxQueuedSeals||queuedPlainBytes+size>maxQueuedPlainBytes){
    // An abandoned Safari encrypt must not accumulate unbounded board edits.
    // Re-pair and re-seed rather than silently skip an authoritative update.
    retireTransport('network overload');
    return Promise.resolve(false);
   }
   queuedSeals++;queuedPlainBytes+=size;
   var target=transport,generation=transportGeneration;
   sending=sending.then(function(){
    if(closed||!ready||generation!==transportGeneration||
       target!==transport||!target.connected())return false;
    return cryptoWithDeadline(function(){return wire.seal(secret,message);},generation)
     .then(function(encoded){
      return !!encoded&&!closed&&ready&&generation===transportGeneration&&
       target===transport&&target.connected()?target.publish(encoded):false;
     });
   }).catch(function(){
    if(!closed&&generation===transportGeneration)emit('encryption error');
    return false;
   }).then(function(result){
    if(generation===transportGeneration){
     queuedSeals--;queuedPlainBytes-=size;
    }
    return result;
   });
   return sending;
  }
  function announce(){
   if(closed||!ready||!secret)return;
   sendSignal('presence',{role:role});
   if(role==='controller')sendSignal('join',{role:role});
  }
  function startAnnouncer(){
   if(announcer!==null)root.clearInterval(announcer);
   announce();
   announcer=root.setInterval(function(){
    if(peer||closed||!ready){root.clearInterval(announcer);announcer=null;}
    else announce();
   },1400);
  }
  function accept(message){
   if(closed||!message||typeof message!=='object')return;
   var sender=message.sender,n=message.sequence,kind=message.kind,payload=message.payload;
   if(typeof sender!=='string'||sender.length<3||sender.length>128||sender===clientId||
     typeof n!=='number'||n<1||n!==Math.floor(n)||
     typeof kind!=='string'||!payload||typeof payload!=='object'||Array.isArray(payload))return;
   // Pin application traffic and departure messages to the opposite-role
   // peer that actually paired. Another participant with the same room code
   // must not silently take over, unlock the UI or overwrite its board.
   // Reject unpaired application messages before recording replay counters.
   if(kind==='presence'||kind==='join'){
    if(payload.role===role){
     if(!peer)emit('opposite roles required');
     return;
    }
    if(payload.role!=='display'&&payload.role!=='controller')return;
    if(peer&&sender!==peerId){
     if(callbacks.onMulti)callbacks.onMulti();
     return;
    }
   }else if(!peer||sender!==peerId)return;
   var previous=highestBySender[sender]||0;
   if(n<=previous)return;
   highestBySender[sender]=n;
   if(kind==='presence'||kind==='join'){
    var newlyPaired=!peer;
    if(newlyPaired){
     peer=true;peerId=sender;
     if(announcer!==null){root.clearInterval(announcer);announcer=null;}
     emit('paired');
     sendApp('hello',{role:role});
    }
    // Reply once when either peer first discovers the other. A late Display
    // otherwise misses the Controller's original join and never pairs.
    // Subsequent presence packets must not cause an announcement loop.
    if(newlyPaired)sendSignal('presence',{role:role});
   }else if(kind==='app'){
    var app=payload;
    if(typeof app.kind!=='string'||!app.payload||
       typeof app.payload!=='object'||Array.isArray(app.payload))return;
    if(callbacks.onApp)callbacks.onApp(app.kind,app.payload,sender);
   }else if(kind==='bye'){
    if(peer){peer=false;peerId=null;emit('waiting');startAnnouncer();}
   }else if(kind==='multi'){
    // Current lightweight transport is relay-only, even with one controller.
    if(callbacks.onMulti)callbacks.onMulti();
   }
  }
  function retireTransport(reason){
   if(closed)return;
   ready=false;peer=false;peerId=null;
   // Invalidate every pending encrypted read/write immediately. In particular,
   // do not make the replacement socket wait for suspended Safari Web Crypto.
   transportGeneration++;
   cancelPendingCrypto();
   sending=Promise.resolve();receiving=Promise.resolve();
   queuedDecrypts=0;queuedCipherBytes=0;
   queuedSeals=0;queuedPlainBytes=0;
   clearTimer();emit(reason);
   if(transport){var old=transport;transport=null;old.close();}
   scheduleRetry();
  }
  function receive(value,generation){
   if(closed||generation!==transportGeneration)return;
   var bytes=typeof value==='string'?value.length:0;
   if(!bytes||queuedDecrypts>=maxQueuedDecrypts||
      queuedCipherBytes+bytes>maxQueuedCipherBytes){
    // Do not silently discard an authoritative seed or board edit: force a
    // fresh peer handshake and seed instead of accepting a partial stream.
    retireTransport('network overload');
    return;
   }
   queuedDecrypts++;queuedCipherBytes+=bytes;
   receiving=receiving.then(function(){
    if(closed||!secret||generation!==transportGeneration)return;
    return cryptoWithDeadline(function(){return wire.open(secret,value);},generation)
     .then(function(message){
     // A decrypt started before a dropped socket may complete after its
     // replacement pairs. Never resurrect stale authority or apply a board.
     if(!closed&&generation===transportGeneration)accept(message);
    });
   }).catch(function(){/* Invalid authenticated payload is discarded. */})
   .then(function(){
    if(generation===transportGeneration){
     queuedDecrypts--;queuedCipherBytes-=bytes;
    }
   });
  }
  function connect(){
   if(closed||!secret||transport)return;
   var generation=++transportGeneration;
   ready=false;peer=false;peerId=null;emit('connecting');
   try{
    transport=relayModule.connect(secret.topic,{
     onStatus:function(status){
      if(closed||generation!==transportGeneration)return;
      if(status==='connected'){
       retryCount=0;ready=true;emit('waiting');startAnnouncer();
      }else if(status==='disconnected'||status==='network error'||
       status==='broker rejected connection'||status==='subscription rejected'||
       status==='network overload'||status==='protocol error'){
       // Both relay and crypto-backlog failures need a clean peer handshake.
       retireTransport(status);
      }else if(!ready)emit(status);
     },
     onMessage:function(value){receive(value,generation);}
    });
   }catch(e){transport=null;emit('connection unavailable');scheduleRetry();}
  }
  function sendApp(kind,payload){
   if(typeof kind!=='string'||!payload||typeof payload!=='object'||Array.isArray(payload))
    return Promise.reject(Error('Invalid Remote application message.'));
   return sendSignal('app',{kind:kind,payload:payload});
  }
  function disconnect(){
   if(closed)return Promise.resolve();
   // Explicit departure must never be held hostage by a queued or stalled
   // Safari encrypt. Give authenticated bye a short opportunity to publish,
   // then close and release the local board/controls regardless.
   return new Promise(function(resolve){
    var finished=false,watchdog=null;
    function finish(){
     if(finished)return;
     finished=true;
     if(watchdog!==null){root.clearTimeout(watchdog);watchdog=null;}
     close();resolve();
    }
    watchdog=root.setTimeout(finish,1500);
    try{sendSignal('bye',{role:role}).then(finish,finish);}
    catch(error){finish();}
   });
  }
  function close(){
   if(closed)return;
   closed=true;ready=false;peer=false;peerId=null;clearTimer();
   transportGeneration++; // Ignore decryptions completing after explicit close.
   cancelPendingCrypto();
   sending=Promise.resolve();receiving=Promise.resolve();
   queuedDecrypts=0;queuedCipherBytes=0;
   queuedSeals=0;queuedPlainBytes=0;
   if(transport){var last=transport;transport=null;last.close();}
   emit('closed');
  }
  var started=wire.derive(code).then(function(value){
   if(closed)return;
   secret=value;connect();
  },function(error){if(!closed){emit('unavailable');if(callbacks.onError)callbacks.onError(error);}});
  return {ready:started,sendApp:sendApp,disconnect:disconnect,close:close,
   connected:function(){return ready&&peer&&!closed;},
   status:function(){return phase;},role:role,clientId:clientId};
 }
 root.DilapidatedRemoteSession={create:create};
})(typeof window!=='undefined'?window:this);
