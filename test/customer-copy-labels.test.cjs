'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const {derive,renderCard}=require('../workspace-beta-usage.js');
test('usage cards preserve actual balances, reserved and used count, and closed access without provisional credits',()=>{
 const nodes={};const host={dataset:{},querySelector(s){return nodes[s]||=( {textContent:'',firstElementChild:{style:{}}} )}};
 const get=k=>nodes['[data-bu="'+k+'"]'].textContent;
 renderCard(host,derive('client',{enabled:false,processing_enabled:false,planned_chat_daily:4,planned_analysis_weekly:2}));
 assert.equal(get('status'),'Processing unavailable');assert.match(get('chat-detail'),/not active/);assert.equal(get('wallet'),'Not available');assert.match(get('wallet-detail'),/No credits available/);assert.equal(get('analysis-time'),'No reset scheduled');
 renderCard(host,derive('client',{enabled:true,processing_enabled:true,cohort:'tester',chat_limit:4,chat_remaining:3,chat_reset:'2026-12-25T00:00:00Z',analysis_limit:2,analysis_remaining:1,analysis_reset:'2026-12-28T00:00:00Z',wallet_available:1,wallet_reserved:0}));
 assert.equal(get('chat'),'3 / 4');assert.equal(get('analysis'),'1 / 2');assert.equal(get('wallet'),'1 / 2');assert.match(get('wallet-detail'),/0 reserved · 1 used/);assert.match(get('status'),/limited beta/);
 renderCard(host,derive('admin',null));assert.equal(get('status'),'Administrator access');assert.equal(get('wallet'),'Managed');
});
test('report progress neutralizes exact developer label only, preserves credit release/no retry, unknown snapshot messages',()=>{
 const src=read('workspace-reports.js'),impl=src.slice(src.indexOf('  function reportProgressLabel('),src.indexOf('  window.mountWorkspaceReports'));
 const ctx=vm.createContext({});vm.runInContext(impl,ctx);let f=ctx.reportProgressLabel;
 assert.equal(f({message:'Local beta analysis stopped without a complete report. Reserved credit released; no automatic retry.'}),'Analysis stopped before a complete report was ready. Reserved credit released; no automatic retry.');
 assert.equal(f({message:'Credit settlement pending.'}),'Credit settlement pending.');
 assert.equal(f({stage:'preparing_report'}),'preparing report');
 assert.match(src,/snapshot.status==='failed'&&\/\^BETA_\//);assert.match(src,/credit_status=snapshot.status==='completed'\?'settled':'released'/);
 assert.match(src,/Reserve 1 simulated credit for this revision/);assert.match(src,/Analysis stopped. Any saved partial draft is retained/);
});
test('checkbox and zero-credit gates, real source restriction and legal draft disclosures retained',()=>{
 const a=read('task-analysis.js'),h=read('qovark-workspace.html'),s=read('task-scope.js'),t=read('texter.js');
 assert.match(a,/productionBeta\?'Reserve 1 analysis credit on submission'/);assert.match(a,/Limited beta: one confirmed TXT or CSV up to 4 KB, with a plain-text inventory or evidence scope/);
 assert.match(a,/submit.disabled=!canProcess\|\|blocked/);assert.match(a,/if \(!form.elements.credit.checked\) return/);assert.match(a,/body.set\('creditConfirmed','true'\)/);assert.match(a,/Confirm simulated credits/);
 assert.match(h,/caps\.chatTextIssue\(message,fastChatMetered\(\)\)/);assert.equal(require("../workspace-input-limits").beta.fileBytes,4096);assert.match(h,/13–17 require verified guardian permission/);assert.match(h,/policy review drafts, not yet in force/);assert.match(h,/This preview saves no consent/);assert.match(h,/id="registrationReviewCheckbox"/);assert.match(h,/id="registrationAgreeBtn" disabled/);
 assert.match(s,/Simulated draft · Review before saving/);assert.match(t,/Restricted test · source verification only/);assert.match(t,/Reserve 1 internal test credit/);
});
