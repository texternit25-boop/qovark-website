(function(root){
 'use strict';
 const isCount=n=>Number.isSafeInteger(n)&&n>=0;
 const directQuestion=q=>/^(?:how many tasks (?:are there|are complete|are completed|are unfinished|are remaining|are left|have i completed|do i have)|what is (?:my )?(?:workspace|task) progress|show (?:me )?(?:my )?(?:workspace|task) progress|(?:which|what) task should i (?:work on|do|focus on) next)$/.test(String(q||'').toLowerCase().trim().replace(/[?.!]+$/,''));
 function limits(usage){
   const tester=usage?.cohort==='tester';
   if(!tester)return {tester:false,chatBlocked:false,analysisBlocked:false};
   const chat=usage?.chat,analysis=usage?.analysis,wallet=usage?.wallet;
   const ready=usage.enabled===true;
   const chatBlocked=!ready||!isCount(chat?.remaining)||chat.remaining===0;
   const analysisBlocked=!ready||!isCount(analysis?.remaining)||analysis.remaining===0||!isCount(wallet?.available)||wallet.available===0;
   return {tester,chatBlocked,analysisBlocked};
 }
 function time(value){const d=new Date(value||'');return Number.isFinite(d.getTime())?d.toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'Not scheduled';}
 if(typeof module!=='undefined'&&module.exports){module.exports={limits,directQuestion,time};return;}
 root.mountBetaUsage=function(api){
   const account=document.getElementById('accountBtn');if(!account)return null;
   const badge=document.createElement('button');badge.type='button';badge.className='qv-beta-badge';badge.hidden=true;
   badge.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 4 14 4 14 0V7M5 12v5c0 4 14 4 14 0v-5"/></svg><span class="qv-beta-count">—</span><span class="qv-beta-label">Credits</span>';
   account.before(badge);
   const dialog=document.createElement('dialog');dialog.className='qv-beta-modal';dialog.setAttribute('aria-labelledby','qv-beta-title');
   dialog.innerHTML='<header><div><small>QOVARK · PRIVATE BETA</small><h2 id="qv-beta-title">Usage & credits</h2></div><button type="button" data-close aria-label="Close usage">×</button></header><div class="qv-beta-body"><p role="status" data-status></p><section><h3>AI replies</h3><strong data-chat>—</strong><div class="qv-beta-meter"><i data-chat-meter></i></div><small data-chat-reset></small><p>Fast Chat and model-powered TEXTER share this allowance.</p></section><section><h3>Deep Analysis</h3><strong data-analysis>—</strong><small data-analysis-reset></small></section><section><h3>Internal credit wallet</h3><strong data-wallet>—</strong><dl><div><dt>Available</dt><dd data-available>—</dd></div><div><dt>Reserved</dt><dd data-reserved>—</dd></div><div><dt>Used</dt><dd data-used>—</dd></div></dl><small data-wallet-end></small><p>Successful reports settle one credit. Failed analysis releases its reservation. Eligible tester wallets receive two credits each UTC week, plus any approved extra. Unused weekly credits expire; outstanding reservations or another active wallet can delay renewal.</p></section></div><footer><button type="button" data-refresh>Refresh balance</button><button type="button" data-done>Done</button></footer>';
   document.body.append(dialog);
   const find=s=>dialog.querySelector(s);
   let owner=null,usage=null,epoch=0,request=null,subscribers=new Set();
   const current=()=>owner&&owner===api.uid();
   const state=()=>limits(current()?usage:null);
   const value=key=>current()?usage?.[key]:null;
   const show=(name,message)=>{find('[data-'+name+']').textContent=message;};
   function analysisReason(){
     if(!state().tester)return '';
     if(!usage?.enabled)return 'Private beta processing is not available to this account right now.';
     if(!isCount(usage.analysis?.remaining)||usage.analysis.remaining===0)return 'Weekly analysis allowance used. Resets '+time(usage.analysis?.resetsAt)+'.';
     if(usage.walletState==='wallet_conflict')return 'An existing wallet requires admin review before beta credits can be issued.';
     if(usage.walletState==='wallet_pending')return 'Prior-week credit reservation must settle before renewal.';
     if(!isCount(usage.wallet?.available)||usage.wallet.available===0)return usage.wallet?.reserved>0?'Your analysis credit is reserved for a running report.':'No analysis credits available. Open Usage & credits for details.';
     return '';
   }
   function mark(button,blocked){
     if(blocked){if(!button.disabled){button.dataset.betaQuotaDisabled='true';button.disabled=true;}}
     else if(button.dataset.betaQuotaDisabled){delete button.dataset.betaQuotaDisabled;if(button.id!=='actionBtn'||!api.busy())button.disabled=false;}
   }
   function applyButtons(){
     const {chatBlocked,analysisBlocked,tester}=state();
     document.querySelectorAll('#actionBtn,[data-ai-action="retry"],[data-user-action="resend"]').forEach(b=>mark(b,chatBlocked));
     const legacy=document.getElementById('runAnalysisBtn');
     if(legacy)mark(legacy,tester); // strict beta uses only the confirmed task route.
   }
   function render(){
     const {tester,chatBlocked,analysisBlocked}=state();
     badge.hidden=!tester;
     const chat=value('chat'),analysis=value('analysis'),wallet=value('wallet');
     const num=n=>isCount(n)?String(n):'—';
     badge.querySelector('.qv-beta-count').textContent=num(wallet?.available);
     badge.dataset.limited=String(chatBlocked||analysisBlocked);
     badge.setAttribute('aria-label','Usage and credits: '+num(chat?.remaining)+' replies, '+num(wallet?.available)+' credits available');
     badge.title=badge.getAttribute('aria-label');
     show('status',!usage?.enabled?'Beta access unavailable. Balances shown only when verified.':usage?.walletState==='wallet_conflict'?'Another active wallet prevents beta allocation. Contact support.':usage?.walletState==='wallet_pending'?'Waiting for a previous credit reservation to settle.':chatBlocked&&analysisBlocked?'Your available AI allowances are used. Saved work stays accessible.':chatBlocked?'Your reply allowance is used.':analysisBlocked?'Analysis requires both a weekly allowance and an available credit.':'Your allowances are ready.');
     show('chat',num(chat?.remaining)+' / '+num(chat?.limit)+' left');
     find('[data-chat-meter]').style.width=isCount(chat?.remaining)&&isCount(chat?.limit)&&chat.limit>0?Math.min(100,chat.remaining/chat.limit*100)+'%':'0%';
     show('chat-reset','Daily reset · '+time(chat?.resetsAt));
     show('analysis',num(analysis?.remaining)+' / '+num(analysis?.limit)+' left');
     show('analysis-reset','Weekly reset · '+time(analysis?.resetsAt));
     show('wallet',num(wallet?.available)+' / '+num(wallet?.allocated)+' available');
     show('available',num(wallet?.available));show('reserved',num(wallet?.reserved));show('used',num(wallet?.used));
     show('wallet-end',wallet?.periodEndsAt?'Credit period ends · '+time(wallet.periodEndsAt):'No active credit period');
     applyButtons();for(const fn of subscribers)fn();
   }
   async function refresh(){
     const uid=api.uid();if(!uid){reset(null);return null;}
     if(owner!==uid)reset(uid);
     if(request)return request;
     const e=epoch;
     const work=Promise.resolve().then(()=>api.request('/api/workspace/qwen-beta/usage')).then(result=>{
       if(e!==epoch||!current())return null;
       usage=result?.cohort==='tester'?result:null;render();return usage;
     }).catch(()=>{
       if(e!==epoch||!current())return null;
       if(usage?.cohort==='tester'){usage={cohort:'tester',enabled:false};render();}
       return null;
     }).finally(()=>{if(e===epoch)request=null;});
     request=work;return work;
   }
   function reset(uid){epoch++;owner=uid;usage=null;request=null;if(dialog.open)dialog.close();render();}
   function open(){if(!state().tester)return;render();if(!dialog.open)dialog.showModal();refresh();}
   badge.onclick=open;find('[data-close]').onclick=find('[data-done]').onclick=()=>dialog.close();find('[data-refresh]').onclick=refresh;
   api.observeIdentity(user=>{reset(user?.uid||null);if(user?.uid)refresh();});
   root.addEventListener('focus',refresh);
   root.addEventListener('qovark-task-saved',refresh);
   root.addEventListener('qovark-report-progress',e=>{if(e.detail?.uid===owner&&['completed','failed','cancelled'].includes(e.detail?.snapshot?.status))refresh();});
   const feed=document.getElementById('chatContainer')||document.getElementById('chatArea');
   if(feed&&typeof MutationObserver==='function')new MutationObserver(applyButtons).observe(feed,{childList:true,subtree:true});
   root.setInterval(()=>{if(!document.hidden&&state().tester)refresh();},30000);
   return {refresh,open,applyButtons,snapshot:()=>current()&&usage?.cohort==='tester'?JSON.parse(JSON.stringify(usage)):null,chatBlocked:()=>state().chatBlocked,analysisBlocked:()=>state().analysisBlocked,isTester:()=>state().tester,analysisReason,chatText:()=>{const c=value('chat');return state().tester&&isCount(c?.remaining)&&isCount(c?.limit)?c.remaining+'/'+c.limit+' replies · resets '+time(c.resetsAt):'';},canAskCopilot:q=>!state().chatBlocked||directQuestion(q),subscribe(fn){subscribers.add(fn);return()=>subscribers.delete(fn);}};
 };
})(globalThis);
