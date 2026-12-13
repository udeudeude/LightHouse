// Cross-engine, visible-board performance acceptance for historical Safari design.
// Real Chromium and WebKit, not a hardware or ten-minute battery certification.
'use strict';
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const directory=path.resolve(process.argv[2]||'build/web/dilapidated');
const assets=Object.fromEntries([
 'board.html','menu-navigation.js','language-ui.js','dice-geometry.js',
 'dice-bubble.js','zendo-stones.js','zendo-rules.js','remote-wire.js',
 'remote-relay.js','remote-session.js','remote-ui.js'
].map(name=>['/'+name,fs.readFileSync(path.join(directory,name))]));
const output=path.resolve('dilapidated-performance-atlas');
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((request,response)=>{
 const pathname=(request.url||'').split('?')[0];
 if(!Object.prototype.hasOwnProperty.call(assets,pathname)){
  response.writeHead(404).end();return;
 }
 response.writeHead(200,{'Cache-Control':'no-store',
  'Content-Type':pathname.endsWith('.html')?'text/html; charset=utf-8':
   'application/javascript; charset=utf-8'});
 response.end(assets[pathname]);
});
function invariant(value,message){if(!value)throw Error(message);}
// The historical board deliberately keeps renderer state private inside an
// immediately invoked function. Read the existing user-visible Diagnostics
// report instead of exposing test-only globals or changing its API.
async function diagnostics(page){
 return page.evaluate(()=>{
  document.getElementById('diagnostics').click();
  const report=document.getElementById('diagnosticOutput').textContent;
  function number(label){
   const at=report.indexOf(label+': ');
   if(at<0)throw Error('Missing diagnostic: '+label);
   const value=parseInt(report.slice(at+label.length+2),10);
   if(!Number.isFinite(value))throw Error('Non-numeric diagnostic: '+label);
   return value;
  }
  return {painted:number('Repaints this session'),
   ui:number('Toy UI refreshes'),
   skips:number('Unnecessary toy UI ticks skipped'),
   writes:number('Changed-value toy UI writes'),
   ticker:number('Toy clock interval'),
   paintSamples:number('Recent paints sampled'),
   visible:number('Visible pieces'),
   culled:number('Offscreen skipped'),
   diagnostics:report};
 });
}
async function scenario(name,engine,origin){
 const browser=await engine.launch({headless:true,timeout:60000});
 const report={browser:name};
 try{
  const context=await browser.newContext({viewport:{width:414,height:896},
   deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));
  await page.goto(origin+'/board.html',{waitUntil:'load',timeout:30000});
  await page.waitForFunction(()=>window.DilapidatedRemoteBoard&&
   document.getElementById('c').width===innerWidth&&
   typeof document.getElementById('diagnostics').onclick==='function');
  // This is the same six-sided visual underlay acceptance as the modern
  // reference suite, but also counts the expensive trigonometric operations.
  // A 414x896 visible hex grid should compute twelve trigonometric values,
  // not six per cell every time the board repaints.
  const hex=await page.evaluate(()=>{
   var previousCos=Math.cos,previousSin=Math.sin,calls=0,selection=document.getElementById('grid');
   Math.cos=function(value){calls++;return previousCos(value);};
   Math.sin=function(value){calls++;return previousSin(value);};
   try{
    selection.value='infiniteHex';
    selection.dispatchEvent(new Event('change',{bubbles:true}));
   }finally{Math.cos=previousCos;Math.sin=previousSin;}
   var canvas=document.getElementById('c'),data=canvas.getContext('2d')
    .getImageData(0,0,canvas.width,canvas.height).data;
   var visible=0;
   for(var i=0;i<data.length;i+=4)if(data[i]>10)visible++;
   return {trig:calls,nonblack:visible};
  });
  invariant(hex.trig>=12&&hex.trig<=36,
   name+': infinite hex path repeated trigonometry per cell: '+hex.trig);
  invariant(hex.nonblack>100,name+': infinite hex board did not paint');
  const seed={format:'lighthouse-board',version:4,title:'50-piece timed performance scene',
   underlay:'infiniteHex',elements:[],structures:[]};
  // Populate the ACTUAL visible 414x896 board, not the negative-coordinate
  // offscreen quadrant. The earlier fixture loaded fifty records but the
  // renderer culled thirty-two, invalidating a genuine 50-piece paint soak.
  for(let j=0;j<10;j++)for(let i=0;i<5;i++)
   seed.elements.push({id:'soak-'+i+'-'+j,kind:'pyramid',size:'small',
    pose:'upright',position:{xMm:16+i*18,yMm:25+j*19},
    headingDegrees:(i+j)%3*15,illumination:'full'});
  const loaded=await page.evaluate(board=>{
   const ok=window.DilapidatedRemoteBoard.applyProposal(board,'seed');
   const state=window.DilapidatedRemoteBoard.exportState();
   return {ok,count:state.elements.length,
    ids:state.elements.map(item=>item.id)};
  },seed);
  invariant(loaded.ok&&loaded.count===50&&new Set(loaded.ids).size===50,
   name+': 50-piece acceptance fixture was not applied: '+JSON.stringify(loaded));
  const reference=await page.evaluate(()=>
   JSON.stringify(window.DilapidatedRemoteBoard.exportState().elements));
  await page.screenshot({path:path.join(output,name+'-50-pieces-hex.png')});
  await page.evaluate(()=>{
   document.getElementById('radar').click();
   document.getElementById('redSweep').click();
  });
  const before=await diagnostics(page);
  invariant(before.visible>=48&&before.culled<=2,
   name+': the 50-piece performance scene was actually offscreen: '+
   before.visible+' visible, '+before.culled+' culled');
  await page.waitForTimeout(1600);
  const during=await page.evaluate(()=>{
   var canvas=document.getElementById('c'),data=canvas.getContext('2d')
    .getImageData(0,0,canvas.width,canvas.height).data,bright=0;
   for(var i=0;i<data.length;i+=4)if(data[i]>30)bright++;
   return {activeStatus:document.getElementById('toyStatus').textContent,
    nonblack:bright};
  });
  Object.assign(during,await diagnostics(page));
  await page.screenshot({path:path.join(output,name+'-live-lighting.png')});
  const liveDocument=await page.evaluate(()=>
   JSON.stringify(window.DilapidatedRemoteBoard.exportState().elements));
  invariant(liveDocument===reference,
   name+': purely visual toy animation modified physical board geometry');
  invariant(during.visible>=48,
   name+': active rendering lost most of the visible workload: '+during.visible);
  invariant(during.painted-before.painted>=12,
   name+': continuous toy clock failed to animate visible board');
  invariant(during.ui-before.ui<=Math.ceil((during.painted-before.painted)/2)+2,
   name+': high-frequency frame loop mutated control status too frequently');
  invariant(during.writes-before.writes<=16,
   name+': unchanged controls triggered repeated HTML writes');
  invariant(during.paintSamples<=120,name+': recent paint measurements are unbounded');
  invariant(during.ticker===50,name+': radar repaint frequency is not 50 milliseconds');
  invariant(during.nonblack>100,name+': active lighting failed to paint');
  invariant(/Red Sweep active/.test(during.activeStatus)&&
   /Radar active/.test(during.activeStatus),name+': active visual clock labels are stale');
  await page.evaluate(()=>{
   document.getElementById('radar').click();
   document.getElementById('redSweep').click();
  });
  const stopped=await page.evaluate(()=>({
   status:document.getElementById('toyStatus').textContent,
   stable:JSON.stringify(window.DilapidatedRemoteBoard.exportState().elements)
  }));
  Object.assign(stopped,await diagnostics(page));
  invariant(stopped.ticker===0,name+': last toy left an idle animation interval');
  await page.waitForTimeout(350);
  const idle=await page.evaluate(()=>({
   stable:JSON.stringify(window.DilapidatedRemoteBoard.exportState().elements)
  }));
  Object.assign(idle,await diagnostics(page));
  invariant(idle.painted===stopped.painted,name+': idle Safari continues repainting');
  invariant(idle.stable===stopped.stable&&idle.stable===reference,
   name+': visual effects mutated board document');
  invariant(errors.length===0,name+': runtime exceptions '+errors.join('; '));
  await page.screenshot({path:path.join(output,name+'-idle.png')});
  Object.assign(report,{status:'passed',hex,frames:during.painted-before.painted,
   statusRefreshes:during.ui-before.ui,statusWrites:during.writes-before.writes,
   noIdleRepaint:true,visiblePieces:during.visible,
   nonblack:during.nonblack,paintSamples:during.paintSamples,
   diagnostics:during.diagnostics});
  await context.close();
 }finally{await browser.close();}
 return report;
}
(async()=>{
 await new Promise((resolve,reject)=>{
  server.once('error',reject);server.listen(0,'127.0.0.1',resolve);
 });
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const reports=[];
  for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
   const report=await scenario(name,engine,origin);
   reports.push(report);
   console.log(name+': '+report.frames+' active frames, '+report.statusRefreshes+
    ' menu refreshes, '+report.statusWrites+' HTML writes, '+
    report.hex.trig+' hex trigonometric calls, '+report.hex.nonblack+
    ' hex pixels, idle stopped.');
  }
  fs.writeFileSync('dilapidated-performance-results.json',
   JSON.stringify({result:'passed',reports},null,2));
 }finally{await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{
 console.error(error.stack||String(error));
 fs.writeFileSync('dilapidated-performance-results.json',
  JSON.stringify({result:'failed',error:String(error)},null,2));
 process.exitCode=1;
});
