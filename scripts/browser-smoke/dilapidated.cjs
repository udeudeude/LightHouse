// Real browser interactions for the standalone Dilapidated board.
// Runs in Chromium and Safari WebKit, complementing the Node simulation.
// This is NOT a substitute for testing the actual older iPads.
'use strict';
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const file=path.resolve(process.argv[2]||'build/web/dilapidated/board.html');
const html=fs.readFileSync(file,'utf8');
const diagnosticsHtml=fs.readFileSync(path.join(path.dirname(file),'index.html'),'utf8');
const diceGeometryAsset=fs.readFileSync(path.join(path.dirname(file),'dice-geometry.js'),'utf8');
const diceAsset=fs.readFileSync(path.join(path.dirname(file),'dice-bubble.js'),'utf8');
const zendoAsset=fs.readFileSync(path.join(path.dirname(file),'zendo-stones.js'),'utf8');
const zendoRuleAsset=fs.readFileSync(path.join(path.dirname(file),'zendo-rules.js'),'utf8');
const menuAsset=fs.readFileSync(path.join(path.dirname(file),'menu-navigation.js'),'utf8');
const languageAsset=fs.readFileSync(path.join(path.dirname(file),'language-ui.js'),'utf8');
const languageAccessibilityAsset=fs.readFileSync(path.join(path.dirname(file),'language-accessibility.js'),'utf8');
const remoteAssets=Object.fromEntries(['remote-wire.js','remote-relay.js','remote-session.js','remote-ui.js'].map(name=>[
  '/'+name,fs.readFileSync(path.join(path.dirname(file),name),'utf8')]));
