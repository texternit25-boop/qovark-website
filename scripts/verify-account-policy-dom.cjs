'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const original=new JSDOM(read('qovark-workspace.html'));
const source=original.window.document;
const dom=new JSDOM(['accountOverlay','agreementOverlay','accountProfileOverlay'].map(id=>source.getElementById(id).outerHTML).join(''),{url:'https://fixture.invalid/',runScripts:'outside-only'});
original.window.close();const w=dom.window,d=w.document;
w.eval(read('workspace-account.js'));const policy=w.mountQovarkAccountPolicy();
(async()=>{
 assert.equal(d.querySelector('#signupPolicyAccept').checked,false);
 assert.equal(policy.validateSignup({login:false,mode:'test'}),false);assert.equal(d.querySelector('#signupPolicyError').hidden,false);
 d.querySelector('#signupPolicyAccept').checked=true;
 assert.equal(policy.validateSignup({login:false,mode:'test'}),true);
 assert.equal(policy.validateSignup({login:false,mode:'production'}),false);
 policy.sync(true);assert.equal(d.querySelector('#signupPolicyReview').hidden,true);assert.equal(d.querySelector('#signupPolicyAccept').checked,false);
 assert.equal(policy.validateSignup({login:true,mode:'production'}),true);policy.sync(false);assert.equal(d.querySelector('#signupPolicyReview').hidden,false);
 assert.equal(d.querySelector('#agreeBtn').disabled,true);
 const agreement=d.querySelector('#agreementPolicyAccept');agreement.checked=true;agreement.dispatchEvent(new w.Event('change'));
 assert.equal(d.querySelector('#agreeBtn').disabled,false);assert.equal(policy.validateAgreement('test'),true);assert.equal(policy.validateAgreement('production'),false);policy.resetAgreement();assert.equal(d.querySelector('#agreeBtn').disabled,true);
 let uid='tester',callback,updated,usage={cohort:'tester',enabled:true,chat:{remaining:4,limit:4,resetsAt:'2026-12-25T00:00:00Z'},analysis:{remaining:2,limit:2,resetsAt:'2026-12-28T00:00:00Z'},wallet:{allocated:2,available:2,reserved:0,used:0,periodEndsAt:'2026-12-28T00:00:00Z'}};
 let grantRequests=[];
 let account=w.mountQovarkAccountSettings({uid:()=>uid,request:async(route,opts)=>{
  if(route.endsWith('/admin/testers'))return {enabled:true,testers:[{id:'tester-1',name:'Test Participant',slot:1}]};
  if(route.endsWith('/admin/extra')){grantRequests.push(JSON.parse(opts.body));return {created:true,expiresAt:'2026-12-28T00:00:00Z',units:1};}
  return {role:uid==='admin'?'admin':'user'};
 },quota:{snapshot:()=>usage,refresh:async()=>{},subscribe:fn=>updated=fn,open(){}},observeIdentity:fn=>callback=fn,openSecurity(){},adminCandidate:true,unlockAdmin:fn=>fn()});
 const tester={uid,emailVerified:true,providerData:[{providerId:'google.com'}]};
 await account.open(tester);
 const query=name=>d.querySelector('[data-account-'+name+']');
 assert.equal(query('membership').textContent,'Private beta');assert.equal(query('reply').textContent,'4 / 4');assert.equal(query('credit').textContent,'2 / 2');
 usage={...usage,wallet:{...usage.wallet,available:1,reserved:1}};updated();assert.equal(query('credit-detail').textContent,'1 reserved · 0 used');
 usage={...usage,wallet:{...usage.wallet,reserved:0,used:1}};updated();assert.equal(query('credit-detail').textContent,'0 reserved · 1 used');
 uid='admin';usage=null;callback({uid});await account.open({uid,emailVerified:true,providerData:[{providerId:'password'}]});assert.equal(query('tester').hidden,true);assert.equal(query('membership').textContent,'Administrator');assert.match(query('usage-unavailable').textContent,/separately/);
 assert.equal(query('admin').hidden,false);assert.equal(query('grant-form').hidden,true);
 query('admin-unlock').click();await new Promise(r=>setImmediate(r));assert.equal(query('grant-form').hidden,false);
 query('admin-testers').querySelector('input').checked=true;d.querySelector('[value="analysis:1"]').checked=true;d.querySelector('[name="grant-reason"]').value='Test document workflow';
 query('grant-form').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(query('grant-confirm').hidden,false);assert.equal(grantRequests.length,0);
 query('grant-apply').click();await new Promise(r=>setImmediate(r));assert.equal(grantRequests.length,1);assert.equal(grantRequests[0].ownerId,'tester-1');assert.equal(grantRequests[0].kind,'analysis');assert.equal(grantRequests[0].units,1);assert.equal(Object.hasOwn(grantRequests[0],'actorId'),false);assert.match(query('grant-status').textContent,/granted/);
 // data leaves the screen upon account sign-out or switch
 uid='';callback(null);assert.equal(query('tester').hidden,true);assert.equal(query('membership').textContent,'QOVARK account');
 console.log('PASS: actual account UI, owner isolation, admin split, live debit and reservation, explicit draft policy checkboxes, existing login unaffected');w.close();
})().catch(e=>{console.error(e);w.close();process.exitCode=1});
