// Deterministic encrypted Remote presence/session tests against a stub relay.
// No external broker, WebRTC or physical device is used.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
let sockets=[],now=0,intervals=new Map(),timeouts=new Map(),statuses=[],apps=[];
function eventLoopTimer(map,fn){let id=++now;map.set(id,fn);return id;}
const root={Uint8Array,Promise,Array,crypto,
 setInterval(fn){return eventLoopTimer(intervals,fn);},
 clearInterval(id){intervals.delete(id);},
 setTimeout(fn){return eventLoopTimer(timeouts,fn);},
 clearTimeout(id){timeouts.delete(id);}};
root.window=root;
function mockWire(){
 return {supported:()=>true,derive:code=>Promise.resolve({topic:'lighthouse/remote/v1/abcdefghijklmnop',code}),
  seal:async function(session,envelope){return JSON.stringify(envelope);},
  open:async function(session,envelope){try{return JSON.parse(envelope);}catch(e){return null;}}};
}
root.DilapidatedRemoteWire=mockWire();
root.DilapidatedRemoteRelay={
 connect(topic,callbacks){
  assert.equal(topic,'lighthouse/remote/v1/abcdefghijklmnop');
  let connected=false,closed=false;
  const socket={
   sent:[],callbacks,
   start(){connected=true;callbacks.onStatus('connected');},
   receive(envelope){callbacks.onMessage(JSON.stringify(envelope));},
   end(){connected=false;callbacks.onStatus('disconnected');},
   connected(){return connected&&!closed;},
   publish(data){socket.sent.push(JSON.parse(data));return true;},
   close(){closed=true;connected=false;}
  };
  sockets.push(socket);
  callbacks.onStatus('connecting');return socket;
 }
};
vm.runInNewContext(fs.readFileSync('dilapidated/remote-session.js','utf8'),root);
const sessionModule=root.DilapidatedRemoteSession;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function pump(){await flush();await flush();await flush();await flush();}
async function main(){
 assert.throws(()=>sessionModule.create('ABC234','observer'),/role/);
 const controller=sessionModule.create('ABC234','controller',{
  onStatus:s=>statuses.push(s),onApp:(kind,payload,sender)=>apps.push([kind,payload,sender])
 });
 await controller.ready;
 assert.equal(controller.connected(),false);
 assert.equal(sockets.length,1);
 assert.equal(sockets[0].sent.length,0,'no message before MQTT subscription');
 sockets[0].start();await pump();
 const sent=sockets[0].sent;
 assert.deepEqual(sent.map(m=>m.kind),['presence','join']);
 assert.equal(sent[0].payload.role,'controller');
 assert.equal(controller.status(),'waiting');
 // Same-role presence and an unsolicited application packet must not pair.
 sockets[0].receive({sender:'other-controller',sequence:1,kind:'presence',
  payload:{role:'controller'}});
 sockets[0].receive({sender:'unpaired-display',sequence:1,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Unsolicited'}}}});
 await pump();
 assert.equal(controller.connected(),false);
 assert.equal(apps.length,0,'unpaired application packets never reach the board');
 const pairingPresenceBefore=sent.filter(m=>m.kind==='presence').length;
 sockets[0].receive({sender:'modern-display',sequence:1,kind:'presence',
  payload:{role:'display'}});
 await pump();
 assert.equal(controller.connected(),true);
 assert.equal(controller.status(),'paired');
 assert.equal(sent.filter(m=>m.kind==='presence').length,pairingPresenceBefore+1,
  'Controller must announce back to a late Display whose original join was lost');
 assert.ok(sent.some(m=>m.kind==='app'&&m.payload.kind==='hello'&&
  m.payload.payload.role==='controller'),'new peer receives hello');
 let before=apps.length;
 // A second holder of the room code cannot replace the current Display,
 // supply a board, or spoof a departure while that peer is still paired.
 sockets[0].receive({sender:'other-display',sequence:1,kind:'presence',
  payload:{role:'display'}});
 sockets[0].receive({sender:'other-display',sequence:2,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Wrong peer'}}}});
 sockets[0].receive({sender:'other-display',sequence:3,kind:'bye',
  payload:{role:'display'}});
 await pump();
 assert.equal(controller.connected(),true,'foreign departure must not drop the peer');
 assert.equal(apps.length,before,'foreign peer must not publish board data');
 assert.equal(sent.filter(m=>m.kind==='presence').length,pairingPresenceBefore+1,
  'Later presence must not cause an unbounded handshake echo');
 sockets[0].receive({sender:'modern-display',sequence:2,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Example'}}}});
 await pump();
 assert.equal(apps.length,before+1);
 assert.equal(apps.at(-1)[0],'seed');
 sockets[0].receive({sender:'modern-display',sequence:2,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Replay'}}}});
 await pump();
 assert.equal(apps.length,before+1,'replayed message is ignored');
 sockets[0].receive({sender:'modern-display',sequence:1,kind:'app',
  payload:{kind:'state',payload:{}}});
 await pump();
 assert.equal(apps.length,before+1,'out-of-order message is ignored');
 const application=await controller.sendApp('proposal',{role:'controller',state:{}});
 assert.equal(application,true);
 assert.equal(sent.at(-1).kind,'app');
 assert.equal(sent.at(-1).payload.kind,'proposal');
 sockets[0].receive({sender:'modern-display',sequence:3,kind:'bye',
  payload:{role:'display'}});
 await pump();
 assert.equal(controller.connected(),false,'paired peer departure revokes authority');
 sockets[0].receive({sender:'replacement-display',sequence:1,kind:'presence',
  payload:{role:'display'}});
 await pump();
 assert.equal(controller.connected(),true,'a new peer may pair after authenticated departure');
 const beforeReplacement=apps.length;
 sockets[0].receive({sender:'modern-display',sequence:4,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Former peer'}}}});
 sockets[0].receive({sender:'replacement-display',sequence:2,kind:'app',
  payload:{kind:'seed',payload:{state:{title:'Replacement peer'}}}});
 await pump();
 assert.equal(apps.length,beforeReplacement+1,'old peer remains unauthorized');
 assert.equal(apps.at(-1)[1].state.title,'Replacement peer');
 const previous=sockets.length;
 sockets[0].end();await pump();
 assert.equal(controller.connected(),false);
 assert.equal(timeouts.size,1,'disconnect schedules one bounded retry');
 const fn=Array.from(timeouts.values())[0];timeouts.clear();fn();
 assert.equal(sockets.length,previous+1);
 sockets[1].start();await pump();
 assert.equal(controller.status(),'waiting');
 assert.deepEqual(sockets[1].sent.map(m=>m.kind),['presence','join']);
 assert.equal(controller.connected(),false,'no stale peer after reconnect');
 await controller.disconnect();await pump();
 assert.equal(controller.status(),'closed');
 assert.equal(controller.connected(),false);
 assert.equal(timeouts.size,0);
 assert.equal(intervals.size,0);
 assert.ok(sockets[1].sent.some(m=>m.kind==='bye'));
 const display=sessionModule.create('ABC234','display',{onStatus:s=>statuses.push('display: '+s)});
 await display.ready;sockets[2].start();await pump();
 assert.deepEqual(sockets[2].sent.map(m=>m.kind),['presence'],
  'display waits for controller rather than announcing join');
 sockets[2].receive({sender:'modern-controller',sequence:1,kind:'join',payload:{role:'controller'}});
 await pump();
 assert.equal(display.connected(),true);
 assert.equal(sockets[2].sent.some(m=>m.kind==='app'&&m.payload.kind==='hello'),true);
 const firstPresenceCount=sockets[2].sent.filter(m=>m.kind==='presence').length;
 sockets[2].receive({sender:'modern-controller',sequence:2,kind:'join',payload:{role:'controller'}});
 await pump();
 assert.equal(sockets[2].sent.filter(m=>m.kind==='presence').length,firstPresenceCount,
  'repeated joins must not trigger an infinite presence/join ping-pong');
 display.close();
 assert.equal(intervals.size,0);
 // The relay reports network overload and malformed packets as fatal. These
 // errors must invalidate peer ownership, retire the socket, and reconnect.
 for(const fatal of ['network overload','protocol error']){
  const session=sessionModule.create('ABC234','controller',{onStatus:s=>statuses.push(s)});
  await session.ready;
  const sock=sockets.at(-1);
  sock.start();await pump();
  sock.receive({sender:'authorized-display',sequence:1,kind:'presence',payload:{role:'display'}});
  await pump();
  assert.equal(session.connected(),true,'fixture should be paired before '+fatal);
  const count=sockets.length;
  sock.callbacks.onStatus(fatal);
  await pump();
  assert.equal(session.connected(),false,fatal+' must revoke local Remote authority');
  assert.equal(session.status(),fatal,fatal+' must remain visible to the user');
  assert.equal(sock.connected(),false,fatal+' must retire the underlying socket');
  assert.equal(timeouts.size,1,fatal+' must schedule a fresh relay attempt');
  const retry=Array.from(timeouts.values())[0];timeouts.clear();retry();
  assert.equal(sockets.length,count+1,fatal+' must actually retry');
  sockets.at(-1).start();await pump();
  assert.equal(session.connected(),false,'reconnect must wait for a new Display seed');
  await session.disconnect();await pump();
  assert.equal(timeouts.size,0);
  assert.equal(intervals.size,0);
 }


 // Safari encryption can finish AFTER a connection drops and its retry
 // subscribes. A stale edit must not leak onto the replacement connection.
 const originalSeal=root.DilapidatedRemoteWire.seal;
 let releaseSeal=null;
 root.DilapidatedRemoteWire.seal=(secret,message)=>{
  if(message.kind==='app'&&message.payload.kind==='delayedProposal')
   return new Promise(resolve=>{releaseSeal=()=>resolve(JSON.stringify(message));});
  return originalSeal(secret,message);
 };
 const sendSession=sessionModule.create('ABC234','controller',{onStatus:s=>statuses.push(s)});
 await sendSession.ready;
 const oldSendSocket=sockets.at(-1);
 oldSendSocket.start();await pump();
 oldSendSocket.receive({sender:'transport-a',sequence:1,kind:'presence',payload:{role:'display'}});
 await pump();
 assert.equal(sendSession.connected(),true);
 const delayedSend=sendSession.sendApp('delayedProposal',{state:{title:'OLD'}});
 await pump();
 assert.equal(typeof releaseSeal,'function','send fixture must pause during encryption');
 const beforeRetry=sockets.length;
 oldSendSocket.end();await pump();
 const retrySend=Array.from(timeouts.values())[0];
 assert.equal(typeof retrySend,'function');
 timeouts.clear();retrySend();
 assert.equal(sockets.length,beforeRetry+1);
 const newSendSocket=sockets.at(-1);
 newSendSocket.start();await pump();
 assert.deepEqual(newSendSocket.sent.map(m=>m.kind),['presence','join'],
  'new presence and join must not wait for a hung old encrypt operation');
 releaseSeal();await delayedSend;await pump();
 assert.equal(newSendSocket.sent.some(m=>m.kind==='app'&&
  m.payload.kind==='delayedProposal'),false,
  'stale encrypted board edits must never publish on a replacement connection');
 assert.deepEqual(newSendSocket.sent.map(m=>m.kind),['presence','join'],
  'replacement connection announces independently of discarded old edits');
 await sendSession.disconnect();await pump();
 root.DilapidatedRemoteWire.seal=originalSeal;
 assert.equal(timeouts.size,0);
 assert.equal(intervals.size,0);

 // Safari decryption can also outlive a socket. A decrypted old Display
 // state must not restore peer authority or reach the board after reconnect.
 const originalOpen=root.DilapidatedRemoteWire.open;
 let releaseOpen=null,receivedAfterRetry=[];
 root.DilapidatedRemoteWire.open=(secret,encoded)=>{
  const message=JSON.parse(encoded);
  if(message.kind==='app'&&message.payload.kind==='delayedSeed')
   return new Promise(resolve=>{releaseOpen=()=>resolve(message);});
  return originalOpen(secret,encoded);
 };
 const readSession=sessionModule.create('ABC234','controller',{
  onApp:(kind,payload)=>receivedAfterRetry.push([kind,payload]),
  onStatus:s=>statuses.push(s)
 });
 await readSession.ready;
 const oldReadSocket=sockets.at(-1);
 oldReadSocket.start();await pump();
 oldReadSocket.receive({sender:'transport-a',sequence:1,kind:'presence',payload:{role:'display'}});
 await pump();
 assert.equal(readSession.connected(),true);
 oldReadSocket.receive({sender:'transport-a',sequence:2,kind:'app',
  payload:{kind:'delayedSeed',payload:{title:'STALE'}}});
 await pump();
 assert.equal(typeof releaseOpen,'function','read fixture must pause during decryption');
 const beforeReadRetry=sockets.length;
 oldReadSocket.end();await pump();
 const retryRead=Array.from(timeouts.values())[0];
 assert.equal(typeof retryRead,'function');
 timeouts.clear();retryRead();
 assert.equal(sockets.length,beforeReadRetry+1);
 const newReadSocket=sockets.at(-1);
 newReadSocket.start();await pump();
 newReadSocket.receive({sender:'transport-b',sequence:1,kind:'presence',payload:{role:'display'}});
 await pump();
 assert.equal(readSession.connected(),true,
  'new peer pairing must not wait for a hung old decrypt operation');
 releaseOpen();await pump();
 assert.equal(receivedAfterRetry.length,0,
  'late decrypt from retired socket must not deliver an old Display seed');
 assert.equal(readSession.connected(),true,'new transport can pair after old decrypt is discarded');
 newReadSocket.receive({sender:'transport-b',sequence:2,kind:'app',
  payload:{kind:'seed',payload:{title:'FRESH'}}});
 await pump();
 assert.equal(receivedAfterRetry.length,1);
 assert.equal(receivedAfterRetry[0][1].title,'FRESH',
  'fresh authenticated Display state remains deliverable');
 // A late callback from the retired socket must not revoke the new pairing.
 oldReadSocket.callbacks.onStatus('network error');
 await pump();
 assert.equal(readSession.connected(),true,
  'late status from a retired transport must not close its replacement');
 await readSession.disconnect();await pump();
 root.DilapidatedRemoteWire.open=originalOpen;
 assert.equal(timeouts.size,0);
 assert.equal(intervals.size,0);


 // The WebSocket/FileReader queue is bounded, but Safari can suspend Web
 // Crypto after that queue drains. A slow decrypt must never retain an
 // unbounded Promise chain or deliver a partial authoritative board.
 for(const overloadKind of ['message count','encrypted bytes']){
  const openBeforeBackpressure=root.DilapidatedRemoteWire.open;
  let releaseBlocked=null,delivered=[];
  root.DilapidatedRemoteWire.open=(secret,encoded)=>{
   const message=JSON.parse(encoded);
   if(message.kind==='app'&&message.payload.kind==='blockedCrypto')
    return new Promise(resolve=>{releaseBlocked=()=>resolve(message);});
   return openBeforeBackpressure(secret,encoded);
  };
  const guarded=sessionModule.create('ABC234','controller',{
   onApp:(kind,payload)=>delivered.push([kind,payload]),
   onStatus:s=>statuses.push('backpressure: '+s)
  });
  await guarded.ready;
  const old=sockets.at(-1);
  old.start();await pump();
  old.receive({sender:'slow-display',sequence:1,kind:'presence',payload:{role:'display'}});
  await pump();
  assert.equal(guarded.connected(),true);
  old.receive({sender:'slow-display',sequence:2,kind:'app',
   payload:{kind:'blockedCrypto',payload:{title:'OLD'}}});
  await pump();
  assert.equal(typeof releaseBlocked,'function','the first decrypt must be suspended');
  if(overloadKind==='message count'){
   for(let i=0;i<24;i++)old.receive({sender:'slow-display',sequence:3+i,
    kind:'app',payload:{kind:'runtime',payload:{frame:i}}});
  }else{
   // Two individually acceptable encrypted frames exceed the 2 MiB total.
   for(let i=0;i<2;i++)old.receive({sender:'slow-display',sequence:3+i,
    kind:'app',payload:{kind:'runtime',payload:{padding:'x'.repeat(1100000)}}});
  }
  assert.equal(guarded.connected(),false,
   overloadKind+' backlog must immediately revoke peer authority');
  assert.equal(guarded.status(),'network overload');
  assert.equal(old.connected(),false,'the overfull socket must retire');
  assert.equal(timeouts.size,1,'retry is scheduled exactly once');
  const retry=Array.from(timeouts.values())[0];timeouts.clear();retry();
  const replacement=sockets.at(-1);
  assert.notEqual(replacement,old);
  replacement.start();await pump();
  assert.deepEqual(replacement.sent.map(m=>m.kind),['presence','join'],
   'a fresh Web Crypto queue announces immediately');
  replacement.receive({sender:'fresh-display',sequence:1,kind:'presence',
   payload:{role:'display'}});
  replacement.receive({sender:'fresh-display',sequence:2,kind:'app',
   payload:{kind:'seed',payload:{title:'FRESH'}}});
  await pump();
  assert.equal(guarded.connected(),true);
  assert.deepEqual(delivered.map(v=>v[1].title),['FRESH'],
   'a new authenticated board seed must not wait for old cryptography');
  releaseBlocked();await pump();
  assert.deepEqual(delivered.map(v=>v[1].title),['FRESH'],
   'discard all old queued board and runtime frames after reconnection');
  await guarded.disconnect();await pump();
  root.DilapidatedRemoteWire.open=openBeforeBackpressure;
  assert.equal(timeouts.size,0);
  assert.equal(intervals.size,0);
 }


 // Slow Web Crypto ENCRYPTION is equally dangerous: a controller may enqueue
 // many state proposals while the first seal remains unresolved.
 for(const overloadKind of ['message count','plain bytes','multibyte UTF-8']){
  const beforeSeal=root.DilapidatedRemoteWire.seal;
  let releaseSealBacklog=null;
  const guarded=sessionModule.create('ABC234','controller',{
   onStatus:s=>statuses.push('outbound: '+s)
  });
  await guarded.ready;
  const old=sockets.at(-1);
  old.start();await pump();
  old.receive({sender:'slow-display',sequence:1,kind:'presence',payload:{role:'display'}});
  await pump();
  assert.equal(guarded.connected(),true);
  root.DilapidatedRemoteWire.seal=(secret,message)=>{
   if(message.kind==='app'&&message.payload.kind==='blockedSend')
    return new Promise(resolve=>{releaseSealBacklog=()=>resolve(JSON.stringify(message));});
   return beforeSeal(secret,message);
  };
  const blocked=guarded.sendApp('blockedSend',{title:'STALE'});
  await pump();
  assert.equal(typeof releaseSealBacklog,'function');
  const oldSends=[];
  if(overloadKind==='message count'){
   for(let i=0;i<24;i++)oldSends.push(guarded.sendApp('runtime',{frame:i}));
  }else if(overloadKind==='plain bytes'){
   for(let i=0;i<2;i++)oldSends.push(guarded.sendApp('runtime',
    {padding:'y'.repeat(1100000)}));
  }else{
   // 750,000 CJK characters occupy 2.25 MiB in Web Crypto's UTF-8
   // input but fewer than 2 MiB JavaScript code units.
   oldSends.push(guarded.sendApp('runtime',
    {padding:'界'.repeat(750000)}));
  }
  assert.equal(guarded.connected(),false,overloadKind+' must revoke old socket');
  assert.equal(guarded.status(),'network overload');
  assert.equal(old.connected(),false);
  assert.equal(timeouts.size,1);
  const retry=Array.from(timeouts.values())[0];timeouts.clear();retry();
  const replacement=sockets.at(-1);assert.notEqual(replacement,old);
  replacement.start();await pump();
  assert.deepEqual(replacement.sent.map(m=>m.kind),['presence','join']);
  replacement.receive({sender:'new-display',sequence:1,kind:'presence',
   payload:{role:'display'}});
  await pump();
  assert.equal(guarded.connected(),true);
  assert.equal(await guarded.sendApp('proposal',{title:'NEW'}),true);
  releaseSealBacklog();
  await Promise.all([blocked,...oldSends]);await pump();
  assert.equal(replacement.sent.some(m=>m.kind==='app'&&
   ['blockedSend','runtime'].includes(m.payload.kind)),false,
   'retired queued edits must not reach the new peer');
  assert.equal(replacement.sent.some(m=>m.kind==='app'&&
   m.payload.kind==='proposal'&&m.payload.payload.title==='NEW'),true,
   'new edits remain sendable after fresh pairing');
  await guarded.disconnect();await pump();
  root.DilapidatedRemoteWire.seal=beforeSeal;
  assert.equal(timeouts.size,0);
  assert.equal(intervals.size,0);
 }


 // An individual stalled Web Crypto operation must trigger a recovery even
 // without 24 more messages arriving to trip queue backpressure.
 for(const direction of ['encrypt','decrypt']){
  const beforeSeal=root.DilapidatedRemoteWire.seal;
  const beforeOpen=root.DilapidatedRemoteWire.open;
  let releaseStalled=null,delivered=[];
  const session=sessionModule.create('ABC234','controller',{
   onStatus:s=>statuses.push(direction+': '+s),
   onApp:(kind,payload)=>delivered.push([kind,payload])
  });
  await session.ready;
  const old=sockets.at(-1);
  old.start();await pump();
  old.receive({sender:'timeout-display',sequence:1,kind:'presence',
   payload:{role:'display'}});
  await pump();
  assert.equal(session.connected(),true);
  root.DilapidatedRemoteWire.seal=(secret,message)=>{
   if(direction==='encrypt'&&message.kind==='app'&&
      message.payload.kind==='stalled')
    return new Promise(resolve=>{releaseStalled=()=>resolve(JSON.stringify(message));});
   return beforeSeal(secret,message);
  };
  root.DilapidatedRemoteWire.open=(secret,encoded)=>{
   const message=JSON.parse(encoded);
   if(direction==='decrypt'&&message.kind==='app'&&
      message.payload.kind==='stalled')
    return new Promise(resolve=>{releaseStalled=()=>resolve(message);});
   return beforeOpen(secret,encoded);
  };
  let oldSend=null;
  if(direction==='encrypt')oldSend=session.sendApp('stalled',{title:'OLD'});
  else old.receive({sender:'timeout-display',sequence:2,kind:'app',
   payload:{kind:'stalled',payload:{title:'OLD'}}});
  await pump();
  assert.equal(typeof releaseStalled,'function','cryptography was suspended');
  assert.equal(timeouts.size,1,'one deadline must guard the suspended crypto');
  const deadline=Array.from(timeouts.values())[0];
  timeouts.clear();deadline();await pump();
  if(oldSend)assert.equal(await oldSend,false,'timed-out edit was rejected');
  assert.equal(session.status(),'cryptography timeout',
   'user must receive a specific recoverable status');
  assert.equal(session.connected(),false,'expired crypto revokes old authority');
  assert.equal(old.connected(),false,'expired crypto retires old relay socket');
  assert.equal(timeouts.size,1,'timeout schedules a retry, not a timer leak');
  const retry=Array.from(timeouts.values())[0];timeouts.clear();retry();
  const replacement=sockets.at(-1);replacement.start();await pump();
  replacement.receive({sender:'fresh-display',sequence:1,kind:'presence',
   payload:{role:'display'}});
  await pump();
  assert.equal(session.connected(),true,'new peer can pair after a crypto timeout');
  replacement.receive({sender:'fresh-display',sequence:2,kind:'app',
   payload:{kind:'seed',payload:{title:'FRESH'}}});
  await pump();
  assert.deepEqual(delivered.map(x=>x[1].title),['FRESH']);
  releaseStalled();await pump();
  assert.deepEqual(delivered.map(x=>x[1].title),['FRESH'],
   'late crypto completion must never deliver an old state');
  assert.equal(replacement.sent.some(x=>x.kind==='app'&&
   x.payload.kind==='stalled'),false,'old encrypted edit cannot reach replacement');
  root.DilapidatedRemoteWire.seal=beforeSeal;
  root.DilapidatedRemoteWire.open=beforeOpen;
  await session.disconnect();await pump();
  assert.equal(timeouts.size,0,'no cryptography timers after normal disconnect');
  assert.equal(intervals.size,0);
 }

 // An explicit user disconnect must complete even when encryption of BYE
 // hangs, releasing controls and all watchdogs rather than leaving a session
 // indefinitely active behind a Web Crypto promise.
 {
  const original=root.DilapidatedRemoteWire.seal;
  let releaseBye=null;
  const session=sessionModule.create('ABC234','controller',{onStatus:s=>statuses.push(s)});
  await session.ready;
  const old=sockets.at(-1);
  old.start();await pump();
  root.DilapidatedRemoteWire.seal=(secret,message)=>{
   if(message.kind==='bye')
    return new Promise(resolve=>{releaseBye=()=>resolve(JSON.stringify(message));});
   return original(secret,message);
  };
  const leaving=session.disconnect();
  await pump();
  assert.equal(typeof releaseBye,'function','fixture has delayed bye encryption');
  assert.equal(timeouts.size,2,'crypto deadline and shorter disconnect watchdog');
  const deadline=Array.from(timeouts.values()).at(-1);
  deadline();await leaving;await pump();
  assert.equal(session.status(),'closed');
  assert.equal(session.connected(),false);
  assert.equal(old.connected(),false);
  assert.equal(timeouts.size,0,'close must cancel the stalled crypto timer');
  assert.equal(intervals.size,0);
  releaseBye();await pump();
  assert.equal(old.sent.some(m=>m.kind==='bye'),false,
   'no late encrypted bye may publish after explicit close');
  root.DilapidatedRemoteWire.seal=original;
 }

 console.log('Dilapidated Remote session: pairing, encrypted envelopes, replay resistance, bounded and timed Web Crypto, reconnect and cleanup passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
