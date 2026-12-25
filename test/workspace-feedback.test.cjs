'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const feedback=require('../workspace-feedback');
test('credential errors are readable and avoid email enumeration',()=>{
 const a=feedback.describe({code:'auth/user-not-found',message:'Firebase: Error (auth/user-not-found)'},{context:'auth',offline:false});
 const b=feedback.describe({code:'auth/wrong-password'},{context:'auth',offline:false});
 assert.equal(a,b);assert.match(a,/email or password is incorrect/i);
 assert.match(feedback.describe({code:'auth/popup-blocked'},{offline:false}),/browser blocked/i);
 assert.match(feedback.describe({code:'auth/popup-closed-by-user'},{offline:false}),/cancelled/i);
});
test('safe local copies remain specific and raw secret/technical text is not exposed',()=>{
 assert.equal(feedback.safeText('Could not open this file.'),'Could not open this file.');
 assert.equal(feedback.safeText('Export failed. Your report remains available.'),'Export failed. Your report remains available.');
 for(const e of ['TypeError: stack trace','FirebaseError auth/internal-error','Bearer private-token','gsk_1234567890abcdef','https://api.example.invalid/token','SQLSTATE 42P01','Request failed (503)']){
  assert.equal(feedback.safeText(e,'Safe fallback'),'Safe fallback');
 }
 const error=feedback.asError({code:'UNKNOWN_SERVER',status:500,payload:{error:'secret'},message:'raw private server response'},{remote:true,offline:false});
 assert.equal(error.code,'UNKNOWN_SERVER');assert.equal(error.status,500);assert.doesNotMatch(error.message,/private|secret/i);
});
test('server code and retry delay are preserved without exposing backend payloads',()=>{
 assert.match(feedback.describe({code:'REGISTRATION_CLOSED',status:403},{offline:false}),/registration is closed/i);
 assert.match(feedback.describe({code:'PIN_LOCKED',payload:{retry_after:120}},{offline:false}),/2 minutes/);
 assert.match(feedback.describe({code:'EMAIL_CODE_RATE_LIMITED',payload:{retryAfterSeconds:42}},{offline:false}),/42 seconds/);
 assert.match(feedback.describe({code:'EMAIL_CODE_INVALID',message:'The code is incorrect. 2 attempts remain.'},{offline:false}),/2 attempts remain/);
 assert.match(feedback.describe({code:'EMAIL_DELIVERY_FAILED',message:'Provider failure secret'},{offline:false}),/email could not be delivered/i);
 assert.match(feedback.describe({code:'daily_limit',status:429},{offline:false}),/daily reply allowance/i);
 assert.match(feedback.describe({status:413},{remote:true,offline:false}),/too large/i);
});
test('offline state is persistent rather than repeated toast; reconnect clears it',()=>{
 const badge={hidden:true,textContent:''};const doc={getElementById:id=>id==='qovarkConnectionStatus'?badge:null};
 let t=0;for(let i=0;i<25;i++){assert.equal(feedback.notice('Failed to fetch',{offline:true,now:t++,doc}),null);assert.equal(feedback.notice('Something went wrong. Please try again.',{offline:true,now:t++,doc}),null);}
 assert.equal(badge.hidden,false);assert.match(badge.textContent,/Offline/);
 feedback.setConnectionState('online',doc);assert.equal(badge.hidden,true);
 assert.equal(feedback.notice('Could not open this local file.',{offline:true,now:10000,doc}),'Could not open this local file.');
 assert.equal(feedback.notice('File A saved.',{offline:false,now:20000}), 'File A saved.');
 assert.equal(feedback.notice('File B saved.',{offline:false,now:20100}), 'File B saved.');
 assert.equal(feedback.notice('File A saved.',{offline:false,now:20200}),null);
});
test('auth and verification inline messages, offline preflight and cloud status are connected in the actual workspace',()=>{
 const html=fs.readFileSync(require.resolve('../qovark-workspace.html'),'utf8');
 assert.match(html,/workspace-feedback\.js/);assert.match(html,/id="qovarkConnectionStatus" role="status"/);assert.match(html,/id="authError" role="alert"/);
 assert.match(html,/if\(!qovarkIsOnline\(\)\)\{setAuthFeedback\(\{code:"QOVARK_OFFLINE"\}\);return;\}/);
 assert.match(html,/setEmailVerificationError\(error\)/);
 assert.match(html,/inlineActionFeedback\(target,error,"account"\)/);
 assert.match(html,/QovarkFeedback\?\.asError\(info,\{context,remote:true/);
});
