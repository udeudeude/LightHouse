/* Remote wire compatibility for the lightweight board.
 * Matches lib/application/remote_session.dart, including its intentionally
 * unusual nonce || authentication-tag || ciphertext wire layout.
 * No network connections or board mutations are performed by this module.
 * ES5 syntax; Web Crypto support must be feature-detected on older Safari.
 */
(function(root){
 'use strict';
 var salt='LightHouse Remote pairing code v1';
 var topicPrefix='lighthouse/remote/v1/';
 function normalize(code){return String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
 function usable(){
  var c=root.crypto,subtle=c&&c.subtle;
  return !!(c&&c.getRandomValues&&subtle&&subtle.importKey&&
   subtle.deriveBits&&subtle.encrypt&&subtle.decrypt&&root.btoa&&root.atob);
 }
 function utf8(s){
  if(root.TextEncoder)return new root.TextEncoder().encode(s);
  var binary=unescape(encodeURIComponent(s)),out=new Uint8Array(binary.length);
  for(var i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
  return out;
 }
 function fromUtf8(bytes){
  if(root.TextDecoder)return new root.TextDecoder('utf-8',{fatal:true}).decode(bytes);
  var s='';for(var i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
 }
 function b64url(bytes){
  var binary='';for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
  return root.btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 function unb64(value){
  if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value)||value.length%4===1)throw Error('Invalid base64url');
  var binary=root.atob(value.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((value.length+3)%4));
  var out=new Uint8Array(binary.length);
  for(var i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
  return out;
 }
 function derive(code){
  var normalized=normalize(code);
  if(normalized.length!==6)return Promise.reject(Error('Use exactly six pairing characters.'));
  if(!usable())return Promise.reject(Error('This Safari version cannot use encrypted Remote (Web Crypto unavailable).'));
  var subtle=root.crypto.subtle;
  return subtle.importKey('raw',utf8(normalized),'PBKDF2',false,['deriveBits'])
   .then(function(k){
    return subtle.deriveBits({name:'PBKDF2',salt:utf8(salt),iterations:100000,hash:'SHA-256'},k,384);
   }).then(function(bits){
    var derived=new Uint8Array(bits);
    var roomId=b64url(derived.subarray(0,12));
    return subtle.importKey('raw',derived.subarray(16,48),'AES-GCM',false,['encrypt','decrypt'])
     .then(function(key){return {roomId:roomId,topic:topicPrefix+roomId,key:key,subtle:subtle};});
   });
 }
 function seal(session,envelope){
  if(!session||!session.key||!session.subtle) return Promise.reject(Error('No Remote session key.'));
  var nonce=new Uint8Array(12);
  root.crypto.getRandomValues(nonce);
  return session.subtle.encrypt({name:'AES-GCM',iv:nonce,tagLength:128},
    session.key,utf8(JSON.stringify(envelope))).then(function(buffer){
    var encrypted=new Uint8Array(buffer),cipherLength=encrypted.length-16;
    var packet=new Uint8Array(nonce.length+encrypted.length);
    packet.set(nonce,0);
    // Dart cryptography places the 16-byte MAC before the ciphertext;
    // Web Crypto places the same MAC after it.
    packet.set(encrypted.subarray(cipherLength),12);
    packet.set(encrypted.subarray(0,cipherLength),28);
    return b64url(packet);
   });
 }
 function open(session,wire){
  if(!session||!session.key||!session.subtle)return Promise.resolve(null);
  var packet;
  try{packet=unb64(wire);}catch(e){return Promise.resolve(null);}
  if(packet.length<29)return Promise.resolve(null);
  var ciphertext=new Uint8Array(packet.length-12);
  ciphertext.set(packet.subarray(28),0);
  ciphertext.set(packet.subarray(12,28),packet.length-28);
  return session.subtle.decrypt({name:'AES-GCM',iv:packet.subarray(0,12),tagLength:128},
   session.key,ciphertext).then(function(bytes){
    try{
     var value=JSON.parse(fromUtf8(new Uint8Array(bytes)));
     return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
    }catch(e){return null;}
   },function(){return null;});
 }
 root.DilapidatedRemoteWire={
  normalizeCode:normalize,supported:usable,derive:derive,seal:seal,open:open
 };
})(typeof window!=='undefined'?window:this);
