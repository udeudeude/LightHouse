// Test the MQTT 3.1.1 frame implementation without depending on an
// external broker. Live network and physical old-Safari acceptance are separate.
'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const assert=require('node:assert/strict');
const sentSockets=[],timers=new Map(),timeouts=new Map(),states=[],messages=[];
let nextTimer=0;
class Socket {
 constructor(url,protocol){
  assert.equal(url,'wss://broker.emqx.io:8084/mqtt');
  assert.equal(protocol,'mqtt');
  this.readyState=0;this.sent=[];sentSockets.push(this);
 }
 send(value){this.sent.push(Buffer.from(value));}
 close(){this.readyState=3;if(this.onclose)this.onclose();}
 receive(bytes){this.onmessage({data:Uint8Array.from(bytes).buffer});}
 open(){this.readyState=1;this.onopen();}
}
const root={WebSocket:Socket,Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,
 encodeURIComponent,decodeURIComponent,unescape,escape,crypto:require('node:crypto').webcrypto,
 setInterval(fn){const key=++nextTimer;timers.set(key,fn);return key;},
 clearInterval(id){timers.delete(id);},
 setTimeout(fn,delay){assert.equal(delay,15000);const key=++nextTimer;timeouts.set(key,fn);return key;},
 clearTimeout(id){timeouts.delete(id);}};
root.window=root;
vm.runInNewContext(fs.readFileSync('dilapidated/remote-relay.js','utf8'),root);
const topic='lighthouse/remote/v1/abcdefghijklmnop',relay=root.DilapidatedRemoteRelay;
function prefix(value){const bytes=Buffer.from(value);return Buffer.concat([Buffer.from([bytes.length>>8,bytes.length&255]),bytes]);}
function frame(code,body){
 const len=[];let n=body.length;
 do{let b=n%128;n=Math.floor(n/128);len.push(b|(n?128:0));}while(n);
 return Buffer.concat([Buffer.from([code,...len]),body]);
}
function extract(packet){
 let idx=1,m=1,length=0,digit;
 do{digit=packet[idx++];length+=(digit&127)*m;m*=128;}while(digit&128);
 assert.equal(length,packet.length-idx);return packet.subarray(idx);
}
assert.throws(()=>relay.connect('wrong',{}),/Invalid Remote relay topic/);
const connection=relay.connect(topic,{
 onStatus(s){states.push(s);},onMessage(s){messages.push(s);}
});
const socket=sentSockets[0];
assert.equal(connection.connected(),false);
assert.deepEqual(states,['connecting']);
assert.equal(timeouts.size,1,'initial MQTT negotiation has a finite deadline');
socket.open();
assert.equal(socket.sent[0][0],0x10,'CONNECT packet');
assert.equal(extract(socket.sent[0]).subarray(0,10).toString('hex'),
 '00044d51545404020014','MQTT 3.1.1, clean session, 20 second keepalive');
assert.equal(timers.size,1);
socket.receive([0x20,0x02,0,0]);
assert.equal(socket.sent[1][0],0x82,'SUBSCRIBE packet uses QoS1 request');
const sub=extract(socket.sent[1]);
assert.equal(sub.readUInt16BE(0),1);
assert.equal(sub.subarray(2,4+topic.length).toString('hex'),prefix(topic).toString('hex'));
assert.equal(sub[sub.length-1],1);
socket.receive([0x90,0x03,0,1,1]);
assert.equal(timeouts.size,0,'successful MQTT subscription cancels handshake deadline');
assert.equal(connection.connected(),true);
assert.equal(states.at(-1),'connected');
assert.equal(connection.publish('ABcd_-0123'),true);
const pub=socket.sent.at(-1);
assert.equal(pub[0],0x30,'outbound encrypted payload uses QoS0');
assert.equal(extract(pub).toString('hex'),
 Buffer.concat([prefix(topic),Buffer.from('ABcd_-0123')]).toString('hex'));
assert.equal(connection.publish('board JSON: {"shapes":[]}'),false,
 'unencrypted arbitrary application text must not be sent');
const incoming=frame(0x32,Buffer.concat([prefix(topic),Buffer.from([0,7]),
 Buffer.from('C1f_Encrypted')]));
