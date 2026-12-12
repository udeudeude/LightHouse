// Full Zendo rule deck and board-metadata parity checks, no browser required.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('dilapidated/zendo-rules.js','utf8');
new vm.Script(source);
assert.equal(/\b(?:let|const|class)\s+|=>/.test(source),false,'Older Safari syntax regression');
const nodes={};
function node(id){return nodes[id]||(nodes[id]={style:{},textContent:'',value:'',checked:false,disabled:false,
  attrs:{},setAttribute(k,v){this.attrs[k]=v;}});}
for(const id of ['zendoRulesPanel','zendoRulesToggle','zendoRulesClose','zendoRuleMode',
 'zendoRuleCount','zendoRuleNext','zendoRuleReveal','zendoRuleText',
 'zendoRuleCard','zendoRuleCardLabel','zendoRuleCardText','zendoRuleCardSource',
 'zendoRuleCardHide','zendoTray',
 'zendoDifficulty_easy','zendoDifficulty_medium','zendoDifficulty_mediumHard',
 'zendoDifficulty_hard','zendoDifficulty_crazyHard'])node(id);
const meta={zendoRuleIndex:-1,zendoRuleVisible:false,
  zendoPieceMode:'classic',zendoDifficulties:['easy']};
const updates=[];
const window={addEventListener(){},dilapidatedZendoBridge:{
 metadata(){return meta;},visible(){return true;},
 patch(fields){Object.assign(meta,fields);updates.push(fields);
   if(window.DilapidatedZendoRules)window.DilapidatedZendoRules.load(meta);}
}};
vm.runInNewContext(source,{document:{getElementById:node},window,Math,isFinite,JSON});
const api=window.DilapidatedZendoRules;
assert.equal(api.rules.length,122,'Rule order must match modern Lighthouse');
// Guard the entire canonical rule deck, not merely its length or counts.
// A changed translation, difficulty or size/pips flag can silently corrupt
// saved rule indexes and reveal ineligible Zendo 2.0 cards.
const modern=fs.readFileSync('lib/ui/zendo_rule_library.dart','utf8');
const modernRules=[...modern.matchAll(/ZendoRule\\(\\s*text:\\s*'((?:\\\\'|[^'])*)',\\s*difficulty:\\s*ZendoRuleDifficulty\\.(\\w+),\\s*source:\\s*(\\w+),([\\s\\S]*?)\\),/g)].map(m=>({
 text:m[1].replace(/\\\\'/g,"'"),difficulty:m[2],
 source:m[3]==='_induction'?'Induction':'Zendo Cards',
 usesSize:/usesSize:\\s*true/.test(m[4]),usesPips:/usesPips:\\s*true/.test(m[4])
}));
assert.equal(modernRules.length,122,'Modern rule parser must match all source cards');
assert.deepEqual(Array.from(api.rules,r=>({text:r.text,difficulty:r.difficulty,
 source:r.source,usesSize:r.usesSize,usesPips:r.usesPips})),modernRules,
 'all 122 rule texts, difficulties, sources and flags must exactly match modern');
assert.equal(api.eligible().length,92,'92 Easy rules from source deck');
assert.ok(api.rules.some(r=>r.usesSize)&&api.rules.some(r=>r.usesPips));
node('zendoRulesToggle').onclick();
assert.equal(node('zendoRulesPanel').style.display,'block');
node('zendoRuleMode').value='zendo20';
node('zendoRuleMode').onchange();
assert.equal(meta.zendoPieceMode,'zendo20');
assert.equal(meta.zendoRuleIndex,-1,'changing piece mode must not invent a secret rule');
assert.ok(api.eligible().every(i=>!api.rules[i].usesSize&&!api.rules[i].usesPips));
node('zendoRuleNext').onclick();
assert.ok(meta.zendoRuleIndex>=0);
assert.equal(meta.zendoRuleVisible,true);
assert.notEqual(node('zendoRuleText').textContent,'Choose a rule.');
assert.equal(node('zendoRuleCard').style.display,'block',
  'the Master rule remains visible on the board independently of the picker');
assert.equal(node('zendoRuleCardText').textContent,api.rules[meta.zendoRuleIndex].text);
assert.equal(node('zendoRuleCard').attrs['aria-hidden'],'false');
const first=meta.zendoRuleIndex;
node('zendoRuleNext').onclick();
assert.notEqual(meta.zendoRuleIndex,first,'next rule should avoid the current card');
node('zendoRuleReveal').onclick();
assert.equal(meta.zendoRuleVisible,false);
assert.equal(node('zendoRuleText').textContent,'Secret rule hidden.');
assert.equal(node('zendoRuleCard').style.display,'none',
  'hiding the secret rule removes its free-standing card');
assert.equal(node('zendoRuleCardText').textContent,'',
  'hiding a rule clears the secret text rather than merely concealing it');
api.load({zendoRuleIndex:121,zendoRuleVisible:true,zendoPieceMode:'classic',
 zendoDifficulties:['crazyHard']});
assert.equal(api.rules[121].difficulty,'crazyHard');
assert.equal(node('zendoRuleText').textContent,api.rules[121].text);
assert.equal(node('zendoRuleCardText').textContent,api.rules[121].text);
node('zendoRuleCardHide').onclick();
assert.equal(meta.zendoRuleVisible,false,
  'a card can be hidden without reopening the Zendo settings panel');
assert.equal(node('zendoRuleCard').style.display,'none');
node('zendoDifficulty_easy').checked=true;
node('zendoDifficulty_crazyHard').checked=true;
node('zendoDifficulty_easy').onchange();
assert.ok(meta.zendoDifficulties.includes('crazyHard')&&meta.zendoDifficulties.includes('easy'));
// All five difficulty boxes may be unchecked, as in modern Lighthouse.
// The empty choice is persisted, survives reload and cannot draw a card.
for(const name of ['easy','medium','mediumHard','hard','crazyHard'])
  node('zendoDifficulty_'+name).checked=false;
node('zendoDifficulty_easy').onchange();
assert.equal(meta.zendoDifficulties.length,0);
assert.equal(meta.zendoRuleIndex,-1);
assert.equal(meta.zendoRuleVisible,false);
assert.equal(node('zendoRuleCount').textContent,'0 eligible rules');
assert.equal(node('zendoRuleNext').disabled,true,'no draw when no levels selected');
api.choose();
assert.equal(meta.zendoRuleIndex,-1);
assert.equal(meta.zendoRuleVisible,false);
api.load(meta);
assert.equal(api.eligible().length,0,'an empty saved array must survive load');
assert.equal(node('zendoDifficulty_easy').checked,false);

// Imported metadata can retain a historical rule index, but must not expose
// a secret card that the currently selected filters exclude.
api.load({zendoRuleIndex:121,zendoRuleVisible:true,zendoPieceMode:'zendo20',
  zendoDifficulties:[]});
assert.equal(node('zendoRuleReveal').disabled,true);
assert.equal(node('zendoRuleText').textContent,'Choose a rule.');
const beforeRejectedReveal=updates.length;
node('zendoRuleReveal').onclick();
assert.equal(updates.length,beforeRejectedReveal);
assert.equal(node('zendoRuleText').textContent,'Choose a rule.');

// Re-enabling a difficulty replaces an existing incompatible rule, as
// modern Lighthouse does. It must not select a brand-new rule from none.
node('zendoDifficulty_medium').checked=true;
node('zendoDifficulty_medium').onchange();
assert.deepEqual(Array.from(meta.zendoDifficulties),['medium']);
assert.ok(meta.zendoRuleIndex>=0);
assert.equal(api.rules[meta.zendoRuleIndex].difficulty,'medium');
assert.equal(meta.zendoRuleVisible,true);
node('zendoRuleMode').value='zendo20';
node('zendoRuleMode').onchange();
assert.ok(meta.zendoRuleIndex>=0);
assert.equal(api.rules[meta.zendoRuleIndex].usesSize,false);
assert.equal(api.rules[meta.zendoRuleIndex].usesPips,false);
node('zendoRuleReveal').onclick();
assert.equal(node('zendoRuleCard').style.display,'none');
api.load({zendoRuleIndex:-1,zendoRuleVisible:false,zendoPieceMode:'classic',
  zendoDifficulties:['easy']});
node('zendoRuleMode').value='zendo20';
node('zendoRuleMode').onchange();
assert.equal(meta.zendoRuleIndex,-1,
  'a mode switch must not generate a rule when none is active');
assert.equal(node('zendoRuleCard').style.display,'none');

// A paired, Remote-locked board rejects patches. Its local picker must
// immediately return to the authority's saved metadata, not show fake edits.
const originalPatch=window.dilapidatedZendoBridge.patch;
api.load(meta);
const lockedBefore=JSON.stringify(meta);
window.dilapidatedZendoBridge.patch=function(){};
node('zendoDifficulty_medium').checked=false;
node('zendoDifficulty_easy').checked=false;
node('zendoDifficulty_medium').onchange();
assert.equal(JSON.stringify(meta),lockedBefore);
assert.equal(node('zendoDifficulty_medium').checked,true,
  'rejected Remote edit must restore the actual board filter');
window.dilapidatedZendoBridge.patch=originalPatch;

// Missing legacy metadata still defaults to Easy, unlike an explicit [].
api.load({});
assert.equal(node('zendoDifficulty_easy').checked,true);
assert.equal(api.eligible().length,92);
api.setVisible(false);
assert.equal(node('zendoRulesPanel').style.display,'block',
 'Master rule selection remains accessible without a visible stone overlay');
api.close();
assert.equal(node('zendoRulesPanel').style.display,'none');
api.open();
assert.equal(node('zendoRulesPanel').style.display,'block');
api.close();
api.load({zendoRuleIndex:0,zendoRuleVisible:true,zendoPieceMode:'classic',
 zendoDifficulties:['easy']});
assert.equal(node('zendoRuleCardText').textContent,api.rules[0].text);
window.dilapidatedZendoBridge.canManage=()=>false;
api.open();
assert.equal(node('zendoRulesPanel').style.display,'none',
 'Remote-locked displays must not disclose private Master rules');
assert.equal(node('zendoRuleCard').style.display,'none',
 'Remote-locked displays must not show a previously visible secret card');
assert.equal(node('zendoRuleCardText').textContent,'',
 'Remote lock must erase cached secret text from the visible DOM');
assert.equal(node('zendoRuleText').textContent,'Secret rule hidden.',
 'Remote lock must also erase secret text in the closed picker');
window.dilapidatedZendoBridge.canManage=()=>true;
console.log('Zendo rules: source deck, difficulty, classic/2.0, secrecy and board metadata passed.');
