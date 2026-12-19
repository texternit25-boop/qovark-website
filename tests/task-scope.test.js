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