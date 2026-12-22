function mountTaskProgress(api, navigate) {
  const header = document.querySelector('.top-bar');
  const app = document.getElementById('appContent');
  const panel = document.createElement('nav');
  panel.className = 'task-progress';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Task workflow');
  panel.innerHTML = `<button type="button" class="task-progress-summary" aria-expanded="false" aria-controls="taskProgressStages"></button>
    <ol id="taskProgressStages"></ol>`;
  header.after(panel);
  const summary = panel.querySelector('button');
  const stages = ['Chat','Scope','Analysis','Draft','Final'];
  const items = stages.map((name, index) => {
    const item = document.createElement('li');
    item.innerHTML = '<button type="button"><span class="task-progress-mark" aria-hidden="true"></span><span></span></button>';
    const button = item.querySelector('button');
    button.lastElementChild.textContent = name;
    button.onclick = () => navigate(name);
    panel.querySelector('ol').append(item);
    return {item,button,index,name};
  });
  let task, evidence, key, ticket = 0, stage, renderingKey;
  window.addEventListener('qovark-report-progress',event=>{
    const {id,uid,snapshot}=event.detail||{};
    if(task && uid===api.uid() && id===evidence?.documentId &&
      ['completed','failed'].includes(snapshot?.status))sync(task,stage,uid,true);
  });
  function collapse() {
    summary.setAttribute('aria-expanded', 'false');
  }
  summary.onclick = () => {
    if (!document.body.classList.contains('keyboard-open')){
      summary.setAttribute('aria-expanded', String(summary.getAttribute('aria-expanded') !== 'true'));
    }
  };
  new MutationObserver(() => {
    if (document.body.classList.contains('keyboard-open')) collapse();
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  const position = () => {
    const feed=api.feed;
    const pinned=feed.clientHeight>0 && feed.scrollHeight-feed.scrollTop-feed.clientHeight<8;
    app.style.setProperty('--task-workflow-top',header.offsetHeight + 'px');
    app.style.setProperty('--task-workflow-height',panel.offsetHeight + 'px');
    if(pinned)feed.scrollTop=feed.scrollHeight;
  };
  const resize = new ResizeObserver(position);
  resize.observe(header);
  resize.observe(panel);

  function paint() {
    if (!task) return;
    const scopeSaved = Boolean(task.scope_confirmed_at && task.scope_brief);
    const legacyDraftSaved = task.draft_count===undefined && ['draft','final'].includes(task.stage);
    const draftSaved = Boolean(task.draft_count || legacyDraftSaved || evidence?.draftSaved);
    const finalSaved = Boolean(task.final_count || evidence?.finalSaved);
    const complete = [scopeSaved,scopeSaved,draftSaved,draftSaved,Boolean(task.completed && (finalSaved || task.final_count===undefined))];
    const running = evidence?.credit ? evidence.credit==='reserved' : task.analysis_pending;
    const failed = !running && evidence?.credit === 'released';
    const current = running ? 'Analysis' : failed ? 'Analysis' : stage;
    summary.textContent = stages.filter((_,index)=>complete[index]).length + ' of 5 complete · ' +
      (failed ? 'Analysis interrupted' : running ? 'Analysis in progress' : current);
    const enabled = [true,scopeSaved,Boolean(api.analysis&&(scopeSaved||draftSaved||failed||running)),draftSaved,finalSaved];
    for (const {item,button,index,name} of items) {
      const state = name==='Analysis'&&failed ? 'failed' : name==='Analysis'&&running ? 'active' :
        complete[index] ? 'completed' : name===current ? 'active' : 'pending';
      item.dataset.state = state;
      button.disabled = !enabled[index];
      if (name === stage) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
      button.querySelector('.task-progress-mark').textContent = state==='completed'?'✓':state==='failed'?'!':String(index+1);
      button.setAttribute('aria-label',name + ', ' + state +
        (name==='Final'&&finalSaved&&!complete[index] ? ', earlier approvals available' : ''));
    }
  }

  function sync(next,view,owner,force=false) {
    stage=view;
    const identity=next && owner ? owner+':'+next.id : null;
    if(identity !== key){
      collapse();
      evidence=null;
      renderingKey=null;
      ticket++;
      key=identity;
    }
    task=next;
    panel.hidden=!next;
    app.classList.toggle('has-task-workflow',Boolean(next));
    if(!next)return;
    const revision=[next.revision,next.updated_at,next.analysis_pending,next.draft_count,next.final_count].join('|');
    if((force||revision!==renderingKey)&&next.scope_confirmed_at){
      renderingKey=revision;
      const request=++ticket;
      const path='/api/workspace/tasks/'+next.id;
      const reports=Boolean(api.reports);
      api.request(path+(reports?'/reports':'/analysis')).then(data=>{
        if(request!==ticket||api.uid()!==owner)return;
        if(reports){
          const versions=(data.versions||[]).slice().sort((a,b)=>b.version-a.version);
          evidence={credit:versions[0]?.credit_status,documentId:versions[0]?.document_id,draftSaved:versions.some(v=>v.credit_status==='settled'),finalSaved:!!data.approvals?.length};
        } else evidence={credit:data.analysis?.credit_status,documentId:data.analysis?.document_id,draftSaved:data.analysis?.credit_status==='settled'};
        paint();
      }).catch(()=>{});
    }
    paint();
  }
  return {sync};
}

customElements.define('qovark-tasks',class extends HTMLElement {
  mount(api) {
    const endpoint='/api/workspace/tasks';
    this.innerHTML=`<button type="button" class="qt-add"><span aria-hidden="true">+</span> New task</button>
      <small class="qt-status" role="status"></small><div class="qt-list"></div><p class="qt-no-results" hidden>No matching tasks.</p>
      <dialog aria-label="Task details"><form>
        <header><strong>New task</strong><button type="button" aria-label="Cancel">×</button></header>
        <label>Task name<input required maxlength="100" autocomplete="off" autofocus></label>
        <fieldset><legend>Category</legend></fieldset>
        <p role="alert"></p><button class="qt-add">Continue →</button>
      </form></dialog>`;
    const get=s=>this.querySelector(s);
    const modal=get('dialog'), form=get('form'), input=get('input'), list=get('.qt-list');
    const status=get('.qt-status'), submit=get('form .qt-add');
    const brand=document.querySelector('.top-bar .brand-copy');
    const title=document.createElement('strong');
    title.className='qt-title';
    brand.after(title);
    const welcome=document.createElement('p');
    welcome.className='qt-welcome';
    for(const name of ['Education','Business','Engineering','Work & Operations','Other']){
      const label=document.createElement('label');
      const radio=document.createElement('input');
      Object.assign(radio,{type:'radio',name:'category',required:true,value:name});
      label.append(radio,name);
      get('fieldset').append(label);
    }
    let owner=false, tasks=[], expanded=new Set(), editing, requestId, generation=0, busy=false;
    let query='';
    let conversations=new Map();
    let openActions=null;
    this.hasChat=(id,uid)=>owner===uid && owner===api.uid() && tasks.some(task=>task.chat_id===id);
    this.setConversations=(uid,items)=>{
      if(uid!==owner || uid!==api.uid())return;
      conversations=new Map(items.map(item=>[item.chatId,item]));
      for(const row of list.children){
        const entry=row.querySelector('[data-chat-count]');
        const count=conversations.get(row.dataset.chat)?.messageCount;
        entry.textContent=Number.isFinite(count)?count:'';
      }
      filter();
    };
    this.search=value=>{query=value.trim().toLowerCase();filter();};
    function filter(){
      for(const row of list.children){
        const conversation=conversations.get(row.dataset.chat);
        const searchable=[row.dataset.search,conversation?.title,conversation?.preview].filter(Boolean).join(' ').toLowerCase();
        row.hidden=!!query&&!searchable.includes(query);
      }
      const empty=get('.qt-no-results');
      empty.hidden=!query||Array.from(list.children).some(row=>!row.hidden);
    }
    function closeActions(){
      if(!openActions)return false;
      const {trigger,menu}=openActions;
      trigger.setAttribute('aria-expanded','false');
      menu.hidden=true;
      openActions=null;
      return true;
    }
    document.addEventListener('click',event=>{
      if(openActions&&!openActions.menu.contains(event.target)&&!openActions.trigger.contains(event.target))closeActions();
    });
    this.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&openActions){
        const {trigger}=openActions;
        closeActions();
        trigger.focus();
        event.preventDefault();
        event.stopPropagation();
      }
    });
    let activeTask;
    const progress=mountTaskProgress(api, name=>{
      const task=activeTask, uid=owner;
      if(!task||!uid||uid!==api.uid())return;
      if(name==='Chat')api.open(task,uid);
      else if(name==='Scope')openSavedScope(task);
      else if(name==='Analysis')api.analysis?.open(task,{review:true});
      else if(name==='Draft'&&api.reports)api.reports.open(task);
      else if(name==='Draft')api.analysis?.open(task);
      else if(name==='Final')api.reports?.open(task,'final');
    });
    this.leaveAnalysis=()=>api.analysis?.close?.();
    this.restoreAnalysis=(id,uid)=>{
      if(!api.analysis || uid!==owner || uid!==api.uid())return false;
      const resume=()=>{
        if(uid!==owner || uid!==api.uid())return;
        const task=tasks.find(item=>item.id===id);
        if(task?.scope_confirmed_at && task.scope_brief)api.analysis.open(task);
      };
      if(tasks.length)resume();
      else refresh().then(()=>{
        if(api.progressContext()?.stage==='Chat')resume();
      });
      return true;
    };
    this.returnToChat=()=>{
      if(!activeTask || owner!==api.uid() || api.active()===activeTask.chat_id)return false;
      api.open(activeTask,owner);
      return true;
    };
    this.openActiveAnalysis=()=>{
      if(!api.analysis || owner!==api.uid() || !activeTask?.scope_confirmed_at || !activeTask.scope_brief)return false;
      api.analysis.open(activeTask);
      return true;
    };
    async function openSavedScope(task){
      const uid=owner;
      if(uid!==api.uid()||api.busy())return;
      const selected=await api.open(task,uid);
      if(selected!==false&&uid===owner&&uid===api.uid())scope?.open(tasks.find(t=>t.id===task.id)||task,uid);
    }
    const scope=window.mountTaskScope?.(api,task=>{
      generation++;
      tasks=[task,...tasks.filter(t=>t.id!==task.id)];
      expanded.add(task.id);
      render();
      api.analysis?.open(task);
    });
    function syncTitle(force=false){
      const context=api.progressContext();
      const task=owner && owner===api.uid() && context &&
        tasks.find(t=>context.id?t.id===context.id:context.chatId&&t.chat_id===context.chatId);
      activeTask=task||null;
      if (task && (context.stage==='Draft'||context.stage==='Final')) api.reports?.syncCategory?.(task);
      const chatTask=task&&context.chatId?task:null;
      if(chatTask) api.feed.querySelectorAll('.qovark-deep-analysis-handoff').forEach(card=>card.remove());
      scope?.sync(chatTask,owner);
      progress.sync(task||null,context?.stage,owner,force);
      const name=task?.name||'';
      if(title.textContent!==name){
        title.textContent=name;
        title.title=name;
      }
      brand.parentElement.classList.toggle('has-task-name',Boolean(task));
      if(chatTask && api.empty()){
        const greeting='How can I help you with '+(task.category==='Other'?'your task':task.category.toLowerCase())+'?';
        if(welcome.textContent!==greeting) welcome.textContent=greeting;
        if(!welcome.isConnected) api.feed.prepend(welcome);
      } else welcome.remove();
      for(const row of list.children) row.classList.toggle('selected',row.dataset.chat===task?.chat_id);
    }
    this.openActiveReport=()=>{
      const task=owner===api.uid() && tasks.find(item=>item.chat_id===api.active());
      if(!api.reports || !task || !(task.draft_count || task.analysis_pending || task.final_count)) return false;
      api.reports.open(task);
      return true;
    };
    function render(){
      closeActions();
      list.replaceChildren();
      for(const task of tasks){
        const row=document.createElement('section');
        row.dataset.chat=task.chat_id;
        row.dataset.search=task.name+' '+task.category;
        row.className='qt-task';
        const detailsId='task-entries-'+task.id;
        const actionsId='task-actions-'+task.id;
        row.innerHTML=`<header class="qt-row">
          <button class="qt-disclosure" type="button" aria-controls="${detailsId}" aria-expanded="false">
            <span class="qt-chevron" aria-hidden="true"></span>
            <span class="qt-task-label"><strong></strong><small></small></span>
          </button>
          <button class="qt-more" type="button" aria-controls="${actionsId}" aria-expanded="false">⋯</button>
        </header>
        <div id="${actionsId}" class="qt-actions" hidden>
          <button type="button">Rename task</button>
          <button type="button">Share conversation</button>
        </div>
        <div id="${detailsId}" class="qt-entries" hidden>
          <button type="button"><span>Chat</span><span class="qt-count" data-chat-count></span></button>
          <button type="button" disabled>Scope Brief</button>
          <button type="button" disabled>Drafts</button>
          <button type="button" disabled>Final Reports</button>
          <button type="button" disabled>TEXTER</button>
          <button type="button" class="qt-analysis" hidden>Start Deep Analysis</button>
        </div>`;
        row.querySelector('strong').textContent=task.name;
        row.querySelector('small').textContent=task.category;
        const [toggle,more,rename,share,chat,brief,drafts,finals,checks,analysis]=row.querySelectorAll('button');
        more.setAttribute('aria-label','Actions for '+task.name);
        const menu=row.querySelector('.qt-actions');
        more.onclick=()=>{
          const wasOpen=openActions?.trigger===more;
          closeActions();
          if(!wasOpen){
            openActions={trigger:more,menu};
            more.setAttribute('aria-expanded','true');
            menu.hidden=false;
          }
        };
        share.disabled=!api.share;
        share.onclick=()=>{
          if(owner!==api.uid())return;
          closeActions();
          more.focus();
          api.share(task,owner,share);
        };
        const count=conversations.get(task.chat_id)?.messageCount;
        if(Number.isFinite(count)) row.querySelector('[data-chat-count]').textContent=count;
        const tick=(button,label)=>{
          const marker=document.createElement('span');
          marker.className='qs-tick';
          marker.setAttribute('aria-label',label);
          marker.textContent='✓';
          button.append(marker);
        };
        const setCount=(button,label,total)=>{
          const name=document.createElement('span');
          name.textContent=label;
          const count=document.createElement('span');
          count.className='qt-count';
          count.textContent=total;
          button.replaceChildren(name,count);
        };
        if(scope && task.scope_brief && task.scope_confirmed_at){
          brief.disabled=false;
          if(api.analysis){
            analysis.hidden=Boolean(task.draft_count||task.analysis_pending||task.final_count);
            analysis.onclick=()=>{if(owner===api.uid())api.analysis.open(task);};
          }
          tick(brief,'Scope confirmed');
          brief.onclick=()=>openSavedScope(task);
        }
        if(api.reports){
          const draftCount=task.draft_count||0;
          const finalCount=task.final_count||0;
          setCount(drafts,'Drafts',draftCount);
          if(draftCount||task.analysis_pending){
            if(draftCount)tick(drafts,'Draft saved');
            drafts.disabled=false;
            drafts.onclick=()=>{if(owner===api.uid())api.reports.open(task);};
          }
          setCount(finals,'Final Reports',finalCount);
          if(task.completed&&finalCount)tick(finals,'Task completed');
          finals.disabled=!finalCount;
          finals.onclick=()=>{if(owner===api.uid())api.reports.open(task,'final');};
        }
        if(api.texter){
          const count=task.check_count||0;
          setCount(checks,'TEXTER',count);
          if(count)tick(checks,'Check saved');
          checks.disabled=!(task.has_checks||count);
          checks.onclick=()=>{if(owner===api.uid())api.texter.history(task);};
        }
        const details=row.querySelector('.qt-entries');
        function show(){
          details.hidden=!expanded.has(task.id);
          toggle.setAttribute('aria-expanded',String(!details.hidden));
        }
        show();
        toggle.onclick=()=>{if(expanded.has(task.id)) expanded.delete(task.id); else expanded.add(task.id);show()};
        chat.onclick=()=>{if(owner===api.uid())api.open(task,owner);};
        rename.onclick=()=>{closeActions();more.focus();edit(task);};
        list.append(row);
      }
      syncTitle();
      filter();
    }
    async function refresh(){
      if(!owner || busy || document.hidden)return;
      const ticket=++generation;
      try {
        const result=await api.request(endpoint);
        if(ticket!==generation || owner!==api.uid())return;
        const next=result.tasks.sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
        if(JSON.stringify(next)!==JSON.stringify(tasks)){tasks=next;render();api.historyChanged?.();}
        status.textContent=tasks.length?'':'Create your first task';
      }catch{if(ticket===generation) status.textContent='Tasks unavailable · Reopen to retry'}
    }
    function edit(task){
      if(busy)return;
      if(!owner || owner!==api.uid()){
        // A protected task workspace must prompt for its existing PIN; do
        // not make New task silently inert or bypass the server PIN check.
        if(api.canUnlockTask?.())api.unlockTask?.(()=>{
          check();
          if(owner&&owner===api.uid())edit(task);
        });
        return;
      }
      editing=task;
      requestId=crypto.randomUUID();
      form.reset();
      input.value=task?.name || '';
      get('fieldset').hidden=get('fieldset').disabled=!!task;
      get('form header strong').textContent=task?'Rename task':'New task';
      submit.textContent=task?'Save changes':'Continue →';
      get('p').textContent='';
      modal.showModal();
    }
    get('.qt-add').onclick=()=>edit(null);
    get('form header button').onclick=()=>modal.close();
    modal.oncancel=e=>{if(busy)e.preventDefault()};
    form.onsubmit=async e=>{
      e.preventDefault();
      const name=input.value.trim(), uid=owner;
      if(!name){input.focus();return}
      if(busy || !uid || uid!==api.uid())return;
      const body=editing?{name,id:editing.id,revision:editing.revision}:{name,category:form.elements.category.value,requestId};
      generation++;
      busy=submit.disabled=get('form header button').disabled=true;
      try {
        const {task}=await api.request(endpoint+(editing?'/rename':''),{method:'POST',body:JSON.stringify(body)});
        if(uid!==api.uid() || uid!==owner || !modal.open)return;
        tasks=[{...tasks.find(t=>t.id===task.id),...task},...tasks.filter(t=>t.id!==task.id)];
        expanded.add(task.id);
        status.textContent='';
        render();
        modal.close();
        if(!editing) await api.open(task,uid);
      }catch(error){get('p').textContent=error?.status===423?'Unlock your protected workspace before retrying.':error?.status===401?'Sign in again before retrying.':'Could not save. Check your connection or reopen the latest task.'}
      finally{busy=submit.disabled=get('form header button').disabled=false;refresh()}
    };
    function check(){
      if(owner!==api.uid()){
        owner=api.uid();
        generation++;
        tasks=[];
        conversations.clear();
        query="";
        scope?.reset();
        expanded.clear();
        editing=null;
        api.analysis?.close?.();
        api.reports?.close?.(false);
        api.texter?.reset?.();
        form.reset();
        get('p').textContent='';
        modal.close();
        get('.qt-add').disabled=!owner;
        status.textContent=owner?'Loading tasks…':'Sign in and unlock to use tasks';
        render();
        refresh();
      }
      get('.qt-add').disabled=!owner&&!api.canUnlockTask?.();
      if(!owner)status.textContent=api.canUnlockTask?.()?'Unlock your workspace to create a task':'Sign in and unlock to use tasks';
      syncTitle();
    }
    check();
    api.observeIdentity(check);
    setInterval(check,600);
    setInterval(refresh,45000);
    window.addEventListener('focus',refresh);
    window.addEventListener('qovark-task-saved',()=>{
      syncTitle(true);
      refresh();
    });
    const viewChanges=new MutationObserver(()=>syncTitle());
    for(const id of ['deepWorkPage','taskAnalysisPage','pagesView','reportReaderModal','filesView','alertsView','servicesView','taskScope']){
      const view=document.getElementById(id);
      if(view)viewChanges.observe(view,{attributes:true,attributeFilter:['class','open','data-report-task']});
    }
    const overlay=document.getElementById('historyOverlay');
    new MutationObserver(()=>{
      if(overlay.classList.contains('open'))refresh();
      else closeActions();
    }).observe(overlay,{attributes:true,attributeFilter:['class']});
    const resize=()=>{
      const viewport=window.visualViewport;
      modal.style.maxHeight=Math.max(120,(viewport?.height || innerHeight)-32)+'px';
      modal.style.top=(viewport?.offsetTop || 0)+'px';
      modal.style.bottom=Math.max(0,innerHeight-(viewport?.height || innerHeight)-(viewport?.offsetTop || 0))+'px';
    };
    window.visualViewport?.addEventListener('scroll',resize);
    window.visualViewport?.addEventListener('resize',resize);
    resize();
  }
});
