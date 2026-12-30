(function(root){
  'use strict';
  const robot='<span class="tx-robot tx-robot--live" aria-hidden="true"><span class="tx-robot-stage"><span class="tx-robot-layer tx-robot-torso"></span><span class="tx-robot-layer tx-robot-arm-left"></span><span class="tx-robot-layer tx-robot-arm-right"></span><span class="tx-robot-layer tx-robot-head"><span class="tx-robot-blink"></span></span></span></span>';
  const icon=(path)=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const icons={
    plus:icon('<path d="M12 5v14M5 12h14"/>'),
    mic:icon('<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/>'),
    wave:icon('<path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4"/>'),
    send:icon('<path d="M12 20V4m-6 6 6-6 6 6"/>'),
    keyboard:icon('<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 13h.1M10 13h.1M14 13h4M8 16h8"/>'),
    min:icon('<path d="M6 12h12"/>'),close:icon('<path d="m6 6 12 12M18 6 6 18"/>'),
    sound:icon('<path d="M4 9v6h4l5 4V5L8 9H4m12 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>')
  };
  const navigationLabels=Object.freeze({workspace:'Workspace',projects:'Projects',tasks:'Tasks',conversations:'Conversations',chat:'Fast Chat',pages:'Pages',analysis:'Deep Analysis',files:'Files',alerts:'Alerts',services:'Services'});
  function navigationTarget(text){
    const match=String(text||'').trim().toLowerCase().replace(/[.!?]+$/,'').match(/^(?:please\s+)?(?:open|go to|take me to|navigate to|show me)\s+(?:(?:my|the)\s+)?(workspace|projects|tasks|conversations|fast chat|pages|deep analysis|files|alerts|services)(?:\s+please)?$/);
    return match?({'fast chat':'chat','deep analysis':'analysis'}[match[1]]||match[1]):null;
  }
  function namedWorkspaceTarget(text){
    const q=String(text||'').trim().replace(/[?!]+$/,'').replace(/^please\s+/i,'');
    const verb='(?:open|show me|take me to|go to)';
    let m=q.match(new RegExp('^'+verb+'\\s+(?:the\\s+)?(project|conversation|chat|task)\\s+(.+)$','i'));
    const nameOf=value=>{const s=value.trim().replace(/^(?:named|called)\s+/i,'').replace(/^["“‘']|["”’']$/g,'').trim();return s.length&&s.length<=100&&!/[\u0000-\u001f\u007f]/.test(s)?s:null;};
    if(m){const name=nameOf(m[2]);if(name)return {kind:m[1].toLowerCase()==='project'?'project':m[1].toLowerCase()==='task'?'task':'conversation',name};}
    m=q.match(new RegExp('^'+verb+'\\s+(?:the\\s+)?(scope(?: brief)?|(?:deep )?analysis|draft(?: report|s)?|final(?: report|s)?|smart recheck|recheck history)\\s+(?:of|for|in)\\s+(?:the\\s+)?(?:task\\s+)?(.+)$','i'));
    if(m){const name=nameOf(m[2]);if(!name)return null;const stage=/^scope/i.test(m[1])?'scope':/analysis/i.test(m[1])?'analysis':/^draft/i.test(m[1])?'draft':/^final/i.test(m[1])?'final':'recheck';return {kind:'task-stage',stage,name};}
    m=q.match(new RegExp('^'+verb+'\\s+(?:the\\s+)?new\\s+(project|task)\\s+form$','i'));
    if(m)return {kind:'form',name:m[1].toLowerCase()};
    return null;
  }
  // Curated product knowledge: explicit local commands, not user-history training.
  // Only known destinations and three reversible appearance values are executable.
  function workspaceKnowledge(text){
    const raw=String(text||'').trim().replace(/[.?!]+$/,'').trim();
    const normalized=raw.replace(/^(?:please\s+)?(?:could|can|would|will) you\s+(?:please\s+)?/i,'').replace(/^please\s+/i,'').trim();
    const q=normalized.toLowerCase();
    const theme=q.match(/^(?:set|change|switch|turn on|enable|use|make)(?:\s+(?:my|the|qovark|workspace))?(?:\s+(?:appearance|theme|mode|look))?(?:\s+to)?\s+(dark|light|system(?: default)?|device default|automatic)(?:\s+(?:theme|mode|appearance))?$/);
    if(theme)return {kind:'theme',value:/^(?:system|device|automatic)/.test(theme[1])?'system':theme[1]};
    const directMode=q.match(/^(?:(?:make it|switch to|turn on|enable) )(dark|light)(?: mode)?$/);if(directMode)return {kind:'theme',value:directMode[1]};
    const deletion=normalized.match(/^(?:delete|remove|move to trash)\s+(?:the\s+)?(task|project)\s+(.+)$/i);
    if(deletion){
      const name=deletion[2].trim().replace(/^(?:named|called)\s+/i,'').replace(/^["“']|["”']$/g,'').trim();
      if(name&&name.length<=100&&!/[\u0000-\u001f\u007f]/.test(name))return {kind:'review-delete',target:{kind:deletion[1].toLowerCase()+'-delete',name}};
    }
    if(/^(?:how many (?:ai )?(?:replies|credits)(?: do i have| are left| left)?|when (?:do|will) (?:my )?(?:credits|allowances|replies) reset)$/.test(q))return {kind:'route',route:'usage',message:'Here are your current allowances and reset times.'};
    if(/^(?:(?:where|how) (?:do|can) i )?(?:edit|change|update) (?:my |the )?(?:profile|profile photo|profile picture|username|display name|avatar)$/.test(q))return {kind:'route',route:'profile',message:'Review your profile here. You decide whether to save changes.'};
    const topic=q.replace(/^(?:(?:where (?:do|can|should) i|how (?:do|can|should) i|where is|where are|where to|how to|i want to)\s+)?(?:(?:open|find|access|go to|take me to|show(?: me)?|view|check|change|edit|manage|adjust|set|switch|see|configure|review|submit|give|send)\s+)?(?:(?:my|the|a|qovark)\s+)?/,'');
    if(/^(?:delete|remove) (?:a |my |the )?(?:task|project|conversation|chat)s?$/.test(topic)){
      const route=/project/.test(topic)?'projects':/conversation|chat/.test(topic)?'conversations':'tasks';
      return {kind:'route',route,message:'Choose the item and use its Delete control. You must confirm the action yourself.'};
    }
    const routes=[
      ['appearance',/^(?:appearance|theme|themes|dark mode|light mode|colour theme|color theme|display settings)(?: settings)?$/,'Appearance is in Settings. Select the Appearance row to cycle System, Light and Dark.'],
      ['settings',/^(?:settings|preferences)$/,'Here are your workspace settings.'],
      ['account',/^(?:account|my account|account settings|profile|account profile)$/,'Your profile and account details are in My account.'],
      ['profile',/^(?:edit profile|profile photo|profile picture|display name|username|avatar|profile settings)$/,'Review your profile here. Changes are saved only when you choose Save.'],
      ['usage',/^(?:usage|credits|credits left|remaining credits|credit balance|allowance|allowances|usage details|usage limits|reply limits|reset time|credit reset|balance)$/,'Here are the current allowances and reset times from your account.'],
      ['voice',/^(?:voice|voice settings|voice selection|device voice|speaking voice|speech settings|speech speed|read aloud settings)$/,'Choose a device voice, speed and preview in Voice Settings.'],
      ['language',/^(?:language|app language|interface language|language settings)$/,'Choose the interface language from App language.'],
      ['security',/^(?:privacy|security|privacy and security|security and privacy|privacy & security|security & privacy|privacy policy|terms(?: of service)?|sign[- ]in methods|password|security pin|pin|protected areas|shared links|manage shared links|change pin|reset pin|link google|connect google)(?: settings)?$/,'Privacy & Security contains sign-in methods, Security PIN, protected areas and shared links. Use the existing controls yourself for sensitive changes and PIN verification.'],
      ['feedback',/^(?:feedback|feedback form|support request|contact support|report (?:a )?(?:bug|issue)|feedback page)$/,'Here is the feedback form. You decide what to submit.'],
      ['help',/^(?:help|help center|support|help center guide)$/,'Open Help Center for the built-in guides.'],
      ['about',/^(?:about|about qovark|qovark information|app version)$/,'About QOVARK explains the workspace and workflow.'],
      ['projects',/^(?:project|projects|project list|all projects|delete (?:a )?project)$/,'Here are your saved projects.'],
      ['tasks',/^(?:task|tasks|task list|all tasks|unassigned tasks|delete (?:a )?task)$/,'Here are your standalone tasks. Project tasks are under Projects.'],
      ['conversations',/^(?:conversations|chat history|conversation history|conversation list|saved chats)$/,'Here are your saved standalone conversations.'],
      ['pages',/^(?:pages|reports|saved reports|drafts|final reports|report history|export report|export a report|download report|download a report)$/,'Open Pages, select a saved report, and use its Export control when available.'],
      ['files',/^(?:files|my files|file manager|uploaded files|file storage|attachments)$/,'Files contains the supporting materials saved in your workspace.'],
      ['alerts',/^(?:alerts|notifications|activity alerts)$/,'Alerts contains important workspace updates.'],
      ['services',/^(?:services|smart recheck|recheck|verification|check history)$/,'Services contains Smart Recheck. Start or review checks using the available controls.'],
      ['chat',/^(?:fast chat|chat|new chat)$/,'Fast Chat is where you explore the objective and attach supporting files.'],
      ['analysis',/^(?:deep analysis|analysis|analysis workspace)$/,'Deep Analysis works from a confirmed scope and supporting files; submission remains your choice.']
    ];
    // Questions that already have exact names/actions remain with the organizer.
    for(const [route,match,message] of routes)if(match.test(topic))return {kind:'route',route,message};
    if(/^(?:delete|remove) (?:my |the )?(task|project)s?$/.test(q))return {kind:'route',route:q.includes('project')?'projects':'tasks',message:'Choose an item and open its Delete control. You must review and confirm the deletion yourself.'};
    if(/^(?:delete|remove|close) (?:my |the )?account$/.test(q))return {kind:'route',route:'account',message:'I can open your account settings, but cannot delete an account. Use the available account controls or contact QOVARK support.'};
    if(/^(?:delete|remove) (?:my |the )?(?:conversation|chat)(?:\s+.+)?$/.test(q))return {kind:'route',route:'conversations',message:'Choose the conversation and use its Delete option. Review the confirmation yourself.'};
    const help=[
      [/^(?:what is|explain|how does) (?:a |the )?scope(?: brief)?(?: work)?$/,'A Scope Brief records your objective, requirements, expected output and supporting material. Confirm it before Deep Analysis.'],
      [/^(?:how (?:do|can) i|how to) (?:create|start|make) (?:a |new )?task$/,'Open Workspace → Tasks → New task. Choose a name and category, then Continue.'],
      [/^(?:how (?:do|can) i|how to) (?:create|start|make) (?:a |new )?project$/,'Open Workspace → Projects → New project. Enter a name and save it.'],
      [/^(?:how (?:do|can) i|how to) (?:upload|attach|add) (?:a |my )?(?:file|files|document|documents)$/,'Use the + button in Fast Chat to attach material, or open Files to organize saved files. For Deep Analysis, review the scope and supporting files before submitting.'],
      [/^(?:what is|explain|how does) (?:a |the )?deep analysis(?: work)?$/,'Deep Analysis turns a confirmed Scope Brief and supporting files into a draft report. Review the draft and sources before approving a final version.'],
      [/^(?:what is|explain|how does) (?:a |the )?smart recheck(?: work)?$/,'Smart Recheck supports verification of work. Open Services or a saved task’s Recheck history. Output still needs your review.'],
      [/^(?:how (?:do|can) i|how to) (?:approve|finalize|finalise) (?:a |my |the )?(?:draft|report|final report)$/,'Open the draft in Pages, review it and choose the existing approval control. TEXTER will not approve the report on your behalf.'],
      [/^(?:how (?:do|can) i|how to) (?:export|download) (?:a |my |the )?(?:report|final report|draft)$/,'Open your report in Pages, choose Export, then select an available format.'],
      [/^(?:how do|how are|explain how) (?:analysis )?credits (?:work|reset|renew)$/,'Deep Analysis reserves a credit before work starts. Complete validated reports settle the reservation; failed reports release it. Usage shows your actual balance and reset time.'],
      [/^(?:what is|what can) (?:texter|you)(?: do)?$/,'I can find workspace items, open settings, explain the workflow, show saved progress and prepare changes for review. Sensitive actions remain under your control.']
    ];
    for(const [match,message] of help)if(match.test(q))return {kind:'help',message};
    return null;
  }
  root.mountWorkspaceCopilot=function(api){
    const intelligence=root.QovarkTexterIntelligence;
    const prefer=()=>api.language?.()==='sw'?'sw':'en';
    const say=(language,id)=>intelligence?.say(language,id)||'Workspace controls unavailable.';
    const decide=question=>intelligence?.classify(question,prefer())||{kind:'clarify',language:prefer()};
    const uiText=text=>prefer()==='sw'?({
      'Workspace assistant':'Msaidizi wa eneo la kazi','Workspace organizer':'Mratibu wa eneo la kazi',
      'How can I help?':'Ninaweza kusaidiaje?','Checking workspace…':'Inakagua eneo la kazi…',
      'Checking availability…':'Inakagua upatikanaji…','Checking saved workspace…':'Inakagua kazi zilizohifadhiwa…',
      'Organizer ready · saved workspace':'Mratibu yuko tayari · kazi zilizohifadhiwa','Ready · saved workspace data':'Tayari · taarifa zilizohifadhiwa',
      'Opening Fast Chat…':'Inafungua Fast Chat…','Ready':'Tayari','Speak replies':'Soma majibu','About TEXTER':'Kuhusu TEXTER',
      'Usage':'Matumizi','Daily limit':'Kikomo cha siku','Beta locked':'Beta imefungwa',
      'Navigation available · saved workspace unavailable':'Urambazaji unapatikana · taarifa hazipatikani',
      'Saved workspace unavailable. No AI request was made.':'Taarifa zilizohifadhiwa hazipatikani. Hakuna ombi la AI lililotumwa.'
    }[text]||text):text;
    const dialog=document.createElement('dialog');
    dialog.className='tc-panel';dialog.dataset.mode='chat';dialog.setAttribute('aria-labelledby','tc-title');
    dialog.innerHTML='<header><div class="tc-header-title"><span class="tc-head-avatar-slot"></span><div class="tc-head-copy"><div class="tc-head-label"><h2 id="tc-title">TEXTER</h2></div><span class="tc-header-caption">Workspace assistant</span><span class="tc-admin-mode" hidden>Workspace organizer</span><span class="tc-head-status-slot"></span></div></div><div class="tc-header-actions"><button type="button" class="tc-minimize" aria-label="Minimize TEXTER" title="Minimize">'+icons.min+'</button><button type="button" class="tc-close" aria-label="Close TEXTER" title="Close">'+icons.close+'</button></div></header>'+
      '<section class="tc-intro"><span class="tc-intro-avatar-slot"><span class="tc-avatar">'+robot+'</span></span><div><strong>How can I help?</strong><span class="tc-intro-status-slot"><span class="tc-state" role="status">Checking availability…</span></span></div></section>'+
      '<section class="tc-content"><div class="tc-feed" role="log" aria-live="polite"></div><div class="tc-working" hidden role="status"><div class="tc-working-orbit" aria-hidden="true"><i></i><i></i><i></i></div><span class="tc-working-label"></span></div></section>'+
      '<section class="tc-voice-stage" hidden><div class="tc-orb" aria-hidden="true"><span></span><span></span><span></span></div><span class="tc-voice-state" role="status">Ready</span><p class="tc-voice-hint">Tap the mic when you’re ready.</p><p class="tc-voice-answer" hidden></p><div class="tc-voice-review" hidden><strong>Your question</strong><p class="tc-voice-transcript"></p><button type="button" class="tc-voice-send">Send question '+icons.send+'</button></div><div class="tc-voice-controls"><button type="button" class="tc-keyboard" aria-label="Return to text chat" title="Return to text chat">'+icons.keyboard+'</button><button type="button" class="tc-voice-mic" aria-label="Start listening" aria-pressed="false" title="Tap to speak">'+icons.mic+'</button><button type="button" class="tc-voice-stop" aria-label="Stop speaking" title="Stop speaking">'+icons.sound+'</button></div></section>'+
      '<footer><div class="tc-shortcuts" hidden><strong>Go to workspace</strong><div class="tc-nav-grid">'+Object.entries(navigationLabels).map(([key,label])=>'<button type="button" data-navigate="'+key+'">'+label+'</button>').join('')+'</div><strong>Ask TEXTER</strong><button type="button" data-question="Which task should I work on next?">Suggested next task</button><button type="button" data-question="Show my workspace progress.">Workspace progress</button><button type="button" data-question="Which tasks are unfinished?">Unfinished tasks</button><div class="tc-organizer-shortcuts" hidden><button type="button" data-question="List projects">List projects</button><button type="button" data-question="List tasks">List tasks</button><button type="button" data-question="Organize my workspace">Review organization</button><button type="button" data-draft="Create project ">Create project…</button><button type="button" data-draft="Create task ">Create task…</button><button type="button" data-draft="Move task ">Move task…</button><button type="button" data-draft="Open project ">Open project…</button><button type="button" data-draft="Open conversation ">Open conversation…</button><button type="button" data-draft="Open scope of task ">Open scope…</button><button type="button" data-draft="Open analysis of task ">Open analysis…</button><button type="button" data-draft="Open draft report for task ">Open draft…</button><button type="button" data-draft="Open final report for task ">Open final…</button><button type="button" data-draft="Open recheck history for task ">Open recheck history…</button><button type="button" data-question="Open new task form">New task form</button><button type="button" data-question="Open Appearance">Appearance</button><button type="button" data-question="Open Voice Settings">Voice settings</button><button type="button" data-question="Show usage details">Usage &amp; credits</button><button type="button" data-question="Open Privacy &amp; Security">Privacy &amp; Security</button><button type="button" data-question="What can TEXTER do?">What can TEXTER do?</button></div><small>Navigation uses existing workspace controls. Changes to saved work require confirmation.</small></div><form><button type="button" class="tc-plus" aria-label="Workspace shortcuts" aria-expanded="false" title="Workspace shortcuts">'+icons.plus+'</button><textarea rows="1" maxlength="4000" aria-label="Ask TEXTER" placeholder="Ask TEXTER…" required></textarea><div class="tc-composer-actions"><button type="button" class="tc-wave" aria-label="Open voice mode" title="Voice mode">'+icons.wave+'</button><button type="button" class="tc-mic" aria-label="Dictate question" aria-pressed="false" title="Dictate question">'+icons.mic+'</button><button type="submit" class="tc-send" aria-label="Send question" title="Send">'+icons.send+'</button></div></form><div class="tc-footer-meta"><button type="button" class="tc-usage" hidden>Usage</button><label title="Read responses aloud"><input type="checkbox" class="tc-voice" checked> Speak replies</label><button type="button" class="tc-stop" hidden>Stop speaking</button><details class="tc-info"><summary>About TEXTER</summary><div class="tc-info-card"><strong>Your workspace companion</strong><p>Open workspace sections and ask about saved work. Try “Open Tasks” or use the + menu.</p><p>Routine workspace assistance uses no AI credits. Continue substantive requests in Fast Chat, then review and send yourself.</p><p>Chats stay in this session.</p><p class="tc-admin-about" hidden>TEXTER opens named projects, conversations, task stages and saved reports, or proposes creates, renames and moves. Changes to saved work require your confirmation. TEXTER never submits analysis or spends analysis credits.</p></div></details></div></footer>';
    document.body.append(dialog);
    const railEntry=api.chatTrigger,railRobot=railEntry?.querySelector('.tc-rail-robot');if(railRobot)railRobot.innerHTML=robot;
    const mobileEntry=api.mobileChatTrigger,mobileRobot=mobileEntry?.querySelector('.tc-rail-robot');if(mobileRobot)mobileRobot.innerHTML=robot;
    const phoneLayout=()=>typeof root.matchMedia==='function'?root.matchMedia('(max-width:767px)').matches:innerWidth<=767;
    function focusWorkspaceLauncher(){
      const header=document.getElementById('openChatHistoryBtn');
      if(header?.getClientRects?.().length)header.focus();
      else document.querySelector('[data-context-back]')?.focus();
    }
    const fade=document.createElement('div');fade.className='tc-dock-fade';fade.hidden=true;fade.setAttribute('aria-hidden','true');const fadeHost=document.getElementById('appContent')||document.body;fadeHost.append(fade);
    const dock=document.createElement('button');dock.type='button';dock.className='tc-dock';dock.hidden=true;dock.setAttribute('aria-label','Restore TEXTER');dock.title='Restore TEXTER';dock.innerHTML=robot+'<span class="tc-dock-indicator" aria-hidden="true"></span>';document.body.append(dock);
    const get=s=>dialog.querySelector(s),state=get('.tc-state'),avatar=get('.tc-avatar'),feed=get('.tc-feed'),input=get('textarea'),send=get('.tc-send'),mic=get('.tc-mic'),voiceMic=get('.tc-voice-mic'),voiceStage=get('.tc-voice-stage'),voiceReview=get('.tc-voice-review'),voiceTranscript=get('.tc-voice-transcript'),plus=get('.tc-plus'),shortcuts=get('.tc-shortcuts');
    const Speech=root.SpeechRecognition||root.webkitSpeechRecognition;
    let owner=null,epoch=0,enabled=false,busy=false,checking=false,controller=null,recognition=null,speechRequested=false,minimized=false,readyLabel='Ready',voiceMode=false,returnFocus=api.trigger,availabilityOwner=null,organizerMode=false,pendingProposal=null,pendingHandoff=null,voiceDraft=false,wakeState='off',backgroundSpeech=false;
    const valid=(uid,e)=>(dialog.open||minimized)&&uid===api.uid()&&owner===uid&&e===epoch;
    function status(text,phase='ready'){text=uiText(text);const hud=get('.tc-working');hud.hidden=!['checking','thinking','audio'].includes(phase);hud.querySelector('span.tc-working-label').textContent=text;if(!hud.hidden&&dialog.open&&!voiceMode)hud.scrollIntoView({block:'nearest'});state.textContent=text;get('.tc-voice-state').textContent=text;dialog.dataset.state=phase;dock.dataset.state=phase;}
    function railAvailability(value,uid=null){availabilityOwner=uid;for(const entry of [railEntry,mobileEntry])if(entry){entry.dataset.availability=value;entry.title=value==='live'?'TEXTER available':value==='unavailable'?'TEXTER unavailable':'TEXTER';}}
    function syncRailIdentity(){if(availabilityOwner&&availabilityOwner!==api.uid())railAvailability('unknown');}
    function stopVoice(){const was=speechRequested;speechRequested=false;if(was)api.stop();get('.tc-stop').hidden=true;get('.tc-voice-stop').disabled=true;}
    function playback(event){
      if(backgroundSpeech){
        if(event.detail?.state==='idle'||event.detail?.state==='error'){backgroundSpeech=false;resizeDock();}
        else resizeDock();
      }
      if(!dialog.open||!speechRequested||owner!==api.uid())return;
      const phase=event.detail?.state;
      if(phase==='preparing')status('Preparing voice…','audio');
      else if(phase==='start')status('Speaking…','speaking');
      else if(phase==='error'){speechRequested=false;get('.tc-stop').hidden=true;get('.tc-voice-stop').disabled=true;status('Voice playback unavailable. Use the mic or text chat.','unavailable');}
      else if(phase==='idle'){speechRequested=false;get('.tc-stop').hidden=true;get('.tc-voice-stop').disabled=true;status(busy?'Thinking…':readyLabel,busy?'thinking':'ready');}
    }
    root.addEventListener('qovark-copilot-speech-state',playback);
    async function speak(text,uid,version){
      if(!dialog.open||!valid(uid,version))return;
      stopVoice();speechRequested=true;get('.tc-stop').hidden=false;get('.tc-voice-stop').disabled=false;status('Preparing voice…','audio');
      try{await api.speak(text);}catch{if(valid(uid,version)&&speechRequested){speechRequested=false;get('.tc-stop').hidden=true;get('.tc-voice-stop').disabled=true;status('Voice playback unavailable. Use the mic or text chat.','unavailable');}}
    }
    function resizeInput(){if(!dialog.open||voiceMode)return;input.style.height='auto';input.style.height=Math.min(132,Math.max(42,input.scrollHeight))+'px';}
    function updateDraft(){resizeInput();voiceTranscript.textContent=input.value.trim();voiceReview.hidden=!input.value.trim();get('.tc-voice-send').disabled=busy||!input.value.trim()||!canSubmit(input.value);}
    function normalizeOrganizerQuestion(q){
      let text=q.replace(/^(?:hey[, ]+)?texter[,!: ]+/i,'').replace(/^(?:please +)?(?:could|can|would|will) you +(?:please +)?/i,'').replace(/^please +/i,'').replace(/([”"'])\?$/,'$1').trim();
      const simple=text.replace(/[.!?]+$/,'').trim();
      if(/^(?:what (?:have i|did i) (?:finished|complete|completed|finish)|what work is (?:done|finished|complete)|show my completed work)$/i.test(simple))return 'List completed tasks';
      if(/^(?:what needs my attention|which work needs attention|what has failed|show tasks with errors)$/i.test(simple))return 'List failed tasks';
      if(/^(?:how far (?:have i got|am i)|how is my work going|give me (?:a |an )?(?:workspace |work )?(?:overview|update)|summarize my workspace)$/i.test(simple))return 'Show my workspace progress';
      if(/^(?:what is the most important task|what should i focus on|where should i start|what is my next priority)$/i.test(simple))return 'Which task should I work on next?';
      // Treat “named” and “called” as syntax, not part of a quoted title.
      return text.replace(/^(open (?:the )?task|(?:show|check|get) (?:the )?status of(?: task)?|how is task)\s+(?:named|called)\s+/i,'$1 ').replace(/^(open)(?: the)? task\s+/i,'Open task ');
    }
    function navigationAvailable(){return !!(owner&&owner===api.uid()&&typeof api.navigate==='function');}
    function canSubmit(q){return Boolean(navigationAvailable()&&(navigationTarget(q)||decide(q).kind==='navigate')||enabled);}
    function controls(){
      get('.tc-minimize').disabled=false;const local=navigationAvailable(),q=api.quota?.state(),limited=q?.kind==='tester'&&q.chatBlocked;
      input.disabled=busy||(!enabled&&!local);input.placeholder=prefer()==='sw'?'Uliza TEXTER…':local||enabled?'Ask TEXTER…':'Sign in to ask TEXTER…';
      send.hidden=!input.value.trim()||!!recognition;mic.hidden=!send.hidden;send.disabled=busy||!input.value.trim()||!canSubmit(input.value);
      mic.disabled=voiceMic.disabled=!enabled||busy||!Speech;plus.disabled=busy||(!enabled&&!local);get('.tc-wave').disabled=!enabled||busy;
      shortcuts.querySelectorAll('[data-question]').forEach(btn=>btn.disabled=busy||!canSubmit(btn.dataset.question));shortcuts.querySelectorAll('[data-navigate]').forEach(btn=>btn.disabled=!local||busy);
      get('.tc-header-caption').textContent=uiText('Workspace assistant');get('.tc-intro strong').textContent=uiText('How can I help?');
      get('.tc-admin-mode').hidden=!organizerMode;get('.tc-admin-mode').textContent=uiText('Workspace organizer');
      get('.tc-info summary').textContent=uiText('About TEXTER');
      const speechLabel=get('.tc-voice').parentNode;if(speechLabel?.lastChild?.nodeType===3)speechLabel.lastChild.nodeValue=' '+uiText('Speak replies');
      get('.tc-admin-about').hidden=!organizerMode;get('.tc-admin-about').textContent=say(prefer(),'help');get('.tc-organizer-shortcuts').hidden=!organizerMode;
      shortcuts.querySelectorAll('[data-draft]').forEach(btn=>btn.disabled=busy||!organizerMode);
      if(pendingProposal){pendingProposal.yes.disabled=busy;pendingProposal.no.disabled=busy;}
      if(pendingHandoff){pendingHandoff.go.disabled=busy;pendingHandoff.cancel.disabled=busy;}
      const usage=get('.tc-usage');usage.hidden=!api.quota||!owner||q?.kind==='admin';
      usage.textContent=limited?uiText('Daily limit'):q?.kind==='tester'?q.reply+' / '+q.replyLimit+(prefer()==='sw'?' majibu':' replies'):q?.kind==='locked'?uiText('Beta locked'):uiText('Usage');
      usage.onclick=()=>api.quota?.open();usage.dataset.limit=String(limited||q?.kind==='locked');
      updateDraft();
    }
    const stopUsage=api.quota?.subscribe(()=>{if(dialog.open||minimized)controls();});
    function setChatStarted(started){dialog.dataset.chatStarted=String(started);get(started?'.tc-head-avatar-slot':'.tc-intro-avatar-slot').append(avatar);get(started?'.tc-head-status-slot':'.tc-intro-status-slot').append(state);}
    function append(role,text){if(role==='user'&&dialog.dataset.chatStarted!=='true')setChatStarted(true);const item=document.createElement('article');item.className='tc-message tc-'+role;if(role==='assistant'&&root.QovarkMarkdown?.render)item.innerHTML=root.QovarkMarkdown.render(text);else item.textContent=text;feed.append(item);if(role==='assistant'){const answer=get('.tc-voice-answer');if(root.QovarkMarkdown?.render)answer.innerHTML=root.QovarkMarkdown.render(text,{copyCode:false});else answer.textContent=text;answer.hidden=false;}if(dialog.open&&!voiceMode)item.scrollIntoView({block:'nearest'});return item;}
    function hideShortcuts(){shortcuts.hidden=true;plus.setAttribute('aria-expanded','false');}
    function haltRecognition(){const r=recognition;recognition=null;try{r?.abort();}catch{}mic.setAttribute('aria-pressed','false');voiceMic.setAttribute('aria-pressed','false');}
    function setMode(isVoice){voiceMode=isVoice;dialog.dataset.mode=isVoice?'voice':'chat';voiceStage.hidden=!isVoice;hideShortcuts();resize();updateDraft();}
    function clear(){
      discardHandoff();++epoch;controller?.abort();controller=null;haltRecognition();stopVoice();owner=null;enabled=busy=checking=minimized=organizerMode=false;pendingProposal=null;pendingHandoff=null;voiceDraft=false;dock.hidden=true;readyLabel='Ready';get('.tc-info').open=false;
      feed.replaceChildren();get('.tc-voice-answer').hidden=true;get('.tc-voice-answer').textContent='';setChatStarted(false);input.value='';setMode(false);controls();
    }
    function enterVoice(greet=true){
      haltRecognition();setMode(true);get('.tc-voice-hint').textContent=Speech?'Tap the mic when you’re ready.':'Microphone recognition unavailable. Use text chat.';
      if(greet&&enabled&&dialog.open&&!busy)speak('Hello, I’m TEXTER. What would you like to know about your workspace?',owner,epoch);
      controls();
    }
    async function open(mode='chat',trigger=api.trigger){
      api.suspendWake?.();stopBackgroundSpeech();
      if(document.getElementById('appContent')?.matches('[data-smart-recheck],[data-scope-dock]'))return;
      if(!api.uid()&&api.canUnlock?.()){api.unlock?.(()=>{if(api.uid())open(mode,trigger);});return;}
      const requestedVoice=mode==='voice';
      if(mode!==null&&trigger)returnFocus=trigger;
      if(dialog.open){
        if(mode!==null&&!busy&&!checking&&requestedVoice!==voiceMode){
          if(requestedVoice)enterVoice();else{haltRecognition();stopVoice();setMode(false);if(enabled)status(readyLabel,'ready');controls();if(enabled)input.focus();}
        }
        return;
      }
      if(minimized&&owner===api.uid()&&owner){
        minimized=false;dock.hidden=true;dialog.showModal();resize();
        if(mode!==null&&!busy&&!checking&&requestedVoice!==voiceMode){if(requestedVoice)enterVoice();else{haltRecognition();stopVoice();setMode(false);if(enabled)status(readyLabel,'ready');}}
        controls();if(!voiceMode&&!busy&&enabled)input.focus();if(!voiceMode)feed.lastElementChild?.scrollIntoView({block:'nearest'});return;
      }
      clear();owner=api.uid();if(requestedVoice)enterVoice(false);dialog.showModal();resize();const uid=owner,e=epoch;
      if(!uid){status('Sign in and unlock your workspace first.','unavailable');return;}
      checking=true;status('Checking workspace…','checking');controller=new AbortController();api.quota?.refresh();
      try{
        const result=await api.request('/api/workspace/copilot/local',{signal:controller.signal});
        if(!valid(uid,e))return;
        enabled=result?.enabled===true&&result?.version===intelligence?.VERSION&&result?.modelEnabled===false;organizerMode=enabled&&result?.mode==='admin-organizer';
        if(enabled){railAvailability('live',uid);readyLabel=organizerMode?'Organizer ready · saved workspace':'Ready';status(readyLabel,'ready');if(dialog.open){if(voiceMode)enterVoice();else input.focus();}}
        else{railAvailability('unavailable',uid);readyLabel='Navigation available · saved workspace unavailable';status(navigationAvailable()?readyLabel:'AI replies are not enabled for this account.','unavailable');}
      }catch{if(valid(uid,e)){railAvailability('unavailable',uid);readyLabel='Navigation available · saved workspace unavailable';status(navigationAvailable()?readyLabel:'Copilot unavailable. No AI request was made.','unavailable');}}
      finally{if(valid(uid,e)){checking=false;controller=null;controls();}}
    }
    function close(){const focus=returnFocus;minimized=false;dock.hidden=true;if(dialog.open)dialog.close();clear();resizeDock();if(mobileEntry&&focus===mobileEntry&&!focus.getClientRects?.().length)focusWorkspaceLauncher();else focus?.focus();}
    function minimize(){if(!dialog.open)return;if(!owner||owner!==api.uid()){close();return;}hideShortcuts();haltRecognition();const hadVoice=speechRequested;stopVoice();if(hadVoice||dialog.dataset.state==='listening')status(busy?'Thinking…':readyLabel,busy?'thinking':'ready');minimized=true;dialog.close();dock.hidden=false;resizeDock();if(dock.hidden)focusWorkspaceLauncher();else dock.focus();}
    get('.tc-close').onclick=close;get('.tc-minimize').onclick=minimize;dock.onclick=()=>minimized?open(null):open('chat',dock);
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(matchMedia('(max-width:767px)').matches)minimize();else close();});
    dialog.addEventListener('close',()=>{if(!dialog.open&&!minimized&&owner!==null)clear();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}else if(!e.target.closest('.tc-shortcuts,.tc-plus'))hideShortcuts();});
    api.observeIdentity(()=>{syncRailIdentity();if((dialog.open||minimized)&&owner!==api.uid())close();});
    const check=setInterval(()=>{syncRailIdentity();if((dialog.open||minimized)&&owner!==api.uid())close();resizeDock();},500);
    function stopSpeaking(){stopVoice();status(busy?'Thinking…':readyLabel,busy?'thinking':'ready');}
    get('.tc-stop').onclick=stopSpeaking;get('.tc-voice-stop').onclick=stopSpeaking;
    plus.onclick=()=>{get('.tc-info').open=false;shortcuts.hidden=!shortcuts.hidden;plus.setAttribute('aria-expanded',String(!shortcuts.hidden));};
    get('.tc-info').addEventListener('toggle',()=>{if(get('.tc-info').open)hideShortcuts();});
    shortcuts.querySelectorAll('[data-question]').forEach(btn=>btn.onclick=()=>{input.value=btn.dataset.question;hideShortcuts();controls();input.focus();});
    shortcuts.querySelectorAll('[data-draft]').forEach(btn=>btn.onclick=()=>{if(!organizerMode)return;input.value=btn.dataset.draft;hideShortcuts();controls();input.focus();});
    function navigate(target){
      if(!Object.hasOwn(navigationLabels,target)||!navigationAvailable()||busy||!dialog.open)return false;
      const uid=owner;discardHandoff();discardProposal('Dismissed when navigating · no change made.');hideShortcuts();get('.tc-info').open=false;minimize();
      try{if(api.navigate(target,uid)===true){input.value='';controls();return true;}}catch{}
      open(null);status('This section is not available in your current workspace.','unavailable');return false;
    }
    shortcuts.querySelectorAll('[data-navigate]').forEach(btn=>btn.onclick=()=>navigate(btn.dataset.navigate));
    input.addEventListener('input',controls);
    get('.tc-wave').onclick=()=>{if(!enabled||busy||!dialog.open)return;enterVoice();};
    get('.tc-keyboard').onclick=()=>{haltRecognition();stopVoice();setMode(false);if(!busy)status(readyLabel,'ready');controls();if(enabled&&!busy)input.focus();};
    function startRecognition(){
      api.suspendWake?.();
      if(!Speech||busy||!enabled||!dialog.open)return;
      if(recognition){recognition.stop();return;}
      const uid=owner,e=epoch,r=new Speech();recognition=r;controls();
      stopVoice();r.lang=api.language?.()||navigator.language||'en';r.interimResults=false;r.maxAlternatives=1;
      r.onstart=()=>{if(valid(uid,e)&&recognition===r&&dialog.open){status('Listening…','listening');mic.setAttribute('aria-pressed','true');voiceMic.setAttribute('aria-pressed','true');}};
      r.onresult=event=>{if(valid(uid,e)&&recognition===r&&dialog.open){input.value=event.results[0][0].transcript.slice(0,350);voiceDraft=true;controls();if(!voiceMode)input.focus();}};
      r.onerror=()=>{if(valid(uid,e)&&recognition===r&&dialog.open)status('Microphone unavailable; use text chat.','unavailable');};
      r.onend=()=>{if(recognition!==r)return;recognition=null;if(valid(uid,e)&&dialog.open){mic.setAttribute('aria-pressed','false');voiceMic.setAttribute('aria-pressed','false');if(state.textContent==='Listening…')status(input.value.trim()?'Review your question, then send.':readyLabel,'ready');controls();
        if(voiceMode&&input.value.trim()&&voiceDraft&&voiceIntent(input.value))runVoiceCommand(input.value,uid,true);
      }};
      try{r.start();}catch{recognition=null;controls();status('Microphone unavailable; type instead.','unavailable');}
    }
    mic.onclick=startRecognition;voiceMic.onclick=startRecognition;
    function discardHandoff(){
      if(!pendingHandoff)return;
      const h=pendingHandoff;pendingHandoff=null;
      api.cancelFastChat?.(h.id);h.row.hidden=true;h.notice.textContent=say(h.language,'cancel');
    }
    async function offerFastChat(question,d,uid,version){
      if(!enabled||!valid(uid,version)||!dialog.open||busy)return;
      if(pendingHandoff?.request===question){pendingHandoff.notice.textContent=say(d.language,'handoff');input.value='';controls();return;}
      discardHandoff();discardProposal('Superseded by transfer · no change made.');
      haltRecognition();stopVoice();hideShortcuts();if(voiceMode)setMode(false);
      append('user',question);input.value='';voiceDraft=false;controls();
      const offered=api.offerFastChat?.(question,d.language);
      if(!offered?.ok){append('assistant',say(d.language,offered?.code||'blocked'));return;}
      const r=offered.record,card=document.createElement('article');card.className='tc-proposal tc-handoff';card.dataset.state='pending';
      const badge=document.createElement('small');badge.className='tc-proposal-badge';badge.textContent='FAST CHAT';
      const title=document.createElement('strong');title.textContent=say(d.language,'handoff');
      const destination=document.createElement('p');destination.textContent=say(d.language,r.view==='welcome'?'newChat':'currentChat')+(r.view!=='welcome'&&r.destinationLabel?' · '+r.destinationLabel:'');
      const original=document.createElement('p');original.className='tc-handoff-original';original.textContent=r.request;
      const file=document.createElement('p');file.textContent=r.attachment?say(d.language,'selectedFile')+': '+r.attachment.label:say(d.language,'noFile');
      const row=document.createElement('div');row.className='tc-proposal-actions';
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent=say(d.language,'cancelLabel');
      const go=document.createElement('button');go.type='button';go.className='tc-approve';go.textContent=say(d.language,'continue');
      const notice=document.createElement('p');notice.className='tc-proposal-notice';notice.setAttribute('role','status');
      if(api.quota?.blocked?.('chat'))notice.textContent=say(d.language,'limit');
      row.append(cancel,go);card.append(badge,title,destination,original,file,row,notice);feed.append(card);
      const h={id:r.id,request:question,language:d.language,row,notice,go,cancel,uid,version};pendingHandoff=h;
      cancel.onclick=()=>{if(pendingHandoff===h&&!busy)discardHandoff();};
      go.onclick=async()=>{
        if(busy||pendingHandoff!==h||!valid(uid,version)||!dialog.open)return;
        busy=true;go.disabled=cancel.disabled=true;controls();status('Opening Fast Chat…','thinking');minimize();
        let outcome;
        try{outcome=await api.confirmFastChat?.(h.id,true);}catch{outcome={code:'duplicate'};}
        if(!valid(uid,version))return;
        busy=false;pendingHandoff=null;row.hidden=true;card.dataset.state=outcome?.ok?'saved':'dismissed';
        notice.textContent=say(d.language,outcome?.ok?'staged':outcome?.code||'stale');status(readyLabel,'ready');controls();
        if(!outcome?.ok&&minimized)await open(null);
      };
      if(dialog.open)card.scrollIntoView({block:'nearest'});
    }
    function discardProposal(message='Proposal dismissed · no change made.'){
      if(!pendingProposal)return;
      const p=pendingProposal;pendingProposal=null;p.yes.disabled=p.no.disabled=true;p.card.dataset.state='dismissed';p.badge.textContent='DISMISSED';p.row.hidden=true;p.note.textContent=p.uncertain?'Previous save was not confirmed. Refresh your workspace.':'Proposal closed.';p.notice.textContent=p.uncertain?'No automatic retry. Check saved workspace state.':message;
    }
    async function navigateNamedWorkspace(target,question,showUser=true){
      if(!enabled||busy||!dialog.open||typeof api.navigateNamed!=='function')return;
      const uid=owner,version=epoch;discardProposal('Superseded by navigation · no change made.');haltRecognition();stopVoice();hideShortcuts();
      if(showUser)append('user',question);input.value='';busy=true;controls();status('Opening saved workspace…','thinking');
      minimize();
      const current=()=>valid(uid,version)&&minimized;
      let result;
      try{result=await api.navigateNamed(target,uid,current);}catch{}
      if(!valid(uid,version))return;
      busy=false;controls();
      if(result?.ok===true){readyLabel='Organizer ready · saved workspace';status(result.pin?'Security PIN required to continue':readyLabel,'ready');append('assistant',result.message||'Opened the requested workspace.');}
      else{const message=result?.message||'The requested workspace was not opened. Reconnect or try an exact name.';status('Navigation requires review','unavailable');append('assistant',message);if(minimized)await open(null);}
    }
    // Guidance never opens a protected section or starts a check on its own.
    // These buttons reuse the existing controls, including their PIN/usage gates.
    function renderGuide(guide){
      if(!enabled||!guide||!['usage','pages'].includes(guide.route)||typeof guide.label!=='string')return;
      const uid=owner,version=epoch,b=document.createElement('button');b.type='button';b.className='tc-open-task tc-workspace-guide';
      b.textContent=guide.label.slice(0,100)+' ›';feed.append(b);
      b.onclick=()=>{
        if(busy||!dialog.open||!valid(uid,version))return;
        if(guide.route==='usage'){
          if(!api.quota?.open)return;
          discardHandoff();discardProposal('Dismissed when opening Usage · no change made.');minimize();api.quota.open();
        }else navigate(guide.route);
      };
      if(dialog.open&&!voiceMode)b.scrollIntoView({block:'nearest'});
    }
    function renderNavigation(nav){
      if(!enabled||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nav?.taskId||'')||typeof nav.label!=='string')return;
      const uid=owner,version=epoch,b=document.createElement('button');b.type='button';b.className='tc-open-task';b.textContent=nav.label.slice(0,120)+' ›';feed.append(b);
      b.onclick=async()=>{
        if(busy||!dialog.open||!valid(uid,version)||typeof api.openTask!=='function')return;
        b.disabled=true;minimize();
        try{if(await api.openTask(nav.taskId,uid))return;}catch{}
        if(valid(uid,version)){await open(null);status('The task could not be opened. Refresh your workspace.','unavailable');b.disabled=false;}
      };
      if(dialog.open&&!voiceMode)b.scrollIntoView({block:'nearest'});return b;
    }
    function renderProposal(proposal){
      if(!organizerMode||!['create_task','rename_task','create_project','rename_project','move_task'].includes(proposal?.kind)||typeof proposal.summary!=='string'||typeof proposal.token!=='string'||proposal.token.length>4096||!Number.isFinite(Date.parse(proposal.expiresAt)))return;
      discardProposal();
      if(voiceMode){haltRecognition();stopVoice();setMode(false);}
      const card=document.createElement('article');card.className='tc-proposal';card.dataset.state='pending';
      const badge=document.createElement('small');badge.className='tc-proposal-badge';badge.textContent='APPROVAL REQUIRED';
      const title=document.createElement('strong');title.textContent=proposal.summary.slice(0,400);
      const note=document.createElement('p');note.textContent='No workspace change has been made. Confirm only if this is what you want.';
      const row=document.createElement('div');row.className='tc-proposal-actions';
      const no=document.createElement('button');no.type='button';no.textContent='Cancel';
      const yes=document.createElement('button');yes.type='button';yes.className='tc-approve';yes.textContent='Confirm change';
      const notice=document.createElement('div');notice.className='tc-proposal-notice';notice.setAttribute('role','status');notice.textContent='Proposal expires shortly.';
      row.append(no,yes);card.append(badge,title,note,row,notice);feed.append(card);
      const p={card,badge,row,note,yes,no,notice,uncertain:false,token:proposal.token,expires:Date.parse(proposal.expiresAt),uid:owner,epoch};pendingProposal=p;
      no.onclick=()=>{if(pendingProposal===p&&!busy)discardProposal('Cancelled · no change made.');};
      yes.onclick=()=>confirmProposal(p);
      if(dialog.open)card.scrollIntoView({block:'nearest'});
    }
    async function confirmProposal(p){
      if(!organizerMode||busy||pendingProposal!==p||(!dialog.open&&!p.inNativeForm)||!valid(p.uid,p.epoch))return false;
      if(Date.now()>=p.expires){discardProposal('Expired · ask TEXTER again for a fresh proposal.');return;}
      if(typeof api.prepareOrganizerAction!=='function'){discardProposal('Workspace controls are unavailable. No change was made.');return;}
      busy=true;haltRecognition();stopVoice();controls();p.notice.textContent='Checking the current workspace…';status('Checking approved change…','thinking');
      controller=new AbortController();
      let requested=false,saved=false;
      try{
        if(await api.prepareOrganizerAction(p.uid)!==true){p.notice.textContent='Finish syncing your workspace, then try again.';return;}
        if(!valid(p.uid,p.epoch)||(!dialog.open&&!p.inNativeForm)||pendingProposal!==p)return false;
        if(Date.now()>=p.expires){discardProposal('Expired · ask TEXTER again.');return;}
        requested=true;p.notice.textContent='Saving the approved change…';
        const result=await api.request('/api/workspace/copilot/confirm',{method:'POST',body:JSON.stringify({token:p.token,confirmed:true,clientVersion:'organizer-v1'}),signal:controller.signal});
        if(!valid(p.uid,p.epoch))return;
        if(result?.saved!==true||typeof result.answer!=='string')throw Error('Save not confirmed');
        saved=true;pendingProposal=null;p.card.dataset.state='saved';p.badge.textContent='SAVED';p.row.hidden=true;p.note.textContent='Confirmed and saved.';p.yes.disabled=p.no.disabled=true;
        p.notice.textContent=result.replayed?'Already saved · no duplicate created.':'Saved to your workspace.';
        p.savedNavigation=result.navigation;append('assistant',result.answer);renderNavigation(result.navigation);
        readyLabel='Organizer ready · change saved';status(readyLabel,'ready');
        try{await api.organizerChanged?.(p.uid);}catch{if(valid(p.uid,p.epoch))p.notice.textContent='Saved. Reopen your workspace to refresh.';}
      }catch(error){
        if(!valid(p.uid,p.epoch))return;
        if(['ORGANIZER_CHANGED','ORGANIZER_EXPIRED','ORGANIZER_INVALID','ADMIN_ORGANIZER_DISABLED'].includes(error?.code)){discardProposal(error.code==='ORGANIZER_CHANGED'?'Workspace changed. Ask for a fresh proposal.':'Proposal no longer valid. No automatic retry.');}
        else {if(requested)p.uncertain=true;p.notice.textContent=requested?'Save not confirmed. Refresh your workspace; you may explicitly confirm the same proposal again before it expires.':'No save was attempted. Try again after syncing.';}
        status('Organizer action requires review.','unavailable');
      }finally{if(valid(p.uid,p.epoch)){busy=false;controller=null;controls();if(!saved&&dialog.dataset.state==='thinking')status(readyLabel,'ready');}}
      return saved;
    }
    async function presentNativeProposal(p,proposal){
      if(!p||!dialog.open)return;
      const project=proposal.kind==='create_project',task=proposal.kind==='create_task';
      const present=project?api.presentProject:task?api.presentTask:null;
      if(typeof present!=='function')return;
      // The server supplies an exact signed proposal and a matching presentation summary.
      const match=project?proposal.summary.match(/^Create project “([\s\S]{1,100})”\.$/):proposal.summary.match(/^Create task “([\s\S]{1,100})” in (Education|Business|Engineering|Work & Operations|Other)\.$/);
      if(!match)return;
      p.inNativeForm=true;status(project?'Opening Projects…':'Opening Tasks…','thinking');minimize();
      const confirm=async()=>({saved:await confirmProposal(p)===true,message:p.notice.textContent,navigation:p.savedNavigation});
      const cancel=()=>{p.inNativeForm=false;if(pendingProposal===p){discardProposal('Cancelled · no change made.');status(readyLabel,'ready');}};
      const isCurrent=()=>valid(p.uid,p.epoch)&&minimized&&pendingProposal===p&&p.inNativeForm;
      try{if(await present({name:match[1],category:match[2],uid:p.uid,confirm,cancel,isCurrent})===true){if(isCurrent()){status('Review the '+(project?'project':'task')+' · approval needed','ready');append('assistant','Opened '+(project?'Projects':'Tasks')+'. Review the actual form and approve to save.');}return;}}catch{}
      p.inNativeForm=false;if(valid(p.uid,p.epoch)&&pendingProposal===p&&minimized){status('Workspace form unavailable · review proposal','ready');open(null);}
    }
    function askWorkspace(question,signal){
      return api.request('/api/workspace/copilot/local',{method:'POST',body:JSON.stringify({question,language:prefer(),clientVersion:intelligence?.VERSION}),signal});
    }
    function voiceIntent(text){
      const question=normalizeOrganizerQuestion(String(text||'').replace(/^(?:hey\s+)?texter[,!: ]*/i,'').trim());
      if(!question)return null;
      const local=decide(question);if(local.kind==='navigate'&&Object.hasOwn(navigationLabels,local.route))return {type:'navigate',target:local.route,question};
      if(local.kind==='named')return {type:'named',target:local.target,question};
      if(local.kind==='context')return {type:'status',target:'status',question};
      const target=navigationTarget(question);if(target)return {type:'navigate',target,question};
      const named=namedWorkspaceTarget(question);if(named&&typeof api.navigateNamed==='function')return {type:'named',target:named,question};
      const task=question.match(/^(?:open|go to|take me to)\s+(?:the\s+)?task\s+(.+?)[.?!]*$/i);
      if(task){const name=task[1].replace(/^(?:named|called)\s+/i,'').replace(/^["“']|["”']$/g,'').trim();if(name&&name.length<=100&&!/["\r\n]/.test(name))return {type:'task',target:'task',question:'Open task "'+name+'"'};}
      if(/^(?:show (?:me )?(?:my )?workspace progress|which task should i work on next|list (?:projects|tasks|unfinished tasks|completed tasks|running tasks|failed tasks|tasks without a project)|organize my workspace)[?.!]*$/i.test(question))return {type:'status',target:'status',question};
      return null;
    }
    function stopBackgroundSpeech(){if(backgroundSpeech){backgroundSpeech=false;api.stop();resizeDock();}}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBackgroundSpeech();});
    api.observeIdentity(()=>stopBackgroundSpeech());
    async function speakBackground(text){
      if(document.hidden)return;
      backgroundSpeech=true;resizeDock();
      try{await api.speak(text);}catch{backgroundSpeech=false;resizeDock();}
    }
    async function runVoiceCommand(text,uid=api.uid(),fromDialog=false,isCurrent=()=>true){
      if(!uid||uid!==api.uid()||document.hidden||busy||!isCurrent()||typeof api.voiceAccess!=='function')return false;
      const intent=voiceIntent(text);
      if(!intent){
        if(!fromDialog){await open('voice');if(valid(uid,epoch)&&dialog.open){input.value=String(text).slice(0,350);voiceDraft=true;controls();status('Review your question, then send.','ready');}}
        return false;
      }
      const version=epoch;
      const allowed=api.voiceAccess(intent.target,uid);
      if(allowed!==true){
        await speakBackground(typeof allowed==='string'?allowed:'That workspace section requires manual access.');
        status('Manual access required','unavailable');
        return false;
      }
      if(dialog.open){input.value='';voiceDraft=false;minimize();}
      const current=()=>uid===api.uid()&&!document.hidden&&!dialog.open&&isCurrent()&&(!fromDialog||valid(uid,version));
      if(!current())return false;
      try{
        if(intent.type==='navigate'){
          if(api.navigate(intent.target,uid)!==true){await speakBackground('That section is unavailable. Open it manually.');return false;}
          await speakBackground('Opening '+navigationLabels[intent.target]+'.');return true;
        }
        if(intent.type==='named'){
          if(typeof api.navigateNamed!=='function')return false;
          const result=await api.navigateNamed(intent.target,uid,current);
          if(!current())return false;
          await speakBackground(result?.pin?'That area requires your Security PIN. Continue manually.':result?.message||(result?.ok?'Opened the requested workspace.':'Could not open that workspace.'));
          return result?.ok===true&&!result?.pin;
        }
        const capability=await api.request('/api/workspace/copilot/local');
        if(!current()||capability?.version!==intelligence?.VERSION||capability?.modelEnabled!==false||capability?.enabled!==true)return false;
        const result=await askWorkspace(intent.question);
        if(!current()||result?.needsUnderstanding||result?.proposal||typeof result?.answer!=='string')return false;
        if(intent.type==='task'){
          const id=result.navigation?.taskId;
          if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id||'')||typeof api.openTask!=='function'){
            await speakBackground(result.answer);return false;
          }
          const opened=await api.openTask(id,uid);
          if(!current())return false;
          await speakBackground(opened?'Opened the requested task.':'Could not open that task.');
          return opened===true;
        }
        if(fromDialog&&valid(uid,version)){append('user',text);append('assistant',result.answer);}
        await speakBackground(result.answer);return true;
      }catch{if(current())await speakBackground('The voice command could not be completed. Try the workspace controls.');return false;}
    }
    async function completeWorkspaceReply(result,normalized,uid,version){
        append('assistant',result.answer);readyLabel=organizerMode?'Organizer ready · saved workspace':result.source==='workspace'?'Ready · saved workspace data':'Ready';status(readyLabel,'ready');
        if(organizerMode&&result.proposal){renderProposal(result.proposal);const p=pendingProposal;if(p&&['create_project','create_task'].includes(result.proposal.kind))setTimeout(()=>{if(valid(uid,version)&&pendingProposal===p&&!busy)presentNativeProposal(p,result.proposal);},matchMedia('(prefers-reduced-motion: reduce)').matches?0:480);}
        if(enabled&&result.guide)renderGuide(result.guide);
        if(enabled&&result.navigation){if(voiceMode)setMode(false);const button=renderNavigation(result.navigation);if(button&&/^open task\s+/i.test(normalized))setTimeout(()=>{if(valid(uid,version)&&!busy&&dialog.open)button.click();},0);}
        if(dialog.open&&!result.proposal&&(voiceMode||get('.tc-voice').checked))await speak(result.answer,uid,version);
    }
    async function performKnowledge(intent,question,uid,version,showUser=true){
      if(!organizerMode||!valid(uid,version)||busy||!dialog.open)return;
      discardProposal('Superseded by navigation · no change made.');haltRecognition();stopVoice();hideShortcuts();
      const dictated=voiceMode||voiceDraft;if(showUser)append('user',question);input.value='';voiceDraft=false;controls();
      if(intent.kind==='help'){append('assistant',intent.message);status(readyLabel,'ready');if(get('.tc-voice').checked||voiceMode)await speak(intent.message,uid,version);return;}
      if(intent.kind==='review-delete'&&dictated){append('assistant','Open the list and select Delete manually. Sensitive actions require your confirmation.');return;}
      busy=true;controls();status('Opening workspace…','thinking');minimize();
      const current=()=>valid(uid,version)&&minimized;
      let result;
      try{
        if(intent.kind==='review-delete')result=await api.navigateNamed?.(intent.target,uid,current);
        else if(intent.kind==='route'&&Object.hasOwn(navigationLabels,intent.route))result={ok:current()&&api.navigate(intent.route,uid)===true,message:'Opening '+navigationLabels[intent.route]+'. '+intent.message};
        else result=await api.workspaceKnowledge?.(intent,uid,current);
      }catch{}
      if(!valid(uid,version))return;
      busy=false;controls();
      if(result?.ok){status(readyLabel,'ready');append('assistant',result.message||intent.message||'Done.');}
      else{append('assistant',result?.message||'This control is unavailable in the current workspace. Open it manually.');status('Manual access required','unavailable');if(minimized)await open(null);}
    }
    async function submit(){
      const question=input.value.trim(),uid=owner,version=epoch;
      if(busy||!question||!valid(uid,version))return;
      const decision=decide(question);
      if(decision.kind!=='chat'&&!(decision.kind==='clarify'&&decision.needsReference))discardHandoff();
      const normalized=normalizeOrganizerQuestion(question);
      const knowledge=organizerMode&&typeof api.workspaceKnowledge==='function'?workspaceKnowledge(normalized):null;
      if(knowledge&&decision.kind!=='context'&&decision.kind!=='workflow'){await performKnowledge(knowledge,question,uid,version);return;}
      const target=decision.kind==='navigate'?decision.route:navigationTarget(normalized);
      if(target==='usage'&&decision.query!=='allowance'&&api.quota){input.value='';minimize();api.quota.open();return;}
      if(target&&Object.hasOwn(navigationLabels,target)){navigate(target);return;}
      if(target==='settings'&&enabled){if(organizerMode)await performKnowledge({kind:'route',route:'settings',message:'Open your workspace settings.'},question,uid,version);else append('assistant',say(decision.language,'approval'));return;}
      if(!enabled)return;
      const named=decision.kind==='named'?decision.target:(organizerMode?namedWorkspaceTarget(normalized):null);
      if(named&&typeof api.navigateNamed==='function'){await navigateNamedWorkspace(named,question);return;}
      if(decision.kind==='chat'){await offerFastChat(question,decision,uid,version);return;}
      if(decision.kind==='clarify'&&decision.needsReference&&api.hasSelectedFastChatFile?.()){
        await offerFastChat(question,decision,uid,version);return;
      }
      discardProposal('Superseded by the next question · no change made.');haltRecognition();stopVoice();hideShortcuts();
      if(!['context','action'].includes(decision.kind)&&decision.query!=='allowance'){
        append('user',question);input.value='';voiceDraft=false;
        const answer=decision.kind==='workflow'?intelligence.guidance(decision.stage,decision.language):say(decision.language,decision.needsReference?'reference':decision.kind);
        append('assistant',answer||say(decision.language,'clarify'));controls();status(readyLabel,'ready');return;
      }
      busy=true;append('user',question);input.value='';controls();status('Checking saved workspace…','thinking');
      controller=new AbortController();
      try{
        const result=await askWorkspace(question,controller.signal);voiceDraft=false;
        if(!valid(uid,version))return;
        if(typeof result?.answer!=='string'||!result.answer.trim()||result.source!=='workspace')throw Error('Local reply unavailable');
        await completeWorkspaceReply(result,normalized,uid,version);
      }catch(error){if(valid(uid,version)){status('Saved workspace unavailable. No AI request was made.','unavailable');input.value=question;}}
      finally{if(valid(uid,version)){busy=false;controller=null;controls();if(!speechRequested&&dialog.dataset.state==='thinking')status(readyLabel,'ready');}}
    }
    get('form').onsubmit=e=>{e.preventDefault();submit();};get('.tc-voice-send').onclick=submit;
    function positionChatScroll(){
      const button=document.getElementById('scrollToBottomBtn'),chat=document.getElementById('chatArea');if(!button||!chat)return;
      const cr=chat.getBoundingClientRect(),dr=dock.getBoundingClientRect(),parent=button.offsetParent,pr=parent?.getBoundingClientRect();
      const visible=!dock.hidden&&dr.width>0&&dr.height>0&&getComputedStyle(dock).visibility==='visible'&&getComputedStyle(dock).display!=='none'&&cr.width>0&&cr.height>0&&getComputedStyle(chat).display!=='none'&&getComputedStyle(chat).visibility==='visible'&&!!pr;
      button.classList.toggle('tc-scroll-centered',visible);
      if(visible){const bw=button.getBoundingClientRect().width;const right=Math.max(12,pr.left+parent.clientLeft+parent.clientWidth-(cr.left+cr.width/2+bw/2));button.style.setProperty('--tc-scroll-right',right+'px');}
      else button.style.removeProperty('--tc-scroll-right');
    }
    function resizeDock(){
      railEntry?.classList.toggle('tc-rail-docked',minimized);
      if(mobileEntry){
        mobileEntry.dataset.minimized=String(minimized);
        mobileEntry.setAttribute('aria-label',minimized?'Restore TEXTER assistant':'Open TEXTER assistant');
        const caption=mobileEntry.querySelector('small');if(caption)caption.textContent=minimized?'Resume assistant':'Workspace assistant';
      }
      fade.hidden=true;
      const app=document.getElementById('appContent');
      const visibleNode=node=>!!(node?.getClientRects().length&&getComputedStyle(node).display!=='none'&&getComputedStyle(node).visibility==='visible'&&!node.closest('[hidden],[inert]'));
      const railRect=railEntry?.getBoundingClientRect();
      const railPoint=railRect&&document.elementFromPoint(railRect.left+railRect.width/2,railRect.top+railRect.height/2);
      const railVisible=visibleNode(railEntry)&&!!railPoint&&railEntry.contains(railPoint);
      const blocked=!visibleNode(app)||(!api.uid()&&!api.canUnlock?.())||dialog.open||
        app?.matches('[data-smart-recheck],[data-scope-dock]')||
        document.body.matches('.keyboard-open')||
        !!document.querySelector('#settingsPanel.open,#servicesView.active,#historyOverlay.open,#qvContextShade:not([hidden]),#blurLayer.active,#securityOverlay.active,#securityScopesModal.active,#emailVerificationOverlay.active,dialog[open]');
      const useDock=!blocked&&(minimized||!railVisible||['armed','command'].includes(wakeState)||backgroundSpeech);
      dock.hidden=!useDock;dock.dataset.wakeState=backgroundSpeech?'speaking':wakeState;
      if(useDock&&(['armed','command'].includes(wakeState)||backgroundSpeech))railEntry?.classList.add('tc-rail-docked');
      dock.setAttribute('aria-label',minimized?'Restore TEXTER':'Open TEXTER assistant');dock.title=minimized?'Restore TEXTER':'TEXTER assistant';
      if(!minimized)dock.dataset.state=availabilityOwner===api.uid()&&availabilityOwner?(railEntry?.dataset.availability==='live'||mobileEntry?.dataset.availability==='live'?'ready':'unavailable'):'idle';
      if(!useDock){positionChatScroll();return;}
      const v=root.visualViewport,height=v?.height||innerHeight,width=v?.width||innerWidth,top=v?.offsetTop||0,left=v?.offsetLeft||0,area=document.getElementById('inputArea'),box=area?.querySelector('.input-box'),ar=visibleNode(area)?area.getBoundingClientRect():null,br=visibleNode(box)?box.getBoundingClientRect():null,phone=width<768,size=phone?52:76;
      const right=Math.max(12,innerWidth-(left+width)+12);
      const nav=[document.querySelector('.bottom-nav'),document.getElementById('qvTaskMobileNav')].filter(el=>el&&!el.hidden&&getComputedStyle(el).display!=='none').map(el=>el.getBoundingClientRect()).find(r=>r.height&&r.top>=top&&r.top<top+height&&r.width>width/2);
      const baseline=phone?(nav?Math.max(12,innerHeight-nav.top+8):Math.max(14,innerHeight-top-height+12)):Math.max(28,innerHeight-(top+height)+28);let bottom=baseline;
      if(ar&&ar.width&&ar.height&&ar.top<top+height&&ar.bottom>top){
        const space=left+width-(br?.right||ar.right);bottom=Math.max(baseline,space>=size+18?Math.max(16,innerHeight-ar.bottom+(ar.height-size)/2+(phone?10:18)):Math.max(16,innerHeight-ar.top+(phone?8:22)));
      }
      bottom=Math.max(12,Math.min(bottom,innerHeight-top-size-12));dock.style.right=right+'px';dock.style.bottom=bottom+'px';
      const chat=document.getElementById('chatArea'),cr=chat?.getBoundingClientRect();
      if(cr?.width&&cr?.height&&getComputedStyle(chat).visibility!=='hidden'&&getComputedStyle(chat).display!=='none'&&!app?.matches('[data-qv-welcome-visible],[data-qv-browsing]')&&!visibleNode(document.getElementById('welcomeCard'))&&!document.querySelector('.app-view.active,.deep-work-page.active')){
        fade.hidden=false;
        const hostRect=fadeHost.getBoundingClientRect();
        fade.style.right=Math.max(0,hostRect.right-(innerWidth-right+9))+'px';
        fade.style.bottom=Math.max(0,hostRect.bottom-(innerHeight-bottom+14))+'px';
        const f=fade.getBoundingClientRect();
        // Confine the decorative effect to the visible message feed. The composer and its controls remain above this layer.
        const cut=[Math.max(0,cr.top-f.top),Math.max(0,f.right-cr.right),Math.max(0,f.bottom-cr.bottom),Math.max(0,cr.left-f.left)];
        fade.hidden=cut[0]+cut[2]>=f.height||cut[1]+cut[3]>=f.width;
        fade.style.clipPath='inset('+cut.map(n=>n+'px').join(' ')+')';
      }
      positionChatScroll();
    }
    function resize(){const v=root.visualViewport,measured=phoneLayout()?root.QovarkViewport?.read(root):null;const h=measured?.height||v?.height||innerHeight,top=measured?.top??v?.offsetTop??0;dialog.style.setProperty('--tc-vh',h+'px');dialog.style.setProperty('--tc-vtop',top+'px');dialog.style.setProperty('--tc-vbottom',Math.max(0,innerHeight-h-top)+'px');resizeInput();resizeDock();}
    root.visualViewport?.addEventListener('resize',resize);root.visualViewport?.addEventListener('scroll',resize);root.navigator?.virtualKeyboard?.addEventListener?.('geometrychange',resize);root.addEventListener('resize',resize);root.addEventListener('scroll',resizeDock,{passive:true});
    const observer=typeof ResizeObserver==='function'&&document.getElementById('inputArea')?new ResizeObserver(resizeDock):null;observer?.observe(document.getElementById('inputArea'));const feedArea=document.getElementById('chatArea');if(feedArea)observer?.observe(feedArea);
    resize();controls();get('.tc-voice-stop').disabled=true;
    return {open,openVoice:trigger=>open('voice',trigger),openChat:trigger=>open('chat',trigger),voiceCommand:runVoiceCommand,setWakeState(value){wakeState=value;resizeDock();},suppress(){if(dialog.open){if(owner&&owner===api.uid())minimize();else close();}},close,destroy(){close();stopUsage?.();clearInterval(check);observer?.disconnect();root.removeEventListener('qovark-copilot-speech-state',playback);root.visualViewport?.removeEventListener('resize',resize);root.visualViewport?.removeEventListener('scroll',resize);root.navigator?.virtualKeyboard?.removeEventListener?.('geometrychange',resize);root.removeEventListener('resize',resize);root.removeEventListener('scroll',resizeDock);railEntry?.classList.remove('tc-rail-docked');fade.remove();dock.remove();dialog.remove();}};
  };
})(window);
