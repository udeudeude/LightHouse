// Two independent actual browser boards pair through an in-process MQTT 3.1.1
// WebSocket broker. Browser Web Crypto encrypts every application frame.
// This is a controlled relay acceptance fixture, NOT an old-iPad hardware test
// or proof of a paired production Flutter endpoint.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {WebSocketServer}=require('ws');
const {chromium,webkit}=require('playwright');
const root=path.resolve(process.argv[2]||'build/web/dilapidated');
const results=[];
function listen(server){return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));}
function close(server){return new Promise(resolve=>server.close(resolve));}
function variable(n){const a=[];do{let v=n%128;n=Math.floor(n/128);a.push(v|(n?128:0));}while(n);return Buffer.from(a);}
function frame(type,body){return Buffer.concat([Buffer.from([type]),variable(body.length),body]);}
function mqttBroker(){
 const clients=new Set();let counter=0;
 const wss=new WebSocketServer({host:'127.0.0.1',port:0,path:'/mqtt'});
 const broker={wss,clients,hold:false,holdFrom:null,held:[],record:[],closedCount:0};
 wss.on('connection',socket=>{
  const client={socket,id:++counter,topics:new Set()};
  clients.add(client);
  socket.on('close',()=>{clients.delete(client);broker.closedCount++;});
  socket.on('message',(data,isBinary)=>{
   if(!isBinary)return;
   const buffer=Buffer.from(data);let i=0;
   while(i<buffer.length){
    const header=buffer[i++];let len=0,mul=1,d;
    do{if(i>=buffer.length)throw Error('Truncated MQTT length');d=buffer[i++];len+=(d&127)*mul;mul*=128;}while(d&128);
    const bytes=buffer.subarray(i,i+len);i+=len;
    if(bytes.length!==len)throw Error('Truncated MQTT frame');
    const kind=header>>4;
    if(kind===1)socket.send(Buffer.from([0x20,2,0,0]));
    else if(kind===8){
     const id=bytes.subarray(0,2),n=bytes.readUInt16BE(2),topic=bytes.subarray(4,4+n).toString('utf8');
     client.topics.add(topic);
     socket.send(Buffer.from([0x90,3,id[0],id[1],1]));
    }else if(kind===3){
     const n=bytes.readUInt16BE(0),topic=bytes.subarray(2,2+n).toString('utf8');
     const encrypted=bytes.subarray(2+n).toString('utf8');
     if(!topic.startsWith('lighthouse/remote/v1/')||!/^[A-Za-z0-9_-]+$/.test(encrypted))
      throw Error('Unexpected unencrypted MQTT publication');
     broker.record.push({from:client.id,topic,length:encrypted.length});
     const delivery=frame(0x30,Buffer.concat([bytes.subarray(0,2+n),Buffer.from(encrypted)]));
     for(const peer of clients){
      if(!peer.topics.has(topic)||peer.socket.readyState!==1)continue;
      if(broker.hold&&client.id===broker.holdFrom&&peer.id!==client.id)broker.held.push({peer,delivery});
      else peer.socket.send(delivery);
     }
    }else if(kind===12)socket.send(Buffer.from([0xd0,0]));
    else if(kind===14)socket.close();
   }
  });
 });
 broker.flushReverse=()=>{const messages=broker.held.splice(0).reverse();for(const {peer,delivery} of messages)
  if(peer.socket.readyState===1)peer.socket.send(delivery);};
 return broker;
}
const staticServer=http.createServer((req,res)=>{
 const name=(req.url||'').split('?')[0].replace(/^\/+/,'');
 if(!/^(board\.html|remote-(?:wire|relay|session|ui)\.js|menu-navigation\.js|language-ui\.js|language-accessibility\.js|dice-(?:bubble|geometry)\.js|zendo-(?:stones|rules)\.js)$/.test(name))
  return res.writeHead(404).end();
 try{
  const data=fs.readFileSync(path.join(root,name));
  res.writeHead(200,{'Content-Type':name.endsWith('.js')?'application/javascript':'text/html','Cache-Control':'no-store'});
  res.end(data);
 }catch(error){res.writeHead(500).end(String(error));}
});
async function runEngine(name,engine,origin,brokerPort,broker){
 let browser=null,displayContext=null,controllerContext=null,display=null,controller=null;
 const result={browser:name,checks:[],screenshots:[],errors:[]};
 try{
  browser=await engine.launch({headless:true});
  displayContext=await browser.newContext({viewport:{width:414,height:896}});
  controllerContext=await browser.newContext({viewport:{width:414,height:896}});
  const inject=({port})=>{
   const Native=window.WebSocket;
   function Relay(url,protocols){
    const dest=String(url)==='wss://broker.emqx.io:8084/mqtt'?'ws://127.0.0.1:'+port+'/mqtt':url;
    return new Native(dest,protocols);
   }
   Relay.prototype=Native.prototype;
   ['CONNECTING','OPEN','CLOSING','CLOSED'].forEach(key=>Relay[key]=Native[key]);
   window.WebSocket=Relay;
  };
  await displayContext.addInitScript(inject,{port:brokerPort});
  await controllerContext.addInitScript(inject,{port:brokerPort});
  display=await displayContext.newPage();
  controller=await controllerContext.newPage();
  for(const p of [display,controller])p.on('pageerror',e=>result.errors.push(e.message));
  await Promise.all([display.goto(origin+'/board.html'),controller.goto(origin+'/board.html')]);
  const initial={format:'lighthouse-board',version:4,title:'Authoritative from Display',
    underlay:'none',elements:[{id:'relay-piece',kind:'pyramid',size:'large',pose:'upright',
      headingDegrees:0,illumination:'wall',position:{xMm:22,yMm:28}}],structures:[]};
  await display.evaluate(value=>window.DilapidatedRemoteBoard.applyProposal(value,'seed'),initial);
  const before=await controller.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
  // Capture the genuine session objects without altering production modules.
  for(const p of [display,controller])await p.evaluate(()=>{
   const mod=window.DilapidatedRemoteSession,create=mod.create;
   mod.create=function(code,role,callbacks){
    const session=create(code,role,callbacks);window.__pairedRemoteSession=session;return session;
   };
  });
  await controller.evaluate(()=>{
   document.getElementById('remoteRole').value='controller';
   document.getElementById('remoteCode').value='ABC234';
   document.getElementById('remoteConnect').click();
  });
  await controller.waitForFunction(()=>/Waiting for peer|Connecting to encrypted relay|Waiting for the Table Display board/i.test(
   document.getElementById('remoteStatus').textContent),null,{timeout:15000});
  if(before!==await controller.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState())))
   throw Error('Controller changed local board before the Display seed');
  result.checks.push('Controller edits locked pending authoritative seed');
  await display.evaluate(()=>{
   document.getElementById('remoteRole').value='display';
   document.getElementById('remoteCode').value='ABC234';
   document.getElementById('remoteConnect').click();
  });
  await controller.waitForFunction(()=>window.DilapidatedRemoteBoard.exportState().title==='Authoritative from Display'
   &&/Controller connected/.test(document.getElementById('remoteStatus').textContent),
   null,{timeout:11000});
  result.checks.push('Encrypted MQTT pairing, Display seed, source-structured board transfer');
  const both=await Promise.all([display,controller].map(p=>p.evaluate(()=>({
   paired:window.DilapidatedRemoteUI.active(),
   state:window.DilapidatedRemoteBoard.exportState(),
   keySaved:Object.keys(localStorage).some(k=>/remote.?code|pair.?code/i.test(k))
  }))));
  if(!both.every(x=>x.paired&&!x.keySaved)||both[1].state.elements.length!==1||
      both[1].state.elements[0].id!=='relay-piece')
   throw Error('Paired state, board integrity or pairing-code privacy: '+JSON.stringify(both));
  result.checks.push('Both real browsers paired, identical pieces, no persisted pairing codes');
  const initialDisplay=JSON.stringify(both[0].state);
  // UI edit, not a direct board adapter mutation: tip the Controller pyramid.
  const p=both[1].state.elements[0].position;
  const ppm=await controller.evaluate(()=>window.DilapidatedRemoteBoard.dimensions().pixelsPerMm);
  await controller.mouse.move(p.xMm*ppm,p.yMm*ppm);
  await controller.mouse.down();
  await controller.mouse.move(p.xMm*ppm+95,p.yMm*ppm,{steps:9});
  await controller.mouse.up();
  await controller.waitForFunction(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose==='flat');
  await display.waitForFunction(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose==='flat',
    null,{timeout:15000});
  result.checks.push('Actual Controller Canvas gesture, encrypted proposal and Display adoption');
  // The controlled broker can reverse Display acknowledgement deliveries.
  // The Controller connects first; the Display is the later MQTT client.
  // Hold authoritative Display acknowledgements, never Controller proposals.
  broker.holdFrom=Math.max(...[...broker.clients].map(peer=>peer.id));
  broker.hold=true;
  await controller.locator('#undo').evaluate(el=>el.click());
  await controller.waitForFunction(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose==='upright');
  await display.waitForFunction(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose==='upright');
  await new Promise(r=>setTimeout(r,400));
  const ackCount=broker.held.length;broker.hold=false;broker.flushReverse();
  if(ackCount===0)throw Error('Delayed acknowledgement fixture intercepted no Display packets');
  await new Promise(r=>setTimeout(r,350));
  const finalStates=await Promise.all([display,controller].map(p=>p.evaluate(()=>window.DilapidatedRemoteBoard.exportState())));
  if(finalStates.some(x=>x.elements[0].pose!=='upright'||x.title!==initial.title)||
     JSON.stringify(finalStates[0])!==initialDisplay)
   throw Error('Delayed/reversed encrypted acknowledgments corrupted board: '+JSON.stringify(finalStates));
  result.checks.push('Undo after Controller proposal and reversed/delayed relay acknowledgments ('+ackCount+' packets)');
  // Cross-edition application shapes from the actual modern Dart source:
  // runtimeProposal, normalized physical millimeters, per-ID opacity,
  // and the Display's runtime echo must never enter portable table data.
  const beforeToy=await display.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
  const sent=await controller.evaluate(()=>window.__pairedRemoteSession.sendApp('runtimeProposal',{
   role:'controller',origin:window.__pairedRemoteSession.clientId,
   activeToys:['turnTimer','redSweep'],
   turnTimerProgress:.35,redSweepY:.31,
   effectOpacities:{'relay-piece':.42},
   burstCenter:{xMm:22,yMm:28},burstProgress:.55,
   roundedTriangleTips:false
  }));
  if(!sent)throw Error('Encrypted modern-shaped spatial runtime did not publish');
  await display.waitForFunction(()=>{
   const s=window.DilapidatedRemoteBoard.remoteRuntimeState();
   return s&&s.turnTimerProgress===.35&&s.redSweepY===.31&&
    s.effectOpacities['relay-piece']===.42&&s.burstCenter.xMm===22;
  },null,{timeout:12000});
  const afterToy=await display.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
  if(beforeToy!==afterToy)throw Error('Transient Remote toy frame changed the saved Display board');
  result.checks.push('Encrypted modern-shaped physical toy frames, light privacy and immutable saved board');
  // Force a genuine socket failure and verify a new relay epoch recovers via
  // another authoritative seed, not the previous Controller's editable copy.
  for(const peer of [...broker.clients])peer.socket.terminate();
  await controller.waitForFunction(()=>!window.DilapidatedRemoteUI.active(),
   null,{timeout:12000});
  const interrupted=await controller.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
  await controller.mouse.move(p.xMm*ppm,p.yMm*ppm);
  await controller.mouse.down();
  await controller.mouse.move(p.xMm*ppm+100,p.yMm*ppm,{steps:8});
  await controller.mouse.up();
  if(interrupted!==await controller.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState())))
   throw Error('Controller edited during interrupted Remote authority');
  await controller.waitForFunction(()=>/Controller connected/.test(
   document.getElementById('remoteStatus').textContent)&&window.DilapidatedRemoteUI.active(),
   null,{timeout:30000});
  const reseeded=await controller.evaluate(()=>window.DilapidatedRemoteBoard.exportState());
  if(JSON.stringify(reseeded)!==initialDisplay)
   throw Error('Reconnect did not reseed the Controller from the Display');
  result.checks.push('Live socket loss, locked Controller gesture, reconnect and authoritative reseed');
  // A second Controller must not quietly take over the same paired authority.
  const thirdContext=await browser.newContext({viewport:{width:414,height:896}});
  await thirdContext.addInitScript(inject,{port:brokerPort});
  const third=await thirdContext.newPage();
  try{
   await third.goto(origin+'/board.html');
   await third.evaluate(()=>{
    document.getElementById('remoteRole').value='controller';
    document.getElementById('remoteCode').value='ABC234';
    document.getElementById('remoteConnect').click();
   });
   await display.waitForFunction(()=>/Multiple Remote Controllers detected/.test(
    document.getElementById('remoteStatus').textContent),null,{timeout:25000});
   const afterMulti=await display.evaluate(()=>window.DilapidatedRemoteBoard.exportState());
   if(JSON.stringify(afterMulti)!==initialDisplay)throw Error('Second Controller corrupted authoritative board');
   result.checks.push('Second Controller fails closed without silent authority transfer or board corruption');
  }finally{await thirdContext.close();}
  await display.screenshot({path:'remote-paired-atlas/'+name+'-display.png',fullPage:true});
  await controller.screenshot({path:'remote-paired-atlas/'+name+'-controller.png',fullPage:true});
  result.screenshots.push(name+'-display.png',name+'-controller.png');
  if(result.errors.length)throw Error('Uncaught browser errors: '+result.errors.join('; '));
  result.status='passed';
 }catch(e){
  result.status='failed';result.error=String(e.stack||e);
  result.diagnostics={
   mqttPublications:broker.record.slice(-50),brokerConnections:broker.closedCount,
   clients:[...broker.clients].map(x=>({id:x.id,topics:[...x.topics],open:x.socket.readyState===1})),
  };
  for(const [role,page] of [['display',display],['controller',controller]]){
   if(!page)continue;
   try{
    result.diagnostics[role]=await page.evaluate(()=>({
     status:document.getElementById('remoteStatus').textContent,
     role:document.getElementById('remoteRole').value,
     code:document.getElementById('remoteCode').value.length,
     active:window.DilapidatedRemoteUI.active(),
     connected:window.__pairedRemoteSession?.connected(),
     sessionPhase:window.__pairedRemoteSession?.status(),
     title:window.DilapidatedRemoteBoard.exportState().title,
     cryptoSupported:window.DilapidatedRemoteWire.supported()
    }));
    const filename=name+'-failure-'+role+'.png';
    await page.screenshot({path:'remote-paired-atlas/'+filename,fullPage:true});
    result.screenshots.push(filename);
   }catch(error){result.diagnostics[role]=String(error);}
  }
 }
 finally{
  if(displayContext)await displayContext.close().catch(()=>{});
  if(controllerContext)await controllerContext.close().catch(()=>{});
  if(browser)await browser.close().catch(()=>{});
 }
 return result;
}
(async()=>{
 fs.mkdirSync('remote-paired-atlas',{recursive:true});
 const broker=mqttBroker();
 const port=await new Promise(resolve=>broker.wss.on('listening',()=>resolve(broker.wss.address().port)));
 const sitePort=await listen(staticServer);
 try{
  for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
   // Per-engine sessions: never let prior background connections share a room.
   const result=await runEngine(name,engine,'http://127.0.0.1:'+sitePort,port,broker);
   results.push(result);broker.hold=false;broker.held.length=0;
  }
 }finally{
  for(const client of broker.clients)client.socket.terminate();
  await new Promise(resolve=>broker.wss.close(resolve));
  await close(staticServer);
 }
 fs.writeFileSync('remote-paired-results.json',JSON.stringify(results,null,2));
 for(const r of results)console.log(r.browser+': '+r.status+'; '+r.checks.join('; ')+(r.error?'\n'+r.error:''));
 for(const r of results)if(r.diagnostics)console.log(r.browser+' diagnostics: '+JSON.stringify(r.diagnostics));
 if(results.some(r=>r.status!=='passed'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
