// Test the MQTT 3.1.1 frame implementation without depending on an
// external broker. Live network and physical old-Safari acceptance are separate.
'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const assert=require('node:assert/strict');
const sentSockets=[],timers=new Map(),states=[],messages=[];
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
 clearInterval(id){timers.delete(id);}};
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
for(const fn of timers.values())fn();
assert.deepEqual(socket.sent.at(-1),Buffer.from([0xC0,0]),'keepalive PINGREQ');
connection.close();
assert.equal(connection.connected(),false);
assert.equal(timers.size,0,'closing connection must remove timer');
assert.deepEqual(socket.sent.at(-1),Buffer.from([0xE0,0]),'send DISCONNECT');
assert.equal(states.at(-1),'closed');
assert.equal(connection.publish('C1f_Encrypted'),false);
const rejected=relay.connect(topic,{onStatus(s){states.push(s);}});
const second=sentSockets[1];second.open();second.receive([0x20,0x02,0,5]);
assert.equal(rejected.connected(),false);
assert.equal(states.at(-1),'broker rejected connection');
rejected.close();
console.log('Dilapidated Remote MQTT: handshake, subscription, encrypted publish, QoS1, and lifecycle passed.');
