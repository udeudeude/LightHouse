// M09 guardrail: locale catalog and old-Safari syntax are independent of UI tests.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('dilapidated/language-accessibility.js','utf8');
const board=fs.readFileSync('dilapidated/board.html','utf8');
const modern=fs.readFileSync('lib/application/app_language.dart','utf8');
new vm.Script(source);
assert.doesNotMatch(source,/\b(?:const|let|class)\s|=>|\.replaceAll\(/,
 'New accessibility layer must remain old-Safari-compatible ES5');
assert.match(board,/<script src="language-ui\.js"><\/script><script src="language-accessibility\.js"><\/script>/);
const match=/var keys=(\[[^\n]+\]);\n var values=(\{[^\n]+\}),guides=(\{[^\n]+\});/.exec(source);
assert.ok(match,'Missing externally verifiable locale tables');
const keys=JSON.parse(match[1]),values=JSON.parse(match[2]),guides=JSON.parse(match[3]);
assert.equal(new Set(keys).size,keys.length,'Duplicate English locale key');
const locales=['es','ja','de','fr','nl','pt','zh','it','tok'];
assert.deepEqual(Object.keys(values).sort(),locales.slice().sort());
assert.deepEqual(Object.keys(guides).sort(),locales.slice().sort());
for(const code of locales){
 assert.ok(modern.includes("'"+code+"'"),'Language missing from modern source: '+code);
 assert.equal(values[code].length,keys.length,'Incomplete '+code+' status/navigation catalog');
 for(const value of values[code])assert.ok(typeof value==='string'&&value.trim().length,
  'Missing '+code+' localization');
 assert.equal(guides[code].length,3,'Missing '+code+' accessible help panels');
 for(const text of guides[code])assert.ok(text.length>=(code==='ja'||code==='zh'?20:60),
  'Incomplete '+code+' guide');
}
for(const key of ['Menu','Close','Find a command','No commands match your search',
 'Controls and shortcuts','Remote disconnected.','Toys inactive.','Board safety',
 'Help: essential gestures','Help: keyboard shortcuts','Help: storage and pairing']){
 assert.ok(keys.includes(key),'Critical accessible key omitted: '+key);
}
console.log('M09: ten source-ordered locales, complete high-use translations, ES5 syntax and help texts passed');
