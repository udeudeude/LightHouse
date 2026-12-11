/* Lightweight ES5 Dice Bubble. Standalone so old WebKit can load it without Flutter.
   Faces use the same numbering and symbols as lib/ui/dice_bubble.dart.
   This intentionally does not simulate the full Flutter 3D physics renderer. */
(function () {
  'use strict';
  var root = document.getElementById('diceBubble');
  if (!root) return;
  var facesNode = document.getElementById('diceFaces');
  var statusNode = document.getElementById('diceStatus');
  var toggle = document.getElementById('diceToggle');
  var chooser = document.getElementById('diceChoice');
  var key = 'dilapidated-dice-bubble-v1';
  var options = [
    ['standard','Regular D6',6], ['lightning','Lightning die',6],
    ['pyramid','Pyramid die',6], ['treehouse','Treehouse die',6],
    ['color','Color die',6], ['fate','Fudge / Fate die',6],
    ['d4','D4',4], ['d8','D8',8], ['d10','D10',10],
    ['dPercentile','Percentile D10',10], ['d12','D12',12], ['d20','D20',20]
  ];
  var byKind = {};
  for (var j=0;j<options.length;j++) byKind[options[j][0]]=options[j];
  var kinds=['standard'], results=[0], xFraction=.12, yFraction=.12, visible=false;
  var timer=null, drag=null, rollTicks=0, rollSuspended=false, lastTouch=0;
  var remoteBox=el('remoteDiceBubble'),remoteFaces=el('remoteDiceFaces');
  function notifyRuntime(){
    var ui=window.DilapidatedRemoteUI;
    if(ui&&typeof ui.notifyLocalRuntimeChanged==='function')ui.notifyLocalRuntimeChanged();
  }
  function el(id){ return document.getElementById(id); }
  function finiteFraction(n){ return typeof n==='number' && isFinite(n) && n>=0 && n<=1; }
  function save(){
    try {
      localStorage.setItem(key,JSON.stringify({
        version:1,kinds:kinds,results:results,xFraction:xFraction,
        yFraction:yFraction,visible:visible
      }));
    } catch(e) {} // Dice preferences must never break the board.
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
      if(parsed.length){ kinds=parsed; results=values; }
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
  function clearRemote(){
    if(remoteBox)remoteBox.style.display='none';
    if(remoteFaces)while(remoteFaces.firstChild)remoteFaces.removeChild(remoteFaces.firstChild);
  }
  function remoteFace(kind,face){
    var node=document.createElement('div');
    node.className=faceClass(kind);
    node.textContent=format(kind,face);
    node.title=byKind[kind][1];
    if(kind==='color'){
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
      if(kind==='color'){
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
    root.style.left=Math.round(w*xFraction)+'px';
    root.style.top=Math.round(h*yFraction)+'px';
  }
  function setVisible(value){
    if(!value)finishDrag(true);
    visible=!!value;
    root.style.display=visible?'block':'none';
    toggle.textContent='Dice Bubble: '+(visible?'hide':'show');
    if(visible){render();place();}
    if(!visible)stopRoll();
    save();
  }
  function stopRoll(){
    var wasRunning=timer!==null||rollSuspended;
    if(timer!==null)clearInterval(timer);
    timer=null;
    rollSuspended=false;
    rollTicks=0;
    el('diceRoll').disabled=false;
    if(wasRunning)save();
  }
  function toss(){
    for(var i=0;i<kinds.length;i++) results[i]=Math.floor(Math.random()*byKind[kinds[i]][2]);
    render();notifyRuntime();
  }
  function startRollTicks(){
    if(document.hidden){rollSuspended=true;return;}
    rollSuspended=false;
    timer=setInterval(function(){
      toss();
      rollTicks++;
      if(rollTicks>=8)stopRoll();
      else statusNode.textContent='Rolling…';
    },85);
  }
  function roll(){
    stopRoll();
    toss();
    save(); // retain results even if an old tablet suspends animation
    rollTicks=0;
    el('diceRoll').disabled=true;
    statusNode.textContent='Rolling…';
    startRollTicks();
  }
  // Old WebKit may throttle timers while backgrounded or place the page in
  // its back-forward cache. Preserve the already rolled face and finish the
  // remaining visible animation ticks only after the page returns.
  function suspendTransientInput(){
    finishDrag(true);
    if(timer!==null){
      clearInterval(timer);
      timer=null;
      rollSuspended=true;
      save();
    }
  }
  function resumeTransientInput(){
    if(rollSuspended&&visible&&!document.hidden)startRollTicks();
  }
  function now(){return (new Date()).getTime();}
  function startDrag(px,py,touchId){
    if(drag)return;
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
    if(e.target && e.target.id==='diceClose')return;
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
    if(e.target && e.target.id==='diceClose')return;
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
    if(visible)place();
  }
  if(window.addEventListener){
    window.addEventListener('pagehide',suspendTransientInput,false);
    window.addEventListener('pageshow',resumeTransientInput,false);
    window.addEventListener('blur',function(){finishDrag(true);},false);
    window.addEventListener('resize',viewportChange,false);
    window.addEventListener('orientationchange',viewportChange,false);
  }
  el('diceRoll').onclick=roll;
  el('diceClose').onclick=function(){setVisible(false);};
  el('diceAdd').onclick=function(){
    var kind=chooser.value;
    if(kinds.length>=3 || !Object.prototype.hasOwnProperty.call(byKind,kind))return;
    stopRoll();kinds.push(kind);results.push(0);render();save();
  };
  el('diceRemove').onclick=function(){
    if(kinds.length<=1)return;
    stopRoll();kinds.pop();results.pop();render();save();
  };
  toggle.onclick=function(){setVisible(!visible);};
  for(var i=0;i<options.length;i++){
    var opt=document.createElement('option');
    opt.value=options[i][0];opt.textContent=options[i][1];
    chooser.appendChild(opt);
  }
  chooser.value='standard';
  restore();
  root.style.display=visible?'block':'none';
  toggle.textContent='Dice Bubble: '+(visible?'hide':'show');
  render();if(visible)place();
  window.DilapidatedDiceBubble={localRuntimeState:localRuntimeState,
    validateRemote:validateRemote,validateModernRemote:validateModernRemote,applyRemote:applyRemote,clearRemote:clearRemote};
})();