socket.receive(incoming);
assert.deepEqual(messages,['C1f_Encrypted']);
assert.deepEqual(socket.sent.at(-1),Buffer.from([0x40,0x02,0,7]),
 'incoming QoS1 packet must be acknowledged');
socket.receive(frame(0x30,Buffer.concat([prefix('another/topic'),Buffer.from('Ignored')])));
assert.equal(messages.length,1,'unrelated topics are discarded');

// On historical Safari, FileReader may asynchronously complete a Blob after
// the next WebSocket message has arrived. Preserve original packet order.
const pendingReads=[];
root.FileReader=class DeferredReader {
 readAsArrayBuffer(blob){pendingReads.push({reader:this,blob});}
};
function finishRead(error){
 const item=pendingReads.shift();
 assert(item,'expected pending FileReader');
 if(error){item.reader.onerror();return;}
 item.reader.result=Uint8Array.from(item.blob.bytes).buffer;
 item.reader.onload();
}
function encryptedFrame(value){
 return frame(0x30,Buffer.concat([prefix(topic),Buffer.from(value)]));
}
function receivedBlob(bytes){
 socket.onmessage({data:{size:bytes.length,bytes:Array.from(bytes)}});
}
receivedBlob(encryptedFrame('Blob_First'));
socket.receive(encryptedFrame('Array_Second'));
assert.equal(pendingReads.length,1,'one Blob read is in flight');
assert.equal(messages.length,1,'later ArrayBuffer cannot overtake earlier Blob');
finishRead();
assert.deepEqual(messages.slice(-2),['Blob_First','Array_Second'],
 'encrypted packets are delivered in wire arrival order');
receivedBlob(encryptedFrame('Blob_Third'));
receivedBlob(encryptedFrame('Blob_Fourth'));
assert.equal(pendingReads.length,1,'only one FileReader runs at a time');
finishRead();
assert.equal(pendingReads.length,1,'second Blob read starts only after first');
finishRead();
assert.deepEqual(messages.slice(-2),['Blob_Third','Blob_Fourth']);
for(const fn of timers.values())fn();
assert.deepEqual(socket.sent.at(-1),Buffer.from([0xC0,0]),'keepalive PINGREQ');
assert.equal(timeouts.size,1,'PINGREQ starts a response deadline');
socket.receive([0xD0,1,0]);
assert.equal(timeouts.size,1,'malformed PINGRESP does not count as liveness');
socket.receive([0xD0,0]);
assert.equal(timeouts.size,0,'valid PINGRESP cancels its deadline');
connection.close();
assert.equal(connection.connected(),false);
assert.equal(timers.size,0,'closing connection must remove interval');
assert.equal(timeouts.size,0,'closing connection must remove timeouts');
assert.deepEqual(socket.sent.at(-1),Buffer.from([0xE0,0]),'send DISCONNECT');
assert.equal(states.at(-1),'closed');
assert.equal(connection.publish('C1f_Encrypted'),false);
const rejected=relay.connect(topic,{onStatus(s){states.push(s);}});
const second=sentSockets[1];second.open();second.receive([0x20,0x02,0,5]);
assert.equal(rejected.connected(),false);
assert.equal(states.at(-1),'broker rejected connection');
rejected.close();
// Broken or sleeping routers can leave a WebSocket in OPEN without ever
// reporting failure. Both handshake and keepalive deadlocks must self-heal.
const hung=relay.connect(topic,{onStatus(s){states.push(s);}});
const third=sentSockets[2];
assert.equal(timeouts.size,1);
for(const [id,fn] of Array.from(timeouts.entries())){timeouts.delete(id);fn();}
assert.equal(hung.connected(),false);
assert.equal(third.readyState,3,'silent handshake timeout closes the socket');
assert.equal(states.at(-1),'network error');
assert.equal(timeouts.size,0);
const unresponsive=relay.connect(topic,{onStatus(s){states.push(s);}});
const fourth=sentSockets[3];
fourth.open();
fourth.receive([0x20,0x02,0,0]);
fourth.receive([0x90,0x03,0,1,1]);
assert.equal(unresponsive.connected(),true);
for(const fn of Array.from(timers.values()))fn();
assert.equal(fourth.sent.at(-1).toString('hex'),'c000');
assert.equal(timeouts.size,1);
const sentCount=fourth.sent.length;
for(const fn of Array.from(timers.values()))fn();
assert.equal(fourth.sent.length,sentCount,
 'a missing PINGRESP must not create a second outstanding ping');
