const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {derive,reason,countdown,directQuestion}=require('../workspace-beta-usage.js');
const active={enabled:true,processing_enabled:true,cohort:'tester',chat_limit:4,chat_remaining:3,chat_reset:'2026-12-25T00:00:00Z',analysis_limit:2,analysis_remaining:1,analysis_reset:'2026-12-28T00:00:00Z',wallet_available:1,wallet_reserved:0};
const closed={enabled:false,processing_enabled:false,cohort:null,planned_chat_daily:4,planned_analysis_weekly:2};
test('closed plans are not actual balances or scheduled resets',()=>{
 const v=derive('client',closed);assert.equal(v.kind,'locked');assert.equal(v.plannedChat,4);assert.equal(v.plannedAnalysis,2);
 for(const key of ['reply','analysis','available','chatReset','analysisReset'])assert.equal(v[key],null);
 assert(v.chatBlocked&&v.analysisBlocked&&v.legacyBlocked);assert.match(reason(v,'chat'),/not eligible.*limited beta/);
});
test('authenticated administrators retain separate access; metered mode forbids the old unmetered route',()=>{
 const a=derive('admin',closed);assert.equal(a.kind,'admin');assert(!a.chatBlocked&&!a.analysisBlocked&&!a.legacyBlocked);
 const b=derive('admin',{processing_enabled:true,cohort:'admin',enabled:true});assert(b.metered&&b.legacyBlocked&&!b.chatBlocked);
 assert.equal(derive('admin',null,{failed:true}).kind,'admin');
});
test('actual tester counts, missing wallet, reservation, exhaustion, invalid values',()=>{
 const s=derive('client',active);assert.equal(s.reply,3);assert.equal(s.analysis,1);assert.equal(s.used,1);assert(!s.chatBlocked&&!s.analysisBlocked&&s.legacyBlocked);
 const prior=derive('client',{...active,analysis_remaining:2,wallet_available:null,wallet_reserved:null});assert.equal(prior.available,null);assert(!prior.analysisBlocked);
 const capped=derive('client',{...active,chat_remaining:0,analysis_remaining:0,wallet_available:0,wallet_reserved:1});assert(capped.chatBlocked&&capped.analysisBlocked);assert.equal(capped.used,1);
 assert.equal(derive('client',{...active,chat_remaining:5}).kind,'unavailable');
 assert.equal(derive('client',{...active,wallet_reserved:null}).kind,'unavailable');
 assert.equal(derive('client',{...active,processing_enabled:false}).kind,'locked');
 assert.equal(derive('client',{...active,cohort:'admin'}).kind,'locked');
});
test('unverified identity and failed quota reads fail closed; signed-out flow unchanged',()=>{
 assert(derive(null,active).chatBlocked);assert.equal(derive('client',active,{failed:true}).kind,'unavailable');
 assert.equal(derive('client',active,{failed:true}).reply,null);
 assert.equal(derive('client',active,{signedIn:false}).kind,'guest');
 assert(!derive(null,null,{signedIn:false}).chatBlocked);
});
test('countdown uses server time, no guessed reset, direct questions match current backend',()=>{
 assert.equal(countdown(null),'Not scheduled');assert.equal(countdown('2026-12-25T00:00:00Z',Date.parse('2026-12-24T23:45:00Z')),'Resets in 15m');
 assert.match(countdown('2026-12-25T00:00:00Z',Date.parse('2026-12-25T00:00:00Z')),/refresh/);
 assert(directQuestion('Which task should I work on next?'));assert(directQuestion('Show my workspace progress.'));assert(!directQuestion('Which tasks are unfinished?'));
});
test('actual workspace gates send before history truncation and disables legacy submission for testers',()=>{
 const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),html=read('qovark-workspace.html'),u=read('workspace-beta-usage.js'),t=read('task-analysis.js'),c=read('workspace-copilot.js');
 const send=html.slice(html.indexOf('async function sendMessage()'),html.indexOf('async function sendMessage()')+5000);
 assert(send.indexOf("qovarkBetaUsage?.blocked('chat')")<send.indexOf('/truncate'));
 assert.match(html,/meteredBeta \? false/);assert.match(html,/!meteredBeta && useStreaming && providerBusy/);
 assert.match(html,/actuallySubmitDeepAnalysis\(\) \{[\s\S]{0,220}qovarkBetaUsage\?\.blocked\('legacy'\)/);
 assert.match(u,/\/api\/workspace\/beta\/usage/);assert.match(u,/fresh\.firebase_uid===uid/);assert.doesNotMatch(u,/\/api\/workspace\/qwen-beta/);
 assert.match(t,/production-beta/);assert.match(t,/api.quota\?\.blocked\('analysis'\)/);
 assert.match(c,/clientVersion:intelligence\?\.VERSION/);assert.match(c,/function canSubmit\(q\)/);assert.doesNotMatch(c.slice(c.indexOf('function canSubmit'),c.indexOf('function controls')),/quota|canAsk/);assert.match(send,/handoffClaim\?\.requestId/);
 for(const script of [u,t,c])new vm.Script(script);
});