const server=http.createServer((req,res)=>{
  if(req.url==='/language-ui.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(languageAsset);return;
  }
  if(req.url==='/language-accessibility.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(languageAccessibilityAsset);return;
  }
  if(req.url==='/menu-navigation.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(menuAsset);return;
  }
  if(req.url==='/dice-geometry.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(diceGeometryAsset);return;
  }
  if(req.url==='/dice-bubble.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(diceAsset);return;
  }
  if(req.url==='/zendo-stones.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(zendoAsset);return;
  }
  if(req.url==='/zendo-rules.js'){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(zendoRuleAsset);return;
  }
  if(Object.prototype.hasOwnProperty.call(remoteAssets,req.url)){
    res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(remoteAssets[req.url]);return;
  }
  if(req.url==='/diagnostics.html'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(diagnosticsHtml);return;
  }
  if(req.url!=='/board.html'){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(html);
});
async function run(name,engine,origin){
  const result={browser:name,status:'failed',errors:[]};
  let browser,context;
  try{
    browser=await engine.launch({headless:true,timeout:60000});
    context=await browser.newContext({viewport:{width:414,height:896},
      deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const page=await context.newPage();
    page.on('pageerror',error=>result.errors.push(String(error.message)));
    const probeResponse=await page.goto(origin+'/diagnostics.html',{waitUntil:'load',timeout:30000});
    if(!probeResponse||probeResponse.status()!==200)throw Error('Older Safari diagnostics did not load');
    const probeReport=await page.locator('#output').textContent();
    if(!probeReport.includes('Canvas pixel readback: pass')||
      !probeReport.includes('Local storage: read/write pass'))
      throw Error('Actual Chromium/WebKit Canvas pixel readback or storage diagnostic failed');
    await page.locator('#bench').click();
    await page.waitForFunction(()=>/Frames drawn: [1-9][0-9]*/.test(
      document.getElementById('output').textContent),null,{timeout:10000});
    await page.locator('#stop').click();
    if(!(await page.locator('#status').textContent()).includes('stopped by user'))
      throw Error('Older Safari diagnostics Canvas exercise did not stop cleanly');
    const response=await page.goto(origin+'/board.html',{waitUntil:'load',timeout:30000});
    if(!response||response.status()!==200)throw Error('Board did not load (HTTP '+(response&&response.status())+')');
    await page.waitForFunction(()=>{
      const c=document.getElementById('c');
      return c&&c.width===window.innerWidth&&c.height===window.innerHeight;
    });
    // Exercise the actual browser cookie path, not just the Node document
    // mock. The calibration preference is per-device; it must never leak
    // from modern Lighthouse by rewriting that app's cookie.
    await page.evaluate(()=>{
      document.cookie='lighthouse_calibration=5.75; Path=/';
      localStorage.removeItem('dilapidated-display-ppm-v1');
    });
    await page.reload({waitUntil:'load'});
    const inheritedPpm=await page.evaluate(()=>
      window.DilapidatedRemoteBoard.dimensions().pixelsPerMm);
    if(inheritedPpm!==5.75)throw Error('Modern calibration cookie was not inherited on first run');
    const transferSeed={format:'lighthouse-board',version:4,title:'Cookie transfer',
      underlay:'none',elements:[{id:'transfer-physical',kind:'pyramid',size:'large',
        pose:'upright',position:{xMm:25,yMm:35},headingDegrees:30,
        illumination:'wall'}],structures:[]};
    await page.evaluate(seed=>window.DilapidatedRemoteBoard.applyProposal(seed,'seed'),transferSeed);
    // Fresh historical-board sessions now use the modern one-finger
    // cross-edge tip/stand gesture. Exercise real browser pointer input and
    // an actual Canvas state transition before enabling legacy Move mode.
    const defaultTip=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const piece=board.exportState().elements[0];
      const scale=board.dimensions().pixelsPerMm;
      return {label:document.getElementById('gestureMode').textContent,
        x:piece.position.xMm*scale,y:piece.position.yMm*scale};
    });
    if(defaultTip.label!=='One-finger: tip / stand')
      throw Error('Modern one-finger tip/stand must be the initial gesture');
    await page.mouse.move(defaultTip.x,defaultTip.y);
    await page.mouse.down();
    await page.mouse.move(defaultTip.x+95,defaultTip.y,{steps:9});
    await page.mouse.up();
    const tipPose=await page.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose);
    if(tipPose!=='flat')throw Error('Default cross-edge gesture failed to tip a pyramid');
    const tipPixel=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const piece=board.exportState().elements[0];
      const scale=board.dimensions().pixelsPerMm;
      const c=document.getElementById('c'),ctx=c.getContext('2d');
      const pixel=ctx.getImageData(Math.round(piece.position.xMm*scale),
        Math.round(piece.position.yMm*scale),1,1).data;
      return pixel[0];
    });
    if(tipPixel<180)
      throw Error('Tipped pyramid geometry did not paint illuminated Canvas pixels: '+tipPixel);
    await page.locator('#undo').evaluate(el=>el.click());
    const uprightAgain=await page.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements[0].pose);
    if(uprightAgain!=='upright')throw Error('Default tip was not reversible as one Undo');
    await page.locator('#gestureMode').evaluate(el=>el.click());
    if(await page.evaluate(()=>localStorage.getItem('dilapidated-onefinger-mode-v1'))!=='move')
      throw Error('Optional historical one-finger Move preference did not persist');
    await page.locator('#ppm').evaluate(el=>{
      el.value='4.25';el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await page.reload({waitUntil:'load'});
    const localWins=await page.evaluate(()=>({
      ppm:window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,
      cookie:document.cookie,
      position:window.DilapidatedRemoteBoard.exportState().elements[0].position
    }));
    if(localWins.ppm!==4.25||!localWins.cookie.includes('lighthouse_calibration=5.75'))
      throw Error('Local physical calibration must take priority over modern cookie');
    await page.locator('#modernCalibration').evaluate(el=>el.click());
    const copied=await page.evaluate(()=>({
      ppm:window.DilapidatedRemoteBoard.dimensions().pixelsPerMm,
      stored:localStorage.getItem('dilapidated-display-ppm-v1'),
      cookie:document.cookie,
      position:window.DilapidatedRemoteBoard.exportState().elements[0].position
    }));
    if(copied.ppm!==5.75||copied.stored!=='5.75'||
       copied.cookie!==localWins.cookie||
       Math.abs(copied.position.xMm-localWins.position.xMm)>1e-7||
       Math.abs(copied.position.yMm-localWins.position.yMm)>1e-7)
      throw Error('Modern calibration opt-in changed cookie or physical board positions: '+
        JSON.stringify({localWins,copied}));
    await page.evaluate(()=>{
      document.cookie='lighthouse_calibration=; Max-Age=0; Path=/';
      localStorage.removeItem('dilapidated-display-ppm-v1');
      window.DilapidatedRemoteBoard.applyProposal({
        format:'lighthouse-board',version:4,title:'Untitled Table',
        underlay:'none',elements:[],structures:[]},'seed');
      localStorage.removeItem('dilapidated-lighthouse-v1');
      localStorage.removeItem('dilapidated-lighthouse-previous-v1');
    });
    await page.reload({waitUntil:'load'});
    // At narrow-phone width all three essential controls must be visible
    // and tappable without scrolling, rather than pushing Undo offscreen.
    await page.setViewportSize({width:320,height:568});
    const narrow=await page.evaluate(()=>{
      const ids=['menu','undo','redo'];
      return ids.map(id=>{
        const r=document.getElementById(id).getBoundingClientRect();
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};
      });
    });
    if(narrow.some(rect=>rect.left<0||rect.right>320||rect.width<40||rect.bottom>80))
      throw Error('Main toolbar clips a control at 320-pixel width');
    if(narrow[0].right>narrow[1].left+1||narrow[1].right>narrow[2].left+1)
      throw Error('Responsive toolbar controls overlap');
    // A cropped product title is not a discoverable menu. These must be
    // genuine 44px controls, with a fully visible label on 320px Safari.
    const portraitBar=await page.evaluate(()=>{
      const ids=['menu','undo','redo'],out={};
      for(const id of ids){
        const el=document.getElementById(id),r=el.getBoundingClientRect();
        out[id]={label:el.textContent.trim(),height:r.height,width:r.width,
          left:r.left,right:r.right,top:r.top,bottom:r.bottom};
      }
      out.titleHidden=getComputedStyle(document.querySelector('#menu .lhToolbarTitle')).display==='none';
      return out;
    });
    if(!portraitBar.menu.label.startsWith('☰ Menu')||!portraitBar.titleHidden||
      ['menu','undo','redo'].some(id=>portraitBar[id].height<44||
        portraitBar[id].top<0||portraitBar[id].bottom>51||
        portraitBar[id].left<0||portraitBar[id].right>320))
      throw Error('Compact 320px toolbar label/target acceptance failed: '+
        JSON.stringify(portraitBar));
    await page.locator('#menu').click();
    fs.mkdirSync('dilapidated-responsive-atlas',{recursive:true});
    const portraitPanel=await page.evaluate(()=>{
      const p=document.getElementById('panel').getBoundingClientRect();
      return {top:p.top,bottom:p.bottom,left:p.left,right:p.right,
        expanded:document.getElementById('menu').getAttribute('aria-expanded')};
    });
    if(portraitPanel.expanded!=='true'||portraitPanel.top<48||
      portraitPanel.bottom>568||portraitPanel.left<0||portraitPanel.right>320)
      throw Error('Portrait menu overlaps toolbar or falls outside viewport: '+
        JSON.stringify(portraitPanel));
    await page.screenshot({path:'dilapidated-responsive-atlas/'+name+'-portrait.png',
      scale:'css'});

    // Real-browser navigation: one tap reaches commands formerly buried in
    // a long, unstructured menu; filtering never changes the board.
    const sections=await page.locator('#lhMenuNavigation .lhMenuLinks button').allTextContents();
    if(sections.join('|')!=='File|Edit|Boards|Toys|Zendo|Display|Remote|Instructions|All')
      throw Error('Menu section index missing or in wrong order: '+sections.join('|'));
    if((await page.locator('#panel').getAttribute('data-lh-nav'))!=='ready')
      throw Error('Compact menu was not initialized');
    await page.locator('#lhJump-toys').click();
    const toyTab=await page.evaluate(()=>{
      const panel=document.getElementById('panel');
      const toy=document.getElementById('lhMenuSection-toys');
      const nav=document.getElementById('lhMenuNavigation');
      const dice=document.getElementById('diceToggle').getBoundingClientRect();
      const second=document.getElementById('lightLottery').getBoundingClientRect();
      return {
        scroll:panel.scrollTop,
        toyTop:toy.getBoundingClientRect().top,
        navBottom:nav.getBoundingClientRect().bottom,
        panelBottom:panel.getBoundingClientRect().bottom,
        dice:{left:dice.left,right:dice.right,height:dice.height,bottom:dice.bottom},
        second:{left:second.left,right:second.right,height:second.height,bottom:second.bottom},
        selected:document.getElementById('lhJump-toys').getAttribute('aria-pressed')
      };
    });
    if(toyTab.scroll!==0||toyTab.selected!=='true'||
      toyTab.toyTop<toyTab.navBottom-5||toyTab.toyTop>=toyTab.panelBottom||
      toyTab.dice.height<44||toyTab.second.height<44||
      toyTab.dice.left<0||toyTab.second.right>320)
      throw Error('Toys tab must fit and expose touch-sized controls on narrow screens: '+JSON.stringify(toyTab));
    if(!(await page.locator('#diceToggle').isVisible())||
      (await page.locator('#add').isVisible()))
      throw Error('Single-category Toys tab includes unrelated File commands');
    await page.locator('#lhMenuSearch').fill('Dice Bubble');
    if(!(await page.locator('#diceToggle').isVisible())||
      (await page.locator('#add').isVisible()))
      throw Error('Cross-category search did not isolate the requested toy command');
    await page.locator('#lhMenuSearch').fill('Save named board');
    if(!(await page.locator('#saveNamed').isVisible())||
      (await page.locator('#diceToggle').isVisible()))
      throw Error('Cross-category search cannot find File commands from Toys');
    await page.locator('#lhMenuSearch').fill('command that does not exist anywhere');
    if(!(await page.locator('#lhMenuSearchStatus').textContent()).includes('No commands match'))
      throw Error('No-result search must explain why the menu is empty');
    await page.locator('#lhMenuSearch').fill('');
    if(!(await page.locator('#diceToggle').isVisible())||
      (await page.locator('#add').isVisible()))
      throw Error('Clearing search failed to restore the chosen Toys tab');
    // Exercise an actual browser orientation-style resize with the menu
    // open, rather than trusting static CSS or only portrait geometry.
    await page.setViewportSize({width:568,height:320});
    const landscape=await page.evaluate(()=>{
      const box=id=>{
        const r=document.getElementById(id).getBoundingClientRect();
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,
          width:r.width,height:r.height};
      };
      const p=document.getElementById('panel');
      return {bar:['menu','undo','redo'].map(box),panel:box('panel'),
        nav:box('lhMenuNavigation'),search:box('lhMenuSearch'),
        close:box('close'),scrollable:p.scrollHeight>p.clientHeight,
        expanded:document.getElementById('menu').getAttribute('aria-expanded')};
    });
    if(landscape.expanded!=='true'||landscape.panel.top<48||
      landscape.panel.bottom>320||landscape.panel.left<0||
      landscape.panel.right>568||landscape.nav.bottom>landscape.panel.bottom||
      landscape.search.height<44||
      landscape.bar.some(rect=>rect.height<44||rect.left<0||
        rect.right>568||rect.bottom>51))
      throw Error('Landscape menu toolbar/index/scroll geometry failed: '+
        JSON.stringify(landscape));
    await page.screenshot({path:'dilapidated-responsive-atlas/'+name+'-landscape.png',
      scale:'css'});
    // A full, tall File tab must scroll on 320px-high landscape screens,
    // without losing the sticky Close control.
    await page.locator('#lhJump-file').click();
    const landscapeFile=await page.evaluate(()=>{
      const panel=document.getElementById('panel'),close=document.getElementById('close');
      panel.scrollTop=panel.scrollHeight;
      const r=close.getBoundingClientRect(),p=panel.getBoundingClientRect();
      return {scrollable:panel.scrollHeight>panel.clientHeight,
        closeTop:r.top,closeBottom:r.bottom,closeHeight:r.height,
        panelBottom:p.bottom};
    });
    if(!landscapeFile.scrollable||landscapeFile.closeHeight<44||
      landscapeFile.closeTop<48||
      landscapeFile.closeBottom>landscapeFile.panelBottom+1)
      throw Error('Landscape File menu cannot scroll while retaining Close: '+
        JSON.stringify(landscapeFile));
    await page.locator('#lhJump-toys').click();
    // Short landscape must not hide either Dice Bubble's close/roll controls
    // outside the glass, even when both independent windows are visible.
    await page.locator('#diceToggle').evaluate(el=>el.click());
    await page.locator('#diceToggleSecond').evaluate(el=>el.click());
    const diceLandscape=await page.evaluate(()=>{
      return ['diceBubble','diceBubbleSecond'].map(id=>{
        const el=document.getElementById(id),r=el.getBoundingClientRect();
        const close=document.getElementById(id==='diceBubble'?'diceClose':'diceCloseSecond')
          .getBoundingClientRect();
        return {id,visible:getComputedStyle(el).display!=='none',
          left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height,
          contentHeight:el.scrollHeight,closeHeight:close.height,
          closeTop:close.top,closeBottom:close.bottom};
      });
    });
    if(diceLandscape.some(win=>!win.visible||win.left<0||win.right>568||
      win.top<0||win.bottom>321||win.height>263||win.closeHeight<44))
      throw Error('Dual Dice Bubble controls clip in landscape: '+
        JSON.stringify(diceLandscape));
    await page.screenshot({path:'dilapidated-responsive-atlas/'+name+'-landscape-dice.png',
      scale:'css'});
    await page.locator('#diceCloseSecond').evaluate(el=>el.click());
    await page.locator('#diceClose').evaluate(el=>el.click());
    // The Master-rule picker previously had a fixed 174px top margin, which
    // left its bottom below 320px and made several rule options unreachable.
    await page.evaluate(()=>window.DilapidatedZendoRules.open());
    const zendoLandscape=await page.evaluate(()=>{
      const el=document.getElementById('zendoRulesPanel'),r=el.getBoundingClientRect();
      return {visible:getComputedStyle(el).display!=='none',
        top:r.top,bottom:r.bottom,left:r.left,right:r.right,
        height:r.height,scrollable:el.scrollHeight>el.clientHeight};
    });
    if(!zendoLandscape.visible||zendoLandscape.top<50||
      zendoLandscape.bottom>321||zendoLandscape.left<0||
      zendoLandscape.right>568||zendoLandscape.height<100)
      throw Error('Master rule controls clip in short landscape: '+
        JSON.stringify(zendoLandscape));
    await page.screenshot({path:'dilapidated-responsive-atlas/'+name+'-landscape-zendo.png',
      scale:'css'});
    await page.locator('#zendoRulesClose').evaluate(el=>el.click());
    result.responsiveScreenshots=4;
    await page.setViewportSize({width:320,height:568});
    await page.locator('#lhJump-display').click();
    if(!(await page.locator('#sharpTips').isVisible()))
      throw Error('Display section is missing the sharp triangle control');
    await page.locator('#brightnessGuide').click();
    if(!/Safari cannot change/.test(await page.locator('#displayGuideStatus').innerText()))
      throw Error('Browser brightness limits are not disclosed');
    await page.locator('#orientationGuide').click();
    if(!/rotation lock/.test(await page.locator('#displayGuideStatus').innerText()))
      throw Error('Orientation lock guidance is missing');
    await page.locator('#fullscreenGuide').click();
    if(!/Add to Home Screen/.test(await page.locator('#displayGuideStatus').innerText()))
      throw Error('iPad full-screen installation help is missing');
    await page.locator('#lhJump-zendo').click();
    if(!(await page.locator('#zendoToggle').isVisible())||
      !(await page.locator('#lhOpenZendoRules').isVisible())||
      (await page.locator('#diceToggle').isVisible()))
      throw Error('Zendo must have its own accessible stones and rule controls');
    // An actual one-tap menu command must bring up secret rule cards, not
    // merely list a button. Restore the clean state for later toy tests.
    await page.locator('#lhOpenZendoRules').click();
    if(!(await page.locator('#zendoRulesPanel').isVisible())||
      (await page.locator('#panel').isVisible()))
      throw Error('Zendo rule shortcut failed to open private rule controls');
    if(await page.locator('#zendoLayer').isVisible())
      throw Error('Opening Zendo rules must not enable the stone overlay');
    // Pairing a formerly local Master as a locked Display must instantly
    // conceal an already-open secret card, even without a board update.
    const secretPrivacy=await page.evaluate(()=>{
      const bridge=window.DilapidatedRemoteBoard,api=window.DilapidatedZendoRules,
        panel=document.getElementById('zendoRulesPanel');
      const original=panel.style.display==='block';
      bridge.setRemotePaired(true,'display',false);
      const concealed=panel.style.display==='none';
      api.open();
      const denied=panel.style.display==='none';
      bridge.setRemotePaired(false);
      const staysClosed=panel.style.display==='none';
      api.open();
      const restored=panel.style.display==='block';
      api.close();
      return {original,concealed,denied,staysClosed,restored};
    });
    if(Object.values(secretPrivacy).some(value=>!value))
      throw Error('Remote authority failed to conceal private Zendo rule: '+
        JSON.stringify(secretPrivacy));
    await page.locator('#menu').click();
    await page.locator('#lhJump-instructions').click();
    if(!(await page.locator('#helpToggle').isVisible())||
      (await page.locator('#zendoToggle').isVisible()))
      throw Error('Instructions must be distinct from the Zendo and Toys menus');
    await page.locator('#lhJump-file').click();
    // File restoration must work on real Chromium and WebKit, including the
    // mobile-width chooser, a conflicting name and a fresh named board.
    const archiveVisibility=await page.locator('#namedArchiveFile').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return {width:r.width,height:r.height,input:el.type};
    });
    if(archiveVisibility.input!=='file'||archiveVisibility.height<40||
      archiveVisibility.width>320)
      throw Error('Named-board archive chooser is not reachable on narrow screens: '+
        JSON.stringify(archiveVisibility));
    const archiveBrowser=await page.evaluate(()=>{
      const key='dilapidated-named-boards-v1';
      const before=localStorage.getItem(key);
      const board=(title)=>JSON.stringify({shapes:[],ppm:4,grid:'none',
        ox:0,oy:0,snap:false,title,tableData:{}});
      const original=board('Original'),newer=board('Other');
      localStorage.setItem(key,JSON.stringify({Existing:original}));
      window.__archiveSmoke={before,original,newer};
      return {before,original,newer};
    });
    await page.evaluate(()=>{window.__archiveOriginalConfirm=window.confirm;window.confirm=()=>true;});
    await page.locator('#namedArchiveFile').setInputFiles({
      name:'portable-saved-boards.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({
        Existing:archiveBrowser.newer,NewBoard:archiveBrowser.original
      }))
    });
    await page.waitForFunction(()=>
      /Imported 2 saved boards/.test(document.getElementById('namedStatus').textContent));
    const archiveResult=await page.evaluate(()=>{
      const entries=JSON.parse(localStorage.getItem('dilapidated-named-boards-v1'));
      const saved=window.__archiveSmoke;
      return {
        preserved:entries.Existing===saved.original,
        conflictRenamed:entries['Existing (imported 2)']===saved.newer,
        imported:entries.NewBoard===saved.original,
        listed:document.getElementById('namedPicker').innerHTML.includes('NewBoard')
      };
    });
    if(Object.values(archiveResult).some(value=>!value))
      throw Error('Real-browser named archive import lost saved data: '+
        JSON.stringify(archiveResult));
    // Download a real portable file in each browser. A green FileReader test
    // alone cannot establish that the exported file is actually restorable.
    const downloadReady=page.waitForEvent('download',{timeout:10000});
    await page.locator('#exportNamedArchive').click();
    const downloaded=await downloadReady;
    const archiveFile=JSON.parse(fs.readFileSync(await downloaded.path(),'utf8'));
    if(downloaded.suggestedFilename()!=='dilapidated-saved-boards.json'||
       Object.keys(archiveFile).length!==3||
       archiveFile.Existing!==archiveBrowser.original||
       archiveFile['Existing (imported 2)']!==archiveBrowser.newer||
       archiveFile.NewBoard!==archiveBrowser.original)
      throw Error('Downloaded saved-board archive is not a faithful portable library');
    // Reload must retain the imported library, not merely update a picker in
    // memory. Verify the real select control and restore the prior test data.
    await page.reload({waitUntil:'load'});
    // Restore the open narrow-screen File menu for the subsequent visual,
    // keyboard and panel-geometry acceptance steps.
    await page.locator('#menu').click();
    await page.locator('#lhJump-file').click();
    const archivedAfterReload=await page.evaluate(()=>{
      const stored=JSON.parse(localStorage.getItem('dilapidated-named-boards-v1'));
      document.getElementById('namedRefresh').click();
      const choices=[...document.getElementById('namedPicker').options]
        .map(option=>option.value);
      return {existing:stored.Existing,copy:stored['Existing (imported 2)'],
        newBoard:stored.NewBoard,choices};
    });
    if(archivedAfterReload.existing!==archiveBrowser.original||
       archivedAfterReload.copy!==archiveBrowser.newer||
       archivedAfterReload.newBoard!==archiveBrowser.original||
       !archivedAfterReload.choices.includes('NewBoard'))
      throw Error('Saved-board archive did not survive a real browser reload: '+
        JSON.stringify(archivedAfterReload));
    await page.evaluate(before=>{
      if(before===null)localStorage.removeItem('dilapidated-named-boards-v1');
      else localStorage.setItem('dilapidated-named-boards-v1',before);
      document.getElementById('namedRefresh').click();
    },archiveBrowser.before);
    // The optional All tab restores the legacy complete-menu workflow for
    // power users. Its local preference persists across subsequent reloads.
    await page.locator('#lhJump-all').click();
    if(!(await page.locator('#add').isVisible())||
      !(await page.locator('#diceToggle').isVisible())||
      (await page.locator('#lhJump-all').getAttribute('aria-pressed'))!=='true')
      throw Error('All-controls mode does not reveal every menu category');
    await page.reload({waitUntil:'load'});
    await page.locator('#menu').click();
    if(!(await page.locator('#add').isVisible())||
      !(await page.locator('#diceToggle').isVisible()))
      throw Error('Saved All-controls preference was not restored after reload');

    // Remote assets load on the real board, but this invalid-code smoke
    // check never reaches the external broker.
    const remoteSmoke=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const ui=window.DilapidatedRemoteUI;
      document.getElementById('remoteConnect').click();
      return {adapter:!!adapter,ui:!!ui,
        title:adapter&&adapter.exportState().title,
        status:document.getElementById('remoteStatus').textContent};
    });
    if(!remoteSmoke.adapter||!remoteSmoke.ui||!remoteSmoke.title||
      !/six-character pairing code|needs Web Crypto/i.test(remoteSmoke.status))
      throw Error('Encrypted Remote Table Display modules or pairing feedback did not initialize');
    // A modern Lighthouse Controller sends wireDie snapshots rather than
    // the lightweight diceFaces array. Both should render as distinct
    // read-only groups on the actual browser Canvas page.
    const wireDice=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const before=JSON.stringify(adapter.exportState());
      try{
        adapter.setRemotePaired(true,'display',false);
        const applied=adapter.applyRuntime({
          activeToys:['wireDie'],diceBubbleCount:2,
          dice:{selectedIds:['standard#1','d20#2'],
                faces:{'standard#1':5,'d20#2':19}},
          secondDice:{selectedIds:['color#1'],faces:{'color#1':1}}
        });
        const groups=[...document.querySelectorAll('#remoteDiceFaces .remote-dice-group')];
        return {applied,groups:groups.map(node=>[...node.children].map(c=>c.textContent)),
          polyCanvases:groups.map(node=>node.querySelectorAll('canvas').length),
          visible:document.getElementById('remoteDiceBubble').style.display==='block',
          unchanged:JSON.stringify(adapter.exportState())===before};
      }finally{
        adapter.setRemotePaired(false);
        adapter.clearRemoteRuntime();
      }
    });
    if(!wireDice.applied||!wireDice.visible||!wireDice.unchanged||wireDice.polyCanvases.join('|')!=='2|1'||
       wireDice.groups.length!==2||
       wireDice.groups[0].join('|')!=='6|20'||
       wireDice.groups[1].join('|')!=='♥')
      throw Error('Modern Controller Dice Bubble did not mirror on old table: '+
        JSON.stringify(wireDice));
    // Exercise an invalid legacy group through the real import menu on both
    // browsers, without relying on the Node mock or native dialog handling.
    const invalidLegacyGroup=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const before=JSON.stringify(adapter.exportState());
      const invalid={shapes:[{id:'orphan-member',x:0,y:0,size:0,
        kind:'pyramid',outline:true,flat:false,group:'orphan',
        groupKind:'nest'}],grid:'none',snap:false,ox:0,oy:0};
      const originalPrompt=window.prompt,originalAlert=window.alert;
      try{
        window.alert=()=>{};
        // A fresh profile may not have autosaved its initial empty board.
        // Establish a persisted baseline before testing failed imports.
        document.getElementById('save').click();
        const savedBefore=localStorage.getItem('dilapidated-lighthouse-v1');
        window.prompt=()=>JSON.stringify(invalid);
        document.getElementById('import').click();
        return {
          rejected:/Import failed: Invalid saved structure membership/.test(
            document.getElementById('importStatus').textContent),
          boardUnchanged:JSON.stringify(adapter.exportState())===before,
          autosaveUnchanged:localStorage.getItem('dilapidated-lighthouse-v1')===savedBefore
        };
      }finally{
        window.prompt=originalPrompt;
        window.alert=originalAlert;
      }
    });
    if(Object.values(invalidLegacyGroup).some(value=>!value))
      throw Error('Browser orphaned-group import damaged the working board: '+
        JSON.stringify(invalidLegacyGroup));
    // Test modern-equivalent structure relabel and member edits in both
    // Chromium and WebKit, through the actual import/editor UI.
    const structureParity=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const group='browser-offset-stack';
      const piece=(id,x)=>({id,x,y:0,size:1,angle:0,outline:false,
        flat:false,group,groupKind:'stack',kind:'block',face:'triangle'});
      const fixture={shapes:[piece('browser-first',0),piece('browser-second',80)],
        grid:'none',snap:false,ox:0,oy:0};
      const originalPrompt=window.prompt,originalAlert=window.alert;
      try{
        window.prompt=()=>JSON.stringify(fixture);window.alert=()=>{};
        document.getElementById('import').click();
        const before=adapter.exportState();
        const c=document.getElementById('c');
        c.onmousedown({clientX:c.width/2,clientY:c.height/2});
        window.onmouseup({clientX:c.width/2,clientY:c.height/2});
        const selected=adapter.selectedId();
        document.getElementById('structureKind').click();
        const after=adapter.exportState();
        document.getElementById('light').click();
        const illuminated=adapter.exportState();
        document.getElementById('undo').click();
        document.getElementById('undo').click();
        const restored=adapter.exportState();
        return {
          selected:selected==='browser-first',
          relabeled:after.structures.length===1&&after.structures[0].kind==='nest',
          positionsUnchanged:JSON.stringify(after.elements)===JSON.stringify(before.elements),
          illuminationKeptGroup:illuminated.structures.length===1&&
            illuminated.structures[0].kind==='nest',
          undoRestores:JSON.stringify(restored.elements)===JSON.stringify(before.elements)&&
            restored.structures.length===1&&restored.structures[0].kind==='stack'
        };
      }finally{
        window.prompt=originalPrompt;window.alert=originalAlert;
      }
    });
    if(Object.values(structureParity).some(value=>!value))
      throw Error('Browser structure relabel/edit parity failed: '+
        JSON.stringify(structureParity));
    // A real canvas gesture must not move a distant member of an imported,
    // non-colocated stack. Verify the live board and a rollback in both engines.
    const unalignedGesture=await page.evaluate(()=>{
      // Undo/cancel must restore everything, not just physical positions.
      // Restoring a local snapshot can round-trip viewport/calibration
      // coordinates through floating-point arithmetic. Compare the board's
      // complete semantic state, not a byte-identical serialized float.
      const sameBoard=(a,b)=>{
        if(a===b)return true;
        if(typeof a==='number'&&typeof b==='number')
          return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7;
        if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
        const keysA=Object.keys(a),keysB=Object.keys(b);
        return keysA.length===keysB.length&&keysA.every(k=>
          Object.prototype.hasOwnProperty.call(b,k)&&sameBoard(a[k],b[k]));
      };
      const adapter=window.DilapidatedRemoteBoard;
      const group='browser-split-group';
      const piece=(id,x,angle)=>({id,x,y:0,size:0,angle,outline:false,
        flat:false,group,groupKind:'stack',kind:'block',face:'triangle'});
      const fixture={shapes:[piece('split-near',0,0),
        piece('split-far',80,45)],grid:'none',snap:false,ox:0,oy:0};
      const originalPrompt=window.prompt,originalAlert=window.alert;
      try{
        window.prompt=()=>JSON.stringify(fixture);
        window.alert=()=>{};
        document.getElementById('import').click();
        const before=adapter.exportState();
        const c=document.getElementById('c'),x=c.width/2,y=c.height/2;
        c.onmousedown({clientX:x,clientY:y});
        window.onmouseup({clientX:x,clientY:y});
        const selected=adapter.selectedId()==='split-near';
        const selectionUnchanged=sameBoard(adapter.exportState(),before);
        c.onmousedown({clientX:x,clientY:y});
        window.onmousemove({clientX:x+30,clientY:y+12});
        window.onmouseup({clientX:x+30,clientY:y+12});
        const after=adapter.exportState();
        const movedNear=after.elements[0].position.xMm>
          before.elements[0].position.xMm+3;
        const keptFar=after.elements[1].position.xMm===
          before.elements[1].position.xMm&&
          after.elements[1].headingDegrees===45;
        const split=after.structures.length===0;
        document.getElementById('undo').click();
        const afterUndo=adapter.exportState();
        const undoRestores=sameBoard(afterUndo,before);
        const savedBefore=localStorage.getItem('dilapidated-lighthouse-v1');
        c.onmousedown({clientX:x,clientY:y});
        window.onmousemove({clientX:x+30,clientY:y+12});
        window.dispatchEvent(new Event('blur'));
        window.onmouseup({clientX:x+30,clientY:y+12});
        const afterCancel=adapter.exportState();
        const canceled=sameBoard(afterCancel,before);
        const autosaveUnchanged=localStorage.getItem('dilapidated-lighthouse-v1')===
          savedBefore;
        return {selected,selectionUnchanged,movedNear,keptFar,split,undoRestores,canceled,
          autosaveUnchanged,
          ...(undoRestores&&canceled?{}:{debugBefore:before,
            debugUndo:afterUndo,debugCancel:afterCancel})};
      }finally{
        window.prompt=originalPrompt;
        window.alert=originalAlert;
      }
    });
    if(Object.values(unalignedGesture).some(value=>!value))
      throw Error('Browser unaligned-structure drag/Undo/cancel regression: '+
        JSON.stringify(unalignedGesture));
    const panelBounds=await page.locator('#panel').boundingBox();
    if(!panelBounds||panelBounds.x<0||panelBounds.x+panelBounds.width>320||
        panelBounds.y+panelBounds.height>568||panelBounds.y<narrow[0].bottom)
      throw Error('Settings panel clips or overlaps toolbar at narrow width');
    if(await page.locator('#menu').getAttribute('aria-expanded')!=='true')
      throw Error('Menu accessibility state does not reflect opening');
    await page.locator('#helpToggle').click();
    if(!(await page.locator('#keyboardHelp').isVisible()))
      throw Error('Help must open from the settings panel on narrow screens');
    await page.keyboard.press('Escape');
    if(await page.locator('#keyboardHelp').isVisible())
      throw Error('Escape must dismiss keyboard help');
    await page.locator('#close').click();
    await page.setViewportSize({width:414,height:896});
    await page.locator('#menu').click();
    // Exercise named-board corruption recovery in real Chromium and WebKit.
    // A broken catalogue must not be replaced merely by opening it.
    const damagedNamed='{"truncated":';
    await page.evaluate(raw=>localStorage.setItem('dilapidated-named-boards-v1',raw),damagedNamed);
    await page.locator('#loadNamed').click();
    if(!(await page.locator('#namedStatus').innerText()).includes('damaged'))
      throw Error('Broken named-board directory was not reported');
    if(await page.evaluate(()=>localStorage.getItem('dilapidated-named-boards-v1'))!==damagedNamed)
      throw Error('Opening named boards overwrote corrupted directory');
    // Damaged originals must be preserved as real files, even when invalid JSON.
    const rawReady=page.waitForEvent('download',{timeout:10000});
    await page.locator('#downloadNamedRaw').click();
    const rawDownload=await rawReady;
    if(rawDownload.suggestedFilename()!=='dilapidated-saved-boards-raw.txt'||
       fs.readFileSync(await rawDownload.path(),'utf8')!==damagedNamed)
      throw Error('Raw library download was not a faithful recovery copy');
    const copiedRaw=new Promise(resolve=>page.once('dialog',async dialog=>{
      const value=dialog.defaultValue();await dialog.dismiss();resolve(value);
    }));
    await page.locator('#copyNamedData').click();
    if(await copiedRaw!==damagedNamed)throw Error('Cannot copy intact damaged-directory bytes');
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#archiveDamagedNamed').click();
    const archiveState=await page.evaluate(()=>({
      live:localStorage.getItem('dilapidated-named-boards-v1'),
      archived:localStorage.getItem('dilapidated-named-boards-damaged-v1')
    }));
    if(archiveState.live!=='{}'||archiveState.archived!==damagedNamed)
      throw Error('Named-board reset did not preserve damaged raw archive');
    const archivedReady=page.waitForEvent('download',{timeout:10000});
    await page.locator('#downloadArchivedNamedRaw').click();
    const archivedDownload=await archivedReady;
    if(archivedDownload.suggestedFilename()!=='dilapidated-damaged-library-raw.txt'||
       fs.readFileSync(await archivedDownload.path(),'utf8')!==damagedNamed)
      throw Error('Archived damaged library download lost original bytes');
    page.once('dialog',dialog=>dialog.accept('Browser recovery board'));
    await page.locator('#saveNamed').click();
    const savedNames=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-named-boards-v1')));
    if(!Object.prototype.hasOwnProperty.call(savedNames,'Browser recovery board'))
      throw Error('Named boards cannot be saved after an archived reset');
    // A single damaged saved table must not force the player to discard
    // healthy named tables. Recover usable copies, retaining the exact
    // unaltered original for manual rescue of the broken entry.
    const partialLibrary=await page.evaluate(()=>{
      const key='dilapidated-named-boards-v1';
      const damaged='dilapidated-named-boards-damaged-v1';
      const priorArchive=localStorage.getItem(damaged);
      const directory=JSON.parse(localStorage.getItem(key));
      directory['Unreadable table']='{"shapes":[{"size":';
      const raw=JSON.stringify(directory);
      localStorage.removeItem(damaged);
      localStorage.setItem(key,raw);
      return {raw,priorArchive};
    });
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#archiveDamagedNamed').click();
    const recoveredLibrary=await page.evaluate(()=>{
      const current=localStorage.getItem('dilapidated-named-boards-v1');
      const archive=localStorage.getItem('dilapidated-named-boards-damaged-v1');
      return {current,archive,
        status:document.getElementById('namedStatus').textContent};
    });
    if(recoveredLibrary.archive!==partialLibrary.raw||
       !JSON.parse(recoveredLibrary.current)['Browser recovery board']||
       Object.keys(JSON.parse(recoveredLibrary.current)).length!==1||
       !/Recovered 1 valid saved board/.test(recoveredLibrary.status))
      throw Error('Partially damaged library did not rescue intact saved boards: '+
        JSON.stringify(recoveredLibrary));
    await page.evaluate(old=>{
      if(old===null)localStorage.removeItem('dilapidated-named-boards-damaged-v1');
      else localStorage.setItem('dilapidated-named-boards-damaged-v1',old);
    },partialLibrary.priorArchive);
    // The structure-parity fixture above deliberately imports two members.
    // Start this independent keyboard test from a genuinely empty board so
    // shapes[0] identifies the newly selected pyramid, not an old member.
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#clear').click();
    const emptied=await page.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements.length===0);
    if(!emptied)throw Error('Keyboard smoke-test reset did not clear imported structure fixture');
    await page.locator('#add').click();
    await page.keyboard.press('ArrowRight');
    let keyBoard=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(Math.abs(keyBoard.shapes[0].x-1)>.001)
      throw Error('Keyboard nudge did not move a pyramid by one millimeter');
    await page.keyboard.press('Control+z');
    keyBoard=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(Math.abs(keyBoard.shapes[0].x)>.001)
      throw Error('Keyboard Undo did not restore the original pyramid location');
    // A portable board must have the same physical millimeter positions
    // after an orientation change, Safari viewport-height change, and
    // loading a snapshot that was recorded for a different viewport.
    const physicalBefore=await page.evaluate(()=>({
      position:window.DilapidatedRemoteBoard.exportState().elements[0].position,
      snapshot:localStorage.getItem('dilapidated-lighthouse-v1')
    }));
    await page.setViewportSize({width:896,height:414});
    const physicalLandscape=await page.evaluate(()=>
      window.DilapidatedRemoteBoard.exportState().elements[0].position);
    await page.setViewportSize({width:896,height:380});
    await page.evaluate(snapshot=>{
      localStorage.setItem('dilapidated-lighthouse-v1',snapshot);
      document.getElementById('load').click();
    },physicalBefore.snapshot);
    const physicalReloaded=await page.evaluate(()=>
      window.DilapidatedRemoteBoard.exportState().elements[0].position);
    await page.setViewportSize({width:414,height:896});
    const physicalPortrait=await page.evaluate(()=>
      window.DilapidatedRemoteBoard.exportState().elements[0].position);
    for(const [label,position] of [
      ['landscape',physicalLandscape],['restored',physicalReloaded],
      ['portrait',physicalPortrait]
    ])for(const axis of ['xMm','yMm'])
      if(Math.abs(position[axis]-physicalBefore.position[axis])>0.001)
        throw Error('Pyramid '+axis+' shifted after '+label+' viewport change');
    // Exercise the actual playable-board Remote adapter, not a stub:
    // valid Controller proposals must move a physical piece in one Undo step,
    // while malformed proposals must leave local data untouched.
    const proposalProof=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const original=adapter.exportState();
      if(original.elements.length!==1)return {error:'expected one piece'};
      const changed=JSON.parse(JSON.stringify(original));
      changed.elements[0].position.xMm+=12;
      const accepted=adapter.applyProposal(changed);
      const moved=adapter.exportState();
      document.getElementById('undo').click();
      const undone=adapter.exportState();
      const malformed=JSON.parse(JSON.stringify(original));
      malformed.elements[0].position.xMm='not-a-coordinate';
      const rejected=adapter.applyProposal(malformed);
      const afterRejected=adapter.exportState();
      return {
        accepted, rejected,
        movedBy:moved.elements[0].position.xMm-original.elements[0].position.xMm,
        undoneBy:undone.elements[0].position.xMm-original.elements[0].position.xMm,
        unchanged:JSON.stringify(undone)===JSON.stringify(afterRejected)
      };
    });
    if(!proposalProof.accepted||proposalProof.rejected||
       Math.abs(proposalProof.movedBy-12)>.001||
       Math.abs(proposalProof.undoneBy)>.001||!proposalProof.unchanged)
      throw Error('Remote board proposal/Undo/invalid-payload rollback failed: '+
        JSON.stringify(proposalProof));
    // Exercise the real board Canvas touch listeners in Chromium and WebKit,
    // including touch identity, combined transforms, Undo and interruption.
    const directTouchProof=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const original=board.exportState();
      const canvas=document.getElementById('c');
      const rect=canvas.getBoundingClientRect();
      const scale=board.dimensions().pixelsPerMm;
      const center={xMm:canvas.width/(2*scale),yMm:canvas.height/(2*scale)};
      const isolated=JSON.parse(JSON.stringify(original));
      isolated.elements=[{
        id:'gesture-probe',size:'large',pose:'upright',position:center,
        headingDegrees:0,illumination:'full',kind:'pyramid',wedgeFlatFace:'triangle'
      },{
        id:'stationary-neighbor',size:'small',pose:'upright',
        position:{xMm:center.xMm+30,yMm:center.yMm-28},
        headingDegrees:45,illumination:'wall',kind:'pyramid',wedgeFlatFace:'triangle'
      }];
      isolated.structures=[];isolated.underlay='none';isolated.tableData={};
      if(!board.applyProposal(isolated))return {error:'seed rejected'};
      const before=board.exportState().elements[0];
      const neighborBefore=board.exportState().elements[1];
      const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
      const finger=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
      const send=(type,touches,changed)=>{
        const event=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(event,'touches',{value:touches});
        Object.defineProperty(event,'changedTouches',{value:changed||touches});
        canvas.dispatchEvent(event);
      };
      const p=finger(41,cx-8,cy-8),q=finger(42,cx+24,cy-8);
      const movedP=finger(41,cx+10,cy+18),movedQ=finger(42,cx+10,cy+55);
      send('touchstart',[p]);
      send('touchstart',[p,q]);
      // Deliberately reverse Safari's touch array order.
      send('touchmove',[movedQ,movedP]);
      send('touchend',[],[movedP,movedQ]);
      const after=board.exportState().elements[0];
      const neighborAfter=board.exportState().elements[1];
      const untouchedNeighbor=JSON.stringify(neighborAfter)===
        JSON.stringify(neighborBefore);
      document.getElementById('undo').click();
      const undone=board.exportState().elements[0];
      const rotated=Math.abs(after.headingDegrees-before.headingDegrees)>40;
      const moved=Math.abs(after.position.xMm-before.position.xMm)>1||
        Math.abs(after.position.yMm-before.position.yMm)>1;
      const undoRestored=Math.abs(undone.headingDegrees-before.headingDegrees)<.01&&
        Math.abs(undone.position.xMm-before.position.xMm)<.01&&
        Math.abs(undone.position.yMm-before.position.yMm)<.01;
      // A third finger cancels the whole pending two-finger operation.
      send('touchstart',[p]);
      send('touchstart',[p,q]);
      send('touchmove',[movedP,movedQ]);
      send('touchstart',[movedP,movedQ,finger(43,cx+60,cy+40)]);
      send('touchend',[],[movedP,movedQ]);
      const cancelled=board.exportState().elements[0];
      const thirdFingerRolledBack=
        Math.abs(cancelled.headingDegrees-before.headingDegrees)<.01&&
        Math.abs(cancelled.position.xMm-before.position.xMm)<.01&&
        Math.abs(cancelled.position.yMm-before.position.yMm)<.01;
      // On blank space, the same gesture moves the entire board instead of
      // grabbing whichever pyramid happened to be selected previously.
      const blankP=finger(51,cx-170,cy-150),blankQ=finger(52,cx-135,cy-150);
      const blankMoveP=finger(51,cx-146,cy-138),
        blankMoveQ=finger(52,cx-111,cy-138);
      send('touchstart',[blankP]);
      send('touchstart',[blankP,blankQ]);
      send('touchmove',[blankMoveQ,blankMoveP]);
      send('touchend',[],[blankMoveP,blankMoveQ]);
      const afterPan=board.exportState().elements;
      const panBoth=afterPan.every((piece,i)=>{
        const origin=i===0?before:neighborBefore;
        return Math.abs(piece.position.xMm-origin.position.xMm)>1&&
          Math.abs(piece.position.yMm-origin.position.yMm)>1;
      });
      document.getElementById('undo').click();
      const panUndone=board.exportState().elements;
      const panUndo=panUndone.every((piece,i)=>{
        const origin=i===0?before:neighborBefore;
        return Math.abs(piece.position.xMm-origin.position.xMm)<.01&&
          Math.abs(piece.position.yMm-origin.position.yMm)<.01;
      });
      // When both fingers start outside the pyramid, their midpoint still
      // identifies the intended piece, matching modern scale-focal targeting.
      const outerP=finger(61,cx-65,cy),outerQ=finger(62,cx+65,cy);
      const outerMoveP=finger(61,cx-48,cy+22),
        outerMoveQ=finger(62,cx+82,cy+22);
      send('touchstart',[outerP,outerQ]);
      send('touchmove',[outerMoveP,outerMoveQ]);
      send('touchend',[],[outerMoveP,outerMoveQ]);
      const focalAfter=board.exportState().elements;
      const midpointTargeted=
        focalAfter[0].position.yMm>before.position.yMm+1&&
        Math.abs(focalAfter[1].position.yMm-neighborBefore.position.yMm)<.01;
      document.getElementById('undo').click();
      // Safari usually delivers the first finger before the second. If the
      // first finger started off the pyramid, the later focal midpoint must
      // still acquire it, instead of permanently locking in a blank target.
      send('touchstart',[outerP]);
      send('touchstart',[outerP,outerQ]);
      send('touchmove',[outerMoveQ,outerMoveP]);
      send('touchend',[],[outerMoveP,outerMoveQ]);
      const sequentialAfter=board.exportState().elements;
      const sequentialMidpointTargeted=
        sequentialAfter[0].position.yMm>before.position.yMm+1&&
        Math.abs(sequentialAfter[1].position.yMm-neighborBefore.position.yMm)<.01;
      document.getElementById('undo').click();
      // Symmetric two-finger spreading over empty space has a fixed focal
      // point. It must not slide the entire board toward the first finger.
      const idleP=finger(71,cx-165,cy-150),idleQ=finger(72,cx-125,cy-150);
      send('touchstart',[idleP,idleQ]);
      send('touchmove',[finger(71,cx-180,cy-150),
        finger(72,cx-110,cy-150)]);
      send('touchend',[],[idleP,idleQ]);
      const afterSymmetric=board.exportState().elements;
      const symmetricPanStable=afterSymmetric.every((piece,i)=>{
        const origin=i===0?before:neighborBefore;
        return Math.abs(piece.position.xMm-origin.position.xMm)<.01&&
          Math.abs(piece.position.yMm-origin.position.yMm)<.01;
      });
      const restored=board.applyProposal(original);
      return {rotated,moved,untouchedNeighbor,undoRestored,
        thirdFingerRolledBack,panBoth,panUndo,midpointTargeted,
        sequentialMidpointTargeted,symmetricPanStable,restored,
        angle:after.headingDegrees,deltaX:after.position.xMm-before.position.xMm,
        deltaY:after.position.yMm-before.position.yMm};
    });
    if(!directTouchProof.rotated||!directTouchProof.moved||
       !directTouchProof.untouchedNeighbor||!directTouchProof.undoRestored||
       !directTouchProof.thirdFingerRolledBack||!directTouchProof.panBoth||
       !directTouchProof.panUndo||!directTouchProof.midpointTargeted||
       !directTouchProof.sequentialMidpointTargeted||
       !directTouchProof.symmetricPanStable||!directTouchProof.restored)
      throw Error('Actual Canvas two-finger transform/Undo/cancellation failed: '+
        JSON.stringify(directTouchProof));
    // Source parity: BoardController.transformBy resolves contacts during
    // every two-finger frame, not only in the optional legacy Move mode.
    // Verify actual Chrome/WebKit Canvas illumination moves with the pushed
    // neighbor, and one Undo restores both pieces and their old pixels.
    const modernPush=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const original=board.exportState();
      const canvas=document.getElementById('c'),rect=canvas.getBoundingClientRect();
      const ppm=board.dimensions().pixelsPerMm;
      const center={xMm:canvas.width/(2*ppm),yMm:canvas.height/(2*ppm)};
      const piece=(id,size,x)=>({id,size,pose:'upright',
        position:{xMm:center.xMm+x,yMm:center.yMm},
        headingDegrees:0,illumination:'full',kind:'pyramid',
        wedgeFlatFace:'triangle'});
      const seed=JSON.parse(JSON.stringify(original));
      seed.elements=[piece('push-moving','small',0),
        piece('push-stationary','large',23)];
      seed.structures=[];seed.underlay='none';seed.tableData={};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const before=board.exportState();
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      const send=(type,touches,changed)=>{
        const ev=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(ev,'touches',{value:touches});
        Object.defineProperty(ev,'changedTouches',{value:changed||touches});
        canvas.dispatchEvent(ev);
      };
      const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
      const p=finger(91,cx,cy),q=finger(92,cx+10,cy);
      send('touchstart',[p]);send('touchstart',[p,q]);
      send('touchmove',[finger(91,cx+8*ppm,cy),
        finger(92,cx+10+8*ppm,cy)]);
      const during=board.exportState();
      const continuous=during.elements[1].position.xMm>
        before.elements[1].position.xMm+1;
      // At the far edge of the displaced LARGE solid, the actual Canvas
      // must be illuminated during the gesture, then dark after Undo.
      const probeX=Math.round((during.elements[1].position.xMm+
        25.4/2-1)*ppm),probeY=Math.round(center.yMm*ppm);
      const ctx=canvas.getContext('2d');
      const duringPixel=ctx.getImageData(probeX,probeY,1,1).data[0];
      send('touchend',[],[finger(91,cx+8*ppm,cy),
        finger(92,cx+10+8*ppm,cy)]);
      const after=board.exportState();
      document.getElementById('undo').click();
      const undone=board.exportState();
      const undonePixel=ctx.getImageData(probeX,probeY,1,1).data[0];
      const undo=undone.elements.every((p,i)=>
        Math.abs(p.position.xMm-before.elements[i].position.xMm)<.01&&
        Math.abs(p.position.yMm-before.elements[i].position.yMm)<.01);
      const committed=after.elements[1].position.xMm>
        before.elements[1].position.xMm+1;
      const restored=board.applyProposal(original,'seed');
      return {seeded:true,continuous,committed,undo,restored,
        duringPixel,undonePixel,probeX,
        pushLabel:document.getElementById('collision').textContent};
    });
    if(!modernPush.seeded||!modernPush.continuous||!modernPush.committed||
       !modernPush.undo||!modernPush.restored||
       modernPush.duringPixel<200||modernPush.undonePixel>30||
       !modernPush.pushLabel.includes('One-finger push: off'))
      throw Error('Modern default transform pushing/Canvas/Undo parity failed: '+
        JSON.stringify(modernPush));
    // Actual browser acceptance for the modern 12 mm nearest-structure
    // command. A full small pyramid moves into a wall-only medium target,
    // changing real Canvas light pixels; Undo restores both state and light.
    const nearestStructure=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,original=board.exportState(),
        canvas=document.getElementById('c'),rect=canvas.getBoundingClientRect(),
        ppm=board.dimensions().pixelsPerMm,
        cx=canvas.width/(2*ppm),cy=canvas.height/(2*ppm),
        make=(id,size,dx,illumination)=>({id,size,pose:'upright',
          position:{xMm:cx+dx,yMm:cy},headingDegrees:0,
          illumination,kind:'pyramid',wedgeFlatFace:'triangle'});
      const seed=JSON.parse(JSON.stringify(original));
      seed.elements=[make('snap-target','medium',10,'wall'),
        make('snap-source','small',0,'full')];
      seed.structures=[];seed.underlay='none';seed.tableData={};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const pixelX=Math.round((cx-5)*ppm),pixelY=Math.round(cy*ppm),
        ctx=canvas.getContext('2d'),light=()=>ctx.getImageData(pixelX,pixelY,1,1).data[0],
        before=light();
      canvas.onmousedown({clientX:rect.left+rect.width/2,
        clientY:rect.top+rect.height/2,shiftKey:false});
      window.onmouseup({clientX:rect.left+rect.width/2,
        clientY:rect.top+rect.height/2});
      document.getElementById('snapNearestNest').click();
      const snapped=board.exportState(),after=light(),
        target=snapped.elements.find(e=>e.id==='snap-target'),
        source=snapped.elements.find(e=>e.id==='snap-source'),
        aligned=!!source&&!!target&&
          Math.abs(source.position.xMm-target.position.xMm)<.001 &&
          snapped.structures.length===1;
      document.getElementById('undo').click();
      const undone=board.exportState(),restoredLight=light(),
        ungrouped=undone.structures.length===0 &&
          Math.abs(undone.elements.find(e=>e.id==='snap-source').position.xMm-cx)<.001;
      const restored=board.applyProposal(original,'seed');
      return {seeded:true,aligned,ungrouped,restored,before,after,restoredLight};
    });
    if(!nearestStructure.seeded||!nearestStructure.aligned||
       !nearestStructure.ungrouped||!nearestStructure.restored||
       nearestStructure.before<150||nearestStructure.after>30||
       nearestStructure.restoredLight<150)
      throw Error('Modern nearest-snap Canvas/Undo parity failed: '+
        JSON.stringify(nearestStructure));
    // Real Canvas pixel verification in both Chromium and Safari WebKit:
    // a hollow upright piece must reveal prior illumination through its
    // center, rather than blacking out a previously painted solid pyramid.
    const wallCompositing=await page.evaluate(()=>{
      const adapter=window.DilapidatedRemoteBoard;
      const original=adapter.exportState();
      const c=document.getElementById('c');
      const context=c.getContext('2d');
      const scale=adapter.dimensions().pixelsPerMm;
      const center={xMm:c.width/(2*scale),yMm:c.height/(2*scale)};
      const piece=(id,size,illumination)=>({
        id,size,pose:'upright',position:center,headingDegrees:0,
        illumination,kind:'pyramid',wedgeFlatFace:'triangle'
      });
      const layered=JSON.parse(JSON.stringify(original));
      layered.elements=[piece('solid-large','large','full'),
        piece('wall-small','small','wall')];
      layered.structures=[];
      layered.underlay='none';
      layered.tableData={};
      const first=adapter.applyProposal(layered);
      const channel=(x,y)=>context.getImageData(Math.round(x),Math.round(y),1,1).data[0];
      const withSolid=channel(c.width/2,c.height/2);
      layered.elements=layered.elements.slice(1);
      const second=adapter.applyProposal(layered);
      const emptyCenter=channel(c.width/2,c.height/2);
      const wallBand=channel(c.width/2+(14.2875/2-3.175/2)*scale,c.height/2);
      const restored=adapter.applyProposal(original);
      const current=adapter.exportState();
      const originalPiece=original.elements[0],currentPiece=current.elements[0];
      const sameBoard=restored&&current.title===original.title&&
        current.underlay===original.underlay&&
        current.elements.length===original.elements.length&&
        currentPiece.id===originalPiece.id&&
        Math.abs(currentPiece.position.xMm-originalPiece.position.xMm)<.001&&
        Math.abs(currentPiece.position.yMm-originalPiece.position.yMm)<.001;
      return {first,second,withSolid,emptyCenter,wallBand,sameBoard};
    });
    if(!wallCompositing.first||!wallCompositing.second||
       wallCompositing.withSolid<245||wallCompositing.emptyCenter>10||
       wallCompositing.wallBand<245||!wallCompositing.sameBoard)
      throw Error('Hollow wall destroyed underlying Canvas light or changed board: '+
        JSON.stringify(wallCompositing));

    await page.locator('#diagnostics').click();
    const paintReport=await page.locator('#diagnosticOutput').textContent();
    if(!paintReport.includes('Visible pieces: 1')||
       !paintReport.includes('Offscreen skipped: 0')||
       !/Repaints this session: [1-9]/.test(paintReport)||
       !paintReport.includes('Browser:'))
      throw Error('Local performance report did not reflect visible board');
    let data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!data||data.shapes.length!==1)throw Error('Adding a piece did not persist');
    await page.locator('#grid').selectOption('lunarInvaders1');
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(data.grid!=='lunarInvaders1')throw Error('Special game board did not persist');
    await page.locator('#close').click();
    // The physical board origin need not coincide with the viewport center.
    // In particular, cross-viewport restoration and portable import can
    // preserve a piece while changing its local canvas offsets. Hit the
    // actual saved footprint rather than a hardcoded screen coordinate.
    const dragOrigin=await page.evaluate(()=>{
      const saved=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'));
      const canvas=document.getElementById('c');
      const rect=canvas.getBoundingClientRect();
      const piece=saved.shapes[0];
      const pixelX=canvas.width/2+saved.ox+piece.x*saved.ppm;
      const pixelY=canvas.height/2+saved.oy+piece.y*saved.ppm;
      const x=rect.left+pixelX*rect.width/canvas.width;
      const y=rect.top+pixelY*rect.height/canvas.height;
      const target=document.elementFromPoint(x,y);
      return {x,y,canvasWidth:canvas.width,canvasHeight:canvas.height,
        target:target&&target.id,pieceX:piece.x,pieceY:piece.y};
    });
    if(!Number.isFinite(dragOrigin.x)||!Number.isFinite(dragOrigin.y)||
       dragOrigin.x<8||dragOrigin.x>406||dragOrigin.y<80||dragOrigin.y>888||
       dragOrigin.target!=='c')
      throw Error('The restored pyramid is not accessible to drag: '+
        JSON.stringify(dragOrigin));
    const centerX=dragOrigin.x,centerY=dragOrigin.y;
    const originalX=dragOrigin.pieceX,originalY=dragOrigin.pieceY;
    await page.mouse.move(centerX,centerY);
    await page.mouse.down();
    await page.mouse.move(centerX+68,centerY+30,{steps:4});
    await page.mouse.up();
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!(data.shapes[0].x-originalX>8&&data.shapes[0].y-originalY>3))
      throw Error('Dragging a piece did not move from its restored position: '+
        JSON.stringify({dragOrigin,after:data.shapes[0]}));
    await page.locator('#undo').click();
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(Math.abs(data.shapes[0].x-originalX)>.01||
       Math.abs(data.shapes[0].y-originalY)>.01)
      throw Error('Undo did not restore restored-screen drag origin');
    // Directional tip requires crossing the footprint in explicit gesture mode.
    await page.locator('#menu').click();
    await page.locator('#gestureMode').click();
    await page.locator('#close').click();
    await page.mouse.move(centerX,centerY);
    await page.mouse.down();
    await page.mouse.move(centerX+110,centerY,{steps:6});
    await page.mouse.up();
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!data.shapes[0].flat)throw Error('Cross-edge swipe did not tip upright pyramid');
    await page.locator('#undo').click();
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(data.shapes[0].flat||Math.abs(data.shapes[0].x-originalX)>.01)
      throw Error('Undo did not restore upright pyramid after tip');
    await page.locator('#menu').click();
    await page.locator('#gestureMode').click();
    await page.locator('#close').click();
    await page.reload({waitUntil:'load'});
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(data.shapes.length!==1||data.grid!=='lunarInvaders1')throw Error('Board did not survive reload');
    // Exercise newer controls in actual Chromium and Safari WebKit, not only
    // in the simulated Canvas test harness.
    await page.locator('#menu').click();
    // Dice Bubble has its own ES5 asset, but its selections, rolls and drag
    // positions now round-trip in the board's modern portable tableData.
    const beforeDice=await page.evaluate(()=>window.DilapidatedRemoteBoard.exportState().elements);
    await page.locator('#diceToggle').click();
    if(!(await page.locator('#diceBubble').isVisible()))
      throw Error('Dice Bubble failed to open');
    // The six non-polyhedral modern dice use projected cube faces too.
    // Exercise actual Canvas pixels, local DOM and read-only Remote projection
    // in both Chromium and WebKit, including colored/black-bodied dice.
    const cubeArt=await page.evaluate(()=>{
      const art=window.DilapidatedDiceArt;
      const kinds=['standard','lightning','pyramid','treehouse','color','fate'];
      const samples=[];
      for(const kind of kinds){
        const c=document.createElement('canvas');c.width=65;c.height=65;
        let drawn=0,changed=0,chromatic=0;
        for(let face=0;face<6;face++){
          if(!art.paint(c,kind,face,0))return {error:'unpaintable '+kind};
          const pixels=c.getContext('2d').getImageData(0,0,65,65).data;
          let coverage=0,checksum=0,chromaticFace=0;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]>175){
              coverage++;
              checksum+=((i/4)%127+1)*(pixels[i]+pixels[i+1]+pixels[i+2]+3);
              if(Math.max(pixels[i],pixels[i+1],pixels[i+2])-
                Math.min(pixels[i],pixels[i+1],pixels[i+2])>35)chromaticFace++;
            }
          }
          if(coverage>130)drawn++;
          if(face===0)samples.push({kind,checksum});
          else if(checksum!==samples[samples.length-1].checksum)changed++;
          chromatic+=chromaticFace;
        }
        if(drawn!==6||changed<3||kind==='color'&&chromatic<8)
          return {error:'missing 3D source faces '+kind,drawn,changed,chromatic};
      }
      const local=document.querySelector('#diceFaces .dice-face canvas');
      const board=window.DilapidatedRemoteBoard;
      const before=JSON.stringify(board.exportState());
      const projected=window.DilapidatedDiceBubble.applyRemote({
        kinds:['standard','lightning','color'],results:[5,0,1]});
      const canvases=document.querySelectorAll('#remoteDiceFaces .dice-face canvas');
      const unchanged=JSON.stringify(board.exportState())===before;
      window.DilapidatedDiceBubble.clearRemote();
      return {local:!!local,projected,remoteCount:canvases.length,unchanged};
    });
    if(!cubeArt.local||!cubeArt.projected||cubeArt.remoteCount!==3||
       !cubeArt.unchanged||cubeArt.error)
      throw Error('Six D6 source cube artwork or read-only Remote projection failed: '+
        JSON.stringify(cubeArt));
    await page.locator('#diceChoice').selectOption('d20');
    await page.locator('#diceAdd').click();
    await page.locator('#diceChoice').selectOption('fate');
    await page.locator('#diceAdd').click();
    if(await page.locator('#diceFaces .dice-face').count()!==3)
      throw Error('Dice Bubble failed to add three dice');
    // Modern has true multi-face polyhedral dice, rather than identical
    // rounded rectangles with a numeral. Assert the actual WebKit/Chromium
    // canvas has opaque facets, dark outlines and a bubble highlight.
    const polyArt=await page.evaluate(()=>{
      const node=document.querySelector('#diceFaces .dice-face:nth-child(2)');
      const canvas=node&&node.querySelector('canvas');
      if(!canvas||canvas.width!==65)return {loaded:false};
      const ctx=canvas.getContext('2d');
      const data=ctx.getImageData(0,0,65,65).data;
      let bright=0,dark=0,ring=0;
      for(let y=0;y<65;y++)for(let x=0;x<65;x++){
        const offset=(y*65+x)*4,alpha=data[offset+3];
        const light=(data[offset]+data[offset+1]+data[offset+2])/3;
        if(x>14&&x<51&&y>14&&y<51&&alpha>180){
          if(light>190)bright++;
          if(light<95)dark++;
        }
        if(x<7&&y>23&&y<42&&alpha>70)ring++;
      }
      return {loaded:true,bright,dark,ring,aria:node.getAttribute('aria-label')};
    });
    if(!polyArt.loaded||polyArt.bright<65||polyArt.dark<8||
       polyArt.ring<2||!polyArt.aria.includes('D20'))
      throw Error('D20 polyhedral Canvas facets/edges/label missing: '+JSON.stringify(polyArt));
    if(await page.locator('#diceAdd').isEnabled())
      throw Error('Dice Bubble exceeded its three-die limit');
    await page.locator('#diceRoll').click();
    await page.waitForFunction(()=>{
      const state=JSON.parse(localStorage.getItem('dilapidated-dice-bubble-v1')||'{}');
      return state.results && state.results.length===3;
    });
    const diceRollFrame=async()=>page.evaluate(()=>{
      const snapshot=window.DilapidatedRemoteBoard.exportState().tableData.dice;
      const canvas=document.querySelector('#diceFaces .dice-face:nth-child(2) canvas');
      if(!canvas)return {painted:false,snapshot};
      const rgba=canvas.getContext('2d').getImageData(0,0,65,65).data;
      let hash=2166136261;
      for(let i=0;i<rgba.length;i+=4){
        hash=Math.imul(hash^rgba[i],16777619)>>>0;
        hash=Math.imul(hash^rgba[i+1],16777619)>>>0;
      }
      return {painted:true,hash,snapshot};
    });
    const rollFirst=await diceRollFrame();
    await page.waitForTimeout(420);
    const rollMiddle=await diceRollFrame();
    await page.waitForTimeout(830);
    const rollDone=await diceRollFrame();
    if(!rollFirst.painted||!rollMiddle.painted||!rollDone.painted||
       rollFirst.hash===rollMiddle.hash||
       JSON.stringify(rollFirst.snapshot)!==JSON.stringify(rollMiddle.snapshot)||
       JSON.stringify(rollFirst.snapshot)!==JSON.stringify(rollDone.snapshot)||
       await page.locator('#diceRoll').isDisabled())
      throw Error('Animated polyhedral spin changed saved faces, failed to animate, '+
        'or did not settle: '+JSON.stringify({rollFirst,rollMiddle,rollDone}));
    // Source-matched Dice Bubble behavior: the artwork itself activates a
    // 1180 ms result-stable roll, with smooth intermediate physical Canvas
    // orientation and a fading bounce. These are genuine browser frames.
    const beforeArtTap=await diceRollFrame();
    await page.locator('#diceFaces').click();
    const artStart=await diceRollFrame();
    await page.waitForTimeout(85);
    const artFrame1=await diceRollFrame();
    await page.waitForTimeout(85);
    const artFrame2=await diceRollFrame();
    await page.waitForTimeout(85);
    const artFrame3=await diceRollFrame();
    const uniqueFrames=new Set([artStart.hash,artFrame1.hash,
      artFrame2.hash,artFrame3.hash]).size;
    if(uniqueFrames<3||
       artStart.snapshot.rollSerial!==beforeArtTap.snapshot.rollSerial+1||
       JSON.stringify(artStart.snapshot)!==JSON.stringify(artFrame1.snapshot)||
       JSON.stringify(artStart.snapshot)!==JSON.stringify(artFrame2.snapshot)||
       JSON.stringify(artStart.snapshot)!==JSON.stringify(artFrame3.snapshot))
      throw Error('Dice artwork tap did not produce smooth, immutable 3D rolls: '+
        JSON.stringify({uniqueFrames,artStart,artFrame1,artFrame2,artFrame3}));
    const motionPath=path.join(process.cwd(),'dilapidated-toy-atlas',name,
      'dice-bubble-tap-roll.png');
    fs.mkdirSync(path.dirname(motionPath),{recursive:true});
    await page.locator('#diceBubble').screenshot({path:motionPath});
    await page.waitForTimeout(1050);
    if(await page.locator('#diceRoll').isDisabled())
      throw Error('Dice Bubble smooth 1180 ms animation did not settle');
    const ownerTap=await page.evaluate(()=>{
      const faces=document.getElementById('diceFaces');
      const serial=()=>window.DilapidatedDiceBubble.modernSnapshot().rollSerial;
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      function dispatch(type,target,touches,changed){
        const e=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(e,'touches',{value:touches});
        Object.defineProperty(e,'changedTouches',{value:changed||[]});
        target.dispatchEvent(e);
      }
      const before=serial();
      dispatch('touchstart',faces,[finger(401,24,20)]);
      dispatch('touchend',document,[],[finger(401,24,20)]);
      const released=serial();
      faces.click();
      const ghost=serial();
      dispatch('touchstart',faces,[finger(402,24,20)]);
      dispatch('touchstart',document,[finger(402,24,20),finger(403,40,25)]);
      dispatch('touchend',document,[],[finger(402,24,20)]);
      return {before,released,ghost,afterCancel:serial()};
    });
    if(ownerTap.released!==ownerTap.before+1||
       ownerTap.ghost!==ownerTap.released||
       ownerTap.afterCancel!==ownerTap.released)
      throw Error('Dice Bubble touch ownership or ghost mouse protection failed: '+
        JSON.stringify(ownerTap));
    await page.waitForTimeout(1250);
    const diceState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-dice-bubble-v1')));
    if(diceState.results[1]<0||diceState.results[1]>19)
      throw Error('The D20 rolled outside its 1 to 20 range');
    await page.locator('#diceClose').click();
    if(await page.locator('#diceBubble').isVisible())
      throw Error('Dice Bubble did not close');
    const afterDice=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard.exportState();
      return {elements:board.elements,dice:board.tableData.dice,
        count:board.tableData.diceBubbleCount,active:board.tableData.activeToys};
    });
    if(JSON.stringify(afterDice.elements)!==JSON.stringify(beforeDice)||
       afterDice.count!==0||
       !Array.isArray(afterDice.dice.selectedIds)||
       afterDice.dice.selectedIds.join('|')!=='standard#1|d20#1|fate#1'||
       !Array.isArray(afterDice.active)||afterDice.active.includes('wireDie'))
      throw Error('Dice did not preserve the physical board and modern portable selection: '+
        JSON.stringify(afterDice));
    await page.reload({waitUntil:'load'});
    await page.locator('#menu').click();
    await page.locator('#diceToggle').click();
    if(await page.locator('#diceFaces .dice-face').count()!==3)
      throw Error('Dice Bubble lost selected dice after reopening');
    const diceSafariLifecycle=await page.evaluate(async()=>{
      const bubble=document.getElementById('diceBubble');
      const header=document.getElementById('diceHeader');
      const roll=document.getElementById('diceRoll');
      const before=JSON.stringify(window.DilapidatedRemoteBoard.exportState().elements);
      const faces=()=>Array.from(document.querySelectorAll('#diceFaces .dice-face'),
        node=>node.textContent).join('|');
      const saved=()=>JSON.stringify(JSON.parse(
        localStorage.getItem('dilapidated-dice-bubble-v1')));
      const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      function touch(type,target,touches,changedTouches){
        const event=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(event,'touches',{value:touches});
        Object.defineProperty(event,'changedTouches',{value:changedTouches||[]});
        target.dispatchEvent(event);
      }
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      roll.click();
      await delay(190);
      const beforePagehide=faces();
      window.dispatchEvent(new Event('pagehide'));
      await delay(450);
      const paused=faces()===beforePagehide&&roll.disabled;
      window.dispatchEvent(new Event('pageshow'));
      // Modern Dice Bubble spins for approximately 1180 ms, not the
      // retired 680 ms random-face flicker. Wait for the remaining
      // active-frame ticks, with a bounded allowance for WebKit scheduling.
      for(let attempt=0;attempt<36&&roll.disabled;attempt++)await delay(50);
      const resumed=!roll.disabled;
      const startLeft=bubble.style.left,startTop=bubble.style.top;
      const storedBefore=saved();
      touch('touchstart',header,[finger(11,30,30)]);
      touch('touchmove',document,[finger(11,65,75)]);
      const actuallyMoved=bubble.style.left!==startLeft||bubble.style.top!==startTop;
      touch('touchstart',document,[finger(11,65,75),finger(12,140,150)]);
      touch('touchmove',document,[finger(12,250,220)]);
      const cancelled=bubble.style.left===startLeft&&bubble.style.top===startTop;
      const discarded=saved()===storedBefore;
      touch('touchend',document,[],[finger(11,65,75)]);
      // A touch followed by synthesized mouse events cannot start another edit.
      header.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true,clientX:30,clientY:30}));
      document.dispatchEvent(new MouseEvent('mousemove',
        {bubbles:true,clientX:300,clientY:300}));
      document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
      const noGhostMouse=bubble.style.left===startLeft&&
        bubble.style.top===startTop&&saved()===storedBefore;
      touch('touchstart',header,[finger(13,30,30)]);
      touch('touchmove',document,[finger(13,65,75)]);
      const provisional=bubble.style.left;
      touch('touchend',document,[finger(13,65,75)],[finger(99,100,100)]);
      const foreignReleaseIgnored=bubble.style.left===provisional&&
        saved()===storedBefore;
      touch('touchend',document,[],[finger(13,65,75)]);
      const committed=saved()!==storedBefore;
      const savedCommitted=saved(),finalLeft=bubble.style.left,finalTop=bubble.style.top;
      touch('touchstart',header,[finger(14,30,30)]);
      touch('touchmove',document,[finger(14,65,75)]);
      window.dispatchEvent(new Event('orientationchange'));
      const rotationRolledBack=bubble.style.left===finalLeft&&
        bubble.style.top===finalTop&&saved()===savedCommitted;
      touch('touchstart',header,[finger(15,30,30)]);
      touch('touchmove',document,[finger(15,65,75)]);
      window.dispatchEvent(new Event('pagehide'));
      const pagehideRolledBack=bubble.style.left===finalLeft&&
        bubble.style.top===finalTop&&saved()===savedCommitted;
      window.dispatchEvent(new Event('pageshow'));
      return {paused,resumed,actuallyMoved,cancelled,discarded,noGhostMouse,
        foreignReleaseIgnored,committed,rotationRolledBack,pagehideRolledBack,
        boardUntouched:before===JSON.stringify(
          window.DilapidatedRemoteBoard.exportState().elements),
        portableDiePosition:typeof window.DilapidatedRemoteBoard.exportState()
          .tableData.dice.xFraction==='number'};
    });
    if(Object.values(diceSafariLifecycle).some(value=>!value))
      throw Error('Dice Bubble Safari suspension or gesture rollback regression: '+
        JSON.stringify(diceSafariLifecycle));
    await page.locator('#diceClose').click();
    // Exercise the actual board loader and live HTML controls with a modern
    // second-only Dice Bubble. Import must not replace its untouched first
    // snapshot, and a locked Remote Display must reject local die edits.
    const diceImport=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const original=board.exportState();
      const imported=JSON.parse(JSON.stringify(original));
      const second={revision:5,rollSerial:2,selectedIds:['d20#1'],
        faces:{'d20#1':19},xFraction:.48,yFraction:.22,sizeScale:1};
      imported.tableData.diceBubbleCount=3;
      imported.tableData.secondDice=second;
      imported.tableData.activeToys=['wireDie'];
      const accepted=board.applyProposal(imported,'seed');
      const visible=document.getElementById('diceBubbleSecond').style.display==='block'&&
        document.getElementById('diceBubble').style.display==='none';
      const face=document.querySelector('#diceFacesSecond .dice-face');
      const before=JSON.stringify(board.exportState());
      board.setRemotePaired(true,'display',false);
      document.getElementById('diceRoll').click();
      document.getElementById('diceAdd').click();
      const locked=JSON.stringify(board.exportState())===before;
      board.setRemotePaired(false,'display',true);
      const restored=board.applyProposal(original,'seed');
      return {accepted,visible,face:face&&face.textContent,locked,restored,
        originalRestored:JSON.stringify(board.exportState())===JSON.stringify(original)};
    });
    if(!diceImport.accepted||!diceImport.visible||diceImport.face!=='20'||
       !diceImport.locked||!diceImport.restored||!diceImport.originalRestored)
      throw Error('Modern board Dice Bubble import or Remote read-only acceptance failed: '+
        JSON.stringify(diceImport));

    // Real Chromium/WebKit DOM and pixel geometry: two simultaneously
    // editable Dice Bubbles on a 320px portrait board, with independent
    // snapshots, roll clocks, close/reopen and exact import restoration.
    const oldDiceViewport=page.viewportSize();
    await page.setViewportSize({width:320,height:720});
    const dualDice=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard;
      const original=board.exportState();
      const imported=JSON.parse(JSON.stringify(original));
      const first={revision:9,rollSerial:3,selectedIds:['standard#1','d12#1'],
        faces:{'standard#1':3,'d12#1':11},xFraction:.15,yFraction:.14,sizeScale:1};
      const second={revision:11,rollSerial:6,selectedIds:['d20#1'],
        faces:{'d20#1':19},xFraction:.78,yFraction:.14,sizeScale:1};
      imported.tableData.diceBubbleCount=2;
      imported.tableData.dice=first;imported.tableData.secondDice=second;
      imported.tableData.activeToys=['wireDie'];
      const importedOK=board.applyProposal(imported,'seed');
      const a=document.getElementById('diceBubble'),c=document.getElementById('diceBubbleSecond');
      const ra=a.getBoundingClientRect(),rc=c.getBoundingClientRect();
      const separate=ra.right<=rc.left||rc.right<=ra.left||
        ra.bottom<=rc.top||rc.bottom<=ra.top;
      const onScreen=ra.left>=0&&rc.left>=0&&
        ra.right<=innerWidth&&rc.right<=innerWidth&&
        ra.top>=0&&rc.top>=0&&ra.bottom<=innerHeight&&rc.bottom<=innerHeight;
      const facesA=Array.from(document.querySelectorAll('#diceFaces .dice-face'),
        x=>x.textContent).join('|');
      const facesB=Array.from(document.querySelectorAll('#diceFacesSecond .dice-face'),
        x=>x.textContent).join('|');
      const pixelStyle=getComputedStyle(
        document.querySelector('#diceFacesSecond .dice-face'));
      const secondFace=document.querySelector('#diceFacesSecond .dice-face');
      const secondCanvas=secondFace.querySelector('canvas');
      let painted=false;
      if(secondCanvas){
        const pixels=secondCanvas.getContext('2d').getImageData(0,0,secondCanvas.width,secondCanvas.height).data;
        for(let i=3;i<pixels.length;i+=4){if(pixels[i]>80){painted=true;break;}}
      }
      const visual=pixelStyle.width!=='0px'&&
        (secondCanvas?painted:pixelStyle.backgroundColor!=='rgba(0, 0, 0, 0)');
      document.getElementById('diceRollSecond').click();
      await new Promise(resolve=>setTimeout(resolve,850));
      const afterRoll=board.exportState().tableData;
      const firstKept=JSON.stringify(afterRoll.dice)===JSON.stringify(first);
      const secondRolled=afterRoll.secondDice.rollSerial===7;
      document.getElementById('diceClose').click();
      const secondOnly=board.exportState().tableData.diceBubbleCount===3&&
        c.style.display==='block'&&a.style.display==='none';
      document.getElementById('diceToggle').click();
      const reopened=board.exportState().tableData.diceBubbleCount===2&&
        c.style.display==='block'&&a.style.display==='block';
      const frame=board.localRuntimeState();
      const projected=frame.diceBubbleCount===2&&
        frame.activeToys.includes('wireDie')&&
        frame.dice.selectedIds.join('|')==='standard#1|d12#1'&&
        frame.secondDice.selectedIds[0]==='d20#1';
      const restored=board.applyProposal(original,'seed');
      const exactlyRestored=JSON.stringify(board.exportState())===JSON.stringify(original);
      return {importedOK,separate,onScreen,visual,facesA,facesB,firstKept,
        secondRolled,secondOnly,reopened,projected,restored,exactlyRestored};
    });
    await page.setViewportSize(oldDiceViewport);
    if(!dualDice.importedOK||!dualDice.separate||!dualDice.onScreen||
       !dualDice.visual||dualDice.facesA!=='4|12'||dualDice.facesB!=='20'||
       !dualDice.firstKept||!dualDice.secondRolled||!dualDice.secondOnly||
       !dualDice.reopened||!dualDice.projected||!dualDice.restored||
       !dualDice.exactlyRestored)
      throw Error('Dual Dice Bubble visual, independent-edit and Remote parity failed: '+
        JSON.stringify(dualDice));
    // Zendo stones must persist as a modern-compatible tableData.zendo snapshot.
    await page.locator('#zendoToggle').click();
    if(!(await page.locator('#zendoLayer').isVisible()))throw Error('Zendo stones failed to open');
    await page.locator('#close').click(); // Palette stays available over the board, not the settings panel.
    const trayUsable=await page.evaluate(()=>{
      const rect=document.querySelector('#zendoTray').getBoundingClientRect();
      const toolbar=document.querySelector('#toolbar').getBoundingClientRect();
      return rect.width>0 && rect.height>0 && rect.top>=0 && rect.bottom<=innerHeight &&
        !(rect.left<toolbar.right && rect.right>toolbar.left && rect.top<toolbar.bottom && rect.bottom>toolbar.top);
    });
    if(!trayUsable)throw Error('Zendo palette overlaps the toolbar or viewport');
    await page.locator('#zendoWhite').click();
    await page.locator('#zendoBlack').click();
    await page.locator('#zendoGreen').click();
    // Real mouse placement from the actual visible palette, rather than
    // programmatic stone insertion. A drag must show a marker during motion,
    // save once on release and put its visible center at the drop point.
    const greenBounds=await page.locator('#zendoGreen').boundingBox();
    if(!greenBounds)throw Error('Zendo tray drag button was not laid out');
    const savedZendoBeforeDrag=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    await page.mouse.move(greenBounds.x+greenBounds.width/2,
      greenBounds.y+greenBounds.height/2);
    await page.mouse.down();
    await page.mouse.move(115,260,{steps:8});
    const provisionalZendo=await page.evaluate(()=>{
      const visible=window.DilapidatedZendo.snapshot();
      const stored=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo;
      return {live:visible.stones.length,saved:stored.stones.length};
    });
    if(provisionalZendo.live!==4||provisionalZendo.saved!==3)
      throw Error('Zendo tray drag did not show one provisional unsaved stone: '+
        JSON.stringify(provisionalZendo));
    await page.mouse.up();
    const placedZendo=await page.evaluate(()=>{
      const stored=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo;
      const shape=document.querySelectorAll('.zendo-stone')[3];
      const box=shape.getBoundingClientRect();
      return {size:stored.stones.length,kind:stored.stones[3].kind,
        cx:box.left+box.width/2,cy:box.top+box.height/2};
    });
    if(placedZendo.size!==4||placedZendo.kind!=='green'||
       Math.abs(placedZendo.cx-115)>5||Math.abs(placedZendo.cy-260)>5)
      throw Error('Zendo drag placement did not save or display at release point: '+
        JSON.stringify(placedZendo));
    await page.locator('#zendoRemove').click();
    const cleanedZendo=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    if(cleanedZendo.stones.length!==3||
      cleanedZendo.stones.some((stone,i)=>stone.id!==savedZendoBeforeDrag.stones[i].id))
      throw Error('Zendo drag-created marker could not be removed independently');
    // Touch interruption is exercised in each browser using actual dispatched
    // touchstart/move/cancel events, without making a physical-iPad claim.
    const zendoTrayTouch=await page.evaluate(()=>{
      const before=JSON.stringify(window.DilapidatedZendo.snapshot());
      const stored=localStorage.getItem('dilapidated-lighthouse-v1');
      const button=document.getElementById('zendoWhite');
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      const send=(type,target,touches,changed)=>{
        const event=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(event,'touches',{value:touches});
        Object.defineProperty(event,'changedTouches',{value:changed||touches});
        target.dispatchEvent(event);
      };
      send('touchstart',button,[finger(45,315,530)]);
      send('touchmove',window,[finger(45,120,270)]);
      const provisional=window.DilapidatedZendo.snapshot().stones.length===4;
      send('touchstart',window,[finger(45,120,270),finger(46,210,330)]);
      const canceled=JSON.stringify(window.DilapidatedZendo.snapshot())===before;
      const unchanged=localStorage.getItem('dilapidated-lighthouse-v1')===stored;
      return {provisional,canceled,unchanged};
    });
    if(Object.values(zendoTrayTouch).some(value=>!value))
      throw Error('Zendo tray touch cancellation failed in actual browser: '+
        JSON.stringify(zendoTrayTouch));
    const zendoTouchPlacement=await page.evaluate(()=>{
      const snapshot=()=>window.DilapidatedZendo.snapshot();
      const stored=()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo;
      const button=document.getElementById('zendoBlack');
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      const send=(type,target,touches,changed)=>{
        const event=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(event,'touches',{value:touches});
        Object.defineProperty(event,'changedTouches',{value:changed||touches});
        target.dispatchEvent(event);
      };
      send('touchstart',button,[finger(50,312,535)]);
      send('touchmove',window,[finger(50,135,275)]);
      const provisional=snapshot().stones.length===4&&stored().stones.length===3;
      send('touchend',window,[],[finger(50,135,275)]);
      const committed=stored().stones.length===4&&
        stored().stones[3].kind==='black'&&
        Math.abs(stored().stones[3].xFraction-135/innerWidth)<.02&&
        Math.abs(stored().stones[3].yFraction-275/innerHeight)<.02;
      return {provisional,committed};
    });
    if(Object.values(zendoTouchPlacement).some(value=>!value))
      throw Error('Zendo touch placement failed in actual browser: '+
        JSON.stringify(zendoTouchPlacement));
    await page.locator('#zendoRemove').click();
    if((await page.evaluate(()=>window.DilapidatedZendo.snapshot().stones.length))!==3)
      throw Error('Drag-placed Zendo touch marker did not remain independently removable');
    await page.locator('#zendoRulesToggle').click();
    await page.locator('#zendoRuleMode').selectOption('zendo20');
    await page.locator('#zendoRuleNext').click();
    const ruleBefore=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData);
    if(ruleBefore.zendoRuleIndex<0||ruleBefore.zendoPieceMode!=='zendo20')
      throw Error('Zendo rule selection was not saved with the board');
    await page.locator('#zendoRuleReveal').click();
    // All difficulty levels may be unchecked, matching the modern app.
    // Verify real Chromium and WebKit DOM events update the saved board.
    await page.locator('#zendoDifficulty_easy').uncheck();
    const emptyRules=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData);
    if(!Array.isArray(emptyRules.zendoDifficulties)||
        emptyRules.zendoDifficulties.length!==0||
        emptyRules.zendoRuleIndex!==-1||emptyRules.zendoRuleVisible!==false)
      throw Error('Empty Zendo difficulty choice did not persist or clear its rule');
    if(await page.locator('#zendoRuleNext').isEnabled())
      throw Error('Zendo allows drawing a rule with no selected difficulties');
    await page.locator('#zendoDifficulty_medium').check();
    const mediumRules=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData);
    if(!Array.isArray(mediumRules.zendoDifficulties)||
        mediumRules.zendoDifficulties.join(',')!=='medium'||
        mediumRules.zendoRuleIndex!==-1||mediumRules.zendoRuleVisible!==false)
      throw Error('Changing difficulty without an active Zendo rule must not invent one');
    await page.locator('#zendoRuleNext').click();
    const drawnRule=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData);
    if(drawnRule.zendoRuleIndex<0||drawnRule.zendoRuleVisible!==true)
      throw Error('Explicit rule draw did not select an active secret rule');
    await page.locator('#zendoRulesClose').click();
    const ruleCard=await page.evaluate(()=>{
      const card=document.getElementById('zendoRuleCard');
      const text=document.getElementById('zendoRuleCardText');
      const tray=document.getElementById('zendoTray');
      const r=card.getBoundingClientRect(),t=tray.getBoundingClientRect();
      return {visible:getComputedStyle(card).display!=='none',
        text:text.textContent,length:text.textContent.length,
        inViewport:r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
        noTrayOverlap:r.bottom<=t.top||r.right<=t.left||r.left>=t.right};
    });
    if(!ruleCard.visible||ruleCard.length<5||
       !ruleCard.inViewport||!ruleCard.noTrayOverlap)
      throw Error('The independent Zendo Master rule card is inaccessible or overlaps the palette: '+
        JSON.stringify(ruleCard));
    await page.locator('#zendoRuleCardHide').click();
    const secretHidden=await page.evaluate(()=>({
      hidden:getComputedStyle(document.getElementById('zendoRuleCard')).display==='none',
      text:document.getElementById('zendoRuleCardText').textContent,
      saved:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendoRuleVisible
    }));
    if(!secretHidden.hidden||secretHidden.text!==''||secretHidden.saved)
      throw Error('Hiding the Master rule card must clear the text and persist secrecy');
    await page.locator('#zendoRulesToggle').click();
    await page.locator('#zendoRuleReveal').click();
    if(!(await page.locator('#zendoRuleCard').isVisible()))
      throw Error('Revealing the saved rule must restore its independent card');
    await page.locator('#zendoRulesClose').click();
    const tableRolePrivacy=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const bridge=window.dilapidatedZendoBridge;
      const card=document.getElementById('zendoRuleCard');
      const text=document.getElementById('zendoRuleCardText');
      const visible=()=>getComputedStyle(card).display!=='none';
      const initiallyVisible=visible()&&text.textContent.length>0;
      board.setRemotePaired(true,'display',false);
      const locked=!bridge.canManage()&&!visible()&&text.textContent==='';
      const commandAccepted=board.applyControlCommand({
        command:'setDisplayInteractions',enabled:true});
      const unlockedDisplayPrivate=commandAccepted&&!bridge.canManage()&&
        !visible()&&text.textContent==='';
      board.setRemotePaired(false,'display',true);
      const restored=bridge.canManage()&&visible()&&text.textContent.length>0;
      return {initiallyVisible,locked,unlockedDisplayPrivate,restored};
    });
    if(Object.values(tableRolePrivacy).some(value=>!value))
      throw Error('Remote Table Display leaked the Master rule or failed to restore after disconnect: '+
        JSON.stringify(tableRolePrivacy));
    // The category menu covers the narrow board viewport. It must be
    // closed before genuine pointer interaction with the underlying canvas.
    if(await page.locator('#panel').isVisible())
      await page.locator('#menu').click();
    // Real-browser double-tap: Zendo 2.0 creates Medium pyramids, then
    // cycles pyramid -> wedge -> block rather than Small -> Medium -> Large.
    const zendoNewPiece=await page.evaluate(()=>{
      // The preceding resize/recovery tests may have left the board origin
      // off-screen. Exercise the visible piece after a real Center board command.
      document.getElementById('resetView').click();
      document.getElementById('add').click();
      const b=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'));
      const a=b.shapes[b.shapes.length-1];
      const x=innerWidth/2+b.ox+a.x*b.ppm;
      const y=innerHeight/2+b.oy+a.y*b.ppm;
      // Three Zendo marking stones start near the center of this narrow
      // viewport. They correctly own pointer events above the canvas;
      // double-tapping one is NOT a pyramid gesture. Target the visible
      // exposed area of the medium pyramid instead of a covering stone.
      let tap=null;
      const targets=[];
      for(const [dx,dy] of [[.35,0],[-.35,0],[.35,.35],[-.35,-.35],[0,.35],[0,-.35]]){
        const px=x+dx*19.84375*b.ppm,py=y+dy*19.84375*b.ppm;
        const top=px>2&&py>2&&px<innerWidth-2&&py<innerHeight-2?
          document.elementFromPoint(px,py):null;
        targets.push(top?top.id||top.className||top.tagName:'outside viewport');
        if(!tap&&top===document.getElementById('c'))tap={x:px,y:py};
      }
      return {size:a.size,kind:a.kind,tap,targets,
        center:{x,y,ppm:b.ppm},panel:getComputedStyle(document.getElementById('panel')).display,
        rules:getComputedStyle(document.getElementById('zendoRulesPanel')).display};
    });
    if(zendoNewPiece.kind!=='pyramid'||zendoNewPiece.size!==1)
      throw Error('Zendo 2.0 must create a Medium upright pyramid');
    if(!zendoNewPiece.tap)
      throw Error('Zendo 2.0 piece has no exposed canvas target: '+
        JSON.stringify(zendoNewPiece));
    await page.mouse.click(zendoNewPiece.tap.x,zendoNewPiece.tap.y,
      {clickCount:2,delay:65});
    const zendoWedge=await page.evaluate(()=>{
      const b=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'));
      return b.shapes[b.shapes.length-1];
    });
    if(zendoWedge.kind!=='wedge'||zendoWedge.size!==1||zendoWedge.flat)
      throw Error('Zendo 2.0 double tap must convert to Medium upright wedge');
    await page.locator('#undo').click();
    await page.locator('#undo').click();
    let zendo=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    if(!zendo||zendo.stones.length!==3||zendo.stones[2].kind!=='green')
      throw Error('Three Zendo stone colors were not saved in board snapshot');
    const stone=page.locator('.zendo-stone').last();
    const stoneBox=await stone.boundingBox();
    const oldFraction=zendo.stones[2].xFraction;
    await page.mouse.move(stoneBox.x+20,stoneBox.y+20);
    await page.mouse.down();
    await page.mouse.move(stoneBox.x+90,stoneBox.y+38,{steps:5});
    await page.mouse.up();
    zendo=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    if(!(zendo.stones[2].xFraction>oldFraction+.05))
      throw Error('Dragging a Zendo stone failed to update its normalized position');
    await page.locator('#undo').click();
    zendo=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    if(Math.abs(zendo.stones[2].xFraction-oldFraction)>.001)
      throw Error('Zendo drag was not undoable with the board');
    // A modern 42px marker cannot vanish half outside the physical table.
    // Test actual viewport pixels, persisted fractions, then Undo.
    const edgeMarker=await page.locator('.zendo-stone').last().boundingBox();
    await page.mouse.move(edgeMarker.x+21,edgeMarker.y+21);
    await page.mouse.down();
    await page.mouse.move(0,0,{steps:6});
    await page.mouse.up();
    const edgeVisible=await page.evaluate(()=>{
      const r=document.querySelectorAll('.zendo-stone')[2].getBoundingClientRect();
      const s=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo.stones[2];
      return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,
        xFraction:s.xFraction,yFraction:s.yFraction,width:r.width,height:r.height};
    });
    if(edgeVisible.left<-.5||edgeVisible.top<-.5||
       edgeVisible.right>await page.evaluate(()=>innerWidth)+.5||
       edgeVisible.bottom>await page.evaluate(()=>innerHeight)+.5||
       Math.abs(edgeVisible.width-42)>1||Math.abs(edgeVisible.height-42)>1||
       Math.abs(edgeVisible.xFraction-21/(await page.evaluate(()=>innerWidth)))>.005||
       Math.abs(edgeVisible.yFraction-21/(await page.evaluate(()=>innerHeight)))>.005)
      throw Error('Zendo edge placement clipped a marker or saved an off-table center: '+
        JSON.stringify(edgeVisible));
    await page.locator('#undo').click();
    // Dispatch genuine DOM touch events with two identifiers. This exercises
    // the browser event wiring in both Chromium and desktop WebKit; it is not
    // evidence that an actual older iPad's touchscreen has been tested.
    const zendoTouchCancel=await page.evaluate(()=>{
      const stone=document.querySelectorAll('.zendo-stone')[2];
      const before=JSON.stringify(window.DilapidatedZendo.snapshot());
      const disk=localStorage.getItem('dilapidated-lighthouse-v1');
      const finger=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
      const send=(name,target,touches,changed)=>{
        const evt=new Event(name,{bubbles:true,cancelable:true});
        Object.defineProperty(evt,'touches',{value:touches});
        Object.defineProperty(evt,'changedTouches',{value:changed||touches});
        target.dispatchEvent(evt);
      };
      send('touchstart',stone,[finger(19,120,160)]);
      send('touchmove',window,[finger(19,235,245)]);
      const moved=JSON.stringify(window.DilapidatedZendo.snapshot())!==before;
      send('touchend',window,[finger(19,235,245)],[finger(20,280,300)]);
      const unrelatedIgnored=JSON.stringify(window.DilapidatedZendo.snapshot())!==before;
      send('touchstart',window,[finger(19,235,245),finger(20,280,300)]);
      send('touchend',window,[],[finger(19,235,245)]);
      const rolledBack=JSON.stringify(window.DilapidatedZendo.snapshot())===before;
      stone.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:120,clientY:160}));
      window.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:235,clientY:245}));
      window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,clientX:235,clientY:245}));
      const noGhostMouse=JSON.stringify(window.DilapidatedZendo.snapshot())===before;
      const noSave=localStorage.getItem('dilapidated-lighthouse-v1')===disk;
      return {moved,unrelatedIgnored,rolledBack,noGhostMouse,noSave};
    });
    if(Object.values(zendoTouchCancel).some(value=>!value))
      throw Error('Zendo touch identity, second-finger rollback or ghost mouse regression: '+
        JSON.stringify(zendoTouchCancel));
    await page.reload({waitUntil:'load'});
    zendo=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).tableData.zendo);
    if(zendo.stones.length!==3)throw Error('Zendo stones did not survive reload');
    await page.locator('#menu').click();
    await page.locator('#lhJump-zendo').click();
    await page.locator('#zendoOff').click();
    const zendoReset=await page.evaluate(()=>JSON.parse(
      localStorage.getItem('dilapidated-lighthouse-v1')).tableData);
    if(zendoReset.zendoVisible!==false||
       zendoReset.zendoPieceMode!=='classic'||
       zendoReset.zendoRuleIndex!==-1||
       zendoReset.zendoRuleVisible!==false||
       zendoReset.zendoDifficulties.join(',')!=='easy'||
       zendoReset.zendo.stones.length!==3||
       zendoReset.activeToys.includes('zendoStones')||
       await page.locator('#zendoLayer').isVisible())
      throw Error('Zendo Off failed to reset the mode/rule while preserving stones');
    await page.locator('#undo').click();
    if(!(await page.locator('#zendoLayer').isVisible()))
      throw Error('Zendo Off must undo as a single board command');
    await page.locator('#lhJump-toys').click();
    await page.locator('#lightLottery').click();
    if(!(await page.locator('#toyStatus').innerText()).includes('Lottery: choosing'))
      throw Error('Light Lottery did not start');
    await page.locator('#stopLottery').click();
    // Real Chromium/WebKit Canvas pixels, keyboard limits and mouse drag
    // exercise the same needle geometry and persisted numeric controls.
    await page.locator('#timerDialOpen').click();
    if(!(await page.locator('#needleDialog').isVisible()))
      throw Error('Turn Timer dial did not open above the board');
    const timerNeedlePixels=await page.evaluate(()=>{
      const canvas=document.getElementById('needleDialCanvas');
      return Array.from(canvas.getContext('2d').getImageData(140,148,1,1).data);
    });
    if(timerNeedlePixels[0]<160||timerNeedlePixels[1]<130)
      throw Error('Turn Timer needle was not actually painted: '+timerNeedlePixels);
    await page.keyboard.press('Home');
    if(Number(await page.locator('#timerSeconds').inputValue())!==300)
      throw Error('Turn Timer keyboard upper duration did not reach 300 seconds');
    await page.keyboard.press('End');
    if(Number(await page.locator('#timerSeconds').inputValue())!==10)
      throw Error('Turn Timer keyboard lower duration did not reach 10 seconds');
    const timerDialBox=await page.locator('#needleDialCanvas').boundingBox();
    await page.mouse.move(timerDialBox.x+62,timerDialBox.y+117);
    await page.mouse.down();
    await page.mouse.move(timerDialBox.x+140,timerDialBox.y+56,{steps:5});
    await page.mouse.up();
    const chosenTimer=Number(await page.locator('#timerSeconds').inputValue());
    if(!(chosenTimer>19&&chosenTimer<155))
      throw Error('Real dial drag did not change Turn Timer logarithmically: '+chosenTimer);
    // Native touchscreen dispatch tests the fallback used by iOS 9,
    // rather than relying solely on synthesized mouse or PointerEvent.
    await page.touchscreen.tap(timerDialBox.x+217,timerDialBox.y+117);
    const touchedTimer=Number(await page.locator('#timerSeconds').inputValue());
    if(!(touchedTimer>=19&&touchedTimer<=20))
      throw Error('Real touch did not reach the short end of the timer arc: '+touchedTimer);
    await page.locator('#needleDialClose').click();
    if(await page.locator('#needleDialog').isVisible())
      throw Error('Turn Timer dial must close without triggering Start');
    await page.locator('#sweepDialOpen').click();
    await page.keyboard.press('Home');
    if(Number(await page.locator('#sweepSeconds').inputValue())!==60)
      throw Error('Red Sweep dial did not reach the 60-second limit');
    await page.keyboard.press('End');
    if(Number(await page.locator('#sweepSeconds').inputValue())!==2)
      throw Error('Red Sweep dial did not reach the two-second limit');
    await page.locator('#needleDialClose').click();
    await page.locator('#timerSeconds').fill('10');
    await page.locator('#timerSeconds').dispatchEvent('change');
    await page.locator('#turnTimer').click();
    if(!(await page.locator('#toyStatus').innerText()).includes('Turn Timer'))
      throw Error('Turn Timer did not start');
    await page.locator('#stopTurnTimer').click();
    const redSweepMotion=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const now=Date.now, epoch=now(), button=document.getElementById('redSweep');
      const seconds=document.getElementById('sweepSeconds');
      seconds.value='2';
      seconds.onchange();
      const samples=[];
      try{
        Date.now=()=>epoch;
        button.click();
        for(const offset of [0,500,1000,1500,2000,2500]){
          Date.now=()=>epoch+offset;
          samples.push(board.localRuntimeState().redSweepY);
        }
        return {started:document.getElementById('toyStatus').innerText.includes('Red Sweep'),
          samples};
      }finally{
        button.click(); // Remove the ticker even when an assertion later fails.
        Date.now=now;
      }
    });
    if(!redSweepMotion.started||
        redSweepMotion.samples.some((value,i)=>
          Math.abs(value-[0,.5,1,.5,0,.5][i])>.002))
      throw Error('Browser Red Sweep must move down and back without a jump: '+
        JSON.stringify(redSweepMotion));
    // Real browser reload, storage and Canvas acceptance for portable toy
    // activation. A loaded table must resume visual effects, not merely keep
    // a checked menu label or leak clocks from the previously opened board.
    const toyPersistSeed=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const ppm=board.dimensions().pixelsPerMm;
      const x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const imported={format:'lighthouse-board',version:4,title:'Toy reload fidelity',
        underlay:'none',tableData:{},structures:[],
        elements:[{id:'toy-reload-pyramid',size:'medium',kind:'pyramid',
          pose:'upright',position:{xMm:x/ppm,yMm:y/ppm},
          headingDegrees:0,illumination:'full'}]};
      if(!board.applyProposal(imported,'seed'))return false;
      document.getElementById('breathing').click();
      const saved=JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'));
      return saved.tableData.activeToys.includes('breathing');
    });
    if(!toyPersistSeed)throw Error('Breathing did not persist in a real browser autosave');
    await page.reload({waitUntil:'load'});
    const resumedBreath=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c'),g=canvas.getContext('2d');
      const x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const original=Date.now,epoch=original();
      let offset=0,levels=[];
      try{
        Date.now=()=>epoch+offset;
        for(let i=0;i<6;i++){
          offset+=525;
          await new Promise(resolve=>setTimeout(resolve,130));
          levels.push(g.getImageData(x,y,1,1).data[0]);
        }
      }finally{Date.now=original;}
      return {
        active:board.localRuntimeState().activeToys.includes('breathing'),
        running:document.getElementById('breathing').textContent.includes('on'),
        animated:Math.max(...levels)-Math.min(...levels)>45,
        levels
      };
    });
    if(!resumedBreath.active||!resumedBreath.running||!resumedBreath.animated)
      throw Error('Reload failed to resume real Canvas Breathing: '+
        JSON.stringify(resumedBreath));
    const persistedCombo=await page.evaluate(()=>{
      document.getElementById('redSweep').click();
      document.getElementById('squareChase').click();
      return JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'))
        .tableData.activeToys;
    });
    if(!['breathing','redSweep','squareChase'].every(x=>persistedCombo.includes(x)))
      throw Error('Continuous toy combination missing in saved board: '+
        JSON.stringify(persistedCombo));
    await page.reload({waitUntil:'load'});
    const restoredCombo=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const active=board.localRuntimeState().activeToys;
      ['breathing','redSweep','squareChase'].forEach(id=>
        document.getElementById(id).click());
      return {active,stopped:board.localRuntimeState().activeToys,
        saved:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'))
          .tableData.activeToys};
    });
    if(!['breathing','redSweep','squareChase'].every(x=>
        restoredCombo.active.includes(x))||
      restoredCombo.stopped.length||restoredCombo.saved.some(x=>
        ['breathing','redSweep','squareChase'].includes(x)))
      throw Error('Browser toy reload/stop round trip failed: '+
        JSON.stringify(restoredCombo));
    await page.reload({waitUntil:'load'});
    const noGhostToys=await page.evaluate(()=>
      window.DilapidatedRemoteBoard.localRuntimeState().activeToys);
    if(noGhostToys.length)
      throw Error('Reload resurrected stopped toys: '+JSON.stringify(noGhostToys));
    // The Zendo/Toys category controls above intentionally navigate away
    // from Edit; restore the full menu for the pre-existing mixed-workflow
    // regression checks below (rotation, file import, and structures).
    if(!(await page.locator('#panel').isVisible()))
      await page.locator('#menu').click();
    await page.locator('#lhJump-all').click();
    await page.locator('#rotationSnap').selectOption('30');
    if(await page.evaluate(()=>localStorage.getItem('dilapidated-rotation-snap-v1'))!=='30')
      throw Error('Rotation snapping preference did not persist');
    const imported={
      format:'lighthouse-board',version:4,title:'WebKit FileReader import',
      underlay:'wheel',tableData:{},structures:[],
      elements:[{id:'from-file',size:'small',pose:'upright',
        position:{xMm:40,yMm:50},headingDegrees:0,illumination:'full',kind:'pyramid'}]
    };
    await page.locator('#importFile').setInputFiles({
      name:'pyramids.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(imported))
    });
    await page.waitForFunction(()=>{
      const raw=localStorage.getItem('dilapidated-lighthouse-v1');
      return raw&&JSON.parse(raw).title==='WebKit FileReader import';
    },null,{timeout:5000});
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(data.grid!=='wheel'||data.shapes.length!==1)
      throw Error('FileReader import did not restore the requested board');
    const beforeBadImport=JSON.stringify(data);
    await page.locator('#importFile').setInputFiles({
      name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')
    });
    await page.waitForFunction(()=>document.getElementById('importStatus')
      .textContent.includes('Could not open file'),null,{timeout:5000});
    data=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(JSON.stringify(data)!==beforeBadImport)
      throw Error('Invalid JSON file damaged the existing board');
    // Exercise real Chromium/WebKit FileReader onload callbacks with explicitly
    // delayed read starts. Older Safari may finish the reads in either order.
    await page.evaluate(()=>{
      window.__nativeReadAsText=FileReader.prototype.readAsText;
      window.__pendingFileReads=[];
      FileReader.prototype.readAsText=function(file){
        window.__pendingFileReads.push({reader:this,file});
      };
      window.__resumeRead=function(index){
        const selected=window.__pendingFileReads.splice(index,1)[0];
        return new Promise((resolve,reject)=>{
          const originalLoad=selected.reader.onload;
          const originalError=selected.reader.onerror;
          selected.reader.onload=function(event){
            try{originalLoad.call(this,event);resolve();}catch(error){reject(error);}
          };
          selected.reader.onerror=function(event){
            if(originalError)originalError.call(this,event);
            reject(Error('Postponed FileReader unexpectedly failed'));
          };
          window.__nativeReadAsText.call(selected.reader,selected.file);
        });
      };
    });
    const lateFile={...imported,title:'Late Safari read'};
    await page.locator('#importFile').setInputFiles({
      name:'late.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(lateFile))
    });
    await page.evaluate(()=>document.getElementById('add').click());
    const afterInterveningEdit=await page.evaluate(()=>
      localStorage.getItem('dilapidated-lighthouse-v1'));
    await page.evaluate(()=>window.__resumeRead(0));
    await page.waitForFunction(()=>document.getElementById('importStatus')
      .textContent.includes('Board or Remote session changed'),null,{timeout:5000});
    if(await page.evaluate(()=>localStorage.getItem('dilapidated-lighthouse-v1'))!==
       afterInterveningEdit)
      throw Error('Delayed FileReader overwrote a board edited during the read');
    await page.locator('#undo').click();
    const earlierFile={...imported,title:'File A should be stale'};
    const latestFile={...imported,title:'File B should win'};
    await page.locator('#importFile').setInputFiles({
      name:'earlier.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(earlierFile))
    });
    await page.locator('#importFile').setInputFiles({
      name:'latest.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(latestFile))
    });
    if(await page.evaluate(()=>window.__pendingFileReads.length)!==2)
      throw Error('Browser did not initiate both postponed FileReader operations');
    await page.evaluate(()=>window.__resumeRead(1));
    await page.waitForFunction(()=>localStorage.getItem('dilapidated-lighthouse-v1')&&
      JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).title==='File B should win',
      null,{timeout:5000});
    await page.evaluate(()=>window.__resumeRead(0));
    // The old FileReader completed, but must not replace board or status.
    const importOrder=await page.evaluate(()=>({
      title:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).title,
      status:document.getElementById('importStatus').textContent
    }));
    if(importOrder.title!=='File B should win'||!/Opened latest\.json/.test(importOrder.status))
      throw Error('Out-of-order FileReader completion replaced a newer selection');
    await page.evaluate(()=>{
      FileReader.prototype.readAsText=window.__nativeReadAsText;
      delete window.__nativeReadAsText;
      delete window.__pendingFileReads;
      delete window.__resumeRead;
    });
    // Physical calibration changes the display, not the physical board.
    const calibrationBaseline=await page.evaluate(()=>{
      let state=window.DilapidatedRemoteBoard.exportState();
      if(!state.elements.length){
        document.getElementById('add').click();
        state=window.DilapidatedRemoteBoard.exportState();
      }
      return state.elements.map(piece=>({
        id:piece.id,x:piece.position.xMm,y:piece.position.yMm,
        heading:piece.headingDegrees
      }));
    });
    if(!calibrationBaseline.length)throw Error('Missing physical calibration test piece');
    const originalCalibration=Number(await page.locator('#ppm').inputValue());
    if(!Number.isFinite(originalCalibration)||originalCalibration<=0)
      throw Error('Invalid initial physical calibration');
    async function assertPhysicalCalibration(label){
      const elements=await page.evaluate(()=>
        window.DilapidatedRemoteBoard.exportState().elements);
      if(elements.length!==calibrationBaseline.length)
        throw Error(label+': physical piece count changed');
      for(let i=0;i<elements.length;i++){
        const expected=calibrationBaseline[i],actual=elements[i];
        if(expected.id!==actual.id||
          Math.abs(expected.x-actual.position.xMm)>1e-7||
          Math.abs(expected.y-actual.position.yMm)>1e-7||
          expected.heading!==actual.headingDegrees)
          throw Error(label+': changed physical position or heading at '+i);
      }
    }
    // Physical calibration persists per device and draws a correctly scaled 50 mm ruler.
    await page.locator('#ppmSlider').evaluate(el=>{
      el.value='6.5';
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    const calibration=await page.evaluate(()=>({
      saved:localStorage.getItem('dilapidated-display-ppm-v1'),
      ruler:document.getElementById('rulerReference').style.width,
      input:document.getElementById('ppm').value
    }));
    if(calibration.saved!=='6.5'||calibration.ruler!=='325px'||Number(calibration.input)!==6.5)
      throw Error('Physical calibration was not persisted or scaled correctly');
    await assertPhysicalCalibration('slider');
    await page.locator('#ppm').evaluate(el=>{
      el.value='7.25';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await assertPhysicalCalibration('numeric calibration');
    await page.locator('#ppmSlider').evaluate(el=>{
      el.value='6.5';
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await assertPhysicalCalibration('calibration return');
    await page.reload({waitUntil:'load'});
    if(Number(await page.locator('#ppm').inputValue())!==6.5)
      throw Error('Physical calibration did not survive a full reload');
    await assertPhysicalCalibration('calibrated full reload');
    // Modern source: CalibrationScreen uses a 50 mm ruler and 25.4 mm
    // square; BoardScreen additionally displays a 25 mm cross-check.
    // Verify all three as genuinely painted Chromium/WebKit references,
    // not just strings or a pixel-to-millimeter conversion in Node mocks.
    const calibrationMenuInitiallyOpen=
      (await page.locator('#menu').getAttribute('aria-expanded'))==='true';
    if(!calibrationMenuInitiallyOpen)await page.locator('#menu').click();
    await page.locator('#lhJump-display').click();
    const squareIsHidden=await page.locator('#reference').evaluate(el=>
      getComputedStyle(el).display==='none');
    if(squareIsHidden)await page.locator('#ref').evaluate(el=>el.click());
    if((await page.locator('#ref').getAttribute('aria-expanded'))!=='true')
      throw Error('Physical reference square toggle is not accessible');
    fs.mkdirSync('dilapidated-calibration-atlas',{recursive:true});
    async function checkPhysicalReferences(label){
      const scale=await page.evaluate(()=>
        window.DilapidatedRemoteBoard.dimensions().pixelsPerMm);
      const references=[
        ['rulerReference',50,7],
        ['reference',25.4,25.4*scale],
        ['crosscheckReference',25,6]
      ];
      for(const [id,millimeters,expectedHeight] of references){
        const box=await page.locator('#'+id).evaluate(el=>{
          const r=el.getBoundingClientRect(),style=getComputedStyle(el);
          return {width:r.width,height:r.height,background:style.backgroundColor,
            visible:style.display!=='none'};
        });
        if(!box.visible||Math.abs(box.width-millimeters*scale)>.75||
          Math.abs(box.height-expectedHeight)>.75||
          box.background!=='rgb(255, 255, 255)')
          throw Error(label+': incorrect source-sized '+id+' geometry '+JSON.stringify(box));
      }
      // An actual browser screenshot is rasterized, decoded, and checked
      // for real white pixels. CSS width assertions alone cannot detect a
      // hidden, transparent or visually obstructed ruler/square.
      for(const id of ['rulerReference','reference','crosscheckReference']){
        const png=await page.locator('#'+id).screenshot({scale:'css'});
        fs.writeFileSync('dilapidated-calibration-atlas/'+name+'-'+
          label.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+id+'.png',png);
        const pixels=await page.evaluate(async base64=>{
          const image=new Image();
          await new Promise((resolve,reject)=>{
            image.onload=resolve;image.onerror=reject;
            image.src='data:image/png;base64,'+base64;
          });
          const scratch=document.createElement('canvas');
          scratch.width=image.naturalWidth;scratch.height=image.naturalHeight;
          const ctx=scratch.getContext('2d');
          ctx.drawImage(image,0,0);
          // Test nine inset points, not only the center. A sticky Safari
          // menu footer can obscure the bottom of a reference while its
          // center remains white (observed in an earlier WebKit capture).
          const offsets=[.15,.5,.85],bad=[];
          for(const fy of offsets)for(const fx of offsets){
            const x=Math.min(scratch.width-1,Math.floor(scratch.width*fx));
            const y=Math.min(scratch.height-1,Math.floor(scratch.height*fy));
            const p=ctx.getImageData(x,y,1,1).data;
            if(p[0]<245||p[1]<245||p[2]<245||p[3]!==255)
              bad.push({x,y,rgba:Array.from(p)});
          }
          return {width:scratch.width,height:scratch.height,bad};
        },png.toString('base64'));
        if(pixels.bad.length)
          throw Error(label+': '+id+' is partly obscured or not white: '+
            JSON.stringify(pixels));
      }
      return scale;
    }
    await checkPhysicalReferences('portrait at 6.5 logical px/mm');
    await page.screenshot({path:'dilapidated-calibration-atlas/'+name+'-portrait.png',
      scale:'css'});
    await page.setViewportSize({width:568,height:320});
    await assertPhysicalCalibration('landscape calibration resize');
    const shortDisplayBars=await page.evaluate(()=>({
      active:document.getElementById('panel').getAttribute('data-lh-display'),
      nav:getComputedStyle(document.getElementById('lhMenuNavigation')).position,
      footer:getComputedStyle(document.getElementById('lhMenuFooter')).position
    }));
    if(shortDisplayBars.active!=='true'||shortDisplayBars.nav!=='static'||
      shortDisplayBars.footer!=='static')
      throw Error('Short landscape calibration reference obstructed by sticky bars: '+
        JSON.stringify(shortDisplayBars));
    await checkPhysicalReferences('landscape at 6.5 logical px/mm');
    // The old menu permits All categories, so a calibration square can
    // be visible there as well as under Display. Neither mode may place
    // the sticky footer on top of its measurable white area.
    await page.locator('#lhJump-all').click();
    if((await page.locator('#panel').getAttribute('data-lh-display'))!=='true')
      throw Error('All menu left its visible calibration reference behind sticky bars');
    await checkPhysicalReferences('landscape All at 6.5 logical px/mm');
    await page.locator('#lhJump-display').click();
    await page.screenshot({path:'dilapidated-calibration-atlas/'+name+'-landscape.png',
      scale:'css'});
    await page.reload({waitUntil:'load'});
    await assertPhysicalCalibration('landscape reload of calibrated board');
    if(Number(await page.locator('#ppm').inputValue())!==6.5)
      throw Error('Device calibration lost after orientation reload');
    // Independent 7.25 px/mm test exercises the exact modern dimensions
    // while the viewport is short and both reference widths are fractional.
    await page.locator('#ppm').evaluate(el=>{
      el.value='7.25';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await assertPhysicalCalibration('landscape numeric recalibration');
    if((await page.locator('#menu').getAttribute('aria-expanded'))!=='true')
      await page.locator('#menu').click();
    await page.locator('#lhJump-display').click();
    await page.locator('#ref').evaluate(el=>el.click());
    await checkPhysicalReferences('landscape at 7.25 logical px/mm');
    await page.setViewportSize({width:320,height:568});
    await assertPhysicalCalibration('narrow portrait calibration resize');
    // At 320px the 50mm ruler extends beyond the menu and must remain
    // horizontally accessible, rather than deforming its physical size.
    const narrowReference=await page.locator('#rulerReference').evaluate(el=>{
      const r=el.getBoundingClientRect(),parent=el.parentNode;
      return {width:r.width,scrollWidth:parent.scrollWidth,
        clientWidth:parent.clientWidth,overflow:getComputedStyle(parent).overflowX};
    });
    if(Math.abs(narrowReference.width-362.5)>.75||
      narrowReference.scrollWidth<=narrowReference.clientWidth||
      narrowReference.overflow!=='auto')
      throw Error('Narrow physical reference compressed or inaccessible: '+
        JSON.stringify(narrowReference));
    await page.setViewportSize({width:414,height:896});
    await page.reload({waitUntil:'load'});
    await assertPhysicalCalibration('portrait calibrated reload');
    if(Number(await page.locator('#ppm').inputValue())!==7.25)
      throw Error('Calibrated physical reference lost on portrait return');
    // Return to the 6.5 test calibration, then the suite's original scale.
    await page.locator('#ppm').evaluate(el=>{
      el.value='6.5';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await assertPhysicalCalibration('restored 6.5 physical scale');
    // File must regain its sticky navigation after Display references,
    // then restore the suite's pre-calibration All category. Subsequent
    // end-to-end scenarios combine File imports with Edit collision and
    // structure controls; leaving File selected hides those controls.
    if((await page.locator('#menu').getAttribute('aria-expanded'))!=='true')
      await page.locator('#menu').click();
    await page.locator('#lhJump-file').click();
    if((await page.locator('#panel').getAttribute('data-lh-display'))!=='false')
      throw Error('File menu did not recover sticky navigation after calibration');
    await page.locator('#lhJump-all').click();
    if((await page.locator('#lhJump-all').getAttribute('aria-pressed'))!=='true')
      throw Error('Calibration tests did not restore cross-category All menu');
    await page.locator('#close').evaluate(el=>el.click());
    // The next tests exercise gestures on their existing default-screen
    // fixtures. Restoring their original display calibration is essential:
    // preserving physical coordinates legitimately shifts the logical origin
    // toward the edge of the 414-pixel browser viewport at 6.5 ppm.
    // An otherwise valid loop would start outside the canvas.
    await page.locator('#ppm').evaluate((el,value)=>{
      el.value=String(value);
      el.dispatchEvent(new Event('change',{bubbles:true}));
    },originalCalibration);
    await assertPhysicalCalibration('original calibration restored');
    // Browser-level one-finger encirclement, separate from ordinary dragging.
    await page.locator('#menu').click();
    if(await page.locator('#zendoLayer').isVisible())
      await page.locator('#zendoToggle').click();
    await page.locator('#add').click();
    await page.locator('#close').click();
    const beforeCircle=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    const circleIndex=beforeCircle.shapes.length-1;
    const circleX=207+beforeCircle.ox,circleY=448+beforeCircle.oy,
      circleRadius=22*beforeCircle.ppm;
    await page.mouse.move(circleX+circleRadius,circleY);
    await page.mouse.down();
    for(let i=1;i<=20;i++){
      const angle=2*Math.PI*i/20;
      await page.mouse.move(circleX+circleRadius*Math.cos(angle),
        circleY+circleRadius*Math.sin(angle));
    }
    await page.mouse.up();
    const afterCircle=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(afterCircle.shapes[circleIndex].outline===beforeCircle.shapes[circleIndex].outline)
      throw Error('Closed one-finger loop did not toggle piece illumination');
    await page.locator('#undo').click();
    const undoneCircle=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(undoneCircle.shapes[circleIndex].outline!==beforeCircle.shapes[circleIndex].outline)
      throw Error('Encirclement did not undo as one board action');
    // Test rigid collision with a genuine Canvas, mouse, FileReader and
    // localStorage in both current Chromium and WebKit browser engines.
    // This still does NOT establish compatibility with older physical iPads.
    await page.locator('#menu').click();
    const member=(id,x,size,group)=>({id,x,y:0,size,angle:0,outline:true,
      flat:false,group,kind:'pyramid',face:'triangle',groupKind:'nest'});
    const conflicting={
      shapes:[member('outside',0,1,null),member('medium',23,1,'existing'),
        member('large',23,2,'existing')],
      grid:'none',snap:false,ox:0,oy:0,title:'Browser rigid contact test'
    };
    await page.locator('#importFile').setInputFiles({
      name:'rigid-contact.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(conflicting))
    });
    await page.waitForFunction(()=>{
      const raw=localStorage.getItem('dilapidated-lighthouse-v1');
      return raw&&JSON.parse(raw).title==='Browser rigid contact test';
    });
    await page.locator('#collision').click();
    await page.locator('#close').click();
    const contactScreen=await page.evaluate(()=>({
      x:innerWidth/2,y:innerHeight/2,
      ppm:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).ppm
    }));
    await page.mouse.move(contactScreen.x,contactScreen.y);
    await page.mouse.down();
    await page.mouse.move(contactScreen.x+8*contactScreen.ppm,contactScreen.y,{steps:3});
    await page.mouse.up();
    const contactAfter=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(contactAfter.shapes[0].group||
      contactAfter.shapes[1].group!==contactAfter.shapes[2].group||
      contactAfter.shapes[1].x<=30||
      Math.abs(contactAfter.shapes[1].x-contactAfter.shapes[2].x)>.001)
      throw Error('Complete-structure collision allowed duplicate-size nesting or split a rigid nest');
    await page.locator('#undo').click();
    const contactUndo=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(Math.abs(contactUndo.shapes[0].x)>.001||
      Math.abs(contactUndo.shapes[1].x-23)>.001||
      Math.abs(contactUndo.shapes[2].x-23)>.001)
      throw Error('Rigid group collision Undo failed to restore all original footprints');
    // Physical structure creation must reject invalid nests and keep explicit
    // stacks undoable in real Chromium and WebKit, not just in a mock canvas.
    const solid=(id)=>({id,x:0,y:0,size:1,angle:0,outline:false,
      flat:false,group:null,kind:'block',face:'triangle',groupKind:'nest'});
    await page.locator('#menu').click();
    const sameSize={shapes:[solid('block-1'),solid('block-2')],
      grid:'none',snap:false,ox:0,oy:0,title:'Manual stack browser test'};
    await page.locator('#importFile').setInputFiles({
      name:'manual-stacks.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(sameSize))
    });
    await page.locator('#close').click();
    await page.waitForTimeout(500);
    await page.mouse.click(contactScreen.x,contactScreen.y);
    await page.locator('#menu').click();
    await page.locator('#stack').click();
    let manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(manualState.shapes.some(p=>p.group))
      throw Error('Two solid blocks must not create an impossible hollow nest');
    // A selected solid block is itself ineligible, so the board reports
    // "Cannot nest" before looking for compatible overlapping neighbors.
    // "No compatible" is reserved for a valid hollow source with no match.
    if(!(await page.locator('#structureStatus').textContent()).includes('Cannot nest: selected structure'))
      throw Error('Invalid solid-block nest did not provide its specific reason');
    await page.locator('#stackSolid').click();
    manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!manualState.shapes[0].group||
      manualState.shapes[0].group!==manualState.shapes[1].group||
      manualState.shapes.some(p=>p.groupKind!=='stack'))
      throw Error('Explicit stack did not group same-size solid blocks');
    await page.locator('#undo').click();
    manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(manualState.shapes.some(p=>p.group))
      throw Error('Explicit stack did not Undo atomically');
    await page.locator('#redo').click();
    manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!manualState.shapes[0].group)
      throw Error('Explicit stack did not Redo');
    const mixed={
      shapes:[member('nest-small',0,0,'existing-nest'),
        member('nest-medium',0,1,'existing-nest'),
        member('nest-large',0,2,null)],
      grid:'none',snap:false,ox:0,oy:0,title:'Manual nest browser test'
    };
    await page.locator('#importFile').setInputFiles({
      name:'manual-nest.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(mixed))
    });
    await page.locator('#close').click();
    await page.waitForTimeout(500);
    await page.mouse.click(contactScreen.x,contactScreen.y);
    await page.locator('#menu').click();
    await page.locator('#stack').click();
    manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(!manualState.shapes[0].group||manualState.shapes.some(p=>p.group!==manualState.shapes[0].group))
      throw Error('A manual three-size nest failed to merge the complete existing group');
    await page.locator('#undo').click();
    manualState=await page.evaluate(()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')));
    if(manualState.shapes[0].group!=='existing-nest'||
      manualState.shapes[1].group!=='existing-nest'||manualState.shapes[2].group!==null)
      throw Error('Manual nest Undo did not restore previous structure membership');

    // Authenticated control commands must affect the actual playable canvas,
    // not merely toggle a status string in a mocked Remote UI.
    const realRemoteControls=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c');
      const before=JSON.stringify(board.exportState().elements);
      function drag(){
        const x=c.width/2,y=c.height/2;
        c.dispatchEvent(new MouseEvent('mousedown',{clientX:x,clientY:y,bubbles:true}));
        window.dispatchEvent(new MouseEvent('mousemove',{clientX:x+26,clientY:y,bubbles:true}));
        window.dispatchEvent(new MouseEvent('mouseup',{clientX:x+26,clientY:y,bubbles:true}));
      }
      board.setRemotePaired(true);
      const defaultLock=board.controlState().displayInteractionsEnabled===false;
      drag();
      // A second finger must not create a pan after the first touch was
      // ignored, even if two-finger rotation mode is selected.
      const rotate=document.getElementById('rotateMode');
      if(rotate.textContent.indexOf('pan')>=0)rotate.click();
      function touch(kind,dx){
        const event=document.createEvent('Event');event.initEvent(kind,true,true);
        const points=kind==='touchend'?[]:[
          {clientX:c.width/2+dx,clientY:c.height/2},
          {clientX:c.width/2+30+dx,clientY:c.height/2}
        ];
        Object.defineProperty(event,'touches',{value:points});
        Object.defineProperty(event,'changedTouches',{value:points.length?points:[
          {clientX:c.width/2+dx,clientY:c.height/2}
        ]});
        c.dispatchEvent(event);
      }
      touch('touchstart',0);touch('touchmove',70);touch('touchend',70);
      const locked=JSON.stringify(board.exportState().elements)===before;
      const id=board.exportState().elements[0].id;
      const ripple=board.applyControlCommand({command:'setRipple',elementId:id,level:2})&&
        board.controlState().rippleLevels[id]===2;
      const noFakeRipple=!board.applyControlCommand({
        command:'setRipple',elementId:'missing-piece',level:2});
      board.applyControlCommand({command:'clearRipples'});
      const cleared=Object.keys(board.controlState().rippleLevels).length===0;
      const hidden=board.applyControlCommand({command:'setDisplayShapesVisible',visible:false})&&
        board.controlState().displayShapesVisible===false;
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:true});
      board.applyControlCommand({command:'setDisplayInteractions',enabled:true});
      drag();
      const unlocked=JSON.stringify(board.exportState().elements)!==before;
      board.setRemotePaired(false);
      return {defaultLock,locked,ripple,noFakeRipple,cleared,hidden,unlocked,
        localAgain:board.controlState().displayInteractionsEnabled===true};
    });
    if(Object.values(realRemoteControls).some(value=>!value))
      throw Error('Real-board Remote commands or paired gesture lock failed: '+
        JSON.stringify(realRemoteControls));
    // Real Chromium/WebKit pixel regression: even an authenticated Controller
    // continuing to emit Ripples/Lottery cannot reveal a hidden pyramid.
    const concealedMarkers=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
      const previous=board.exportState(),ppm=board.dimensions().pixelsPerMm;
      const center={x:Math.round(canvas.width*.68),
        y:Math.round(canvas.height*.63)};
      const id='privacy-browser-piece';
      const fixture={format:'lighthouse-board',version:4,title:'Privacy pixels',
        underlay:'none',elements:[{id,kind:'pyramid',pose:'upright',
          size:'small',illumination:'full',headingDegrees:0,
          position:{xMm:center.x/ppm,yMm:center.y/ppm}}],structures:[]};
      if(!board.applyProposal(fixture,'seed'))return {seeded:false};
      const seededState=JSON.stringify(board.exportState());
      board.setRemotePaired(true,'display',false);
      const sample=r=>{
        let peak=0;
        for(let d=-2;d<=2;d++){
          const x=Math.round(center.x+r+d);
          peak=Math.max(peak,ctx.getImageData(x,center.y,1,1).data[0]);
        }
        return peak;
      };
      const base=14.2875*ppm/2,ringAge=.2;
      // Freeze halfway through the 2.25-second cycle while measuring the
      // expanded polygon's right edge, not the obsolete circular indicator.
      const realNow=Date.now;
      Date.now=()=>Math.floor(realNow()/2250)*2250+1125;
      const rippleRadius=base+(16*.5/Math.SQRT2)*ppm;
      board.applyControlCommand({command:'setRipple',elementId:id,level:2});
      const visibleRipple=sample(rippleRadius);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:false});
      const hiddenRipple=sample(rippleRadius);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:true});
      const shownRipple=sample(rippleRadius);
      board.applyControlCommand({command:'setRipple',elementId:id,level:0});
      const ringRadius=base+19+(ringAge*2136/840)*45;
      board.applyRuntime({activeToys:['lightLottery'],
        lotteryChoiceId:id,lotteryWinnerAge:ringAge});
      const visibleRing=sample(ringRadius);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:false});
      const hiddenRing=sample(ringRadius);
      // Even a fresh winning frame must remain concealed.
      board.applyRuntime({activeToys:['lightLottery'],
        lotteryChoiceId:id,lotteryWinnerAge:ringAge});
      const updatedHiddenRing=sample(ringRadius);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:true});
      const shownRing=sample(ringRadius);
      const unchanged=JSON.stringify(board.exportState())===seededState;
      board.setRemotePaired(false);
      Date.now=realNow;
      const restoreApplied=board.applyProposal(previous,'seed');
      const afterRestore=board.exportState();
      const restoreDiff=Object.keys(previous).filter(key=>
        JSON.stringify(previous[key])!==JSON.stringify(afterRestore[key]))
        .map(key=>({key,before:JSON.stringify(previous[key]).slice(0,500),
          after:JSON.stringify(afterRestore[key]).slice(0,500)}));
      return {seeded:true,restoreApplied,restoreDiff,visibleRipple:visibleRipple>35,
        hiddenRipple:hiddenRipple<12,shownRipple:shownRipple>35,
        visibleRing:visibleRing>25,hiddenRing:hiddenRing<12,
        updatedHiddenRing:updatedHiddenRing<12,shownRing:shownRing>25,
        savedBoardUntouched:unchanged,
        restored:JSON.stringify(afterRestore)===JSON.stringify(previous)};
    });
    if(Object.values(concealedMarkers).some(value=>!value))
      throw Error('Chromium/WebKit Remote hidden-piece pixel privacy: '+
        JSON.stringify(concealedMarkers));
    // Source-accurate cross-version light frames: modern Lighthouse sends a
    // per-piece intensity map even during one-shot effects with no activeToys.
    // Verify actual WebKit/Chromium pixels, winner-burst geometry, visibility
    // privacy, invalid-frame rollback, and no authoritative board mutation.
    const modernRemoteLights=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),g=canvas.getContext('2d'),
        ppm=board.dimensions().pixelsPerMm,
        prior=board.exportState(),ids=['modern-left','modern-right'],
        p1={x:Math.floor(canvas.width*.26),y:Math.floor(canvas.height*.53)},
        p2={x:Math.floor(canvas.width*.73),y:Math.floor(canvas.height*.53)},
        burst={x:Math.floor(canvas.width*.24),y:Math.floor(canvas.height*.21)};
      const make=(id,p)=>({id,size:'large',kind:'block',pose:'upright',
        illumination:'full',headingDegrees:0,
        position:{xMm:p.x/ppm,yMm:p.y/ppm}});
      const fixture={format:'lighthouse-board',version:4,title:'Modern light frame',
        underlay:'none',tableData:{activeToys:[]},elements:[
          make(ids[0],p1),make(ids[1],p2)],structures:[]};
      if(!board.applyProposal(fixture,'seed'))return {seeded:false};
      const unchanged=JSON.stringify(board.exportState());
      const read=(x,y)=>g.getImageData(x,y,1,1).data[0];
      const peak=(x,y)=>{let m=0;for(let j=-3;j<=3;j++)
        for(let k=-3;k<=3;k++)
         m=Math.max(m,read(Math.max(0,Math.min(canvas.width-1,x+j)),
          Math.max(0,Math.min(canvas.height-1,y+k))));
        return m;};
      board.setRemotePaired(true,'display',false);
      const old=read(p1.x,p1.y);
      const frame={activeToys:[],effectOpacities:{
        [ids[0]]:.05,[ids[1]]:.85},burstCenter:null,burstProgress:null};
      const applied=board.applyRuntime(frame),
        dark=read(p1.x,p1.y),bright=read(p2.x,p2.y);
      // A lightweight sender can carry both old hints and the new map.
      // Applying both would square .28 to .0784, visibly over-dimming it.
      const combinedFrame=board.applyRuntime({activeToys:['hotPotato'],
        hotPotatoChoiceId:ids[1],hotPotatoPreviousId:ids[0],
        effectOpacities:{[ids[0]]:.28,[ids[1]]:1}});
      const combined=read(p1.x,p1.y);
      board.applyRuntime(frame);
      const invalid=!board.applyRuntime({activeToys:[],
        effectOpacities:{[ids[0]]:1.5}}) &&
        read(p1.x,p1.y)===dark;
      const radius=Math.sqrt(canvas.width*canvas.width+
        canvas.height*canvas.height)*(.04+.05*.96);
      const ringX=Math.round(burst.x+radius),ringY=burst.y;
      const preRing=peak(ringX,ringY);
      const burstApplied=board.applyRuntime({activeToys:[],effectOpacities:{},
        burstCenter:{xMm:burst.x/ppm,yMm:burst.y/ppm},burstProgress:.05});
      const litRing=peak(ringX,ringY);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:false});
      const hiddenRing=peak(ringX,ringY);
      board.applyControlCommand({command:'setDisplayShapesVisible',visible:true});
      const restoredRing=peak(ringX,ringY);
      board.applyRuntime({activeToys:[],effectOpacities:{},
        burstCenter:null,burstProgress:null});
      const clearedRing=peak(ringX,ringY),
        restoredLight=read(p1.x,p1.y);
      const noMutation=JSON.stringify(board.exportState())===unchanged;
      board.setRemotePaired(false);
      const restored=board.applyProposal(prior,'seed');
      return {seeded:true,applied,oldBright:old>180,
        dimmed:dark<38,retainedBright:bright>160,
        combinedFrame,notDoubleDimmed:combined>50&&combined<100,
        invalid,burstApplied,burstVisible:litRing>preRing+25,
        burstConcealed:hiddenRing<12,
        burstRestored:restoredRing>hiddenRing+25,
        burstCleared:clearedRing<12,lightsCleared:restoredLight>180,
        noMutation,restored};
    });
    if(Object.values(modernRemoteLights).some(value=>!value))
      throw Error('Chromium/WebKit modern Remote light frames: '+
        JSON.stringify(modernRemoteLights));
    // Real engine integration: an authoritative seed during a drag must
    // invalidate the old pointer, and locked Remote input must include Snap.
    const staleGestureBoundary=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c');
      const ppm=board.dimensions().pixelsPerMm;
      const makeSeed=id=>({format:'lighthouse-board',version:4,
        title:'Gesture boundary',underlay:'none',structures:[],elements:[{
          id,size:'small',pose:'upright',kind:'pyramid',
          position:{xMm:c.width/(2*ppm),yMm:c.height/(2*ppm)},
          headingDegrees:0,illumination:'full'
        }]});
      const original=makeSeed('before-seed');
      const seeded=board.applyProposal(original,'seed');
      const mouse=(target,kind,x)=>{
        target.dispatchEvent(new MouseEvent(kind,{
          bubbles:true,clientX:x,clientY:c.height/2
        }));
      };
      mouse(c,'mousedown',c.width/2);
      mouse(window,'mousemove',c.width/2+32);
      const replacement=makeSeed('after-seed');
      replacement.elements[0].position.xMm+=50;
      const replaced=board.applyProposal(replacement,'seed');
      const before=JSON.stringify(board.exportState());
      mouse(window,'mousemove',c.width/2+70);
      mouse(window,'mouseup',c.width/2+70);
      const unchanged=JSON.stringify(board.exportState())===before;
      board.setRemotePaired(true,'controller',false);
      const snap=document.getElementById('snap'),lockedText=snap.textContent;
      snap.click();
      const snapLocked=snap.textContent===lockedText;
      board.setRemotePaired(true,'controller',true);
      snap.click();
      const snapUnlocked=snap.textContent!==lockedText;
      board.setRemotePaired(false);
      return {seeded,replaced,unchanged,snapLocked,snapUnlocked};
    });
    if(Object.values(staleGestureBoundary).some(value=>!value))
      throw Error('Stale board gesture or Remote Snap lock regression: '+
        JSON.stringify(staleGestureBoundary));
    // A live canvas must cancel a destructive toy on pairing and reject
    // storage, calibration and Zendo changes before a Controller seed.
    const remoteAuthority=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const get=id=>document.getElementById(id);
      const before=JSON.stringify(board.exportState());
      const ppm=Number(get('ppm').value);
      get('entropy').click();
      const armed=get('entropy').textContent.includes('on');
      board.setRemotePaired(true,'controller',false);
      const stopped=get('entropy').textContent.includes('off');
      get('entropy').click();
      get('save').click();
      get('saveNamed').click();
      get('deleteNamed').click();
      get('resetView').click();
      get('auto').click();
      get('ppm').value=7;
      get('ppm').dispatchEvent(new Event('change',{bubbles:true}));
      get('ppmSlider').value=7;
      get('ppmSlider').dispatchEvent(new Event('input',{bubbles:true}));
      const scaleLocked=Number(get('ppm').value)===ppm;
      window.dilapidatedZendoBridge.patch({zendoVisible:true});
      window.dilapidatedZendoBridge.changed({revision:999,stones:[]});
      const preserved=JSON.stringify(board.exportState())===before;
      board.setRemotePaired(false);
      get('entropy').click();
      const restored=get('entropy').textContent.includes('on');
      get('entropy').click();
      return {armed,stopped,scaleLocked,preserved,restored};
    });
    if(Object.values(remoteAuthority).some(value=>!value))
      throw Error('Real-board Remote toy/storage authority failed: '+
        JSON.stringify(remoteAuthority));
    // Exercise the runtime projections in actual Chromium and WebKit canvas
    // contexts, not only the Node test double. Frames must remain transient.
    const remoteRuntime=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const original=JSON.stringify(board.exportState());
      board.setRemotePaired(true,'display',false);
      const id=board.exportState().elements[0].id;
      const malformedLock=!board.applyControlCommand({
        command:'setDisplayInteractions',enabled:'yes'})&&
        !board.controlState().displayInteractionsEnabled;
      const malformedRipple=!board.applyControlCommand({
        command:'setRipple',elementId:id,level:300})&&
        Object.keys(board.controlState().rippleLevels).length===0;
      const accepted=board.applyRuntime({activeToys:['turnTimer','redSweep'],
        turnTimerProgress:.37,redSweepY:.61});
      const rendering=board.remoteRuntimeState().turnTimerProgress===.37&&
        board.remoteRuntimeState().redSweepY===.61&&
        document.getElementById('toyStatus').textContent.includes('Remote Red Sweep');
      const rejected=!board.applyRuntime({activeToys:['redSweep'],redSweepY:10})&&
        board.remoteRuntimeState().redSweepY===.61;
      const lottery=board.applyRuntime({activeToys:['lightLottery'],
        lotteryChoiceId:id,lotteryWinnerAge:.4});
      const lotteryVisible=board.remoteRuntimeState().lotteryChoiceId===id&&
        board.remoteRuntimeState().lotteryWinnerAge===.4&&
        document.getElementById('toyStatus').textContent.includes('Remote Lottery: winner selected');
      const lotteryRejected=!board.applyRuntime({activeToys:['lightLottery'],
        lotteryChoiceId:'unknown-piece',lotteryWinnerAge:.4})&&
        board.remoteRuntimeState().lotteryChoiceId===id;
      const beforeDiceStorage=localStorage.getItem('dilapidated-dice-bubble-v1');
      const dice=board.applyRuntime({activeToys:['diceBubble','turnTimer'],
        diceFaces:{kinds:['d20','color'],results:[19,1]},turnTimerProgress:.4});
      const diceShown=board.remoteRuntimeState().diceActive===true&&
        document.getElementById('remoteDiceBubble').style.display==='block'&&
        document.querySelectorAll('#remoteDiceFaces .dice-face').length===2&&
        document.querySelector('#remoteDiceFaces .dice-face').textContent==='20';
      const malformedDice=!board.applyRuntime({activeToys:['diceBubble','turnTimer'],
        diceFaces:{kinds:['d20'],results:[99]},turnTimerProgress:.8})&&
        board.remoteRuntimeState().turnTimerProgress===.4&&
        document.querySelector('#remoteDiceFaces .dice-face').textContent==='20';
      const modernDice=board.applyRuntime({activeToys:['diceBubble','redSweep'],
        redSweepY:.7})&&board.remoteRuntimeState().diceActive===false&&
        document.getElementById('remoteDiceBubble').style.display==='none'&&
        board.remoteRuntimeState().redSweepY===.7;
      const diceUntouched=localStorage.getItem('dilapidated-dice-bubble-v1')===beforeDiceStorage;
      const unchanged=JSON.stringify(board.exportState())===original;
      board.setRemotePaired(false);
      const cleared=board.remoteRuntimeState()===null&&
        !document.getElementById('toyStatus').textContent.includes('Remote Red Sweep')&&
        document.getElementById('remoteDiceBubble').style.display==='none';
      return {malformedLock,malformedRipple,accepted,rendering,rejected,
        lottery,lotteryVisible,lotteryRejected,dice,diceShown,malformedDice,
        modernDice,diceUntouched,unchanged,cleared};
    });
    if(Object.values(remoteRuntime).some(value=>!value))
      throw Error('Real-board Remote runtime projection failed: '+
        JSON.stringify(remoteRuntime));
    // Real-browser local toy clocks expose transient runtime frames while
    // persisting only selected continuous modes and duration metadata.
    // Visual animations must never mutate physical pieces or structures.
    const localToyFrames=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const button=id=>document.getElementById(id);
      const geometry=doc=>JSON.stringify({elements:doc.elements,
        structures:doc.structures,underlay:doc.underlay});
      const before=geometry(board.exportState());
      button('timerSeconds').value='10';
      button('timerSeconds').dispatchEvent(new Event('change',{bubbles:true}));
      button('turnTimer').click();
      const timer=board.localRuntimeState();
      button('stopTurnTimer').click();
      const cleared=board.localRuntimeState();
      button('redSweep').click();
      const sweep=board.localRuntimeState();
      button('redSweep').click();
      const end=board.localRuntimeState();
      button('lightLottery').click();
      const lottery=board.localRuntimeState();
      button('stopLottery').click();
      const lotteryEnd=board.localRuntimeState();
      return {
        timer:timer.activeToys.includes('turnTimer')&&
          timer.turnTimerProgress>=0&&timer.turnTimerProgress<=1,
        timerClear:cleared.activeToys.length===0,
        sweep:sweep.activeToys.includes('redSweep')&&
          sweep.redSweepY>=0&&sweep.redSweepY<=1,
        sweepClear:end.activeToys.length===0,
        lottery:lottery.activeToys.includes('lightLottery')&&
          lottery.lotteryChoiceId===null&&lottery.lotteryWinnerAge===null,
        lotteryClear:lotteryEnd.activeToys.length===0,
        boardUntouched:before===geometry(board.exportState()),
        timerDurationSaved:board.exportState().tableData.turnTimerDurationSeconds===10,
        stoppedSweepMetadata:!((board.exportState().tableData.activeToys||[]).includes('redSweep'))
      };
    });
    if(Object.values(localToyFrames).some(value=>!value))
      throw Error('Real-browser local toy runtime frames failed: '+
        JSON.stringify(localToyFrames));
    // Verify that real browser toy controls produce Display-origin runtime
    // messages after pairing. The transport is mocked; this is not proof of
    // public broker interoperability or physical older-Safari compatibility.
    const displayToyBroadcast=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard;
      const session=window.DilapidatedRemoteSession;
      const wire=window.DilapidatedRemoteWire;
      const originalCreate=session.create,originalSupported=wire.supported;
      const get=id=>document.getElementById(id);
      const sent=[];
      let callbacks=null,connected=false;
      const before=JSON.stringify(board.exportState());
      const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      try{
        wire.supported=()=>true;
        session.create=(code,role,handlers)=>{
          callbacks=handlers;
          return {
            clientId:'browser-display',role,connected:()=>connected,
            sendApp:(kind,payload)=>{sent.push({kind,payload});return Promise.resolve(true);},
            disconnect:()=>{connected=false;return Promise.resolve();},
            close:()=>{connected=false;}
          };
        };
        get('remoteRole').value='display';
        get('remoteCode').value='ABC234';
        get('remoteConnect').click();
        connected=true;callbacks.onStatus('paired');
        await delay(230);
        const seeded=sent.some(m=>m.kind==='seed');
        const initial=sent.some(m=>m.kind==='runtime'&&
          m.payload.role==='display'&&m.payload.activeToys.length===0);
        get('timerSeconds').value='10';
        get('turnTimer').click();
        await delay(240);
        const timer=sent.some(m=>m.kind==='runtime'&&
          m.payload.role==='display'&&m.payload.activeToys.includes('turnTimer')&&
          m.payload.turnTimerProgress>0&&m.payload.turnTimerProgress<=1);
        // Modern's Timer inset is physical (at least 19 logical
        // pixels), identically for local and read-only Remote frames.
        // Verify both layers use source-sized geometry in one repaint.
        const ctx=get('c').getContext('2d');
        const originalStrokeRect=ctx.strokeRect,perimeters=[];
        const physicalInset=Math.max(19,board.dimensions().pixelsPerMm*4.5);
        ctx.strokeRect=function(x,y,w,h){
          if(Math.abs(x-physicalInset)<.01)perimeters.push(x);
          return originalStrokeRect.apply(this,arguments);
        };
        let simultaneous=false;
        try{
          board.applyRuntime({activeToys:['turnTimer'],turnTimerProgress:.4});
          simultaneous=perimeters.length>=2;
        }finally{ctx.strokeRect=originalStrokeRect;}
        get('stopTurnTimer').click();
        await delay(240);
        const clear=sent.at(-1).kind==='runtime'&&
          sent.at(-1).payload.activeToys.length===0;
        get('diceToggle').click();
        await delay(240);
        const dice=sent.some(m=>m.kind==='runtime'&&
          m.payload.role==='display'&&m.payload.activeToys.includes('diceBubble')&&
          m.payload.diceFaces.kinds.length>0);
        get('diceClose').click();
        await delay(240);
        const diceClear=sent.at(-1).kind==='runtime'&&
          sent.at(-1).payload.activeToys.length===0;
        const serials=sent.filter(m=>m.kind==='runtime').map(m=>m.payload.runtimeSerial);
        const ascending=serials.length>=4&&serials.every((serial,i)=>
          Number.isInteger(serial)&&serial>=1&&(i===0||serial>serials[i-1]));
        // Exercise the real board adapter through the Remote UI's validator.
        callbacks.onApp('runtimeProposal',{role:'controller',origin:'other-tablet',
          activeToys:['turnTimer'],turnTimerProgress:.42,runtimeSerial:14});
        const accepted=board.remoteRuntimeState().turnTimerProgress===.42;
        callbacks.onApp('runtimeProposal',{role:'controller',origin:'other-tablet',
          activeToys:['turnTimer'],turnTimerProgress:.94,runtimeSerial:13});
        const staleIgnored=board.remoteRuntimeState().turnTimerProgress===.42;
        callbacks.onApp('runtimeProposal',{role:'controller',origin:'other-tablet',
          activeToys:['turnTimer'],turnTimerProgress:.95,runtimeSerial:14});
        const duplicateIgnored=board.remoteRuntimeState().turnTimerProgress===.42;
        get('remoteDisconnect').click();
        return {seeded,initial,timer,simultaneous,clear,dice,diceClear,
          ascending,accepted,staleIgnored,duplicateIgnored,
          unchanged:before===JSON.stringify(board.exportState()),
          restored:board.controlState().displayInteractionsEnabled};
      }finally{
        get('remoteDisconnect').click();
        if(get('diceBubble').style.display!=='none')get('diceClose').click();
        get('stopTurnTimer').click();
        session.create=originalCreate;wire.supported=originalSupported;
      }
    });
    if(Object.values(displayToyBroadcast).some(value=>!value))
      throw Error('Real-browser Display toy publishing failed: '+
        JSON.stringify(displayToyBroadcast));
    // On a real canvas, a Controller is locked until it receives the
    // authoritative Display seed, then can propose local gestures.
    const controllerGate=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c');
      const metrics=board.dimensions(),element=board.exportState().elements[0];
      const x=element.position.xMm*metrics.pixelsPerMm;
      const y=element.position.yMm*metrics.pixelsPerMm;
      function drag(){
        c.dispatchEvent(new MouseEvent('mousedown',{clientX:x,clientY:y,bubbles:true}));
        window.dispatchEvent(new MouseEvent('mousemove',{clientX:x+21,clientY:y,bubbles:true}));
        window.dispatchEvent(new MouseEvent('mouseup',{clientX:x+21,clientY:y,bubbles:true}));
      }
      const before=JSON.stringify(board.exportState().elements);
      board.setRemotePaired(true,'controller',false);
      drag();
      const locked=board.controlState().displayInteractionsEnabled===false&&
        JSON.stringify(board.exportState().elements)===before;
      board.setRemotePaired(true,'controller',true);
      drag();
      const unlocked=board.controlState().displayInteractionsEnabled===true&&
        JSON.stringify(board.exportState().elements)!==before;
      board.setRemotePaired(false);
      return {locked,unlocked,localAgain:board.controlState().displayInteractionsEnabled};
    });
    if(Object.values(controllerGate).some(value=>!value))
      throw Error('Real-board Controller seed gate failed: '+JSON.stringify(controllerGate));
    // Verify that the actual browser UI exposes Controller-only commands,
    // gating them on a valid Display seed. No real broker is used here.
    const controllerCommands=await page.evaluate(async()=>{
      const session=window.DilapidatedRemoteSession,wire=window.DilapidatedRemoteWire;
      const originalCreate=session.create,originalSupported=wire.supported;
      const get=id=>document.getElementById(id);
      let callbacks=null,connected=false;
      const sent=[];
      try{
        wire.supported=()=>true;
        session.create=(code,role,handlers)=>{
          callbacks=handlers;
          return {clientId:'browser-controller',role,
            connected:()=>connected,sendApp:(kind,payload)=>{
              sent.push({kind,payload});return Promise.resolve(true);
            },disconnect:()=>{connected=false;return Promise.resolve();},
            close:()=>{connected=false;}};
        };
        get('remoteRole').value='controller';
        get('remoteCode').value='ABC234';
        get('remoteConnect').click();
        const beforePair=get('remoteAllowInput').disabled;
        connected=true;callbacks.onStatus('paired');
        const beforeSeed=get('remoteAllowInput').disabled;
        callbacks.onApp('seed',{role:'display',state:window.DilapidatedRemoteBoard.exportState(),
          control:{displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}}});
        const afterSeed=!get('remoteAllowInput').disabled&&
          get('remoteControllerControls').style.display==='block';
        get('remoteAllowInput').click();
        await Promise.resolve();
        const sentLock=sent.some(x=>x.kind==='controlCommand'&&
          x.payload.command==='setDisplayInteractions'&&x.payload.enabled===true);
        callbacks.onApp('controlState',{role:'display',control:{
          displayInteractionsEnabled:true,displayShapesVisible:false,rippleLevels:{}}});
        const acknowledgment=get('remoteAllowInput').textContent.includes('enabled')&&
          get('remoteShowShapes').textContent.includes('hidden');
        callbacks.onApp('disconnect',{});
        const lostPeer=get('remoteAllowInput').disabled;
        get('remoteDisconnect').click();
        const hidden=get('remoteControllerControls').style.display==='none';
        return {beforePair,beforeSeed,afterSeed,sentLock,acknowledgment,lostPeer,hidden};
      }finally{
        get('remoteDisconnect').click();
        session.create=originalCreate;wire.supported=originalSupported;
      }
    });
    if(Object.values(controllerCommands).some(value=>!value))
      throw Error('Browser Controller controls failed seed or acknowledgment gating: '+
        JSON.stringify(controllerCommands));
    const authoritativeUndo=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const seed=board.exportState();
      seed.title='New authoritative remote board';
      seed.elements[0].position.xMm+=9;
      if(!board.applyProposal(seed,'seed'))return {error:'seed rejected'};
      const after=JSON.stringify(board.exportState());
      document.getElementById('undo').click();
      const seedCannotUndo=JSON.stringify(board.exportState())===after;
      const changed=JSON.parse(after);
      changed.title='Another authoritative display update';
      if(!board.applyProposal(changed,'state'))return {error:'state rejected'};
      const current=JSON.stringify(board.exportState());
      document.getElementById('undo').click();
      return {seedCannotUndo,stateCannotUndo:JSON.stringify(board.exportState())===current};
    });
    if(!authoritativeUndo.seedCannotUndo||!authoritativeUndo.stateCannotUndo)
      throw Error('Controller Undo can resurrect a stale local board: '+
        JSON.stringify(authoritativeUndo));
    // Exercise the real Remote UI sender with browser mouse events. A
    // Controller drag must reach sendApp('proposal') after release, not just
    // update its saved board; canceling a later drag must not send a ghost edit.
    const pointerRemote=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard;
      const session=window.DilapidatedRemoteSession,wire=window.DilapidatedRemoteWire;
      const savedCreate=session.create,savedSupported=wire.supported;
      const get=id=>document.getElementById(id),canvas=get('c');
      const sent=[];
      let handlers,connected=false;
      try{
        wire.supported=()=>true;
        session.create=(code,role,callbacks)=>{
          handlers=callbacks;
          return {clientId:'browser-gesture-controller',role,
            connected:()=>connected,
            sendApp:(kind,payload)=>{sent.push({kind,payload});return Promise.resolve(true);},
            disconnect:()=>{connected=false;return Promise.resolve();},
            close:()=>{connected=false;}};
        };
        get('remoteRole').value='controller';
        get('remoteCode').value='CDE234';
        get('remoteConnect').click();
        connected=true;handlers.onStatus('paired');
        const metrics=board.dimensions(),x=canvas.width/2,y=canvas.height/2;
        const seed=board.exportState();
        seed.title='Remote browser gesture publishing';
        seed.elements=[{id:'browser-publish-pyramid',size:'small',pose:'upright',
          position:{xMm:x/metrics.pixelsPerMm,yMm:y/metrics.pixelsPerMm},
          headingDegrees:0,illumination:'full',kind:'pyramid'}];
        seed.structures=[];
        handlers.onApp('seed',{role:'display',state:seed,
          control:{displayInteractionsEnabled:false,displayShapesVisible:true,rippleLevels:{}}});
        const ready=board.controlState().displayInteractionsEnabled;
        function gesture(from,to,cancel){
          canvas.dispatchEvent(new MouseEvent('mousedown',
            {bubbles:true,clientX:from,clientY:y}));
          window.dispatchEvent(new MouseEvent('mousemove',
            {bubbles:true,clientX:to,clientY:y}));
          if(cancel)window.dispatchEvent(new Event('blur'));
          window.dispatchEvent(new MouseEvent('mouseup',
            {bubbles:true,clientX:to,clientY:y}));
        }
        const before=JSON.stringify(board.exportState().elements);
        gesture(x,x+24,false);
        await new Promise(resolve=>setTimeout(resolve,180));
        const proposals=sent.filter(message=>message.kind==='proposal');
        const after=JSON.stringify(board.exportState().elements);
        const delivered=proposals.length===1&&
          JSON.stringify(proposals[0].payload.state.elements)===after&&after!==before;
        gesture(x+24,x+45,true);
        await new Promise(resolve=>setTimeout(resolve,180));
        const canceled=JSON.stringify(board.exportState().elements)===after&&
          sent.filter(message=>message.kind==='proposal').length===1;
        return {ready,delivered,canceled};
      }finally{
        get('remoteDisconnect').click();
        session.create=savedCreate;wire.supported=savedSupported;
      }
    });
    if(Object.values(pointerRemote).some(value=>!value))
      throw Error('Browser Remote gesture publishing or cancellation failed: '+
        JSON.stringify(pointerRemote));
    // Exercise actual Canvas touch event handlers with two different pyramids.
    // This is desktop WebKit/Chromium synthetic touch, not an iPad digitizer test.
    await page.evaluate(()=>{
      const c=document.getElementById('c');
      // Earlier calibration tests leave a device-wide physical scale in storage.
      // A board's saved ppm is NOT automatically its active display ppm.
      // Match the two before computing synthetic client touch coordinates.
      localStorage.setItem('dilapidated-display-ppm-v1','5.2');
      localStorage.setItem('dilapidated-lighthouse-v1',JSON.stringify({
        shapes:[
          {id:'browser-target-left',x:-20,y:0,size:0,angle:0,outline:false,flat:false,group:null},
          {id:'browser-target-right',x:20,y:0,size:0,angle:0,outline:false,flat:false,group:null}
        ],
        ppm:5.2,grid:'none',snap:false,ox:0,oy:0,
        viewportWidth:c.width,viewportHeight:c.height,title:'Browser touch targeting'
      }));
    });
    await page.reload({waitUntil:'load'});
    const touchTarget=await page.evaluate(()=>{
      const c=document.getElementById('c');
      const state=()=>JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1'));
      // The persisted snapshot may describe the previous physical viewport:
      // resize() adjusts the live origin without eagerly rewriting autosave.
      // Touch the actual rendered position, as a human would, by converting
      // the board adapter's live physical millimeters to client pixels.
      const savedPos=index=>{
        const b=state(),p=b.shapes[index];
        return [c.width/2+b.ox+p.x*b.ppm,c.height/2+b.oy+p.y*b.ppm];
      };
      const pos=index=>{
        const board=window.DilapidatedRemoteBoard;
        const element=board.exportState().elements[index];
        const scale=board.dimensions().pixelsPerMm;
        return [element.position.xMm*scale,element.position.yMm*scale];
      };
      let lastChangedContacts=[];
      function fire(name,points){
        const e=new Event(name,{bubbles:true,cancelable:true});
        const contacts=points.map(p=>({clientX:p[0],clientY:p[1]}));
        if(contacts.length)lastChangedContacts=contacts;
        Object.defineProperty(e,'touches',{value:contacts});
        // Real touchend has zero active touches and the released contacts
        // in changedTouches. Without them, the app never commits the gesture.
        Object.defineProperty(e,'changedTouches',{
          value:contacts.length?contacts:lastChangedContacts
        });
        c.dispatchEvent(e);
      }
      if(Math.abs(Number(document.getElementById('ppm').value)-state().ppm)>0.001)
        throw Error('Touch fixture calibration does not match its saved board');
      const a=pos(0),b=pos(1);
      c.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true,clientX:a[0],clientY:a[1]}));
      window.dispatchEvent(new MouseEvent('mouseup',
        {bubbles:true,clientX:a[0],clientY:a[1]}));
      for(let mode=0;mode<3&&document.getElementById('rotateMode').textContent!=='Two-finger: rotate';mode++)document.getElementById('rotateMode').click();
      fire('touchstart',[[b[0]-8,b[1]]]);
      fire('touchstart',[[b[0]-8,b[1]],[b[0]+8,b[1]]]);
      fire('touchmove',[[b[0]+8,b[1]-8],[b[0]+8,b[1]+8]]);
      fire('touchend',[]);
      const afterRotate=state();
      const correctTarget=Math.abs(afterRotate.shapes[1].angle-90)<0.01&&
        afterRotate.shapes[0].angle===0;
      document.getElementById('undo').click();
      const undo=state().shapes[1].angle===0;
      document.getElementById('redo').click();
      const redoAngles=state().shapes.map(shape=>shape.angle);
      const redo=Math.abs(state().shapes[1].angle-90)<0.01;
      const beforePan=state();
      fire('touchstart',[[12,100]]);
      fire('touchstart',[[12,100],[35,100]]);
      fire('touchmove',[[52,120],[75,120]]);
      fire('touchend',[]);
      const afterPan=state();
      const blankPan=Math.abs(afterPan.ox-beforePan.ox-40)<0.01&&
        Math.abs(afterPan.oy-beforePan.oy-20)<0.01&&
        afterPan.shapes[0].angle===beforePan.shapes[0].angle&&
        afterPan.shapes[1].angle===beforePan.shapes[1].angle;
      document.getElementById('undo').click();
      const panUndo=state().ox===beforePan.ox&&state().oy===beforePan.oy;
      const beforeHide=state();
      const beforePhysical=window.DilapidatedRemoteBoard.exportState();
      const right=pos(1);
      fire('touchstart',[[right[0],right[1]]]);
      fire('touchmove',[[right[0]+27,right[1]+12]]);
      // The app runs in an isolated ES5 closure; inspect its public board
      // export instead of assuming mutable pieces are globals.
      const movedBeforeHide=Math.abs(
        window.DilapidatedRemoteBoard.exportState().elements[1].position.xMm-
        beforePhysical.elements[1].position.xMm)>1;
      window.dispatchEvent(new Event('pagehide'));
      const pagehideRollsBack=movedBeforeHide&&
        state().shapes[1].x===beforeHide.shapes[1].x&&
        state().shapes[1].y===beforeHide.shapes[1].y;
      fire('touchend',[]);
      const lateEndIgnored=JSON.stringify(state())===JSON.stringify(beforeHide);
      window.dispatchEvent(new Event('pageshow'));
      return {correctTarget,undo,redo,blankPan,panUndo,pagehideRollsBack,lateEndIgnored,
        diagnostics:{rotatedAngles:afterRotate.shapes.map(shape=>shape.angle),
          redoAngles,initialTouchPositions:{left:a,right:b},
          savedTouchPositions:{left:savedPos(0),right:savedPos(1)},
          initialCalibration:afterRotate.ppm,initialPan:{ox:afterRotate.ox,oy:afterRotate.oy}}};
    });
    if(Object.values(touchTarget).some(value=>!value))
      throw Error('Browser two-finger touch targeting/blank pan regression: '+
        JSON.stringify(touchTarget));

    // Real Chromium/WebKit execution with identifier-bearing touch events.
    // This verifies the board's event wiring, not old iPad hardware.
    const touchIdentity=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c');
      const ppm=board.dimensions().pixelsPerMm,cx=c.width/2,cy=c.height/2;
      const seed={format:'lighthouse-board',version:4,title:'Touch ownership',
        underlay:'none',elements:[{id:'touch-identity-test',size:'small',
          pose:'upright',position:{xMm:cx/ppm,yMm:cy/ppm},
          headingDegrees:0,illumination:'wall',kind:'pyramid'}],structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seed:false};
      const state=()=>JSON.stringify(board.exportState());
      const gestureMode=document.getElementById('gestureMode');
      if(gestureMode.textContent!=='One-finger: move')gestureMode.click();
      const mode=document.getElementById('rotateMode');
      for(let i=0;i<3&&mode.textContent!=='Two-finger: rotate';i++)mode.click();
      function fire(name,points,changed){
        const ev=new Event(name,{bubbles:true,cancelable:true});
        const touches=points.map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]}));
        const changes=(changed||points).map(p=>({identifier:p[0],clientX:p[1],clientY:p[2]}));
        Object.defineProperty(ev,'touches',{value:touches});
        Object.defineProperty(ev,'changedTouches',{value:changes});
        c.dispatchEvent(ev);
      }
      const original=state();
      fire('touchstart',[[1,cx-8,cy],[2,cx+8,cy]]);
      fire('touchmove',[[2,cx+8,cy+8],[1,cx+8,cy-8]]);
      fire('touchend',[],[[1,cx+8,cy-8]]);
      const reordered=board.exportState().elements[0].headingDegrees;
      const stableRotation=Math.abs(reordered-90)<.01;
      document.getElementById('undo').click();
      const undoStable=state()===original;
      const restored=state();
      fire('touchstart',[[3,cx,cy]]);
      fire('touchmove',[[3,cx+32,cy+6]]);
      const moved=state()!==restored;
      fire('touchmove',[[4,cx+50,cy+16]]);
      fire('touchend',[],[[4,cx+50,cy+16]]);
      const replacedRollback=state()===restored&&moved;
      fire('touchstart',[[5,cx-8,cy],[6,cx+8,cy]]);
      fire('touchmove',[[5,cx+8,cy-8],[6,cx+8,cy+8]]);
      const rotating=state()!==restored;
      fire('touchstart',[[5,cx+8,cy-8],[6,cx+8,cy+8],[7,cx+40,cy+40]]);
      fire('touchmove',[[5,cx+12,cy-8],[6,cx+12,cy+8]]);
      fire('touchend',[],[[7,cx+40,cy+40]]);
      const thirdFingerRollback=rotating&&state()===restored;
      fire('touchstart',[[8,cx-8,cy],[9,cx+8,cy]]);
      fire('touchmove',[[8,cx+8,cy-8],[9,cx+8,cy+8]]);
      fire('touchend',[],[[8,cx+8,cy-8]]);
      const freshGesture=Math.abs(board.exportState().elements[0].headingDegrees-90)<.01;
      document.getElementById('undo').click();
      return {stableRotation,undoStable,replacedRollback,thirdFingerRollback,
        freshGesture,restoreAfterUndo:state()===original};
    });
    if(Object.values(touchIdentity).some(value=>!value))
      throw Error('Browser board touch-identifier regression: '+JSON.stringify(touchIdentity));

    // Browser-engine confirmation of the other transform paths missed by
    // two-finger gesture coverage. This is modern WebKit, not Safari 9.
    const offsetCommands=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,canvas=document.getElementById('c');
      const pause=()=>new Promise(resolve=>setTimeout(resolve,460));
      const fireSelect=()=>{
        const options={bubbles:true,clientX:canvas.width/2,clientY:canvas.height/2};
        canvas.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      const checks={};
      for(const mode of ['arrow','bracket','button']){
        const scale=board.dimensions().pixelsPerMm;
        const x=canvas.width/(2*scale),y=canvas.height/(2*scale);
        const seed={format:'lighthouse-board',version:4,title:'Offset command check',
          underlay:'none',elements:[
            {id:'offset-command-left',size:'small',pose:'upright',
              position:{xMm:x,yMm:y},headingDegrees:0,
              illumination:'wall',kind:'pyramid'},
            {id:'offset-command-right',size:'small',pose:'upright',
              position:{xMm:x+80,yMm:y},headingDegrees:45,
              illumination:'wall',kind:'pyramid'}
          ],structures:[{id:'offset-command-stack',kind:'stack',
            memberIds:['offset-command-left','offset-command-right']}]};
        if(!board.applyProposal(seed,'seed')){checks[mode]=false;continue;}
        await pause(); // A prior single-tap must not count as a double-tap.
        fireSelect();
        const before=board.exportState();
        if(mode==='arrow')
          window.dispatchEvent(new KeyboardEvent('keydown',
            {key:'ArrowRight',bubbles:true,cancelable:true}));
        else if(mode==='bracket')
          window.dispatchEvent(new KeyboardEvent('keydown',
            {key:']',bubbles:true,cancelable:true}));
        else document.getElementById('right').click();
        const after=board.exportState();
        const anchorChanged=mode==='arrow'
          ? Math.abs(after.elements[0].position.xMm-before.elements[0].position.xMm-1)<.001
          : after.elements[0].headingDegrees!==before.elements[0].headingDegrees;
        const bystanderUnchanged=
          JSON.stringify(after.elements[1])===JSON.stringify(before.elements[1]);
        document.getElementById('undo').click();
        const reverted=board.exportState();
        checks[mode]=anchorChanged&&bystanderUnchanged&&
          after.structures.length===0&&
          JSON.stringify(reverted.elements)===JSON.stringify(before.elements)&&
          JSON.stringify(reverted.structures)===JSON.stringify(before.structures);
      }
      return checks;
    });
    if(Object.values(offsetCommands).some(value=>!value))
      throw Error('Offset imported structure keyboard/toolbar browser regression: '+
        JSON.stringify(offsetCommands));
    // In actual Chromium and WebKit, nearby taps on two different pieces
    // must select the second, not turn into a false double-tap resize.
    const targetAwareTaps=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm;
      board.setRemotePaired(false);
      const centerX=c.width/(2*ppm),centerY=c.height/(2*ppm);
      const element=(id,x)=>({id,size:'small',pose:'upright',
        position:{xMm:centerX+x,yMm:centerY},headingDegrees:0,
        illumination:'full',kind:'pyramid'});
      const seed={format:'lighthouse-board',version:4,title:'Adjacent target check',
        underlay:'none',elements:[element('tap-left',-7.5),element('tap-right',7.5)],
        structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const tap=(xMm,yMm=0)=>{
        const options={bubbles:true,clientX:c.width/2+xMm*ppm,
          clientY:c.height/2+yMm*ppm};
        c.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      tap(-2);
      const before=JSON.stringify(board.exportState());
      tap(2);
      const distinct=JSON.stringify(board.exportState())===before &&
        board.selectedId()==='tap-right';
      tap(2);
      const after=board.exportState();
      const doubleTap=after.elements[0].size==='small'&&
        after.elements[1].size==='medium';
      document.getElementById('undo').click();
      const undo=JSON.stringify(board.exportState())===before;
      tap(7.5,10); // outside the small footprint and hit tolerance
      const beforeSwitch=JSON.stringify(board.exportState());
      tap(7.5,5); // nearby interior point, less than 35px away
      const blankToPiece=JSON.stringify(board.exportState())===beforeSwitch &&
        board.selectedId()==='tap-right';
      document.getElementById('size').click(); // right small -> medium
      const afterCommand=JSON.stringify(board.exportState());
      tap(2);
      const buttonBoundary=JSON.stringify(board.exportState())===afterCommand;
      // Blank taps separated by an Add button may not add a phantom piece.
      if(!board.applyProposal({...seed,elements:[]},'seed'))
        return {seeded:true,distinct,doubleTap,undo,blankToPiece,
          buttonBoundary,blankSeeded:false};
      tap(-65/ppm);
      document.getElementById('add').click();
      const afterAdd=JSON.stringify(board.exportState());
      tap(-60/ppm);
      const addBoundary=JSON.stringify(board.exportState())===afterAdd;
      return {seeded:true,distinct,doubleTap,undo,blankToPiece,
        buttonBoundary,blankSeeded:true,addBoundary};
    });
    if(Object.values(targetAwareTaps).some(value=>!value))
      throw Error('Chromium/WebKit neighboring double-tap target regression: '+
        JSON.stringify(targetAwareTaps));

    const keyboardAndClear=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm,
        centerX=c.width/(2*ppm),centerY=c.height/(2*ppm),
        seed={format:'lighthouse-board',version:4,title:'Clear and keyboard',
          underlay:'none',elements:[{id:'key-clear-piece',size:'small',
            pose:'upright',position:{xMm:centerX,yMm:centerY},
            headingDegrees:0,illumination:'full',kind:'pyramid'}],structures:[]};
      const tap=(x=0)=>{
        const options={bubbles:true,clientX:c.width/2+x*ppm,
          clientY:c.height/2};
        c.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      const sendKey=(key)=>window.dispatchEvent(new KeyboardEvent('keydown',
        {key,bubbles:true,cancelable:true}));
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      document.getElementById('clear').click();
      document.getElementById('clear').click();
      document.getElementById('undo').click();
      const clearedUndo=board.exportState().elements.length===1&&
        board.exportState().elements[0].id==='key-clear-piece';
      if(!board.applyProposal(seed,'seed'))return {seeded:true,clearedUndo,seedAgain:false};
      tap();
      sendKey('ArrowRight');
      const afterArrow=JSON.stringify(board.exportState());
      tap(1);
      const arrowTap=JSON.stringify(board.exportState())===afterArrow;
      sendKey(']');
      const afterTurn=JSON.stringify(board.exportState());
      tap(1);
      const bracketTap=JSON.stringify(board.exportState())===afterTurn;
      return {seeded:true,clearedUndo,seedAgain:true,arrowTap,bracketTap};
    });
    if(Object.values(keyboardAndClear).some(value=>!value))
      throw Error('Chromium/WebKit repeated New / keyboard-tap regression: '+
        JSON.stringify(keyboardAndClear));

    const repeatedGroupActions=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm,
        cx=c.width/(2*ppm),cy=c.height/(2*ppm);
      const element=(id,size,x)=>({id,size,pose:'upright',
        position:{xMm:cx+x,yMm:cy},headingDegrees:0,
        illumination:'wall',kind:'pyramid'});
      const tap=(x)=>{
        const options={bubbles:true,clientX:c.width/2+x*ppm,clientY:c.height/2};
        c.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      const nestSeed={format:'lighthouse-board',version:4,title:'Preserved nest',
        underlay:'none',elements:[element('nest-large','large',0),
          element('nest-small','small',8)],structures:[{id:'original-nest',kind:'nest',
          memberIds:['nest-large','nest-small']}]};
      if(!board.applyProposal(nestSeed,'seed'))return {nestSeeded:false};
      tap(0);
      const beforeNest=JSON.stringify(board.exportState());
      document.getElementById('stack').click();
      const nest=JSON.stringify(board.exportState())===beforeNest;
      const stackSeed={format:'lighthouse-board',version:4,title:'Preserved offset stack',
        underlay:'none',elements:[element('stack-large','large',0),
          element('stack-small','small',8)],structures:[{id:'original-stack',kind:'stack',
          memberIds:['stack-large','stack-small']}]};
      if(!board.applyProposal(stackSeed,'seed'))return {nestSeeded:true,nest,stackSeeded:false};
      tap(0);
      const beforeStack=JSON.stringify(board.exportState());
      document.getElementById('stackSolid').click();
      const stack=JSON.stringify(board.exportState())===beforeStack;
      return {nestSeeded:true,nest,stackSeeded:true,stack};
    });
    if(Object.values(repeatedGroupActions).some(value=>!value))
      throw Error('Chromium/WebKit repeated-group no-op regression: '+
        JSON.stringify(repeatedGroupActions));

    // Real browser engines must extend imported offset groups when a new
    // pyramid touches any member, even if the selected anchor is 80 mm away.
    const offsetMemberContact=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm,
        cx=c.width/(2*ppm),cy=c.height/(2*ppm);
      const element=(id,size,x,wall)=>({id,size,pose:'upright',
        position:{xMm:cx+x,yMm:cy},headingDegrees:0,
        illumination:wall?'wall':'full',kind:'pyramid'});
      const tap=()=>{
        const options={bubbles:true,clientX:c.width/2,clientY:c.height/2};
        c.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      const results={};
      for(const kind of ['stack','nest']){
        const wall=kind==='nest',prefix='reach-'+kind;
        const elements=[
          element(prefix+'-anchor','small',0,wall),
          element(prefix+'-offset','medium',80,wall),
          element(prefix+'-join','large',80,wall),
          element(prefix+'-distant','small',160,wall)
        ];
        const seed={format:'lighthouse-board',version:4,title:'Offset contact',
          underlay:'none',elements,
          structures:[{id:prefix+'-original',kind,
            memberIds:[prefix+'-anchor',prefix+'-offset']}]};
        if(!board.applyProposal(seed,'seed')){results[kind]=false;continue;}
        tap();
        document.getElementById(kind==='nest'?'stack':'stackSolid').click();
        const after=board.exportState();
        const expected=elements.slice(0,3).map(x=>x.id).sort().join('|'),
          grouped=after.structures.length===1&&after.structures[0].kind===kind&&
            after.structures[0].memberIds.slice().sort().join('|')===expected,
          untouched=after.elements[3].position.xMm===elements[3].position.xMm;
        document.getElementById('undo').click();
        const undone=board.exportState();
        const restored=undone.structures.length===1&&
          undone.structures[0].id===seed.structures[0].id&&
          undone.structures[0].memberIds.slice().sort().join('|')===
            seed.structures[0].memberIds.slice().sort().join('|')&&
          undone.elements.every((e,i)=>
            Math.abs(e.position.xMm-elements[i].position.xMm)<1e-5&&
            Math.abs(e.position.yMm-elements[i].position.yMm)<1e-5);
        results[kind]=grouped&&untouched&&restored;
      }
      return results;
    });
    if(Object.values(offsetMemberContact).some(value=>!value))
      throw Error('Chromium/WebKit offset member contact regression: '+
        JSON.stringify(offsetMemberContact));
    // Live browser engine: manual grouping must keep existing stable IDs,
    // and modern-legal nonstandard nests must be idempotent.
    const preservedStructureIds=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,c=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm,
        cx=c.width/(2*ppm),cy=c.height/(2*ppm);
      const piece=(id,size,x,kind='pyramid')=>({id,size,kind,pose:'upright',
        position:{xMm:cx+x,yMm:cy},headingDegrees:0,illumination:'full'});
      const tap=()=>{
        const options={bubbles:true,clientX:c.width/2,clientY:c.height/2};
        c.dispatchEvent(new MouseEvent('mousedown',options));
        window.dispatchEvent(new MouseEvent('mouseup',options));
      };
      const seed={format:'lighthouse-board',version:4,title:'Identity',
        underlay:'none',elements:[piece('id-anchor','small',0),
          piece('id-other','medium',80),piece('id-extra','large',80)],
        structures:[{id:'original-identity',kind:'stack',
          memberIds:['id-anchor','id-other']}]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      tap();
      document.getElementById('stackSolid').click();
      const after=board.exportState();
      const extended=after.structures.length===1&&
        after.structures[0].id==='original-identity'&&
        after.structures[0].memberIds.length===3;
      document.getElementById('undo').click();
      const undone=board.exportState();
      const restored=undone.structures.length===1&&
        undone.structures[0].id==='original-identity'&&
        undone.structures[0].memberIds.length===2;
      const mixed={format:'lighthouse-board',version:4,title:'Nonstandard nest',
        underlay:'none',elements:[piece('odd-a','medium',0,'block'),
          piece('odd-b','medium',18,'block')],
        structures:[{id:'odd-id',kind:'nest',memberIds:['odd-a','odd-b']}]};
      if(!board.applyProposal(mixed,'seed'))return {seeded:true,extended,restored,mixedSeeded:false};
      tap();
      const before=JSON.stringify(board.exportState());
      document.getElementById('stack').click();
      const untouched=JSON.stringify(board.exportState())===before&&
        /Already nested/.test(document.getElementById('structureStatus').textContent);
      return {seeded:true,extended,restored,mixedSeeded:true,untouched};
    });
    if(Object.values(preservedStructureIds).some(value=>!value))
      throw Error('Chromium/WebKit structure identity regression: '+
        JSON.stringify(preservedStructureIds));

    // Real Chromium and Safari WebKit: a tool or select change during an
    // unfinished drag must discard the tentative movement before creating its
    // own Undo entry. A late mouseup must not mutate the replacement state.
    const atomicCommandBoundary=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),
        ppm=board.dimensions().pixelsPerMm,
        centerX=canvas.width/2,centerY=canvas.height/2;
      const seed={format:'lighthouse-board',version:4,title:'Atomic commands',
        underlay:'none',elements:[{id:'atomic-web',size:'small',
          kind:'pyramid',pose:'upright',
          position:{xMm:centerX/ppm,yMm:centerY/ppm},
          headingDegrees:0,illumination:'full'}],structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const mouse=(type,x,y,target)=>{
        target.dispatchEvent(new MouseEvent(type,{
          bubbles:true,clientX:x,clientY:y}));
      };
      const select=()=>{
        mouse('mousedown',centerX,centerY,canvas);
        mouse('mouseup',centerX,centerY,window);
      };
      const atCenter=piece=>
        Math.abs(piece.position.xMm-centerX/ppm)<0.01&&
        Math.abs(piece.position.yMm-centerY/ppm)<0.01;
      select();
      mouse('mousedown',centerX,centerY,canvas);
      mouse('mousemove',centerX+34,centerY,window);
      document.getElementById('size').click();
      mouse('mouseup',centerX+34,centerY,window);
      const sized=board.exportState(),
        sizeOnly=sized.elements[0].size==='medium'&&atCenter(sized.elements[0]);
      document.getElementById('undo').click();
      const undone=board.exportState(),
        sizeUndo=undone.elements[0].size==='small'&&atCenter(undone.elements[0]);
      select();
      mouse('mousedown',centerX,centerY,canvas);
      mouse('mousemove',centerX+34,centerY,window);
      const grid=document.getElementById('grid');
      grid.value='grid3x3';
      grid.dispatchEvent(new Event('change',{bubbles:true}));
      mouse('mouseup',centerX+34,centerY,window);
      const gridded=board.exportState(),
        gridOnly=gridded.underlay==='grid3x3'&&atCenter(gridded.elements[0]);
      document.getElementById('undo').click();
      const gridUndone=board.exportState(),
        gridUndo=gridUndone.underlay==='none'&&atCenter(gridUndone.elements[0]);
      return {seeded:true,sizeOnly,sizeUndo,gridOnly,gridUndo};
    });
    if(Object.values(atomicCommandBoundary).some(value=>!value))
      throw Error('Chromium/WebKit atomic tool boundary regression: '+
        JSON.stringify(atomicCommandBoundary));
    // Exercise actual Chromium/WebKit pointer events and exported physical
    // coordinates, not only the standalone simulated gesture model.
    const nearestUnderlayInBrowser=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const px=board.dimensions().pixelsPerMm;
      const cx=canvas.width/2,cy=canvas.height/2;
      const origin={xMm:cx/px,yMm:cy/px};
      const control=document.getElementById('snap');
      const gesture=document.getElementById('gestureMode');
      if(/tip \/ stand/.test(gesture.textContent))gesture.click();
      const setSnap=enabled=>{
        if(/Snap: on/.test(control.textContent)!==enabled)control.click();
      };
      const seed=(underlay,pose='upright',headingDegrees=0)=>{
        const data={format:'lighthouse-board',version:4,
          title:'Real-browser underlay nearest test',underlay,structures:[],
          elements:[{id:'underlay-actor',size:'small',kind:'pyramid',
            pose,position:origin,headingDegrees,illumination:'full'}]};
        return board.applyProposal(data,'seed');
      };
      const pointer=(type,x,y,target)=>
        target.dispatchEvent(new MouseEvent(type,{
          bubbles:true,clientX:x,clientY:y
        }));
      const drag=(dx,dy)=>{
        pointer('mousedown',cx,cy,canvas);
        pointer('mousemove',cx+dx*px,cy+dy*px,window);
        pointer('mouseup',cx+dx*px,cy+dy*px,window);
        return board.exportState().elements[0].position;
      };
      const close=(a,b)=>Math.abs(a-b)<.03;
      setSnap(true);
      if(!seed('grid3x3'))return {seeded:false};
      const clamped=drag(100,90);
      const finite=close(clamped.xMm,origin.xMm+27)&&
        close(clamped.yMm,origin.yMm+27);
      setSnap(false);
      if(!seed('grid3x3'))return {seeded:true,finite,reseeded:false};
      const free=drag(100,90);
      const unsnapped=close(free.xMm,origin.xMm+100)&&
        close(free.yMm,origin.yMm+90);
      setSnap(true);
      if(!seed('wheel','flat',90))
        return {seeded:true,finite,unsnapped,wheelSeeded:false};
      const wheelX=(236.159564-147.6495)*127/141.2275;
      const wheelY=(173.468715-146.4045)*127/141.2275;
      const atWheel=drag(wheelX+1,wheelY+1);
      const flatCentroid=close(atWheel.xMm,origin.xMm+wheelX+25.4/6)&&
        close(atWheel.yMm,origin.yMm+wheelY);
      // Browser pointer events must honor modern's finite target enumeration
      // for both ostensibly infinite underlay lattices at this viewport.
      if(!seed('infiniteSquare'))
        return {seeded:true,finite,unsnapped,wheelSeeded:true,flatCentroid,
          infiniteSquareSeeded:false};
      const square=drag(9000,-9000);
      const squareColumn=Math.ceil(canvas.width/(px*27))+2;
      const squareRow=Math.ceil(canvas.height/(px*27))+2;
      const infiniteSquareBound=close(square.xMm,origin.xMm+squareColumn*27)&&
        close(square.yMm,origin.yMm-squareRow*27);
      if(!seed('infiniteHex'))
        return {seeded:true,finite,unsnapped,wheelSeeded:true,flatCentroid,
          infiniteSquareBound,hexSeeded:false};
      const hex=drag(-9000,9000),hs=27*Math.sqrt(3)/2;
      const hexColumn=Math.ceil(canvas.width/(px*hs))+3;
      const hexRow=Math.ceil(canvas.height/(px*27))+3;
      const stagger=hexColumn%2?13.5:0;
      const infiniteHexBound=close(hex.xMm,origin.xMm-hexColumn*hs)&&
        close(hex.yMm,origin.yMm+hexRow*27+stagger);
      return {seeded:true,finite,unsnapped,wheelSeeded:true,flatCentroid,
        infiniteSquareBound,infiniteHexBound};
    });
    if(Object.values(nearestUnderlayInBrowser).some(value=>!value))
      throw Error('Chromium/WebKit nearest underlay or flat Wheel mismatch: '+
        JSON.stringify(nearestUnderlayInBrowser));
    // Inspect actual Chromium/WebKit Canvas pixels for three special boards.
    // Modern-source geometry predicts which markers must be brighter; this
    // catches a renderer that records the right paths but paints no pixels.
    const specialUnderlayPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const context=canvas.getContext('2d');
      const input=document.getElementById('ppm');
      const original=input.value;
      const scan=(x,y)=>{
        let brightest=0;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          const xx=Math.round(x+dx),yy=Math.round(y+dy);
          if(xx<0||xx>=canvas.width||yy<0||yy>=canvas.height)continue;
          brightest=Math.max(brightest,context.getImageData(xx,yy,1,1).data[0]);
        }
        return brightest;
      };
      const seed=name=>board.applyProposal({format:'lighthouse-board',
        version:4,title:'Special board pixel test',underlay:name,
        structures:[],elements:[]},'seed');
      let result={calibrated:false,sandships:false,martian:false,war:false,wheel:false,launchpad:false,twin:false,petal:false};
      try {
        // Use an explicit physical scale so the 5x5 board fits a phone width.
        input.value='2';input.dispatchEvent(new Event('change',{bubbles:true}));
        const ppm=board.dimensions().pixelsPerMm;
        result.calibrated=Math.abs(ppm-2)<.02;
        const cx=canvas.width/2,cy=canvas.height/2,cell=27*ppm;
        if(seed('wheel')){
          // Sample away from joins and diameter crossings.
          const scale=127*ppm/141.2275;
          const map=(x,y)=>[cx+(x-147.6495)*scale,cy+(y-146.4045)*scale];
          const outer=map(32.930+(103.256-32.930)*.75,64.032+(12.333-64.032)*.75);
          const inner=map((123.665+170.458)/2,(74.585+74.203)/2);
          result.wheel=scan(inner[0],inner[1])>scan(outer[0],outer[1])+12;
        }
        if(seed('launchpad23')){
          const gap=cell*1.08,node=cell*.70;
          const pad=scan(cx-gap,cy-gap-node/2);
          const depot=scan(cx,cy-gap-node/2);
          result.launchpad=pad>depot+20&&depot>50;
        }
        if(seed('twinWin')){
          const gap=cell*1.02,radius=cell*.27;
          const factory=scan(cx+radius,cy);
          const edge=scan(cx-gap+radius,cy-gap);
          result.twin=factory>edge+12&&edge>45;
        }
        if(seed('petalBattle')){
          const centerRing=scan(cx+13.5*ppm,cy);
          // Antialiasing at the zero-tangent oval apex can hide a
          // subpixel stroke. Sample the side of the true ellipse where
          // it intersects a full vertical tangent instead.
          const ovalSide=scan(cx+16.7*ppm/2,cy-40*ppm);
          result.petal=ovalSide>55&&centerRing>25&&ovalSide>centerRing+10;
          if(!result.petal)result.petalDiagnostic={ovalSide,centerRing};
        }
        if(seed('sandships')){
          const centerCity=scan(cx+15*ppm,cy);
          const cornerCity=scan(cx-58*ppm+15*ppm,cy-48*ppm);
          result.sandships=centerCity>cornerCity+12&&cornerCity>65;
        }
        if(seed('martianBackgammon')){
          const left=cx-2.5*cell,top=cy-2.5*cell;
          const darkHead=scan(left+.42*cell,top+(.16+.16)*cell);
          const lightHead=scan(left+4.60*cell,top+(4.84-.16)*cell);
          result.martian=darkHead>lightHead+35&&
            darkHead>100&&lightHead>40;
        }
        if(seed('worldWar5')){
          // The board is no longer a blank rectangle: all six continent
          // groups produce visible pixels in their independent regions.
          // Modern _worldWarPoints rotates six source-centers a quarter
          // turn around the physical center (not a simple 3x2 rectangle).
          const positions=[[38,-52],[-38,-37.44],[42.56,-8],
            [-22.8,1],[32.68,36.4],[-40.28,52]];
          result.war=positions.every(pair=>{
            const x=cx+pair[0]*ppm,y=cy+pair[1]*ppm;
            let lit=0;
            for(let yy=-26;yy<=26;yy+=4)
              for(let xx=-26;xx<=26;xx+=4)
                if(scan(x+xx,y+yy)>20)lit++;
            return lit>=2;
          });
        }
      } finally {
        input.value=original;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return result;
    });
    if(Object.values(specialUnderlayPixels).some(value=>!value))
      throw Error('Chromium/WebKit special-underlay pixel parity failed: '+
        JSON.stringify(specialUnderlayPixels));
    const lotteryPhases=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),
        g=canvas.getContext('2d'),ppm=board.dimensions().pixelsPerMm,
        x1=Math.round(canvas.width*.3),x2=Math.round(canvas.width*.7),
        y=Math.round(canvas.height*.5);
      const makePiece=(id,x)=>({id,size:'small',kind:'pyramid',
        pose:'upright',position:{xMm:x/ppm,yMm:y/ppm},
        headingDegrees:0,illumination:'full'});
      const source={format:'lighthouse-board',version:4,
        title:'Lottery light sequence',underlay:'none',
        elements:[makePiece('lottery-browser-a',x1),
          makePiece('lottery-browser-b',x2)],structures:[]};
      if(!board.applyProposal(source,'seed'))return {seeded:false};
      const before=JSON.stringify(board.exportState());
      const sample=x=>g.getImageData(x,y,1,1).data[0];
      const wait=()=>new Promise(resolve=>setTimeout(resolve,165));
      const originalNow=Date.now,originalRandom=Math.random;
      let now=originalNow();
      try{
        Date.now=()=>now;
        Math.random=()=>0;
        document.getElementById('lightLottery').click();
        const opening=[sample(x1),sample(x2)];
        now+=140;await wait(); // 120 ms initial blackout ends.
        const chase=[sample(x1),sample(x2)];
        const beforeConcurrent=board.localRuntimeState();
        document.getElementById('hotPotato').click();
        document.getElementById('lightLottery').click();
        const afterConcurrent=board.localRuntimeState();
        const exclusive=beforeConcurrent.activeToys.includes('lightLottery')&&
          afterConcurrent.activeToys.includes('lightLottery')&&
          !afterConcurrent.activeToys.includes('hotPotato')&&
          afterConcurrent.lotteryChoiceId===beforeConcurrent.lotteryChoiceId;
        now+=3100;await wait(); // 3-second chase ends; final 240 ms blackout.
        const blackout=[sample(x1),sample(x2)];
        now+=300;await wait(); // winner selected, burst starts.
        const burst=[sample(x1),sample(x2)];
        // Capture source-correct radial geometry at the middle of the
        // animation, not a tiny ring immediately around the winner.
        let lastMove=null;
        const raySegments=[];
        const savedMove=g.moveTo,savedLine=g.lineTo;
        g.moveTo=function(x,y){lastMove=[x,y];return savedMove.call(this,x,y);};
        g.lineTo=function(x,y){
          if(lastMove)raySegments.push([lastMove,[x,y]]);
          lastMove=[x,y];return savedLine.call(this,x,y);
        };
        now+=400;
        try{await wait();}
        finally{g.moveTo=savedMove;g.lineTo=savedLine;}
        const winnerFrame=board.localRuntimeState();
        const point=winnerFrame.burstCenter;
        const progress=winnerFrame.burstProgress;
        const center=point&&[point.xMm*ppm,point.yMm*ppm];
        const radius=Math.sqrt(canvas.width*canvas.width+
          canvas.height*canvas.height)*(.04+.96*progress);
        const distance=p=>Math.hypot(p[0]-center[0],p[1]-center[1]);
        const rays=center&&raySegments.filter(pair=>{
          const inner=distance(pair[0]),outer=distance(pair[1]);
          return Math.abs(inner-radius*.7)<.1&&
            (Math.abs(outer-radius*.94)<.1||
             Math.abs(outer-radius*1.06)<.1);
        });
        // wait() allows multiple 20-fps paints at the same frozen clock.
        // Each paint contributes another 20 identical ray segments; counting
        // all Canvas calls as a single frame falsely rejects correct geometry.
        const angles=rays&&rays.map(pair=>{
          const p=pair[0];
          const radians=(Math.atan2(p[1]-center[1],p[0]-center[0])+
            2*Math.PI)%(2*Math.PI);
          return Math.round(radians*10/Math.PI)%20;
        });
        const uniqueAngles=angles&&new Set(angles);
        const raysValid=!!rays&&rays.length>=20&&rays.length%20===0&&
          uniqueAngles.size===20;
        const burstPng=canvas.toDataURL('image/png');
        now+=560;await wait(); // losing piece partially restored.
        const restore=[sample(x1),sample(x2)];
        now+=1300;await wait();
        return {
          seeded:true,exclusive,
          opening:opening.every(value=>value<20),
          chase:chase[0]>180&&chase[1]<20,
          blackout:blackout.every(value=>value<20),
          burst:burst[0]>180&&burst[1]<20,
          // Require twenty rays spanning a substantial fraction of the
          // viewport and anchored to the same physical winner as Remote.
          rays:raysValid&&progress>.40&&progress<.55&&
            radius>canvas.height*.40,
          rayDiagnostic:{segments:raySegments.length,matched:rays&&rays.length,
            uniqueAngles:uniqueAngles&&uniqueAngles.size,progress,radius},
          burstPng,
          gradual:restore[0]>180&&restore[1]>10&&restore[1]<220,
          finish:sample(x1)>180&&sample(x2)>180,
          boardUnchanged:before===JSON.stringify(board.exportState()),
          stopped:board.localRuntimeState().activeToys.indexOf('lightLottery')===-1
        };
      }finally{
        Date.now=originalNow;
        Math.random=originalRandom;
        document.getElementById('stopLottery').click();
      }
    });
    // Preserve a *real* mid-flight screenshot in both rendering engines,
    // independently of the numerical 20-ray Canvas geometry assertion.
    const winnerImage=lotteryPhases.burstPng;
    delete lotteryPhases.burstPng;
    const lotteryRayDiagnostic=lotteryPhases.rayDiagnostic;
    delete lotteryPhases.rayDiagnostic;
    if(Object.values(lotteryPhases).some(value=>!value))
      throw Error('Chromium/WebKit real Canvas Lottery fade/burst regression: '+
        JSON.stringify(lotteryPhases)+'; rays='+JSON.stringify(lotteryRayDiagnostic));
    if(typeof winnerImage!=='string'||
       !winnerImage.startsWith('data:image/png;base64,'))
      throw Error('Lottery winner did not produce a real Canvas PNG');
    const toyAtlasDir=path.join(process.cwd(),'dilapidated-toy-atlas',name);
    fs.mkdirSync(toyAtlasDir,{recursive:true});
    const winnerCapture=path.join(toyAtlasDir,'light-lottery-burst.png');
    fs.writeFileSync(winnerCapture,
      Buffer.from(winnerImage.slice('data:image/png;base64,'.length),'base64'));
    if(fs.statSync(winnerCapture).size<1000)
      throw Error('Lottery burst screenshot was empty');
    // Real Canvas pixels in both Chromium and Safari WebKit: nested wall
    // bands must illuminate Large, Medium, Small in separate 580-ms phases,
    // with Breathing pulsing an independent piece and Remote frames repainting
    // even when the sender has no new runtime data to transmit.
    const continuousLighting=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),g=canvas.getContext('2d'),
        ppm=board.dimensions().pixelsPerMm,
        x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const shape=(id,size,px,illumination='wall')=>({
        id,size,kind:'pyramid',pose:'upright',
        position:{xMm:px/ppm,yMm:y/ppm},
        headingDegrees:0,illumination
      });
      const seed={format:'lighthouse-board',version:4,title:'Lighting toy pixels',
        underlay:'none',
        elements:[shape('browser-nest-large','large',x),
          shape('browser-nest-medium','medium',x),
          shape('browser-nest-small','small',x),
          shape('browser-breath','small',x+110,'full')],
        structures:[{id:'browser-illumination-nest',kind:'nest',
          memberIds:['browser-nest-large','browser-nest-medium',
            'browser-nest-small']}]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const physicalSnapshot=()=>{const doc=board.exportState();
        return JSON.stringify({elements:doc.elements,structures:doc.structures,
          underlay:doc.underlay});};
      const baseline=physicalSnapshot();
      const originalNow=Date.now;
      let now=originalNow();
      const wait=()=>new Promise(resolve=>setTimeout(resolve,175));
      const pixel=px=>g.getImageData(Math.round(px),y,1,1).data[0];
      // Three distinct hollow wall rings; no overlapping white pixels.
      const rings=()=>[11,8.3,5.5].map(mm=>pixel(x+mm*ppm)>150);
      const all=(values,expected)=>JSON.stringify(values)===JSON.stringify(expected);
      const active=()=>board.localRuntimeState().activeToys;
      try{
        Date.now=()=>now;
        if(active().includes('redSweep'))document.getElementById('redSweep').click();
        document.getElementById('nestCycle').click();
        const large=all(rings(),[true,false,false]);
        now+=620;await wait();
        const medium=all(rings(),[false,true,false]);
        now+=620;await wait();
        const small=all(rings(),[false,false,true]);
        document.getElementById('nestCycle').click();
        const restored=all(rings(),[true,true,true]);
        document.getElementById('breathing').click();
        const values=[pixel(x+110)];
        for(let i=0;i<4;i++){
          now+=625;await wait();
          values.push(pixel(x+110));
        }
        const breathing=Math.max(...values)-Math.min(...values)>70;
        document.getElementById('breathing').click();
        const breathRestored=pixel(x+110)>180;
        board.setRemotePaired(true,'controller',false);
        const accepted=board.applyRuntime({activeToys:['nestCycle']});
        const remoteLarge=accepted&&all(rings(),[true,false,false]);
        now+=1200;await wait();
        const remoteSmall=all(rings(),[false,false,true]);
        const stopped=board.applyRuntime({activeToys:[]});
        const remoteRestored=stopped&&all(rings(),[true,true,true]);
        return {seeded:true,large,medium,small,restored,breathing,
          breathRestored,remoteLarge,remoteSmall,remoteRestored,
          boardUnchanged:baseline===physicalSnapshot()};
      }finally{
        Date.now=originalNow;
        if(active().includes('breathing'))document.getElementById('breathing').click();
        if(active().includes('nestCycle'))document.getElementById('nestCycle').click();
        board.setRemotePaired(false);
      }
    });
    if(Object.values(continuousLighting).some(value=>!value))
      throw Error('Chromium/WebKit Breathing and Nest Cycle Canvas regression: '+
        JSON.stringify(continuousLighting));
    // Genuine Canvas pixel assertions on Chromium and WebKit, independent
    // of the deterministic Node fake Canvas and without modifying board data.
    const directionalLighting=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),g=canvas.getContext('2d'),
        ppm=board.dimensions().pixelsPerMm,
        x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const shape=(id,px)=>({id,size:'small',kind:'pyramid',pose:'upright',
        position:{xMm:px/ppm,yMm:y/ppm},headingDegrees:0,illumination:'full'});
      const seed={format:'lighthouse-board',version:4,title:'Direction light regression',
        underlay:'none',elements:[
          shape('direction-east',x+80),shape('direction-west',x-80)],structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      const physicalSnapshot=()=>{const doc=board.exportState();
        return JSON.stringify({elements:doc.elements,structures:doc.structures,
          underlay:doc.underlay});};
      const baseline=physicalSnapshot();
      const originalNow=Date.now;
      let now=originalNow();
      const wait=()=>new Promise(resolve=>setTimeout(resolve,180));
      const pixels=()=>[x+80,x-80].map(px=>g.getImageData(px,y,1,1).data[0]);
       // Read phosphor pixels beyond pyramid footprints. A 5x5 area
       // accommodates both Chromium and Safari WebKit subpixel rasterization.
       const radarGreen=(degrees)=>{
         const theta=degrees*Math.PI/180;
         const px=Math.round(x+Math.cos(theta)*140);
         const py=Math.round(y+Math.sin(theta)*140);
         const data=g.getImageData(px-2,py-2,5,5).data;
         let brightest=0;
         for(let i=0;i<data.length;i+=4)
           if(data[i+1]>data[i]*1.6)
             brightest=Math.max(brightest,data[i+1]);
         return brightest;
       };
      const active=()=>board.localRuntimeState().activeToys;
      try{
        Date.now=()=>now;
        board.setRemotePaired(false);
        document.getElementById('radar').click();
        now+=100;await wait();
        const east=pixels();
        const eastLit=east[0]>180&&east[1]<30;
         const localBeamEast=radarGreen(100*1.8/33)>65;
        now+=3300;await wait();
        const west=pixels();
        const westLit=west[0]<30&&west[1]>180;
         const localBeamWest=radarGreen(3400*1.8/33)>65;
        document.getElementById('radar').click();
        const radarStopped=pixels().every(v=>v>180);
         const beamStopped=radarGreen(3400*1.8/33)<20;
        document.getElementById('heartbeat').click();
        now+=500;await wait();
        const together=pixels();
        const heartTogether=Math.abs(together[0]-together[1])<3;
        now+=7000;await wait();
        const apart=pixels();
        const heartApart=Math.abs(apart[0]-apart[1])>35;
        document.getElementById('heartbeat').click();
        const heartStopped=pixels().every(v=>v>180);
        board.setRemotePaired(true,'controller',false);
        const accepted=board.applyRuntime({
          activeToys:['radar'],radarAngleDegrees:0});
        const projected=pixels(),remoteLit=g.getImageData(x+80,y,1,1).data,
          remoteRadar=accepted&&remoteLit[1]>180&&projected[1]<30;
        // At zero degrees the green beam crosses the white eastern pyramid,
        // tinting its red channel. The GREEN channel must remain luminous.
         const remoteBeam=accepted&&radarGreen(0)>65;
        const rejected=!board.applyRuntime({
          activeToys:['radar'],radarAngleDegrees:999});
        const cleared=board.applyRuntime({activeToys:[]})&&
          pixels().every(v=>v>180);
        const beamCleared=radarGreen(0)<20;
         return {seeded:true,eastLit,westLit,radarStopped,
           localBeamEast,localBeamWest,beamStopped,remoteBeam,beamCleared,
          heartTogether,heartApart,heartStopped,remoteRadar,rejected,cleared,
          boardUnchanged:baseline===physicalSnapshot()};
      }finally{
        Date.now=originalNow;
        board.setRemotePaired(false);
        if(active().includes('radar'))document.getElementById('radar').click();
        if(active().includes('heartbeat'))document.getElementById('heartbeat').click();
      }
    });
    if(Object.values(directionalLighting).some(value=>!value))
      throw Error('Chromium/WebKit Radar and Heartbeat Canvas regression: '+
        JSON.stringify(directionalLighting));
    // Real Canvas pixels: the triangle light band must be clipped, while
    // the chasing square traces its wall perimeter without dimming solids.
    const geometricLighting=await page.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),g=canvas.getContext('2d'),
        ppm=board.dimensions().pixelsPerMm,
        x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const element=(id,kind,pose,light,xMm)=>({
        id,size:'large',kind,pose,position:{xMm:x/ppm+xMm,yMm:y/ppm},
        headingDegrees:0,illumination:light});
      const seed=elements=>{
        const accepted=board.applyProposal({
          format:'lighthouse-board',version:4,title:'Clipped lighting',
          underlay:'none',elements,structures:[]},'seed');
        if(accepted)document.getElementById('resetView').click();
        return accepted;
      };
      const pixel=(px,py)=>g.getImageData(Math.round(px),Math.round(py),1,1).data[0];
      const wait=()=>new Promise(resolve=>setTimeout(resolve,190));
      const active=()=>board.localRuntimeState().activeToys;
      const physicalSnapshot=()=>{const doc=board.exportState();
        return JSON.stringify({elements:doc.elements,structures:doc.structures,
          underlay:doc.underlay});};
      const originalNow=Date.now;
      let now=originalNow();
      try{
        board.setRemotePaired(false);
        if(!seed([element('triangle', 'pyramid','flat','full',0),
                  element('wedge','wedge','flat','full',30)]))
          return {seeded:false};
        const baseline=physicalSnapshot();
        Date.now=()=>now;
        document.getElementById('triangleBounce').click();
        await wait();
        const dark=pixel(x,y)<60;
        const wedgeStaysLit=pixel(x+30*ppm,y)>180;
        now+=556;await wait();
        const bright=pixel(x,y)>150;
        now+=557;await wait();
        const darkAgain=pixel(x,y)<60;
        document.getElementById('triangleBounce').click();
        const restored=pixel(x,y)>180;
        const unchanged=baseline===physicalSnapshot();
        // Modern Controller transmits the *absolute* toyClock; a newly
        // connected Display must show the sender's current light band.
        board.setRemotePaired(true,'display');
        const remoteTriangleZero=board.applyRuntime({
          activeToys:['triangleBounce'],toyClock:0})&&pixel(x,y)<60;
        const remoteTrianglePhase=board.applyRuntime({
          activeToys:['triangleBounce'],toyClock:.556})&&pixel(x,y)>150;
        const remoteTriangleOff=board.applyRuntime({
          activeToys:[]})&&pixel(x,y)>180;
        board.setRemotePaired(false);
        if(!seed([element('hollow','pyramid','upright','wall',0),
                  element('solid','pyramid','upright','full',-30)]))
          return {seeded:false};
        const squareBaseline=physicalSnapshot();
        const half=25.4*ppm/2,band=3.175*ppm,radius=half-band/2;
        const sample=()=>{
          const values=[];
          for(let i=0;i<16;i++){
            const delta=-radius+radius*2*(i+.5)/16;
            values.push(pixel(x+delta,y-radius),pixel(x+delta,y+radius),
                        pixel(x-radius,y+delta),pixel(x+radius,y+delta));
          }
          return values;
        };
        document.getElementById('squareChase').click();
        now+=120;await wait();
        const first=sample();
        const chaseHasLitBand=first.some(v=>v>150);
        const chaseDimsOtherWalls=first.some(v=>v<55);
        const solidStaysLit=pixel(x-30*ppm,y)>180;
        now+=1120;await wait();
        const next=sample();
        const chaseMoves=first.some((v,i)=>Math.abs(v-next[i])>100);
        document.getElementById('squareChase').click();
        const stopped=sample().every(v=>v>150);
        const squareUnchanged=squareBaseline===physicalSnapshot();
        board.setRemotePaired(true,'display');
        const remoteSquareStarted=board.applyRuntime({
          activeToys:['squareChase'],toyClock:0});
        const remoteSquareFirst=sample();
        const remoteSquareUpdated=board.applyRuntime({
          activeToys:['squareChase'],toyClock:1.2});
        const remoteSquareNext=sample();
        const remoteSquareMoves=remoteSquareFirst.some((v,i)=>
          Math.abs(v-remoteSquareNext[i])>100);
        const remoteSquareOff=board.applyRuntime({
          activeToys:[]})&&sample().every(v=>v>150);
        board.setRemotePaired(false);
        return {seeded:true,dark,wedgeStaysLit,bright,darkAgain,restored,
          unchanged,remoteTriangleZero,remoteTrianglePhase,remoteTriangleOff,
          chaseHasLitBand,chaseDimsOtherWalls,solidStaysLit,chaseMoves,
          stopped,squareUnchanged,remoteSquareStarted,remoteSquareUpdated,
          remoteSquareMoves,remoteSquareOff};
      }finally{
        Date.now=originalNow;
        if(active().includes('triangleBounce'))document.getElementById('triangleBounce').click();
        if(active().includes('squareChase'))document.getElementById('squareChase').click();
        board.setRemotePaired(false);
      }
    });
    if(Object.values(geometricLighting).some(value=>!value))
      throw Error('Chromium/WebKit Triangle Bounce and Square Chase pixel regression: '+
        JSON.stringify(geometricLighting));
    // Real Canvas, not a mock: Ghost Paths must appear behind a moved
    // pyramid and vanish on Stop while leaving the committed board intact.
    const ghostPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const context=canvas.getContext('2d');
      const ppm=board.dimensions().pixelsPerMm;
      const x=canvas.width/2,y=canvas.height/2;
      const seed={format:'lighthouse-board',version:4,
        title:'Ghost Paths browser parity',underlay:'none',elements:[{
          id:'ghost-browser',kind:'pyramid',size:'small',pose:'upright',
          illumination:'full',headingDegrees:0,
          position:{xMm:x/ppm,yMm:y/ppm}
        }],structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const before=JSON.stringify(board.exportState());
      const sampleAt=(dx)=>context.getImageData(Math.round(x+dx),
        Math.round(y),1,1).data[0];
      const ghostButton=document.getElementById('ghostPaths');
      let active=false;
      try{
        board.setRemotePaired(false);
        ghostButton.click();active=true;
        const initial=board.ghostTrailState().trails['ghost-browser'];
        const stationary=initial&&initial.length===1;
        canvas.onmousedown({clientX:x,clientY:y});
        window.onmousemove({clientX:x+90,clientY:y});
        window.onmouseup({clientX:x+90,clientY:y});
        const lineBright=sampleAt(10)>22;
        const traced=board.ghostTrailState().trails['ghost-browser'];
        const sampled=traced&&traced.length>=2;
        const committed=JSON.stringify(board.exportState());
        const trailBeforePan=JSON.stringify(traced);
        const firePan=(type,points)=>{
          const event=new Event(type,{bubbles:true,cancelable:true});
          const contacts=points.map(([px,py],id)=>({
            identifier:id+1,clientX:px,clientY:py
          }));
          Object.defineProperty(event,'touches',{value:contacts});
          Object.defineProperty(event,'changedTouches',{value:contacts.length?
            contacts:[{identifier:1,clientX:33,clientY:8}]});
          canvas.dispatchEvent(event);
        };
        firePan('touchstart',[[8,8],[28,8]]);
        firePan('touchmove',[[33,8],[53,8]]);
        firePan('touchend',[]);
        const pannedTrail=JSON.stringify(board.ghostTrailState().trails['ghost-browser']);
        const noPhantomSamples=pannedTrail===trailBeforePan;
        // A completed two-finger pan deliberately changes the board's viewport
        // origin in its current export format. Compare against the board AFTER
        // panning, rather than a pre-pan snapshot, when testing cosmetic toggles.
        const committedAfterPan=JSON.stringify(board.exportState());
        const panFollowsPiece=sampleAt(35)>22&&sampleAt(10)<12;
        board.setRemotePaired(true,'display');
        const hideAccepted=board.applyControlCommand({
          command:'setDisplayShapesVisible',visible:false});
        const hiddenTrailDark=sampleAt(35)<12;
        const revealAccepted=board.applyControlCommand({
          command:'setDisplayShapesVisible',visible:true});
        const revealedTrailBright=sampleAt(35)>22;
        board.setRemotePaired(false);
        ghostButton.click();active=false;
        const cleared=sampleAt(35)<12;
        return {seeded:true,stationary,lineBright,sampled,cleared,
          noPhantomSamples,panFollowsPiece,hideAccepted,hiddenTrailDark,
          revealAccepted,revealedTrailBright,
          originalWasUnchanged:stationary&&before!==committed,
          togglingDoesNotEdit:committedAfterPan===JSON.stringify(board.exportState()),
          releasedMemory:Object.keys(board.ghostTrailState().trails).length===0};
      }finally{
        if(active)ghostButton.click();
      }
    });
    if(Object.values(ghostPixels).some(value=>!value))
      throw Error('Chromium/WebKit Ghost Paths canvas regression: '+
        JSON.stringify(ghostPixels));
    // A received lightweight Ghost Paths trail must produce real Canvas
    // pixels even when the receiver's local Ghost Paths toggle is off.
    const ghostRemotePixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
      const ppm=board.dimensions().pixelsPerMm;
      const cx=canvas.width/2,cy=canvas.height/2;
      const seed={format:'lighthouse-board',version:4,
        title:'Remote Ghost Pixels',underlay:'none',structures:[],elements:[{
          id:'ghost-peer',kind:'pyramid',size:'small',pose:'upright',
          illumination:'full',headingDegrees:0,
          position:{xMm:cx/ppm,yMm:cy/ppm}
        }]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const px=Math.round(cx-12*ppm),py=Math.round(cy);
      const sample=()=>ctx.getImageData(px,py,1,1).data[0];
      board.setRemotePaired(true,'display');
      try{
        const baseline=sample();
        const frame={activeToys:['ghostPaths'],ghostTrails:[
          {id:'ghost-peer',points:[[-20,0],[-3,0]]}]};
        const received=board.applyRuntime(frame);
        const bright=sample()>baseline+18;
        const invalid=!board.applyRuntime({activeToys:['ghostPaths'],
          ghostTrails:[{id:'ghost-peer',points:[[-20,0],[Infinity,0]]}]});
        const survivesInvalid=sample()>baseline+18;
        const hidden=board.applyControlCommand({
          command:'setDisplayShapesVisible',visible:false})&&sample()<baseline+8;
        const revealed=board.applyControlCommand({
          command:'setDisplayShapesVisible',visible:true})&&sample()>baseline+18;
        // The modern Controller sends a map of PhysicalPoint objects and
        // uses ghostTrailActive, without a ghostPaths activeToys entry.
        const modernAnchor=board.exportState().elements[0].position;
        const modernTrails=board.applyRuntime({activeToys:[],
          ghostTrailActive:true,ghostTrails:{'ghost-peer':[
            {x:modernAnchor.xMm-20,y:modernAnchor.yMm},
            {x:modernAnchor.xMm-3,y:modernAnchor.yMm}]}});
        const modernBright=sample()>baseline+18;
        const modernInvalid=!board.applyRuntime({activeToys:[],
          ghostTrailActive:true,ghostTrails:{'ghost-peer':[
            {x:modernAnchor.xMm-20,y:modernAnchor.yMm},
            {x:Infinity,y:modernAnchor.yMm}]}});
        const modernPreserved=sample()>baseline+18;
        const stopped=board.applyRuntime({activeToys:[],
          ghostTrailActive:false,ghostTrails:{}})&&sample()<baseline+8;
        // A modern one-shot Event Zone is not in activeToys. Its ring
        // must still be visible and must disappear in the clearing frame.
        const ringX=Math.round(cx+15*ppm),ringY=Math.round(cy);
        const ringSample=()=>ctx.getImageData(ringX,ringY,1,1).data[0];
        const ringBaseline=ringSample();
        const modernZone=board.applyRuntime({activeToys:[],
          eventZoneCenter:{x:cx/ppm,y:cy/ppm},
          eventZoneRadiusMm:15,eventZoneProgress:.75,eventZoneDismiss:0});
        const zoneVisible=ringSample()>ringBaseline+18;
        // Modern paints the same 70% white ring in local and Remote views.
        // Check real Canvas coverage, not just the presence of a faint ring.
        const ringPixels=ctx.getImageData(ringX-1,ringY-1,3,3).data;
        let zoneSourceContrast=false;
        for(let p=0;p<ringPixels.length;p+=4)
          if(ringPixels[p]>135)zoneSourceContrast=true;
        const zoneCleared=board.applyRuntime({activeToys:[],
          eventZoneCenter:null,eventZoneRadiusMm:null,
          eventZoneProgress:null,eventZoneDismiss:0})&&
          ringSample()<ringBaseline+8;
        return {seeded:true,received,bright,invalid,survivesInvalid,
          hidden,revealed,modernTrails,modernBright,modernInvalid,
          modernPreserved,stopped,modernZone,zoneVisible,zoneSourceContrast,zoneCleared,
          persistentlyClean:board.exportState().elements.length===1};
      }finally{
        board.setRemotePaired(false);
      }
    });
    if(Object.values(ghostRemotePixels).some(value=>!value))
      throw Error('Chromium/WebKit Ghost Paths Remote pixel regression: '+
        JSON.stringify(ghostRemotePixels));
    // Hot Potato must really dim and light Canvas pixels, not only update a
    // menu label. All three upright pyramids remain saved and unaltered.
    const potatoPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const ctx=canvas.getContext('2d');
      const ppm=board.dimensions().pixelsPerMm;
      const y=canvas.height/ppm/2;
      const xs=[.23,.5,.77].map(f=>canvas.width/ppm*f);
      const elements=xs.map((x,i)=>({
        id:'potato-browser-'+i,kind:'pyramid',size:'small',pose:'upright',
        illumination:'full',headingDegrees:0,position:{xMm:x,yMm:y}
      }));
      board.setRemotePaired(false);
      if(!board.applyProposal({format:'lighthouse-board',version:4,title:'Hot Potato browser',
        underlay:'none',elements,structures:[]},'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const baseline=JSON.stringify(board.exportState());
      const brightness=id=>{
        const e=elements.find(element=>element.id===id);
        return ctx.getImageData(Math.round(e.position.xMm*ppm),
          Math.round(e.position.yMm*ppm),1,1).data[0];
      };
      const previousRandom=Math.random;
      const button=document.getElementById('hotPotato');
      try{
        Math.random=()=>0;
        button.click();
        const frame=board.localRuntimeState();
        const losers=elements.filter(e=>e.id!==frame.hotPotatoChoiceId&&
          e.id!==frame.hotPotatoPreviousId);
        const hot=brightness(frame.hotPotatoChoiceId);
        const previous=brightness(frame.hotPotatoPreviousId);
        const cold=losers.length?brightness(losers[0].id):255;
        document.getElementById('stopPotato').click();
        const restored=elements.every(e=>brightness(e.id)>170);
        return {seeded:true,active:frame.activeToys.includes('hotPotato'),
          hotBright:hot>170,previousDim:previous>30&&previous<130,
          coldDark:cold<25,restored,stopped:!
            board.localRuntimeState().activeToys.includes('hotPotato'),
          unchanged:baseline===JSON.stringify(board.exportState())};
      }finally{
        Math.random=previousRandom;
        if(board.localRuntimeState().activeToys.includes('hotPotato'))
          document.getElementById('stopPotato').click();
      }
    });
    if(Object.values(potatoPixels).some(value=>!value))
      throw Error('Chromium/WebKit Hot Potato Canvas regression: '+
        JSON.stringify(potatoPixels));
    // Verify actual Canvas stroke pixels in Chromium and Safari WebKit.
    const constellationPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const ctx=canvas.getContext('2d');
      const ppm=board.dimensions().pixelsPerMm;
      const coords=[[.18,.62],[.47,.81],[.82,.47]].map((p,i)=>({
        id:'const-browser-'+i,kind:'pyramid',size:'small',pose:'upright',
        position:{xMm:canvas.width/ppm*p[0],yMm:canvas.height/ppm*p[1]},
        illumination:'full',headingDegrees:0
      }));
      board.setRemotePaired(false);
      if(!board.applyProposal({format:'lighthouse-board',version:4,
        title:'Constellation browser',underlay:'none',elements:coords,
        structures:[]},'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const baseline=JSON.stringify(board.exportState());
      const button=document.getElementById('constellation');
      const previousRandom=Math.random;
      let on=false;
      try{
        Math.random=()=>0;
        button.click();on=true;
        const frame=board.localRuntimeState();
        const chosen=frame.constellationElementIds||[];
        if(chosen.length<2)return {seeded:true,selected:false};
        const a=coords.find(p=>p.id===chosen[0]).position;
        const c=coords.find(p=>p.id===chosen[1]).position;
        const x=Math.round((a.xMm+c.xMm)*ppm/2);
        const y=Math.round((a.yMm+c.yMm)*ppm/2);
        const lit=ctx.getImageData(x,y,1,1).data[0];
        button.click();on=false;
        const dark=ctx.getImageData(x,y,1,1).data[0];
        // A modern Controller sends only constellationElementIds, and does
        // not include the one-shot toy in activeToys.
        board.setRemotePaired(true,'display');
        const modernDraw=board.applyRuntime({activeToys:[],
          constellationElementIds:chosen});
        const modernLit=ctx.getImageData(x,y,1,1).data[0]>65;
        const modernReject=!board.applyRuntime({activeToys:[],
          constellationElementIds:[chosen[0],'unknown-constellation']});
        const modernPreserve=ctx.getImageData(x,y,1,1).data[0]>65;
        const modernClear=board.applyRuntime({activeToys:[],
          constellationElementIds:[]});
        const modernErased=ctx.getImageData(x,y,1,1).data[0]<15;
        board.setRemotePaired(false);
        return {seeded:true,selected:true,
          active:frame.activeToys.includes('constellationDraw'),
          actualStroke:lit>65,erased:dark<15,modernDraw,modernLit,
          modernReject,modernPreserve,modernClear,modernErased,
          noSaveMutation:baseline===JSON.stringify(board.exportState())};
      }finally{
        Math.random=previousRandom;
        if(on)button.click();
      }
    });
    if(Object.values(constellationPixels).some(value=>!value))
      throw Error('Chromium/WebKit Constellation Draw Canvas regression: '+
        JSON.stringify(constellationPixels));
    const ricochetPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const empty={format:'lighthouse-board',version:4,title:'Ricochet pixels',
        underlay:'none',elements:[],structures:[]};
      board.setRemotePaired(false);
      if(!board.applyProposal(empty,'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const canvas=document.getElementById('c');
      const ppm=board.dimensions().pixelsPerMm;
      const ctx=canvas.getContext('2d');
      const pixel=()=>ctx.getImageData(Math.round(2.25*ppm),
        Math.round(2.25*ppm),1,1).data[0];
      const baseline=JSON.stringify(board.exportState());
      const darkBefore=pixel();
      document.getElementById('cornerRicochet').click();
      const bright=pixel();
      const balls=board.cornerRicochetState();
      document.getElementById('stopRicochet').click();
      const darkAfter=pixel();
      return {seeded:true,fourBalls:balls.length===4,
        originalDark:darkBefore<15,actualCanvas:bright>170,
        restored:darkAfter<15,
        preserved:JSON.stringify(board.exportState())===baseline};
    });
    if(Object.values(ricochetPixels).some(value=>!value))
      throw Error('Chromium/WebKit Corner Ricochet real-pixel regression: '+
        JSON.stringify(ricochetPixels));
    // A moving projectile exposes the four fixed, subdued corner launchers.
    await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      board.applyProposal({format:'lighthouse-board',version:4,
        title:'Moving ricochets',underlay:'none',elements:[],structures:[]},'seed');
      document.getElementById('cornerRicochet').click();
    });
    await page.waitForTimeout(150);
    const ricochetVisual=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const ctx=canvas.getContext('2d');
      const marker=ctx.getImageData(7,7,1,1).data[0];
      const balls=board.cornerRicochetState();
      const moved=balls.length===4&&balls[0].xMm>6;
      const png=canvas.toDataURL('image/png');
      document.getElementById('stopRicochet').click();
      return {moved,marker:marker>=30&&marker<=95,
        cleared:ctx.getImageData(7,7,1,1).data[0]<15,
        stopped:board.cornerRicochetState().length===0,png};
    });
    const ricochetPng=ricochetVisual.png;
    delete ricochetVisual.png;
    if(Object.values(ricochetVisual).some(value=>!value))
      throw Error('Moving Corner Ricochet source geometry: '+
        JSON.stringify(ricochetVisual));
    const projectileAtlas=path.join(process.cwd(),'dilapidated-toy-atlas',name);
    fs.mkdirSync(projectileAtlas,{recursive:true});
    fs.writeFileSync(path.join(projectileAtlas,'corner-ricochet-moving.png'),
      Buffer.from(ricochetPng.split(',')[1],'base64'));

    // Real Canvas pixels and browser events, independent of Node's canvas mock.
    const gunPaint=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const fixture={format:'lighthouse-board',version:4,
        title:'Side Guns paint',underlay:'none',tableData:{},
        elements:[],structures:[]};
      board.setRemotePaired(false);
      if(!board.applyProposal(fixture,'seed'))return {seeded:false};
      const ctx=document.getElementById('c').getContext('2d');
      const pixel=()=>ctx.getImageData(18,18,1,1).data[0];
      const dark=pixel();
      document.getElementById('sideGuns').click();
      const lit=pixel();
      const before=board.sideGunState();
      const target=document.getElementById('gun0');
      target.dispatchEvent(new MouseEvent('mousedown',
        {clientX:38,clientY:38,bubbles:true}));
      window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
      const fired=board.sideGunState();
      const ball=pixel();
      const png=document.getElementById('c').toDataURL('image/png');
      document.getElementById('stopGuns').click();
      const darkAgain=pixel();
      // Test guns before Event Zone can paint across the gun center.
      // Verify actual black-to-white-to-black Canvas pixels.
      return {seeded:true,dark:dark<15,lit:lit>40,
        png,ammunition:before.ammo.every(n=>n===5),fired:fired.ammo[0]===4,
        oneShot:fired.shots.length===1,ball:ball>175,
        restored:darkAgain<15,
        noUnexpectedElements:board.exportState().elements.length===0,
        gunLayerHidden:document.getElementById('gunLayer').style.display==='none'};
    });
    const gunPng=gunPaint.png;
    delete gunPaint.png;
    if(Object.values(gunPaint).some(value=>!value))
      throw Error('Chromium/WebKit Side Guns pixel and pointer regression: '+
        JSON.stringify(gunPaint));
    const gunAtlas=path.join(process.cwd(),'dilapidated-toy-atlas',name);
    fs.mkdirSync(gunAtlas,{recursive:true});
    fs.writeFileSync(path.join(gunAtlas,'side-guns-fired.png'),
      Buffer.from(gunPng.split(',')[1],'base64'));
    await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const target={format:'lighthouse-board',version:4,
        title:'Side Guns impact',underlay:'none',tableData:{},
        elements:[{id:'hit-me',size:'small',pose:'upright',
          headingDegrees:0,illumination:'full',position:{xMm:20,yMm:20}}],
        structures:[]};
      board.applyProposal(target,'seed');
      document.getElementById('sideGuns').click();
      document.getElementById('gun0').dispatchEvent(
        new MouseEvent('mousedown',{clientX:38,clientY:38,bubbles:true}));
      window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
    });
    await page.waitForTimeout(650);
    const gunHit=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const removed=board.exportState().elements.length===0;
      document.getElementById('undo').click();
      const restored=board.exportState().elements.length===1;
      document.getElementById('stopGuns').click();
      return {removed,restored,
        stopped:board.sideGunState().shots.length===0};
    });
    if(Object.values(gunHit).some(value=>!value))
      throw Error('Chromium/WebKit Side Guns physical deletion/Undo regression: '+
        JSON.stringify(gunHit));
    // Modern peers send ricochets even when no persistent toy is active.
    // Verify actual Canvas pixels, visibility and immutable board data.
    const remoteProjectiles=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const fixture={format:'lighthouse-board',version:4,title:'Remote projectile pixels',
        underlay:'none',tableData:{},elements:[],structures:[]};
      board.setRemotePaired(false);
      if(!board.applyProposal(fixture,'seed'))return {seeded:false};
      const baseline=JSON.stringify(board.exportState());
      const ppm=board.dimensions().pixelsPerMm;
      const ctx=document.getElementById('c').getContext('2d');
      const pixel=()=>ctx.getImageData(Math.round(40*ppm),Math.round(45*ppm),1,1).data[0];
      const dark=pixel();
      board.setRemotePaired(true,'display');
      const frame={activeToys:[],projectiles:[{position:{x:40,y:45},
        velocity:{x:42,y:17},radiusMm:2.1,ricochet:true,edgeHits:1,escaping:false}],
        impacts:[{position:{x:48,y:40},lifeSeconds:.5}]};
      const applied=board.applyRuntime(frame);
      const bright=pixel();
      const mount=ctx.getImageData(7,7,1,1).data[0];
      // Modern ToyOverlayPainter draws a rim and two crossed diagonals.
      // Browser rasterizers can distribute a 1.3-pixel diagonal stroke
      // across adjacent pixels. Probe the whole 3x3 footprint, not a single
      // arbitrary pixel center, while independently checking both diagonals.
      const impactBrightness=(dx,dy)=>{
        const centerX=Math.round(48*ppm+dx),centerY=Math.round(40*ppm+dy);
        const pixels=ctx.getImageData(centerX-1,centerY-1,3,3).data;
        let brightest=0;
        for(let k=0;k<pixels.length;k+=4)
          brightest=Math.max(brightest,pixels[k]);
        return brightest;
      };
      const impactPixels={slash:impactBrightness(2,-2),
        backslash:impactBrightness(2,2),outside:impactBrightness(0,5)};
      const crossed=impactPixels.slash>40&&impactPixels.backslash>40;
      const png=document.getElementById('c').toDataURL('image/png');
      const hidden=board.applyControlCommand({
        command:'setDisplayShapesVisible',visible:false});
      const darkHidden=pixel();
      const shown=board.applyControlCommand({
        command:'setDisplayShapesVisible',visible:true});
      const brightAgain=pixel();
      const rejected=board.applyRuntime({activeToys:[],projectiles:[{
        ...frame.projectiles[0],position:{x:Infinity,y:45}}]})===false;
      const survived=pixel();
      const cleared=board.applyRuntime({activeToys:[]});
      const darkAgain=pixel();
      board.setRemotePaired(false);
      return {seeded:true,originalDark:dark<15,applied,visible:bright>90,
        remoteCornerLaunchers:mount>=30&&mount<=95,
        modernCrossedImpact:crossed,impactPixels,png,
        hidden,darkHidden:darkHidden<15,shown,shownAgain:brightAgain>90,
        rejected,retained:survived>90,cleared,erased:darkAgain<15,
        boardUnchanged:JSON.stringify(board.exportState())===baseline};
    });
    const projectilePng=remoteProjectiles.png;
    delete remoteProjectiles.png;
    // Preserve failure screenshots as well as passing results, so visual
    // inspection can distinguish a painter regression from a pixel-test issue.
    fs.mkdirSync(path.join(process.cwd(),'dilapidated-toy-atlas',name),
      {recursive:true});
    fs.writeFileSync(path.join(process.cwd(),'dilapidated-toy-atlas',name,
      'remote-ricochet-and-impact.png'),
      Buffer.from(projectilePng.split(',')[1],'base64'));
    if(Object.entries(remoteProjectiles).some(([key,value])=>
      key!=='impactPixels'&&!value))
      throw Error('Chromium/WebKit Remote projectile Canvas regression: '+
        JSON.stringify(remoteProjectiles));
    // Keep this lingering 12-second overlay last: its white ring can
    // cross Side Guns' (18,18) pixel after physical calibration.
    // Real Canvas verification of the Random Event Zone, not only a toy flag.
    // Deterministic random positions keep the ring away from test pyramids.
    const eventPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c');
      const context=canvas.getContext('2d');
      const button=document.getElementById('eventZone');
      const previousRandom=Math.random;
      const ppm=board.dimensions().pixelsPerMm;
      const pixel=(x,y)=>context.getImageData(Math.round(x),Math.round(y),1,1).data[0];
      let clicked=false;
      const baseline=JSON.stringify(board.exportState());
      try {
        Math.random=()=>0;
        const darkBefore=pixel(24*ppm,12*ppm);
        button.click();clicked=true;
        const frame=board.localRuntimeState();
        const radius=frame.eventZoneRadiusMm;
        const center=frame.eventZoneCenter;
        const brightRing=pixel((center.xMm+radius)*ppm,center.yMm*ppm);
        const untouched=baseline===JSON.stringify(board.exportState());
        const timed=frame.eventZoneProgress>=.995&&frame.eventZoneProgress<=1&&frame.eventZoneDismiss===0;
        return {active:frame.activeToys.includes('eventZone'),
          darkBefore:darkBefore<12,ringVisible:brightRing>90,
          physicallyBounded:radius>=6&&radius<=30&&
            center.xMm>=radius&&center.yMm>=radius,
          timed,untouched};
      }finally {
        Math.random=previousRandom;
      }
    });
    if(Object.values(eventPixels).some(value=>!value))
      throw Error('Chromium/WebKit Random Event Zone Canvas regression: '+
        JSON.stringify(eventPixels));
    // Two genuine browser pages sharing one origin: an older foreground tab
    // must never overwrite a board changed in another tab. Exercise WebKit's
    // real storage notification path and the deliberate Load reconciliation.
    await page.evaluate(()=>{
      localStorage.removeItem('dilapidated-lighthouse-v1');
      localStorage.removeItem('dilapidated-lighthouse-previous-v1');
    });
    await page.reload({waitUntil:'load'});
    await page.evaluate(()=>document.getElementById('add').click());
    const peerTab=await context.newPage();
    peerTab.on('pageerror',error=>result.errors.push(String(error.message)));
    try{
      await peerTab.setViewportSize(await page.viewportSize());
      await peerTab.goto(origin+'/board.html',{waitUntil:'load',timeout:30000});
      // Startup normalization on the new page may have persisted the physical
      // origin. Adopt that baseline before beginning the concurrent edits.
      await page.evaluate(()=>document.getElementById('load').click());
      const rename=async(tab,title)=>tab.evaluate(name=>{
        const original=window.prompt;
        try{
          window.prompt=()=>name;
          document.getElementById('renameBoard').click();
        }finally{window.prompt=original;}
      },title);
      await rename(page,'FIRST TAB SHARED');
      await peerTab.waitForFunction(()=>/Another tab changed/.test(
        document.getElementById('saveWarning').textContent),null,{timeout:4000});
      const beforePeer=await peerTab.evaluate(()=>({
        notice:document.getElementById('saveWarning').textContent,
        locallyVisible:window.DilapidatedRemoteBoard.exportState().title
      }));
      if(!/Another tab changed/.test(beforePeer.notice)||
        beforePeer.locallyVisible==='FIRST TAB SHARED')
        throw Error('Real cross-tab change was not announced while preserving stale tab');
      const previousCopy=await page.evaluate(()=>
        localStorage.getItem('dilapidated-lighthouse-previous-v1'));
      await rename(peerTab,'SECOND TAB UNSAVED');
      const blocked=await peerTab.evaluate(()=>({
        shared:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).title,
        local:window.DilapidatedRemoteBoard.exportState().title,
        notice:document.getElementById('saveWarning').textContent,
        recovery:localStorage.getItem('dilapidated-lighthouse-previous-v1')
      }));
      if(blocked.shared!=='FIRST TAB SHARED'||blocked.local!=='SECOND TAB UNSAVED'||
         blocked.recovery!==previousCopy||!/Another tab changed/.test(blocked.notice))
        throw Error('WebKit/Chromium shared autosave was overwritten: '+JSON.stringify(blocked));
      await peerTab.evaluate(()=>document.getElementById('load').click());
      const reconciled=await peerTab.evaluate(()=>({
        visible:window.DilapidatedRemoteBoard.exportState().title,
        warning:document.getElementById('saveWarning').style.display
      }));
      if(reconciled.visible!=='FIRST TAB SHARED'||reconciled.warning!=='none')
        throw Error('Explicit cross-tab reconciliation failed: '+JSON.stringify(reconciled));
      await rename(peerTab,'SECOND TAB RECONCILED');
      // Check the writer first. Safari WebKit can deliver cross-tab storage
      // updates a little later than the originating tab's synchronous write.
      // Never treat propagation lag as a failed save, but still require
      // convergence on the first tab before accepting the regression.
      const writer=await peerTab.evaluate(()=>({
        shared:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).title,
        visible:window.DilapidatedRemoteBoard.exportState().title,
        warning:document.getElementById('saveWarning').textContent
      }));
      if(writer.shared!=='SECOND TAB RECONCILED')
        throw Error('Normal autosave did not resume in writer: '+JSON.stringify(writer));
      try{
        await page.waitForFunction(()=>{
          const raw=localStorage.getItem('dilapidated-lighthouse-v1');
          return raw&&JSON.parse(raw).title==='SECOND TAB RECONCILED';
        },null,{timeout:5000});
      }catch(error){
        const reader=await page.evaluate(()=>({
          shared:JSON.parse(localStorage.getItem('dilapidated-lighthouse-v1')).title,
          visible:window.DilapidatedRemoteBoard.exportState().title,
          warning:document.getElementById('saveWarning').textContent
        }));
        throw Error('Shared autosave did not converge across tabs: '+
          JSON.stringify({writer,reader,cause:String(error.message)}));
      }
    }finally{await peerTab.close();}
    // Exercise real Chromium/WebKit localStorage while simulating another tab
    // writing precisely during each synchronous confirmation. This checks
    // browser-specific storage semantics without depending on modal timing.
    const namedConflict=await page.evaluate(()=>{
      const dirKey='dilapidated-named-boards-v1';
      const damageKey='dilapidated-named-boards-damaged-v1';
      const originalDir=localStorage.getItem(dirKey);
      const originalDamage=localStorage.getItem(damageKey);
      const originalPrompt=window.prompt;
      const originalConfirm=window.confirm;
      const raw=localStorage.getItem('dilapidated-lighthouse-v1')||'{"shapes":[]}';
      const initial=JSON.stringify({Alpha:raw});
      const peer=JSON.stringify({Alpha:raw,Beta:raw});
      try{
        window.prompt=()=> 'Alpha';
        localStorage.setItem(dirKey,initial);
        window.confirm=()=>{localStorage.setItem(dirKey,peer);return true;};
        document.getElementById('saveNamed').click();
        const save={raw:localStorage.getItem(dirKey),notice:document.getElementById('namedStatus').textContent};
        localStorage.setItem(dirKey,initial);
        document.getElementById('deleteNamed').click();
        const del={raw:localStorage.getItem(dirKey),notice:document.getElementById('namedStatus').textContent};
        // Earlier browser recovery coverage deliberately left a damaged
        // archive. Isolate this race without disturbing that recoverable
        // evidence once the test completes.
        localStorage.removeItem(damageKey);
        localStorage.setItem(dirKey,'{"truncated":');
        document.getElementById('archiveDamagedNamed').click();
        const archive={raw:localStorage.getItem(dirKey),notice:document.getElementById('namedStatus').textContent,damaged:localStorage.getItem(damageKey)};
        return {save,del,archive,peer,originalDamage};
      }finally{
        window.prompt=originalPrompt;
        window.confirm=originalConfirm;
        if(originalDir===null)localStorage.removeItem(dirKey);
        else localStorage.setItem(dirKey,originalDir);
        if(originalDamage===null)localStorage.removeItem(damageKey);
        else localStorage.setItem(damageKey,originalDamage);
      }
    });
    if(namedConflict.save.raw!==namedConflict.peer||
       namedConflict.del.raw!==namedConflict.peer||
       namedConflict.archive.raw!==namedConflict.peer||
       namedConflict.archive.damaged!==null||
       !/Another tab changed/.test(namedConflict.save.notice)||
       !/Another tab changed/.test(namedConflict.del.notice)||
       !/Another tab changed/.test(namedConflict.archive.notice))
      throw Error('Chromium/WebKit named-board catalog race: '+JSON.stringify(namedConflict));
    // Compare actual Canvas output in Chromium and WebKit, rather than
    // declaring sharp-tip parity from a button label or a source inspection.
    const tipVisual=await page.evaluate(()=>{
      const oldConfirm=window.confirm;
      try{
        window.confirm=()=>true;
        if(window.DilapidatedRemoteBoard&&window.DilapidatedRemoteBoard.setRemotePaired)
          window.DilapidatedRemoteBoard.setRemotePaired(false);
        document.getElementById('clear').click();
        document.getElementById('resetView').click();
        document.getElementById('add').click();
        document.getElementById('flat').click();
        if(/:\s*on$/.test(document.getElementById('sharpTips').textContent))
          document.getElementById('sharpTips').click();
        const canvas=document.getElementById('c');
        const before=canvas.toDataURL('image/png');
        const previous=document.getElementById('sharpTips').textContent;
        document.getElementById('sharpTips').click();
        const after=canvas.toDataURL('image/png');
        return {
          pixelChange:before!==after,
          oldLabel:previous,
          label:document.getElementById('sharpTips').textContent,
          preference:localStorage.getItem('dilapidated-sharp-tips-v1'),
          exported:window.DilapidatedRemoteBoard.exportState().tableData.sharpTriangleTips
        };
      }finally{window.confirm=oldConfirm;}
    });
    if(!tipVisual.pixelChange||!/:\s*off$/.test(tipVisual.oldLabel)||
       !/:\s*on$/.test(tipVisual.label)||tipVisual.preference!=='true'||
       tipVisual.exported!==true)
      throw Error('Sharp-tip setting did not change real Canvas pixels and portable metadata: '+
        JSON.stringify(tipVisual));
    // A selected flat pyramid occupies a triangle, not its enclosing box.
    // Sample a former bright top-corner halo pixel on real Canvas, far from
    // the triangle apex. This catches a spurious rectangular selection frame
    // that element serialization and button-based checks cannot detect.
    const triangleSelectionPixels=await page.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const element=board.exportState().elements[0];
      const canvas=document.getElementById('c');
      const g=canvas.getContext('2d');
      const ppm=board.dimensions().pixelsPerMm;
      const x=element.position.xMm*ppm;
      const y=element.position.yMm*ppm;
      const half=14.2875*ppm/2;
      const length=25.4*ppm;
      const peak=(px,py)=>{
        let brightness=0;
        for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
          const q=g.getImageData(Math.round(px+dx),Math.round(py+dy),1,1).data;
          brightness=Math.max(brightness,q[0]);
        }
        return brightness;
      };
      return {kind:element.kind,pose:element.pose,
        selected:board.selectedId()===element.id,
        halo:peak(x+half*.7,y-length/2-3),
        center:peak(x,y+length*.25)};
    });
    if(triangleSelectionPixels.pose!=='flat'||!triangleSelectionPixels.selected||
       triangleSelectionPixels.halo>16||triangleSelectionPixels.center<180)
      throw Error('Selected flat triangle rendered a false rectangular halo: '+
        JSON.stringify(triangleSelectionPixels));
    // Exercise the real select/list controls, escaping and direct management
    // in both browsers. Preserve existing named-board data after the test.
    const libraryBrowser=await page.evaluate(()=>{
      const key='dilapidated-named-boards-v1';
      const original=localStorage.getItem(key);
      const oldPrompt=window.prompt,oldConfirm=window.confirm;
      const name='Board & <script>';
      const renamed='Board & <renamed>';
      const duplicate='Board duplicate';
      const data=localStorage.getItem('dilapidated-lighthouse-v1');
      try{
        window.confirm=()=>true;
        localStorage.setItem(key,JSON.stringify({[name]:data}));
        document.getElementById('namedRefresh').click();
        const picker=document.getElementById('namedPicker');
        const initialNames=Array.from(picker.options).map(option=>option.textContent);
        const safeMarkup=!picker.innerHTML.includes('<script>');
        document.getElementById('namedFilter').value='not-present';
        document.getElementById('namedFilter').dispatchEvent(new Event('input',{bubbles:true}));
        const filtered=Array.from(picker.options).map(option=>option.textContent);
        document.getElementById('namedFilter').value='';
        document.getElementById('namedFilter').dispatchEvent(new Event('input',{bubbles:true}));
        picker.value=name;
        window.prompt=()=>renamed;
        document.getElementById('renameSaved').click();
        const afterRename=JSON.parse(localStorage.getItem(key));
        picker.value=renamed;
        window.prompt=()=>duplicate;
        document.getElementById('duplicateSaved').click();
        const afterDuplicate=JSON.parse(localStorage.getItem(key));
        picker.value=duplicate;
        document.getElementById('deleteNamed').click();
        const afterDelete=JSON.parse(localStorage.getItem(key));
        return {initialNames,safeMarkup,filtered,renamed:!!afterRename[renamed],
          originalGone:!afterRename[name],duplicated:!!afterDuplicate[duplicate],
          deleted:!afterDelete[duplicate],preserved:!!afterDelete[renamed]};
      }finally{
        window.prompt=oldPrompt;window.confirm=oldConfirm;
        if(original===null)localStorage.removeItem(key);
        else localStorage.setItem(key,original);
        document.getElementById('namedRefresh').click();
      }
    });
    if(!libraryBrowser.initialNames.includes('Board & <script>')||
       !libraryBrowser.safeMarkup||libraryBrowser.filtered.length!==1||
       !libraryBrowser.renamed||!libraryBrowser.originalGone||
       !libraryBrowser.duplicated||!libraryBrowser.deleted||!libraryBrowser.preserved)
      throw Error('Saved-board browser interaction or escaping failed: '+
        JSON.stringify(libraryBrowser));
    // Real WebKit/Chromium language switch, search, persistence and editing.
    // These strings come from modern Lighthouse's own translation catalogs.
    const languageFlow=await page.evaluate(()=>{
      const lang=window.DilapidatedLanguage;
      const picker=document.getElementById('lhLanguage');
      if(!lang||!picker)return {missing:true};
      const originalCount=window.DilapidatedRemoteBoard.exportState().elements.length;
      const select=code=>{picker.value=code;
        picker.dispatchEvent(new Event('change',{bubbles:true}));};
      const find=document.getElementById('lhMenuSearch');
      const lookup=word=>{find.value=word;
        find.dispatchEvent(new Event('input',{bubbles:true}));
        return document.getElementById('save').className.indexOf('lhSearchHidden')<0;};
      select('es');
      const spanish=lang.get()==='es'&&
        document.getElementById('lhJump-file').textContent==='Archivo'&&
        document.getElementById('save').textContent==='Guardar';
      const spanishSearch=lookup('Guardar');
      const englishSearch=lookup('Save');
      find.value='';find.dispatchEvent(new Event('input',{bubbles:true}));
      document.getElementById('add').click();
      const editing=window.DilapidatedRemoteBoard.exportState().elements.length===originalCount+1;
      document.getElementById('undo').click();
      const undo=window.DilapidatedRemoteBoard.exportState().elements.length===originalCount;
      select('ja');
      const japanese=lang.get()==='ja'&&document.getElementById('save').textContent==='保存';
      select('de');
      const german=lang.get()==='de'&&document.getElementById('lhJump-file').textContent==='Datei';
      let allTen=true;
      for(const code of ['en','es','ja','de','fr','nl','pt','zh','it','tok']){
        select(code);
        const title=document.getElementById('lhJump-file');
        if(lang.get()!==code||title.textContent!==lang.translate('File')||
           title.getAttribute('lang')!==code)allTen=false;
      }
      select('es');
      return {spanish,spanishSearch,englishSearch,editing,undo,japanese,german,allTen,
        stored:localStorage.getItem('dilapidated-language-v1')};
    });
    if(languageFlow.missing||Object.values(languageFlow).some(value=>value===false)||
       languageFlow.stored!=='es')
      throw Error('Historical board language navigation regression: '+
        JSON.stringify(languageFlow));
    await page.reload({waitUntil:'load'});
    const languageReload=await page.evaluate(()=>({
      selected:document.getElementById('lhLanguage').value,
      file:document.getElementById('lhJump-file').textContent,
      label:document.getElementById('save').textContent,
      board:window.DilapidatedRemoteBoard.exportState().format==='lighthouse-board'
    }));
    if(languageReload.selected!=='es'||languageReload.file!=='Archivo'||
       languageReload.label!=='Guardar'||!languageReload.board)
      throw Error('Language preference did not survive browser reload: '+
        JSON.stringify(languageReload));
    await page.evaluate(()=>window.DilapidatedLanguage.set('en'));
    if(await page.locator('#save').textContent()!=='Save')
      throw Error('Switching to English did not restore the original command');
    // Inspect actual rendered pixels, not just mocked Canvas commands.
    // One modern grid boundary should have the same brightness at the board
    // edge and in its interior; checker shading should remain translucent.
    await page.setViewportSize({width:414,height:896});
    const rectGridPixels=await page.evaluate(()=>{
      const ppm=document.getElementById('ppm');
      ppm.value='4';ppm.dispatchEvent(new Event('change',{bubbles:true}));
      const board=window.DilapidatedRemoteBoard;
      board.applyProposal({format:'lighthouse-board',version:4,
        title:'Browser grid pixel comparison',underlay:'grid3x3',
        tableData:{checkerUnderlays:false},elements:[],structures:[]},'seed');
      document.getElementById('resetView').click();
      if(board.exportState().tableData.checkerUnderlays)
        document.getElementById('checkerUnderlays').click();
      // The 3x3 board has 108-pixel cells centered at (207,448):
      // outer border x=45; inner x=153,261; right border x=369.
      const canvas=document.getElementById('c');
      const ctx=canvas.getContext('2d');
      const pixel=(x,y)=>ctx.getImageData(x,y,1,1).data[0];
      const vertical=x=>Math.max(...[-2,-1,0,1,2].map(dx=>pixel(x+dx,340)));
      const outside=vertical(45),inside=vertical(153),right=vertical(369);
      // Top row, middle cell is shaded; left cell is not.
      document.getElementById('checkerUnderlays').click();
      const shade=pixel(207,340),unshaded=pixel(99,340);
      const saved=board.exportState();
      board.applyProposal({format:'lighthouse-board',version:4,
        title:'Infinite checker parity',underlay:'infiniteSquare',
        tableData:{checkerUnderlays:true},elements:[],structures:[]},'seed');
      document.getElementById('resetView').click();
      const infiniteCenter=pixel(207,448),infiniteNeighbor=pixel(315,448);
      return {outside,inside,right,shade,unshaded,underlay:saved.underlay,
        infiniteCenter,infiniteNeighbor};
    });
    if(rectGridPixels.underlay!=='grid3x3'||
       Math.abs(rectGridPixels.outside-rectGridPixels.inside)>13||
       Math.abs(rectGridPixels.right-rectGridPixels.inside)>13||
       rectGridPixels.shade<rectGridPixels.unshaded+12||
       rectGridPixels.infiniteCenter<rectGridPixels.infiniteNeighbor+12)
      throw Error('Real Canvas grid boundaries/shading differ from modern geometry: '+
        JSON.stringify(rectGridPixels));
    // Complete modern BoardUnderlay catalog: actual Canvas readback for
    // every supported illustration or lattice, not just labels/command mocks.
    // Leave qualitative side-by-side judgment open until an atlas is reviewed.
    // Use a clean browser session for the visual atlas. This prevents
    // previous toy/Remote interaction tests from contaminating the Canvas
    // and tests exactly what a newly opened lightweight board displays.
    const atlasContext=await browser.newContext({
      viewport:{width:414,height:896},deviceScaleFactor:2,
      isMobile:true,hasTouch:true});
    const atlasPage=await atlasContext.newPage();
    atlasPage.on('pageerror',error=>result.errors.push(String(error.message)));
    const atlasResponse=await atlasPage.goto(origin+'/board.html',
      {waitUntil:'load',timeout:30000});
    if(!atlasResponse||atlasResponse.status()!==200)
      throw Error('Fresh visual atlas board failed to load');
    const underlayCatalogPixels=await atlasPage.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
      const input=document.getElementById('ppm'),savedPpm=input.value;
      const names=[
        'grid3x3','grid3x4','grid4x4','grid5x5','grid5x6',
        'martianChessHalf','martianChess2','chess8x8','infiniteSquare',
        'infiniteHex','volcano','wheel','launchpad23','twinWin',
        'looneyLudo1','looneyLudo4','lunarInvaders1','lunarInvaders2',
        'petalBattle','sandships','martianBackgammon','worldWar5'];
      const counts={},corners={},states={},seed=name=>board.applyProposal({
        format:'lighthouse-board',version:4,title:'Underlay catalog pixel audit',
        underlay:name,tableData:{checkerUnderlays:false},
        elements:[],structures:[]},'seed');
      const illumination=()=>{
        const w=canvas.width,h=canvas.height;
        const pixels=ctx.getImageData(0,0,w,h).data;
        let lit=0;
        // Rectangular grid strokes are subpixel-thin (min .7px). A 2px
        // stride can miss them entirely in WebKit despite visible Canvas
        // output. Visit every pixel and use a low positive-luminance
        // threshold; detailed art-specific brightness checks run above.
        for(let y=Math.floor(h*.25);y<Math.ceil(h*.75);y++)
          for(let x=Math.floor(w*.10);x<Math.ceil(w*.90);x++)
            if(pixels[(y*w+x)*4]>12)lit++;
        return lit;
      };
      try{
        input.value='2';input.dispatchEvent(new Event('change',{bubbles:true}));
        document.getElementById('resetView').click();
        if(!seed('none'))return {error:'empty seed rejected'};
        const baseline=illumination();
        for(const name of names){
          if(!seed(name))return {error:'seed rejected: '+name};
          const documentState=board.exportState();
          if(documentState.underlay!==name)
            return {error:'underlay changed on export: '+name};
          counts[name]=illumination()-baseline;
          // A white/gray board with retained old drawings can satisfy a
          // naive "visible pixels" test. Modern Lighthouse begins on black.
          // Sample several physically empty regions outside the underlay,
          // and save Canvas state so a WebKit regression is diagnosable.
          const w=canvas.width,h=canvas.height;
          const outside=[[.08,.12],[.91,.14],[.07,.85],[.91,.87]];
          corners[name]=Math.min(...outside.map(([rx,ry])=>
            ctx.getImageData(Math.round(rx*w),Math.round(ry*h),1,1).data[0]));
          states[name]={alpha:ctx.globalAlpha,
            composite:ctx.globalCompositeOperation};
        }
        return {counts,baseline,corners,states};
      }finally{
        input.value=savedPpm;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      }
    });
    if(underlayCatalogPixels.error||
      Object.keys(underlayCatalogPixels.counts||{}).length!==22||
      Object.entries(underlayCatalogPixels.counts||{}).some(([,lit])=>lit<40)||
      Object.entries(underlayCatalogPixels.corners||{}).some(([,red])=>red>16)||
      Object.entries(underlayCatalogPixels.states||{}).some(([,state])=>
        state.alpha!==1||state.composite!=='source-over'))
      throw Error('Real Chromium/WebKit underlay catalog has bad pixel coverage or nonblack background: '+
        JSON.stringify(underlayCatalogPixels));
    result.underlayCatalogPixels=underlayCatalogPixels.counts;
    // The catalog's positive pixel count previously missed a serious
    // modern-ID mismatch: Martian Chess 4x4 and 4x8 silently painted an
    // infinite grid. Compare exact modern BoardUnderlay.columns/rows
    // boundaries with Canvas pixels, including physical empty margins.
    const martianFinite=await atlasPage.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard;
      const input=document.getElementById('ppm');
      input.value='2';input.dispatchEvent(new Event('change',{bubbles:true}));
      document.getElementById('resetView').click();
      const ctx=document.getElementById('c').getContext('2d');
      const sample=(x,y)=>{
        let bright=0;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
          bright=Math.max(bright,ctx.getImageData(x+dx,y+dy,1,1).data[0]);
        return bright;
      };
      const result={};
      for(const item of [
        {name:'martianChessHalf',width:4,height:4},
        {name:'martianChess2',width:4,height:8}
      ]){
        if(!board.applyProposal({format:'lighthouse-board',version:4,
          title:'Finite Martian Chess geometry',underlay:item.name,
          tableData:{checkerUnderlays:false},elements:[],structures:[]},'seed'))
          return {error:'Unable to stage '+item.name};
        // viewport 414x896, 2px/mm, 27mm/cell:
        // x = 99..315 for both, y=340..556 / 232..664.
        const left=207-item.width*27,top=448-item.height*27;
        result[item.name]={outer:sample(left,448),
          inside:sample(207,top),outsideLeft:sample(72,448),
          outsideBottom:sample(207,720)};
      }
      return result;
    });
    if(martianFinite.error||
      Object.values(martianFinite).some(p=>p.outer<25||p.inside<25||
        p.outsideLeft>12||p.outsideBottom>12))
      throw Error('Finite modern Martian Chess geometry failed in real browser: '+
        JSON.stringify(martianFinite));
    result.martianFinitePixels=martianFinite;
    // Preserve genuine Canvas screenshots of the entire modern catalog.
    // Artifact images can be reviewed against source Flutter references;
    // passing pixel checks alone never establishes qualitative equivalence.
    const atlasDirectory=path.join(process.cwd(),'dilapidated-underlay-atlas',name);
    fs.mkdirSync(atlasDirectory,{recursive:true});
    for(const underlay of Object.keys(underlayCatalogPixels.counts)){
      const accepted=await atlasPage.evaluate(underlay=>{
        const input=document.getElementById('ppm');
        input.value='2';input.dispatchEvent(new Event('change',{bubbles:true}));
        document.getElementById('resetView').click();
        return window.DilapidatedRemoteBoard.applyProposal({
          format:'lighthouse-board',version:4,title:'Underlay visual atlas',
          underlay,tableData:{checkerUnderlays:false},elements:[],structures:[]},'seed');
      },underlay);
      if(!accepted)throw Error('Cannot stage visual atlas underlay '+underlay);
      const outside=await atlasPage.evaluate(()=>{
        const c=document.getElementById('c'),ctx=c.getContext('2d');
        return Math.min(...[[.08,.12],[.91,.14],[.07,.85],[.91,.87]]
          .map(([x,y])=>ctx.getImageData(
            Math.round(c.width*x),Math.round(c.height*y),1,1).data[0]));
      });
      if(outside>16)
        throw Error('Visible atlas has pale background or stale drawings on '+
          underlay+': '+outside);
      const imagePath=path.join(atlasDirectory,underlay+'.png');
      await atlasPage.locator('#c').screenshot({path:imagePath,scale:'css'});
      if(fs.statSync(imagePath).size<250)
        throw Error('Empty screenshot for '+underlay);
      // A calibrated 2px/mm portrait viewport crops Wheel (254mm across)
      // and other broad illustrations. Preserve that real viewport result
      // above, then capture a second full-board 1px/mm view so qualitative
      // modern-versus-lightweight comparison can assess *whole* topology.
      const fitted=await atlasPage.evaluate(name=>{
        const input=document.getElementById('ppm');
        input.value='1';input.dispatchEvent(new Event('change',{bubbles:true}));
        document.getElementById('resetView').click();
        const ok=window.DilapidatedRemoteBoard.applyProposal({
          format:'lighthouse-board',version:4,title:'Full-underlay visual atlas',
          underlay:name,tableData:{checkerUnderlays:false},
          elements:[],structures:[]},'seed');
        return ok&&window.DilapidatedRemoteBoard.exportState().underlay===name;
      },underlay);
      if(!fitted)throw Error('Failed to fit visual atlas underlay '+underlay);
      const fitPath=path.join(atlasDirectory,underlay+'-fit.png');
      await atlasPage.locator('#c').screenshot({path:fitPath,scale:'css'});
      if(fs.statSync(fitPath).size<250)
        throw Error('Empty full-board screenshot for '+underlay);
    }
    result.visualAtlasCount=Object.keys(underlayCatalogPixels.counts).length;
    result.visualAtlasImages=result.visualAtlasCount*2;
    // Compare real physical-piece lighting on the same Canvas as the
    // independently generated modern Flutter painter fixtures.
    const pieceManifest=JSON.parse(fs.readFileSync(
      path.join(process.cwd(),'modern-piece-atlas','manifest.json'),'utf8'));
    if(pieceManifest.length!==8)
      throw Error('Incomplete genuine modern piece fixture matrix');
    const pieceFolder=path.join(process.cwd(),'dilapidated-piece-atlas',name);
    fs.mkdirSync(pieceFolder,{recursive:true});
    for(const fixture of pieceManifest){
      const accepted=await atlasPage.evaluate(board=>{
        const input=document.getElementById('ppm');
        input.value='2';
        input.dispatchEvent(new Event('change',{bubbles:true}));
        document.getElementById('resetView').click();
        const result=window.DilapidatedRemoteBoard.applyProposal(board,'seed');
        return result&&
          window.DilapidatedRemoteBoard.exportState().elements.length===
          board.elements.length;
      },fixture.board);
      if(!accepted)throw Error('Real browser rejected modern scene '+fixture.name);
      const target=path.join(pieceFolder,fixture.file);
      await atlasPage.locator('#c').screenshot({path:target,scale:'css'});
      if(fs.statSync(target).size<250)
        throw Error('Missing visible piece scene pixels: '+fixture.name);
    }
    result.pieceAppearanceScenes=pieceManifest.length;

    // The genuine Flutter BoardPainter + ToyOverlayPainter scenes are
    // generated by toy_reference_atlas_test.dart, not reverse-engineered
    // into this browser test. Capture exact, isolated read-only frames in
    // both real browser engines for the subsequent pixel comparison.
    const modernToyFixture=JSON.parse(fs.readFileSync(
      path.join(process.cwd(),'modern-toy-atlas','manifest.json'),'utf8'));
    if(modernToyFixture.length!==16)
      throw Error('Incomplete modern-source toy painting references');
    const toyReferenceFolder=path.join(process.cwd(),'dilapidated-toy-atlas',
      name,'modern-source');
    fs.mkdirSync(toyReferenceFolder,{recursive:true});
    for(const fixture of modernToyFixture){
      const accepted=await atlasPage.evaluate(({board:seed,runtime})=>{
        const api=window.DilapidatedRemoteBoard;
        api.setRemotePaired(false);
        api.clearRemoteRuntime();
        const input=document.getElementById('ppm');
        input.value='2';
        input.dispatchEvent(new Event('change',{bubbles:true}));
        document.getElementById('resetView').click();
        if(!api.applyProposal(seed,'seed'))return {seed:false};
        const before=JSON.stringify(api.exportState());
        api.setRemotePaired(true,'display',false);
        if(!api.applyRuntime(runtime))return {seed:true,runtime:false};
        return {seed:true,runtime:true,
          unchanged:JSON.stringify(api.exportState())===before,
          png:document.getElementById('c').toDataURL('image/png')};
      },fixture);
      if(!accepted.seed||!accepted.runtime||!accepted.unchanged)
        throw Error('Modern source toy frame was not accepted without a board write: '+
          fixture.name+' '+JSON.stringify(accepted));
      const target=path.join(toyReferenceFolder,fixture.file);
      // Read Canvas synchronously with the applied frame. A delayed
      // screenshot would otherwise capture a later Radar/toy clock tick.
      if(!accepted.png||!accepted.png.startsWith('data:image/png;base64,'))
        throw Error('Missing real Canvas PNG from '+fixture.name);
      fs.writeFileSync(target,Buffer.from(accepted.png.split(',')[1],'base64'));
      if(fs.statSync(target).size<250)
        throw Error('Missing real Canvas source-scene pixels: '+fixture.name);
    }
    result.modernSourceToyFrames=modernToyFixture.length;
    await atlasContext.close();


    // SOURCE-COMPARATIVE TOY ACCEPTANCE: modern _paintElementOpacities
    // overrides other lighting in a nest and derives the phase from the
    // *sender's* toyClock / 0.58, never the receiver's join time. Exercise
    // a late-joining Display with a real Flutter-shaped runtime frame and
    // prove that its Canvas advances without another incoming message.
    const sourceToys=fs.readFileSync(
      path.resolve(__dirname,'../../lib/ui/board_screen.dart'),'utf8');
    if(!sourceToys.includes('((_toyClock / 0.58).floor()) % 3')||
       !sourceToys.includes('result[id] = element.size == wanted ? 1.0 : 0.025;'))
      throw Error('Modern Nest Cycle source contract changed; update reference');
    // Use a fresh browser profile: prior tests deliberately mutate Canvas
    // and storage. Their state must not contaminate this exact-frame test.
    const nestContext=await browser.newContext({viewport:{width:414,height:896},
      deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const nestPage=await nestContext.newPage();
    await nestPage.goto(origin+'/board.html',{waitUntil:'load'});
    const modernNest=await nestPage.evaluate(async()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),
        ctx=canvas.getContext('2d');
      board.setRemotePaired(false);
      board.clearRemoteRuntime();
      const ppm=board.dimensions().pixelsPerMm,
        x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      const shape=(id,size,px,illumination='wall')=>({
        id,kind:'pyramid',size,pose:'upright',headingDegrees:0,
        illumination,position:{xMm:px/ppm,yMm:y/ppm}
      });
      const seed={format:'lighthouse-board',version:4,
        title:'Modern Flutter Nest Cycle source clock',underlay:'none',
        elements:[shape('modern-nest-l','large',x),
          shape('modern-nest-m','medium',x),shape('modern-nest-s','small',x),
          shape('modern-free','small',x+110,'full')],
        structures:[{id:'source-nest',kind:'nest',
          memberIds:['modern-nest-l','modern-nest-m','modern-nest-s']}]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const original=JSON.stringify(board.exportState()),
        sample=(px)=>ctx.getImageData(Math.round(px),y,1,1).data[0],
        rings=()=>[11,8.3,5.5].map(mm=>sample(x+mm*ppm)>145),
        equal=(actual,wanted)=>JSON.stringify(actual)===JSON.stringify(wanted);
      const DateNow=Date.now;
      let now=DateNow();
      try{
        Date.now=()=>now;
        board.setRemotePaired(true,'display',false);
        const beforeFree=sample(x+110);
        const received=board.applyRuntime({activeToys:['nestCycle'],
          toyClock:1.2,effectOpacities:{
            'modern-nest-l':.1,'modern-nest-m':.1,
            'modern-nest-s':.1,'modern-free':.1}});
        const small=equal(rings(),[false,false,true]);
        const freeAfter=sample(x+110);
        // Modern effectOpacities sends 0.1; an opaque white pyramid should
        // paint at about 26/255. Relative comparison to the prior pixel can
        // be contaminated by an earlier toy's transient brightness.
        const freeDimmed=freeAfter>=12&&freeAfter<=45;
        const lateJoinPng=canvas.toDataURL('image/png');
        now+=600;
        await new Promise(resolve=>setTimeout(resolve,175));
        const large=equal(rings(),[true,false,false]);
        const advancedPng=canvas.toDataURL('image/png');
        const cleared=board.applyRuntime({activeToys:[]});
        const restored=equal(rings(),[true,true,true]);
        const untouched=JSON.stringify(board.exportState())===original;
        return {seeded:true,received,small,large,freeDimmed,
          cleared,restored,untouched,lateJoinPng,advancedPng};
      }finally{
        Date.now=DateNow;board.setRemotePaired(false);
      }
    });
    const nestAtlas=path.join(process.cwd(),'dilapidated-toy-atlas',
      name,'source-lifecycle');
    fs.mkdirSync(nestAtlas,{recursive:true});
    for(const [field,fileName] of [
      ['lateJoinPng','remote-nest-sender-clock-1.2.png'],
      ['advancedPng','remote-nest-no-new-packet-1.8.png']]){
      if(!modernNest[field]||!modernNest[field].startsWith('data:image/png;base64,'))
        throw Error('Missing real '+name+' Nest Cycle reference capture');
      fs.writeFileSync(path.join(nestAtlas,fileName),
        Buffer.from(modernNest[field].split(',')[1],'base64'));
      delete modernNest[field];
    }
    if(Object.values(modernNest).some(value=>!value))
      throw Error('Modern source-clock Nest Cycle parity: '+
        JSON.stringify(modernNest));
    result.modernNestSourceClock=modernNest;
    await nestContext.close();

    // Entropy Delete is deliberately NOT a Remote visual toy: modern source
    // waits 30 seconds, fades over 25 x 45 ms frames, deletes one element,
    // and permits one Undo. Test genuine pixels and DOM behavior, not only
    // a fake-Canvas Node clock or a status-string activation check.
    if(!sourceToys.includes('const Duration(seconds: 30)')||
       !sourceToys.includes('for (var frame = 0; frame <= 24; frame += 1)')||
       !sourceToys.includes('const Duration(milliseconds: 45)'))
      throw Error('Modern Entropy Delete source timing changed');
    const entropyContext=await browser.newContext({viewport:{width:414,height:896},
      deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const entropyPage=await entropyContext.newPage();
    await entropyPage.goto(origin+'/board.html',{waitUntil:'load'});
    const entropyLifecycle=await entropyPage.evaluate(()=>{
      const board=window.DilapidatedRemoteBoard,
        canvas=document.getElementById('c'),
        ctx=canvas.getContext('2d'),
        ppm=board.dimensions().pixelsPerMm,
        x=Math.round(canvas.width/2),y=Math.round(canvas.height/2);
      board.setRemotePaired(false);board.clearRemoteRuntime();
      const seed={format:'lighthouse-board',version:4,
        title:'Entropy Delete 30-second source lifecycle',underlay:'none',
        elements:[{id:'entropy-real-pixels',kind:'pyramid',size:'large',
          pose:'upright',illumination:'full',headingDegrees:0,
          position:{xMm:x/ppm,yMm:y/ppm}}],structures:[]};
      if(!board.applyProposal(seed,'seed'))return {seeded:false};
      document.getElementById('resetView').click();
      const geometry=()=>JSON.stringify(board.exportState().elements),
        pixel=()=>ctx.getImageData(x,y,1,1).data[0],
        control=document.getElementById('entropy'),
        snapshot=()=>canvas.toDataURL('image/png');
      const DateNow=Date.now,oldInterval=window.setInterval;
      // The app clock is private by design. Capture ONLY its existing
      // 33/50/100-ms ticker at the browser boundary, then drive virtual
      // time without exposing production internals or waiting 32 seconds.
      let now=DateNow(),toyTick=null;
      window.setInterval=function(fn,delay){
        if(typeof fn==='function'&&[33,50,100].includes(delay)){
          toyTick=fn;return 8675309;
        }
        return oldInterval.apply(this,arguments);
      };
      const tick=()=>{if(!toyTick)throw Error('Toy interval not scheduled');toyTick();};
      try{
        Date.now=()=>now;
        const baseline=geometry(),bright=pixel();
        control.click();
        now+=29900;tick();
        const noEarlyDelete=geometry()===baseline&&pixel()===bright;
        now+=120;tick();
        const armed=geometry()===baseline&&pixel()===bright;
        now+=510;tick();
        const faded=pixel()>25&&pixel()<bright*.8;
        const fadePng=snapshot();
        const stillPresent=geometry()===baseline;
        now+=600;tick();
        const deleted=board.exportState().elements.length===0;
        const deletionPng=snapshot();
        document.getElementById('undo').click();
        const undoRestores=geometry()===baseline&&pixel()===bright;
        if(control.textContent.includes('on'))control.click();
        control.click(); // Arm a second, independently verified fade.
        now+=30001;tick();
        now+=500;tick();
        const cancelFadeStarted=pixel()>25&&pixel()<bright*.8;
        control.click(); // Cancel midway: no physical deletion or stale fade.
        now+=2000;tick();
        const cancelled=geometry()===baseline&&pixel()===bright;
        board.setRemotePaired(true,'display',false);
        control.click(); // A paired device must never arm Entropy Delete.
        now+=32000;tick();
        const remoteSafe=geometry()===baseline&&pixel()===bright;
        board.setRemotePaired(false);
        return {seeded:true,bright:bright>145,noEarlyDelete,armed,
          faded,stillPresent,deleted,undoRestores,cancelFadeStarted,cancelled,remoteSafe,
          fadePng,deletionPng};
      }finally{
        Date.now=DateNow;
        board.setRemotePaired(false);
        if(control.textContent.includes('on'))control.click();
        window.setInterval=oldInterval;
      }
    });
    for(const [field,fileName] of [
      ['fadePng','entropy-30.5-seconds-fading.png'],
      ['deletionPng','entropy-after-removal.png']]){
      if(!entropyLifecycle[field]||
         !entropyLifecycle[field].startsWith('data:image/png;base64,'))
        throw Error('Missing real '+name+' Entropy Delete Canvas capture');
      fs.writeFileSync(path.join(nestAtlas,fileName),
        Buffer.from(entropyLifecycle[field].split(',')[1],'base64'));
      delete entropyLifecycle[field];
    }
    if(Object.values(entropyLifecycle).some(value=>!value))
      throw Error('Source-comparative Entropy Delete lifecycle: '+
        JSON.stringify(entropyLifecycle));
    result.modernEntropyLifecycle=entropyLifecycle;
    await entropyContext.close();

    // Cross-browser acceptance matrix for every ordinary non-Zendo toy.
    // Dice Bubble and Zendo have independent, deeper interaction suites.
    // The existing browser tests cover source physics and time; this suite
    // additionally tests their shared start/stop and board integrity contract.
    const toyMatrix=[
      ['Light Lottery','lightLottery','lightLottery','stopLottery',true],
      ['Entropy Delete','entropy',null,'entropy',false],
      ['Turn Timer','turnTimer','turnTimer','stopTurnTimer',true],
      ['Red Sweep','redSweep','redSweep','redSweep',true],
      ['Ghost Paths','ghostPaths','ghostPaths','ghostPaths',false],
      ['Random Event Zone','eventZone','eventZone',null,true],
      ['Breathing','breathing','breathing','breathing',true],
      ['Nest Cycle','nestCycle','nestCycle','nestCycle',false],
      ['Radar','radar','radar','radar',true],
      ['Side Guns','sideGuns','sideGuns','stopGuns',true],
      ['Corner Ricochet','cornerRicochet','projectiles','stopRicochet',true],
      ['Hot Potato','hotPotato','hotPotato','stopPotato',true],
      ['Constellation Draw','constellation','constellationDraw','constellation',true],
      ['Heartbeat','heartbeat','heartbeat','heartbeat',true],
      ['Triangle Bounce','triangleBounce','triangleBounce','triangleBounce',true],
      ['Square Chase','squareChase','squareChase','squareChase',true]
    ];
    // Reconcile this acceptance inventory directly with Modern Lighthouse's
    // _ToyKind enum. The sixteen ordinary controls plus independently covered
    // Dice Bubble and Zendo must account for every production toy.
    const modernToysFile=path.resolve(__dirname,'../../lib/ui/board_screen.dart');
    const modernToySource=fs.readFileSync(modernToysFile,'utf8');
    const modernEnum=modernToySource.match(/enum _ToyKind\s*\{([\s\S]*?)\n\s*const _ToyKind/);
    if(!modernEnum)throw Error('Cannot locate modern _ToyKind source');
    const modernToyNames=modernEnum[1].split('\n').map(line=>{
      const match=line.match(/^\s*\w+\('([^']+)'/);
      return match?match[1]:null;
    }).filter(Boolean);
    const coveredToyNames=toyMatrix.map(entry=>entry[0]).concat(['Dice Bubble','Zendo Stones']);
    if(modernToyNames.length!==18||
       modernToyNames.slice().sort().join('|')!==coveredToyNames.slice().sort().join('|'))
      throw Error('Cross-edition toy inventory drift: '+JSON.stringify({
        modern:modernToyNames,acceptance:coveredToyNames}));
    result.modernToySourceCount=modernToyNames.length;
    const matrixContext=await browser.newContext({viewport:{width:568,height:320},
      deviceScaleFactor:2,isMobile:true,hasTouch:true});
    // Controller and Display are separate devices. Using tabs in a single
    // browser context triggered legitimate autosave-conflict warnings on every
    // Remote screenshot, obscuring the very images this matrix was reviewing.
    const matrixRemoteContext=await browser.newContext({viewport:{width:568,height:320},
      deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const matrixPage=await matrixContext.newPage();
    const matrixRemotePage=await matrixRemoteContext.newPage();
    await matrixRemotePage.goto(origin+'/board.html',{waitUntil:'load'});
    matrixPage.on('pageerror',error=>result.errors.push('toy matrix: '+error.message));
    matrixRemotePage.on('pageerror',error=>result.errors.push('toy display: '+error.message));
    await matrixPage.goto(origin+'/board.html',{waitUntil:'load'});
    await matrixPage.waitForFunction(()=>window.DilapidatedRemoteBoard&&
      document.getElementById('c').width===568);
    const matrixFolder=path.join(process.cwd(),'dilapidated-toy-atlas',name,'all-toys');
    fs.mkdirSync(matrixFolder,{recursive:true});
    const matrixResults=[];
    for(const [label,button,wire,stop,expectPixels] of toyMatrix){
      const before=await matrixPage.evaluate(button=>{
        const board=window.DilapidatedRemoteBoard;
        board.setRemotePaired(false);board.clearRemoteRuntime();
        const seed={format:'lighthouse-board',version:4,title:'Toy matrix',underlay:'none',
          elements:[
            {id:'small',kind:'pyramid',size:'small',pose:'upright',
              position:{xMm:20,yMm:12},headingDegrees:0,illumination:'full'},
            {id:'medium',kind:'pyramid',size:'medium',pose:'upright',
              position:{xMm:44,yMm:30},headingDegrees:45,illumination:'wall'},
            {id:'large',kind:'pyramid',size:'large',pose:'flat',
              position:{xMm:73,yMm:38},headingDegrees:90,illumination:'full'}],
          structures:[]};
        if(!board.applyProposal(seed,'seed'))throw Error('Cannot seed '+button);
        const canvas=document.getElementById('c'),ctx=canvas.getContext('2d'),
          pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let baseline=0;
        for(let i=0;i<pixels.length;i+=4)baseline+=pixels[i]+pixels[i+1]+pixels[i+2];
        const exported=board.exportState();
        document.getElementById(button).click();
        return {baseline,geometry:JSON.stringify(exported.elements),
          structures:JSON.stringify(exported.structures),seed:exported};
      },button);
      await matrixPage.waitForTimeout(240);
      const after=await matrixPage.evaluate(()=>{
        const board=window.DilapidatedRemoteBoard,
          canvas=document.getElementById('c'),ctx=canvas.getContext('2d'),
          pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let brightness=0;
        for(let i=0;i<pixels.length;i+=4)
          brightness+=pixels[i]+pixels[i+1]+pixels[i+2];
        const state=board.exportState();
        return {brightness,active:board.localRuntimeState().activeToys,
          geometry:JSON.stringify(state.elements),
          structures:JSON.stringify(state.structures),
          status:document.getElementById('toyStatus').textContent,
          frame:board.localRuntimeState()};
      });
      if(after.geometry!==before.geometry||after.structures!==before.structures)
        throw Error(label+' changed physical elements or structure during a visual-only start');
      if(wire&&!(wire==='projectiles'?
          after.frame.projectiles&&after.frame.projectiles.length>=4:
          after.active.includes(wire)))
        throw Error(label+' never entered its runtime state: '+JSON.stringify(after));
      if(!wire&&!after.status.includes('Entropy Delete'))
        throw Error('Entropy Delete did not visibly activate');
      if(expectPixels&&after.brightness===before.baseline)
        throw Error(label+' did not change live Canvas pixels');
      // Project the ACTUAL emitted runtime to a distinct read-only Table
      // Display, rather than injecting a hand-authored toy fixture. This
      // checks the combined runtime contract without remote writes or Undo.
      if(wire){
        const projection=await matrixRemotePage.evaluate(({seed,frame})=>{
          const remote=window.DilapidatedRemoteBoard;
          remote.setRemotePaired(false);
          remote.clearRemoteRuntime();
          if(!remote.applyProposal(seed,'seed'))return {accepted:false,reason:'seed'};
          const original=JSON.stringify(remote.exportState());
          const canvas=document.getElementById('c');
          const visualSignature=()=>{
            const pixels=canvas.getContext('2d').getImageData(
              0,0,canvas.width,canvas.height).data;
            let total=0;
            for(let i=0;i<pixels.length;i+=4)
              total+=pixels[i]+pixels[i+1]+pixels[i+2];
            return total;
          };
          remote.setRemotePaired(true,'display',false);
          // Baseline AFTER entering Display mode; a role transition alone
          // must never masquerade as a successfully painted toy frame.
          const baselinePixels=visualSignature();
          const accepted=remote.applyRuntime(frame);
          const received=remote.remoteRuntimeState();
          const warning=document.getElementById('saveWarning');
          return {accepted,untouched:JSON.stringify(remote.exportState())===original,
            pixelsChanged:visualSignature()!==baselinePixels,
            remoteStatePresent:!!received,
            warning:warning&&warning.style.display!=='none'?warning.textContent:''};
        },{seed:before.seed,frame:after.frame});
        if(!projection.accepted||!projection.untouched||projection.warning||
           !projection.remoteStatePresent||(expectPixels&&!projection.pixelsChanged))
          throw Error(label+' Remote pixel projection or board privacy failed: '+
            JSON.stringify(projection));
        const remotePath=path.join(matrixFolder,
          label.toLowerCase().replace(/[^a-z]+/g,'-')+'-remote.png');
        await matrixRemotePage.locator('#c').screenshot({path:remotePath,scale:'css'});
        if(fs.statSync(remotePath).size<250)
          throw Error(label+' Remote Canvas capture is empty');
      }
      const screenshotPath=path.join(matrixFolder,
        label.toLowerCase().replace(/[^a-z]+/g,'-')+'.png');
      await matrixPage.locator('#c').screenshot({path:screenshotPath,scale:'css'});
      if(fs.statSync(screenshotPath).size<250)
        throw Error(label+' visual capture is empty');
      if(stop)await matrixPage.evaluate(id=>document.getElementById(id).click(),stop);
      const cleared=await matrixPage.evaluate(wire=>{
        const runtime=window.DilapidatedRemoteBoard.localRuntimeState();
        return !wire||(wire==='projectiles'?!runtime.projectiles||!runtime.projectiles.length:
          !runtime.activeToys.includes(wire));
      },wire);
      if(stop&&!cleared)throw Error(label+' failed to stop its runtime');
      // Entropy Delete intentionally has no lightweight Remote toy field,
      // but its armed/cancelled state must still be independently observed.
      if(stop&&!wire){
        const disabled=await matrixPage.evaluate(()=>
          document.getElementById('entropy').textContent.includes('off')&&
          !document.getElementById('toyStatus').textContent.includes('Entropy Delete'));
        if(!disabled)throw Error(label+' failed to cancel before deleting a piece');
      }
      matrixResults.push({toy:label,active:true,visible:after.brightness!==before.baseline,
        stopped:!!stop,geometryPreserved:true});
    }
    await matrixContext.close();
    await matrixRemoteContext.close();
    if(matrixResults.length!==16)throw Error('Incomplete non-Zendo toy matrix');
    result.nonZendoToyMatrix=matrixResults;
    if(result.errors.length)throw Error('JavaScript exceptions: '+result.errors.join(' | '));
    result.status='interactive';
  }catch(error){result.error=String(error.message).slice(0,1500);}
  finally{if(context)await context.close();if(browser)await browser.close();}
  return result;
}
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const results=[];
  try{for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
    const result=await run(name,engine,origin);
    results.push(result);
    console.log(name+': '+result.status+(result.error?' ('+result.error+')':''));
  }}finally{await new Promise(resolve=>server.close(resolve));}
  fs.writeFileSync('dilapidated-browser-results.json',JSON.stringify(results,null,2)+'\n');
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    '\n### Dilapidated Lighthouse real-browser interactions\n\n'+
    results.map(r=>'- '+r.browser+': '+r.status+(r.error?' ('+r.error+')':'')).join('\n')+'\n');
  if(results.some(r=>r.status!=='interactive'))process.exitCode=1;
}
main().catch(error=>{console.error(error);process.exitCode=1;});
