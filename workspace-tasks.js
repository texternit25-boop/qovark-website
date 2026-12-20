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
          brief.onclick=async()=>{
            const uid=owner;
            if(uid!==api.uid()||api.busy())return;
            await api.open(task,uid);
            if(owner===uid)scope.open(tasks.find(t=>t.id===task.id)||task,uid);
          };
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
        tasks=[{...tasks.find(t=>t.id===task.id),...task},...tasks.filter(t=>t.id!==task.id)];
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
        conversations.clear();
        query="";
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
