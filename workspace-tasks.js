// Removing a project removes only its grouping reference and links to it.
function qovarkProjectRemoval(entries,id,expectedName){
  if(!entries||typeof entries!=='object'||Array.isArray(entries)||!/^project:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||!Object.hasOwn(entries,id)||entries[id]!==expectedName||typeof expectedName!=='string')return null;
  return Object.fromEntries(Object.entries(entries).filter(([key,value])=>key!==id&&!(key.startsWith('link:')&&value===id)));
}
// Conversation actions unfold in the history row; sharing and deletion still use their existing confirmation paths.
let openConversationActions=null, conversationActionSequence=0;
function closeConversationActions(){
  if(!openConversationActions)return;
  const {trigger,menu}=openConversationActions;
  trigger.setAttribute('aria-expanded','false');menu.hidden=true;openConversationActions=null;
}
document.addEventListener('click',event=>{
  if(openConversationActions&&!openConversationActions.wrapper.contains(event.target))closeConversationActions();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&openConversationActions){
    const {trigger}=openConversationActions;closeConversationActions();
    if(trigger.isConnected)trigger.focus({preventScroll:true});
    event.preventDefault();
  }
});
function mountConversationActions(wrapper, options) {
  const row=document.createElement('div');row.className='qv-conversation-row';
  const open=wrapper.querySelector('.history-chat-item');if(open)row.append(open);
  const actions=document.createElement('div');actions.className='history-chat-actions';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='history-chat-action';
  const id='qv-conversation-actions-'+(++conversationActionSequence);
  trigger.textContent='⋯';trigger.setAttribute('aria-label','Conversation actions: '+options.title);trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',id);
  const menu=document.createElement('div');menu.id=id;menu.className='qv-conversation-menu';menu.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label','Conversation actions');
  menu.innerHTML='<div class="qv-conversation-options"><button type="button" data-organize>Rename or organize</button><button type="button" data-share>Share conversation</button><button type="button" data-delete class="danger">Delete conversation</button></div><div class="qv-conversation-editor" hidden></div>';
  const editor=menu.querySelector('.qv-conversation-editor');
  const choices=menu.querySelector('.qv-conversation-options');
  const close=()=>{if(openConversationActions?.trigger===trigger)closeConversationActions();};
  trigger.onclick=()=>{
    const wasOpen=openConversationActions?.trigger===trigger;
    closeConversationActions();
    if(wasOpen||!options.valid())return;
    editor.replaceChildren();editor.hidden=true;choices.hidden=false;
    openConversationActions={trigger,menu,wrapper};trigger.setAttribute('aria-expanded','true');menu.hidden=false;
  };
  open?.addEventListener('click',close);
  menu.querySelector('[data-organize]').onclick=()=>{if(!options.valid()){close();return;}choices.hidden=true;editor.hidden=false;options.organize(editor,close);};
  menu.querySelector('[data-share]').onclick=()=>{close();if(options.valid()){trigger.focus({preventScroll:true});options.share(trigger);}};
  menu.querySelector('[data-delete]').onclick=()=>{close();if(options.valid()){trigger.focus({preventScroll:true});options.remove(trigger);}};
  actions.append(trigger);row.append(actions);wrapper.append(row,menu);
}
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
    this.innerHTML=`<section class="qt-section qt-project-section" aria-label="Projects">
      <header class="qt-section-head"><span class="qt-section-icon"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></span><h2>Projects</h2><span class="qt-section-count" data-project-count></span><button type="button" class="qt-new-project" aria-label="New project" title="New project">+ New</button></header>
      <p class="qt-section-hint">Group related tasks in one place. <span data-project-status></span></p><div class="qt-projects"></div><div class="qt-legacy-slot"></div></section>
      <section class="qt-section qt-task-section" aria-label="Tasks">
      <header class="qt-section-head"><span class="qt-section-icon"><i class="fa-solid fa-list-check" aria-hidden="true"></i></span><h2>Tasks</h2><span class="qt-section-count" data-task-count></span><button type="button" class="qt-add" aria-label="New task" title="New task">+ New</button></header>
      <p class="qt-section-hint">Tasks not assigned to a project.</p>
      <small class="qt-status" role="status"></small><div class="qt-list"></div><p class="qt-no-results" hidden>No matching tasks.</p>
      <details class="qt-trash" hidden><summary>Trash <span data-trash-count></span></summary><p>Restore tasks without losing saved work.</p><div class="qt-trash-list"></div></details></section>
      <dialog aria-label="Task details"><form>
        <header><strong>New task</strong><button type="button" aria-label="Cancel">×</button></header>
        <label>Task name<input required maxlength="100" autocomplete="off" autofocus></label>
        <label class="qt-task-project-label">Project<select name="project" aria-label="Project"></select></label>
        <fieldset><legend>Category</legend></fieldset>
        <p role="alert"></p><button class="qt-add">Continue →</button>
      </form></dialog>
      <dialog class="qt-organization-dialog" aria-label="Organize workspace"><form>
        <header><strong></strong><button type="button" aria-label="Cancel">×</button></header>
        <label class="qt-organization-name">Project name<input maxlength="100" autocomplete="off"></label>
        <label class="qt-organization-project">Project<select name="destination"></select></label>
        <p role="alert"></p><button class="qt-add">Save</button>
      </form></dialog>`;
    const get=s=>this.querySelector(s);
    const modal=get('dialog'), form=get('form'), input=get('input'), list=get('.qt-list');
    const status=get('.qt-status'), submit=get('form .qt-add');
    const projectList=get('.qt-projects'), projectDialog=get('.qt-organization-dialog'), projectForm=projectDialog.querySelector('form');
    const taskProject=form.elements.project, destination=projectForm.elements.destination;
    const oldWorkspace=document.getElementById('legacyProjectArchive');
    if(oldWorkspace)get('.qt-legacy-slot').append(oldWorkspace);
    let projects=[], projectLinks={}, trashed=[], trashReady=false, expandedProjects=new Set(), projectLoaded=false, orgEdit=null, orgBusy=false, assistantProject=null;
    const projectFor=task=>projects.find(p=>p.id===projectLinks[task.id]);
    function projectOptions(select,value=''){
      const option=(name,value)=>{const el=document.createElement('option');el.textContent=name;el.value=value;return el;};
      select.replaceChildren(option('No project',''),...projects.map(p=>option(p.name,p.id)));
      select.value=projects.some(p=>p.id===value)?value:'';
    }
    this.setProjects=(uid,items,links,syncStatus)=>{
      if(uid!==owner||uid!==api.uid())return;
      get("[data-project-status]").textContent=syncStatus?.includes("offline")?" · Offline":"";
      if(projectLoaded&&JSON.stringify([projects,projectLinks])===JSON.stringify([items,links]))return;
      projects=items;projectLinks=links;projectLoaded=true;
      // Projects stay collapsed until selected; the active project's task remains in view.
      const currentProject=activeTask&&projectFor(activeTask);if(currentProject)expandedProjects.add(currentProject.id);
      if(!modal.open&&!projectDialog.open)render();
    };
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
    let owner=false, tasks=[], expanded=new Set(), editing, requestId, generation=0, busy=false, taskIndexReady=false, assistantTask=null;
    const app=document.getElementById('appContent'), history=document.getElementById('historyOverlay');
    const rootNav=document.createElement('div');
    rootNav.className='qv-context-root';
    rootNav.innerHTML='<button type="button" data-context="projects"><span class="qt-section-icon"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></span><strong>Projects</strong><span class="qv-state-dots"></span><small></small><span class="qv-context-chevron" aria-hidden="true"></span></button><button type="button" data-context="tasks"><span class="qt-section-icon"><i class="fa-solid fa-list-check" aria-hidden="true"></i></span><strong>Tasks</strong><span class="qv-state-dots"></span><small></small><span class="qv-context-chevron" aria-hidden="true"></span></button>';
    rootNav.insertAdjacentHTML('beforeend','<button type="button" data-context="conversations"><span class="qt-section-icon"><i class="fa-regular fa-comments" aria-hidden="true"></i></span><strong>Conversations</strong><span class="qv-state-dots"></span><small></small><span class="qv-context-chevron" aria-hidden="true"></span></button>');
    this.before(rootNav);
    const archive=document.getElementById('taskArchive'), archiveHome=archive?.parentElement, archiveAnchor=document.createComment('Conversation archive home');
    archive?.before(archiveAnchor);
    const rail=document.createElement('aside');
    rail.id='qvContextRail';rail.hidden=true;rail.setAttribute('aria-label','Work context');
    rail.innerHTML='<header class="qv-context-head"><button type="button" data-context-back aria-label="Back to workspace history"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><h2></h2><button type="button" data-context-toggle aria-label="Minimize sidebar" aria-controls="qvContextRail" aria-expanded="true"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9 5v14"/></svg></button></header><div class="qv-context-search"><input type="search" placeholder="Search" aria-label="Search current work area"></div><div class="qv-context-scroll"></div><footer class="qv-context-footer"><button type="button" data-context-create></button></footer>';
    const blank=document.createElement('section');blank.id='qvContextBlank';blank.hidden=true;
    blank.innerHTML='<div><h2></h2><p>Choose an item from this area to open its own work and workflow.</p><button type="button">Back to workspace history</button></div>';
    const mobile=document.createElement('div');mobile.id='qvTaskMobileNav';mobile.hidden=true;
    mobile.innerHTML='<button type="button" data-mobile-context></button><span class="qv-mobile-context-title"></span><div class="qv-mobile-texter"></div>';
    const shade=document.createElement('button');shade.type='button';shade.id='qvContextShade';shade.hidden=true;shade.setAttribute('aria-label','Dismiss workspace sidebar');
    app.append(rail,blank,mobile,shade);rail.querySelector('.qv-context-scroll').append(this);
    // Mount the context header in the real top bar rather than spending a second row in the rail.
    const contextHead=rail.querySelector('.qv-context-head');contextHead.hidden=true;
    const topBar=app.querySelector('.top-bar');topBar.prepend(contextHead);
    const railSearch=rail.querySelector('.qv-context-search input'), toggle=contextHead.querySelector('[data-context-toggle]'), create=rail.querySelector('[data-context-create]');
    const desktopRobot=document.getElementById('navTexterDesktop'), robotHome=desktopRobot?.parentElement;
    const wide=matchMedia('(min-width:768px)');
    let railMode=null, browsing=false, mobileOpen=false, railCollapsed=false, conversationId=null, lastTaskId=null, checkStates=new Map(), checkRequest=0;
    const analysisStates=new Map();let analysisRequest=0;
    const modeFor=task=>task?(projectFor(task)?'projects':'tasks'):null;
    const modeName=mode=>mode==='projects'?'Projects':mode==='tasks'?'Tasks':'Conversations';
    const setHistory=open=>api.history?api.history(open):history?.classList.toggle('open',open);
    const showHistory=()=>{if(app.hasAttribute('data-qv-guide')){const mode=railMode;exitContext();setHistory(false);app.querySelector(`[data-welcome-destination="${mode}"]`)?.focus({preventScroll:true});return;}if(railMode==='conversations')exitContext();else{mobileOpen=false;closeActions();paintRail();}setHistory(true);};
    const moveRobot=target=>{if(desktopRobot&&target&&desktopRobot.parentElement!==target)target.append(desktopRobot);};
    function paintRail(){
      const mode=railMode;
      if(mode)app.dataset.qvContext=mode;else delete app.dataset.qvContext;
      app.toggleAttribute('data-qv-browsing',!!mode&&browsing);
      app.querySelector('.bottom-nav')?.toggleAttribute('inert',mode==='conversations'&&browsing);
      rail.hidden=!mode||(wide.matches?railCollapsed:!mobileOpen);
      const phoneDrawer=!wide.matches&&!rail.hidden;
      shade.hidden=!phoneDrawer;
      const headParent=phoneDrawer?rail:topBar;
      if(contextHead.parentElement!==headParent)headParent.prepend(contextHead);
      if(phoneDrawer){rail.setAttribute('role','dialog');rail.setAttribute('aria-modal','true');}else{rail.removeAttribute('role');rail.removeAttribute('aria-modal');}
      if(mode!=='conversations'||rail.hidden)closeConversationActions();
      blank.hidden=!mode||!browsing;
      mobile.hidden=true; // Phone task workspaces use the top-bar sidebar control, not a bottom navigation strip.
      app.toggleAttribute('data-qv-rail-collapsed',!!mode&&rail.hidden);
      rail.dataset.mode=mode||'';
      contextHead.hidden=!mode;
      contextHead.querySelector('h2').textContent=mode?modeName(mode):'Work area';
      contextHead.querySelector('[data-context-back]').setAttribute('aria-label',app.hasAttribute('data-qv-guide')?'Back to welcome':'Back to workspace history');
      blank.querySelector('button').textContent=app.hasAttribute('data-qv-guide')?'Back to welcome':'Back to workspace history';
      toggle.setAttribute('aria-expanded',String(!rail.hidden));
      toggle.setAttribute('aria-label',rail.hidden?'Restore sidebar':'Minimize sidebar');toggle.title=toggle.getAttribute('aria-label');
      create.hidden=mode==='conversations';
      create.textContent=mode==='projects'?'+ New project':'+ New task';
      get('.qt-project-section').parentElement.hidden=mode==='conversations';
      if(archive){
        if(mode==='conversations'){
          if(archive.parentElement!==rail.querySelector('.qv-context-scroll'))rail.querySelector('.qv-context-scroll').append(archive);
          archive.hidden=false;archive.open=true;
        }else{
          if(archive.parentElement!==archiveHome)archiveAnchor.after(archive);
          archive.hidden=true;archive.open=false;
        }
      }
      get('.qt-project-section').hidden=mode!=='projects';
      get('.qt-task-section').hidden=mode!=='tasks';
      blank.querySelector('h2').textContent=mode?'Choose '+(mode==='projects'?'a project task':mode==='conversations'?'a conversation':'a task'):'';
      mobile.querySelector('[data-mobile-context]').textContent=mode?modeName(mode):'';
      mobile.querySelector('.qv-mobile-context-title').textContent='';
      if(mode&&mode!=='conversations')moveRobot(rail.hidden?mobile.querySelector('.qv-mobile-texter'):rail.querySelector('.qv-context-footer'));
      else moveRobot(robotHome);
      api.resize?.();
    }
    function enterMode(mode){
      if(!['projects','tasks','conversations'].includes(mode))return;
      closeActions();railMode=mode;browsing=app.hasAttribute('data-qv-guide')||(mode==='conversations'?!!activeTask||!api.active():modeFor(activeTask)!==mode);mobileOpen=true;railCollapsed=false;if(mode==='conversations')conversationId=browsing?null:api.active();
      brand.parentElement.classList.toggle('has-task-name',Boolean(activeTask)&&!browsing);
      setHistory(false);paintRail();contextHead.querySelector('[data-context-back]').focus({preventScroll:true});
      if(mode==='conversations'){api.refreshConversations?.();syncTitle();}
      refresh();
    }
    const exitContext=()=>{railMode=null;browsing=false;mobileOpen=false;lastTaskId=null;railCollapsed=false;conversationId=null;closeActions();paintRail();};
    this.exitContext=exitContext;
    this.openStandaloneConversation=()=>{
      if(owner!==api.uid())return;
      if(railMode!=='conversations'){railCollapsed=false;}
      railMode='conversations';browsing=false;mobileOpen=false;lastTaskId=null;activeTask=null;conversationId=api.active();
      paintRail();syncTitle();
    };
    // Welcome navigation uses the same owner-scoped list controls after auth/PIN.
    this.openWelcomeList=mode=>{
      if(!['projects','tasks','conversations'].includes(mode))return false;
      check();
      if(!owner||owner!==api.uid())return false;
      enterMode(mode);
      return true;
    };
    this.conversationQuery=()=>railMode==='conversations'?railSearch.value.trim().toLowerCase():null;
    this.isTaskIndexReady=uid=>Boolean(taskIndexReady&&uid===owner&&uid===api.uid());
    // Read-only binding for TEXTER handoff. Never infer task identity from a
    // filename, title or ID supplied by the question. Archived work is blocked.
    this.assistantChatBinding=(uid,chatId)=>{
      if(!this.isTaskIndexReady(uid)||!chatId)return {ready:false};
      const matches=tasks.filter(t=>t.chat_id===chatId),deleted=trashed.some(t=>t.chat_id===chatId);
      if(deleted||matches.length>1)return {ready:false};
      const task=matches[0];
      return {ready:true,task:task?{id:task.id,revision:task.revision,stage:task.stage,confirmed:Boolean(task.scope_confirmed_at),completed:Boolean(task.completed),label:task.name}:null};
    };
    this.refreshAssistantChatBinding=async uid=>uid===owner&&uid===api.uid()&&await refresh()===true&&uid===owner&&uid===api.uid();

    rootNav.querySelectorAll('button').forEach(button=>button.onclick=()=>enterMode(button.dataset.context));
    contextHead.querySelector('[data-context-back]').onclick=showHistory;blank.querySelector('button').onclick=showHistory;
    mobile.querySelector('[data-mobile-context]').onclick=()=>{mobileOpen=true;paintRail();contextHead.querySelector('[data-context-back]').focus({preventScroll:true});};
    toggle.onclick=()=>{
      if(!railMode)return;
      closeActions();
      if(wide.matches)railCollapsed=!railCollapsed;else mobileOpen=!mobileOpen;
      paintRail();
    };
    shade.onclick=()=>{if(browsing){showHistory();return;}toggle.click();toggle.focus({preventScroll:true});};
    create.onclick=()=>{if(railMode==='projects')organize(null);else if(railMode==='tasks')edit(null);};
    railSearch.addEventListener('input',e=>{if(!e.isComposing)this.search(railSearch.value);});
    railSearch.addEventListener('compositionend',()=>this.search(railSearch.value));
    wide.addEventListener('change',()=>{if(wide.matches)mobileOpen=false;else mobileOpen=!!browsing&&!railCollapsed;paintRail();});
    function taskState(task){
      if(task.analysis_pending||['queued','processing'].includes(checkStates.get(task.id)))return 'processing';
      if(checkStates.get(task.id)==='failed'||analysisStates.get(task.id)?.credit==='released'||task.stage==='failed')return 'failed';
      if(task.completed||task.draft_count||task.final_count||task.check_count||checkStates.get(task.id)==='completed')return 'ready';
      return '';
    }
    function drawDots(node,current,state){
      if(!node)return;
      const target=node.parentElement;target?.classList.toggle('qv-context-current',current);
      if(current)target?.setAttribute('aria-current','true');else target?.removeAttribute('aria-current');
      const key=String(current)+':'+state;if(node.dataset.stateKey===key)return;
      node.dataset.stateKey=key;node.replaceChildren();
      // The active highlight is separate from a red failure marker.
      // Do not use a success or processing dot; saved progress is in the workflow.
      if(current||state!=='failed')return;
      const dot=document.createElement('span');dot.className='qv-context-dot failed';dot.setAttribute('role','img');
      dot.setAttribute('aria-label','Saved processing failure');dot.title='Saved processing failure';node.append(dot);
    }
    function paintContextStatus(){
      for(const row of taskRows()){
        const task=tasks.find(t=>t.chat_id===row.dataset.chat);
        if(task)drawDots(row.querySelector('.qv-state-dots'),activeTask?.id===task.id,taskState(task));
      }
      const groupState=members=>members.some(t=>taskState(t)==='failed')?'failed':members.some(t=>taskState(t)==='processing')?'processing':members.some(t=>taskState(t)==='ready')?'ready':'';
      for(const group of projectList.querySelectorAll('.qt-project')){
        const members=tasks.filter(t=>projectFor(t)?.id===group.dataset.projectId);
        drawDots(group.querySelector('.qv-state-dots'),members.some(t=>t.id===activeTask?.id),groupState(members));
      }
      for(const button of rootNav.querySelectorAll('button')){
        const mode=button.dataset.context,members=tasks.filter(t=>modeFor(t)===mode);
        button.querySelector('small').textContent=mode==='projects'?String(projects.length):mode==='conversations'?String(archive?.querySelectorAll('[data-chat-key]').length||0):String(members.length);
        drawDots(button.querySelector('.qv-state-dots'),mode==='conversations'?railMode===mode&&!browsing:modeFor(activeTask)===mode,groupState(members));
      }
      archive?.querySelectorAll('.history-chat-item').forEach(button=>{
        const row=button.closest('[data-chat-key]');
        const current=!!row&&row.dataset.chatKey===(railMode==='conversations'?conversationId:api.active())&&!activeTask&&!browsing;
        button.classList.toggle('current',current);
        let dot=button.querySelector('.qv-state-dots');
        if(!dot){dot=document.createElement('span');dot.className='qv-state-dots';button.append(dot);}
        drawDots(dot,current,'');
      });
    }
    async function refreshCheckStatus(uid){
      if(!api.texter||!tasks.some(t=>t.has_checks||t.check_count)||uid!==owner||uid!==api.uid())return;
      const ticket=++checkRequest;
      try{
        const {checks}=await api.request('/api/workspace/texter?scope=all');
        if(ticket!==checkRequest||uid!==owner||uid!==api.uid())return;
        const next=new Map();
        for(const c of Array.isArray(checks)?checks:[]){
          if(!tasks.some(t=>t.id===c.task_id))continue;
          const old=next.get(c.task_id);
          if(!old||['queued','processing'].includes(c.status))next.set(c.task_id,c.status);
        }
        checkStates=next;paintContextStatus();
      }catch{if(ticket===checkRequest&&uid===owner){checkStates.clear();paintContextStatus();}}
    }

    async function refreshAnalysisStatus(uid){
      if((!api.reports&&!api.analysis)||uid!==owner||uid!==api.uid())return;
      const ticket=++analysisRequest, candidates=tasks.filter(t=>t.scope_confirmed_at&&!t.analysis_pending&&['analysis','draft','final'].includes(t.stage));
      // Check a saved version only when its revision/status changes or a saved-event invalidates the cache.
      const key=t=>[t.revision,t.updated_at,t.stage,t.analysis_pending,t.draft_count,t.final_count].join(':');
      const pending=candidates.filter(t=>analysisStates.get(t.id)?.key!==key(t));
      for(let i=0;i<pending.length;i+=4){
        const batch=pending.slice(i,i+4);
        const results=await Promise.allSettled(batch.map(async task=>{
          const data=await api.request('/api/workspace/tasks/'+task.id+(api.reports?'/reports':'/analysis'));
          const latest=api.reports?(data.versions||[]).slice().sort((a,b)=>Number(b.version)-Number(a.version))[0]:data.analysis;
          return{task,key:key(task),credit:latest?.credit_status||''};
        }));
        if(ticket!==analysisRequest||uid!==owner||uid!==api.uid())return;
        for(const result of results)if(result.status==='fulfilled')analysisStates.set(result.value.task.id,{key:result.value.key,credit:result.value.credit});
        paintContextStatus();
      }
    }
    let query='';
    let conversations=new Map();
    let openActions=null;
    this.ownerUid=()=>owner===api.uid()?owner:null;
    this.openOrganizerTask=async(id,uid)=>{if(!uid||owner!==uid||api.uid()!==uid||busy)return false;await refresh();if(owner!==uid||api.uid()!==uid||busy)return false;const task=tasks.find(t=>t.id===id);if(!task)return false;await api.open(task,uid);return owner===uid&&api.uid()===uid&&api.active()===task.chat_id;};
    this.ownsTask=(id,uid)=>owner===uid&&uid===api.uid()&&tasks.some(t=>t.id===id);
    // Navigation resolves only the signed-in workspace's current records. No mutations
    // or inference requests are performed; all views use existing guarded controls.
    this.navigateAssistantTarget=async(target,uid,isCurrent)=>{
      const current=()=>uid&&uid===owner&&uid===api.uid()&&isCurrent?.()===true&&!busy&&!orgBusy&&!api.busy();
      const fail=message=>({ok:false,message});
      if(!current()||!target||typeof target.name!=='string'||target.name.length>100)return fail('Finish the current workspace action, then try again.');
      const key=value=>String(value||'').trim().normalize('NFKC').toLowerCase();
      const rowsFor=(items,name)=>items.filter(item=>key(item.name)===key(name));
      // Missing or ambiguous names should leave the real sidebar open, without
      // guessing which record to open or changing the account's saved data.
      const chooseFrom=(mode,message)=>{
        if(!current())return fail('Workspace changed during navigation.');
        railSearch.value='';this.search('');enterMode(mode);
        if(!current()||rail.hidden||railMode!==mode)return fail('Could not open the workspace list.');
        const note=message+' Opened '+modeName(mode)+' so you can choose.'+(mode==='tasks'?' Tasks assigned to projects are listed under Projects.':'');
        api.toast?.(note);
        return {ok:true,list:true,message:note};
      };
      if(target.kind==='form'){
        if(target.name==='project'){if(!await api.refreshAssistantProjects?.(uid)||!current())return fail('Projects are not synced. Try again when ready.');enterMode('projects');organize(null);return projectDialog.open?{ok:true,message:'Opened the new project form. Fill it in and save only when ready.'}:fail('Could not open the project form.');}
        if(target.name==='task'){enterMode('tasks');edit(null);return modal.open?{ok:true,message:'Opened the new task form. Fill it in and continue only when ready.'}:fail('Could not open the task form.');}
        return fail('That form is not supported.');
      }
      if(['project','project-delete'].includes(target.kind)){
        if(!await api.refreshAssistantProjects?.(uid)||!current()||!projectLoaded)return fail('Projects could not be refreshed. No change was made.');
        const matches=rowsFor(projects,target.name);if(matches.length!==1)return chooseFrom('projects',matches.length?'More than one project has that name.':'No saved project has that exact name.');
        const project=matches[0];if(target.kind==='project-delete'){railSearch.value='';this.search('');}enterMode('projects');expandedProjects.add(project.id);render();
        const group=Array.from(projectList.querySelectorAll('.qt-project')).find(row=>row.dataset.projectId===project.id);if(!group)return fail('Project could not be displayed.');
        group.open=true;group.scrollIntoView({block:'nearest'});
        if(target.kind==='project-delete'){
          if(!current()||typeof api.confirmRemoveProject!=='function'||typeof api.removeProject!=='function')return fail('Project deletion is unavailable. Use the workspace controls.');
          const remove=group.querySelector('.qt-project-delete');if(!remove||remove.disabled)return fail('Project deletion is unavailable.');
          remove.click();
          return document.getElementById('qovarkConfirmOverlay')?.classList.contains('active')?{ok:true,message:'Review the Delete project confirmation. Nothing has been deleted yet.'}:fail('Open the project menu and review the delete confirmation manually.');
        }
        return {ok:true,message:'Opened project “'+project.name+'”.'};
      }
      if(target.kind==='conversation'){
        await api.refreshConversations?.();if(!current())return fail('Conversation navigation stopped because the workspace changed.');
        const matches=Array.from(archive?.querySelectorAll('.history-chat-entry')||[]).filter(row=>key(row.querySelector('.history-chat-item strong')?.textContent)===key(target.name));
        if(matches.length!==1)return chooseFrom('conversations',matches.length?'More than one conversation has that name.':'No standalone conversation has that exact name.');
        const id=matches[0].dataset.chatKey;if(!id||this.hasChat(id,uid)||typeof api.openAssistantConversation!=='function')return fail('This conversation is not available as standalone work.');
        return await api.openAssistantConversation(id,uid)===true&&current()?{ok:true,message:'Opened the saved conversation.'}:fail('The conversation could not be opened.');
      }
      if(!['task','task-delete'].includes(target.kind)&&(target.kind!=='task-stage'||!['scope','analysis','draft','final','recheck'].includes(target.stage)))return fail('That workspace view is not supported.');
      if(await refresh()!==true||!current())return fail('Could not refresh the saved task list.');
      const matches=key(target.name)==='current task'&&activeTask?[activeTask]:rowsFor(tasks,target.name);
      if(matches.length!==1)return chooseFrom('tasks',matches.length?'More than one task has that name.':'No accessible task has that exact name.');
      const task=matches[0],stage=target.stage;
      if(target.kind==='task-delete'){
        if(!trashReady||typeof api.confirmTrash!=='function')return fail('Task deletion is unavailable. Use the workspace controls.');
        const project=projectFor(task);if(project)expandedProjects.add(project.id);
        railSearch.value='';this.search('');enterMode(modeFor(task));render();
        const row=taskRows().find(row=>row.dataset.chat===task.chat_id);
        const remove=row?.querySelector('.qt-delete');
        if(!current()||!remove||remove.disabled)return fail('Could not open the owned task’s delete control.');
        row.scrollIntoView({block:'nearest'});remove.click();
        return document.getElementById('qovarkConfirmOverlay')?.classList.contains('active')?{ok:true,message:'Review the Move to Trash confirmation. Nothing has been deleted yet.'}:fail('Open the task menu and review the delete confirmation manually.');
      }
      if(target.kind==='task'){
        const opened=await api.open(task,uid);
        if(opened===false||!current()||api.active()!==task.chat_id)return fail('Could not open that owned task.');
        railMode=modeFor(task);browsing=false;mobileOpen=false;syncTitle();paintRail();
        return {ok:true,message:'Opened task “'+task.name+'”.'};
      }
      if(stage==='scope'&&(!task.scope_brief||!scope))return fail('That task does not have a saved Scope Brief yet.');
      if(stage==='analysis'&&(!task.scope_brief||!task.scope_confirmed_at||!api.analysis))return fail('Confirm that task’s Scope Brief before opening Analysis.');
      if(stage==='draft'&&(!api.reports||!(task.draft_count||task.analysis_pending)))return fail('There is no saved or processing draft for that task.');
      if(stage==='final'&&(!api.reports||!task.final_count))return fail('There is no approved final report for that task.');
      if(stage==='recheck'&&(!api.texter||!(task.has_checks||task.check_count)))return fail('There is no saved Smart Recheck for that task.');
      const opened=await api.open(task,uid);if(opened===false||!current()||api.active()!==task.chat_id)return fail('Could not open that owned task.');
      railMode=modeFor(task);browsing=false;mobileOpen=false;syncTitle();paintRail();
      let displayed;
      if(stage==='scope'){scope.open(task,uid);displayed=()=>document.getElementById('taskScope')?.open;}
      else if(stage==='analysis'){await api.analysis.open(task,{review:Boolean(task.draft_count||task.analysis_pending||task.final_count||task.completed)});displayed=()=>api.analysis.taskId?.()===task.id&&document.getElementById('taskAnalysisPage')?.classList.contains('active');}
      else if(stage==='draft'||stage==='final'){await api.reports.open(task,stage,null,true);displayed=()=>document.getElementById('pagesView')?.dataset.reportTask===task.id&&(document.getElementById('pagesView')?.classList.contains('active')||document.getElementById('reportReaderModal')?.classList.contains('active'));}
      else {api.texter.history(task);displayed=()=>document.getElementById('appContent')?.hasAttribute('data-smart-recheck');}
      // Existing tab handlers may finish asynchronously or require the user's PIN.
      // Do not restore the assistant over a security handoff.
      const labels={scope:'saved Scope Brief',analysis:'Analysis view',draft:'draft reports',final:'final reports',recheck:'Smart Recheck history'};
      for(let attempt=0;attempt<18;attempt++){
        if(uid!==api.uid()||uid!==owner||isCurrent?.()!==true)return fail('Workspace changed during navigation.');
        const pin=document.getElementById('texterPinOverlay');
        if(pin?.getClientRects().length&&getComputedStyle(pin).display!=='none')return {ok:true,pin:true,message:'The protected '+labels[stage]+' requires your Security PIN. Complete the existing PIN prompt to continue. No processing was started.'};
        if(displayed())return {ok:true,message:'Opened '+labels[stage]+' for “'+task.name+'”. No processing was started.'};
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      return fail('Could not verify that the requested view opened. Check the workspace and try again.');
    };
    this.hasChat=(id,uid)=>owner===uid && owner===api.uid() && [...tasks,...trashed].some(task=>task.chat_id===id);
    this.setConversations=(uid,items)=>{
      if(uid!==owner || uid!==api.uid())return;
      conversations=new Map(items.map(item=>[item.chatId,item]));
      for(const row of this.querySelectorAll('.qt-task')){
        const entry=row.querySelector('[data-chat-count]');
        const count=conversations.get(row.dataset.chat)?.messageCount;
        entry.textContent=Number.isFinite(count)?count:'';
      }
      filter();
    };
    this.search=value=>{query=value.trim().toLowerCase();if(railSearch.value!==value&&document.activeElement!==railSearch)railSearch.value=value;filter();if(railMode==='conversations')api.searchConversations?.(query);};
    const taskRows=()=>Array.from(this.querySelectorAll('.qt-task'));
    function filter(){
      for(const row of taskRows()){
        const conversation=conversations.get(row.dataset.chat);
        const searchable=[row.dataset.search,row.closest('.qt-project')?.dataset.projectName,conversation?.title,conversation?.preview].filter(Boolean).join(' ').toLowerCase();
        row.hidden=!!query&&!searchable.includes(query);
      }
      for(const group of projectList.children){
        if(!group.classList.contains('qt-project'))continue;
        const matches=group.dataset.projectName.toLowerCase().includes(query)||Array.from(group.querySelectorAll('.qt-task')).some(r=>!r.hidden);
        group.hidden=!!query&&!matches;
        if(query&&matches)group.open=true;
        else group.open=expandedProjects.has(group.dataset.projectId);
      }
      const empty=get('.qt-no-results');
      empty.hidden=!query||taskRows().some(row=>!row.hidden)||Array.from(projectList.children).some(group=>group.classList.contains('qt-project')&&!group.hidden);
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
      else if(name==='Analysis')api.analysis?.open(task,{review:Boolean(task.draft_count||task.analysis_pending||task.final_count||task.completed)});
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
      const nextId=task?.id||null;
      if(nextId!==lastTaskId){
        lastTaskId=nextId;
        if(task){railMode=modeFor(task);browsing=false;mobileOpen=false;const p=projectFor(task);if(p){expandedProjects.add(p.id);for(const group of projectList.querySelectorAll('.qt-project'))if(group.dataset.projectId===p.id)group.open=true;}}
        else if(!browsing&&railMode!=='conversations'){railMode=null;mobileOpen=false;}
        paintRail();
      } else if(task&&!browsing&&railMode!==modeFor(task)){railMode=modeFor(task);paintRail();}
      if (task && (context.stage==='Draft'||context.stage==='Final')) api.reports?.syncCategory?.(task);
      const chatTask=task&&context.chatId?task:null;
      if(chatTask) api.feed.querySelectorAll('.qovark-deep-analysis-handoff').forEach(card=>card.remove());
      scope?.sync(chatTask,owner);
      progress.sync(task||null,context?.stage,owner,force);
      if(railMode==='conversations'&&!browsing&&!task&&api.active())conversationId=api.active();
      const chatId=conversationId;
      const conversationRow=railMode==='conversations'&&!browsing&&owner===api.uid()?Array.from(archive?.querySelectorAll('[data-chat-key]')||[]).find(row=>row.dataset.chatKey===chatId):null;
      const name=railMode==='conversations'&&!browsing?(conversationRow?.querySelector('.history-chat-item strong')?.textContent||conversations.get(chatId)?.title||'New conversation'):task?.name||'';
      if(title.textContent!==name){
        title.textContent=name;
        title.title=name;
      }
      brand.parentElement.classList.toggle('has-task-name',Boolean(task||railMode==='conversations')&&!browsing);
      if(chatTask && api.empty()){
        const greeting='How can I help you with '+(task.category==='Other'?'your task':task.category.toLowerCase())+'?';
        if(welcome.textContent!==greeting) welcome.textContent=greeting;
        if(!welcome.isConnected) api.feed.prepend(welcome);
      } else welcome.remove();
      for(const row of taskRows()) row.classList.toggle('selected',row.dataset.chat===task?.chat_id);
      paintContextStatus();
    }
    this.openActiveReport=()=>{
      const task=owner===api.uid() && tasks.find(item=>item.chat_id===api.active());
      if(!api.reports || !task || !(task.draft_count || task.analysis_pending || task.final_count)) return false;
      api.reports.open(task);
      return true;
    };
    function render(){
      closeActions();
      list.replaceChildren();projectList.replaceChildren();
      get('[data-project-count]').textContent=String(projects.length);
      get('[data-task-count]').textContent=String(tasks.filter(t=>!projectFor(t)).length);
      const containers=new Map();
      for(const p of projects){
        const group=document.createElement('details');group.className='qt-project';group.dataset.projectId=p.id;group.dataset.projectName=p.name;
        group.open=expandedProjects.has(p.id);
        group.innerHTML='<summary><span class="qt-folder-mark" aria-hidden="true"><i class="fa-solid fa-folder"></i></span><strong></strong><span class="qv-state-dots"></span><small></small></summary><div class="qt-project-body"><div class="qt-project-controls"><button type="button" class="qt-project-task-add">+ New task in project</button><button type="button" class="qt-project-more" aria-label="Project options" aria-expanded="false">⋯</button></div><div class="qt-project-menu" hidden><button type="button" class="qt-project-delete">Delete project</button></div><div class="qt-project-task-list"></div></div>';
        group.querySelector('strong').textContent=p.name;
        const count=tasks.filter(t=>projectFor(t)?.id===p.id).length;
        group.querySelector('small').textContent=count+' '+(count===1?'task':'tasks');
        group.querySelector('summary').onclick=()=>{if(query)return; if(group.open)expandedProjects.delete(p.id);else expandedProjects.add(p.id);};
        group.querySelector('.qt-project-task-add').onclick=()=>edit(null,p.id);
        const more=group.querySelector('.qt-project-more'),menu=group.querySelector('.qt-project-menu'),remove=group.querySelector('.qt-project-delete');
        more.setAttribute('aria-label','Options for '+p.name);remove.setAttribute('aria-label','Delete project '+p.name);
        more.onclick=()=>{const open=menu.hidden;for(const other of projectList.querySelectorAll('.qt-project-menu'))other.hidden=true;for(const trigger of projectList.querySelectorAll('.qt-project-more'))trigger.setAttribute('aria-expanded','false');menu.hidden=!open;more.setAttribute('aria-expanded',String(open));};
        remove.disabled=typeof api.removeProject!=='function';remove.onclick=async()=>{
          const uid=owner;if(!uid||uid!==api.uid()||orgBusy||!projectLoaded||api.busy())return;
          orgBusy=true;remove.disabled=true;
          try{
            if(await api.confirmRemoveProject?.(p)!==true||owner!==uid||api.uid()!==uid)return;
            if(await api.removeProject(p.id,p.name,uid)!==true)throw Error('Project removal not confirmed');
            if(owner===uid&&api.uid()===uid){api.toast?.('Project deleted. Its work is still saved.');expandedProjects.delete(p.id);}
          }catch{if(owner===uid&&api.uid()===uid)api.toast?.('Project removal not confirmed. Refresh before trying again.');}
          finally{orgBusy=false;remove.disabled=false;menu.hidden=true;more.setAttribute('aria-expanded','false');}
        };
        containers.set(p.id,group.querySelector('.qt-project-task-list'));projectList.append(group);
      }
      if(!projects.length && owner && projectLoaded){const empty=document.createElement('p');empty.className='qt-empty-projects';empty.textContent='No projects yet. Select + to create one.';projectList.append(empty);}
      const trash=get('.qt-trash');trash.hidden=!trashReady||!trashed.length;
      get('[data-trash-count]').textContent=String(trashed.length);
      const trashList=get('.qt-trash-list');trashList.replaceChildren();
      for(const task of trashed){
        const row=document.createElement('div');row.className='qt-trash-row';
        const label=document.createElement('strong');label.textContent=task.name;
        const restore=document.createElement('button');restore.type='button';restore.textContent='Restore';restore.onclick=()=>changeTrash(task,true);
        row.append(label,restore);trashList.append(row);
      }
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
            <span class="qt-task-label"><strong></strong><small></small></span><span class="qv-state-dots"></span>
          </button>
          <button class="qt-more" type="button" aria-controls="${actionsId}" aria-expanded="false">⋯</button>
        </header>
        <div id="${actionsId}" class="qt-actions" hidden>
          <button type="button">Rename task</button>
          <button type="button">Move to project</button>
          <button type="button">Share conversation</button>
          <button type="button" class="qt-delete">Delete task</button>
        </div>
        <div id="${detailsId}" class="qt-entries" hidden>
          <button type="button"><span>Chat</span><span class="qt-count" data-chat-count></span></button>
          <button type="button" disabled>Scope Brief</button>
          <button type="button" disabled>Drafts</button>
          <button type="button" disabled>Final Reports</button>
          <button type="button" disabled>Smart Recheck</button>
          <button type="button" class="qt-analysis" hidden>Start Deep Analysis</button>
        </div>`;
        row.querySelector('strong').textContent=task.name;
        row.querySelector('small').textContent=task.category;
        const [toggle,more,rename,move,share,remove,chat,brief,drafts,finals,checks,analysis]=row.querySelectorAll('button');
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
        move.disabled=!projectLoaded;
        move.onclick=()=>{closeActions();organize(task);};
        remove.disabled=!trashReady;
        remove.onclick=()=>{closeActions();changeTrash(task,false);};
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
          setCount(checks,'Smart Recheck',count);
          if(count)tick(checks,'Check saved');
          checks.disabled=!(task.has_checks||count);
          checks.onclick=async()=>{const uid=owner;if(!uid||uid!==api.uid())return;
            const opened=await api.open(task,uid);if(opened===false||uid!==owner||uid!==api.uid()||api.active()!==task.chat_id)return;
            railMode=modeFor(task);browsing=false;mobileOpen=false;syncTitle();paintRail();api.texter.history(task);
          };
        }
        const details=row.querySelector('.qt-entries');
        function show(){
          details.hidden=!expanded.has(task.id);
          toggle.setAttribute('aria-expanded',String(!details.hidden));
        }
        show();
        toggle.onclick=()=>{if(expanded.has(task.id)) expanded.delete(task.id); else expanded.add(task.id);show()};
        chat.onclick=async()=>{if(owner!==api.uid())return;const uid=owner;const opened=await api.open(task,uid);if(opened!==false&&uid===owner&&uid===api.uid()&&api.active()===task.chat_id){railMode=modeFor(task);browsing=false;mobileOpen=false;syncTitle();paintRail();}};
        for(const entry of details.querySelectorAll('button'))entry.addEventListener('click',()=>{if(!entry.disabled&&activeTask?.id===task.id){mobileOpen=false;paintRail();}});
        rename.onclick=()=>{closeActions();more.focus();edit(task);};
        (containers.get(projectFor(task)?.id)||list).append(row);
      }
      syncTitle();
      filter();
    }
    async function changeTrash(task,restore){
      const uid=owner;
      if(!uid||uid!==api.uid()||busy||!trashReady)return;
      if(!restore){
        if(api.busy()){api.toast('Finish the current response first.');return;}
        const ok=await api.confirmTrash?.(task);
        if(!ok||uid!==owner||uid!==api.uid()||busy)return;
      }
      generation++;busy=true;
      try{
        const {task:saved}=await api.request(endpoint+(restore?'/restore':'/archive'),{method:'POST',body:JSON.stringify({id:task.id,revision:task.revision})});
        if(uid!==owner||uid!==api.uid())return;
        if(restore){
          trashed=trashed.filter(t=>t.id!==saved.id);
          tasks=[{...task,...saved},...tasks.filter(t=>t.id!==saved.id)];
          const p=projectFor(saved);if(p)expandedProjects.add(p.id);
        }else{
          tasks=tasks.filter(t=>t.id!==saved.id);trashed=[{...task,...saved},...trashed.filter(t=>t.id!==saved.id)];
          expanded.delete(saved.id);api.onTrash?.(task,uid);
        }
        render();api.historyChanged?.();api.toast(restore?'Task restored.':'Task moved to Trash.');
      }catch{if(uid===owner&&uid===api.uid())api.toast('Task changed or could not be saved. Refresh and try again.');}
      finally{busy=false;refresh();}
    }
    function clearAssistantProject(cancel=true){
      const action=assistantProject;assistantProject=null;
      projectForm.querySelector('input').readOnly=false;
      projectForm.querySelector('.qt-add').textContent='Save';
      projectDialog.removeAttribute('data-assistant-project');
      if(cancel)action?.cancel();
    }
    this.presentAssistantProject=async action=>{
      if(!action||typeof action.name!=='string'||!action.name.trim()||action.name.length>100||action.uid!==owner||owner!==api.uid()||!projectLoaded||orgBusy||modal.open||projectDialog.open||api.busy())return false;
      enterMode('projects');
      const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(!instant)await new Promise(resolve=>setTimeout(resolve,700));
      if(action.isCurrent?.()!==true||action.uid!==owner||owner!==api.uid()||railMode!=='projects'||orgBusy||modal.open||projectDialog.open||api.busy())return false;
      organize(null);if(!projectDialog.open)return false;
      assistantProject=action;projectDialog.dataset.assistantProject='true';
      const field=projectForm.querySelector('input'),button=projectForm.querySelector('.qt-add'),notice=projectForm.querySelector('[role=alert]');
      field.readOnly=true;button.disabled=true;button.textContent='Approve & save';
      notice.textContent='TEXTER is preparing this project. Nothing is saved until you approve.';
      const chars=Array.from(action.name);
      let i=0;
      const fill=()=>{if(assistantProject!==action||!projectDialog.open||owner!==action.uid||api.uid()!==action.uid)return;
        field.value=chars.slice(0,instant?chars.length:++i).join('');
        if(field.value!==action.name){setTimeout(fill,Math.max(45,Math.min(150,3200/chars.length)));return;}
        button.disabled=false;notice.textContent='Review the name, then approve to save. Cancel to make no change.';button.focus({preventScroll:true});
      };if(instant)fill();else setTimeout(fill,400);return true;
    };
    projectDialog.addEventListener('close',()=>{if(!projectDialog.open)clearAssistantProject();});
    function organize(task){
      if(!owner||owner!==api.uid()){if(api.canUnlockTask?.())api.unlockTask(()=>{check();organize(task)});return;}
      if(orgBusy||!projectLoaded)return;
      clearAssistantProject();orgEdit=task||null;projectForm.reset();
      projectForm.querySelector('header strong').textContent=task?'Move task':'New project';
      const name=projectForm.querySelector('input');
      const move=Boolean(task);
      name.parentElement.hidden=move;name.required=!move;
      destination.parentElement.hidden=!move;projectOptions(destination,task?projectLinks[task.id]:'');
      projectForm.querySelector('[role=alert]').textContent='';
      projectDialog.showModal();
    }
    get('.qt-new-project').onclick=()=>organize(null);
    projectForm.querySelector('header button').onclick=()=>{if(!orgBusy)projectDialog.close();};
    projectDialog.oncancel=e=>{if(orgBusy)e.preventDefault();};
    projectForm.onsubmit=async e=>{
      e.preventDefault();const uid=owner,task=orgEdit,name=projectForm.querySelector('input').value.trim();
      if(!uid||uid!==api.uid()||orgBusy)return;
      orgBusy=true;const button=projectForm.querySelector('.qt-add');button.disabled=true;
      try{
        if(assistantProject){
          const action=assistantProject;if(name!==action.name||uid!==action.uid||uid!==api.uid())return;
          const result=await action.confirm();
          if(assistantProject!==action||uid!==owner||uid!==api.uid())return;
          if(!result?.saved){projectForm.querySelector('[role=alert]').textContent=result?.message||'Not saved. Return to TEXTER and ask again.';return;}
          clearAssistantProject(false);
        }else if(task)await api.moveProject(task.id,destination.value,uid);
        else if(name)await api.createProject(name,uid);
        else return;
        if(uid!==owner||uid!==api.uid())return;
        projectDialog.close();render();
      }catch{if(uid===owner&&uid===api.uid())projectForm.querySelector('[role=alert]').textContent='Could not save. Reconnect and try again.';}
      finally{orgBusy=button.disabled=false;}
    };
    async function refresh(){
      if(!owner || busy || document.hidden)return;
      const ticket=++generation;
      try {
        const result=await api.request(endpoint);
        if(ticket!==generation || owner!==api.uid())return;
        const next=result.tasks.filter(t=>!/^analysis_[0-9a-f]{32}$/i.test(t.chat_id||'')).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
        const deleted=(result.trashed||[]).filter(t=>!/^analysis_[0-9a-f]{32}$/i.test(t.chat_id||'')).sort((a,b)=>String(b.archived_at||'').localeCompare(String(a.archived_at||'')));
        const first=!taskIndexReady;taskIndexReady=true;
        if(JSON.stringify([next,deleted,result.trashReady])!==JSON.stringify([tasks,trashed,trashReady])){tasks=next;trashed=deleted;trashReady=Boolean(result.trashReady);render();api.historyChanged?.();}else if(first)api.historyChanged?.();
        refreshCheckStatus(owner);refreshAnalysisStatus(owner);
        status.textContent=tasks.some(t=>!projectFor(t))?'':'No unassigned tasks';return true;
      }catch{if(ticket===generation) status.textContent='Tasks unavailable · Reopen to retry'}
    }
    function clearAssistantTask(cancel=true){
      const action=assistantTask;assistantTask=null;input.readOnly=false;form.querySelectorAll('input[type=radio]').forEach(r=>r.disabled=false);taskProject.disabled=false;modal.removeAttribute('data-assistant-task');if(cancel)action?.cancel();
    }
    modal.addEventListener('close',()=>{if(!modal.open)clearAssistantTask();});
    this.presentAssistantTask=async action=>{
      const categories=['Education','Business','Engineering','Work & Operations','Other'];
      if(!action||typeof action.name!=='string'||!action.name.trim()||action.name.length>100||!categories.includes(action.category)||action.uid!==owner||owner!==api.uid()||busy||orgBusy||modal.open||projectDialog.open||api.busy())return false;
      enterMode('tasks');const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(!instant)await new Promise(resolve=>setTimeout(resolve,700));
      if(action.isCurrent?.()!==true||action.uid!==owner||owner!==api.uid()||railMode!=='tasks'||busy||orgBusy||modal.open||projectDialog.open||api.busy())return false;
      edit(null);if(!modal.open)return false;
      assistantTask=action;modal.dataset.assistantTask='true';input.readOnly=true;taskProject.disabled=true;taskProject.parentElement.hidden=true;
      form.querySelectorAll('input[type=radio]').forEach(r=>{r.checked=r.value===action.category;r.disabled=true;});
      submit.disabled=true;submit.textContent='Approve & save';
      const notice=form.querySelector('[role=alert]');notice.textContent='TEXTER is preparing this task. Nothing is saved until you approve.';
      const chars=Array.from(action.name);let i=0;
      const fill=()=>{if(assistantTask!==action||!modal.open||owner!==action.uid||api.uid()!==action.uid)return;input.value=chars.slice(0,instant?chars.length:++i).join('');if(input.value!==action.name){setTimeout(fill,Math.max(45,Math.min(150,3200/chars.length)));return;}submit.disabled=false;notice.textContent='Review the name and category, then approve to save.';submit.focus({preventScroll:true});};
      if(instant)fill();else setTimeout(fill,400);return true;
    };
    function edit(task,projectId=""){
      if(busy)return;
      if(!owner || owner!==api.uid()){
        // A protected task workspace must prompt for its existing PIN; do
        // not make New task silently inert or bypass the server PIN check.
        if(api.canUnlockTask?.())api.unlockTask?.(()=>{
          check();
          if(owner&&owner===api.uid())edit(task,projectId);
        });
        return;
      }
      clearAssistantTask();editing=task;
      requestId=crypto.randomUUID();
      form.reset();
      input.value=task?.name || '';
      taskProject.parentElement.hidden=!!task || !projectLoaded;projectOptions(taskProject,projectId);
      get('fieldset').hidden=get('fieldset').disabled=!!task;
      get('form header strong').textContent=task?'Rename task':'New task';
      submit.textContent=task?'Save changes':'Continue →';
      form.querySelector('[role=alert]').textContent='';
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
      if(assistantTask){
        const action=assistantTask;if(name!==action.name||uid!==action.uid)return;
        busy=submit.disabled=get('form header button').disabled=true;let navigation=null;
        try{const result=await action.confirm();if(assistantTask!==action||uid!==owner||uid!==api.uid())return;
          if(!result?.saved){form.querySelector('[role=alert]').textContent=result?.message||'Task save not confirmed. Return to TEXTER and ask again.';return;}
          navigation=result.navigation;clearAssistantTask(false);modal.close();
        }catch{if(uid===api.uid()&&uid===owner)form.querySelector('[role=alert]').textContent='Save not confirmed. Refresh before trying again.';}
        finally{busy=submit.disabled=get('form header button').disabled=false;if(uid===owner&&uid===api.uid()){if(navigation?.taskId)await this.openOrganizerTask(navigation.taskId,uid);else await refresh();}}
        return;
      }
      const body=editing?{name,id:editing.id,revision:editing.revision}:{name,category:form.elements.category.value,requestId};
      generation++;
      busy=submit.disabled=get('form header button').disabled=true;
      try {
        const {task}=await api.request(endpoint+(editing?'/rename':''),{method:'POST',body:JSON.stringify(body)});
        if(uid!==api.uid() || uid!==owner || !modal.open)return;
        tasks=[{...tasks.find(t=>t.id===task.id),...task},...tasks.filter(t=>t.id!==task.id)];
        expanded.add(task.id);
        if(!editing && taskProject.value && projectLoaded){
          try{await api.moveProject(task.id,taskProject.value,uid);}catch{api.toast('Task created. Move it to a project after reconnecting.');}
          if(uid!==owner||uid!==api.uid())return;
        }
        status.textContent='';
        render();
        modal.close();
        if(!editing) await api.open(task,uid);
      }catch(error){form.querySelector('[role=alert]').textContent=error?.status===423?'Unlock your protected workspace before retrying.':error?.status===401?'Sign in again before retrying.':'Could not save. Check your connection or reopen the latest task.'}
      finally{busy=submit.disabled=get('form header button').disabled=false;refresh()}
    };
    function check(){
      if(owner!==api.uid()){
        owner=api.uid();
        generation++;
        tasks=[];trashed=[];projects=[];projectLinks={};projectLoaded=false;trashReady=false;taskIndexReady=false;checkRequest++;checkStates.clear();analysisRequest++;analysisStates.clear();expandedProjects.clear();
        exitContext();
        clearAssistantProject();projectDialog.close();projectForm.reset();
        conversations.clear();
        query="";
        scope?.reset();
        expanded.clear();
        editing=null;
        api.analysis?.close?.();
        api.reports?.close?.(false);
        api.texter?.reset?.();
        clearAssistantTask();form.reset();
        form.querySelector('[role=alert]').textContent='';
        modal.close();
        get('.qt-add').disabled=!owner;
        status.textContent=owner?'Loading tasks…':'Sign in and unlock to use tasks';
        render();
        if(owner)api.refreshProjects?.(owner);
        refresh();
      }
      get('.qt-add').disabled=!owner&&!api.canUnlockTask?.();
      get('.qt-new-project').disabled=(!owner&&!api.canUnlockTask?.())||(!!owner&&!projectLoaded);
      if(!owner)status.textContent=api.canUnlockTask?.()?'Unlock your workspace to create a task':'Sign in and unlock to use tasks';
      syncTitle();
    }
    paintRail();
    check();
    api.observeIdentity(check);
    setInterval(check,600);
    setInterval(refresh,45000);
    window.addEventListener('focus',refresh);
    window.addEventListener('qovark-task-saved',()=>{
      analysisRequest++;analysisStates.clear();syncTitle(true);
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
      for(const dialog of [modal,projectDialog]){dialog.style.maxHeight=Math.max(120,(viewport?.height || innerHeight)-32)+'px';dialog.style.top=(viewport?.offsetTop || 0)+'px';dialog.style.bottom=Math.max(0,innerHeight-(viewport?.height || innerHeight)-(viewport?.offsetTop || 0))+'px';}
    };
    window.visualViewport?.addEventListener('scroll',resize);
    window.visualViewport?.addEventListener('resize',resize);
    resize();
  }
});

