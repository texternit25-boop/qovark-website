(function(root){
  const {inspect,questions}=typeof module!=='undefined'&&module.exports?require('./scope-intake'):root.taskIntake;
  function draft(task,info){
    const outputs = /\b(report|memo|proposal|presentation|slides?|plan|design|analysis|summary|table|pdf|docx?|pptx?|spreadsheet|essay|brief|budget|schedule|outline|letter|email|dashboard|checklist|comparison|diagram|model|chart|code)\b/i;
    const lines=info.notes.flatMap(t=>t.split(/\n+|(?<=[.!?])\s+/)).filter(Boolean);
    const objective=info.goal.split(/\n+|(?<=[.!?])\s+/)[0];
    const deliverable=[...lines].reverse().find(t=>outputs.test(t))||'';
    const format=deliverable.match(/\b(?:(?:a|an|the)\s+)?(?:[\w-]+\s+){0,3}(?:report|memo|proposal|presentation|slides?|summary|table|pdf|docx?|pptx?|spreadsheet|essay|brief|budget|schedule|outline|letter|email|dashboard|checklist|diagram)\b/i);
    const output=(deliverable===objective && format ? format[0].replace(/^(?:please\s+)?(?:write|draft|deliver|prepare|create|build|produce|give me|i need)\s+(?:an?\s+)?/i,'') : deliverable).replace(/^(?:expected output|output|deliverable)\s*[:–-]\s*/i,'');
    return {objective,category:task.category,requirements:[...new Set(lines.filter(t=>t!==objective&&!/^(?:expected output|output|deliverable)\s*[:–-]/i.test(t)))].join('\n'),
      files:info.files.join('\n'),output};
  }
  if(typeof module!=='undefined' && module.exports){module.exports={inspect,draft};return}

  root.mountTaskScope=function(api,onSaved){
    const card=document.createElement('section');
    card.className='qs-prompt';
    card.innerHTML='<p></p><button type="button" class="qs-action">Create Scope Brief</button>';
    const ask=card.querySelector('p'),create=card.querySelector('button');
    const dialog=document.createElement('dialog');
    dialog.id='taskScope';dialog.setAttribute('aria-labelledby','qsHeading');
    dialog.innerHTML=`<form>
      <header><div><h2 id="qsHeading">Scope Brief</h2><small></small></div>
        <button type="button" aria-label="Close scope brief">×</button></header>
      <div class="qs-body">
        <label>Objective<textarea name="objective" rows="2" maxlength="4000" required></textarea></label>
        <label>Category<select name="category"></select></label>
        <label>Requirements<textarea name="requirements" rows="3" maxlength="24000" placeholder="Constraints, audience and priorities"></textarea></label>
        <label>Supporting files<textarea name="files" rows="2" maxlength="8000" placeholder="No files supplied"></textarea></label>
        <section class="qs-selected-evidence" hidden aria-label="Selected evidence"><strong>Selected evidence</strong><div data-fr-summary></div><small>Original files stay intact. Excluded areas may contain important context.</small></section>
        <label>Expected output<textarea name="output" rows="2" maxlength="4000" placeholder="Describe the deliverable and format" required></textarea></label>
      </div>
      <div role="status"></div>
      <footer><div class="qs-tools">
        <button type="button" aria-label="Copy" title="Copy"><i class="fa-solid fa-copy" aria-hidden="true"></i><span>Copy</span></button>
        <button type="button" aria-label="Read Aloud" title="Read Aloud"><i class="fa-solid fa-volume-high" aria-hidden="true"></i><span>Read Aloud</span></button>
        </div><button class="qs-action" type="submit">Continue →</button></footer>
    </form>`;
    const app=document.getElementById('appContent');
    app.append(dialog);
    const fastRecheck=window.QovarkFastRecheck?.mount(api,app);
    const form=dialog.querySelector('form'),status=form.querySelector('[role=status]');
    const [close,copy,read,save]=form.querySelectorAll('button');
    for(const name of Object.keys(questions))form.elements.category.add(new Option(name,name));
    let preparedSelection=null;
    let current,owner,editing,saving=false,processing=false,epoch=0,signature='',blockedComposer=false;
    const valid=()=>owner && api.uid()===owner && current && api.active()===current.chat_id;
    const active=()=>valid() && editing && current.id===editing.id && dialog.open;
    const values=()=>Object.fromEntries(new FormData(form));
    const plain=()=>Array.from(form.querySelectorAll('label'),label=>
      label.firstChild.textContent+'\n'+(label.querySelector('select,textarea').value.trim()||'—')).join('\n\n');
    function fit(){
      const view=window.visualViewport;
      const height=view?.height||innerHeight;
      const top=view?.offsetTop||0;
      dialog.style.setProperty('--scope-viewport-height', height+'px');
      dialog.style.setProperty('--scope-viewport-top', top+'px');
      dialog.style.setProperty('--scope-viewport-bottom', Math.max(0,innerHeight-height-top)+'px');
    }
    window.visualViewport?.addEventListener('resize',fit);
    window.visualViewport?.addEventListener('scroll',fit);
    function show(task,brief,source='',selection=null,summary=null){
      editing=task;preparedSelection=selection;
      const evidence=form.querySelector('.qs-selected-evidence');
      const savedSummary=summary||task.fast_recheck_summary;
      evidence.hidden=!savedSummary;
      const details=evidence.querySelector('[data-fr-summary]');details.replaceChildren();
      if(savedSummary){
        const count=document.createElement('p'),fileCount=savedSummary.fileCount??savedSummary.selectedFileCount;count.textContent=(savedSummary.selected??savedSummary.selectedSectionCount)+' of '+(savedSummary.available??savedSummary.availableSectionCount)+' sections selected across '+fileCount+' '+(fileCount===1?'file.':'files.');details.append(count);
        for(const entry of savedSummary.focus||[]){const item=document.createElement('p');item.textContent=entry.file+': '+entry.references.map(r=>r.section+' ('+r.location+')').join('; ');details.append(item);}
      }
      const confirmed=!!task.scope_confirmed_at;
      for(const input of form.querySelectorAll('textarea'))input.readOnly=confirmed;
      form.elements.category.disabled=confirmed;
      save.hidden=confirmed;
      form.querySelector('small').textContent=task.name;
      for(const [key,value] of Object.entries(brief))if(form.elements.namedItem(key))form.elements.namedItem(key).value=value;
      status.textContent=source==='fallback'?'Draft from this conversation · Review before saving.':
        source==='mock'?'Simulated draft · Review before saving.':confirmed?'Confirmed scope':'Continue saves and confirms this scope.';
      api.texter?.minimize?.();
      api.suppressAssistant?.();
      fit();app.dataset.scopeDock='open';
      const composer=document.getElementById('inputArea');if(composer&&!composer.inert){composer.inert=true;blockedComposer=true;}
      if(!dialog.open)dialog.show();
      api.resize?.();form.querySelector('.qs-body').scrollTop=0;
    }
    function closeDock(){
      if(dialog.open)dialog.close();
      delete app.dataset.scopeDock;
      if(blockedComposer){const composer=document.getElementById('inputArea');if(composer)composer.inert=false;blockedComposer=false;}
      api.resize?.();
    }
    function reset(nextOwner=null){
      const preserve=Boolean(owner&&owner===nextOwner&&api.uid()===owner);
      epoch++;signature='';card.remove();current=null;owner=null;editing=null;preparedSelection=null;
      fastRecheck?.reset({preserve});
      closeDock();
      form.reset();status.textContent='';form.querySelector('small').textContent='';
    }
    close.onclick=()=>{if(!saving)closeDock();};
    dialog.oncancel=e=>{e.preventDefault();if(!saving)closeDock();};
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.closest('#taskScope')){e.preventDefault();if(!saving)closeDock();}});
    dialog.onclose=()=>{if(dialog.open)return;closeDock();api.stop();editing=null;};
    copy.onclick=async()=>{
      if(!active())return;
      try{await navigator.clipboard.writeText(plain());status.textContent='Copied.'}
      catch{status.textContent='Copy unavailable. Select the text to copy it manually.'}
    };
    read.onclick=()=>{if(active())api.speak(plain())};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!active()||saving||editing.scope_confirmed_at)return;
      const brief=values(),{id,revision}=editing,ticket=epoch;
      if(!brief.objective.trim()||!brief.output.trim()){
        status.textContent='Add an objective and expected output.';return;
      }
      saving=save.disabled=close.disabled=true;
      form.querySelector('.qs-body').inert=true;
      status.textContent='Saving scope…';
      try{
        const {task}=await api.request('/api/workspace/tasks/scope',{
          method:'POST',body:JSON.stringify({id,revision,brief,ready:true,...(preparedSelection?{fastRecheckSelection:preparedSelection}:{})})
        });
        if(ticket!==epoch||!active())return;
        if(task?.id!==id||!task.scope_confirmed_at||!task.scope_brief)throw Error();
        closeDock();onSaved(task);api.toast('Scope brief confirmed');
      }catch(error){
        if(ticket===epoch)status.textContent=error.status===409?
          'This task changed. Copy your edits, then reopen the latest version.':
          'Scope not saved. Your edits are still here. Check your connection and retry.';
      }finally{
        saving=save.disabled=close.disabled=false;
        form.querySelector('.qs-body').inert=false;
      }
    };
    create.onclick=async()=>{
      if(!valid()||api.busy()||processing||dialog.open)return;
      if(current.scope_brief)return show(current,current.scope_brief);
      const info=inspect(api.turns()),ticket=epoch,task=current;
      if(!info.goal)return;
      processing=true;api.hud('Creating scope brief…');
      try{
        const result=await api.request('/api/workspace/tasks/scope/generate',{
          method:'POST',body:JSON.stringify({id:task.id,ready:true})
        });
        if(ticket!==epoch||!valid()||api.busy()||task.id!==current.id||dialog.open)return;
        const latest=inspect(api.turns());
        if(!latest.goal||result.id!==task.id)return;
        const brief=result.source==='fallback'?draft(task,latest):result.brief;
        if(result.source==='fallback'&&result.labels?.length)brief.files=result.labels.join('\n');
        const nextTask={...task,revision:result.revision};
        if(result.fastRecheckAvailable===true&&fastRecheck){
          fastRecheck.open(nextTask,brief,()=>ticket===epoch&&valid()&&task.id===current.id&&!dialog.open,(prepared,selection,summary)=>show(nextTask,prepared,result.source,selection,summary));
        }else show(nextTask,brief,result.source);
      }catch(error){
        if(ticket===epoch)api.toast(error.message||'Could not prepare scope. Please retry.');
      }finally{processing=false;api.hide()}
    };
    function sync(task,uid){
      if(owner!==uid||current?.id!==task?.id)reset(uid);
      owner=uid;current=task;
      if(!valid()||api.busy()){card.remove();signature='';return}
      const turns=api.turns(),last=turns.at(-1);
      const key=[task.id,task.revision,turns.length,last?.text].join('|');
      if(key===signature && (card.isConnected||!turns.length&&!task.scope_brief))return;
      signature=key;
      const info=inspect(turns);
      if(!turns.length&&!task.scope_brief){card.remove();return}
      const confirmed=!!task.scope_confirmed_at&&!!task.scope_brief;
      create.hidden=!confirmed&&!info.goal;
      create.textContent=confirmed?'View Scope Brief':'Create Scope Brief';
      ask.textContent=confirmed?'':!info.goal?questions[task.category]:
        info.waiting?'Add the remaining details, then create your Scope Brief when ready.':
        'Create a Scope Brief when your objective and supporting information are ready.';
      if(last?.sender==='ai' && /\?\s*$/.test(last.text) && (!info.goal || /anything else|finished|all (?:the )?(?:supporting|files)|more (?:information|details|files)/i.test(last.text)))ask.textContent='';
      ask.hidden=!ask.textContent;
      if(ask.hidden&&create.hidden){card.remove();return}
      const nearBottom=api.feed.scrollHeight-api.feed.clientHeight-api.feed.scrollTop<80;
      // Keep the action in the transcript and preserve scroll position when reviewing older messages.
      if(card!==api.feed.lastElementChild) api.feed.append(card);
      if(nearBottom&&!document.body.classList.contains('keyboard-open'))api.feed.scrollTop=api.feed.scrollHeight;
    }
    return {sync,reset,open(task,uid){
      if(uid!==api.uid()||api.active()!==task.chat_id||!task.scope_brief)return;
      sync(task,uid);if(valid()&&!api.busy())show(task,task.scope_brief);
    }};
  };
})(globalThis);

