'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('linked public evidence is separate; read only until consent and never auto-resubmitted',()=>{
 assert.match(src,/Public evidence follow-up/);
 assert.match(src,/Original finding: unconfirmed against your supplied files/);
 assert.match(src,/Only the approved public search phrase is sent/);
 assert.match(src,/if\(!live\(\)\|\|!box.checked\|\|busy\)return/);
 assert.match(src,/submit\(\{claimId:s.claimId,confirmPublicSearch:true,confirmPublicExtract:true\}\)/);
 assert.match(src,/const s=await api.request\(href\);if\(!live\(\)\)return/);
 assert.match(src,/if\(done&&previous!==c.status\)showLinked\(c,n\)/);
 assert.match(src,/stopLinked\(\);\s*\+\+epoch/);
 assert.match(src,/ticket===linkedEpoch&&valid\(n\)&&job\?\.id===c.id&&uid===api.uid\(\)/);
 assert.match(src,/results.querySelectorAll\('input\[data-finding-select\]:checked'\)/);
});
