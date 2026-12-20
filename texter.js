(function(){
  window.mountTexter=function(api){
    const path='/api/workspace/texter';
    const services=document.querySelector('#servicesView');
    const pane=services.querySelector('#servicesCategoryPane');
    services.querySelector('.view-title').textContent='TEXTER Smart AI Check';
    services.querySelector('.view-subtitle').textContent='Check an independent document against supporting files.';
    const entry=document.createElement('section');
    entry.className='tx-entry';
    entry.innerHTML=`<button class="service-category-card" type="button"><span class="service-category-icon"><i class="fa-solid fa-file-circle-check"></i></span>
      <span class="service-category-copy"><strong>Check a document</strong><small>Upload a document and optional supporting files</small></span></button>
      <h3>Saved checks</h3><div class="tx-history"></div>`;
    for(const child of [...pane.children])child.hidden=true;
    pane.prepend(entry);
    const root=document.createElement('dialog');
    root.className='tx-panel';
    root.setAttribute('aria-labelledby','tx-heading');
    root.innerHTML=`<header><strong id="tx-heading">TEXTER Smart AI Check</strong>
      <button class="reader-back-btn" aria-label="Close check" type="button">×</button></header>
      <section><h3></h3><small>Preview · Mock AI and research. No live external verification.</small>
      <div class="tx-history"></div>
      <form><label>Document<input type="file" name="document"></label>
      <label>Additional supporting files<input type="file" name="sources" multiple></label>
      <label class="tx-confirm"><input type="checkbox" required name="credit"> Reserve 1 simulated credit</label>
      <button class="page-action-btn accent">Confirm and start check</button></form>
      <p role="status"></p><ol aria-label="Checking activity"></ol>
      <div class="tx-findings"></div>
      <footer hidden><label>Correction instructions<textarea rows="3" maxlength="3000"></textarea></label>
      <button type="button" class="page-action-btn accent">Review selected corrections</button></footer></section>`;
    document.body.append(root);
    const q=s=>root.querySelector(s),form=q('form'),note=q('[role=status]'),results=q('.tx-findings');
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
      form.querySelector('button').disabled=false;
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
      if(!uid)return;
      const query=task?'?task='+task+(scope?'&version='+scope.version+'&kind='+scope.kind:''):'';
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
            if(task&&!scope){close();api.openReport(c);return;}
            open(scope,c.id);
          };
        }
        const pending=checks.find(c=>['queued','processing'].includes(c.status));
        if(scope&&pending&&!job&&form.hidden===false)open(scope,pending.id);
      } catch {if(current())add(container,'small','Could not load checks. Reopen to retry.');}
    }
    function servicesHistory(){return history(entry.lastElementChild);}
    function open(scope=null,id=null){
      clear();
      owner=api.uid();
      if(!owner)return;
      context=scope;
      form.hidden=!!id;
      form.elements.document.parentElement.hidden=!!scope;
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
      if(!valid(n)||!form.elements.credit.checked||form.querySelector('button').disabled)return;
      const data=new FormData();
      data.set('requestId',request ||= crypto.randomUUID());
      data.set('creditConfirmed','true');
      data.set('kind',context?.kind||'upload');
      if(context){data.set('task',context.task_id);data.set('version',context.version);}
      else data.set('document',form.elements.document.files[0]);
      for(const f of form.elements.sources.files)data.append('sources',f);
      form.querySelector('button').disabled=true;
      note.textContent='Submitting document…';
      try {
        const {check}=await api.request(path,{method:'POST',body:data});
        if(!valid(n))return;
        if(!context)servicesHistory();
        window.dispatchEvent(new Event('qovark-task-saved'));
        open(context,check.id);
      } catch(error){if(valid(n))note.textContent=error.message;}
      finally {if(valid(n))form.querySelector('button').disabled=false;}
    };
    q('footer button').onclick=()=>{
      if(!valid(epoch)||!context||!job)return;
      const selected=[...results.querySelectorAll('input:checked')].map(el=>job.findings[Number(el.value)]);
      if(!selected.length){note.textContent='Select at least one finding.';note.scrollIntoView();return;}
      const text=[q('textarea').value.trim(),...selected.map(f=>'Line '+f.claim.line+' “'+f.claim.excerpt+'” — '+f.explanation+' '+f.suggestion+
        f.evidence.map(r=>' ['+r.name+', line '+r.line+': '+r.excerpt+']').join(''))].filter(Boolean).join('\n\n');
      if(text.length>10000){note.textContent='Select fewer findings for this revision.';note.scrollIntoView();return;}
      if(api.revise(context,text)){close();api.focus();}
      else note.textContent='Reopen this report version when its current revision finishes.';
    };
    return {open,close,servicesHistory,reset(){close();historyEpoch++;entry.lastElementChild.replaceChildren();},
      history(task){
        api.unlock(()=>{
          open({task_id:task.id,title:task.name});
          form.hidden=true;
          history(q('.tx-history'),task.id);
        });
      }};
  };
})();
