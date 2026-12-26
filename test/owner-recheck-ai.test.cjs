const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('only server-authorized AI-assisted owner test exposes the explicit external-processing confirmation',()=>{
 assert.match(js,/pilotAI=c\.aiAssisted===true/);
 assert.match(js,/betaAI=beta&&pilotAI/);
 assert.match(js,/external AI service/);
 assert.match(js,/Confirm fictional files and reserve 1 internal test credit/);
 assert.match(js,/if\(!canProcess\(\)\|\|!valid\(n\)\|\|!form\.elements\.credit\.checked/);
 assert.match(js,/if\(betaAI\)data\.set\('fictionalTestConfirmed','true'\)/);
 assert.match(js,/c\.events\.includes\('model-reviewed'\)/);
 assert.match(js,/AI-assisted check saved/);
});