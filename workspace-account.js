(function(root){
 'use strict';
 const isCount=n=>Number.isSafeInteger(n)&&n>=0;
 const number=n=>isCount(n)?String(n):'—';
 const formatTime=value=>{const d=new Date(value||'');return Number.isFinite(d.getTime())?d.toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'Not scheduled';};
 const signupReviewAllowed=(isLogin,mode,checked)=>isLogin||mode==='test'&&checked===true;
 if(typeof module!=='undefined'&&module.exports){module.exports={signupReviewAllowed,formatTime};return;}
 root.mountQovarkAccountPolicy=function(){
  const signup=document.getElementById('signupPolicyReview'),checkbox=document.getElementById('signupPolicyAccept'),error=document.getElementById('signupPolicyError'),agreement=document.getElementById('agreementPolicyAccept'),agree=document.getElementById('agreeBtn'),agreementError=document.getElementById('agreementPolicyError');
  if(!signup||!checkbox||!agreement||!agree)return null;
  function reset(){
   checkbox.checked=false;checkbox.removeAttribute('aria-invalid');error.hidden=true;
  }
  function resetAgreement(){agreement.checked=false;agreement.removeAttribute('aria-invalid');agreementError.hidden=true;agree.disabled=true;}
  function sync(login){signup.hidden=login===true;if(login)reset();}
  checkbox.addEventListener('change',()=>{error.hidden=true;checkbox.removeAttribute('aria-invalid');});
  agreement.addEventListener('change',()=>{agree.disabled=!agreement.checked;agreementError.hidden=true;agreement.removeAttribute('aria-invalid');});
  function validateSignup({login,mode}={}){
   if(login)return true;
   if(!signupReviewAllowed(false,mode,checkbox.checked)){
    error.textContent=mode!=='test'?'Public account registration is not open during this policy review. Existing accounts can still sign in.':'Please read the linked policies and select the checkbox before continuing.';
    error.hidden=false;
    if(mode==='test'){checkbox.setAttribute('aria-invalid','true');checkbox.focus();}
    return false;
   }
   return true;
  }
  function validateAgreement(mode){
   if(mode==='test'&&agreement.checked)return true;
   agreementError.textContent=mode!=='test'?'These policies are still under review. Contact support for account access.':'Please select the checkbox before continuing.';
   agreementError.hidden=false;agreement.setAttribute('aria-invalid','true');agreement.focus();return false;
  }
  resetAgreement();return {sync,reset,resetAgreement,validateSignup,validateAgreement};
 };
 root.mountQovarkAccountSettings=function(api){
  const overlay=document.getElementById('accountProfileOverlay');if(!overlay)return null;
  const slot=name=>overlay.querySelector('[data-account-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+']');
  const set=(name,text)=>{const el=slot(name);if(el)el.textContent=text;};
  let owner=null,epoch=0,profile=null,user=null,testers=[],adminEnabled=false,pendingGrant=null,grantBusy=false;
  const form=slot('grantForm'),testerList=slot('adminTesters'),confirmCard=slot('grantConfirm');
  function resetGrant(){testers=[];adminEnabled=false;pendingGrant=null;grantBusy=false;form?.reset();testerList?.replaceChildren();if(confirmCard)confirmCard.hidden=true;if(slot('grantApply'))slot('grantApply').disabled=false;if(slot('grantCancel'))slot('grantCancel').disabled=false;set('grantStatus','');}

  const current=()=>owner&&owner===api.uid();
  function render(){
   const usage=current()?api.quota?.snapshot():null,wallet=usage?.wallet,chat=usage?.chat,analysis=usage?.analysis;
   const tester=usage?.cohort==='tester',admin=profile?.role==='admin';
   slot('tester').hidden=!tester;
   slot('usageUnavailable').hidden=tester;
   slot('admin').hidden=!admin||api.adminCandidate!==true;
   form.hidden=!adminEnabled;slot('adminUnlock').hidden=adminEnabled;
   slot('membership').textContent=tester?'Private beta':admin?'Administrator':'QOVARK account';
   slot('verified').textContent=user?.emailVerified?'Email verified':'Email verification needed';
   slot('verified').dataset.verified=String(user?.emailVerified===true);
   const methods=(user?.providerData||[]).map(p=>p?.providerId).filter(Boolean);
   set('methods',[...new Set(methods.map(m=>m==='google.com'?'Google':m==='password'?'Email & password':'Connected sign-in'))].join(' · ')||'Not available');
   set('usageUnavailable',admin?'Administrator access is managed separately. Shared system safety limits still apply.':'Usage and credits will appear here when an eligible beta plan is active.');
   if(tester){
    set('reply',number(chat?.remaining)+' / '+number(chat?.limit));set('replyReset',formatTime(chat?.resetsAt));
    set('analysis',number(analysis?.remaining)+' / '+number(analysis?.limit));set('analysisReset',formatTime(analysis?.resetsAt));
    set('credit',number(wallet?.available)+' / '+number(wallet?.allocated));set('creditDetail',number(wallet?.reserved)+' reserved · '+number(wallet?.used)+' used');
    set('creditEnd',wallet?.periodEndsAt?'Credit period ends '+formatTime(wallet.periodEndsAt):'No active credit period');
    set('availability',!usage.enabled?'Processing unavailable':usage.walletState==='wallet_conflict'?'Existing wallet needs review':usage.walletState==='wallet_pending'?'Waiting for previous reservation':wallet?.available===0?'No available credit':'Balance verified');
   }
  }
  async function open(nextUser){
   const uid=nextUser?.uid;if(!uid)return;
   epoch++;owner=uid;user=nextUser;profile=null;resetGrant();render();
   const e=epoch;await Promise.allSettled([
    api.quota?.refresh(),
    Promise.resolve().then(()=>api.request('/api/user/profile')).then(async data=>{
      if(e!==epoch||!current())return;
      profile=data?.profile||data;render();
    })
   ]);
   if(e===epoch&&current())render();
  }
  function drawTesters(){
    testerList.replaceChildren();
    if(!testers.length){const p=document.createElement('p');p.textContent='No eligible testers are enrolled.';testerList.append(p);return;}
    for(const t of testers){
      const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');
      input.type='radio';input.name='grant-tester';input.value=t.id;input.required=true;
      text.textContent=t.name+(Number.isInteger(t.slot)?' · Seat '+t.slot:'');label.append(input,text);testerList.append(label);
    }
  }
  function reset(){epoch++;owner=null;profile=null;user=null;resetGrant();render();}
  slot('adminUnlock').onclick=()=>{
    if(!current()||profile?.role!=='admin'||api.adminCandidate!==true)return;
    const e=epoch;api.unlockAdmin(async()=>{
      if(e!==epoch||!current())return;
      set('grantStatus','Checking enrolled testers…');
      try{
        const result=await api.request('/api/workspace/qwen-beta/admin/testers');
        if(e!==epoch||!current())return;
        if(result?.enabled!==true)throw Error('Temporary allowance controls are not enabled for this administrator.');
        testers=Array.isArray(result.testers)?result.testers.filter(t=>typeof t?.id==='string'&&typeof t?.name==='string'):[];adminEnabled=true;drawTesters();render();set('grantStatus','');
      }catch(error){if(e===epoch&&current())set('grantStatus',error?.message||'Could not verify admin access.');}
    });
  };
  if(form)form.onsubmit=e=>{
    e.preventDefault();if(!current()||!adminEnabled||grantBusy)return;
    const data=new FormData(form),chosen=testers.find(t=>t.id===data.get('grant-tester'));
    const [kind,raw]=String(data.get('grant-amount')||'').split(':'),units=Number(raw),reason=String(data.get('grant-reason')||'').trim();
    if(!chosen||!((kind==='chat'&&[1,2].includes(units))||(kind==='analysis'&&units===1))||reason.length<8||reason.length>240){set('grantStatus','Select a tester, allowance, and a reason of 8–240 characters.');return;}
    const same=pendingGrant&&pendingGrant.ownerId===chosen.id&&pendingGrant.kind===kind&&pendingGrant.units===units&&pendingGrant.reason===reason;
    pendingGrant=same?pendingGrant:{ownerId:chosen.id,grantId:crypto.randomUUID(),kind,units,reason};
    set('grantSummary',chosen.name+' · +'+units+(kind==='chat'?' AI '+(units===1?'reply':'replies'):' analysis credit')+' · current '+(kind==='chat'?'day':'week')+'. Reason: '+reason);
    confirmCard.hidden=false;set('grantStatus','');
  };
  slot('grantCancel').onclick=()=>{if(!grantBusy){pendingGrant=null;confirmCard.hidden=true;}};
  slot('grantApply').onclick=async()=>{
    if(!pendingGrant||grantBusy||!current()||!adminEnabled)return;
    const e=epoch,body=pendingGrant;grantBusy=true;
    slot('grantApply').disabled=true;slot('grantCancel').disabled=true;
    set('grantStatus','Checking allowance and applying grant…');
    try{
      const result=await api.request('/api/workspace/qwen-beta/admin/extra',{method:'POST',body:JSON.stringify(body)});
      if(e!==epoch||!current())return;
      if(result?.created!==true&&result?.created!==false)throw Error('Grant was not confirmed.');
      set('grantStatus',result.created?'Extra allowance granted. Expires '+formatTime(result.expiresAt)+'.':'This grant was already recorded. Expires '+formatTime(result.expiresAt)+'.');
      pendingGrant=null;confirmCard.hidden=true;form.reset();
    }catch(error){if(e===epoch&&current())set('grantStatus',error?.message||'Grant not confirmed. Retry the same request to check.');}
    finally{if(e===epoch&&current()){grantBusy=false;slot('grantApply').disabled=false;slot('grantCancel').disabled=false;}}
  };
  api.observeIdentity(next=>{if(!next||next.uid!==owner)reset();});
  form?.addEventListener('input',()=>{if(!grantBusy){confirmCard.hidden=true;set('grantStatus','');}});
  slot('usageBtn').onclick=()=>api.quota?.open();
  slot('security').onclick=()=>api.openSecurity();
  api.quota?.subscribe(()=>{if(current())render();});
  reset();return {open,reset};
 };
})(globalThis);
