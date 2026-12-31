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
test('selected source references are separate from editable user instructions',()=>{
 const brief={objective:'Review',category:'Business',requirements:'Prior constraints',files:'Report.txt',output:'Report'};
 const selected=new Set(['file-1:abc:2']);
 const next=r.applyFocus(brief,[file],selected,'Compare the period.');
 assert.equal(next.files,brief.files);assert.equal(next.requirements,'Prior constraints\n\nCompare the period.');
 assert.doesNotMatch(next.requirements,/Wholesale|untrusted|Fast Recheck/);
 assert.deepEqual(r.buildSelection([file],selected),{version:1,sources:[{attachmentId:'file-1',sha256:'abc',sectionIds:['2']}]});
 assert.throws(()=>r.buildSelection([file],new Set()),/at least one/);
 assert.throws(()=>r.applyFocus({...brief,requirements:'x'.repeat(24000)},[file],selected,'more'),/too long/);
});
test('preparation only inserted before actual scope confirmation, no auto analysis route',()=>{
 const scope=fs.readFileSync(require.resolve('../task-scope'),'utf8'),html=fs.readFileSync(require('node:path').join(__dirname,'../qovark-workspace.html'),'utf8'),source=fs.readFileSync(require.resolve('../fast-recheck'),'utf8');
 assert.match(scope,/result.fastRecheckAvailable===true&&fastRecheck/);assert.match(scope,/fastRecheckSelection:preparedSelection/);assert.match(scope,/fastRecheck\?\.reset\(\{preserve\}\)/);
 assert.ok(html.indexOf('./fast-recheck.js')<html.indexOf('./task-scope.js'));
 assert.doesNotMatch(source,/creditConfirmed|\/analysis['"]/);assert.doesNotMatch(source,/innerHTML\s*=\s*[^\x60]/);
});

test('section counts use stable leaf selection across refinement and multiple files',()=>{
 const duplicate={...file,id:'file-2',hash:'xyz'};
 let selected=new Set(r.allKeys([file,duplicate]));
 assert.deepEqual(r.sectionCounts([file,duplicate],selected),{selected:6,available:6});
 selected=r.toggle(file,file.sections[0],selected,false);
 assert.deepEqual(r.sectionCounts([file],selected),{selected:1,available:3});
 assert.deepEqual(r.sectionCounts([file,duplicate],selected),{selected:4,available:6});
 r.frontier([file,duplicate],selected,2);
 assert.deepEqual(r.sectionCounts([file,duplicate],selected),{selected:4,available:6});
});
test('collapse controls are accessible and do not affect selection',()=>{
 const source=fs.readFileSync(require.resolve('../fast-recheck'),'utf8');
 assert.match(source,/aria-expanded/);assert.match(source,/aria-controls/);
 assert.match(source,/collapsed\.has\(groupKey\)/);
 assert.match(source,/group\.hidden=isCollapsed/);
});

test('navigation cache is bounded by account and task revision, never stored on disk',()=>{
 const source=fs.readFileSync(require.resolve('../fast-recheck'),'utf8'),scope=fs.readFileSync(require.resolve('../task-scope'),'utf8');
 assert.match(source,/while\(drafts.size>4\)/);assert.match(source,/cacheOwner!==uid\)\{close\(true\);drafts.clear/);
 assert.match(source,/saved.startsWith\(prefix\)&&saved!==id\)drafts.delete/);
 assert.match(scope,/owner===nextOwner&&api.uid\(\)===owner/);
 assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB/);
});
