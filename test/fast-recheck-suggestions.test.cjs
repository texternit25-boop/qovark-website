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
