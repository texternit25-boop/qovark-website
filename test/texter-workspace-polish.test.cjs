'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../texter.js'),'utf8'),css=fs.readFileSync(require.resolve('../texter.css'),'utf8');
test('review mode navigation uses accessible actual buttons and restricted status',()=>{
 assert.match(js,/data-review-mode="documents" aria-pressed="true"/);
 assert.match(js,/data-review-mode="web" aria-pressed="false"/);
 assert.match(js,/modeDocs.hidden=chosenMode!==\'documents\';modeWeb.hidden=chosenMode!==\'web\'/);
 assert.doesNotMatch(js,/if\(!modePicked\)selectReviewMode\(\'web\'\)/);
 assert.match(js,/Web evidence history/);
 assert.match(js,/guidedPlaceholder.hidden=!guidedEntry.hidden/);
 assert.match(css,/\.tx-mode\[aria-pressed=true\].*border:2px solid var\(--accent\)/);
});
test('review history is filtered locally with owner and PIN checks before opening',()=>{
 assert.match(js,/savedChecks.filter\(c=>/);
 assert.match(js,/activeOwner!==api.uid\(\)\|\|api.allowed\?\.\(\)===false/);
 assert.match(js,/historyOwner!==uid\|\|locked/);
 assert.match(js,/clearMainHistory\(\);modePicked=false;selectReviewMode\(\'documents\'\)/);
 assert.match(js,/if\(c.task_id\)\{close\(\);api.openReport\(c\);return;\}/);
 assert.match(js,/open\(null,c.id\)/);
});
