/* Zendo marking stones for older Safari. Uses the same board-file snapshot
   format as lib/ui/zendo_stones.dart; no Flutter or pointer-event dependency. */
(function () {
  'use strict';
  var layer=document.getElementById('zendoLayer');
  if (!layer) return;
  var tray=document.getElementById('zendoTray');
  var surface=document.getElementById('zendoSurface');
  var bridge=window.dilapidatedZendoBridge;
  var stones=[],revision=0,nextId=1,visible=false,interactive=true,drag=null;
  var selected=-1,lastTap=0,lastId=-1,lastTouch=0;
  function node(id){return document.getElementById(id);}
  function clamp(x){return Math.max(0,Math.min(1,x));}
  function isArray(a){return Object.prototype.toString.call(a)==='[object Array]';}
  function validKind(k){return k==='white'||k==='black'||k==='green';}
  function snapshot(){
    var result=[];
    for(var i=0;i<stones.length;i++){
      var s=stones[i];
      result.push({id:s.id,kind:s.kind,xFraction:s.xFraction,yFraction:s.yFraction});
    }
    return {revision:revision,stones:result};
  }
  function normalize(raw){
    var result={revision:0,stones:[]},ids={};
    if(!raw||typeof raw!=='object'||!isArray(raw.stones))return result;
    if(typeof raw.revision==='number'&&isFinite(raw.revision)&&raw.revision>=0)
      result.revision=Math.floor(raw.revision);
    for(var i=0;i<raw.stones.length&&i<150;i++){
      var s=raw.stones[i];
      if(!s||!validKind(s.kind)||typeof s.id!=='number'||
         !isFinite(s.id)||s.id<1||Math.floor(s.id)!==s.id||
         ids[s.id]||typeof s.xFraction!=='number'||typeof s.yFraction!=='number'||
         !isFinite(s.xFraction)||!isFinite(s.yFraction))continue;
      ids[s.id]=true;
      result.stones.push({id:s.id,kind:s.kind,
        xFraction:clamp(s.xFraction),yFraction:clamp(s.yFraction)});
    }
    return result;
  }
  function publish(){
    revision++;
    if(bridge&&bridge.changed)bridge.changed(snapshot());
    node('zendoStatus').textContent=stones.length+' marking stones.';
  }
  function place(el,s){
    el.style.left=Math.round(clamp(s.xFraction)*window.innerWidth-21)+'px';
    el.style.top=Math.round(clamp(s.yFraction)*window.innerHeight-21)+'px';
  }
  function indexById(id){
    for(var i=0;i<stones.length;i++)if(stones[i].id===id)return i;
    return -1;
  }
  function startDrag(e,id,el){
    if(!interactive||drag||indexById(id)<0)return;
    var touch=!!e.touches,p;
    if(touch){
      if(e.touches.length!==1)return; // Never begin a drag on a two-finger gesture.
      p=e.touches[0];
      lastTouch=(new Date()).getTime();
    }else{
      // Historical Safari synthesizes mouse events after touchend. Those must
      // not select, move or double-tap the stone a second time.
      if((new Date()).getTime()-lastTouch<650)return;
      p=e;
    }
    var s=stones[indexById(id)];
    drag={id:id,el:el,x:p.clientX,y:p.clientY,fx:s.xFraction,fy:s.yFraction,
      moved:false,touchId:touch?p.identifier:null};
    selected=id;
    if(e.preventDefault)e.preventDefault();
    if(e.stopPropagation)e.stopPropagation();
  }
  function moveDrag(e){
    if(!interactive||!drag)return;
    var touch=drag.touchId!==null;
    if(touch!==!!e.touches)return; // Mouse and touch events cannot steal each other's drag.
    if(touch&&(e.touches.length!==1||e.touches[0].identifier!==drag.touchId)){
      finishDrag(null,true);return;
    }
    var p=touch?e.touches[0]:e,i=indexById(drag.id);
    if(i<0){finishDrag(null,true);return;}
    var dx=p.clientX-drag.x,dy=p.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
    stones[i].xFraction=clamp(drag.fx+dx/Math.max(1,window.innerWidth));
    stones[i].yFraction=clamp(drag.fy+dy/Math.max(1,window.innerHeight));
    place(drag.el,stones[i]);
    if(e.preventDefault)e.preventDefault();
  }
  function finishDrag(e,cancel){
    if(!drag)return;
    if(!interactive)cancel=true;
    var d=drag,i=indexById(d.id);
    drag=null;
    if(d.touchId!==null)lastTouch=(new Date()).getTime();
    if(i>=0){
      if(cancel){
        lastTap=0;lastId=-1;
        stones[i].xFraction=d.fx;stones[i].yFraction=d.fy;
        place(d.el,stones[i]);
      }else if(d.moved&&(stones[i].xFraction!==d.fx||stones[i].yFraction!==d.fy))
        publish();
      else if(!d.moved){
        var now=(new Date()).getTime();
        if(now-lastTap<440&&lastId===d.id){lastTap=0;removeSelected();}
        else{lastTap=now;lastId=d.id;render();}
      }
    }
    if(e&&e.preventDefault)e.preventDefault();
  }
  function makeStone(s){
    var el=document.createElement('button');
    el.type='button';
    el.className='zendo-stone zendo-'+s.kind+(selected===s.id?' zendo-selected':'');
    el.setAttribute('aria-label',s.kind+' Zendo marking stone. Drag to move; double tap to remove.');
    el.setAttribute('data-stone-id',String(s.id));
    place(el,s);
    el.onmousedown=function(e){startDrag(e,s.id,el);};
    el.addEventListener('touchstart',function(e){startDrag(e,s.id,el);},false);
    return el;
  }
  function render(){
    while(surface.firstChild)surface.removeChild(surface.firstChild);
    for(var i=0;i<stones.length;i++)surface.appendChild(makeStone(stones[i]));
    node('zendoRemove').disabled=!interactive||selected<0||indexById(selected)<0;
    node('zendoStatus').textContent=stones.length+' marking stones.';
  }
  function add(kind){
    if(!interactive||!validKind(kind)||stones.length>=150)return;
    var id=nextId++,spread=(stones.length%7-3)*.022;
    stones.push({id:id,kind:kind,xFraction:clamp(.5+spread),
      yFraction:clamp(.5+(stones.length%3-1)*.025)});
    selected=id;publish();render();
  }
  function removeSelected(){
    if(!interactive)return;
    var i=indexById(selected);
    if(i<0)return;
    stones.splice(i,1);selected=-1;
    publish();render();
  }
  function load(raw){
    if(drag)finishDrag(null,true); // An incoming snapshot must not preserve a half-dragged position.
    var d=normalize(raw),current=JSON.stringify(snapshot());
    if(current===JSON.stringify(d))return;
    revision=d.revision;stones=d.stones;selected=-1;nextId=1;
    for(var i=0;i<stones.length;i++)nextId=Math.max(nextId,stones[i].id+1);
    drag=null;lastTap=0;render();
  }
  function setVisible(next){
    if(!next){
      if(drag)finishDrag(null,true);
      lastTap=0;lastId=-1; // Hiding and reopening must not turn two separate taps into deletion.
    }
    visible=!!next;layer.style.display=visible?'block':'none';
    node('zendoToggle').textContent='Zendo Stones: '+(visible?'hide':'show');
  }
  function setInteractive(value){
    var enabled=!!value;
    if(interactive===enabled)return;
    if(!enabled&&drag)finishDrag(null,true); // roll back mid-gesture
    interactive=enabled;
    var ids=['zendoWhite','zendoBlack','zendoGreen'];
    for(var i=0;i<ids.length;i++)node(ids[i]).disabled=!interactive;
    render();
  }
  node('zendoWhite').onclick=function(){add('white');};
  node('zendoBlack').onclick=function(){add('black');};
  node('zendoGreen').onclick=function(){add('green');};
  node('zendoRemove').onclick=removeSelected;
  window.addEventListener('mousemove',moveDrag,false);
  window.addEventListener('mouseup',function(e){
    if(drag&&drag.touchId===null)finishDrag(e,false);
  },false);
  window.addEventListener('touchstart',function(e){
    if(drag&&drag.touchId!==null&&
       (!e.touches||e.touches.length!==1||e.touches[0].identifier!==drag.touchId))
      finishDrag(null,true); // A second finger cancels rather than hijacks the move.
  },false);
  window.addEventListener('touchmove',moveDrag,false);
  window.addEventListener('touchend',function(e){
    if(!drag||drag.touchId===null||!e.changedTouches)return;
    for(var i=0;i<e.changedTouches.length;i++){
      if(e.changedTouches[i].identifier===drag.touchId){
        finishDrag(e,!!(e.touches&&e.touches.length));return;
      }
    }
  },false);
  window.addEventListener('touchcancel',function(e){
    if(drag&&drag.touchId!==null)finishDrag(e,true);
  },false);
  function onViewportChange(){
    if(drag)finishDrag(null,true); // Rotating an iPad invalidates drag pixel coordinates.
    render();
  }
  window.addEventListener('resize',onViewportChange,false);
  window.addEventListener('orientationchange',onViewportChange,false);
  window.addEventListener('blur',function(){if(drag)finishDrag(null,true);},false);
  window.addEventListener('pagehide',function(){if(drag)finishDrag(null,true);},false);
  if(document.addEventListener)document.addEventListener('visibilitychange',function(){
    if(document.hidden&&drag)finishDrag(null,true);
  },false);
  window.DilapidatedZendo={load:load,setVisible:setVisible,setInteractive:setInteractive,snapshot:snapshot};
  load(bridge&&bridge.state?bridge.state():null);
  setVisible(bridge&&bridge.visible?bridge.visible():false);
}());