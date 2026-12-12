// Portable saved-board archive acceptance for the historical ES5 board.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('dilapidated/board.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
assert.equal(/\b(?:let|const|class)\s+|=>/.test(script),false,
 'Board must remain compatible with old JavaScript engines');
const key='dilapidated-named-boards-v1';
const primary='dilapidated-lighthouse-v1';
function board(title){
 return JSON.stringify({shapes:[],ppm:4,grid:'none',ox:0,oy:0,
  snap:false,checkerUnderlays:false,title,tableData:{}});
}
function launch(initial,options={}){
 const saved=Object.assign(Object.create(null),initial||{});
 const ui=Object.create(null),prompts=[],confirms=[],copies=[],rawCopies=[];
 let incoming=null;
 const graphics=new Proxy({}, {get(target,prop){
  return target[prop]||function(){return {width:0};};
 }});
 const canvas={width:0,height:0,getContext(){return graphics;},addEventListener(){}};
 const document={
  // Runtime needle controls attach mouse listeners to document.
  addEventListener(){},
  body:{appendChild(){},removeChild(){}},
  createElement(){return {style:{},click(){}};},
  getElementById(id){
   if(id==='c')return canvas;
   assert.ok(html.includes('id="'+id+'"'),'Missing control '+id);
   if(!ui[id])ui[id]={style:{},value:'',innerHTML:'',textContent:'',files:[],
    onclick:null,onchange:null};
   return ui[id];
  }
 };
 const window={innerWidth:320,innerHeight:480,addEventListener(){}};
 class FileReader {
  readAsText(file) {
   this.result=file.text;
   if(file.fail)this.onerror();
   else this.onload();
  }
 }
 const context={window,document,navigator:{userAgent:'iPad OS 9_3_5'},
  localStorage:{
   getItem(k){return Object.prototype.hasOwnProperty.call(saved,k)?saved[k]:null;},
   setItem(k,v){if(options.failWrite&&k===key)throw Error('quota exceeded');saved[k]=String(v);}
  },
  Date,Math,JSON,FileReader,
  setInterval(){return 1;},clearInterval(){},
  prompt(message,data){
   prompts.push(message);
   if(message.indexOf('Paste a Dilapidated saved-board archive')===0)return incoming;
   if(message.indexOf('Copy saved-board archive JSON:')===0){copies.push(data);return null;}
   if(message.indexOf('Copy raw ')===0||message.indexOf('Copy damaged autosave text:')===0){rawCopies.push(data);return null;}
   return null;
  },
  confirm(message){
   confirms.push(message);
   if(options.onConfirm)options.onConfirm(saved);
   return !options.cancel;
  },
  alert(message){throw Error('Unexpected alert: '+message);}
 };
 vm.runInNewContext(script,context,{filename:'dilapidated/board.html'});
 return {saved,ui,prompts,confirms,copies,rawCopies,
  paste(raw){incoming=raw;this.click('importNamedArchive');},
  click(id){assert.equal(typeof ui[id].onclick,'function',id+' clickable');ui[id].onclick();},
  file(raw,name='portable.json'){
   ui.namedArchiveFile.files=[{name,size:raw.length,text:raw}];
   assert.equal(typeof ui.namedArchiveFile.onchange,'function');
   ui.namedArchiveFile.onchange();
  }
 };
}
const original=board('Original'),updated=board('Updated'),other=board('Other');
let app=launch({[key]:JSON.stringify({Existing:original})});
const firstRaw=app.saved[key];
app.paste(JSON.stringify({Existing:updated,Other:other}));
let directory=JSON.parse(app.saved[key]);
assert.equal(directory.Existing,original,'conflicting original must survive import');
assert.equal(directory['Existing (imported 2)'],updated,'conflict needs a distinct name');
assert.equal(directory.Other,other,'unrelated board must import');
assert.match(app.ui.namedStatus.textContent,/Imported 2 saved boards; 1 conflicts renamed/);
assert.equal(app.saved[primary]===undefined||JSON.parse(app.saved[primary]).shapes.length===0,true,
 'import must not replace the live board');
const once=app.saved[key];
app.paste(JSON.stringify({Existing:updated,Other:other}));
assert.equal(app.saved[key],once,'repeating archive must not create duplicates');
assert.match(app.ui.namedStatus.textContent,/already exist/);
app.click('exportNamedArchive');
assert.equal(app.copies.length,1,'copy fallback is necessary on older Safari');
assert.equal(JSON.parse(app.copies[0]).Existing,original);
assert.equal(JSON.parse(app.copies[0])['Existing (imported 2)'],updated);
// A seemingly readable directory with a corrupt saved table must not be
// advertised as an archive that can actually be restored.
const badExport=launch({[key]:JSON.stringify({Broken:'{bad'})});
badExport.click('exportNamedArchive');
assert.equal(badExport.copies.length,0);
assert.match(badExport.ui.namedStatus.textContent,/Could not export saved boards/);
assert.equal(badExport.saved[key],JSON.stringify({Broken:'{bad'}));
app.file(JSON.stringify({FromFile:board('File imported')}));
assert.equal(JSON.parse(app.saved[key]).FromFile,board('File imported'),
 'FileReader-based archive import must work without clipboard access');
