// Build drafts locally from user-authored turns. Assistant suggestions are never
// promoted into requirements, and file labels grant no access to stored content.
(function(root){
  const finished = /^(?:yes|done|finished|ready|nothing else|no more (?:files|information|details)|that['’]?s (?:all|everything)|i['’]?m done|i have (?:provided|supplied|sent|attached) everything)[.!\s]*$/i;
  const outputs = /\b(report|memo|proposal|presentation|slides?|plan|design|analysis|summary|table|pdf|docx?|pptx?|spreadsheet|essay|brief|budget|schedule|outline|letter|email|dashboard|checklist|comparison|diagram|model|chart|code)\b/i;
  const actions = /\b(build|write|create|compare|design|evaluate|analyse|analyze|calculate|review|explain|summari[sz]e|research|prepare|develop|draft|plan|assess|investigate|estimate|need|want|help me|find|produce|identify|improve|solve|determine|objective|goal)\b/i;
  const questions = {
    Education:'What should the learner understand or be able to do?',
    Business:'What decision should the work support, and for whom?',
    Engineering:'What should the design or analysis achieve?',
    'Work & Operations':'Which process or outcome are you trying to improve?',
    Other:'What would you like to accomplish with this task?'
  };
  function inspect(turns){
    const files = new Set(), notes = [];
    let complete=false,waiting=false;
    for(const turn of turns){
      if(turn.sender!=='user') continue;
      const text=String(turn.text||'')
        .replace(/\[file attached: ([^\]\n]+)\]|📎[ \t]*([^\n]+)|\[image attached\]/gi,(_,a,b)=>{
          files.add((a||b||'Attached image').trim());return '';
        }).trim();
      if(turn.imageName) files.add(turn.imageName);
      if(!text || /^(?:please (?:analyse the attached image|inspect the attached file(?: and explain its contents)?)|hi|hello|hey|thanks|thank you)[.!\s]*$/i.test(text)) continue;
      if(finished.test(text)){complete=true;waiting=false;continue}
      if(/^(?:no|not yet|wait|more to come)[.!\s]*$/i.test(text)){complete=false;waiting=true;continue}
      if(complete && /^(?:ok|okay|great|continue|go ahead|proceed)[.! ]*$/i.test(text))continue;
      complete=/(?:that's all|nothing else|no more files|all (?:files|information) (?:supplied|attached))[.! ]*$/i.test(text);
      notes.push(text);
    }
    // Do not offer a draft for a format alone ("write a report") or a greeting.
    const subject=t=>t.toLowerCase()
      .replace(/\b(i|we|a|an|the|to|please|can|could|you|my|me|for|about|help|with|some|this|that|it|on|in|as|how|do|would|like|make|want|need|give|create|prepare|write|produce|draft|detailed|short|long|professional|brief|report|proposal|essay|pdf|memo|presentation|project|output|format|file|attached|document|work|task)\b/g,' ')
      .replace(/[^\p{L}\p{N}]+/gu,'').length>=3;
    const meaningful=notes.filter(t=>! /^(?:expected output|deliverable|output|format)\s*[:–-]/i.test(t));
    const goal=meaningful.find(t=>t.length>=10 && (subject(t)||files.size) &&
      (actions.test(t)||outputs.test(t)||t.endsWith('?')||/[^\u0000-\u007F]{6}/.test(t))) ||
      (meaningful.length>1 && outputs.test(meaningful[0]) && subject(meaningful[1]) ?
        meaningful.slice(0,2).join(' ') : '');
    return {goal,notes,files:[...files],complete,waiting};
  }
  function draft(task,info){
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
      <header><div><small></small><h2 id="qsHeading">Scope Brief</h2></div>
        <button type="button" aria-label="Close scope brief">×</button></header>
      <div class="qs-body">
        <label>Objective<textarea name="objective" rows="3" maxlength="4000" required></textarea></label>
        <label>Category<select name="category"></select></label>
        <label>Requirements<textarea name="requirements" rows="4" maxlength="24000" placeholder="Constraints, audience and priorities"></textarea></label>
        <label>Supporting files<textarea name="files" rows="2" maxlength="8000" placeholder="No files supplied"></textarea></label>
        <label>Expected output<textarea name="output" rows="2" maxlength="4000" placeholder="Describe the deliverable and format" required></textarea></label>
      </div>
      <div role="status"></div>
      <footer><button type="button">Copy</button><button type="button">Read Aloud</button>
        <button class="qs-action" type="submit">Continue →</button></footer>
    </form>`;
    document.body.append(dialog);
    const form=dialog.querySelector('form'),status=form.querySelector('[role=status]');
    const [close,copy,read,save]=form.querySelectorAll('button');
    for(const name of Object.keys(questions))form.elements.category.add(new Option(name,name));
    let current,owner,editing,saving=false,processing=false,epoch=0,signature='';
    const valid=()=>owner && api.uid()===owner && current && api.active()===current.chat_id;
    const active=()=>valid() && editing && current.id===editing.id && dialog.open;
    const values=()=>Object.fromEntries(new FormData(form));
    const plain=()=>Array.from(form.querySelectorAll('label'),label=>
      label.firstChild.textContent+'\n'+(label.querySelector('select,textarea').value.trim()||'—')).join('\n\n');
    function fit(){
      const view=window.visualViewport;
      dialog.style.height=Math.min(810,(view?.height||innerHeight)-24)+'px';
      dialog.style.top=((view?.offsetTop||0)+Math.max(12,((view?.height||innerHeight)-810)/2))+'px';
    }
    window.visualViewport?.addEventListener('resize',fit);
    window.visualViewport?.addEventListener('scroll',fit);
    function show(task,brief){
      editing=task;
      form.querySelector('small').textContent=task.name;
      for(const [key,value] of Object.entries(brief))if(form.elements.namedItem(key))form.elements.namedItem(key).value=value;
      status.textContent='Continue saves and confirms this scope.';
      fit();dialog.showModal();form.querySelector('.qs-body').scrollTop=0;
    }
    function reset(){
      epoch++;signature='';card.remove();current=null;owner=null;editing=null;
      if(dialog.open)dialog.close();
      form.reset();status.textContent='';form.querySelector('small').textContent='';
    }
    close.onclick=()=>dialog.close();
    dialog.oncancel=e=>{if(saving)e.preventDefault()};
    dialog.onclose=()=>{api.stop();editing=null;};
    copy.onclick=async()=>{
      if(!active())return;
      try{await navigator.clipboard.writeText(plain());status.textContent='Copied.'}
      catch{status.textContent='Copy unavailable. Select the text to copy it manually.'}
    };
    read.onclick=()=>{if(active())api.speak(plain())};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!active()||saving)return;
      const brief=values(),{id,revision}=editing,ticket=epoch;
      if(!brief.objective.trim()||!brief.output.trim()){
        status.textContent='Add an objective and expected output.';return;
      }
      saving=save.disabled=close.disabled=true;
      form.querySelector('.qs-body').inert=true;
      status.textContent='Saving scope…';
      try{
        const {task}=await api.request('/api/workspace/tasks/scope',{
          method:'POST',body:JSON.stringify({id,revision,brief})
        });
        if(ticket!==epoch||!active())return;
        if(task?.id!==id||!task.scope_confirmed_at||!task.scope_brief)throw Error();
        dialog.close();onSaved(task);api.toast('Scope brief confirmed');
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
      if(!info.goal||info.waiting)return;
      processing=true;api.hud('Creating scope brief…');
      try{
        await new Promise(resolve=>setTimeout(resolve,180));
        if(ticket===epoch&&valid()&&!api.busy()&&task.id===current.id&&!dialog.open)show(task,draft(task,info));
      }finally{processing=false;api.hide()}
    };
    function sync(task,uid){
      if(owner!==uid||current?.id!==task?.id)reset();
      owner=uid;current=task;
      if(!valid()||api.busy()){card.remove();signature='';return}
      const turns=api.turns(),last=turns.at(-1);
      const key=[task.id,task.revision,turns.length,last?.text].join('|');
      if(key===signature && (card.isConnected||!turns.length&&!task.scope_brief))return;
      signature=key;
      const info=inspect(turns);
      if(!turns.length&&!task.scope_brief){card.remove();return}
      const confirmed=!!task.scope_confirmed_at&&!!task.scope_brief;
      create.hidden=!confirmed&&(!info.goal||info.waiting);
      create.textContent=confirmed?'View Scope Brief':'Create Scope Brief';
      ask.textContent=confirmed?'':!info.goal?questions[task.category]:
        info.waiting?'Add the remaining details, then say “done” when you’re ready.':
        info.complete?'':info.files.length?'Your files are included. Have you finished adding supporting information?':
        'Have you finished adding supporting information?';
      if(last?.sender==='ai' && /\?\s*$/.test(last.text) && (!info.goal || /anything else|finished|all (?:the )?(?:supporting|files)|more (?:information|details|files)/i.test(last.text)))ask.textContent='';
      ask.hidden=!ask.textContent;
      if(ask.hidden&&create.hidden){card.remove();return}
      const nearBottom=api.feed.scrollHeight-api.feed.clientHeight-api.feed.scrollTop<100;
      api.feed.append(card);
      if(nearBottom)api.feed.scrollTop=api.feed.scrollHeight;
    }
    return {sync,reset,open(task,uid){
      if(uid!==api.uid()||api.active()!==task.chat_id||!task.scope_brief)return;
      sync(task,uid);if(valid()&&!api.busy())show(task,task.scope_brief);
    }};
  };
})(globalThis);
