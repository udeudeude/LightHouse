/* Lightweight, ES5-only navigation for Dilapidated Lighthouse.
 * Organizes existing controls without replacing handlers or hiding commands.
 * If this optional script cannot run, the original complete menu still works.
 */
(function(root,doc){
 'use strict';
 var panel=doc.getElementById('panel'),menu=doc.getElementById('menu');
 if(!panel||!menu||!doc.createElement||panel.getAttribute('data-lh-nav'))return;
 var definitions=[
  ['file','File','Boards and files'],
  ['edit','Edit','Pyramids and structures'],
  ['boards','Boards','Game boards and grids'],
  ['display','Display','Calibration and display'],
  ['remote','Remote','Remote table'],
  ['toys','Toys','Interactive toys and Zendo']
 ],nodes=[],i,node,section=0,found={};
 function containsId(element,id){
  return element.id===id||!!(element.querySelector&&element.querySelector('#'+id));
 }
 function boundary(element){
  var title=element.tagName==='H4'?(element.textContent||''):'';
  if(element.id==='size')return 1;
  if(containsId(element,'grid'))return 2;
  if(containsId(element,'ppm'))return 3;
  if(/^Remote\b/.test(title))return 4;
  if(/^Toys\b/.test(title))return 5;
  return -1;
 }
 for(node=panel.firstChild;node;node=node.nextSibling){
  if(node.nodeType===1){nodes.push(node);var hit=boundary(node);if(hit>=0)found[hit]=true;}
 }
 if(!found[1]||!found[2]||!found[3]||!found[4]||!found[5]||!doc.getElementById('close'))return;
 var sections=[],jump=doc.createElement('div'),search=doc.createElement('input');
 jump.id='lhMenuNavigation';
 jump.setAttribute('role','navigation');
 jump.setAttribute('aria-label','Jump to menu section');
 search.id='lhMenuSearch';
 search.type='search';
 search.setAttribute('aria-label','Find a menu command');
 search.setAttribute('placeholder','Find a command');
 search.setAttribute('autocomplete','off');
 search.setAttribute('spellcheck','false');
 var searchWrap=doc.createElement('div');
 searchWrap.className='lhMenuSearchWrap';
 searchWrap.appendChild(search);
 var links=doc.createElement('div');
 links.className='lhMenuLinks';
 jump.appendChild(links);
 jump.appendChild(searchWrap);
 for(i=0;i<definitions.length;i++){
  var group=doc.createElement('section'),heading=doc.createElement('h3'),link=doc.createElement('button');
  group.id='lhMenuSection-'+definitions[i][0];
  group.className='lhMenuSection';
  group.setAttribute('aria-label',definitions[i][2]);
  heading.textContent=definitions[i][2];
  heading.className='lhMenuHeading';
  group.appendChild(heading);
  link.type='button';
  link.id='lhJump-'+definitions[i][0];
  link.textContent=definitions[i][1];
  link.setAttribute('aria-controls',group.id);
  link.setAttribute('aria-pressed','false');
  links.appendChild(link);
  sections.push({group:group,heading:heading,link:link});
 }
 var close=doc.getElementById('close'),firstTitle=null;
 for(i=0;i<nodes.length;i++){
  node=nodes[i];
  if(node===close)continue;
  var at=boundary(node);
  if(at>=0)section=at;
  // Replace redundant monolithic menu headings with meaningful sections.
  if((node.tagName==='H3'&&section===0&&!firstTitle)||
     (node.tagName==='H4'&&(section===4||section===5))){
   if(node.tagName==='H3')firstTitle=node;
   panel.removeChild(node);
   continue;
  }
  sections[section].group.appendChild(node);
 }
 // Attach section containers before relocation: detached sections are not
 // visible to document.getElementById, so moving commands otherwise fails.
 panel.insertBefore(jump,panel.firstChild);
 for(i=0;i<sections.length;i++)panel.appendChild(sections[i].group);
 // Make imports/exports discoverable beside New, Save and named boards.
 function relocate(id,target){
  var el=doc.getElementById(id),owner=el;
  if(!el)return;
  while(owner.parentNode&&owner.parentNode.className!=='lhMenuSection')
   owner=owner.parentNode;
  if(owner.parentNode&&owner.parentNode.className==='lhMenuSection')
   sections[target].group.appendChild(owner);
 }
 relocate('export',0);
 relocate('import',0);
 relocate('importFile',0);
 relocate('importStatus',0);
 relocate('legacyExport',0);
 relocate('checkerUnderlays',2);
 relocate('snap',2);
 var footer=doc.createElement('div');
 footer.id='lhMenuFooter';
 footer.appendChild(close);
 panel.appendChild(footer);
 function toggleHidden(element,hidden){
  var token='lhSearchHidden',current=' '+(element.className||'')+' ';
  current=current.replace(new RegExp(' '+token+' ','g'),' ');
  element.className=current.replace(/^\s+|\s+$/g,'')+(hidden?' '+token:'');
 }
 function resetSearch(){
  search.value='';
  filter('');
 }
 function filter(query){
  query=(query||'').toLowerCase().replace(/^\s+|\s+$/g,'');
  for(var j=0;j<sections.length;j++){
   var sectionNode=sections[j].group,items=sectionNode.children,shown=0;
   for(var k=1;k<items.length;k++){
    var item=items[k],label=(item.textContent||'')+' '+(item.getAttribute('aria-label')||'');
    // Language switching preserves the original English command wording so
    // a familiar command can still be found in either language.
    label+=' '+(item.getAttribute('data-lh-original')||'');
    var originalNodes=item.querySelectorAll?item.querySelectorAll('[data-lh-original]'):[];
    for(var n=0;n<originalNodes.length;n++)
     label+=' '+originalNodes[n].getAttribute('data-lh-original');
    // Search the actual menu copy; preserve handlers and original visibility.
    var visible=!query||label.toLowerCase().indexOf(query)>=0;
    toggleHidden(item,!visible);
    if(visible)shown++;
   }
   toggleHidden(sectionNode,!!query&&!shown);
  }
  panel.scrollTop=0;
 }
 function select(j){
  if(search.value)resetSearch();
  for(var k=0;k<sections.length;k++)
   sections[k].link.setAttribute('aria-pressed',k===j?'true':'false');
  var box=sections[j].group.getBoundingClientRect(),
      panelBox=panel.getBoundingClientRect(),
      navBox=jump.getBoundingClientRect();
  panel.scrollTop=Math.max(0,panel.scrollTop+box.top-panelBox.top-navBox.height-5);
 }
 for(i=0;i<sections.length;i++){
  (function(index){sections[index].link.onclick=function(){select(index);};})(i);
 }
 search.oninput=function(){filter(search.value);};
 // An actual menu click reopens the menu at its index; no stale deep scroll.
 menu.addEventListener('click',function(){
  if(panel.style.display==='block'&&!search.value)panel.scrollTop=0;
 },false);
 // Board shortcuts already ignore editable inputs and selects. Do not
 // intercept keyboard events from menu buttons: a focused Add button must
 // still allow the established arrow-key pyramid nudge and Undo shortcuts.
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-label','Dilapidated Lighthouse menu');
 panel.setAttribute('data-lh-nav','ready');
 sections[0].link.setAttribute('aria-pressed','true');
})(window,document);
