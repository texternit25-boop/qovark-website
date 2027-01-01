'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const feedback=require('../workspace-feedback'),html=fs.readFileSync(require.resolve('../qovark-workspace.html'),'utf8');
function block(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>=0&&j>i);return html.slice(i,j)}
test('actual sign-in handler shows invalid credentials inline and does not attempt auth offline',async()=>{
 let capture,online=true,calls=0,visible=false;
 const ctx=vm.createContext({
  auth:{currentUser:null},accountOverlay:{},authValidationAttempted:false,qovarkAuthActionBusy:false,
  authError:{textContent:'',classList:{add(){visible=true},remove(){visible=false}},setAttribute(){}},
  emailInput:{value:'fictional@example.invalid'},passwordInput:{value:'fixture'},usernameInput:{},confirmPasswordInput:{},
  qovarkIsOnline:()=>online,feedbackMessage:(e,context,fallback)=>feedback.describe(e,{context,fallback,offline:!online}),
  showHUD(){},hideHUD(){},validateUsernameField:()=>true,validateEmailField:()=>true,validatePasswordField:()=>true,validateConfirmPasswordField:()=>true,
  signInWithEmailAndPassword:async()=>{calls++;throw Object.assign(Error('Firebase: Error (auth/invalid-credential).'),{code:'auth/invalid-credential'})},
  signInWithQovarkGoogle:async()=>{calls++;throw Error('must not call Google offline')},
  document:{addEventListener(name,fn){if(name==='click')capture=fn}}
 });
 vm.runInContext(block('  function setAuthFeedback(','  function inlineActionFeedback('),ctx);vm.runInContext(block('  // Existing-account sign-in and legacy profile setup only.','  document.addEventListener("click", async event => {'),ctx);
 const click=id=>capture({target:{closest:()=>({id})},preventDefault(){},stopImmediatePropagation(){}});
 await click('authBtn');assert(visible);assert.equal(calls,1);assert.match(ctx.authError.textContent,/email or password is incorrect/i);assert.doesNotMatch(ctx.authError.textContent,/Firebase|auth\//);
 online=false;await click('authBtn');assert.equal(calls,1);assert.match(ctx.authError.textContent,/offline.*sign in/i);
 await click('googleSignInBtn');assert.equal(calls,1);assert.match(ctx.authError.textContent,/offline.*sign in/i);assert.equal(ctx.qovarkAuthActionBusy,false);
});
test('actual request boundary keeps codes while removing raw error details, and rejects malformed success responses',async()=>{
 let response;const ctx=vm.createContext({qovarkPinEpoch:0,qovarkPinStreams:new Set(),clearWorkspacePin:()=>{ctx.texterSecurityPin=null;ctx.qovarkPinEpoch++},auth:{currentUser:{uid:'fixture',getIdToken:async()=> 'fictional-token'}},texterSecurityPin:'000000',PXXL_BASE:'https://fixture.invalid',Headers,FormData,window:{QovarkFeedback:feedback},qovarkIsOnline:()=>true,fetch:async()=>response});
 vm.runInContext(block('  function pxxlErrorMessage(data, status)','  // QOVARK secure chat/message sharing.'),ctx);
 response={status:403,ok:false,headers:{get:()=> 'application/json'},json:async()=>({code:'PIN_INVALID',error:'Incorrect Security PIN.'})};
 await assert.rejects(ctx.pxxlRequest('/api/workspace'),e=>e.code==='PIN_INVALID'&&e.status===403&&/Incorrect Security PIN/.test(e.message));assert.equal(ctx.texterSecurityPin,null);
 response={status:503,ok:false,headers:{get:()=> 'application/json'},json:async()=>({code:'UNKNOWN_FAILURE',error:'raw secret provider token gsk_123456789abcdef'})};
 await assert.rejects(ctx.pxxlRequest('/api/auth/email-code/request'),e=>e.code==='UNKNOWN_FAILURE'&&e.status===503&&/verification/i.test(e.message)&&!/gsk_|provider token/.test(e.message));
 response={status:200,ok:true,headers:{get:()=> 'application/json'},json:async()=>{throw SyntaxError('Unexpected token')}};
 await assert.rejects(ctx.pxxlRequest('/api/workspace'),e=>e.code==='QOVARK_RESPONSE_INVALID'&&/incomplete response/.test(e.message));
 let release,started;const waiting=new Promise(resolve=>{started=resolve});
 ctx.fetch=async()=>{started();return await new Promise(resolve=>{release=resolve})};
 const pending=ctx.pxxlRequest('/api/workspace');await waiting;
 ctx.clearWorkspacePin();release({status:200,ok:true,headers:{get:()=> 'application/json'},json:async()=>({secret:'stale'})});
 await assert.rejects(pending,/Workspace access changed/,'late responses are rejected after relock');
});
