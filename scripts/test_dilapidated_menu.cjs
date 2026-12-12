// Minimal DOM behavior test for the optional ES5 Dilapidated menu.
// Verifies element identity/handlers survive regrouping and search filtering.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('dilapidated/menu-navigation.js','utf8');
const board=fs.readFileSync('dilapidated/board.html','utf8');
assert.match(board,/src="menu-navigation\.js"/);
assert.doesNotMatch(source,/\b(?:let|const|class)\s|=>/, 'navigation must remain ES5');
new vm.Script(source);
class Element {
 constructor(tag,id,text) {
  this.tagName=tag.toUpperCase();this.id=id||'';this.textContent=text||'';
  this.nodeType=1;this.children=[];this.parentNode=null;this.className='';
  this.attributes={};this.style={};this.listeners={};this.scrollTop=0;
 }
 appendChild(child){if(child.parentNode)child.parentNode.removeChild(child);
  child.parentNode=this;this.children.push(child);return child;}
 insertBefore(child,ref){if(child.parentNode)child.parentNode.removeChild(child);
  child.parentNode=this;const index=this.children.indexOf(ref);
  this.children.splice(index<0?this.children.length:index,0,child);return child;}
 removeChild(child){const i=this.children.indexOf(child);assert.notEqual(i,-1);
  this.children.splice(i,1);child.parentNode=null;return child;}
 get firstChild(){return this.children[0]||null;}
 get nextSibling(){if(!this.parentNode)return null;
  return this.parentNode.children[this.parentNode.children.indexOf(this)+1]||null;}
 setAttribute(k,v){this.attributes[k]=String(v);}
 getAttribute(k){return this.attributes[k]||null;}
 addEventListener(type,callback){this.listeners[type]=callback;}
 getBoundingClientRect(){
  if(this.id==='panel')return {top:50,bottom:490,height:440};
  if(this.id==='lhMenuNavigation')return {top:50,bottom:145,height:95};
  const match=/^lhMenuSection-(.+)$/.exec(this.id);
  if(match){const ids=['file','edit','boards','toys','zendo','display','remote','instructions'];
   return {top:170+ids.indexOf(match[1])*250-this.panel().scrollTop,
    bottom:500+ids.indexOf(match[1])*250-this.panel().scrollTop};}
  return {top:0,bottom:0,height:0};
 }
 panel(){let p=this;while(p.parentNode)p=p.parentNode;return p.id==='panel'?p:this;}
 querySelector(query){
  const id=query.charAt(0)==='#'?query.slice(1):'';
  for(const child of this.children){
   if(child.id===id)return child;
   const result=child.querySelector(query);if(result)return result;
  }
  return null;
 }
}
function el(tag,id,text){return new Element(tag,id,text);}
function build(){
 const panel=el('div','panel'),menu=el('button','menu');
 panel.appendChild(el('h3','', 'Old menu'));
 panel.appendChild(el('button','helpToggle','Help'));
 panel.appendChild(el('button','add','Add'));
 panel.appendChild(el('button','saveNamed','Save named board'));
 panel.appendChild(el('button','size','Cycle size'));
 panel.appendChild(el('button','checkerUnderlays','Checker overlay'));
 panel.appendChild(el('button','snap','Snap'));
 panel.appendChild(el('button','stack','Nest'));
 const underlay=el('label','', 'Game board');
 underlay.appendChild(el('select','grid','Grid'));panel.appendChild(underlay);
 const calibration=el('label','', 'Pixels per mm');
 calibration.appendChild(el('input','ppm'));panel.appendChild(calibration);
 panel.appendChild(el('button','export','Export Lighthouse board'));
 panel.appendChild(el('button','import','Paste board JSON'));
 const importLabel=el('label','', 'Open Lighthouse JSON file');
 importLabel.appendChild(el('input','importFile'));
 panel.appendChild(importLabel);
 panel.appendChild(el('p','importStatus',''));
 panel.appendChild(el('button','legacyExport','Legacy export'));
 panel.appendChild(el('h4','', 'Remote (experimental)'));
 panel.appendChild(el('button','remoteConnect','Connect Remote'));
 panel.appendChild(el('h4','', 'Toys'));
 const toggle=el('button','diceToggle','Dice Bubble: show');
 const originalClick=function(){return 'original handler';};
 toggle.onclick=originalClick;
 panel.appendChild(toggle);
 panel.appendChild(el('button','lightLottery','Light Lottery'));
 panel.appendChild(el('button','zendoToggle','Zendo Stones: show'));
 panel.appendChild(el('button','close','Close'));
 const document={
  getElementById(id){return id==='menu'?menu:id==='panel'?panel:panel.querySelector('#'+id);},
  createElement(tag){return el(tag);}
 };
 return {panel,menu,toggle,originalClick,document};
}
{
 const test=build();
 vm.runInNewContext(source,{window:{},document:test.document});
 const {panel,toggle,originalClick}=test;
 assert.equal(panel.getAttribute('data-lh-nav'),'ready');
 const navigation=panel.querySelector('#lhMenuNavigation');
 assert.ok(navigation);
 assert.deepEqual(navigation.querySelector('#lhJump-file').textContent,'File');
 assert.equal(panel.querySelector('#lhMenuSection-file').querySelector('#export').id,'export');
 assert.equal(panel.querySelector('#lhMenuSection-file').querySelector('#importFile').id,'importFile');
 assert.equal(panel.querySelector('#lhMenuSection-boards').querySelector('#snap').id,'snap');
 assert.equal(panel.querySelector('#lhMenuSection-boards').querySelector('#checkerUnderlays').id,'checkerUnderlays');
 assert.equal(panel.querySelector('#lhMenuSection-zendo').querySelector('#zendoToggle').id,'zendoToggle');
 assert.equal(panel.querySelector('#lhMenuSection-instructions').querySelector('#helpToggle').id,'helpToggle');
 assert.equal(toggle.onclick,originalClick,'original UI callback must survive reparenting');
 assert.equal(panel.querySelector('#lhMenuFooter').querySelector('#close').id,'close');
 const search=panel.querySelector('#lhMenuSearch');
 const file=panel.querySelector('#lhMenuSection-file');
 const toys=panel.querySelector('#lhMenuSection-toys');
 assert.match(file.className,/lhActiveSection/,
  'File controls must be the initial visible category');
 assert.equal(toys.getAttribute('aria-hidden'),'true');
 const jump=panel.querySelector('#lhJump-toys');
 jump.onclick();
 assert.match(toys.className,/lhActiveSection/);
 assert.doesNotMatch(file.className,/lhActiveSection/,
  'Selecting Toys hides unrelated File controls');
 assert.equal(toys.getAttribute('aria-hidden'),'false');
 assert.equal(file.getAttribute('aria-hidden'),'true');
 assert.equal(jump.getAttribute('aria-pressed'),'true');
 assert.equal(panel.scrollTop,0,'a section change starts at the top');
 search.value='Dice Bubble';search.oninput();
 assert.match(panel.querySelector('#add').className,/lhSearchHidden/);
 assert.doesNotMatch(toggle.className,/lhSearchHidden/);
 assert.match(toys.className,/lhSearchResult/);
 assert.equal(toys.getAttribute('aria-hidden'),'false');
 assert.equal(file.getAttribute('aria-hidden'),'true');
 assert.match(panel.querySelector('#lhMenuSearchStatus').textContent,/matching menu commands/);
 search.value='no such Lighthouse control';search.oninput();
 assert.equal(toys.getAttribute('aria-hidden'),'true');
 assert.match(panel.querySelector('#lhMenuSearchStatus').textContent,/No commands match/);
 search.value='';search.oninput();
 assert.match(toys.className,/lhActiveSection/,
  'Clearing search must return to the last explicitly selected category');
 assert.equal(file.getAttribute('aria-hidden'),'true');
 assert.doesNotMatch(panel.querySelector('#add').className,/lhSearchHidden/,
  'Search must not permanently alter control visibility');
 panel.querySelector('#lhJump-file').onclick();
 assert.match(file.className,/lhActiveSection/);
 assert.equal(file.getAttribute('aria-hidden'),'false');
 panel.querySelector('#lhJump-all').onclick();
 assert.match(toys.className,/lhActiveSection/,
  'All-controls mode must reveal Toys and File concurrently');
 assert.match(panel.querySelector('#lhMenuSection-zendo').className,/lhActiveSection/);
 assert.match(panel.querySelector('#lhMenuSection-instructions').className,/lhActiveSection/);
 assert.match(file.className,/lhActiveSection/);
 assert.equal(panel.querySelector('#lhJump-all').getAttribute('aria-pressed'),'true');
 // A menu button may retain focus after adding a piece. The board-level
 // handler owns arrows/Undo; the navigation layer must not swallow keys.
 assert.equal(panel.listeners.keydown,undefined,
  'menu navigation must not intercept board shortcuts');
 // Duplicate injection cannot move controls twice.
 const firstCount=panel.children.length;
 vm.runInNewContext(source,{window:{},document:test.document});
 assert.equal(panel.children.length,firstCount);
}
{
 const test=build();
 const grid=test.panel.querySelector('#grid').parentNode;
 grid.parentNode.removeChild(grid);
 vm.runInNewContext(source,{window:{},document:test.document});
 assert.equal(test.panel.getAttribute('data-lh-nav'),null,
  'incomplete legacy menu must be left untouched');
 assert.ok(test.panel.querySelector('#add'));
}
console.log('Dilapidated compact menu grouping, discoverability, search, keyboard safety and fallback passed');
