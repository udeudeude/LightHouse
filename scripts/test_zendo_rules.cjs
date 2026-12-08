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
api.setVisible(false);
assert.equal(node('zendoRulesPanel').style.display,'none');
console.log('Zendo rules: source deck, difficulty, classic/2.0, secrecy and board metadata passed.');
