// Deterministic interoperability checks against the modern Flutter Remote
// PBKDF2 and AES-GCM wire format. This does not claim broker or device parity.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
const ctx={crypto:crypto.webcrypto,btoa,atob,TextEncoder,TextDecoder,
 Uint8Array,Array,Promise,JSON,decodeURIComponent,encodeURIComponent,unescape,escape};
ctx.window=ctx;
vm.runInNewContext(fs.readFileSync('dilapidated/remote-wire.js','utf8'),ctx,{
 filename:'dilapidated/remote-wire.js'});
const wire=ctx.DilapidatedRemoteWire;
function url64(bytes){return Buffer.from(bytes).toString('base64url');}
async function main(){
 assert.equal(wire.supported(),true);
 assert.equal(wire.normalizeCode(' aBc-234 '),'ABC234');
 assert.equal(wire.normalizeCode('a-b.c!'),'ABC');
 await assert.rejects(wire.derive('abc'),/six pairing characters/);
 const pair=await wire.derive('ab-c 234');
 const raw=crypto.pbkdf2Sync('ABC234','LightHouse Remote pairing code v1',
  100000,48,'sha256');
 assert.equal(pair.roomId,url64(raw.subarray(0,12)),
  'Pairing derives identical modern Lighthouse relay room.');
 assert.equal(pair.topic,'lighthouse/remote/v1/'+pair.roomId);
 const envelope={sender:'senderABC123',sequence:17,kind:'app',payload:{
  kind:'hello',payload:{role:'display',note:'🧪 Remote parity'}}};
 const encoded=await wire.seal(pair,envelope);
 assert.match(encoded,/^[A-Za-z0-9_-]+$/);
 const packet=Buffer.from(encoded,'base64url');
 assert.equal(packet.length>28,true);
 const nonce=packet.subarray(0,12),tag=packet.subarray(12,28);
 const decipher=crypto.createDecipheriv('aes-256-gcm',raw.subarray(16,48),nonce);
 decipher.setAuthTag(tag);
 const fromJs=Buffer.concat([decipher.update(packet.subarray(28)),decipher.final()]);
 assert.deepEqual(JSON.parse(fromJs.toString('utf8')),envelope,
  'Node/Dart-compatible receiver authenticates the exact JavaScript packet.');
 const fromJsAgain=await wire.open(pair,encoded);
 assert.equal(JSON.stringify(fromJsAgain),JSON.stringify(envelope));
 // A reverse packet uses a nonrandom test nonce to make the vector stable.
 const iv=Buffer.from('00112233445566778899aabb','hex');
 const cipher=crypto.createCipheriv('aes-256-gcm',raw.subarray(16,48),iv);
 const encrypted=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(envelope))),cipher.final()]);
 const reverse=url64(Buffer.concat([iv,cipher.getAuthTag(),encrypted]));
 assert.equal(JSON.stringify(await wire.open(pair,reverse)),JSON.stringify(envelope),
  'JavaScript decrypts the Dart-compatible tag-before-ciphertext envelope.');
 const changed=Buffer.from(packet);
 changed[changed.length-1]^=1;
 assert.equal(await wire.open(pair,url64(changed)),null,
  'Message tampering fails authenticated decryption.');
 assert.equal(await wire.open(pair,'!!!!'),null);
 assert.equal(await wire.open(pair,url64(Buffer.alloc(28))),null);
 const wrong=await wire.derive('ABC235');
 assert.equal(await wire.open(wrong,encoded),null,
  'Different pairing codes cannot decrypt this session.');
 const noCrypto={btoa,atob,Promise};
 noCrypto.window=noCrypto;
 vm.runInNewContext(fs.readFileSync('dilapidated/remote-wire.js','utf8'),noCrypto);
 assert.equal(noCrypto.DilapidatedRemoteWire.supported(),false,
  'Older browsers without Web Crypto are explicitly unsupported.');
 await assert.rejects(noCrypto.DilapidatedRemoteWire.derive('ABC234'),/Web Crypto unavailable/);
 console.log('Dilapidated Remote wire: modern pairing and authenticated encryption interop passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
