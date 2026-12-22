const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {test}=require('node:test');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('human review controls and routing are absent; current task reports and TEXTER stay mounted',()=>{
 const html=read('qovark-workspace.html'),texter=read('texter.js');
 for(const id of ['serviceCategoryGrid','bookingModalOverlay','expertCategoryPickerModal','blindReportUnlockModal','sendReportToExpertBtn','ctxSendToExpertBtn','blindRecoveryImportInput']){
  assert.ok(!html.includes('id="'+id+'"'),id);
 }
 assert.ok(!html.includes('/api/blind-services/'));
 assert.ok(!texter.includes('Earlier human reviews'));
 assert.ok(texter.includes("pane.replaceChildren(entry)"));
 for(const id of ['pagesServiceWorkList','pagesServiceWorkEmpty','servicesCategoryPane','navServices','pagesDeepAnalysisPanel'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(texter.includes("'/api/workspace/texter'"));
});
test('all public feature links point at TEXTER; older bookmarks redirect',()=>{
 const names=['index.html','about.html','faq.html','security.html','deep-analysis.html','fast-chat.html','files-and-pages.html','texter-recheck.html'];
 for(const name of names){
  const html=read(name);assert.ok(!html.includes('Expert Review'),name);assert.ok(!html.includes('/expert-review.html'),name);
 }
 assert.ok(read('expert-review.html').includes('url=/texter-recheck.html'));
 assert.ok(read('sitemap.xml').includes('/texter-recheck.html'));
});
