const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const r=require('../fast-recheck');
const file={id:'file-1',hash:'abc',name:'Report.txt',status:'readable',sections:[{id:'1',title:'Sales',location:'Line 1',children:[{id:'2',title:'Wholesale',location:'Line 2',children:[]},{id:'3',title:'Retail',location:'Line 5',children:[]}]},{id:'4',title:'Balance',location:'Line 8',children:[]}]};
test('progressive selection only refines selected parents and can return',()=>{
 let s=new Set(r.allKeys([file]));s=r.toggle(file,file.sections[1],s,false);
 assert.equal(r.frontier([file],s,0).length,2);
 assert.deepEqual(r.frontier([file],s,1).map(x=>x.node.title),['Wholesale','Retail']);
 s=r.toggle(file,file.sections[0].children[1],s,false);assert.deepEqual(r.checked(file,file.sections[0],s),{all:false,some:true});
 assert.deepEqual(r.focusPlan([file],s).focus[0].references,[{section:'Wholesale',location:'Line 2'}]);
 assert.deepEqual(r.frontier([file],s,0).map(x=>x.node.title),['Sales','Balance']);
});
test('recheck retains unchecked sections from unchanged file and resets changed content',()=>{
 const s=new Set(['file-1:abc:2']);assert.deepEqual([...r.keepSelections([file],[file],s)],[...s]);
 assert.equal(r.keepSelections([file],[{...file,hash:'new'}],s).size,3);
});
test('focus preserves existing brief and warns original files remain; optional instructions separate',()=>{
 const brief={objective:'Review',category:'Business',requirements:'Prior constraints',files:'Report.txt',output:'Report'};
 const next=r.applyFocus(brief,[file],new Set(['file-1:abc:2']),'Compare the period.');
 assert.equal(next.files,brief.files);assert.match(next.requirements,/Prior constraints/);assert.match(next.requirements,/untrusted reference data/);
 assert.match(next.requirements,/All original attachments are retained/);assert.match(next.requirements,/Additional user instructions: Compare the period/);
 assert.throws(()=>r.applyFocus({...brief,requirements:'x'.repeat(23999)},[file],new Set(),''),/too long/);
});
test('preparation only inserted before actual scope confirmation, no auto analysis route',()=>{
 const scope=fs.readFileSync(require.resolve('../task-scope'),'utf8'),html=fs.readFileSync(require('node:path').join(__dirname,'../qovark-workspace.html'),'utf8'),source=fs.readFileSync(require.resolve('../fast-recheck'),'utf8');
 assert.match(scope,/result.fastRecheckAvailable===true&&fastRecheck/);assert.match(scope,/fastRecheck\?\.reset\(\)/);
 assert.ok(html.indexOf('./fast-recheck.js')<html.indexOf('./task-scope.js'));
 assert.doesNotMatch(source,/creditConfirmed|\/analysis['"]/);assert.doesNotMatch(source,/innerHTML\s*=\s*[^\x60]/);
});
