const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inspect,draft}=require('../task-scope');
const turn=text=>({sender:'user',text});
test('a sign-off in the same message preserves quantities and requirements',()=>{
  const info=inspect([turn('Prepare an inventory report. Shelf A has 12 units. Shelf B has 8 units. Include their total. I have provided everything. No more files.')]);
  assert.ok(info.complete && !info.waiting);
  const brief=draft({category:'Work & Operations'},info);
  assert.equal(brief.objective,'Prepare an inventory report.');
  assert.equal(brief.requirements,'Shelf A has 12 units.\nShelf B has 8 units.\nInclude their total.');
});
test('scope readiness and attribution',()=>{
  assert.equal(inspect([turn('Hi'),turn('📎 data.csv'),{sender:'ai',text:'Write a report'}]).goal,'');
  assert.equal(inspect([turn('Write a report')]).goal,'');
  assert.ok(inspect([turn('Write a report'),turn('About flood resilience')]).goal);
  const turns=[turn('Compare load cases for the north bridge.\nUse SI units.\n📎 data.csv'),
    {sender:'ai',text:'Mock suggestion: spend $1000. Have you finished adding supporting information?'},
    turn('Expected output: two-page PDF [file attached: data.csv]'),turn('Not yet')];
  assert.ok(inspect(turns).waiting);
  const info=inspect([...turns,turn('Done')]);
  assert.ok(info.complete&&!info.waiting);
  const brief=draft({category:'Engineering'},info);
  assert.equal(brief.objective,'Compare load cases for the north bridge.');
  assert.equal(brief.files,'data.csv');
  assert.equal(brief.output,'two-page PDF');
  assert.ok(brief.requirements.includes('SI units'));
  assert.ok(!JSON.stringify(brief).includes('1000'));
});
test('supporting information must be complete before generation',()=>{
 const base=[turn('Review the bridge design'),{sender:'ai',text:'Have you finished adding supporting information?'}];
 assert.equal(inspect(base).complete,false);
 for(const text of ['Yes, thanks!',"That's all I have for now.",'I have shared everything you need','Nimemaliza, hiyo ni yote.','No more files.'])assert.ok(inspect([...base,turn(text)]).complete,text);
 for(const text of ['Not yet','I have not uploaded everything','Do not go ahead','I still have one more file','Bado'])assert.ok(!inspect([...base,turn(text)]).complete,text);
 assert.ok(!inspect([...base,turn('Done'),turn('📎 new.pdf')]).complete);
});

test('handles casual readiness replies without treating incomplete uploads as ready',()=>{
 const goal=turn('Please proofread the attached document. [file attached: notes.pdf]');
 const prompt={sender:'ai',text:'Have you finished adding supporting information?'};
 for(const text of ['yes thats everything','im ready','Yes, ready now','Done with the supporting files',
   'all good','Ive uploaded everything','Thats all for now']) {
   const state=inspect([goal,prompt,turn(text)]);
   assert.ok(state.goal && state.complete && !state.waiting,text);
   assert.deepEqual(state.files,['notes.pdf']);
 }
 for(const text of ['im not really ready','thats everything except for one file','Go ahead when I upload the last file',
   'No, I havent uploaded everything','I have a final file to upload','Ready?']) {
   assert.equal(inspect([goal,prompt,turn(text)]).complete,false,text);
 }
 assert.equal(inspect([goal,turn('Looks good')]).complete,false);
 assert.equal(inspect([goal,prompt,turn('im ready'),turn('[file attached: notes.pdf]')]).complete,false);
});
