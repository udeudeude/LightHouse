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
 // Advanced users can still reveal the legacy full menu without sacrificing
 // the simpler one-category default on first use.
 var allLink=doc.createElement('button');
 allLink.id='lhJump-all';
 allLink.type='button';
 allLink.textContent='All';
 allLink.setAttribute('aria-label','Show all menu categories');
 allLink.setAttribute('aria-pressed','false');
 links.appendChild(allLink);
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
 function toggleClass(element,token,enabled){
  var current=' '+(element.className||'')+' ';
  current=current.replace(new RegExp(' '+token+' ','g'),' ');
  element.className=current.replace(/^\s+|\s+$/g,'')+(enabled?' '+token:'');
 }
 function toggleHidden(element,hidden){
  toggleClass(element,'lhSearchHidden',hidden);
 }
 // Only one category should occupy the small iPad menu at a time. Search
 // temporarily spans all categories, then returns to the selected category.
 var activeIndex=0,sectionPref='dilapidated-menu-section-v1';
 try{
  var stored=root.localStorage.getItem(sectionPref);
  if(stored==='all')activeIndex=sections.length;
  else for(i=0;i<definitions.length;i++)
   if(stored===definitions[i][0]){activeIndex=i;break;}
 }catch(ignore){}
 var searchStatus=doc.createElement('div');
 searchStatus.id='lhMenuSearchStatus';
 searchStatus.setAttribute('role','status');
 searchStatus.setAttribute('aria-live','polite');
 jump.appendChild(searchStatus);
 function filter(query){
  query=(query||'').toLowerCase().replace(/^\s+|\s+$/g,'');
  var searching=!!query,total=0;
  for(var j=0;j<sections.length;j++){
   var sectionNode=sections[j].group,items=sectionNode.children,shown=0;
   for(var k=1;k<items.length;k++){
    var item=items[k],label=(item.textContent||'')+' '+(item.getAttribute('aria-label')||'');
    // A translated command remains findable by its familiar English name.
    label+=' '+(item.getAttribute('data-lh-original')||'');
    var originalNodes=item.querySelectorAll?item.querySelectorAll('[data-lh-original]'):[];
    for(var n=0;n<originalNodes.length;n++)
     label+=' '+originalNodes[n].getAttribute('data-lh-original');
    var match=!searching||label.toLowerCase().indexOf(query)>=0;
    toggleHidden(item,!match);
    if(match)shown++;
   }
   total+=searching?shown:0;
   var visible=searching?shown>0:j===activeIndex||activeIndex===sections.length;
   toggleClass(sectionNode,'lhActiveSection',!searching&&visible);
   toggleClass(sectionNode,'lhSearchResult',searching&&shown>0);
   sectionNode.setAttribute('aria-hidden',visible?'false':'true');
   sections[j].link.setAttribute('aria-pressed',!searching&&j===activeIndex?'true':'false');
  }
  allLink.setAttribute('aria-pressed',!searching&&activeIndex===sections.length?'true':'false');
  searchStatus.textContent=searching?
   (total?total+' matching menu commands':'No commands match your search'):'';
  panel.scrollTop=0;
 }
 function select(j){
  activeIndex=j;
  try{root.localStorage.setItem(sectionPref,j===sections.length?'all':definitions[j][0]);}catch(ignore){}
  search.value='';
  filter('');
 }
 for(i=0;i<sections.length;i++){
  (function(index){sections[index].link.onclick=function(){select(index);};})(i);
 }
 allLink.onclick=function(){select(sections.length);};
 search.oninput=function(){filter(search.value);};
 // Reopening preserves the chosen category but always starts at its top.
 menu.addEventListener('click',function(){
  if(panel.style.display==='block')panel.scrollTop=0;
 },false);
 // Board shortcuts already ignore editable inputs and selects. Do not
 // intercept keyboard events from menu buttons: a focused Add button must
 // still allow the established arrow-key pyramid nudge and Undo shortcuts.
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-label','Dilapidated Lighthouse menu');
 panel.setAttribute('data-lh-nav','ready');
 filter('');
})(window,document);
