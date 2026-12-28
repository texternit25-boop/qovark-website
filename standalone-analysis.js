(function(root){
  'use strict';
  const endpoint='/api/workspace/standalone-analysis';
  const isDirect=task=>task?.origin==='standalone'||/^analysis_[0-9a-f]{32}$/i.test(task?.chat_id||'');
  const formatName={txt:'Plain text report',pdf:'PDF report'};
  root.isQovarkStandaloneAnalysis=isDirect;
  root.mountStandaloneAnalysis=function(api){
    const page=document.getElementById('standaloneAnalysisPage');
    if(!page)return null;
    page.innerHTML=`<div class="sa-pane">
      <header class="sa-header"><div><small>QOVARK · DEEP ANALYSIS</small><h1>Independent analysis</h1><p>Start a report without opening a conversation.</p></div>
        <button type="button" class="page-action-btn" data-sa-back aria-label="Back to Fast Chat" title="Fast Chat"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button></header>
      <div class="sa-grid"><section class="sa-card" aria-labelledby="sa-prepare"><h2 id="sa-prepare">New analysis</h2>
      <p class="sa-hint">Prepare your scope and source first. Credits are only reserved after separate confirmation.</p>
      <form class="sa-form"><fieldset disabled>
        <label>Report name<input name="name" required maxlength="100" autocomplete="off" placeholder="Name your report"></label>
        <label>Category<select name="category" required aria-label="Analysis category"><option value="">Choose category</option><option>Education</option><option>Business</option><option>Engineering</option><option>Work &amp; Operations</option><option>Other</option></select></label>
        <label>Objective<textarea name="objective" required maxlength="3000" rows="3" placeholder="What should the report establish?"></textarea></label>
        <label>Requirements <span class="sa-optional">(optional)</span><textarea name="requirements" maxlength="3000" rows="2" placeholder="Audience, details or constraints"></textarea></label>
        <label>Expected output<select name="output" required aria-label="Expected output"><option value="">Choose format</option><option value="txt">Plain text</option><option value="pdf">PDF</option></select></label>
        <div class="sa-source"><label for="saSource">Supporting document</label><input id="saSource" name="source" type="file" required accept=".txt,.csv,text/plain,text/csv"><small>Current intake: one UTF-8 TXT or CSV, up to 4 KB.</small></div>
        <button type="submit" class="dw-btn primary-submit">Continue to review</button>
      </fieldset></form><p class="sa-status" role="status" aria-live="polite"></p>
      </section><section class="sa-card sa-saved" aria-labelledby="sa-saved-title"><div class="sa-saved-head"><h2 id="sa-saved-title">Saved analyses</h2><button type="button" class="page-action-btn" data-sa-refresh>Refresh</button></div><div class="sa-list"></div><details class="sa-archived" hidden><summary>Archived preparations</summary><div class="sa-archive-list"></div></details></section></div>
      </div>`;
    const form=page.querySelector('form'),fields=form.querySelector('fieldset'),status=page.querySelector('.sa-status'),list=page.querySelector('.sa-list');
    const refreshButton=page.querySelector('[data-sa-refresh]');
    const source=form.elements.source;
    const uploadStatus=root.mountWorkspaceUpload?.(source,'Choose supporting document',{
      validate:files=>files.length!==1?"Choose one TXT or CSV file up to 4 KB.":root.QovarkInputLimits.chatFileIssue({name:files[0].name,type:/\.csv$/i.test(files[0].name)?"text/csv":"text/plain",size:files[0].size},true),
      hint:'One UTF-8 TXT or CSV · up to 4 KB',
      validateBytes:bytes=>root.QovarkInputLimits.betaTextIssue(bytes),
      onState:()=>paint()
    })||(()=>{});
    let owner=null,ticket=0,requestId=null,canPrepare=false,pending=false,listRequest=null,saveRequest=null;
    const valid=(epoch,uid)=>ticket===epoch&&owner===uid&&api.uid()===uid;
    const current=()=>owner&&api.uid()===owner;
    const paint=()=>{fields.disabled=!canPrepare||pending;refreshButton.disabled=pending;form.querySelector('[type="submit"]').disabled=!canPrepare||pending||uploadStatus.ready?.()===false||!source.files.length;};
    function message(value){status.textContent=value;}
    function stateText(task){
      const record=Array.isArray(task.analysis)?task.analysis[0]:task.analysis;
      return record?.credit_status==='settled'?'Draft ready':record?.credit_status==='released'?'Interrupted · credit released':record?'Processing':'Scope prepared';
    }
    function draw(tasks,archived=[]){
      list.replaceChildren();
      const archiveBox=page.querySelector('.sa-archived'),archiveList=page.querySelector('.sa-archive-list');archiveBox.hidden=!archived.length;archiveList.replaceChildren();
      for(const task of archived.filter(isDirect)){
        const item=document.createElement('article');item.className='sa-item';const name=document.createElement('strong');name.textContent=task.name;const restore=document.createElement('button');restore.type='button';restore.className='page-action-btn';restore.textContent='Restore';restore.onclick=async()=>{const uid=owner,epoch=ticket;if(!current()||pending)return;pending=true;paint();try{await api.request('/api/workspace/tasks/restore',{method:'POST',body:JSON.stringify({id:task.id,revision:task.revision})});}catch(error){if(valid(epoch,uid))message(error.message||'Restore not confirmed.');}finally{if(valid(epoch,uid)){pending=false;await refresh();}}};item.append(name,restore);archiveList.append(item);
      }
      if(!tasks.length){const p=document.createElement('p');p.className='sa-hint';p.textContent='Prepared and completed analyses will appear here.';list.append(p);return;}
      for(const task of tasks.filter(isDirect)){
        const item=document.createElement('article');item.className='sa-item';
        const name=document.createElement('strong');name.textContent=task.name;
        const meta=document.createElement('small');meta.textContent=task.category+' · '+stateText(task);
        const actions=document.createElement('div');actions.className='sa-actions';
        const open=document.createElement('button');open.type='button';open.className='page-action-btn';open.textContent='Open';open.onclick=()=>{if(current()&&!pending)api.openTask(task);};
        actions.append(open);
        if(!stateText(task).startsWith('Scope')){item.append(name,meta,actions);list.append(item);continue;}
        const archive=document.createElement('button');archive.type='button';archive.className='page-action-btn';archive.textContent='Archive';archive.onclick=async()=>{
          const uid=owner,epoch=ticket;if(!current()||pending)return;
          if(!await api.confirm('Archive this prepared analysis? It will not be submitted or charged.',{title:'Archive preparation',confirmText:'Archive'}))return;
          if(!valid(epoch,uid)||pending)return;pending=true;paint();
          try{await api.request('/api/workspace/tasks/archive',{method:'POST',body:JSON.stringify({id:task.id,revision:task.revision})});if(valid(epoch,uid))message('Preparation archived.');}
          catch(error){if(valid(epoch,uid))message(error.message||'Archive not confirmed. Refresh and retry.');}
          finally{if(valid(epoch,uid)){pending=false;await refresh();}}
        };actions.append(archive);item.append(name,meta,actions);list.append(item);
      }
    }
    function reset(uid){
      if(uid===owner)return;
      ticket++;listRequest?.abort();saveRequest?.abort();listRequest=saveRequest=null;
      owner=uid||null;requestId=null;pending=false;canPrepare=false;form.reset();draw([]);message(owner?'Loading analysis access…':'Sign in to view your analyses.');paint();
    }
    async function refresh(){
      reset(api.uid());if(!current())return;
      const uid=owner,epoch=ticket;listRequest?.abort();const controller=new AbortController();listRequest=controller;
      canPrepare=false;paint();
      try{
        const r=await api.request(endpoint,{signal:controller.signal});
        if(!valid(epoch,uid)||controller.signal.aborted)return;
        if(!Array.isArray(r.tasks)||r.tasks.some(t=>!isDirect(t))||!Array.isArray(r.archived)||r.archived.some(t=>!isDirect(t)))throw Error('Saved analysis list could not be verified.');
        canPrepare=r.canPrepare===true;draw(r.tasks,r.archived);
        message(canPrepare?'Ready to prepare. No analysis or credit use yet.':'New analysis preparation is unavailable. Saved analyses remain accessible.');
      }catch(error){if(valid(epoch,uid)&&!controller.signal.aborted){canPrepare=false;list.replaceChildren();message(error.status===404?'Independent analysis is not available on this server yet.':error.message||'Could not load analyses. Refresh to retry.');}}
      finally{if(valid(epoch,uid)&&listRequest===controller){listRequest=null;paint();}}
    }
    page.querySelector('[data-sa-back]').onclick=api.back;
    refreshButton.onclick=refresh;
    form.addEventListener('input',()=>{if(!pending)requestId=null;});
    form.addEventListener('change',()=>{if(!pending)requestId=null;});
    form.onsubmit=async event=>{
      event.preventDefault();if(!current()||pending||!canPrepare)return;
      const file=source.files[0];
      if(!file||source.files.length!==1||! /\.(txt|csv)$/i.test(file.name)||file.size<1||file.size>4096){message('Choose one TXT or CSV file up to 4 KB.');return;}
      if(uploadStatus.ready?.()===false){message(uploadStatus.issue?.()||"Wait until the source is ready.");return;}
      const data=new FormData(form);data.set("source",new File([file],file.name,{type:/\.csv$/i.test(file.name)?"text/csv":"text/plain",lastModified:file.lastModified}));data.set('requestId',requestId||=crypto.randomUUID());
      const uid=owner,epoch=ticket;const controller=new AbortController();saveRequest=controller;pending=true;paint();message('Saving the confirmed scope and source…');uploadStatus('Preparing document…');
      try{
        const {task}=await api.request(endpoint,{method:'POST',body:data,signal:controller.signal});
        if(!valid(epoch,uid)||controller.signal.aborted)return;
        if(!isDirect(task)||!task.scope_confirmed_at||!task.scope_brief)throw Error('The prepared scope could not be verified. Retry to recover it.');
        requestId=null;form.reset();message('Scope prepared. No credits used.');
        if(page.classList.contains('active'))api.openTask(task);
        else await refresh();
      }catch(error){if(valid(epoch,uid)&&!controller.signal.aborted){message(error.message||'Preparation not confirmed. Retry using the same details.');uploadStatus('Source still selected.');}}
      finally{if(valid(epoch,uid)&&saveRequest===controller){saveRequest=null;pending=false;paint();}}
    };
    api.observeIdentity?.(()=>{reset(api.uid());if(page.classList.contains('active'))refresh();});
    reset(api.uid());
    return {open:refresh,clear:()=>reset(null)};
  };
})(window);
