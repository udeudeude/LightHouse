/* Minimal MQTT 3.1.1/WebSocket transport for Dilapidated Remote.
 * Compatible with the broker/topic used by modern Lighthouse.
 * All application data MUST be encrypted by remote-wire.js before publish.
 * No board access, persistent pairing credentials or unencrypted fallback.
 */
(function(root){
 'use strict';
 var broker='wss://broker.emqx.io:8084/mqtt',maximum=1048576;
 function utf8(value){
  if(root.TextEncoder)return new root.TextEncoder().encode(value);
  var raw=unescape(encodeURIComponent(value)),a=new Uint8Array(raw.length);
  for(var i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);
  return a;
 }
 function fromUtf8(a){
  if(root.TextDecoder)return new root.TextDecoder('utf-8',{fatal:true}).decode(a);
  var s='';for(var i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);
  return decodeURIComponent(escape(s));
 }
 function join(chunks){
  var n=0,i,at=0;for(i=0;i<chunks.length;i++)n+=chunks[i].length;
  var result=new Uint8Array(n);
  for(i=0;i<chunks.length;i++){result.set(chunks[i],at);at+=chunks[i].length;}
  return result;
 }
 function word(n){return new Uint8Array([n>>8&255,n&255]);}
 function string(value){var bytes=utf8(value);if(bytes.length>65535)throw Error('MQTT string too long');return join([word(bytes.length),bytes]);}
 function packet(header,body){
  var n=body.length,out=[header],digit;
  do{digit=n%128;n=Math.floor(n/128);out.push(digit|(n?128:0));}while(n);
  return join([new Uint8Array(out),body]);
 }
 function clientId(){
  var c=root.crypto;if(!c||!c.getRandomValues)throw Error('Secure random values unavailable.');
  var bytes=new Uint8Array(9),hex='';c.getRandomValues(bytes);
  for(var i=0;i<bytes.length;i++)hex+=('0'+bytes[i].toString(16)).slice(-2);
  return 'lh-'+hex;
 }
 function connect(topic,callbacks){
  if(!/^lighthouse\/remote\/v1\/[A-Za-z0-9_-]{16}$/.test(topic))
   throw Error('Invalid Remote relay topic.');
  if(!root.WebSocket)throw Error('This browser does not support WebSocket.');
  callbacks=callbacks||{};
  var socket=new root.WebSocket(broker,'mqtt'),connected=false,closed=false,
   ping=null,pongTimer=null,handshakeTimer=null,requestId=1;
  socket.binaryType='arraybuffer';
  function status(value){
   if(callbacks.onStatus)callbacks.onStatus(value);
  }
  // Older mobile browsers may leave an apparently open WebSocket stranded
 // after Wi-Fi disappears. Bound both the initial MQTT handshake and the
 // response to each keepalive ping, rather than trusting socket.onclose.
 function clearWatchdogs(){
  if(ping!==null){root.clearInterval(ping);ping=null;}
  if(pongTimer!==null){root.clearTimeout(pongTimer);pongTimer=null;}
  if(handshakeTimer!==null){root.clearTimeout(handshakeTimer);handshakeTimer=null;}
  stopBlobRead();
 }
 function fail(reason){
  if(closed)return;
  connected=false;clearWatchdogs();status(reason);
  // A subscriber can synchronously call close() from onStatus.
  if(!closed){closed=true;try{socket.close();}catch(e){}}
 }
 function send(buffer){socket.send(buffer);}
  function subscribe(){
   send(packet(0x82,join([word(requestId),string(topic),new Uint8Array([1])])));
  }
  function decode(bytes){
   // A zero-byte WebSocket message is not a valid MQTT packet. It may also
   // indicate a silently failed binary conversion; do not lose the seed.
   if(!bytes.length){fail('protocol error');return;}
   var i=0;
   while(i<bytes.length&&!closed){
    var header=bytes[i++],length=0,multiplier=1,digit,count=0;
    do{
     if(i>=bytes.length||count++>=4){fail('protocol error');return;}
     digit=bytes[i++];length+=(digit&127)*multiplier;multiplier*=128;
    }while(digit&128);
    if(length>maximum||i+length>bytes.length){fail('protocol error');return;}
    var start=i,end=i+length,type=header>>4;
    if(type===2){
     if(length!==2||bytes[start+1]!==0){fail('broker rejected connection');return;}
     subscribe();
    }else if(type===9){
     if(length>=3&&bytes[start]===0&&bytes[start+1]===requestId&&bytes[start+2]<128){
      connected=true;
      if(handshakeTimer!==null){root.clearTimeout(handshakeTimer);handshakeTimer=null;}
      status('connected');
     }else fail('subscription rejected');
    }else if(type===13){
     // MQTT PINGRESP has a zero-length body. Do not allow malformed frames
     // to reset a pending liveness deadline.
     if(length===0&&pongTimer!==null){
      root.clearTimeout(pongTimer);pongTimer=null;
     }
    }else if(type===3){
     if(length>=2){
      var nameLength=bytes[start]*256+bytes[start+1],payloadStart=start+2+nameLength;
      var qos=(header>>1)&3;
      if(payloadStart<=end&&qos<=1){
       var name=fromUtf8(bytes.subarray(start+2,payloadStart));
       var packetId=null;
       if(qos===1&&payloadStart+2<=end){
        packetId=bytes[payloadStart]*256+bytes[payloadStart+1];
        payloadStart+=2;
       }
       if(name===topic&&payloadStart<=end&&connected){
        // Invalid UTF-8 or ciphertext is an unreliable transport frame,
        // potentially the sole authoritative board seed. Never continue
        // paired after discarding it. User callback failures are separate.
        var encrypted;
        try{encrypted=fromUtf8(bytes.subarray(payloadStart,end));}
        catch(e){fail('protocol error');return;}
        if(!encrypted.length||encrypted.length>maximum||
           !/^[A-Za-z0-9_-]+$/.test(encrypted)){
         fail('protocol error');return;
        }
        if(callbacks.onMessage){
         try{callbacks.onMessage(encrypted);}
         catch(e){status('invalid message');}
        }
       }
       if(packetId!==null)send(new Uint8Array([0x40,0x02,packetId>>8,packetId&255]));
      }
     }
    }
    i=end;
   }
  }
  socket.onopen=function(){
   if(closed)return;
   var protocol=new Uint8Array([0,4,77,81,84,84,4,2,0,20]);
   try{send(packet(0x10,join([protocol,string(clientId())])));}
   catch(e){fail('network error');return;}
   ping=root.setInterval(function(){
    if(!connected||closed||pongTimer!==null)return;
    try{send(new Uint8Array([0xC0,0]));}
    catch(e){fail('network error');return;}
    pongTimer=root.setTimeout(function(){
     pongTimer=null;fail('network error');
    },15000);
   },10000);
   status('handshaking');
  };
  // Older Safari may deliver WebSocket binary messages as Blobs even when
  // binaryType is arraybuffer. FileReader completes asynchronously. Without
  // an ordered queue, a later packet can overtake an earlier one, causing
  // Remote replay protection to discard a legitimate control/board message.
  // Bound buffered data to avoid retaining unbounded Blobs on small iPads.
  var incoming=[],bufferedBytes=0,readingBlob=false,activeReader=null,readDeadline=null,
   maxBuffered=4*maximum,maxQueuedPackets=128;
  // A suspended Safari FileReader can strand the entire ordered MQTT stream
  // forever even while the socket still answers PINGREQ. Discarding a single
  // encrypted frame is unsafe: it may be the Display's authoritative seed.
  // Retire the socket on timeout so the session re-pairs and re-seeds.
  function finishBlobRead(reader){
   if(readDeadline!==null){root.clearTimeout(readDeadline);readDeadline=null;}
   if(activeReader===reader)activeReader=null;
   reader.onload=null;reader.onerror=null;reader.onabort=null;
   readingBlob=false;
  }
  function stopBlobRead(){
   if(readDeadline!==null){root.clearTimeout(readDeadline);readDeadline=null;}
   if(activeReader){
    var reader=activeReader;activeReader=null;
    reader.onload=null;reader.onerror=null;reader.onabort=null;
    try{if(typeof reader.abort==='function')reader.abort();}catch(e){}
   }
   readingBlob=false;incoming.length=0;bufferedBytes=0;
  }
  function drainIncoming(){
   if(closed||readingBlob)return;
   while(incoming.length&&!closed){
    var next=incoming.shift(),data=next.data;
    if(data instanceof ArrayBuffer||
       Object.prototype.toString.call(data)==='[object ArrayBuffer]'){
     bufferedBytes-=next.size;
     try{decode(new Uint8Array(data));}catch(e){fail('protocol error');}
     continue;
    }
    // WebSockets normally use ArrayBuffer, but some polyfills deliver a
    // typed view. new Uint8Array(DataView) produces an EMPTY view; reading
    // its actual backing bytes avoids silently losing an encrypted seed.
    if(root.ArrayBuffer&&root.ArrayBuffer.isView&&root.ArrayBuffer.isView(data)){
     bufferedBytes-=next.size;
     try{decode(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));}
     catch(e){fail('protocol error');}
     continue;
    }
    if(root.FileReader&&data&&typeof data.size==='number'){
     readingBlob=true;
     // Creating a FileReader itself can fail under Safari memory pressure.
     // Do not leave a dropped packet on a socket which still claims pairing.
     var reader;
     try{reader=new root.FileReader();}
     catch(e){fail('network error');return;}
     activeReader=reader;
     reader.onload=function(){
      var result=reader.result;
      finishBlobRead(reader);
      if(!closed){
       bufferedBytes-=next.size;
       // Safari must return exactly the requested bytes. Null, a string or
       // a truncated buffer can otherwise decode as an empty MQTT stream.
       // Retire the connection so Remote requests a fresh Display seed.
       if(Object.prototype.toString.call(result)!=='[object ArrayBuffer]'||
          result.byteLength!==next.size){fail('network error');return;}
       try{decode(new Uint8Array(result));}catch(e){fail('protocol error');}
       drainIncoming();
      }
     };
     reader.onerror=function(){
      finishBlobRead(reader);
      // A failed read can discard a Display seed or the sole copy of a
      // change. Force a fresh authenticated handshake instead of skipping
      // a ciphertext frame and continuing from an inconsistent board.
      fail('network error');
     };
     // Safari can abort a pending Blob read during memory pressure or page
     // suspension. Re-pair rather than skipping authoritative ciphertext.
     reader.onabort=reader.onerror;
     readDeadline=root.setTimeout(function(){
      readDeadline=null;
      fail('network error');
     },15000);
     try{reader.readAsArrayBuffer(data);}
     catch(e){finishBlobRead(reader);fail('network error');return;}
     return;
    }
    // Unknown binary shape (or Blob without a working FileReader) must not
    // disappear while the transport continues reporting itself connected.
    fail('protocol error');
    return;
   }
  }
  socket.onmessage=function(message){
   if(closed)return;
   var data=message.data;
   var size=data&&typeof data.byteLength==='number'?data.byteLength:
    root.FileReader&&data&&typeof data.size==='number'?data.size:-1;
   if(!isFinite(size)||size<0){fail('protocol error');return;}
   if(size>maximum+1024){fail('protocol error');return;}
   if(bufferedBytes+size>maxBuffered||incoming.length>=maxQueuedPackets){fail('network overload');return;}
   incoming.push({data:data,size:size});bufferedBytes+=size;
   drainIncoming();
  };
  socket.onerror=function(){fail('network error');};
  socket.onclose=function(){
   connected=false;clearWatchdogs();
   if(!closed){closed=true;status('disconnected');}
  };
  status('connecting');
  handshakeTimer=root.setTimeout(function(){
   handshakeTimer=null;
   if(!connected)fail('network error');
  },15000);
  return {
   publish:function(encrypted){
    if(!connected||closed||typeof encrypted!=='string'||encrypted.length>maximum||
      !/^[A-Za-z0-9_-]+$/.test(encrypted))return false;
    try{send(packet(0x30,join([string(topic),utf8(encrypted)])));return true;}
    catch(e){fail('network error');return false;}
   },
   connected:function(){return connected&&!closed;},
   close:function(){
    if(closed)return;
    closed=true;connected=false;
    clearWatchdogs();
    if(socket.readyState===1){
     try{send(new Uint8Array([0xE0,0]));}catch(e){}
    }
    try{socket.close();}catch(e){}
    status('closed');
   }
  };
 }
 root.DilapidatedRemoteRelay={connect:connect};
})(typeof window!=='undefined'?window:this);
