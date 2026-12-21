(function(){
  window.mountTexter=function(api){
    const path='/api/workspace/texter';
    const services=document.querySelector('#servicesView');
    const pane=services.querySelector('#servicesCategoryPane');
    services.dataset.texter='';
    services.querySelector('.view-title').textContent='TEXTER Smart AI Recheck';
    services.querySelector('.view-subtitle').remove();
    const entry=document.createElement('section');
    entry.className='tx-entry';
    entry.innerHTML=`<section class="tx-intro">
      <span class="service-intro-icon"><img src="./qovark-logo.png" alt=""></span>
      <p>Check a document for unsupported claims, contradictions and numerical discrepancies. Add source files for comparison.</p>
      <button class="page-action-btn accent" type="button">Check a document</button>
      </section><h3>Saved checks</h3><div class="tx-history"></div>`;
    const archive=document.createElement('details');
    archive.className='tx-archive';
    archive.innerHTML='<summary>Earlier expert reviews and recovery files</summary>';
    const receipts=pane.querySelector('.service-receipts-card');
    receipts.querySelector('.service-receipts-heading p').textContent='Access your earlier review cases and recovery files.';
    archive.append(receipts);
    archive.insertAdjacentHTML('beforeend','<h3>Completed reviews</h3><div class="service-work-list" id="archivedReviewsList"></div><p id="archivedReviewsEmpty">No completed reviews yet.</p>');
    const proof=document.getElementById('pagesServiceWorkProofList');
    if(proof)archive.append(proof);
    const legacy=document.createElement('div');
    legacy.hidden=true;
    legacy.append(...pane.children);
    pane.append(entry,archive,legacy);
    const root=document.createElement('dialog');
    root.className='tx-panel';
    root.setAttribute('aria-labelledby','tx-heading');
    root.innerHTML=`<header><strong id="tx-heading">TEXTER Smart AI Recheck</strong>
      <button class="reader-back-btn" aria-label="Close check" type="button">×</button></header>
      <section><h3></h3><small>Preview · Mock AI and research. No live external verification.</small>
      <div class="tx-history"></div>
      <form><div><input type="file" name="document"></div>
      <div><input type="file" name="sources" multiple></div>
      <label class="tx-confirm"><input type="checkbox" required name="credit"> Reserve 1 simulated credit</label>
      <button type="submit" class="page-action-btn accent">Confirm and start check</button></form>
      <p role="status"></p><ol aria-label="Checking activity"></ol>
      <div class="tx-findings"></div>
      <footer hidden><label>Correction instructions<textarea rows="3" maxlength="3000"></textarea></label>
      <button type="button" class="page-action-btn accent">Review selected corrections</button></footer></section>`;
    document.body.append(root);
    const q=s=>root.querySelector(s),form=q('form'),note=q('[role=status]'),results=q('.tx-findings');
    const documentStatus=window.mountWorkspaceUpload(form.elements.document,'Choose document');
    const sourceStatus=window.mountWorkspaceUpload(form.elements.sources,'Add supporting files');
    const submit=form.querySelector('[type=submit]');
    const names={reading:'Reading document',claims:'Identifying claims',comparing:'Comparing supporting information',
      research:'Researching evidence · mock only',preparing:'Preparing findings',limited:'Preview limited to the first 60 claims',
      unreadable:'Some attached files could not be read and were excluded'};
    let epoch=0,owner=null,context=null,job=null,poll=null,request=null,historyEpoch=0;
    const valid=n=>n===epoch && owner && owner===api.uid() && root.open;
    function add(parent,tag,text){
      const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
    }
    function clear(){
      ++epoch;
      clearTimeout(poll);
      form.reset();
      submit.disabled=false;
      q('textarea').value=note.textContent=q('h3').textContent='';
      q('footer').hidden=true;
      for(const node of [results,q('ol'),q('.tx-history')])node.replaceChildren();
      owner=context=job=request=null;
    }
    function close(){
      root.close();
      clear();
    }
    q('header button').onclick=close;
    root.oncancel=e=>{e.preventDefault();close();};
    const title=c=>c.title+(c.version?' · '+(c.kind==='final'?'Final report':'Draft')+' v'+c.version:'');
    function paint(c,n){
      if(!valid(n)||c.task_id!==(context?.task_id||null)||c.kind!==(context?.kind||'upload')||c.version!==(context?.version||null))return;
      const previous=job?.status;
      job=c;
      q('h3').textContent=title(c);
      form.hidden=c.status!=='failed';
      q('ol').replaceChildren();
      for(const stage of new Set(c.events))add(q('ol'),'li',names[stage]||stage);
      for(const f of c.findings.slice(results.children.length)){
        const card=add(results,'article','');
        card.dataset.state=f.classification;
        const label=add(card,'label','');
        if(context){
          const choice=document.createElement('input');choice.type='checkbox';choice.value=results.children.length-1;
          label.append(choice);
        }
        add(label,'strong',f.classification+' · '+f.type);
        add(card,'blockquote',f.claim.excerpt);
        add(card,'small','Document · line '+f.claim.line);
        add(card,'p',f.explanation);
        for(const ref of f.evidence){
          add(card,'small',(ref.source?'Source '+ref.source+' · ':'Document · ')+ref.name+' · line '+ref.line);
          add(card,'blockquote',ref.excerpt);
        }
        if(f.suggestion)add(card,'p',f.suggestion);
      }
      const done=c.status==='completed',failed=c.status==='failed';
      q('footer').hidden=!context||!c.findings.length||(!done&&!failed);
      note.textContent=done?'Check saved · '+c.findings.length+' findings · 1 simulated credit settled':
        failed?'Check interrupted. Credit released. Saved findings remain available.':
        c.status==='queued'?'Queued · credit reserved':'Checking · '+c.findings.length+' findings so far';
      if(done||failed){
        if(previous!==c.status){
          window.dispatchEvent(new Event('qovark-task-saved'));
          if(done)api.alerts?.();
          if(!context)servicesHistory();
        }
        return;
      }
      // Only persisted snapshots advance the timeline. Polling also resumes a detached job.
      poll=setTimeout(()=>refresh(c.id,n),650);
    }
    async function refresh(id,n){
      if(!valid(n))return;
      try {paint((await api.request(path+'/'+id)).check,n);}
      catch {if(valid(n)){note.textContent='Reconnecting to the saved check…';poll=setTimeout(()=>refresh(id,n),2500);}}
    }
    async function history(container,task,scope){
      const uid=api.uid(),ticket=container===entry.lastElementChild?++historyEpoch:0,n=epoch;
      container.replaceChildren();
      if(!uid){add(container,'small','Sign in and unlock the workspace to view your checks.');return;}
      const query=task?'?task='+task+(scope?'&version='+scope.version+'&kind='+scope.kind:''):'?scope=all';
      const current=()=>uid===api.uid()&&(ticket?ticket===historyEpoch:valid(n));
      try {
        const {checks}=await api.request(path+query);
        if(!current())return;
        if(!checks.length)add(container,'small','No saved checks yet.');
        for(const c of checks){
          const button=add(container,'button',title(c)+' · '+c.status+' · '+new Date(c.created_at).toLocaleString());
          button.className='page-action-btn';
          button.onclick=()=>{
            if(!current())return;
            if(c.task_id&&!scope){close();api.openReport(c);return;}
            open(scope,c.id);
          };
        }
        const pending=checks.find(c=>['queued','processing'].includes(c.status));
        if(scope&&pending&&!job&&form.hidden===false)open(scope,pending.id);
      } catch (error) {
        if(!current())return;
        add(container,'small',error.status===404?'Saved checks are unavailable on this test backend.':'Could not load saved checks.');
        const retry=add(container,'button','Retry');
        retry.type='button';
        retry.className='page-action-btn';
        retry.onclick=()=>api.unlock(()=>history(container,task,scope));
      }
    }
    function servicesHistory(){return history(entry.lastElementChild);}
    function open(scope=null,id=null){
      clear();
      owner=api.uid();
      if(!owner)return;
      context=scope;
      form.hidden=!!id;
      form.elements.document.parentElement.hidden=!!scope;
      form.elements.document.disabled=!!scope;
      form.elements.document.required=!scope;
      q('h3').textContent=scope?title(scope):'Independent document';
      if(!root.open)root.showModal();
      q('section').scrollTop=0;
      if(id)refresh(id,epoch);
      else if(scope?.version)history(q('.tx-history'),scope.task_id,scope);
    }
    entry.querySelector('button').onclick=()=>api.unlock(()=>open());
    form.onchange=()=>{request=null;};
    form.onsubmit=async e=>{
      e.preventDefault();
      const n=epoch;
      if(!valid(n)||!form.elements.credit.checked||submit.disabled)return;
      const data=new FormData();
      data.set('requestId',request ||= crypto.randomUUID());
      data.set('creditConfirmed','true');
      data.set('kind',context?.kind||'upload');
      if(context){data.set('task',context.task_id);data.set('version',context.version);}
      else data.set('document',form.elements.document.files[0]);
      for(const f of form.elements.sources.files)data.append('sources',f);
      submit.disabled=true;
      note.textContent='Submitting document…';
      documentStatus('Uploading document…');
      sourceStatus('Uploading supporting files…');
      try {
        const {check}=await api.request(path,{method:'POST',body:data});
        if(!valid(n))return;
        if(!context)servicesHistory();
        window.dispatchEvent(new Event('qovark-task-saved'));
        open(context,check.id);
      } catch(error){
        if(valid(n)){
          note.textContent=error.message;
          documentStatus('Upload could not be confirmed.');
          sourceStatus('Upload could not be confirmed.');
        }
      }
      finally {if(valid(n))submit.disabled=false;}
    };
    q('footer button').onclick=()=>{
      if(!valid(epoch)||!context||!job)return;
      const selected=[...results.querySelectorAll('input:checked')].map(el=>job.findings[Number(el.value)]);
      if(!selected.length){note.textContent='Select at least one finding.';note.scrollIntoView();return;}
      const text=[q('textarea').value.trim(),...selected.map(f=>'Line '+f.claim.line+' “'+f.claim.excerpt+'” — '+f.explanation+(f.suggestion?' '+f.suggestion:'')+
        f.evidence.map(r=>' ['+r.name+', line '+r.line+': '+r.excerpt+']').join(''))].filter(Boolean).join('\n\n');
      if(text.length>10000){note.textContent='Select fewer findings for this revision.';note.scrollIntoView();return;}
      if(api.revise(context,text)){close();api.focus();}
      else note.textContent='Reopen this report version when its current revision finishes.';
    };
    return {open,close,servicesHistory,openArchive(){archive.open=true;},reset(){close();historyEpoch++;entry.lastElementChild.replaceChildren();},
      history(task){
        api.unlock(()=>{
          open({task_id:task.id,title:task.name});
          form.hidden=true;
          history(q('.tx-history'),task.id);
        });
      }};
  };
})();
