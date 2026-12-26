(function(root){
 'use strict';
 const count=(val,max=100000)=>Number.isSafeInteger(val)&&val>=0&&val<=max?val:null;
 const resetDate=val=>typeof val==='string'&&Number.isFinite(Date.parse(val))?val:null;
 const directQuestion=q=>/^show (?:me )?(?:my )?workspace progress[?.!]*$/i.test(String(q||'').trim())||/^(?:which|what) task should i (?:work on|do|focus on) next[?.!]*$/i.test(String(q||'').trim());
 function derive(role,usage,{busy=false,failed=false,signedIn=true}={}){
  const base={kind:'checking',chatBlocked:true,analysisBlocked:true,legacyBlocked:true,metered:false,reply:null,analysis:null,available:null,reserved:null,chatReset:null,analysisReset:null,plannedChat:null,plannedAnalysis:null};
  if(!signedIn)return {...base,kind:'guest',chatBlocked:false,analysisBlocked:false,legacyBlocked:false};
  if(role==='admin')return {...base,kind:'admin',chatBlocked:false,analysisBlocked:false,legacyBlocked:usage?.processing_enabled===true,metered:usage?.processing_enabled===true&&usage?.cohort==='admin'};
  if(role!=='client')return {...base,kind:failed?'unavailable':'checking'};
  const plannedChat=count(usage?.planned_chat_daily,100),plannedAnalysis=count(usage?.planned_analysis_weekly,100);
  if(failed||!usage)return {...base,kind:failed?'unavailable':'checking'};
  if(usage.enabled!==true||usage.cohort!=='tester'||usage.processing_enabled!==true)return {...base,kind:'locked',plannedChat,plannedAnalysis};
  const replyLimit=count(usage.chat_limit,100),analysisLimit=count(usage.analysis_limit,100),reply=count(usage.chat_remaining,replyLimit??-1),analysis=count(usage.analysis_remaining,analysisLimit??-1);
  const available=count(usage.wallet_available),reserved=count(usage.wallet_reserved),chatReset=resetDate(usage.chat_reset),analysisReset=resetDate(usage.analysis_reset);
  const used=available!==null&&reserved!==null&&analysisLimit===2&&available===analysis&&available+reserved<=analysisLimit?analysisLimit-available-reserved:null;
  const invalid=replyLimit===null||analysisLimit===null||reply===null||analysis===null||!chatReset||!analysisReset||
   ((usage.wallet_available!==null||usage.wallet_reserved!==null)&&(available===null||reserved===null));
  if(invalid)return {...base,kind:'unavailable'};
  // A null wallet is not zero: eligible wallets may be issued atomically at first submission.
  return {...base,kind:'tester',metered:true,reply,replyLimit,analysis,analysisLimit,available,reserved,used,chatReset,analysisReset,chatBlocked:reply===0,analysisBlocked:analysis===0||available===0};
 }
 const shortTime=value=>value?new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value)):'Not scheduled';
 const countdown=(value,now=Date.now())=>{
  if(!value)return 'Not scheduled';const mins=Math.ceil((Date.parse(value)-now)/60000);
  if(mins<=0)return 'Reset due · refresh';
  if(mins<60)return 'Resets in '+mins+'m';
  const h=Math.floor(mins/60),d=Math.floor(h/24);return 'Resets in '+(d?d+'d '+h%24+'h':h+'h '+mins%60+'m');
 };
 function reason(s,type){
  if(s.kind==='checking')return 'Checking account usage…';
  if(s.kind==='unavailable')return 'Usage could not be verified. Refresh to continue.';
  if(s.kind==='locked')return 'Your account is not eligible for the current limited beta. Your saved work remains available.';
  if(type==='chat'&&s.chatBlocked)return 'Daily reply allowance used. '+countdown(s.chatReset)+'.';
  if(type==='analysis'&&s.analysisBlocked)return s.analysis===0?'Weekly analysis allowance used. '+countdown(s.analysisReset)+'.':s.reserved>0?'Your credit is reserved for a report in progress.':'No available analysis credit.';
  return '';
 }
 const glyph=path=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const icon={usage:glyph('<path d="M4 19V9m5 10V5m5 14v-8m5 8V3"/>'),lock:glyph('<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>'),chat:glyph('<path d="M20 11a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.3-.7L5 19l1.3-4.1A7.5 7.5 0 1 1 20 11Z"/><path d="M9 10h6m-6 3h4"/>'),analysis:glyph('<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M9 8h6M9 12h6m-6 4h3"/>'),credit:glyph('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 4 14 4 14 0V6M5 12v6c0 4 14 4 14 0v-6"/>'),refresh:glyph('<path d="M20 11a8 8 0 1 0-2.5 6M20 4v7h-7"/>'),close:glyph('<path d="m6 6 12 12M18 6 6 18"/>')};
 function cards(){return '<div class="bu-state" role="status"><span class="bu-dot"></span><span data-bu="status"></span></div><div class="bu-grid">'+[
  ['chat','Daily replies','Fast Chat + TEXTER',icon.chat],['analysis','Weekly analysis','Successful reports',icon.analysis],['wallet','Report credits','Available balance',icon.credit]
 ].map(([key,title,sub,svg])=>'<article class="bu-card bu-'+key+'"><div class="bu-card-top"><span class="bu-icon">'+svg+'</span><div><h3>'+title+'</h3><small>'+sub+'</small></div></div><div class="bu-value" data-bu="'+key+'">—</div><div class="bu-track" data-bu="'+key+'-track" hidden><span></span></div><p data-bu="'+key+'-detail"></p><small data-bu="'+key+'-time"></small></article>').join('')+'</div>'}
 function renderCard(host,s){
  const set=(k,t)=>host.querySelector('[data-bu="'+k+'"]').textContent=t;
  const track=(k,n,total)=>{const t=host.querySelector('[data-bu="'+k+'-track"]');t.hidden=n===null||total===null||total<=0;t.firstElementChild.style.width=t.hidden?'0%':Math.min(100,n/total*100)+'%';};
  host.dataset.state=s.kind;const status={checking:'Checking account',unavailable:'Usage unavailable',locked:'Processing unavailable',admin:'Administrator access',guest:'Sign in to view usage',tester:s.chatBlocked||s.analysisBlocked?'One or more allowances are limited':'Allowances available · limited beta'};
  set('status',status[s.kind]);for(const k of ['chat','analysis','wallet']){set(k,'—');set(k+'-detail','');set(k+'-time','');track(k,null,null);}
  if(s.kind==='tester'){
   set('chat',s.reply+' / '+s.replyLimit);track('chat',s.reply,s.replyLimit);set('chat-detail',countdown(s.chatReset));set('chat-time',shortTime(s.chatReset));
   set('analysis',s.analysis+' / '+s.analysisLimit);track('analysis',s.analysis,s.analysisLimit);set('analysis-detail',countdown(s.analysisReset));set('analysis-time',shortTime(s.analysisReset));
   set('wallet',s.available===null?'Not issued':s.used===null?String(s.available):s.available+' / '+s.analysisLimit);set('wallet-detail',s.available===null?'Availability confirmed on first submission':s.reserved+' reserved · '+(s.used===null?'used not reported':s.used+' used'));set('wallet-time','Successful validated reports use 1 credit.');
  }else if(s.kind==='locked'){
   set('chat',s.plannedChat===null?'—':String(s.plannedChat));set('chat-detail','Planned daily limit · not active');set('analysis',s.plannedAnalysis===null?'—':String(s.plannedAnalysis));set('analysis-detail','Planned weekly limit · not active');set('wallet','Not available');set('wallet-detail','No credits available for this account');set('chat-time','No reset scheduled');set('analysis-time','No reset scheduled');
  }else if(s.kind==='admin'){
   set('chat','Separate');set('analysis','Separate');set('wallet','Managed');set('chat-detail','Separate administrator allowance');set('analysis-detail','Existing access rules apply');set('wallet-detail','No automatic credit allocation');
  }else for(const k of ['chat','analysis','wallet'])set(k+'-detail','Not verified');
 }
 function mount(api){
  const doc=root.document,account=doc.getElementById('accountBtn'),profile=doc.getElementById('accountProfileOverlay'),card=profile?.querySelector('.account-card');
  if(!account||!profile||!card)return null;
  const badge=doc.createElement('button');badge.type='button';badge.className='bu-badge';badge.hidden=true;badge.innerHTML=icon.usage+'<span data-bu-label>Usage</span>';account.before(badge);
  const section=doc.createElement('section');section.className='bu-account';section.setAttribute('aria-labelledby','bu-account-heading');section.innerHTML='<div class="bu-head"><div><span class="bu-eyebrow">ACCOUNT OVERVIEW</span><h2 id="bu-account-heading">Usage &amp; credits</h2></div><button type="button" data-bu-open class="bu-secondary">Details '+icon.usage+'</button></div>'+cards();card.after(section);
  const dialog=doc.createElement('dialog');dialog.className='bu-dialog';dialog.setAttribute('aria-labelledby','bu-title');dialog.innerHTML='<header><div><span class="bu-eyebrow">QOVARK · ACCOUNT USAGE</span><h2 id="bu-title">Your allowances</h2></div><button type="button" class="bu-close" data-bu-close aria-label="Close usage details">'+icon.close+'</button></header><div class="bu-scroll">'+cards()+'<section class="bu-explainer"><h3>How credits work</h3><p>Fast Chat and model-powered TEXTER share daily replies. Checking saved workspace information does not use a model reply when available.</p><p>Deep Analysis reserves a credit before starting and settles it only after a complete validated report. Failed reports release their reservation. Shared capacity and account eligibility still apply.</p><p>Allowances reset at the server-provided time. Planned allowances are not available until access is enabled.</p></section></div><footer><button type="button" class="bu-secondary" data-bu-refresh>'+icon.refresh+' Refresh</button><button type="button" class="bu-primary" data-bu-close>Done</button></footer>';doc.body.append(dialog);
  const note=doc.createElement('button');note.type='button';note.className='bu-composer-note';note.hidden=true;note.innerHTML=icon.lock+'<span></span>';doc.querySelector('#inputArea .input-box')?.before(note);
  let owner=null,role=null,usage=null,failed=false,epoch=0,request=null,controller=null,subscribers=new Set();
  const current=()=>owner!==null&&owner===api.uid();
  const state=()=>derive(current()?role:null,current()?usage:null,{signedIn:Boolean(api.uid()),failed:current()&&failed});
  const blockedTitle=(s,type)=>reason(s,type)||'Available';
  // aria-disabled is added by our own layer. Existing disabled state and busy locks remain owned by their original handlers.
  function mark(el,on,why){
   if(!el)return;
   if(on){if(!el.hasAttribute('data-bu-locked')){el.dataset.buHadTitle=root.QovarkInteractionPolish?.originalTitle(el)??el.getAttribute('title')??'';el.dataset.buHadAria=el.getAttribute('aria-disabled')??'';}el.dataset.buLocked='true';el.setAttribute('aria-disabled','true');el.title=why;}
   else if(el.hasAttribute('data-bu-locked')){delete el.dataset.buLocked;const a=el.dataset.buHadAria;if(a)el.setAttribute('aria-disabled',a);else el.removeAttribute('aria-disabled');delete el.dataset.buHadAria;const t=el.dataset.buHadTitle;if(t)el.title=t;else el.removeAttribute('title');delete el.dataset.buHadTitle;}
  }
  function applyButtons(){
   const s=state(),lockChat=s.chatBlocked;
   mark(doc.getElementById('actionBtn'),lockChat&&!doc.getElementById('actionBtn')?.classList.contains('recording-mode'),blockedTitle(s,'chat'));
   doc.querySelectorAll('[data-ai-action="retry"],[data-user-action="resend"],[data-user-action="edit"]').forEach(el=>mark(el,lockChat||s.metered,lockChat?blockedTitle(s,'chat'):'Start a new message instead. Editing and retry are not available with the current allowance.'));
   for(const id of ['runAnalysisBtn','confirmReportFormatBtn'])mark(doc.getElementById(id),s.legacyBlocked,s.metered?'Use the confirmed task workflow for Deep Analysis.':blockedTitle(s,'analysis'));
  }
  function render(){
   const s=state();section.hidden=!api.uid();badge.hidden=!api.uid()||s.kind==='admin';badge.dataset.state=s.kind;
   badge.querySelector('[data-bu-label]').textContent=s.kind==='tester'?s.reply+' / '+s.replyLimit+' replies':s.kind==='locked'?'Access unavailable':s.kind==='unavailable'?'Usage unavailable':'Checking…';
   badge.setAttribute('aria-label','Open usage and credits: '+badge.textContent.trim());
   account.dataset.buState=api.uid()&&s.kind!=='admin'?s.kind:'';
   note.hidden=!api.uid()||s.kind==='admin'||s.kind==='tester'&&!s.chatBlocked;
   doc.getElementById('inputArea')?.classList.toggle('bu-with-note',!note.hidden);
   note.querySelector('span').textContent=s.kind==='locked'?'Replies unavailable':s.kind==='unavailable'?'Usage unavailable':s.kind==='checking'?'Checking allowances…':s.chatBlocked?countdown(s.chatReset)+' · daily limit':'';
   note.title=blockedTitle(s,'chat');note.dataset.state=s.kind;
   renderCard(section,s);renderCard(dialog,s);applyButtons();for(const fn of subscribers)fn(s);
  }
  function reset(uid){epoch++;controller?.abort();controller=null;owner=uid;role=null;usage=null;failed=false;request=null;if(dialog.open)dialog.close();render();}
  async function refresh(force=false){
   const uid=api.uid();if(!uid){if(owner!==null)reset(null);return null;}if(owner!==uid)reset(uid);if(request)return force===true?request.then(()=>uid===api.uid()?refresh(false):null):request;
   const version=epoch;controller=new AbortController();const signal=controller.signal, timer=root.setTimeout(()=>{if(version===epoch)controller?.abort();},10000);
   // Profile role is verified only through the same authenticated API, not cached identity.
   const work=Promise.allSettled([api.request('/api/user/profile',{signal}),api.request('/api/workspace/beta/usage',{signal})]).then(([p,u])=>{
    if(version!==epoch||!current())return null;
    if(p.status==='fulfilled'){const fresh=p.value?.profile||p.value;role=['admin','client'].includes(fresh?.role)&&fresh.firebase_uid===uid?fresh.role:null;}else if(role!=='admin')role=null;
    usage=u.status==='fulfilled'?u.value:null;failed=p.status==='rejected'||u.status==='rejected'||!role;
    render();return state();
   }).finally(()=>{root.clearTimeout(timer);if(version===epoch){request=null;controller=null;}});
   request=work;return work;
  }
  function open(){if(!api.uid())return;if(!dialog.open)dialog.showModal();render();refresh();}
  badge.onclick=note.onclick=section.querySelector('[data-bu-open]').onclick=open;
  dialog.querySelectorAll('[data-bu-close]').forEach(b=>b.onclick=()=>dialog.close());
  dialog.querySelector('[data-bu-refresh]').onclick=refresh;
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  // Lock only processing actions; preserve existing navigation, local drafts, copies and saved reports.
  doc.addEventListener('click',e=>{const b=e.target.closest('[data-bu-locked]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(!dialog.open)open();},true);
  api.observeIdentity(user=>{const uid=user?.uid||null;if(owner!==uid)reset(uid);if(uid)refresh();});
  root.addEventListener('focus',refresh);root.addEventListener('qovark-task-saved',()=>refresh(true));root.addEventListener('qovark-report-progress',e=>{if(e.detail?.uid===owner&&['completed','failed','cancelled'].includes(e.detail?.snapshot?.status))refresh(true);});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
  const board=doc.getElementById('chatContainer');if(board&&typeof MutationObserver==='function')new MutationObserver(applyButtons).observe(board,{childList:true,subtree:true});
  const action=doc.getElementById('actionBtn');if(action&&typeof MutationObserver==='function')new MutationObserver(applyButtons).observe(action,{attributes:true,attributeFilter:['class']});
  root.setInterval(()=>{if(!doc.hidden&&api.uid())refresh();},30000);
  root.setInterval(()=>{if(!doc.hidden&&state().kind==='tester'){renderCard(section,state());if(dialog.open)renderCard(dialog,state());}},60000);
  if(api.uid())refresh();else render();
  return {refresh,open,state,applyButtons,blocked:type=>type==='legacy'?state().legacyBlocked:type==='analysis'?state().analysisBlocked:state().chatBlocked,reason:type=>reason(state(),type),isMetered:()=>state().metered,canAsk:q=>!state().chatBlocked||state().kind==='tester'&&directQuestion(q),subscribe(fn){subscribers.add(fn);return()=>subscribers.delete(fn);}};
 }
 if(typeof module==='object'&&module.exports)module.exports={derive,reason,countdown,directQuestion,renderCard};
 else root.mountQovarkBetaUsage=mount;
})(globalThis);
