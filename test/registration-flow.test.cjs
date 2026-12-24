'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','qovark-workspace.html'),'utf8');
const section=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
function harness({mode='test',login=false,newGoogle=true}={}){
 const calls=[],profile={terms_accepted:true},target={};let callback,pending=null,checked=false;
 const auth={currentUser:null};
 const user={email:'tester@example.invalid',emailVerified:true,reload:async()=>{},getIdToken:async()=>''};
 const fields={usernameInput:{value:'Tester'},emailInput:{value:user.email},passwordInput:{value:'example123!'},confirmPasswordInput:{value:'example123!'}};
 const overlay={classList:{remove(){}},setAttribute(){}};
 const policy={
  beginSignup(m,d){if(m!=='test')return false;pending=d;checked=false;return true;},
  hasPendingSignup:()=>Boolean(pending),validateAgreement:m=>m==='test'&&checked,
  consumeSignup(m){if(m!=='test'||!pending||!checked)return null;let r=pending;pending=null;return r;},refreshAgreement(){}
 };
 const ctx={
  ...fields,auth,workspaceCapabilities:{mode},isLoginMode:login,authValidationAttempted:false,registrationActionBusy:false,
  suspendedSignupVerification:null,emailVerificationContext:null,emailVerificationBusy:false,emailVerificationCode:{value:''},
  emailVerificationVerifyBtn:{disabled:false},emailVerificationResendBtn:{disabled:false},emailVerificationOverlay:overlay,emailVerificationDigits:{clear(){}},
  authError:{classList:{add(){},remove(){}},textContent:''},texterGoogleAccessToken:null,texterProfile:profile,
  accountOverlay:'account',agreementOverlay:'agreement',profileOverlay:'profile',finishOverlay:'finish',
  window:{qovarkAccountPolicy:policy},
  document:{addEventListener:(name,fn)=>{if(name==='click')callback=fn;},getElementById:()=>null},
  showHUD(){},hideHUD(){},safeUserFacingText:(s,f)=>s||f,showToast(){},
  openOverlay:n=>calls.push('open:'+n),closeAllOverlays(){},transitionOverlay:(_,n)=>calls.push('open:'+n),hasConfiguredSecurityPin:()=>false,openSecurityPinModal:(code,opt)=>calls.push(code==='PIN_ONBOARDING'&&opt.onboarding?'optional-pin':'other-pin'),
  requireSignedIn:()=>true,resetAuthFields(){pending=null;checked=false;},
  validateUsernameField:()=>true,validateEmailField:()=>true,validatePasswordField:()=>true,validateConfirmPasswordField:()=>true,
  requestQovarkEmailCode:async email=>{assert.equal(email,user.email);calls.push('request-code')},
  showEmailVerification:c=>{ctx.emailVerificationContext={...c,verificationTicket:null}},
  setEmailVerificationError:message=>calls.push('error:'+message),updateEmailVerificationButton(){},
  pxxlRequest:async(endpoint)=>{if(endpoint.endsWith('/verify')){calls.push('verify-code');return {verificationTicket:'fictional-ticket'}}if(endpoint.endsWith('/complete')){calls.push('complete-email');return {}}throw Error(endpoint);},
  createUserWithEmailAndPassword:async(_,email)=>{assert.equal(email,user.email);calls.push('create-password-account');auth.currentUser=user;return{user}},
  updateProfile:async()=>{},savePxxlProfile:async opts=>{calls.push('save-terms:'+opts.termsAccepted);return profile;},
  signInWithEmailAndPassword:async()=>{calls.push('login');auth.currentUser=user;return{user}},
  signInWithQovarkGoogle:async()=>{calls.push('google-popup');auth.currentUser=user;return{user,isNewUser:newGoogle}},
  getAdditionalUserInfo:r=>({isNewUser:r.isNewUser}),signOut:async()=>{calls.push('signout');auth.currentUser=null;},
  ensureQovarkEmailVerification:async()=>true,loadPxxlProfile:async()=>profile,refreshPxxlData:async()=>{},
 };
 vm.createContext(ctx);
 vm.runInContext(section('  async function finishQovarkEmailVerification() {','  emailVerificationVerifyBtn?.addEventListener'),ctx);
 vm.runInContext(section('  function showRegistrationError(error) {','  document.addEventListener("click", async event => {'),ctx);
 const click=async id=>{target.id=id;await callback({target:{closest:()=>target},preventDefault(){},stopImmediatePropagation(){}})};
 return {ctx,calls,click,accept:()=>{checked=true},finish:()=>vm.runInContext('finishQovarkEmailVerification()',ctx)};
}
test('password registration sends nothing before one agreement, creates only after code verification, then reaches optional PIN',async()=>{
 const h=harness();await h.click('authBtn');
 assert.deepEqual(h.calls,['open:agreement']);await h.click('agreeBtn');assert.deepEqual(h.calls,['open:agreement']);
 h.accept();await h.click('agreeBtn');assert.deepEqual(h.calls,['open:agreement','request-code','open:account']);
 h.ctx.emailVerificationCode.value='123456';await h.finish();
 assert.deepEqual(h.calls,['open:agreement','request-code','open:account','verify-code','create-password-account','complete-email','save-terms:true','optional-pin']);
});
test('production and unknown mode block signup before OTP or Google',async()=>{
 for(const mode of ['production',null]){const h=harness({mode});await h.click('authBtn');await h.click('googleSignInBtn');assert.deepEqual(h.calls,[]);}
});
test('existing sign-in remains separate; first-time Google login does not enter account setup',async()=>{
 const a=harness({mode:'production',login:true});await a.click('authBtn');assert.deepEqual(a.calls,['login']);const b=harness({mode:'production',login:true});await b.click('googleSignInBtn');assert.deepEqual(b.calls,['google-popup','signout','open:account']);
});
test('Google registration invokes popup only after agreement and preserves PIN onboarding',async()=>{
 const h=harness();await h.click('googleSignInBtn');assert.deepEqual(h.calls,['open:agreement']);h.accept();await h.click('agreeBtn');assert.deepEqual(h.calls,['open:agreement','google-popup','save-terms:true','optional-pin']);
});
