/* Lightweight ES5 Dice Bubble. Standalone so old WebKit can load it without Flutter.
   Faces use the same numbering and symbols as lib/ui/dice_bubble.dart.
   This intentionally does not simulate the full Flutter 3D physics renderer. */
(function () {
  'use strict';
  // Each bubble owns its input, timer, snapshots and saved coordinates.
  function setupDice(slot) {
  var root = el('diceBubble');
  if (!root) return;
  var facesNode = el('diceFaces');
  var statusNode = el('diceStatus');
  var toggle = el('diceToggle');
  var chooser = el('diceChoice');
  var key = slot===2?'dilapidated-dice-bubble-2-v1':'dilapidated-dice-bubble-v1';
  var options = [
    ['standard','Regular D6',6], ['lightning','Lightning die',6],
    ['pyramid','Pyramid die',6], ['treehouse','Treehouse die',6],
    ['color','Color die',6], ['fate','Fudge / Fate die',6],
    ['d4','D4',4], ['d8','D8',8], ['d10','D10',10],
    ['dPercentile','Percentile D10',10], ['d12','D12',12], ['d20','D20',20]
  ];
  var byKind = {};
  for (var j=0;j<options.length;j++) byKind[options[j][0]]=options[j];
  var kinds=['standard'], results=[0], ids=['standard#1'];
  var xFraction=slot===2 ? .78 : .12, yFraction=slot===2 ? .14 : .12, sizeScale=1, visible=false;
  var revision=0,rollSerial=0,loadingBoard=false;
  function board(){return window.DilapidatedRemoteBoard||null;}
  function writable(){
    var b=board();return !b||typeof b.diceWritable!=='function'||b.diceWritable();
  }
  function nextId(kind){
    var n=1,id;do{id=kind+'#'+n++;}while(ids.indexOf(id)>=0);
    return id;
  }
  function modernSnapshot(){
    var faces={},i;
    for(i=0;i<ids.length;i++)faces[ids[i]]=results[i];
    return {revision:revision,rollSerial:rollSerial,selectedIds:ids.slice(0),
      faces:faces,xFraction:xFraction,yFraction:yFraction,sizeScale:sizeScale};
  }
  var timer=null, timerMode='interval', drag=null, rollTicks=0,
    rollSuspended=false, rollElapsedMs=0, rollStartAt=0, rollLastPaint=-100,
    spinFrom=null, lastTouch=0, faceTouch=null, lastFaceTouch=0;
  var remoteBox=el('remoteDiceBubble'),remoteFaces=el('remoteDiceFaces');
  function notifyRuntime(){
    var ui=window.DilapidatedRemoteUI;
    if(ui&&typeof ui.notifyLocalRuntimeChanged==='function')ui.notifyLocalRuntimeChanged();
  }
  function el(id){ return document.getElementById(slot===2&&id!=='remoteDiceBubble'&&id!=='remoteDiceFaces'?id+'Second':id); }
  function finiteFraction(n){ return typeof n==='number' && isFinite(n) && n>=0 && n<=1; }
  function save(visibilityOnly){
    if(loadingBoard)return;
    // Modern _toggleDie changes only diceBubbleCount; merely showing/hiding
    // a window must not manufacture a new die snapshot revision.
    if(!visibilityOnly)revision++;
    try {
      localStorage.setItem(key,JSON.stringify({
        version:1,kinds:kinds,results:results,xFraction:xFraction,
        yFraction:yFraction,visible:visible
      }));
    } catch(e) {} // Dice preferences must never break the board.
    var b=board();
    if(b&&typeof b.patchDiceState==='function')
      b.patchDiceState(modernSnapshot(),visible,slot);
    notifyRuntime();
  }
  function restore(){
    try {
      var data=JSON.parse(localStorage.getItem(key)||'null');
      if (!data || data.version!==1 || Object.prototype.toString.call(data.kinds)!=='[object Array]') return;
      var parsed=[], values=[];
      for(var i=0;i<data.kinds.length && parsed.length<3;i++){
        var kind=data.kinds[i];
        if(typeof kind!=='string' || !Object.prototype.hasOwnProperty.call(byKind,kind)) continue;
        var raw=data.results && data.results[i];
        parsed.push(kind);
        values.push(typeof raw==='number' && raw%1===0 && raw>=0 && raw<byKind[kind][2] ? raw : 0);
      }
      if(parsed.length){ kinds=parsed; results=values; ids=[];
        for(var j=0;j<kinds.length;j++)ids.push(nextId(kinds[j])); }
      if(finiteFraction(data.xFraction)) xFraction=data.xFraction;
      if(finiteFraction(data.yFraction)) yFraction=data.yFraction;
      visible=data.visible===true;
    }catch(e){}
  }
  function format(kind,face) {
    if(kind==='dPercentile') return face===0?'00':String(face*10);
    if(kind==='d10') return String((face+1)%10);
    if(kind==='fate') return face<2?'+':face<4?'−':'·';
    if(kind==='lightning') return ['⚡','⚛','◐','➜','▲▲','♻'][face];
    if(kind==='pyramid') return ['S','M','L','S+M','S+L','M+L'][face];
    if(kind==='treehouse') return ['AIM','DIG','HOP','SWAP','TIP','WILD'][face];
    if(kind==='color') return ['♠','♥','♦','♣','★','⚛'][face];
    return String(face+1);
  }
  function faceClass(kind){return kind==='lightning'||kind==='treehouse'?'dice-face dice-dark':'dice-face';}
  // The remote projection is read-only and never changes local dice, their
  // saved preferences, their animation timer or the playable board.
  function validateRemote(state){
    if(!state||Object.prototype.toString.call(state)!=='[object Object]'||
       Object.prototype.toString.call(state.kinds)!=='[object Array]'||
       Object.prototype.toString.call(state.results)!=='[object Array]'||
       state.kinds.length<1||state.kinds.length>3||
       state.kinds.length!==state.results.length)return false;
    var parsed={kinds:[],results:[]};
    for(var i=0;i<state.kinds.length;i++){
      var kind=state.kinds[i],face=state.results[i];
      if(typeof kind!=='string'||!Object.prototype.hasOwnProperty.call(byKind,kind)||
         typeof face!=='number'||!isFinite(face)||face%1!==0||
         face<0||face>=byKind[kind][2])return false;
      parsed.kinds.push(kind);parsed.results.push(face);
    }
    return parsed;
  }
  // Modern Lighthouse sends arcade dice snapshots, rather than the compact
  // lightweight {kinds, results} form. Project up to two distinct modern
  // bubbles without importing their state into local dice or board files.
  function validateModernRemote(runtime){
    if(!runtime||Object.prototype.toString.call(runtime)!=='[object Object]'||
       (runtime.diceBubbleCount!==1&&runtime.diceBubbleCount!==2&&runtime.diceBubbleCount!==3))
      return false;
    function unpack(snapshot){
      if(!snapshot||Object.prototype.toString.call(snapshot)!=='[object Object]'||
         Object.prototype.toString.call(snapshot.selectedIds)!=='[object Array]'||
         snapshot.selectedIds.length<1||snapshot.selectedIds.length>3||
         !snapshot.faces||Object.prototype.toString.call(snapshot.faces)!=='[object Object]')
        return false;
      var kinds=[],results=[],seen=Object.create(null);
      for(var j=0;j<snapshot.selectedIds.length;j++){
        var id=snapshot.selectedIds[j];
        if(typeof id!=='string'||!id||id.length>100||seen[id])return false;
        seen[id]=true;
        var kind=id.split('#')[0];
        if(kind.indexOf('standard-')===0)kind='standard';
        if(kind.indexOf('lightning-')===0)kind='lightning';
        if(!Object.prototype.hasOwnProperty.call(byKind,kind))return false;
        var face=Object.prototype.hasOwnProperty.call(snapshot.faces,id)?
          snapshot.faces[id]:0;
        if(typeof face!=='number'||!isFinite(face)||face%1!==0||
           face<0||face>=byKind[kind][2])return false;
        kinds.push(kind);results.push(face);
      }
      return {kinds:kinds,results:results};
    }
    var count=runtime.diceBubbleCount,bubbles=[],first,second;
    if(count===1||count===2){
      first=unpack(runtime.dice);
      if(!first)return false;
      bubbles.push(first);
    }
    if(count===2||count===3){
      second=unpack(runtime.secondDice);
      if(!second)return false;
      bubbles.push(second);
    }
    return {bubbles:bubbles};
  }
  // Portable board metadata is authoritative when present. Loading is
  // deliberately silent: a Remote seed, Undo or file import must not rewrite
  // a different board or echo a stale roll back to its Controller.
  function loadBoardState(data,initial){
    if(!data||Object.prototype.toString.call(data)!=='[object Object]')return false;
    var count=data.diceBubbleCount;
    if(count!==0&&count!==1&&count!==2&&count!==3){
      if(initial)return false;
      count=0;
    }
    var field=slot===2?'secondDice':'dice',source=data[field],parsed=null,i;
    if(source){
      var wrap={diceBubbleCount:1,dice:source},decoded=validateModernRemote(wrap);
      if(decoded&&decoded.bubbles.length)parsed=decoded.bubbles[0];
    }
    loadingBoard=true;
    try{
      finishDrag(true);
      stopRoll();
      if(parsed){
        kinds=parsed.kinds.slice(0);results=parsed.results.slice(0);
        ids=source.selectedIds.slice(0);
        if(finiteFraction(source.xFraction))xFraction=source.xFraction;
        if(finiteFraction(source.yFraction))yFraction=source.yFraction;
        if(typeof source.sizeScale==='number'&&isFinite(source.sizeScale)&&
           source.sizeScale>=.65&&source.sizeScale<=2.4)sizeScale=source.sizeScale;
        revision=typeof source.revision==='number'&&isFinite(source.revision)?
          Math.max(0,Math.floor(source.revision)):0;
        rollSerial=typeof source.rollSerial==='number'&&isFinite(source.rollSerial)?
          Math.max(0,Math.floor(source.rollSerial)):0;
      }else if(!initial){
        kinds=['standard'];results=[0];ids=['standard#1'];
        xFraction=slot===2 ? .78 : .12;yFraction=slot===2 ? .14 : .12;sizeScale=1;revision=0;rollSerial=0;
      }
      visible=slot===2?(count===2||count===3):(count===1||count===2);
      root.style.display=visible?'block':'none';
      toggle.textContent='Dice Bubble'+(slot===2?' 2':'')+': '+(visible?'hide':'show');
      render();if(visible)place();
      // A board without Dice Bubble must stay empty after a full reload,
      // even when this device previously had a separate legacy dice tray.
      // This updates only the old device preference, not the imported board.
      if(!initial&&count===0){
        try{localStorage.setItem(key,JSON.stringify({version:1,kinds:kinds,
          results:results,xFraction:xFraction,yFraction:yFraction,
          visible:false}));}catch(e){}
      }
    }finally{loadingBoard=false;}
    return true;
  }
  function clearRemote(){
    if(remoteBox)remoteBox.style.display='none';
    if(remoteFaces)while(remoteFaces.firstChild)remoteFaces.removeChild(remoteFaces.firstChild);
  }
  // On browsers with Canvas, render the actual oriented polyhedron. The
  // old text-only face remains available to screen readers and low-end
  // browsers where Canvas creation fails or has been disabled.
  function decoratePolyhedron(node,kind,face,tick,fromFace){
    var art=window.DilapidatedDiceArt,canvas;
    if(!art||typeof art.paint!=='function')return;
    try{
      canvas=document.createElement('canvas');
      canvas.width=65;canvas.height=65;
      if(!art.paint(canvas,kind,face,tick||0,fromFace))return;
      canvas.style.display='block';canvas.style.width='65px';canvas.style.height='65px';
      node.style.fontSize='0';
      node.style.background='transparent';
      node.style.border='0';
      node.style.boxShadow='none';
      if(node.setAttribute)node.setAttribute('aria-label',byKind[kind][1]+': '+format(kind,face));
      node.appendChild(canvas);
      node._polyPainted=true;
    }catch(e){
      // Text display is always usable even without a Canvas 2D context.
    }
  }
  function remoteFace(kind,face){
    var node=document.createElement('div');
    node.className=faceClass(kind);
    node.textContent=format(kind,face);
    node.title=byKind[kind][1];
    decoratePolyhedron(node,kind,face,0);
    if(kind==='color'&&!node._polyPainted){
      var colors=['#8746b5','#c62828','#206bc1','#28834a','#d5b82f','#121212'];
      node.style.backgroundColor='#f2f2f2';node.style.color=colors[face];
    }
    return node;
  }
  function applyRemote(state){
    var isModern=!!(state&&state.bubbles),parsed,groups=[],i,j,box,heading;
    if(isModern){
      if(Object.prototype.toString.call(state.bubbles)!=='[object Array]'||
         state.bubbles.length<1||state.bubbles.length>2)return false;
      for(i=0;i<state.bubbles.length;i++){
        parsed=validateRemote(state.bubbles[i]);
        if(!parsed)return false;
        groups.push(parsed);
      }
    }else{
      parsed=validateRemote(state);
      if(!parsed)return false;
      groups.push(parsed);
    }
    if(!remoteBox||!remoteFaces)return false;
    while(remoteFaces.firstChild)remoteFaces.removeChild(remoteFaces.firstChild);
    for(i=0;i<groups.length;i++){
      // Retain the compact lightweight projection's original DOM semantics;
      // distinguish modern Bubble 1 and Bubble 2 when both are projected.
      if(isModern){
        box=document.createElement('div');box.className='remote-dice-group';
        heading=document.createElement('div');heading.className='remote-dice-label';
        heading.textContent=state.bubbles.length===1?'Dice Bubble':'Bubble '+(i+1);
        remoteFaces.appendChild(heading);
      }else box=remoteFaces;
      for(j=0;j<groups[i].kinds.length;j++)
        box.appendChild(remoteFace(groups[i].kinds[j],groups[i].results[j]));
      if(isModern)remoteFaces.appendChild(box);
    }
    remoteBox.style.display='block';
    return true;
  }
  function localRuntimeState(){
    return visible?{kinds:kinds.slice(),results:results.slice()}:null;
  }
  function render(){
    while(facesNode.firstChild) facesNode.removeChild(facesNode.firstChild);
    for(var i=0;i<kinds.length;i++){
      var node=document.createElement('div'),kind=kinds[i],face=results[i];
      node.className=faceClass(kind);
      node.textContent=format(kind,face);
      node.title=byKind[kind][1];
      decoratePolyhedron(node,kind,face,spinFrom?rollTicks:0,
        spinFrom?spinFrom[i]:undefined);
      if(kind==='color'&&!node._polyPainted){
        var colors=['#8746b5','#c62828','#206bc1','#28834a','#d5b82f','#121212'];
        // Modern Pyramid Love has colored marks on a light die, not colored faces.
        node.style.backgroundColor='#f2f2f2';
        node.style.color=colors[face];
      }
      facesNode.appendChild(node);
    }
    el('diceAdd').disabled=kinds.length>=3;
    el('diceRemove').disabled=kinds.length<=1;
    statusNode.textContent=kinds.length+' die'+(kinds.length===1?'':'s')+
      ' • Tap Roll to randomize all faces.';
  }
  function place(){
    var w=Math.max(0,(window.innerWidth||320)-(root.offsetWidth||260));
    var h=Math.max(0,(window.innerHeight||480)-(root.offsetHeight||200));
    var px=Math.round(w*xFraction),py=Math.round(h*yFraction);
    // Two 270-pixel panels cannot sit abreast on an older portrait iPad.
    // Move only the visual position of bubble 2, not its portable coordinate,
    // when the saved windows would overlap. Both remain independently draggable.
    if(slot===2&&visible){
      var first=document.getElementById('diceBubble');
      if(first&&first.style.display==='block'){
        var fx=parseInt(first.style.left,10)||0,fy=parseInt(first.style.top,10)||0;
        var fw=first.offsetWidth||260,fh=first.offsetHeight||200;
        if(px<fx+fw&&px+(root.offsetWidth||260)>fx&&
           py<fy+fh&&py+(root.offsetHeight||200)>fy){
          var below=fy+fh+8,above=fy-(root.offsetHeight||200)-8;
          py=below<=h?below:above>=0?above:h;
        }
      }
    }
    root.style.left=px+'px';
    root.style.top=py+'px';
  }
  function setVisible(value){
    if(!writable())return;
    if(!value)finishDrag(true);
    visible=!!value;
    root.style.display=visible?'block':'none';
    toggle.textContent='Dice Bubble'+(slot===2?' 2':'')+': '+(visible?'hide':'show');
    if(visible){render();place();}
    if(!visible)stopRoll();
    save(true);
    if(slot===1&&window.DilapidatedSecondDiceBubble)
      window.DilapidatedSecondDiceBubble.reposition();
  }
  function clearRollTimer(){
    if(timer===null)return;
    if(timerMode==='frame'&&window.cancelAnimationFrame)
      window.cancelAnimationFrame(timer);
    else clearInterval(timer);
    timer=null;
  }
  function stopRoll(){
    var wasRunning=timer!==null||rollSuspended;
    clearRollTimer();
    rollSuspended=false;
    rollElapsedMs=0;rollStartAt=0;rollLastPaint=-100;
    rollTicks=0;
    spinFrom=null;
    el('diceRoll').disabled=false;
    if(wasRunning)render();
  }
  // Modern Dice Bubble commits one result and one rollSerial before starting
  // its 1180 ms orientation animation. Transient frames must never choose
  // new faces or emit phantom board revisions/Remote frames.
  function toss(){
    for(var i=0;i<kinds.length;i++)
      results[i]=Math.floor(Math.random()*byKind[kinds[i]][2]);
  }
  // A 1180 ms elapsed-time roll, source-matched to Flutter's cubic-eased
  // rotation and fading bounce. Old browsers without animation frames retain
  // the eight-tick fallback, and neither path ever re-rolls stored faces.
  function animateRollFrame(){
    if(timerMode!=='frame'||timer===null)return;
    var elapsed=Math.min(1180,rollElapsedMs+Math.max(0,now()-rollStartAt));
    if(elapsed>=1180){stopRoll();return;}
    // Cap expensive polyhedral Canvas repaints to approximately 25 fps.
    if(elapsed-rollLastPaint>=39){
      rollTicks=8*elapsed/1180;
      rollLastPaint=elapsed;
      render();statusNode.textContent='Rolling…';
    }
    timer=window.requestAnimationFrame(animateRollFrame);
  }
  function startRollTicks(){
    if(document.hidden){rollSuspended=true;return;}
    rollSuspended=false;
    if(typeof window.requestAnimationFrame==='function'&&
       typeof window.cancelAnimationFrame==='function'){
      timerMode='frame';rollStartAt=now();rollLastPaint=-100;
      timer=window.requestAnimationFrame(animateRollFrame);
    }else{
      timerMode='interval';
      timer=setInterval(function(){
        rollTicks++;
        if(rollTicks>=8)stopRoll();
        else{render();statusNode.textContent='Rolling…';}
      },145);
    }
  }
  function roll(){
    if(!writable())return;
    stopRoll();
    spinFrom=results.slice(0);
    rollSerial++;
    toss();
    rollTicks=0;
    render();
    save(); // commit the final face and portable snapshot exactly once
    el('diceRoll').disabled=true;
    statusNode.textContent='Rolling…';
    startRollTicks();
  }
  // Old WebKit may throttle timers while backgrounded or place the page in
  // its back-forward cache. Preserve the already rolled face and finish the
  // remaining visible animation ticks only after the page returns.
  function suspendTransientInput(){
    finishDrag(true);
    faceTouch=null;
    if(timer!==null){
      if(timerMode==='frame')
        rollElapsedMs=Math.min(1180,rollElapsedMs+Math.max(0,now()-rollStartAt));
      clearRollTimer();
      rollSuspended=true;
      // The final faces were already committed before animation began.
    }
  }
  function resumeTransientInput(){
    if(rollSuspended&&visible&&!document.hidden)startRollTicks();
  }
  function now(){return (new Date()).getTime();}
  function startDrag(px,py,touchId){
    if(drag)return;
    if(!writable())return;
    stopRoll();
    drag={x:px,y:py,left:root.offsetLeft,top:root.offsetTop,
      fx:xFraction,fy:yFraction,
      touchId:touchId===undefined?null:touchId};
  }
  function dragTo(px,py){
    if(!drag)return;
    var w=Math.max(0,(window.innerWidth||320)-(root.offsetWidth||260));
    var h=Math.max(0,(window.innerHeight||480)-(root.offsetHeight||200));
    var x=Math.max(0,Math.min(w,drag.left+px-drag.x));
    var y=Math.max(0,Math.min(h,drag.top+py-drag.y));
    root.style.left=Math.round(x)+'px';
    root.style.top=Math.round(y)+'px';
    xFraction=w?x/w:0;
    yFraction=h?y/h:0;
  }
  // A cancelled two-finger, interrupted or backgrounded move is not an edit.
  // In particular, never persist the last transient coordinates of a drag
  // that a foreign touch has interrupted.
  function finishDrag(cancel){
    if(!drag)return;
    var previous=drag;
    drag=null;
    if(previous.touchId!==null)lastTouch=now();
    if(cancel){
      xFraction=previous.fx;
      yFraction=previous.fy;
      place();
    }else save();
  }
  var header=el('diceHeader');
  header.onmousedown=function(e){
    if(e.target && e.target.id===el('diceClose').id)return;
    // WebKit can send a compatibility mousedown after touchend.
    if(now()-lastTouch<650)return;
    startDrag(e.clientX,e.clientY);
    if(e.preventDefault)e.preventDefault();
  };
  document.addEventListener('mousemove',function(e){
    if(drag&&drag.touchId===null)dragTo(e.clientX,e.clientY);
  },false);
  document.addEventListener('mouseup',function(){
    if(drag&&drag.touchId===null)finishDrag(false);
  },false);
  header.addEventListener('touchstart',function(e){
    lastTouch=now();
    if(e.target && e.target.id===el('diceClose').id)return;
    if(e.touches.length===1){
      var touch=e.touches[0];
      startDrag(touch.clientX,touch.clientY,touch.identifier);
      if(e.preventDefault)e.preventDefault();
    }
  },false);
  // Another finger, even outside the bubble, aborts the whole gesture.
  document.addEventListener('touchstart',function(e){
    if(drag&&drag.touchId!==null&&
       (!e.touches||e.touches.length!==1||
        e.touches[0].identifier!==drag.touchId))finishDrag(true);
  },false);
  document.addEventListener('touchmove',function(e){
    if(!drag||drag.touchId===null)return;
    if(!e.touches||e.touches.length!==1||
       e.touches[0].identifier!==drag.touchId){
      finishDrag(true);return;
    }
    dragTo(e.touches[0].clientX,e.touches[0].clientY);
    if(e.preventDefault)e.preventDefault();
  },false);
  document.addEventListener('touchend',function(e){
    if(!drag||drag.touchId===null)return;
    // A foreign touch ending must not commit the owner's in-flight move.
    var ended=false,changes=e.changedTouches||[];
    for(var i=0;i<changes.length;i++)
      if(changes[i].identifier===drag.touchId)ended=true;
    if(ended){
      finishDrag(!!(e.touches&&e.touches.length));
    }else if(!e.touches||e.touches.length!==1||
             e.touches[0].identifier!==drag.touchId){
      finishDrag(true);
    }
  },false);
  document.addEventListener('touchcancel',function(e){
    if(drag&&drag.touchId!==null)finishDrag(true);
  },false);
  document.addEventListener('visibilitychange',function(){
    if(document.hidden)suspendTransientInput();
    else resumeTransientInput();
  },false);
  function viewportChange(){
    if(drag)finishDrag(true);
    faceTouch=null;
    if(visible)place();
  }
  if(window.addEventListener){
    window.addEventListener('pagehide',suspendTransientInput,false);
    window.addEventListener('pageshow',resumeTransientInput,false);
    window.addEventListener('blur',function(){finishDrag(true);},false);
    window.addEventListener('resize',viewportChange,false);
    window.addEventListener('orientationchange',viewportChange,false);
  }
  // Flutter rolls when its bubble is tapped. Keep the explicit Roll button,
  // and add equivalent accessible artwork activation, without letting a
  // second finger or Safari's synthesized mouse click double-roll a die.
  facesNode.style.cursor='pointer';
  if(facesNode.setAttribute){
    facesNode.setAttribute('role','button');
    facesNode.setAttribute('tabindex','0');
    facesNode.setAttribute('aria-label','Roll Dice Bubble');
  }
  facesNode.onclick=function(){
    if(!visible||faceTouch||now()-lastFaceTouch<650)return;
    roll();
  };
  facesNode.onkeydown=function(e){
    if(e.key==='Enter'||e.key===' '||e.key==='Spacebar'){
      if(e.preventDefault)e.preventDefault();
      if(visible&&!faceTouch)roll();
    }
  };
  facesNode.addEventListener('touchstart',function(e){
    lastFaceTouch=now();
    if(!visible||!writable()||!e.touches||e.touches.length!==1){
      faceTouch=null;return;
    }
    var t=e.touches[0];
    faceTouch={id:t.identifier,x:t.clientX,y:t.clientY};
    if(e.preventDefault)e.preventDefault();
  },false);
  document.addEventListener('touchstart',function(e){
    if(faceTouch&&(!e.touches||e.touches.length!==1||
        e.touches[0].identifier!==faceTouch.id))faceTouch=null;
  },false);
  document.addEventListener('touchmove',function(e){
    if(!faceTouch)return;
    if(!e.touches||e.touches.length!==1||
       e.touches[0].identifier!==faceTouch.id||
       Math.abs(e.touches[0].clientX-faceTouch.x)>12||
       Math.abs(e.touches[0].clientY-faceTouch.y)>12)faceTouch=null;
  },false);
  document.addEventListener('touchend',function(e){
    if(!faceTouch)return;
    var owned=false,changed=e.changedTouches||[],i;
    for(i=0;i<changed.length;i++)
      if(changed[i].identifier===faceTouch.id)owned=true;
    var valid=owned&&e.touches&&e.touches.length===0;
    faceTouch=null;lastFaceTouch=now();
    if(valid&&visible)roll();
  },false);
  document.addEventListener('touchcancel',function(){faceTouch=null;},false);
  el('diceRoll').onclick=roll;
  el('diceClose').onclick=function(){setVisible(false);};
  el('diceAdd').onclick=function(){
    if(!writable())return;
    var kind=chooser.value;
    if(kinds.length>=3 || !Object.prototype.hasOwnProperty.call(byKind,kind))return;
    stopRoll();ids.push(nextId(kind));kinds.push(kind);results.push(0);render();save();
  };
  el('diceRemove').onclick=function(){
    if(!writable()||kinds.length<=1)return;
    stopRoll();kinds.pop();results.pop();ids.pop();render();save();
  };
  toggle.onclick=function(){setVisible(!visible);};
  for(var i=0;i<options.length;i++){
    var opt=document.createElement('option');
    opt.value=options[i][0];opt.textContent=options[i][1];
    chooser.appendChild(opt);
  }
  chooser.value='standard';
  restore();
  var initialBoard=board();
  if(initialBoard&&typeof initialBoard.exportState==='function'){
    try{loadBoardState(initialBoard.exportState().tableData||{},true);}catch(e){}
  }
  root.style.display=visible?'block':'none';
  toggle.textContent='Dice Bubble'+(slot===2?' 2':'')+': '+(visible?'hide':'show');
  render();if(visible)place();
  var api={localRuntimeState:localRuntimeState,
    modernSnapshot:modernSnapshot,loadBoardState:loadBoardState,reposition:place,
    validateRemote:validateRemote,validateModernRemote:validateModernRemote,applyRemote:applyRemote,clearRemote:clearRemote};
  if(slot===2)window.DilapidatedSecondDiceBubble=api;
  else window.DilapidatedDiceBubble=api;
  }
  setupDice(1);
  setupDice(2);
})();
