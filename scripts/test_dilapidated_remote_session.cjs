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
 sockets[0].receive({sender:'modern-display',sequence:1,kind:'presence',
  payload:{role:'display'}});
 await pump();
 assert.equal(controller.connected(),true);
 assert.equal(controller.status(),'paired');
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

 console.log('Dilapidated Remote session: pairing, encrypted envelopes, replay resistance, reconnect and cleanup passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
