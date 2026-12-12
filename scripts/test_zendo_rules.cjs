// Full Zendo rule deck and board-metadata parity checks, no browser required.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('dilapidated/zendo-rules.js','utf8');
new vm.Script(source);
assert.equal(/\b(?:let|const|class)\s+|=>/.test(source),false,'Older Safari syntax regression');
const nodes={};
function node(id){return nodes[id]||(nodes[id]={style:{},textContent:'',value:'',checked:false,disabled:false});}
for(const id of ['zendoRulesPanel','zendoRulesToggle','zendoRulesClose','zendoRuleMode',
 'zendoRuleCount','zendoRuleNext','zendoRuleReveal','zendoRuleText',
 'zendoDifficulty_easy','zendoDifficulty_medium','zendoDifficulty_mediumHard',
 'zendoDifficulty_hard','zendoDifficulty_crazyHard'])node(id);
const meta={zendoRuleIndex:-1,zendoRuleVisible:false,
  zendoPieceMode:'classic',zendoDifficulties:['easy']};
const updates=[];
const window={dilapidatedZendoBridge:{
 metadata(){return meta;},visible(){return true;},
 patch(fields){Object.assign(meta,fields);updates.push(fields);
   if(window.DilapidatedZendoRules)window.DilapidatedZendoRules.load(meta);}
}};
vm.runInNewContext(source,{document:{getElementById:node},window,Math,isFinite,JSON});
const api=window.DilapidatedZendoRules;
assert.equal(api.rules.length,122,'Rule order must match modern Lighthouse');
assert.equal(api.eligible().length,92,'92 Easy rules from source deck');
assert.ok(api.rules.some(r=>r.usesSize)&&api.rules.some(r=>r.usesPips));
node('zendoRulesToggle').onclick();
assert.equal(node('zendoRulesPanel').style.display,'block');
node('zendoRuleMode').value='zendo20';
node('zendoRuleMode').onchange();
assert.equal(meta.zendoPieceMode,'zendo20');
assert.ok(api.eligible().every(i=>!api.rules[i].usesSize&&!api.rules[i].usesPips));
node('zendoRuleNext').onclick();
assert.ok(meta.zendoRuleIndex>=0);
assert.equal(meta.zendoRuleVisible,true);
assert.notEqual(node('zendoRuleText').textContent,'Choose a rule.');
const first=meta.zendoRuleIndex;
node('zendoRuleNext').onclick();
assert.notEqual(meta.zendoRuleIndex,first,'next rule should avoid the current card');
node('zendoRuleReveal').onclick();
assert.equal(meta.zendoRuleVisible,false);
assert.equal(node('zendoRuleText').textContent,'Secret rule hidden.');
api.load({zendoRuleIndex:121,zendoRuleVisible:true,zendoPieceMode:'classic',
 zendoDifficulties:['crazyHard']});
assert.equal(api.rules[121].difficulty,'crazyHard');
assert.equal(node('zendoRuleText').textContent,api.rules[121].text);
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

// Re-enabling a difficulty automatically selects an eligible rule, just as
// modern Lighthouse does after a difficulty/mode change.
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
window.dilapidatedZendoBridge.canManage=()=>false;
api.open();
assert.equal(node('zendoRulesPanel').style.display,'none',
 'Remote-locked displays must not disclose private Master rules');
window.dilapidatedZendoBridge.canManage=()=>true;
console.log('Zendo rules: source deck, difficulty, classic/2.0, secrecy and board metadata passed.');
