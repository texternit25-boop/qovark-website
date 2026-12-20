customElements.define('qovark-tasks',class extends HTMLElement {
  mount(api) {
    const endpoint='/api/workspace/tasks';
    this.innerHTML=`<button class="qt-add">＋ New task</button>
      <small role="status"></small><div class="qt-list"></div>
      <dialog aria-label="Task details"><form>
        <header><strong>New task</strong><button type="button" aria-label="Cancel">×</button></header>
        <label>Task name<input required maxlength="100" autocomplete="off" autofocus></label>
        <fieldset><legend>Category</legend></fieldset>
        <p role="alert"></p><button class="qt-add">Continue →</button>
      </form></dialog>`;
    const get=s=>this.querySelector(s);
    const modal=get('dialog'), form=get('form'), input=get('input'), list=get('.qt-list');
    const status=get('small'), submit=get('form .qt-add');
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
    const scope=window.mountTaskScope?.(api,task=>{
      generation++;
      tasks=[task,...tasks.filter(t=>t.id!==task.id)];
      expanded.add(task.id);
      render();
      api.analysis?.open(task);
    });
    function syncTitle(){
      const task=owner && owner===api.uid() && tasks.find(t=>t.chat_id===api.active());
      scope?.sync(task||null,owner);
      if(title.textContent!==(task?.name || '')) title.textContent=task?.name || '';
      brand.style.setProperty('display',task?'none':'flex','important');
      if(task && api.empty()){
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
      list.replaceChildren();
      for(const task of tasks){
        const row=document.createElement('section');
        row.dataset.chat=task.chat_id;
        row.innerHTML=`<header><button aria-label="Toggle details">›</button><button><strong></strong><small></small></button>
          <button aria-label="Rename task"><i class="fa-solid fa-pen"></i></button></header>
          <div><button>Chat history</button><button disabled>Scope brief</button>
          <button disabled>Drafts</button><button disabled>Final reports</button>
          <button disabled>TEXTER AI Check</button></div>`;
        row.querySelector('strong').textContent=task.name;
        row.querySelector('small').textContent=task.category;
        const [toggle,resume,rename,chat,brief,drafts,finals]=row.querySelectorAll('button');
        if(scope && task.scope_brief && task.scope_confirmed_at){
          brief.disabled=false;
          if(api.analysis){
            drafts.disabled=false;
            drafts.textContent=task.stage==='draft'?'Drafts ✓':'Deep Analysis';
            drafts.onclick=()=>{if(owner===api.uid())api.analysis.open(task)};
          }
          brief.innerHTML='Scope Brief <span class="qs-tick" aria-label="Confirmed">✓</span>';
          brief.onclick=async()=>{
            const uid=owner;
            if(uid!==api.uid()||api.busy())return;
            await api.open(task,uid);
            if(owner===uid)scope.open(tasks.find(t=>t.id===task.id)||task,uid);
          };
        }
        if (api.reports && task.scope_brief) {
          const draftCount=task.draft_count || 0, finalCount=task.final_count || 0;
          if (draftCount || task.analysis_pending) {
            drafts.textContent='Drafts ('+draftCount+')';
            if (draftCount) {
              const tick=document.createElement('span');
              tick.className='qs-tick';
              tick.setAttribute('aria-label','Draft saved');
              tick.textContent=' ✓';
              drafts.append(tick);
            }
            drafts.disabled=false;
            drafts.onclick=()=>{if(owner===api.uid())api.reports.open(task);};
          }
          finals.textContent='Final Reports ('+finalCount+')';
          finals.disabled=!finalCount;
          if (task.completed && finalCount) {
            const tick=document.createElement('span');
            tick.className='qs-tick';
            tick.setAttribute('aria-label','Task completed');
            tick.textContent=' ✓';
            finals.append(tick);
          }
          finals.onclick=()=>{if(owner===api.uid())api.reports.open(task,'final');};
        }
        if(api.texter){
          const checks=row.querySelector('div button:last-child');
          checks.textContent='TEXTER ('+(task.check_count||0)+')';
          checks.disabled=!task.has_checks;
          checks.onclick=()=>{if(owner===api.uid())api.texter.history(task);};
        }
        const details=row.lastElementChild;
        function show(){
          details.hidden=!expanded.has(task.id);
          toggle.setAttribute('aria-expanded',String(!details.hidden));
        }
        show();
        toggle.onclick=()=>{if(expanded.has(task.id)) expanded.delete(task.id); else expanded.add(task.id);show()};
        resume.onclick=chat.onclick=()=>{if(owner===api.uid()) api.open(task,owner)};
        rename.onclick=()=>edit(task);
        list.append(row);
      }
      syncTitle();
    }
    async function refresh(){
      if(!owner || busy || document.hidden)return;
      const ticket=++generation;
      try {
        const result=await api.request(endpoint);
        if(ticket!==generation || owner!==api.uid())return;
        const next=result.tasks.sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
        if(JSON.stringify(next)!==JSON.stringify(tasks)){tasks=next;render()}
        status.textContent=tasks.length?'':'Create your first task';
      }catch{if(ticket===generation) status.textContent='Tasks unavailable · Reopen to retry'}
    }
    function edit(task){
      if(!owner || owner!==api.uid() || busy)return;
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
        tasks=[task,...tasks.filter(t=>t.id!==task.id)];
        expanded.add(task.id);
        status.textContent='';
        render();
        modal.close();
        if(!editing) await api.open(task,uid);
      }catch{get('p').textContent='Could not save. Check your connection or reopen the latest task.'}
      finally{busy=submit.disabled=get('form header button').disabled=false;refresh()}
    };
    function check(){
      if(owner!==api.uid()){
        owner=api.uid();
        generation++;
        tasks=[];
        scope?.reset();
        expanded.clear();
        editing=null;
        api.analysis?.close();
        api.reports?.close(false);
        api.texter?.reset();
        form.reset();
        get('p').textContent='';
        modal.close();
        get('.qt-add').disabled=!owner;
        status.textContent=owner?'Loading tasks…':'Sign in and unlock to use tasks';
        render();
        refresh();
      }
      syncTitle();
    }
    check();
    api.observeIdentity(check);
    setInterval(check,600);
    setInterval(refresh,45000);
    window.addEventListener('focus',refresh);
    window.addEventListener('qovark-task-saved',refresh);
    new MutationObserver(()=>{if(document.getElementById('historyOverlay').classList.contains('open'))refresh()})
      .observe(document.getElementById('historyOverlay'),{attributes:true,attributeFilter:['class']});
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