for(const [id,fn] of Array.from(timeouts.entries())){timeouts.delete(id);fn();}
assert.equal(unresponsive.connected(),false);
assert.equal(fourth.readyState,3,'missing PINGRESP forcibly retires stale socket');
assert.equal(states.at(-1),'network error');
assert.equal(timers.size,0,'failure cancels keepalive interval');
assert.equal(timeouts.size,0,'failure cancels ping watchdog');
// A stalled FileReader must not pin arbitrarily many inbound Blobs on an
// older tablet; retire the connection and let Remote reconnect safely.
const overloaded=relay.connect(topic,{onStatus(value){states.push(value);}});
const fifth=sentSockets.at(-1);
fifth.open();
fifth.receive([0x20,0x02,0,0]);
fifth.receive([0x90,0x03,0,1,1]);
assert.equal(overloaded.connected(),true);
for(let i=0;i<5;i++)fifth.onmessage({data:{size:900000,bytes:[]}});
assert.equal(overloaded.connected(),false,'buffered input has a finite cap');
assert.equal(fifth.readyState,3,'oversized inbound backlog closes the connection');
assert.equal(states.at(-1),'network overload');
assert.equal(timers.size,0,'overload closes ping interval');
assert.equal(timeouts.size,0,'overload clears handshake timeout');

const tinyFlood=relay.connect(topic,{onStatus(value){states.push(value);}});
const sixth=sentSockets.at(-1);
sixth.open();
sixth.receive([0x20,0x02,0,0]);
sixth.receive([0x90,0x03,0,1,1]);
sixth.onmessage({data:{size:1,bytes:[0]}}); // Keep one Blob read stalled.
for(let i=0;i<129;i++)sixth.receive([0]); // Tiny packets also need a cap.
assert.equal(tinyFlood.connected(),false,'queued frame count is bounded independently of bytes');
assert.equal(sixth.readyState,3);
assert.equal(states.at(-1),'network overload');
// Invalid MQTT framing must retire the socket immediately. Merely reporting
// a protocol error while continuing to trust the stream risks losing packet
// boundaries and accepting later messages under a corrupted connection.
for(const malformed of [[0x30,0x05,0x00],[0x30,0x80,0x80,0x80,0x80,0x00]]){
 const broken=relay.connect(topic,{onStatus(value){states.push(value);}});
 const sock=sentSockets.at(-1);
 sock.open();
 sock.receive([0x20,0x02,0,0]);
 sock.receive([0x90,0x03,0,1,1]);
 assert.equal(broken.connected(),true);
 sock.receive(malformed);
 assert.equal(broken.connected(),false,'invalid frame revokes connection');
 assert.equal(sock.readyState,3,'invalid frame retires the transport');
 assert.equal(states.at(-1),'protocol error');
 assert.equal(timers.size,0,'malformed framing clears keepalive timer');
 assert.equal(timeouts.size,0,'malformed framing clears handshake deadline');
}
// Safari may never complete a FileReader after backgrounding a tab. MQTT
// keepalive can still succeed in that state, so the Blob itself needs a
// deadline. Retire the connection rather than silently dropping a board seed.
const stuck=relay.connect(topic,{onStatus(value){states.push(value);},onMessage(value){messages.push(value);}});
const stuckSocket=sentSockets.at(-1);
stuckSocket.open();
stuckSocket.receive([0x20,0x02,0,0]);
stuckSocket.receive([0x90,0x03,0,1,1]);
assert.equal(stuck.connected(),true);
const unread=encryptedFrame('Stalled_Seed');
stuckSocket.onmessage({data:{size:unread.length,bytes:Array.from(unread)}});
const heldReader=pendingReads.at(-1).reader;
assert.equal(timeouts.size,1,'one stalled Blob reader has a deadline');
const pendingWatchdog=Array.from(timeouts.entries())[0];
timeouts.delete(pendingWatchdog[0]);pendingWatchdog[1]();
assert.equal(stuck.connected(),false,'stalled Safari Blob read must retire authority');
assert.equal(stuckSocket.readyState,3,'timed-out reader closes the socket');
assert.equal(states.at(-1),'network error','session must be told to re-pair and re-seed');
assert.equal(heldReader.onload,null,'closed socket detaches an obsolete Blob callback');
assert.equal(heldReader.onerror,null,'closed socket detaches an obsolete error callback');
assert.equal(timers.size,0,'watchdog failure clears keepalive');
assert.equal(timeouts.size,0,'watchdog failure clears all deadlines');

