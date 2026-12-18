// Chromium and WebKit regression of Abandoned Lighthouse's actual Canvas event handlers.
// Synthetic multi-touch dispatch is NOT testing the digitizer on an iPad 2.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const html=fs.readFileSync(path.resolve(process.argv[2]||'build/web/legacy/index.html'),'utf8');
const server=http.createServer((req,res)=>{
 if(req.url!=='/index.html'){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);
});
async function run(name,engine,url){
 const result={browser:name,status:'failed',errors:[]};let browser,context;
 try{
  browser=await engine.launch({headless:true,timeout:60000});
  context=await browser.newContext({viewport:{width:414,height:896},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  page.on('pageerror',error=>result.errors.push(String(error.message)));
  const response=await page.goto(url,{waitUntil:'load',timeout:30000});
  assert.equal(response.status(),200);
  const state=await page.evaluate(()=>{
   const c=document.getElementById('c'),saved=()=>JSON.parse(localStorage.getItem('abandoned-lighthouse-v1'));
   const center={x:c.width/2,y:c.height/2};
   function fire(type,points){
    const e=new Event(type,{bubbles:true,cancelable:true});
    const touches=points.map(p=>({clientX:p[0],clientY:p[1]}));
    Object.defineProperty(e,'touches',{value:touches});
    Object.defineProperty(e,'changedTouches',{value:touches});
    c.dispatchEvent(e);
   }
   document.getElementById('add').click();
   const first=saved();
   const x=center.x,y=center.y;
   fire('touchstart',[[x-12,y]]);
   fire('touchstart',[[x-12,y],[x+12,y]]);
   fire('touchmove',[[x+25,y-12],[x+25,y+12]]);
   fire('touchend',[]);
   const changed=saved();
   document.getElementById('undo').click();
   const undone=saved();
   document.getElementById('redo').click();
   const redone=saved();
   fire('touchstart',[[x+25-12,y]]);
   fire('touchstart',[[x+25-12,y],[x+25+12,y]]);
   fire('touchmove',[[x+40,y-12],[x+40,y+12]]);
   fire('touchcancel',[]);
   const canceled=saved();
   return {first:first.shapes[0],changed:changed.shapes[0],undone:undone.shapes[0],
    redone:redone.shapes[0],canceled:canceled.shapes[0],ppm:changed.ppm,
    canvas:{width:c.width,height:c.height}};
  });
  function near(actual,expected,message){if(Math.abs(actual-expected)>0.0001)
   throw Error(message+': '+actual+' versus '+expected);}
  near(state.changed.x,25/state.ppm,'two-finger x');
  near(state.changed.angle,90,'two-finger heading');
  near(state.undone.x,state.first.x,'Undo x');
  near(state.undone.angle,state.first.angle,'Undo heading');
  near(state.redone.x,state.changed.x,'Redo x');
  near(state.redone.angle,state.changed.angle,'Redo heading');
  near(state.canceled.x,state.redone.x,'Cancel x');
  near(state.canceled.angle,state.redone.angle,'Cancel heading');
  // Exercise the real page's touch listeners and Canvas raster in both engines.
  const physical=await page.evaluate(()=>{
   window.confirm=()=>true;
   document.getElementById('clear').click();
   document.getElementById('add').click();
   const c=document.getElementById('c'),x=c.width/2,y=c.height/2;
   const saved=()=>JSON.parse(localStorage.getItem('abandoned-lighthouse-v1'));
   let lastPoints=[];
   function fire(type,points){
    const e=new Event(type,{bubbles:true,cancelable:true}),t=points.map(p=>({clientX:p[0],clientY:p[1]})),
     changed=(type==='touchend'?lastPoints:points).map(p=>({clientX:p[0],clientY:p[1]}));
    Object.defineProperty(e,'touches',{value:t});Object.defineProperty(e,'changedTouches',{value:changed});c.dispatchEvent(e);
    if(type!=='touchend')lastPoints=points;
   }
   fire('touchstart',[[x,y]]);fire('touchmove',[[x+120,y]]);fire('touchend',[]);
   const tipped=saved().shapes[0];
   const anchor=x+tipped.x*saved().ppm;
   fire('touchstart',[[anchor,y]]);fire('touchmove',[[x-35,y]]);fire('touchend',[]);
   const stood=saved().shapes[0];
   return {tipped,stood};
  });
  assert.equal(physical.tipped.flat,true,'one-finger tip works in real browser event path');
  near(physical.tipped.angle,90,'tip heading follows drag');
  near(physical.stood.x,0,'stand returns to hinge center');
  assert.equal(physical.stood.flat,false,'base-crossing stands the flat piece');
  const atlas='abandoned-browser-atlas';
  fs.mkdirSync(atlas,{recursive:true});
  await page.screenshot({path:path.join(atlas,name.toLowerCase()+'-upright.png'),animations:'disabled'});
  await page.evaluate(()=>{
   const c=document.getElementById('c'),x=c.width/2,y=c.height/2;
   let lastPoints=[];
   function fire(type,points){const e=new Event(type,{bubbles:true,cancelable:true}),t=points.map(p=>({clientX:p[0],clientY:p[1]})),
    changed=(type==='touchend'?lastPoints:points).map(p=>({clientX:p[0],clientY:p[1]}));
    Object.defineProperty(e,'touches',{value:t});Object.defineProperty(e,'changedTouches',{value:changed});c.dispatchEvent(e);if(type!=='touchend')lastPoints=points;}
   fire('touchstart',[[x,y]]);fire('touchmove',[[x+120,y]]);fire('touchend',[]);
  });
  await page.screenshot({path:path.join(atlas,name.toLowerCase()+'-tipped.png'),animations:'disabled'});
  const screenshotState=await page.evaluate(()=>JSON.parse(localStorage.getItem('abandoned-lighthouse-v1')).shapes[0]);
  assert.equal(screenshotState.flat,true,'captured actual tipped Canvas scene');
  // A hollow pyramid must not paint black over a smaller lit pyramid beneath it.
  const hollow=await page.evaluate(()=>{
   document.getElementById('clear').click();
   document.getElementById('add').click(); // solid Small behind
   document.getElementById('add').click();
   document.getElementById('size').click(); // Medium in front
   document.getElementById('light').click(); // wall-only
   const c=document.getElementById('c');
   return Array.from(c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data);
  });
  assert.ok(hollow[0]>=240&&hollow[1]>=240&&hollow[2]>=240,
   'hollow wall must preserve underlying illuminated Small');
  await page.screenshot({path:path.join(atlas,name.toLowerCase()+'-hollow-over-solid.png'),animations:'disabled'});
  const encirclement=await page.evaluate(()=>{
   document.getElementById('clear').click();
   document.getElementById('add').click();
   const c=document.getElementById('c'),cx=c.width/2,cy=c.height/2;
   let previous=[];
   function fire(type,points){
    const e=new Event(type,{bubbles:true,cancelable:true});
    const contacts=points.map(p=>({clientX:p[0],clientY:p[1]}));
    Object.defineProperty(e,'touches',{value:contacts});
    Object.defineProperty(e,'changedTouches',{value:(type==='touchend'?previous:points).map(p=>({clientX:p[0],clientY:p[1]}))});
    c.dispatchEvent(e);if(type!=='touchend')previous=points;
   }
   function loop(fraction){
    const radius=48,steps=24,pts=[];
    for(let i=0;i<=steps;i++){const a=-Math.PI/2+Math.PI*2*fraction*i/steps;pts.push([cx+radius*Math.cos(a),cy+radius*Math.sin(a)]);}
    fire('touchstart',[pts[0]]);for(let i=1;i<pts.length;i++)fire('touchmove',[pts[i]]);fire('touchend',[]);
   }
   const saved=()=>JSON.parse(localStorage.getItem('abandoned-lighthouse-v1')).shapes[0].outline;
   loop(1);const hollow=saved();document.getElementById('undo').click();const undone=saved();
   loop(.5);const rejected=saved();return {hollow,undone,rejected};
  });
  assert.equal(encirclement.hollow,true,'closed circle toggles hollow in real browser');
  assert.equal(encirclement.undone,false,'encirclement is one Undo');
  assert.equal(encirclement.rejected,false,'open semicircle does not toggle');
  await page.screenshot({path:path.join(atlas,name.toLowerCase()+'-encirclement.png'),animations:'disabled'});
  result.encirclement='passed';
  result.tipStand='passed';
  result.hollowOcclusion='passed';
  result.screenshots=[name.toLowerCase()+'-upright.png',name.toLowerCase()+'-tipped.png',name.toLowerCase()+'-hollow-over-solid.png'];
  if(result.errors.length)throw Error('Browser JavaScript errors: '+result.errors.join(' | '));
  result.status='interactive';
 }catch(e){result.error=String(e.stack||e).slice(0,1800);}
 finally{if(context)await context.close();if(browser)await browser.close();}
 return result;
}
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const results=[];
 try{for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
  const item=await run(name,engine,'http://127.0.0.1:'+server.address().port+'/index.html');
  results.push(item);console.log(name+': '+item.status+(item.error?' ('+item.error+')':''));
 }}finally{await new Promise(resolve=>server.close(resolve));}
 fs.writeFileSync('abandoned-browser-results.json',JSON.stringify(results,null,2)+'\n');
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  '\n### Abandoned Lighthouse synthetic two-finger browser verification\n\n'+
  results.map(r=>'- '+r.browser+': '+r.status+(r.error?' ('+r.error+')':'')).join('\n')+'\n');
 if(results.some(r=>r.status!=='interactive'))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