const safe=app.saved[key];
for(const archive of [
 '{broken',
 JSON.stringify({Malicious:'{bad'}),
 JSON.stringify({Broken:JSON.stringify({shapes:[{size:null,x:0,y:0}]})}),
 JSON.stringify({New:'no valid board'}),
 JSON.stringify({}),
]){
 app.paste(archive);
 assert.equal(app.saved[key],safe,'malformed or empty archive must not damage saved boards');
}
app.paste(JSON.stringify({Broken:JSON.stringify({shapes:[{x:0,y:0,size:0,group:'orphan',groupKind:'nest'}]})}));
assert.equal(app.saved[key],safe,'invalid structure must abort the entire import');
assert.match(app.ui.namedStatus.textContent,/Archive import failed/);
app=launch({[key]:firstRaw},{cancel:true});
app.paste(JSON.stringify({Other:other}));
assert.equal(app.saved[key],firstRaw,'cancel must not write');
app=launch({[key]:firstRaw},{onConfirm(saved){
 saved[key]=JSON.stringify({Existing:original,Peer:board('Peer')});
}});
app.paste(JSON.stringify({Other:other}));
assert.equal(JSON.parse(app.saved[key]).Peer,board('Peer'));
assert.equal(Object.prototype.hasOwnProperty.call(JSON.parse(app.saved[key]),'Other'),false,
 'an overlapping Safari tab update must not be overwritten');
assert.match(app.ui.namedStatus.textContent,/Another tab changed/);
app=launch({[key]:firstRaw},{failWrite:true});
app.paste(JSON.stringify({Other:other}));
assert.equal(app.saved[key],firstRaw,'storage quota error must preserve original directory');
assert.match(app.ui.namedStatus.textContent,/Could not update named boards/);

// A single invalid saved board must not trap the rest of a readable library.
// Recovery archives the original byte-for-byte before preserving valid entries.
const damagedKey='dilapidated-named-boards-damaged-v1';
const mixed=JSON.stringify({Good:original,Bad:'{broken',Another:other});
app=launch({[key]:mixed});
app.click('archiveDamagedNamed');
assert.equal(app.saved[damagedKey],mixed,'the full damaged original must survive');
assert.equal(JSON.parse(app.saved[key]).Good,original);
assert.equal(JSON.parse(app.saved[key]).Another,other);
assert.equal(Object.keys(JSON.parse(app.saved[key])).length,2,
 'the invalid entry must be quarantined rather than rewritten into the live list');
assert.match(app.ui.namedStatus.textContent,/Recovered 2 valid saved boards/);
app.click('exportNamedArchive');
assert.equal(JSON.parse(app.copies[0]).Good,original,
 'rescued boards must be exportable as a new valid portable archive');
app=launch({[key]:mixed},{cancel:true});
app.click('archiveDamagedNamed');
assert.equal(app.saved[key],mixed,'cancelled recovery must not alter the saved list');
assert.equal(app.saved[damagedKey],undefined,'cancelled recovery must not archive data');
app=launch({[key]:mixed},{onConfirm(saved){
 saved[key]=JSON.stringify({Peer:other});
}});
app.click('archiveDamagedNamed');
assert.equal(JSON.parse(app.saved[key]).Peer,other,
 'concurrent Safari changes must survive recovery');
assert.equal(app.saved[damagedKey],undefined,
 'a detected competing write must not create an obsolete archive');
assert.match(app.ui.namedStatus.textContent,/Another tab changed/);
app=launch({[key]:mixed},{failWrite:true});
app.click('archiveDamagedNamed');
assert.equal(app.saved[key],mixed,
 'storage quota failure must preserve the original damaged directory');
assert.equal(app.saved[damagedKey],mixed,
 'the last safe original must remain archived when recovery cannot write');
app=launch({[key]:mixed,[damagedKey]:'another archive'});
app.click('archiveDamagedNamed');
assert.equal(app.saved[key],mixed,'a previous distinct damaged archive must not be replaced');
assert.equal(app.saved[damagedKey],'another archive');
app=launch({[key]:firstRaw});
app.click('archiveDamagedNamed');
assert.equal(app.saved[key],firstRaw,'a valid directory must never be reset');
assert.equal(app.saved[damagedKey],undefined);

// Raw recovery text must preserve malformed JSON byte-for-byte rather than
// passing it through serialization or changing local storage.
const originalBad='{"truncated":';
const archivedBad='{"past":';
app=launch({[key]:originalBad,[damagedKey]:archivedBad});
app.click('downloadNamedRaw');
app.click('downloadArchivedNamedRaw');
assert.deepEqual(app.rawCopies,[originalBad,archivedBad]);
assert.equal(app.saved[key],originalBad);
assert.equal(app.saved[damagedKey],archivedBad);
assert.match(app.ui.namedStatus.textContent,/recovery text/);
const damagedAutosave='{"shapes":[{"broken":';
app=launch({[primary]:damagedAutosave});
app.click('downloadDamaged');
assert.equal(app.rawCopies[0],damagedAutosave);
assert.equal(app.saved[primary],damagedAutosave);
assert.match(app.ui.recoveryReason.textContent,/original remains stored/);
console.log('Dilapidated archive and raw damaged-data backup acceptance passed');
