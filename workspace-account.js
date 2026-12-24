(function(root){
 'use strict';
 const isCount=n=>Number.isSafeInteger(n)&&n>=0;
 const number=n=>isCount(n)?String(n):'—';
 const formatTime=value=>{const d=new Date(value||'');return Number.isFinite(d.getTime())?d.toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'Not scheduled';};
 const signupReviewAllowed=(isLogin,mode,checked)=>isLogin||mode==='test'&&checked===true;
 if(typeof module!=='undefined'&&module.exports){module.exports={signupReviewAllowed,formatTime};return;}
 root.mountQovarkAccountPolicy=function(){
  const agreement=document.getElementById('agreementPolicyAccept'),agree=document.getElementById('agreeBtn'),error=document.getElementById('agreementPolicyError'),back=document.getElementById('agreementBackBtn'),leave=document.getElementById('leavePolicyReviewBtn');
  if(!agreement||!agree||!error||!back||!leave)return null;
  let pending=null;
  function refreshAgreement(){
    agree.disabled=!agreement.checked;
    agree.textContent='Agree & continue';
    back.hidden=!pending;
    leave.textContent=pending?'Cancel registration':'Sign out';
  }
  function resetAgreement(){agreement.checked=false;agreement.removeAttribute('aria-invalid');error.hidden=true;refreshAgreement();}
  function reset(){pending=null;resetAgreement();}
  function sync(login){if(login)reset();}
  function beginSignup(mode,draft){
    if(mode!=='test'||!draft||!['email','google'].includes(draft.method))return false;
    if(draft.method==='email'&&(!draft.email||!draft.username))return false;
    pending={method:draft.method,email:String(draft.email||''),username:String(draft.username||'')};
    resetAgreement();return true;
  }
  function validateAgreement(mode){
    if(mode==='test'&&agreement.checked)return true;
    error.textContent=mode!=='test'?'These policies are still under review. Contact support for account access.':'Please select the checkbox before continuing.';
    error.hidden=false;agreement.setAttribute('aria-invalid','true');agreement.focus();return false;
  }
  function consumeSignup(mode){
    if(!pending||!validateAgreement(mode))return null;
    const reviewed={...pending};pending=null;return reviewed;
  }
  agreement.addEventListener('change',()=>{error.hidden=true;agreement.removeAttribute('aria-invalid');refreshAgreement();});
  resetAgreement();
  return {sync,reset,resetAgreement,refreshAgreement,beginSignup,consumeSignup,validateAgreement,hasPendingSignup:()=>Boolean(pending)};
 };
 root.mountQovarkVerificationCode=function(group,combined,onChange){
  const digits=Array.from(group?.querySelectorAll('.qv-otp-digit')||[]);
  if(digits.length!==6||!combined)return null;
  const focus=index=>{const el=digits[Math.max(0,Math.min(index,5))];el.focus();el.select();};
  function sync(){combined.value=digits.map(el=>el.value).join('');onChange?.(combined.value);}
  function insert(raw,index){
    const cleaned=String(raw||'').replace(/[^0-9]/g,'');
    if(!cleaned){digits[index].value='';sync();return;}
    if(cleaned.length===6)index=0;
    const values=cleaned.slice(0,6-index);
    for(let i=0;i<values.length;i++)digits[index+i].value=values[i];
    sync();focus(index+values.length);
  }
  digits.forEach((el,i)=>{
    el.addEventListener('focus',()=>el.select());
    el.addEventListener('input',()=>insert(el.value,i));
    el.addEventListener('paste',event=>{event.preventDefault();insert(event.clipboardData?.getData('text')||'',i);});
    el.addEventListener('keydown',event=>{
      if(event.key==='Backspace'&&!el.value&&i>0){event.preventDefault();digits[i-1].value='';sync();focus(i-1);}
      else if(event.key==='ArrowLeft'&&i>0){event.preventDefault();focus(i-1);}
      else if(event.key==='ArrowRight'&&i<5){event.preventDefault();focus(i+1);}
    });
  });
  const clear=()=>{digits.forEach(el=>el.value='');sync();};
  return {clear,focus:()=>focus(Math.max(0,digits.findIndex(el=>!el.value)))};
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