const promptlyRead=relay.connect(topic,{onStatus(value){states.push(value);},onMessage(value){messages.push(value);}});
const promptSocket=sentSockets.at(-1);
promptSocket.open();
promptSocket.receive([0x20,0x02,0,0]);
promptSocket.receive([0x90,0x03,0,1,1]);
assert.equal(promptlyRead.connected(),true,'prompt fixture must be fully subscribed');
const quick=encryptedFrame('Prompt_Seed');
promptSocket.onmessage({data:{size:quick.length,bytes:Array.from(quick)}});
const completed=pendingReads.pop();
assert.ok(completed,'prompt fixture must create a FileReader');
assert.deepEqual(completed.blob.bytes,Array.from(quick),'prompt fixture must read its own packet');
assert.equal(typeof completed.reader.onload,'function','prompt reader must remain live');
completed.reader.result=Uint8Array.from(completed.blob.bytes).buffer;
completed.reader.onload();
assert.equal(states.at(-1),'connected','normal Blob delivery must keep the socket connected');
assert.equal(timeouts.size,0,'completed FileReader clears its own watchdog');
assert.equal(messages.at(-1),'Prompt_Seed','valid Blob delivers normally');
promptlyRead.close();
assert.equal(timeouts.size,0,'explicit close leaves no Blob deadlines');
assert.equal(timers.size,0,'explicit close leaves no keepalive');

// A read error/abort is not a harmless malformed packet: dropping it might
// drop the sole authoritative seed or board edit. Require a fresh handshake.
for(const event of ['onerror','onabort']){
 const interrupted=relay.connect(topic,{onStatus(value){states.push(value);},onMessage(value){messages.push(value);}});
 const interruptedSocket=sentSockets.at(-1);
 interruptedSocket.open();
 interruptedSocket.receive([0x20,0x02,0,0]);
 interruptedSocket.receive([0x90,0x03,0,1,1]);
 assert.equal(interrupted.connected(),true);
 const lost=encryptedFrame('Unreadable_Seed');
 interruptedSocket.onmessage({data:{size:lost.length,bytes:Array.from(lost)}});
 const held=pendingReads.pop();
 const deliveredBefore=messages.length;
 interruptedSocket.receive(encryptedFrame('Later_Update'));
 assert.equal(messages.length,deliveredBefore,'subsequent frames wait for pending Blob');
 held.reader[event]();
 assert.equal(interrupted.connected(),false,event+' must revoke stream authority');
 assert.equal(interruptedSocket.readyState,3,event+' must retire the socket');
 assert.equal(states.at(-1),'network error',event+' must force re-pair');
 assert.equal(held.reader.onload,null,'failed reader callback must be detached');
 assert.equal(messages.length,deliveredBefore,'out-of-order buffered edits must not leak');
 assert.equal(timers.size,0,'failure clears keepalive');
 assert.equal(timeouts.size,0,'failure clears read watchdog');
}

