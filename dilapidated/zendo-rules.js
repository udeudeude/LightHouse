/* Zendo secret-rule picker for older Safari. 122 cards transcribed at build
   time from the existing lib/ui/zendo_rule_library.dart, preserving indices. */
(function(){
 'use strict';
 var root=document.getElementById('zendoRulesPanel');
 if(!root)return;
 var rules=[{"text":"All the pieces are yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are the same color.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are the same color.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are the same size.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"No pieces are the same size.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"All the pieces are large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least one piece is large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly one piece is large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"No pieces are large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"All the pieces are the same orientation.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are the same orientation.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"The sum of pips is five, six, or seven.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is not five, six, or seven.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"All the pieces are medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least one piece is medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly one piece is medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"No pieces are medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"All the pieces are small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least one piece is small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly one piece is small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"No pieces are small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"All the pieces are upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are touching other pieces.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are touching each other.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are touching each other.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"No pieces are touching other pieces.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All the pieces are touching the table.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least one piece is touching the table.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly one piece is touching the table.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"The sum of pips is six or more.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is six or less.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is six.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is five.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is seven.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is less than six.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is more than six.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is odd.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"The sum of pips is even.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":true},{"text":"At least two pieces are yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are yellow.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are red.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are blue.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are the same color.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are the same color.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly two pieces are large.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least two pieces are medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly two pieces are medium.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least two pieces are small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly two pieces are small.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least two pieces are the same size.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"Exactly two pieces are the same size.","difficulty":"easy","source":"Induction","usesSize":true,"usesPips":false},{"text":"At least two pieces are upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are upright.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are lying down.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces have the same orientation.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces have the same orientation.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"At least two pieces are touching the table.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"Exactly two pieces are touching the table.","difficulty":"easy","source":"Induction","usesSize":false,"usesPips":false},{"text":"All its pieces are the same color.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains at least one red piece.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains no green pieces.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains exactly two pieces.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains an ungrounded piece.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains two or more upright pieces.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains at least one green piece and at least one blue piece.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"All its pieces are flat.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It contains at least one piece of each of the four colors.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has no upright pieces.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a non-upright red piece.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a flat piece pointed at a non-flat piece.","difficulty":"easy","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a piece which points at a piece of a different color.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a three-piece tower that contains a red piece.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has an odd number of medium pieces.","difficulty":"medium","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"It has an ungrounded blue piece pointing at a weird piece.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has an upright green piece.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has at least two pieces of the same color.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has exactly three non-yellow pieces.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has exactly three towers.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a red piece pointing at a weird piece.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"The total pip count is less than or equal to four.","difficulty":"medium","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"Every piece touches exactly one other piece, which is of a different color.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"Exactly half of the pieces are medium.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"Exactly half of the pieces are upright.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"A blue piece points at, but does not touch, a small piece.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"It has a piece touching a piece of its own orientation.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a weird piece touching a blue piece.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"Every piece is pointing at an even number of pieces.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a piece pointing at two or more different colors.","difficulty":"mediumHard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has a set of contiguously touching pieces with a total pip-count of five.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"It has either a yellow or a green piece, but not both.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It has exactly one piece touching nothing.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"Any piece is touching at least two other pieces.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":false},{"text":"It cannot have two pieces of the same size, color, or orientation.","difficulty":"hard","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"No pieces touch a piece that has the same size, color, or orientation.","difficulty":"hard","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"It has a piece that is touching as many other pieces as it has pips.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"The number of flat pieces equals the number of upright pips.","difficulty":"hard","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"The total pip count is prime.","difficulty":"crazyHard","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"It has two pieces of the same color exclusive-or two pieces of the same size.","difficulty":"crazyHard","source":"Zendo Cards","usesSize":true,"usesPips":false},{"text":"The pip count of pieces pointing at no other pieces is three.","difficulty":"crazyHard","source":"Zendo Cards","usesSize":false,"usesPips":true},{"text":"The total non-blue pip count is prime.","difficulty":"crazyHard","source":"Zendo Cards","usesSize":false,"usesPips":true}], kinds=['easy','medium','mediumHard','hard','crazyHard'];
 var bridge=window.dilapidatedZendoBridge;
 var index=-1,visible=false,mode='classic',difficulties=['easy'],open=false,zendoActive=false;
 function node(id){return document.getElementById(id);}
 function isArray(x){return Object.prototype.toString.call(x)==='[object Array]';}
 function normalizeDifficulties(x){
  // Older boards without the field keep the original Easy default.
  // An explicitly empty array means the user deliberately disabled all levels.
  if(!isArray(x))return ['easy'];
  var result=[];
  for(var i=0;i<kinds.length;i++)if(x.indexOf(kinds[i])>=0)result.push(kinds[i]);
  return result;
 }
 function eligible(){
  var out=[];
  for(var i=0;i<rules.length;i++){
   var r=rules[i];
   if(difficulties.indexOf(r.difficulty)<0)continue;
   if(mode==='zendo20'&&(r.usesSize||r.usesPips))continue;
   out.push(i);
  }
  return out;
 }
 function compatible(i){return i>=0&&i<rules.length&&eligible().indexOf(i)>=0;}
 function sync(){
  node('zendoRulesToggle').textContent=open?'Close rule cards':'Rule cards';
  // Secret-rule editing belongs to the local Master, not a locked Remote Display.
  var allowed=!bridge||!bridge.canManage||bridge.canManage();
  root.style.display=open&&allowed?'block':'none';
  node('zendoRuleMode').value=mode;
  for(var i=0;i<kinds.length;i++)node('zendoDifficulty_'+kinds[i]).checked=difficulties.indexOf(kinds[i])>=0;
  var eligibleCount=eligible().length;
  node('zendoRuleCount').textContent=eligibleCount+' eligible rules';
  node('zendoRuleNext').disabled=eligibleCount===0;
  // A stored rule outside the active filters must not be exposed on import.
  var card=compatible(index)?rules[index]:null;
  node('zendoRuleText').textContent=card&&visible&&allowed?card.text:
    card?'Secret rule hidden.':'Choose a rule.';
  node('zendoRuleReveal').disabled=!card;
  node('zendoRuleReveal').textContent=visible?'Hide secret rule':'Reveal secret rule';
  // The rule belongs to the Master's local board, not to the stone-tray
  // visibility. Clear the text as well as hiding the card on Remote lock.
  var floating=node('zendoRuleCard'),show=!!(card&&visible&&allowed);
  floating.style.display=show?'block':'none';
  floating.setAttribute('aria-hidden',show?'false':'true');
  node('zendoRuleCardLabel').textContent=show?
    'ZENDO RULE · '+card.difficulty.toUpperCase():'';
  node('zendoRuleCardText').textContent=show?card.text:'';
  node('zendoRuleCardSource').textContent=show?card.source:'';
  // Preserve physical space above the palette on narrow, old Safari screens.
  var tray=node('zendoTray'),trayHeight=tray&&tray.offsetHeight||110;
  floating.style.bottom=(zendoActive?trayHeight+26:64)+'px';
 }
 function commit(patch){
  if(bridge&&bridge.patch){
   bridge.patch(patch);
   // The board may reject edits while a Remote peer owns authority.
   // Always reflect the actual board metadata rather than an uncommitted
   // local checkbox or secret-rule selection.
   if(bridge.metadata){load(bridge.metadata());return;}
  }
  sync();
 }
 function load(meta){
  meta=meta||{};
  index=typeof meta.zendoRuleIndex==='number'&&isFinite(meta.zendoRuleIndex)&&
    Math.floor(meta.zendoRuleIndex)===meta.zendoRuleIndex&&
    meta.zendoRuleIndex>=0&&meta.zendoRuleIndex<rules.length?meta.zendoRuleIndex:-1;
  visible=meta.zendoRuleVisible===true;
  if(meta.zendoPieceMode==='zendo20'||meta.zendoPieceMode==='both')mode=meta.zendoPieceMode;
  else mode='classic';
  difficulties=normalizeDifficulties(meta.zendoDifficulties);
  // Keep imported incompatible rules intact in the file, but do not reveal them.
  sync();
 }
 function nextCompatible(){
  var options=eligible(),without=[];
  for(var i=0;i<options.length;i++)if(options[i]!==index)without.push(options[i]);
  if(!without.length)without=options;
  return without.length?without[Math.floor(Math.random()*without.length)]:-1;
 }
 function replaceIncompatible(){
  // Modern Lighthouse does not invent a secret rule when the Master has
  // not selected one. Only replace an existing, now-incompatible card.
  if(index<0||compatible(index))return;
  index=nextCompatible();
  visible=index>=0;
 }
 function choose(){
  index=nextCompatible();
  visible=index>=0;
  commit({zendoRuleIndex:index,zendoRuleVisible:visible});
 }
 function difficultyChanged(){
  var next=[];
  for(var i=0;i<kinds.length;i++)if(node('zendoDifficulty_'+kinds[i]).checked)next.push(kinds[i]);
  // Modern Lighthouse permits an empty set and clears an incompatible rule.
  difficulties=next;
  replaceIncompatible();
  commit({zendoDifficulties:difficulties.slice(),zendoRuleIndex:index,zendoRuleVisible:visible});
 }
 function openRules(){if(bridge&&bridge.canManage&&!bridge.canManage()){open=false;sync();return;}open=true;sync();}
 function closeRules(){open=false;sync();}
 node('zendoRulesToggle').onclick=function(){if(open)closeRules();else openRules();};
 node('zendoRulesClose').onclick=closeRules;
 node('zendoRuleNext').onclick=choose;
 node('zendoRuleReveal').onclick=function(){if(compatible(index)){visible=!visible;commit({zendoRuleVisible:visible});}};
 node('zendoRuleCardHide').onclick=function(){
  if(compatible(index)&&visible&&(!bridge||!bridge.canManage||bridge.canManage())){
   visible=false;commit({zendoRuleVisible:false});
  }
 };
 node('zendoRuleMode').onchange=function(){
  mode=this.value==='zendo20'||this.value==='both'?this.value:'classic';
  replaceIncompatible();
  commit({zendoPieceMode:mode,zendoRuleIndex:index,zendoRuleVisible:visible});
 };
 for(var j=0;j<kinds.length;j++)node('zendoDifficulty_'+kinds[j]).onchange=difficultyChanged;
 window.DilapidatedZendoRules={load:load,setVisible:function(v){zendoActive=!!v;sync();},open:openRules,close:closeRules,eligible:eligible,rules:rules,choose:choose};
 load(bridge&&bridge.metadata?bridge.metadata():{});
 if(bridge&&bridge.visible)window.DilapidatedZendoRules.setVisible(bridge.visible());
 window.addEventListener('resize',sync,false);
}());