/* Source-matched polyhedral Dice Bubble silhouettes for older WebKit.
   Uses ordinary Canvas 2D, no WebGL, Dart, CSS transforms or modern syntax.
   Polyhedra and face numbering follow lib/ui/dice_bubble.dart. */
(function () {
  'use strict';
  var pi=Math.PI;
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  function unit(v){var len=Math.sqrt(dot(v,v));return len?[v[0]/len,v[1]/len,v[2]/len]:[0,0,0];}
  function average(points,indices){
    var p=[0,0,0],i,v;
    for(i=0;i<indices.length;i++){v=points[indices[i]];p[0]+=v[0];p[1]+=v[1];p[2]+=v[2];}
    return [p[0]/indices.length,p[1]/indices.length,p[2]/indices.length];
  }
  function mesh(raw,rawFaces){
    var radius=0,i,j,vertices=[],faces=[];
    for(i=0;i<raw.length;i++)radius=Math.max(radius,Math.sqrt(dot(raw[i],raw[i])));
    for(i=0;i<raw.length;i++)vertices.push([raw[i][0]/radius,raw[i][1]/radius,raw[i][2]/radius]);
    for(i=0;i<rawFaces.length;i++){
      var ids=rawFaces[i].slice(),center=average(vertices,ids);
      var normal=unit(cross(sub(vertices[ids[1]],vertices[ids[0]]),
                             sub(vertices[ids[2]],vertices[ids[0]])));
      if(dot(normal,center)<0){
        ids.reverse();center=average(vertices,ids);
        normal=unit(cross(sub(vertices[ids[1]],vertices[ids[0]]),
                          sub(vertices[ids[2]],vertices[ids[0]])));
      }
      faces.push({ids:ids,normal:normal,
        axis:unit(sub(vertices[ids[1]],vertices[ids[0]])),index:i});
    }
    return {vertices:vertices,faces:faces};
  }
  var tetra=mesh([[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],
    [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);
  var octa=mesh([[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]],
    [[4,0,1],[4,1,2],[4,2,3],[4,3,0],[5,1,0],[5,2,1],[5,3,2],[5,0,3]]);
  var d10Vertices=[[0,0,1.005619830238388],[0,0,-1.005619830238388]],d10Faces=[],i;
  for(i=0;i<10;i++)d10Vertices.push([Math.cos(i*pi/5),Math.sin(i*pi/5),
    i%2===0 ? .10616611026445436 : -.10616611026445436]);
  for(i=0;i<5;i++)d10Faces.push([0,2+(2*i)%10,2+(2*i+1)%10,2+(2*i+2)%10]);
  for(i=0;i<5;i++)d10Faces.push([1,2+(2*i+1)%10,2+(2*i+2)%10,2+(2*i+3)%10]);
  var deca=mesh(d10Vertices,d10Faces);
  var phi=1.61803398875;
  var ico=mesh([[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
    [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
    [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]],
    [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
    [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
    [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]);
  function dual(source){
    var vertices=[],faces=[],i,j,normal,reference,axisA,axisB,adjacent;
    for(i=0;i<source.faces.length;i++)vertices.push(source.faces[i].normal);
    for(i=0;i<source.vertices.length;i++){
      normal=unit(source.vertices[i]);
      reference=Math.abs(normal[2])<.9?[0,0,1]:[1,0,0];
      axisA=unit(cross(normal,reference));axisB=unit(cross(normal,axisA));
      adjacent=[];
      for(j=0;j<source.faces.length;j++)
        if(source.faces[j].ids.indexOf(i)>=0)adjacent.push(j);
      adjacent.sort(function(a,b){
        var va=vertices[a],vb=vertices[b];
        return Math.atan2(dot(va,axisB),dot(va,axisA))-
          Math.atan2(dot(vb,axisB),dot(vb,axisA));
      });
      faces.push(adjacent);
    }
    return mesh(vertices,faces);
  }
  var dodeca=dual(ico);
  var kinds={d4:tetra,d8:octa,d10:deca,dPercentile:deca,d12:dodeca,d20:ico};
  function rotate(v,angles){
    var x=v[0],y=v[1],z=v[2],a,b,c,d;
    a=Math.cos(angles[0]);b=Math.sin(angles[0]);c=y*a-z*b;d=y*b+z*a;y=c;z=d;
    a=Math.cos(angles[1]);b=Math.sin(angles[1]);c=x*a+z*b;d=-x*b+z*a;x=c;z=d;
    a=Math.cos(angles[2]);b=Math.sin(angles[2]);
    return [x*a-y*b,x*b+y*a,z];
  }
  function target(m,faceIndex){
    var face=m.faces[faceIndex],n=face.normal;
    var ax=Math.atan2(n[1],n[2]),ay=Math.atan2(-n[0],Math.sqrt(n[1]*n[1]+n[2]*n[2]));
    var aligned=rotate(face.axis,[ax,ay,0]);
    return [ax,ay,-Math.atan2(aligned[1],aligned[0])];
  }
  function project(v,cx,cy,scale){
    var perspective=4.6/(4.6-v[2]);
    return [cx+v[0]*scale*perspective,cy+v[1]*scale*perspective];
  }
  function label(kind,index){
    return kind==='dPercentile'?(index===0?'00':String(index*10)):
      kind==='d10'?String((index+1)%10):String(index+1);
  }
  function describe(kind){
    var m=kinds[kind];return m?{vertices:m.vertices.length,faces:m.faces.length,
      sides:m.faces[0].ids.length}:null;
  }
  function paint(canvas,kind,faceIndex,rollTick,fromFace){
    var m=kinds[kind],ctx,side,center,scale,rot,points,polygons=[],f,normal,
      ids,depth,j,p,poly,px,py,centerX,centerY,inradius,edgeX,edgeY,dist,
      number,fontSize,width;
    if(!m||!canvas||typeof canvas.getContext!=='function')return false;
    if(typeof faceIndex!=='number'||!isFinite(faceIndex)||faceIndex%1!==0||
       faceIndex<0||faceIndex>=m.faces.length)return false;
    try{ctx=canvas.getContext('2d');}catch(e){return false;}
    if(!ctx)return false;
    side=Math.min(canvas.width||65,canvas.height||65);
    center=side/2;scale=side*.31;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // Modern Dice Bubble has a thin translucent boundary, not a solid tile.
    ctx.beginPath();ctx.arc(center,center,side*.48,0,pi*2);
    ctx.fillStyle='rgba(255,255,255,0.035)';ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.69)';ctx.lineWidth=1.1;ctx.stroke();
    ctx.beginPath();ctx.arc(center,center,side*.435,pi*1.13,pi*1.76);
    ctx.strokeStyle='rgba(255,255,255,0.24)';ctx.lineWidth=1.7;ctx.stroke();
    rot=target(m,faceIndex);
    if(typeof fromFace==='number'&&fromFace%1===0&&fromFace>=0&&
       fromFace<m.faces.length&&typeof rollTick==='number'&&
       isFinite(rollTick)&&rollTick>=0&&rollTick<=8){
      // Source _SpinPlan uses a cubic ease-out to the chosen face, with
      // multiple full rotations. Frames never invent intermediate faces.
      var start=target(m,fromFace),phase=rollTick/8;
      var eased=1-Math.pow(1-phase,3);
      rot=[start[0]+(rot[0]-start[0]+pi*4)*eased,
           start[1]+(rot[1]-start[1]+pi*6)*eased,
           start[2]+(rot[2]-start[2]+pi*4)*eased];
    }else if(rollTick){
      // Preserve the historical public test helper that uses raw spin ticks.
      rot[0]+=rollTick*.46;rot[1]+=rollTick*.69;rot[2]+=rollTick*.31;
    }
    points=[];
    for(j=0;j<m.vertices.length;j++)points.push(rotate(m.vertices[j],rot));
    for(j=0;j<m.faces.length;j++){
      f=m.faces[j];normal=rotate(f.normal,rot);
      if(normal[2]<=.015)continue;
      ids=f.ids;poly=[];depth=0;
      for(var k=0;k<ids.length;k++){
        p=points[ids[k]];depth+=p[2];
        poly.push(project(p,center,center,scale));
      }
      polygons.push({poly:poly,index:f.index,depth:depth/ids.length,
        light:Math.max(0,normal[0]*-.35+normal[1]*-.45+normal[2]*.75)});
    }
    polygons.sort(function(a,b){return a.depth-b.depth;});
    for(j=0;j<polygons.length;j++){
      f=polygons[j];poly=f.poly;
      ctx.beginPath();
      ctx.moveTo(poly[0][0],poly[0][1]);
      for(var h=1;h<poly.length;h++)ctx.lineTo(poly[h][0],poly[h][1]);
      ctx.closePath();
      var shade=Math.round(218+Math.min(1,f.light)*33);
      ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';
      ctx.fill();ctx.strokeStyle='rgba(5,5,6,0.92)';ctx.lineWidth=1.25;
      ctx.lineJoin='round';ctx.stroke();
      centerX=0;centerY=0;
      for(h=0;h<poly.length;h++){centerX+=poly[h][0];centerY+=poly[h][1];}
      centerX/=poly.length;centerY/=poly.length;inradius=Infinity;
      for(h=0;h<poly.length;h++){
        p=poly[h];var q=poly[(h+1)%poly.length];
        edgeX=q[0]-p[0];edgeY=q[1]-p[1];
        dist=Math.sqrt(edgeX*edgeX+edgeY*edgeY);
        if(dist>0)inradius=Math.min(inradius,
          Math.abs((p[0]-centerX)*edgeY-(p[1]-centerY)*edgeX)/dist);
      }
      if(!isFinite(inradius)||inradius<3.6)continue;
      number=label(kind,f.index);
      fontSize=Math.min(15,inradius*1.44);
      ctx.font='bold '+fontSize.toFixed(2)+'px Arial';
      if(ctx.measureText){
        width=ctx.measureText(number).width;
        if(width>inradius*1.66)fontSize*=inradius*1.66/width;
      }
      ctx.font='bold '+fontSize.toFixed(2)+'px Arial';
      ctx.fillStyle='#0b0b0b';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(number,centerX,centerY);
    }
    return true;
  }
  window.DilapidatedDiceArt={paint:paint,describe:describe,label:label};
})();
