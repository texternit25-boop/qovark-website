'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','qovark-workspace.html'),'utf8');const {loadRegistrationStatus}=require('../workspace-registration');
const get=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
test('production registration is informational and fails closed on false, unexpected true, malformed and unavailable status',async()=>{
 const correct={mode:'production',registrationEnabled:false,policyVersion:null,minimumIndependentAge:18,guardianRegistrationEnabled:false};
 for(const [value,verified] of [[correct,true],[{...correct,registrationEnabled:true},false],[{...correct,mode:'test'},false],[{},false]]){const s=await loadRegistrationStatus('https://api.example.invalid',async()=>({ok:true,json:async()=>value}));assert.equal(s.registrationEnabled,false);assert.equal(s.verified,verified);}
 const unavailable=await loadRegistrationStatus('https://api.example.invalid',async()=>{throw Error('network')});assert.equal(unavailable.registrationEnabled,false);assert.equal(unavailable.verified,false);
});
test('live HTML has no Firebase account-creation call and no unchecked policy acceptance',()=>{
 assert.doesNotMatch(html,/createUserWithEmailAndPassword/);assert.doesNotMatch(html,/showEmailVerification\(\{ purpose: "signup"/);assert.match(html,/const isLoginMode = true/);assert.match(html,/id="registrationReviewCheckbox"|disabled id="registrationReviewCheckbox"/);assert.match(html,/id="registrationAgreeBtn" disabled/);assert.match(html,/if\(intent==='signup'\)document\.getElementById\('switchMode'\)\?\.click\(\)/);assert.equal((html.match(/class="qv-otp-digit"/g)||[]).length,6);
 assert.match(html,/getAdditionalUserInfo\(result\)\?\.isNewUser===true/);assert.match(html,/verificationError\?\.code==="REGISTRATION_CLOSED"/);assert.match(html,/if\(!auth\.currentUser\|\|texterProfile\?\.terms_accepted!==false\)return/);
});
function harness(newGoogle=false){
 const calls=[],auth={currentUser:null};let callback;const user={uid:'existing',email:'account@example.invalid',emailVerified:true,reload:async()=>{},getIdToken:async()=>''};
 const ctx={auth,accountOverlay:'account',agreementOverlay:'legacy',profileOverlay:'profile',finishOverlay:'finish',isLoginMode:true,qovarkAuthActionBusy:false,rejectedRegistrationUid:null,authValidationAttempted:false,authError:{classList:{add(){},remove(){}},textContent:''},emailInput:{value:user.email},passwordInput:{value:'fixture'},usernameInput:{value:''},confirmPasswordInput:{value:''},emailVerificationBusy:false,emailVerificationContext:null,emailVerificationCode:{value:'123456'},emailVerificationVerifyBtn:{disabled:false},emailVerificationResendBtn:{disabled:false},emailVerificationOverlay:{classList:{remove(){}},setAttribute(){}},emailVerificationDigits:{clear(){}},texterProfile:{terms_accepted:true},texterGoogleAccessToken:null,
  window:{loadQovarkRegistrationStatus:async()=>({registrationEnabled:false,verified:true})},document:{addEventListener:(name,fn)=>{if(name==='click')callback=fn},getElementById:id=>id==='registrationPolicyOverlay'?'review':{textContent:''}},PXXL_API_BASE:'https://fixture.invalid',
  showHUD(){},hideHUD(){},showToast(){},safeUserFacingText:(m,f)=>m||f,qovarkIsOnline:()=>true,feedbackMessage:(error,context,fallback)=>require("../workspace-feedback").describe(error,{context,fallback,offline:false}),showRegistrationError(){},resetAuthFields(){},openOverlay:x=>calls.push('open:'+x),closeAllOverlays(){},transitionOverlay(){},requireSignedIn:()=>true,hasConfiguredSecurityPin:()=>false,openSecurityPinModal:()=>calls.push('pin'),
  validateUsernameField:()=>true,validateEmailField:()=>true,validatePasswordField:()=>true,validateConfirmPasswordField:()=>true,
  signInWithEmailAndPassword:async()=>{calls.push('existing-login');auth.currentUser=user;return{user}},signInWithQovarkGoogle:async()=>{calls.push('google-signin');auth.currentUser=user;return {user,newGoogle}},getAdditionalUserInfo:r=>({isNewUser:r.newGoogle}),signOut:async()=>{calls.push('signout');auth.currentUser=null},ensureQovarkEmailVerification:async()=>{calls.push('verify-existing');return true},loadPxxlProfile:async()=>{},refreshPxxlData:async()=>{},savePxxlProfile:async()=>calls.push('save-profile'),setEmailVerificationError:m=>calls.push('error:'+m),updateEmailVerificationButton(){},pxxlRequest:async endpoint=>{calls.push(endpoint);return {verificationTicket:'fixture'}},
 };
 vm.createContext(ctx);vm.runInContext(get('  async function openRegistrationReview(){','  const usernameError'),ctx);vm.runInContext(get('  async function finishQovarkEmailVerification() {','  emailVerificationVerifyBtn?.addEventListener'),ctx);vm.runInContext(get('  // Existing-account sign-in and legacy profile setup only.','  document.addEventListener("click", async event => {'),ctx);
 return {ctx,calls,user,click:async id=>await callback({target:{closest:()=>({id})},preventDefault(){},stopImmediatePropagation(){}}),review:()=>vm.runInContext('openRegistrationReview()',ctx),finish:()=>vm.runInContext('finishQovarkEmailVerification()',ctx)};
}
test('review opens without a code, signup or account request; existing login still works',async()=>{
 const h=harness();await h.review();assert.deepEqual(h.calls,['open:review']);await h.click('authBtn');assert.deepEqual(h.calls,['open:review','existing-login','verify-existing']);
});
test('new Google identities are signed out without an OTP, profile save or setup',async()=>{const h=harness(true);await h.click('googleSignInBtn');assert.deepEqual(h.calls,['google-signin','signout','open:account']);assert.equal(h.ctx.auth.currentUser,null);});
test('legacy Google account follows existing verification; draft terms are never accepted as new registration',async()=>{const h=harness(false);await h.click('googleSignInBtn');assert.deepEqual(h.calls,['google-signin','verify-existing']);await h.click('agreeBtn');assert.equal(h.calls.includes('save-profile'),false);});
test('OTP completion rejects signup contexts even with a session, permits existing email verification only',async()=>{const h=harness();h.ctx.auth.currentUser=h.user;h.ctx.emailVerificationContext={purpose:'signup',email:h.user.email};await h.finish();assert.equal(h.calls.filter(x=>x.startsWith('/api/')).length,0);h.ctx.emailVerificationContext={purpose:'login',email:h.user.email};await h.finish();assert.deepEqual(h.calls.filter(x=>x.startsWith('/api/')),['/api/auth/email-code/verify','/api/auth/email-code/complete']);});

test('closed beta is terminal, not a network error or automatic backup request',()=>{
 assert.match(html,/processingClosed = String\(failure.code \|\| ""\) === "BETA_PROCESSING_NOT_ENABLED"/);
 assert.match(html,/providerBusy = !processingClosed/);
 assert.match(require("../workspace-feedback").describe({code:"BETA_PROCESSING_NOT_ENABLED"},{offline:false}),/New AI responses are not available for this account\. Your saved work is still available/);
});
