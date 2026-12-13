// Actual modern Flutter web app paired with an independently loaded ES5 board.
// The broker is local and MQTT 3.1.1; encryption is the real product Web Crypto
// and Dart AES-GCM, not a mocked Remote API. No historical-iPad claim.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const crypto=require('node:crypto');
const {WebSocketServer}=require('ws');
const {chromium,webkit}=require('playwright');
const root=path.resolve(process.argv[2]||'build/web');
const code='ABC234',salt='LightHouse Remote pairing code v1';
const derived=crypto.pbkdf2Sync(code,salt,100000,48,'sha256');
const room=derived.subarray(0,12).toString('base64url');
const key=derived.subarray(16,48).toString('base64url');
const topic='lighthouse/remote/v1/'+room;
const tests=[];
function variable(n){const a=[];do{let v=n%128;n=Math.floor(n/128);a.push(v|(n?128:0));}while(n);return Buffer.from(a);}
function packet(type,body){return Buffer.concat([Buffer.from([type]),variable(body.length),body]);}
function unseal(encoded){
 const bytes=Buffer.from(encoded,'base64url');
 const dec=crypto.createDecipheriv('aes-256-gcm',derived.subarray(16,48),bytes.subarray(0,12));
 dec.setAuthTag(bytes.subarray(12,28));
 return JSON.parse(Buffer.concat([dec.update(bytes.subarray(28)),dec.final()]).toString('utf8'));
}
function broker(){
 const wss=new WebSocketServer({host:'127.0.0.1',port:0,path:'/mqtt'});
 const clients=new Set(),record=[];
 let nextId=0,held=[],holdStateFrom=null,holdProposalFrom=null;
 wss.on('connection',socket=>{
  const client={socket,id:++nextId,topics:new Set()};clients.add(client);
  socket.on('close',()=>clients.delete(client));
  socket.on('message',(raw,binary)=>{
   if(!binary)return;
   const data=Buffer.from(raw);let at=0;
   while(at<data.length){
    const header=data[at++];let size=0,weight=1,digit;
    do{digit=data[at++];size+=(digit&127)*weight;weight*=128;}while(digit&128);
    const body=data.subarray(at,at+size);at+=size;
    const type=header>>4;
    if(type===1)socket.send(Buffer.from([0x20,2,0,0]));
    else if(type===8){
     const nameSize=body.readUInt16BE(2),name=body.subarray(4,4+nameSize).toString();
     client.topics.add(name);
     socket.send(Buffer.from([0x90,3,body[0],body[1],1]));
    }else if(type===3){
     const nameSize=body.readUInt16BE(0),name=body.subarray(2,2+nameSize).toString();
     const encoded=body.subarray(2+nameSize).toString('utf8');
     if(name!==topic)throw Error('Unexpected MQTT room');
     const plaintext=unseal(encoded);
     const app=plaintext.kind==='app'?plaintext.payload.payload||{}:{};
     record.push({from:client.id,kind:plaintext.kind,
      appKind:plaintext.kind==='app'?plaintext.payload.kind:null,
      role:plaintext.payload.role||plaintext.payload.payload?.role||null,
      stateElements:plaintext.payload.payload?.state?.elements?.length??null,
      stateTitle:plaintext.payload.payload?.state?.title??null,
      privateMasterFields:!!(plaintext.payload.payload?.state?.tableData&&
       (Object.hasOwn(plaintext.payload.payload.state.tableData,'zendoRuleIndex')||
        Object.hasOwn(plaintext.payload.payload.state.tableData,'zendoRuleVisible'))),
      runtimeToys:Array.isArray(app.activeToys)?app.activeToys.slice(0,24):[],
      redSweepY:typeof app.redSweepY==='number'?app.redSweepY:null,
      seq:plaintext.sequence});
     const outgoing=packet(0x30,body);
     for(const peer of clients)if(peer.topics.has(name)&&peer.socket.readyState===1){
      // Controlled delivery delay operates on the genuine encrypted frame,
      // not on an application mock. Reverse only Display state acks.
      if(peer.id!==client.id&&plaintext.kind==='app'&&
         (client.id===holdStateFrom&&plaintext.payload.kind==='state'||
          client.id===holdProposalFrom&&plaintext.payload.kind==='proposal'))
       held.push({peer,outgoing});
      else peer.socket.send(outgoing);
     }
    }else if(type===12)socket.send(Buffer.from([0xd0,0]));
   }
  });
 });
 return {wss,clients,record,
  holdDisplayAcksFrom(id){holdStateFrom=id;holdProposalFrom=null;held=[];},
  holdControllerProposalsFrom(id){holdProposalFrom=id;holdStateFrom=null;held=[];},
  heldCount(){return held.length;},
  releaseReversed(){
   holdStateFrom=null;holdProposalFrom=null;
   const release=held.splice(0).reverse();
   for(const {peer,outgoing} of release)if(peer.socket.readyState===1)
    peer.socket.send(outgoing);
  }
 };
}
function server(){
 return http.createServer((req,res)=>{
  let name;
  try{name=decodeURIComponent((req.url||'').split('?')[0]);}catch(e){res.writeHead(400).end();return;}
  if(name[0]!=='/'||name.includes('..')||!/^[A-Za-z0-9_./-]+$/.test(name.slice(1))){
   res.writeHead(404).end();return;
  }
  const rel=name.startsWith('/LightHouse/')?name.slice(12):'dilapidated/'+name.slice(1);
  const filename=path.join(root,rel||'index.html');
  fs.readFile(filename,(error,data)=>{
   if(error){res.writeHead(404).end();return;}
   const ext=path.extname(filename);
   const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json',
    '.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml',
    '.css':'text/css','.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff',
    '.woff2':'font/woff2','.ico':'image/x-icon'}[ext]||'application/octet-stream';
   res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(data);
  });
 });
}
async function waitUntil(fn,ms=30000){
 const end=Date.now()+ms;while(Date.now()<end){if(fn())return;await new Promise(r=>setTimeout(r,180));}
 throw Error('Timed out waiting for real encrypted modern/legacy packet exchange');
}
async function run(name,engine,modernRole,origin,relay){
 const result={browser:name,modernRole,status:'running',checks:[],record:[],screenshots:[],diagnostics:[]};
 let browser,modernContext,oldContext,secondContext;
 const start=relay.record.length;
 try{
  browser=await engine.launch({headless:true});
  modernContext=await browser.newContext({viewport:{width:540,height:980}});
  oldContext=await browser.newContext({viewport:{width:414,height:896}});
  const inject=port=>{
   const Base=window.WebSocket;
   function Redirect(url,protocols){
    return new Base(String(url)==='wss://broker.emqx.io:8084/mqtt'?
      'ws://127.0.0.1:'+port+'/mqtt':url,protocols);
   }
   Redirect.prototype=Base.prototype;
   ['CONNECTING','OPEN','CLOSING','CLOSED'].forEach(k=>Redirect[k]=Base[k]);
   window.WebSocket=Redirect;
  };
  for(const ctx of [modernContext,oldContext])await ctx.addInitScript(inject,relay.wss.address().port);
  await modernContext.addInitScript(()=>{
   // The app's web calibration transfer uses this exact cookie, avoiding an
   // untested simulator tap on the Flutter calibration screen.
   document.cookie='lighthouse_calibration=4.8; Path=/; SameSite=Lax';
   localStorage.setItem('flutter.lighthouse-manual-logical-pixels-per-mm','4.8');
   localStorage.setItem('lighthouse-manual-logical-pixels-per-mm','4.8');
  });
  const modern=await modernContext.newPage();
  const old=await oldContext.newPage();
  modern.on('pageerror',e=>result.diagnostics.push('modern pageerror: '+String(e)));
  modern.on('console',m=>{if(['error','warning'].includes(m.type()))result.diagnostics.push('modern console: '+m.text());});
  modern.on('websocket',w=>{
   result.diagnostics.push('modern websocket: '+w.url());
   w.on('socketerror',e=>result.diagnostics.push('modern socket error: '+String(e)));
   w.on('close',()=>result.diagnostics.push('modern websocket closed'));
  });
  modern.on('response',res=>{if(res.status()>=400)result.diagnostics.push('modern HTTP '+res.status()+': '+res.url());});
  modern.on('requestfailed',req=>result.diagnostics.push('modern request failed: '+req.url()+': '+req.failure()));
  old.on('pageerror',e=>result.diagnostics.push('legacy pageerror: '+String(e)));
  const modernUrl=origin+'/LightHouse/index.html#lhRoom='+room+'&lhKey='+key+'&lhRole='+modernRole;
  const oldRole=modernRole==='controller'?'display':'controller';
  await Promise.all([modern.goto(modernUrl),old.goto(origin+'/board.html')]);
  // Both peers begin with a private Master card. Pairing or adopting a
  // remote board must not publish, import or erase either device's secret.
  await old.evaluate(oldRole=>{
   const state={
    format:'lighthouse-board',version:4,title:'Cross edition authority',
    underlay:'none',tableData:{zendoRuleIndex:23,zendoRuleVisible:true},
    elements:oldRole==='display'?[{id:'cross-piece',kind:'pyramid',
     size:'large',pose:'upright',headingDegrees:0,illumination:'wall',
     position:{xMm:22,yMm:28}}]:[],structures:[]
   };
   if(!window.DilapidatedRemoteBoard.applyProposal(state,'seed'))
    throw Error('Could not prime local private Master rule');
  },oldRole);
  await old.evaluate(({oldRole,code})=>{
   document.getElementById('remoteRole').value=oldRole;
   document.getElementById('remoteCode').value=code;
   document.getElementById('remoteConnect').click();
  },{oldRole,code});
  const packets=()=>relay.record.slice(start);
  await waitUntil(()=>packets().some(p=>p.kind==='presence'&&p.role==='controller')&&
    packets().some(p=>p.kind==='presence'&&p.role==='display'),18000);
  result.checks.push('Real Dart/ES5 encrypted MQTT handshake in opposite roles');
  await waitUntil(()=>packets().some(p=>p.appKind==='seed')&&
    packets().some(p=>p.appKind==='hello'),35000);
  result.checks.push('Authoritative Display seed and opposite-role application hello');
  if(oldRole==='controller'){
   await old.waitForFunction(()=>window.DilapidatedRemoteUI.active(),null,{timeout:20000});
   const before=await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   await old.locator('#menu').click();
   await old.locator('#add').click();
   await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,before,{timeout:15000});
   await waitUntil(()=>packets().some(p=>p.appKind==='proposal'&&p.stateElements>before)&&
    packets().some(p=>p.appKind==='state'&&p.stateElements>before),25000);
   result.checks.push('Real legacy Controller Add edit, modern Flutter Display authoritative state acknowledgement');
   // Delay two authentic modern Display acknowledgements, release newest
   // first, and verify the old Controller keeps the newer optimistic board.
   const modernDisplayId=packets().find(p=>p.kind==='presence'&&p.role==='display')?.from;
   if(!modernDisplayId)throw Error('Modern Display encrypted relay socket was not identified');
   relay.holdDisplayAcksFrom(modernDisplayId);
   let count=await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   for(let i=0;i<2;i++){
    if(!await old.locator('#add').isVisible())await old.locator('#menu').click();
    await old.locator('#add').click();
    await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,
     count,{timeout:12000});
    count++;
    await waitUntil(()=>packets().some(p=>p.appKind==='state'&&p.stateElements>=count),12000);
   }
   if(relay.heldCount()<2)throw Error('Modern delayed-ack fixture intercepted fewer than two states');
   relay.releaseReversed();
   await new Promise(r=>setTimeout(r,500));
   if(await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length)!==count)
    throw Error('Older Display ACK rolled back a newer legacy Controller edit');
   result.checks.push('Two real modern-to-legacy encrypted state acknowledgements reversed without rollback');
   await old.waitForFunction(()=>!document.getElementById('remoteAllowInput').disabled,
    null,{timeout:8000});
   await old.evaluate(()=>document.getElementById('remoteAllowInput').click());
   await waitUntil(()=>packets().some(p=>p.appKind==='controlCommand')&&
    packets().some(p=>p.appKind==='controlState'),20000);
   result.checks.push('Cross-edition Display interaction lock command and authoritative controlState');
   await old.evaluate(()=>document.getElementById('redSweep').click());
   await waitUntil(()=>packets().some(p=>p.appKind==='runtimeProposal'&&
    p.runtimeToys.includes('redSweep')&&p.redSweepY!==null)&&
    packets().some(p=>p.appKind==='runtime'&&p.runtimeToys.includes('redSweep')),25000);
   result.checks.push('Real spatial Red Sweep toy runtime proposal and mirrored modern Display frame');
   // A third real browser must not silently become a second Controller.
   secondContext=await browser.newContext({viewport:{width:414,height:896}});
   await secondContext.addInitScript(inject,relay.wss.address().port);
   const second=await secondContext.newPage();
   await second.goto(origin+'/board.html');
   await second.evaluate(code=>{
    document.getElementById('remoteRole').value='controller';
    document.getElementById('remoteCode').value=code;
    document.getElementById('remoteConnect').click();
   },code);
   await waitUntil(()=>packets().some(p=>p.kind==='multi'),24000);
   await old.waitForFunction(()=>!window.DilapidatedRemoteUI.active(),null,{timeout:12000});
   result.checks.push('Third actual Controller triggers multi-controller fail-closed without board takeover');
  }else{
   await old.waitForFunction(()=>window.DilapidatedRemoteUI.active(),null,{timeout:20000});
   if((await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().title))!=='Cross edition authority')
    throw Error('Legacy Display source board altered while awaiting modern Controller');
   const before=await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   await modern.mouse.dblclick(385,390,{delay:100});
   await waitUntil(()=>packets().some(p=>p.appKind==='proposal'&&p.stateElements>before)&&
    packets().some(p=>p.appKind==='state'&&p.stateElements>before),26000);
   await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,
    before,{timeout:12000});
   result.checks.push('Actual modern Flutter Controller double-tap, legacy Display adoption and authoritative acknowledgement');
   // Reverse two authentic legacy Display acknowledgements to a modern
   // Controller. The next Flutter gesture must retain BOTH earlier adds.
   const legacyDisplayId=packets().find(p=>p.kind==='presence'&&p.role==='display')?.from;
   if(!legacyDisplayId)throw Error('Legacy Display encrypted relay socket was not identified');
   relay.holdDisplayAcksFrom(legacyDisplayId);
   let count=await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   for(const [x,y] of [[360,480],[395,560]]){
    await modern.mouse.dblclick(x,y,{delay:100});
    await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,
     count,{timeout:17000});
    count++;
   }
   if(relay.heldCount()<2)throw Error('Legacy delayed-ack fixture intercepted fewer than two states');
   relay.releaseReversed();
   await new Promise(r=>setTimeout(r,600));
   await modern.mouse.dblclick(420,675,{delay:100});
   await waitUntil(()=>packets().some(p=>p.appKind==='proposal'&&p.stateElements>count),20000);
   await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,
    count,{timeout:15000});
   result.checks.push('Two real legacy-to-modern encrypted state acknowledgements reversed without newer Flutter edits disappearing');
   // Force loss of the modern MQTT socket; the Display must re-seed before
   // edits resume. A stale Controller snapshot cannot overwrite a newer board.
   const currentModernId=packets().find(p=>p.kind==='presence'&&p.role==='controller')?.from;
   const liveModern=[...relay.clients].find(c=>c.id===currentModernId);
   if(!liveModern)throw Error('Modern Controller MQTT socket missing before forced reconnect');
   const seedsBefore=packets().filter(p=>p.appKind==='seed').length;
   const dropOffset=packets().length;
   liveModern.socket.terminate();
   await waitUntil(()=>packets().filter(p=>p.appKind==='seed').length>seedsBefore,30000);
   const recovered=packets().slice(dropOffset);
   const seedAt=recovered.findIndex(p=>p.appKind==='seed');
   if(recovered.slice(0,seedAt).some(p=>
    p.appKind==='proposal'||p.appKind==='runtimeProposal'||p.appKind==='controlCommand'))
    throw Error('Controller published a ghost edit before the new authoritative seed');
   const countAfterReconnect=await old.evaluate(
    ()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   if(countAfterReconnect<=before)throw Error('Authoritative Display board was lost during reconnect');
   // The former (420,610) was within the hit halo of an existing piece
   // at (395,560), producing a legitimate cycle rather than an Add.
   await modern.mouse.dblclick(210,670,{delay:100});
   await waitUntil(()=>packets().some(p=>p.appKind==='proposal'&&p.stateElements>countAfterReconnect)&&
    packets().some(p=>p.appKind==='state'&&p.stateElements>countAfterReconnect),25000);
   await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>n,
    countAfterReconnect,{timeout:12000});
   result.checks.push('Modern Controller real socket loss, fail-closed proposals, Display reseed and fresh post-reconnect edit');
   // Delay two real encrypted Controller proposals and deliver them newest
   // first. The legacy Display must retain the complete newest board and
   // reject the obsolete lower-sequence proposal without corrupting state.
   const latestControllerId=packets().filter(p=>p.kind==='presence'&&
    p.role==='controller').at(-1)?.from;
   if(!latestControllerId)throw Error('Reconnected Controller identity missing');
   const baseline=await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
   relay.holdControllerProposalsFrom(latestControllerId);
   const reorderedPositions=[[195,755],[315,825]];
   for(let i=0;i<reorderedPositions.length;i++){
    const [x,y]=reorderedPositions[i];
    await modern.mouse.dblclick(x,y,{delay:100});
    await waitUntil(()=>packets().some(p=>p.appKind==='proposal'&&
     p.from===latestControllerId&&p.stateElements>=baseline+i+1),16000);
   }
   if(relay.heldCount()<2)throw Error('Two genuine encrypted Controller proposals not intercepted');
   if(await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length)!==baseline)
    throw Error('Held Controller proposals changed the authoritative Display before delivery');
   relay.releaseReversed();
   await old.waitForFunction(n=>window.DilapidatedRemoteBoard.exportState().elements.length>=n+2,
    baseline,{timeout:15000});
   if(await old.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length)!==baseline+2)
    throw Error('Reordered proposals caused an extra or missing Display edit');
   result.checks.push('Two real encrypted Controller proposals released newest-first without corrupting the legacy Display');
   // Prove a real Flutter UI role transition safely ends an incompatible
   // cross-edition pairing, preserving the old Display board and edit lock.
   const beforeRole=await old.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
   fs.mkdirSync('remote-cross-edition-atlas',{recursive:true});
   await old.screenshot({path:'remote-cross-edition-atlas/'+name+'-legacy-before-modern-role-swap.png'});
   await modern.screenshot({path:'remote-cross-edition-atlas/'+name+'-modern-before-role-swap.png'});
   result.screenshots.push(name+'-legacy-before-modern-role-swap.png',
    name+'-modern-before-role-swap.png');
   await modern.mouse.click(442,946);
   await new Promise(r=>setTimeout(r,400));
   await modern.mouse.click(120,870); // Swap Roles: second last 40-pixel menu row.
   await waitUntil(()=>packets().some(p=>p.appKind==='role'&&p.role==='display'),12000);
   await old.waitForFunction(()=>!window.DilapidatedRemoteUI.active(),null,{timeout:12000});
   if(await old.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()))!==beforeRole)
    throw Error('Role swap corrupted the authoritative legacy board');
   result.checks.push('Real Flutter Swap Roles menu sends authenticated role transition; lightweight peer fails closed preserving board');
  }
  if(packets().some(p=>p.privateMasterFields))
   throw Error('A real encrypted cross-edition board packet disclosed the Master rule');
  const localRule=await old.evaluate(()=>{
   const data=window.DilapidatedRemoteBoard.exportState().tableData||{};
   return {index:data.zendoRuleIndex,visible:data.zendoRuleVisible};
  });
  if(localRule.index!==23||localRule.visible!==true)
   throw Error('Remote seed or proposal erased the local Zendo Master rule');
  result.checks.push('No private Master rule on the wire; real legacy Master rule preserved locally');
  // Pairing keys remain transient on both web editions, never saved to
  // browser storage or cookies. The encrypted MQTT broker authenticated all
  // recorded publications using the actual session key.
  for(const page of [modern,old]){
   const saved=await page.evaluate(()=>({
    local:Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]),
    cookies:document.cookie
   }));
   if(JSON.stringify(saved).includes(key)||JSON.stringify(saved).includes(code))
    throw Error('Private pairing material was persisted by an edition');
  }
  result.checks.push('Both editions leave pairing key/code out of browser storage and cookies');
  fs.mkdirSync('remote-cross-edition-atlas',{recursive:true});
  await modern.screenshot({path:'remote-cross-edition-atlas/'+name+'-modern-'+modernRole+'.png',fullPage:true});
  await old.screenshot({path:'remote-cross-edition-atlas/'+name+'-legacy-'+oldRole+'.png',fullPage:true});
  result.screenshots.push(name+'-modern-'+modernRole+'.png',name+'-legacy-'+oldRole+'.png');
  result.status='passed';
 }catch(error){
  result.status='failed';result.error=String(error.stack||error);
  try {
   const info=await modernContext?.pages()[0]?.evaluate(()=>({
    location:location.href,readyState:document.readyState,
    cookie:document.cookie,flutterViews:document.querySelectorAll('flutter-view').length,
    bodyText:document.body?.innerText?.slice(0,1800),
    bodyHtmlStart:document.body?.innerHTML?.slice(0,300)
   }));
   result.diagnostics.push('modern DOM: '+JSON.stringify(info));
  }catch(e){result.diagnostics.push('modern DOM inaccessible: '+String(e));}
 }finally{
  result.record=relay.record.slice(start).map(x=>x);
  fs.mkdirSync('remote-cross-edition-atlas',{recursive:true});
  for(const [context,label] of [[modernContext,'modern'],[oldContext,'legacy']]){
   try{
    const page=context?.pages()[0];
    if(page&&!page.isClosed()){
     const file='remote-cross-edition-atlas/'+name+'-'+label+'-'+modernRole+'-'+result.status+'.png';
     await page.screenshot({path:file,timeout:8000});
     result.screenshots.push(path.basename(file));
    }
   }catch(e){result.diagnostics.push(label+' screenshot failed: '+String(e));}
  }
  await secondContext?.close().catch(()=>{});
  await oldContext?.close().catch(()=>{});
  await modernContext?.close().catch(()=>{});
  await browser?.close().catch(()=>{});
 }
 return result;
}
(async()=>{
 const relay=broker(),site=server();
 const brokerPort=await new Promise(resolve=>relay.wss.on('listening',()=>resolve(relay.wss.address().port)));
 const sitePort=await new Promise(resolve=>site.listen(0,'127.0.0.1',()=>resolve(site.address().port)));
 const origin='http://127.0.0.1:'+sitePort;
 try{
  for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
   for(const role of ['display','controller']){
    const result=await run(name,engine,role,origin,relay);
    tests.push(result);
    console.log(name+'/'+role+': '+result.status+'; '+result.checks.join('; ')+(result.error?'\n'+result.error:''));
   }
  }
 }finally{
  for(const client of relay.clients)client.socket.terminate();
  await new Promise(resolve=>relay.wss.close(resolve));
  await new Promise(resolve=>site.close(resolve));
 }
 fs.writeFileSync('remote-cross-edition-results.json',JSON.stringify(tests,null,2));
 if(tests.some(x=>x.status!=='passed'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