// Empty or anomalous MQTT payloads must not silently discard authoritative
// Display updates while the transport still appears healthy.
function subscribedSocket(){
 const session=relay.connect(topic,{
  onStatus(value){states.push(value);},
  onMessage(value){messages.push(value);}
 });
 const ws=sentSockets.at(-1);
 ws.open();ws.receive([0x20,0x02,0,0]);ws.receive([0x90,0x03,0,1,1]);
 assert.equal(session.connected(),true);
 return {session,ws};
}
{
 const {session,ws}=subscribedSocket();
 const one=encryptedFrame('View_One');
 const two=encryptedFrame('View_Two');
 ws.onmessage({data:new DataView(Uint8Array.from(one).buffer)});
 ws.onmessage({data:Uint8Array.from(two)});
 assert.deepEqual(messages.slice(-2),['View_One','View_Two'],
  'typed arrays and DataViews preserve encrypted MQTT payload bytes');
 assert.equal(session.connected(),true);
 session.close();
 assert.equal(timers.size,0);assert.equal(timeouts.size,0);
}
for(const anomaly of ['null','short','string']){
 const {session,ws}=subscribedSocket();
 const unreadable=encryptedFrame('Critical_Seed');
 ws.onmessage({data:{size:unreadable.length,bytes:Array.from(unreadable)}});
 const pending=pendingReads.pop();
 assert.ok(pending);
 const received=messages.length;
 pending.reader.result=anomaly==='null'?null:
  anomaly==='string'?'invalid':
   Uint8Array.from(unreadable.subarray(0,-1)).buffer;
 pending.reader.onload();
 assert.equal(session.connected(),false,'bad FileReader result '+anomaly+' must revoke authority');
 assert.equal(ws.readyState,3,'bad FileReader result retires MQTT socket');
 assert.equal(states.at(-1),'network error');
 assert.equal(messages.length,received,'bad read must not emit partial plaintext');
 assert.equal(timers.size,0);assert.equal(timeouts.size,0);
}
for(const anomaly of ['text','empty','invalid-utf8']){
 const {session,ws}=subscribedSocket();
 if(anomaly==='text')ws.onmessage({data:'unexpected text'});
 else if(anomaly==='empty')ws.receive([]);
 else ws.receive(frame(0x30,Buffer.concat([prefix(topic),Buffer.from([0xff])])));
 assert.equal(session.connected(),false,'invalid MQTT '+anomaly+' must revoke authority');
 assert.equal(ws.readyState,3);
 assert.equal(states.at(-1),'protocol error');
 assert.equal(timers.size,0);assert.equal(timeouts.size,0);
}
{
 const {session,ws}=subscribedSocket();
 ws.send=function(){throw Error('suspended Safari socket');};
 assert.equal(session.publish('Valid_Encrypted'),false,
  'failed socket sends return false rather than throwing to callers');
 assert.equal(session.connected(),false,'socket send failure forces re-pair');
 assert.equal(states.at(-1),'network error');
 assert.equal(timers.size,0);assert.equal(timeouts.size,0);
}
// Fatal packets in the same WebSocket message must stop decoding immediately.
// A later SUBACK cannot re-emit "connected" after a rejected CONNACK.
{
 const bad=relay.connect(topic,{onStatus(value){states.push(value);}});
 const ws=sentSockets.at(-1);
 ws.open();
 ws.receive([0x20,0x02,0,5,0x90,0x03,0,1,1]);
 assert.equal(bad.connected(),false);
 assert.equal(ws.readyState,3);
 assert.equal(states.at(-1),'broker rejected connection');
 assert.equal(timers.size,0);assert.equal(timeouts.size,0);
}
// Even FileReader construction can fail on a memory-constrained Safari tab.
// In that case retire the relay and re-request the authoritative board.
{
 const FileReader=root.FileReader;
 root.FileReader=class UnavailableReader {
  constructor(){throw Error('out of memory');}
 };
 try{
  const {session,ws}=subscribedSocket();
  const seed=encryptedFrame('Construction_Seed');
  ws.onmessage({data:{size:seed.length,bytes:Array.from(seed)}});
  assert.equal(session.connected(),false,'FileReader constructor failure revokes authority');
  assert.equal(ws.readyState,3);
  assert.equal(states.at(-1),'network error');
  assert.equal(timers.size,0);assert.equal(timeouts.size,0);
 }finally{root.FileReader=FileReader;}
}
console.log('Dilapidated Remote MQTT: ordered and intact binary frames, reader integrity, failed-send recovery, suspended-reader deadlines and liveness passed.');
