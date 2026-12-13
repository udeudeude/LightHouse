/* Lightweight, ES5-only navigation for Dilapidated Lighthouse.
 * Organizes original controls into accessible categories without replacing handlers.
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
  ['toys','Toys','Interactive toys'],
  ['zendo','Zendo','Zendo stones and secret rule cards'],
  ['display','Display','Calibration and display'],
  ['remote','Remote','Remote table'],
  ['instructions','Instructions','Help and reference']
 ],nodes=[],i,node,section=0,found={};
 function containsId(element,id){
  return element.id===id||!!(element.querySelector&&element.querySelector('#'+id));
 }
 function boundary(element){
  var title=element.tagName==='H4'?(element.textContent||''):'';
  if(element.id==='size')return 1;
  if(containsId(element,'grid'))return 2;
  if(containsId(element,'ppm'))return 5;
  if(/^Remote\b/.test(title))return 6;
  if(/^Toys\b/.test(title))return 3;
  return -1;
 }
 for(node=panel.firstChild;node;node=node.nextSibling){
  if(node.nodeType===1){nodes.push(node);var hit=boundary(node);if(hit>=0)found[hit]=true;}
 }
 if(!found[1]||!found[2]||!found[3]||!found[5]||!found[6]||!doc.getElementById('close'))return;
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
     (node.tagName==='H4'&&(section===6||section===3))){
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
 relocate('zendoToggle',4);
 relocate('zendoOff',4);
 relocate('helpToggle',7);
 // The geometry instructions are reference material, not additional toys.
 var toyChildren=[],tc;
 for(tc=1;tc<sections[3].group.children.length;tc++)
  toyChildren.push(sections[3].group.children[tc]);
 for(tc=0;tc<toyChildren.length;tc++){
  var copy=toyChildren[tc].textContent||'';
  if(/^Geometry:|^On desktop,/.test(copy))
   sections[7].group.appendChild(toyChildren[tc]);
 }
 // Rule cards can be opened directly without navigating the stone tray.
 // All handlers remain owned by the original Zendo module.
 if(doc.getElementById('zendoRulesToggle')){
  var showRules=doc.createElement('button');
  showRules.id='lhOpenZendoRules';
  showRules.type='button';
  showRules.textContent='Show Zendo rule cards';
  showRules.onclick=function(){
   // Modern rule selection is independent of the Zendo marking-stone toy.
   // Never turn on the visible stone tray merely to inspect a secret rule.
   var api=root.DilapidatedZendoRules;
   if(api&&api.open){api.open();if(close&&close.click)close.click();}
   else {
    var trigger=doc.getElementById('zendoRulesToggle');
    if(trigger&&trigger.click)trigger.click();
    if(close&&close.click)close.click();
   }
  };
  sections[4].group.appendChild(showRules);
 }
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
  // On short landscape screens, a source-sized 25.4 mm square must be
  // fully measurable. Release sticky navigation only for Display, not File.
  var visibleDisplayReferences=false;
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
   // The references can also be visible in All or command-search mode.
   // Release sticky bars whenever their section is actually on screen.
   if(j===5&&visible)visibleDisplayReferences=true;
   toggleClass(sectionNode,'lhActiveSection',!searching&&visible);
   toggleClass(sectionNode,'lhSearchResult',searching&&shown>0);
   sectionNode.setAttribute('aria-hidden',visible?'false':'true');
   sections[j].link.setAttribute('aria-pressed',!searching&&j===activeIndex?'true':'false');
  }
  allLink.setAttribute('aria-pressed',!searching&&activeIndex===sections.length?'true':'false');
  panel.setAttribute('data-lh-display',visibleDisplayReferences?'true':'false');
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
