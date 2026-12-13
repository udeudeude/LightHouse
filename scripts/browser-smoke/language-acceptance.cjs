// Independent all-ten-language live Chromium/WebKit acceptance.
// This intentionally verifies language, behavior, geometry and persistence,
// not just the existence of translations in a JavaScript dictionary.
'use strict';
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(process.argv[2]||'build/web/dilapidated');
const langs=['en','es','ja','de','fr','nl','pt','zh','it','tok'];
const server=http.createServer((req,res)=>{
  const name=(req.url||'/board.html').split('?')[0].replace(/^\//,'');
  if(!/^[A-Za-z0-9._-]+$/.test(name)){res.writeHead(404).end();return;}
  const target=path.join(root,name),ext=path.extname(target);
  if(!fs.existsSync(target)){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':ext==='.js'?
    'application/javascript; charset=utf-8':'text/html; charset=utf-8',
    'Cache-Control':'no-store'});
  res.end(fs.readFileSync(target));
});
function ensure(value,message){if(!value)throw Error(message);}
async function run(name,engine,origin){
  const result={browser:name,status:'failed',languages:[],errors:[]};
  const browser=await engine.launch({headless:true,timeout:60000});
  try{
    const context=await browser.newContext({
      viewport:{width:320,height:568},deviceScaleFactor:2,
      isMobile:true,hasTouch:true});
    const page=await context.newPage();
    page.on('pageerror',error=>result.errors.push(error.message));
    await page.goto(origin+'/board.html',{waitUntil:'load',timeout:30000});
    await page.locator('#menu').click();
    await page.locator('#lhJump-display').click();
    ensure(await page.locator('#lhLanguage').count()===1,'Language picker missing');
    for(const code of langs){
      const beforeLanguage=await page.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
      await page.locator('#lhLanguage').selectOption(code);
      const afterLanguage=await page.evaluate(()=>JSON.stringify(window.DilapidatedRemoteBoard.exportState()));
      ensure(beforeLanguage===afterLanguage,name+'/'+code+' language changed authoritative board data');
      const sample=await page.evaluate((code)=>{
        const lang=window.DilapidatedLanguage,extra=window.DilapidatedAccessibility;
        const id=value=>document.getElementById(value);
        const titles=['file','edit','boards','toys','zendo','display','remote','instructions'];
        const sections=titles.map(key=>({
          key,label:id('lhJump-'+key).textContent,
          heading:id('lhMenuSection-'+key).querySelector('.lhMenuHeading').textContent,
          aria:id('lhMenuSection-'+key).getAttribute('aria-label')
        }));
        const geometry=titles.map(key=>{
          const r=id('lhJump-'+key).getBoundingClientRect();
          return {key,width:r.width,height:r.height,left:r.left,right:r.right};
        });
        return {code:lang.get(),sections,geometry,
          placeholder:id('lhMenuSearch').getAttribute('placeholder'),
          helpTitle:id('helpTitle').textContent,
          inactive:id('toyStatus').textContent,
          remote:id('remoteStatus').textContent,
          localizedHelp:id('lhLocalizedHelp').textContent,
          helpLang:id('lhLocalizedHelp').getAttribute('lang'),
          keyTranslated:extra.translate('Find a command'),
          savedLanguage:localStorage.getItem('dilapidated-language-v1'),
          board:window.DilapidatedRemoteBoard.exportState().elements.length,
          aria:id('lhMenuNavigation').getAttribute('aria-label')};
      },code);
      ensure(sample.code===code&&sample.savedLanguage===code,
        name+'/'+code+' picker/storage mismatch');
      const pickerContrast=await page.evaluate(()=>{
        const style=getComputedStyle(document.getElementById('lhLanguage'));
        function luminance(color){
          const nums=(color.match(/[0-9.]+/g)||[]).slice(0,3).map(Number);
          if(nums.length!==3)return -1;
          return nums.map(n=>{const x=n/255;return x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4)})
            .reduce((sum,n,i)=>sum+n*[0.2126,0.7152,0.0722][i],0);
        }
        const ink=luminance(style.webkitTextFillColor||style.color);
        const paper=luminance(style.backgroundColor);
        return (Math.max(ink,paper)+0.05)/(Math.min(ink,paper)+0.05);
      });
      ensure(pickerContrast>=7,name+'/'+code+' unreadable language selection: contrast '+pickerContrast);
      const toolbar=await page.evaluate(()=>['menu','undo','redo'].map(id=>{
        const el=document.getElementById(id),r=el.getBoundingClientRect();
        return {id,left:r.left,right:r.right,height:r.height,
          name:el.getAttribute('aria-label')};
      }));
      ensure(toolbar.every(x=>x.left>=0&&x.right<=321&&x.height>=44&&x.name),
        name+'/'+code+' translated toolbar not fully accessible: '+JSON.stringify(toolbar));
      ensure(sample.sections.length===8&&sample.sections.every(x=>x.label),
        name+'/'+code+' lost a navigation section');
      ensure(sample.sections.every(x=>x.heading===x.aria),
        name+'/'+code+' accessible section heading differs from visible heading');
      if(code!=='en'){
        ensure(sample.sections.every(x=>x.heading!=='Boards and files'),
          name+'/'+code+' fell back to English section heading');
        ensure(sample.placeholder!=='Find a command',
          name+'/'+code+' untranslated search');
        ensure(sample.helpLang===code&&sample.localizedHelp.length>100,
          name+'/'+code+' localized help absent');
        ensure(sample.inactive!=='Toys inactive.',
          name+'/'+code+' animated status not translated');
        ensure(sample.remote!=='Remote disconnected.',
          name+'/'+code+' Remote status not translated');
      }
      // This is intentionally a horizontally scrollable navigation ribbon. At
      // 320px, offscreen categories are expected; only the scrolled-to action
      // must occupy an accessible, unclipped hit area.
      for(const key of ['file','edit','boards','toys','zendo','display','remote','instructions']){
        const target=page.locator('#lhJump-'+key);
        await target.scrollIntoViewIfNeeded();
        const bounds=await target.boundingBox();
        ensure(bounds&&bounds.width>=44&&bounds.height>=44&&bounds.x>=-1&&
          bounds.x+bounds.width<=321,
          name+'/'+code+'/'+key+' focused category inaccessible at 320px: '+
          JSON.stringify(bounds));
      }
      await page.locator('#lhJump-display').click();
      const safetyEnglish='Remote paired. Waiting for the Table Display board...';
      await page.evaluate(text=>{document.getElementById('remoteStatus').textContent=text;},safetyEnglish);
      await page.waitForFunction(({english,code})=>{
        const shown=document.getElementById('remoteStatus').textContent;
        return code==='en'?shown===english:shown!==english;
      },{english:safetyEnglish,code},{timeout:3000});
      await page.evaluate(()=>{document.getElementById('remoteStatus').textContent='Remote disconnected.';});
      await page.waitForFunction(()=>document.getElementById('remoteStatus').textContent!=='Remote paired. Waiting for the Table Display board...');
      await page.locator('#lhJump-file').click();
      const boardBefore=sample.board;
      await page.locator('#add').click();
      await page.locator('#undo').click();
      const afterUndo=await page.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length);
      ensure(afterUndo===boardBefore,name+'/'+code+' language changed Undo behavior');
      const translatedSave=await page.locator('#save').textContent();
      const search=page.locator('#lhMenuSearch');
      await search.fill(translatedSave);
      ensure(!((await page.locator('#save').getAttribute('class'))||'').includes('lhSearchHidden'),
        name+'/'+code+' translated command search failed');
      await search.fill('Save');
      ensure(!((await page.locator('#save').getAttribute('class'))||'').includes('lhSearchHidden'),
        name+'/'+code+' English command search broke');
      await search.fill('not-a-real-menu-command-xyz');
      await page.waitForFunction(()=>document.getElementById('lhMenuSearchStatus').textContent.length>0);
      const noMatch=await page.locator('#lhMenuSearchStatus').textContent();
      if(code!=='en')ensure(noMatch!=='No commands match your search',
        name+'/'+code+' search status untranslated');
      await search.fill('');
      await page.locator('#lhJump-toys').click();
      await page.locator('#redSweep').click();
      const live=await page.locator('#redSweep').textContent();
      if(code!=='en')ensure(live!=='Red Sweep: on',
        name+'/'+code+' active toy remains English');
      await page.locator('#redSweep').click();
      await page.locator('#lhJump-instructions').click();
      await page.locator('#helpToggle').click();
      ensure(await page.locator('#keyboardHelp').isVisible(),name+'/'+code+' help inaccessible');
      const helpFocus=await page.evaluate(()=>{
        const dialog=document.getElementById('keyboardHelp');
        const first=document.querySelector('#lhLocalizedHelp h3');
        const box=first?first.getBoundingClientRect():null;
        return {focused:document.activeElement.id,scroll:dialog.scrollTop,
          firstGuideY:box?box.top:null};
      });
      ensure(helpFocus.focused==='helpTitle'&&helpFocus.scroll<=2,
        name+'/'+code+' help opened below the essential instructions: '+JSON.stringify(helpFocus));
      if(code!=='en')ensure(helpFocus.firstGuideY>=0&&helpFocus.firstGuideY<568,
        name+'/'+code+' essential localized help offscreen: '+JSON.stringify(helpFocus));
      if(code!=='en')ensure(await page.locator('#lhLocalizedHelp h3').count()===4,
        name+'/'+code+' localized gesture/keyboard/safety help incomplete');
      fs.mkdirSync('dilapidated-language-atlas',{recursive:true});
      await page.screenshot({path:'dilapidated-language-atlas/'+name+'-'+code+'-help.png'});
      await page.locator('#helpClose').click();
      await page.locator('#lhJump-display').click();
      await page.screenshot({path:'dilapidated-language-atlas/'+name+'-'+code+'-menu.png'});
      await page.reload({waitUntil:'load'});
      ensure((await page.locator('#lhLanguage').inputValue())===code,
        name+'/'+code+' language did not persist across reload');
      ensure((await page.locator('#lhMenuSection-file .lhMenuHeading').textContent())===
        sample.sections[0].heading,name+'/'+code+' headings did not persist');
      await page.locator('#menu').click();
      await page.locator('#lhJump-display').click();
      result.languages.push({code,menu:sample.sections.map(x=>x.heading),
        inactive:sample.inactive,remote:sample.remote,translatedSave,live,
        noMatch,helpLength:sample.localizedHelp.length});
    }
    ensure(result.errors.length===0,name+' browser script errors: '+result.errors.join('; '));
    result.status='passed';
  }finally{await browser.close();}
  return result;
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const results=[];
  try{
    for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
      const result=await run(name,engine,origin);
      results.push(result);
      console.log(name+': '+result.status+' ('+result.languages.length+'/10 languages)');
    }
    fs.writeFileSync('dilapidated-language-results.json',JSON.stringify(results,null,2));
    console.log('M09 all-ten-language browser navigation, status, help, search, Undo, persistence and screenshots passed');
  }catch(err){
    console.error(err.stack||err);
    fs.writeFileSync('dilapidated-language-results.json',JSON.stringify(results,null,2));
    process.exitCode=1;
  }finally{server.close();}
})();
