const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inspect,draft}=require('../task-scope');
const turn=text=>({sender:'user',text});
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