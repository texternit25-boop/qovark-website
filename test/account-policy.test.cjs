'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{signupReviewAllowed}=require('../workspace-account');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('review draft gates new registration but never makes sign-in conditional on draft acceptance',()=>{
 assert.equal(signupReviewAllowed(true,'production',false),true);
 assert.equal(signupReviewAllowed(false,'production',true),false);
 assert.equal(signupReviewAllowed(false,'test',false),false);
 assert.equal(signupReviewAllowed(false,'test',true),true);
 const h=read('qovark-workspace.html');assert.doesNotMatch(h,/id="signupPolicyAccept"/);assert.match(h,/id="agreementPolicyAccept" required/);assert.equal((h.match(/class="qv-otp-digit"/g)||[]).length,6);assert.match(h,/id="agreementBackBtn" aria-label="Back to account details"/);assert.match(h,/id="emailVerificationBackBtn" aria-label="Back to policy review"/);
 assert.match(h,/getAdditionalUserInfo\(result\)\?\.isNewUser/);assert.match(h,/if\(isNew&&\(!reviewedSignup\|\|workspaceCapabilities\.mode!=="test"\)\)/);
 assert.match(h,/context\.policyReview !== true \|\| workspaceCapabilities\.mode !== "test"/);assert.match(h,/if\(!isLoginMode\)\{openRegistrationReview\("email"\);return;\}/);assert.match(h,/if\(!isLoginMode\)\{openRegistrationReview\("google"\);return;\}/);assert.equal((h.match(/await createUserWithEmailAndPassword\(/g)||[]).length,1);assert.match(h,/if\(newRegistration\)await savePxxlProfile\(\{termsAccepted:true\}\)/);assert.match(h,/beginQovarkProfileOnboarding\(\)/);
 assert.doesNotMatch(h,/id="(?:signupPolicyAccept|agreementPolicyAccept)"[^>]*\bchecked\b/);
});
test('policy pages are review drafts with correct links, age notice and contact',()=>{
 const root=read('index.html'),terms=read('terms.html'),privacy=read('privacy.html');
 assert.match(root,/href="\/terms\.html"/);assert.match(root,/href="\/privacy\.html"/);
 for(const h of [terms,privacy]){assert.match(h,/Policy review draft · not yet in force/);assert.match(h,/contact@qovark\.com/);assert.match(h,/name="robots" content="noindex,nofollow"/);assert.match(h,/13–17/);assert.match(h,/guardian/);}
 assert.match(terms,/id="acceptable-use"/);assert.match(privacy,/id="account-deletion"/);assert.match(privacy,/id="ai-processing"/);
});
