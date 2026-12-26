const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('qovark-workspace.html'),ui=read('standalone-analysis.js'),analysis=read('task-analysis.js'),tasks=read('workspace-tasks.js'),reports=read('workspace-reports.js');
test('central navigation opens independent analysis and cannot reopen active conversation',()=>{
 const center=html.slice(html.indexOf("  centerNavBtn?.addEventListener('click', () => {"),html.indexOf("  navPages?.addEventListener"));
 assert.match(center,/switchTab\(2,\{standalone:true\}\)/);
 assert.doesNotMatch(center,/openActiveAnalysis|setTimeout\(hideHUD/);
 assert.match(html,/index === 2 && options.standalone\) \{\s*standaloneAnalysisPage.classList.add\('active'\)/);
 assert.match(html,/index === 2 && options.taskAnalysis/);
 assert.match(html,/if \(!options.pinAuthorized && \(requiresPin \|\| mustCreatePinForDeepWork\)\)/);
});
test('direct scopes are never generated from chat or routed to the old analysis endpoint',()=>{
 assert.match(ui,/const endpoint='\/api\/workspace\/standalone-analysis'/);
 assert.doesNotMatch(ui,/\/api\/intellix\/submit|\/api\/workspace\/tasks\/scope\/generate|creditConfirmed/);
 assert.match(ui,/requestId\|\|=crypto.randomUUID\(\)/);
 assert.match(ui,/scope_confirmed_at/);
 assert.match(analysis,/body.set\('creditConfirmed','true'\)/);
 assert.match(analysis,/api.request\('\/api\/workspace\/tasks\/'\+current.id\+'\/analysis'/);
 assert.match(html,/back:task=>window.isQovarkStandaloneAnalysis\?\.\(task\)\?switchTab\(2,\{standalone:true\}\)/);
});
test('direct analyses stay out of conversation task rail and their versions appear in standalone Pages',()=>{
 assert.match(tasks,/result.tasks.filter\(t=>!\/\^analysis_/);
 assert.match(tasks,/result.trashed\|\|\[\]\).filter\(t=>!\/\^analysis_/);
 assert.match(reports,/populate\('draft',drafts.filter\(item=>\/\^analysis_/);
 assert.match(reports,/populate\('final',finals.filter\(item=>\/\^analysis_/);
 assert.match(reports,/taskDocuments.has\(page.id\)/);
});
test('identity changes reset source, abort pending results, and fail closed',()=>{
 assert.match(ui,/ticket\+\+;listRequest\?\.abort\(\);saveRequest\?\.abort\(\)/);
 assert.match(ui,/owner=uid\|\|null;requestId=null;pending=false;canPrepare=false;form.reset\(\)/);
 assert.match(ui,/if\(!valid\(epoch,uid\)\|\|controller.signal.aborted\)return/);
 assert.match(ui,/canPrepare=r.canPrepare===true/);
 assert.match(ui,/file.size>4096/);
});
