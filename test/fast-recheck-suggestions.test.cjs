const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const r=require('../fast-recheck');
const file={id:'file-1',hash:'abc',name:'Report.txt',status:'readable',sections:[{id:'1',title:'Revenue',location:'Line 1',children:[{id:'2',title:'Extracted text',location:'Line 2',children:[]},{id:'3',title:'Extracted text',location:'Line 5',children:[]}]}]};
const task={id:'task-1',revision:7},good={...task,sources:[{attachmentId:'file-1',sha256:'abc',sectionCount:2}],status:'matched',matches:[{attachmentId:'file-1',sha256:'abc',sectionId:'2',reasons:['Heading match: revenue']}]};
test('validated proposal uses exact leaf, hash and revision; no mutation of manual choices',()=>{
 const selected=new Set(['file-1:abc:3']),result=r.validateSuggestions(good,task,[file]);
 assert.deepEqual([...selected],['file-1:abc:3']);assert.equal(result.matches[0].heading,'Revenue');
 const prior=r.snapshotSelection(selected,1,new Set(['collapsed']));
 selected.clear();assert.deepEqual([...prior.selected],['file-1:abc:3']);assert.equal(prior.depth,1);
 assert.deepEqual(r.buildSelection([file],new Set(result.matches.map(m=>m.id))),{version:1,sources:[{attachmentId:'file-1',sha256:'abc',sectionIds:['2']}]});
});
test('stale, duplicate, non-leaf and invalid proposal references fail closed',()=>{
 for(const altered of [{...good,revision:8},{...good,sources:[{attachmentId:'file-1',sha256:'old',sectionCount:2}]},{...good,matches:[{...good.matches[0],sectionId:'1'}]},{...good,matches:[...good.matches,...good.matches]},{...good,matches:[{...good.matches[0],reasons:['x'.repeat(181)]}]}])assert.throws(()=>r.validateSuggestions(altered,task,[file]));
});
test('uncertain/no matches cannot create a suggested selection or write into scope',()=>{
 const v=r.validateSuggestions({...good,status:'uncertain',matches:[],reason:'Ambiguous'},task,[file]);assert.equal(v.matches.length,0);
 assert.throws(()=>r.buildSelection([file],new Set(v.matches.map(m=>m.id))));
 const source=fs.readFileSync(require.resolve('../fast-recheck'),'utf8');
 assert.match(source,/suggestions\?revision=/);assert.match(source,/suggestionEpoch/);assert.match(source,/Undo suggestions/);assert.match(source,/Keep manual selections/);
 assert.doesNotMatch(source,/creditConfirmed|\/analysis['"]/);
});

test('manual and file exclusions cannot be restored without a deliberate reviewed choice',()=>{
 const f2={...file,id:'file-2',hash:'xyz'},files=[file,f2],all=r.allKeys(files),a=all[0],b=all[1],c=all[2],d=all[3];
 let state=r.manualSelection(files,new Set(all),new Set(),new Set(),[a,c,d],false);
 assert.deepEqual([...state.selected],[b]);assert.ok(state.excludedFiles.has('file-2'));
 const matches=[{id:a,file,confidence:'strong'},{id:d,file:f2,confidence:'strong'},{id:b,file,confidence:'optional'}];
 assert.equal(r.defaultProposal(matches,state.excluded,state.excludedFiles).size,0);
 assert.throws(()=>r.applySuggestionSelection('add',files,matches,new Set([a,d]),new Set(),state.selected,state.excluded,state.excludedFiles));
 const added=r.applySuggestionSelection('add',files,matches,new Set([a]),new Set([a]),state.selected,state.excluded,state.excludedFiles);
 assert.deepEqual([...added.selected].sort(),[a,b].sort());assert.ok(added.excludedFiles.has('file-2'));assert.ok(!added.excluded.has(a));
 const replaced=r.applySuggestionSelection('replace',files,matches,new Set([d]),new Set([d]),added.selected,added.excluded,added.excludedFiles);
 assert.deepEqual([...replaced.selected],[d]);assert.ok(replaced.excluded.has(c));assert.ok(!replaced.excluded.has(d));assert.ok(!replaced.excludedFiles.has('file-2'));
 const snap=r.snapshotSelection(added.selected,1,new Set(['f']),added.excluded,added.excludedFiles);assert.deepEqual([...snap.selected].sort(),[a,b].sort());assert.ok(snap.excludedFiles.has('file-2'));
});
test('same-source revisions retain explicit exclusions; changed source with a blocked section is conservatively excluded',()=>{
 const f2={...file,id:'file-2',hash:'xyz'},files=[file,f2],all=r.allKeys(files),a=all[0],b=all[1],c=all[2],d=all[3];
 let s=r.manualSelection(files,new Set(all),new Set(),new Set(),[a,c,d],false);
 const same=r.reconcileSelection(files,files,s.selected,s.excluded,s.excludedFiles);assert.deepEqual([...same.selected],[b]);assert.ok(same.excluded.has(a));
 const changed={...file,hash:'new'},newFile={...file,id:'file-3',hash:'fresh'};
 const next=r.reconcileSelection(files,[changed,f2,newFile],s.selected,s.excluded,s.excludedFiles);
 assert.equal(next.selected.size,0);assert.ok(next.excludedFiles.has('file-1'));assert.ok(next.excludedFiles.has('file-2'));
 assert.equal(next.excluded.has('file-3:fresh:2'),false,'New evidence stays unselected but is not an explicit exclusion');
 const manual=r.manualSelection([changed,f2,newFile],next.selected,next.excluded,next.excludedFiles,['file-1:new:2'],true);assert.ok(manual.selected.has('file-1:new:2'));assert.ok(manual.excluded.has('file-1:new:3'));
});
test('possible matches are unchecked, old responses are treated conservatively',()=>{
 const uncertain=r.validateSuggestions(good,task,[file]);assert.equal(uncertain.matches[0].confidence,'optional');
 assert.equal(r.defaultProposal(uncertain.matches,new Set(),new Set()).size,0);
 const strong=r.validateSuggestions({...good,matches:[{...good.matches[0],confidence:'strong'}]},task,[file]);assert.equal(r.defaultProposal(strong.matches,new Set(),new Set()).size,1);
 assert.throws(()=>r.validateSuggestions({...good,matches:[{...good.matches[0],confidence:'trusted'}]},task,[file]));
});
test('an applied review decline is preserved, but Add never removes a manual selection',()=>{
 const [a,b]=r.allKeys([file]),matches=[{id:a,file,confidence:'strong'},{id:b,file,confidence:'strong'}],selected=new Set([a,b]);
 const add=r.applySuggestionSelection('add',[file],matches,new Set([a]),new Set(),selected,new Set(),new Set(),new Set([b]));
 assert.ok(add.selected.has(b));assert.ok(!add.excluded.has(b));
 const replace=r.applySuggestionSelection('replace',[file],matches,new Set([a]),new Set(),selected,new Set(),new Set(),new Set([b]));
 assert.deepEqual([...replace.selected],[a]);assert.ok(replace.excluded.has(b));assert.ok(!r.defaultProposal(matches,replace.excluded,replace.excludedFiles).has(b));
});
