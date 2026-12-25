(function(){
  // Links found in supplied text are citations, not independently retrieved
  // evidence. Never prefetch a link, send document text to search, or load a
  // remote favicon. Visitors choose whether to open a cited website.
  function citedLinks(text){
    const seen=new Set(),links=[];
    const matches=String(text||'').match(/https:\/\/[^\s<>"'\x00-\x1f]+/gi)||[];
    for(const raw of matches.slice(0,12)){
      try{
        const url=new URL(raw.replace(/[.,;:!?\])}]+$/,''));
        const host=url.hostname.toLowerCase();
        if(url.protocol!=='https:'||url.username||url.password||url.port||
           !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])$/i.test(host)||
           /\.(?:local|localhost|internal|invalid|test|example|onion|lan|home)$/i.test(host)||seen.has(url.href))continue;
        seen.add(url.href);links.push({href:url.href,host});
        if(links.length===4)break;
      }catch{}
    }
    return links;
  }
  if(typeof module==='object'&&module?.exports){module.exports={citedLinks};return;}
  window.mountTexter=function(api){
    const path='/api/workspace/texter';
    const services=document.querySelector('#servicesView');
    const pane=services.querySelector('#servicesCategoryPane');
    const app=document.getElementById('appContent');
    services.dataset.texter='';
    services.querySelector('.view-title').textContent='Smart Recheck';
    services.querySelector('.view-subtitle')?.remove();
    // Decorative layers share one original sprite pose; no processing behavior is attached.
    const robotMarkup='<span class="tx-robot tx-robot--live" aria-hidden="true"><span class="tx-robot-stage"><span class="tx-robot-layer tx-robot-torso"></span><span class="tx-robot-layer tx-robot-arm-left"></span><span class="tx-robot-layer tx-robot-arm-right"></span><span class="tx-robot-layer tx-robot-head"><span class="tx-robot-blink"></span></span></span></span>';
    const entry=document.createElement('section');
    entry.className='tx-entry';
    entry.innerHTML=`<section class="tx-intro">
      ${robotMarkup}
      <div class="tx-intro-copy"><span class="tx-eyebrow">GUIDED EVIDENCE REVIEW</span>
      <h2>Review before you rely on it.</h2>
      <p>Choose the document type, approve exactly what should be checked, then review numbered findings with their supporting evidence.</p><a class="tx-methodology" href="/trust.html" target="_blank" rel="noopener noreferrer">Trust &amp; evidence methodology</a></div>
      <div class="tx-intro-actions">
        <button class="page-action-btn accent tx-guided-placeholder" type="button" disabled>Start guided review</button>
        <p class="tx-availability" data-guided-notice role="status">New guided reviews are restricted. Saved document checks remain accessible.</p>
      </div>
      </section>
      <ol class="tx-guided-steps" aria-label="How guided review works">
        <li><span class="tx-step-num">1</span><span><strong>Category</strong><small>Choose a review type</small></span></li>
        <li><span class="tx-step-num">2</span><span><strong>Materials</strong><small>Document and evidence</small></span></li>
        <li><span class="tx-step-num">3</span><span><strong>Checklist</strong><small>Approve the scope</small></span></li>
        <li><span class="tx-step-num">4</span><span><strong>Verify</strong><small>Check selected items</small></span></li>
        <li><span class="tx-step-num">5</span><span><strong>Findings</strong><small>Results and sources</small></span></li>
      </ol>
      <div class="tx-review-modes" role="group" aria-label="Review areas">
        <button type="button" class="tx-mode" data-review-mode="documents" aria-pressed="true" aria-controls="tx-document-workspace">
          <span class="tx-mode-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13l2 2 4-4M9 18h6"/></svg></span>
          <span class="tx-mode-copy"><strong>Document checks</strong><small>Reports, files &amp; calculations</small></span><span class="tx-mode-state" data-document-state>Saved checks</span>
        </button>
        <button type="button" class="tx-mode tx-search-chip" data-review-mode="web" aria-pressed="false" aria-controls="tx-web-workspace">
          <span class="tx-mode-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4M7.5 10.5l2 2 4-4"/></svg></span>
          <span class="tx-mode-copy"><strong>Web evidence</strong><small>Public sources &amp; citations</small></span><span class="tx-mode-state" data-web-state>Restricted</span>
        </button>
      </div>
      <section id="tx-web-workspace" class="tx-mode-panel" hidden aria-label="Web evidence workspace">
        <section class="tx-web-pilot" hidden aria-label="Public web evidence"></section>
        <section class="tx-web-unavailable" hidden><span class="tx-section-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="9" width="18" height="12" rx="3"/><path d="M7 9V6a5 5 0 0 1 10 0v3m-5 5v3"/></svg></span><div><h3>Public web review is restricted</h3><p>New web checks are being validated before wider access. You can still read the methodology and its verified example.</p><a class="tx-methodology" href="/trust.html" target="_blank" rel="noopener noreferrer">Read the evidence documentation</a></div></section>
      </section>
      <section id="tx-document-workspace" class="tx-mode-panel" aria-label="Document checks workspace">
        <div class="tx-library">
          <div class="tx-library-top"><div><span class="tx-eyebrow">YOUR REVIEWS</span><h3>Saved document checks</h3><p>Reopen earlier checks to inspect findings and supporting material.</p></div><span class="tx-library-count" role="status" hidden></span></div>
          <div class="tx-direct-actions" hidden></div>
          <div class="tx-library-controls" hidden><label class="tx-library-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" aria-label="Search saved checks" placeholder="Search reviews"></label><label class="tx-library-filter"><span class="tx-visually-hidden">Filter review status</span><select aria-label="Filter review status"><option value="all">All statuses</option><option value="completed">Completed</option><option value="active">In progress</option><option value="attention">Needs attention</option></select></label></div>
          <div class="tx-history tx-main-history"></div>
        </div>
      </section>`;
    pane.replaceChildren(entry);
    const root=document.createElement('dialog');
    root.className='tx-panel';
    root.setAttribute('aria-labelledby','tx-heading');
    root.innerHTML=`<header><div class="tx-dock-title"><strong id="tx-heading">Smart Recheck</strong><small data-dock-status hidden></small></div>
      <div class="tx-dock-controls"><button class="reader-back-btn" data-minimize aria-label="Minimize Smart Recheck" aria-expanded="true" type="button"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M15 5v14"/></svg></button><button class="reader-back-btn" data-close aria-label="Close check" type="button">×</button></div></header>
      <section><div class="tx-identity">${robotMarkup}
      <div><h3></h3><small>Simulated credits · No live external research. Source matches show agreement with supplied text only.</small></div></div>
      <div class="tx-history"></div>
      <form><div><input type="file" name="document"></div>
      <div><input type="file" name="sources" multiple></div>
      <label class="tx-confirm"><input type="checkbox" required name="credit"> Reserve 1 simulated credit</label>
      <button type="submit" class="page-action-btn accent">Confirm and start check</button></form>
      <p role="status"></p><progress hidden aria-label="Claims examined"></progress>
      <ol aria-label="Checking activity"></ol>
      <button type="button" class="page-action-btn" data-cancel hidden>Cancel check</button>
      <div class="tx-cancel" hidden><p>Stop checking and release the simulated credit? Saved findings will remain available.</p>
      <button type="button" class="page-action-btn" data-keep>Keep checking</button>
      <button type="button" class="page-action-btn" data-stop>Stop and release credit</button></div>
      <div class="tx-report-brand" hidden><img src="./assets/qovark-report-mark.png" alt="QOVARK falcon logo"><div><strong>QOVARK</strong><small>Smart Recheck · Evidence review</small></div></div><div class="tx-findings"></div>
      <footer hidden><label>Correction instructions<textarea rows="3" maxlength="3000"></textarea></label>
      <button type="button" class="page-action-btn accent">Review selected corrections</button></footer></section>`;
    app.append(root);
    // Guided owner trial uses a sandboxed, credential-free frame. The parent
    // performs only three allowlisted calls after current account/PIN checks.
    const guidedEntry=document.createElement('button');
    guidedEntry.className='page-action-btn accent tx-guided-entry';
    guidedEntry.type='button';guidedEntry.hidden=true;guidedEntry.textContent='Guided Smart Recheck';
    const guidedActions=entry.querySelector('.tx-intro-actions');
    const guidedPlaceholder=guidedActions.querySelector('.tx-guided-placeholder'),guidedNotice=guidedActions.querySelector('[data-guided-notice]');
    guidedActions.insertBefore(guidedEntry,guidedPlaceholder);
    function paintGuidedEntry(){
      const state=guidedState,session=state?.session;
      guidedEntry.hidden=!state||(!state.available&&!session);
      guidedPlaceholder.hidden=!guidedEntry.hidden;
      const saved=session?.state==='complete',planned=session?.state==='planned';
      guidedEntry.textContent=saved?'View guided review':planned?'Continue guided review':session?'Open guided review':'Start guided review';
      guidedNotice.textContent=saved?(state.mode==='upload'?'Saved document review · reopen numbered findings and evidence.':'Saved sample review · reopen numbered findings and evidence.'):planned?'Your checklist is saved. Continue when ready.':session?'Open the saved review status.':state?.available?(state.mode==='upload'?'Upload a non-confidential document and choose exactly what to verify.':'Guided sample review · review scope before verification.'):'New guided reviews are restricted. Saved document checks remain accessible.';
      savedSampleEntry.hidden=!(state?.mode==='upload'&&sampleState?.session);
    }
    const guidedDialog=document.createElement('dialog');guidedDialog.className='tx-guided-dialog';
    guidedDialog.setAttribute('aria-label','Guided Smart Recheck');
    const guidedHeader=document.createElement('header'),guidedTitle=document.createElement('strong'),guidedClose=document.createElement('button');
    guidedTitle.textContent='Smart Recheck · Guided review';guidedClose.className='reader-back-btn';guidedClose.type='button';
    guidedClose.textContent='×';guidedClose.setAttribute('aria-label','Close guided review');guidedHeader.append(guidedTitle,guidedClose);guidedDialog.append(guidedHeader);app.append(guidedDialog);
    const guidedPath=path+'/guided',uploadPath=path+'/guided-upload';
    const savedSampleEntry=document.createElement('button');savedSampleEntry.type='button';savedSampleEntry.className='page-action-btn tx-saved-sample';savedSampleEntry.hidden=true;savedSampleEntry.textContent='View previous guided sample';
    entry.querySelector('.tx-library-top').after(savedSampleEntry);
    let guidedOwner=null,guidedState=null,sampleState=null,uploadState=null,guidedRoute=guidedPath,guidedFrame=null,guidedToken=null,guidedEpoch=0,guidedBusy=false;
    const guidedValid=(ticket,uid)=>ticket===guidedEpoch&&uid&&uid===api.uid()&&api.allowed?.()!==false;
    function clearGuided(){
      ++guidedEpoch;guidedBusy=false;guidedOwner=null;guidedState=null;sampleState=null;uploadState=null;guidedToken=null;guidedEntry.hidden=true;savedSampleEntry.hidden=true;
      guidedFrame?.remove();guidedFrame=null;if(guidedDialog.open)guidedDialog.close();paintGuidedEntry();
    }
    function closeGuided(){guidedFrame?.remove();guidedFrame=null;guidedToken=null;guidedBusy=false;if(guidedDialog.open)guidedDialog.close();guidedState=uploadState&&(uploadState.available||uploadState.session)?uploadState:sampleState;paintGuidedEntry();}
    guidedClose.onclick=closeGuided;guidedDialog.oncancel=e=>{e.preventDefault();closeGuided();};
    async function refreshGuided(){
      const uid=api.uid();if(!uid||api.available===false||api.allowed?.()===false){clearGuided();return;}
      if(guidedOwner!==uid){clearGuided();guidedOwner=uid;}
      if(guidedDialog.open||guidedBusy)return;
      const ticket=++guidedEpoch;
      try{
        const [sample,upload]=await Promise.all([api.request(guidedPath).catch(()=>null),api.request(uploadPath).catch(()=>null)]);
        if(!guidedValid(ticket,uid))return;
        sampleState=sample?.authorized?sample:null;uploadState=upload?.authorized?upload:null;
        guidedState=uploadState&&(uploadState.available||uploadState.session)?uploadState:sampleState;
        paintGuidedEntry();
      }catch{if(guidedValid(ticket,uid)){guidedState=null;paintGuidedEntry();}}
    }
    const openGuided=(route)=>api.unlock(async()=>{
      const uid=api.uid(),ticket=guidedEpoch;
      if(!guidedValid(ticket,uid)||(route===guidedPath&&guidedEntry.hidden&&savedSampleEntry.hidden))return;
      try{
        const state=await api.request(route);
        if(!guidedValid(ticket,uid)||!state?.authorized||(!state.available&&!state.session))return;
        guidedRoute=route;if(route===uploadPath)uploadState=state;else sampleState=state;guidedState=state;guidedToken=crypto.randomUUID();
        guidedFrame=document.createElement('iframe');guidedFrame.title='Guided Smart Recheck workflow';
        guidedFrame.setAttribute('sandbox','allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox');
        guidedFrame.src='./qovark-guided-recheck.html?v=20261225.guided-upload';
        guidedDialog.append(guidedFrame);api.suppressAssistant?.();guidedDialog.showModal();
      }catch{}
    });
    guidedEntry.onclick=()=>openGuided(guidedState?.mode==='upload'?uploadPath:guidedPath);
    savedSampleEntry.onclick=()=>openGuided(guidedPath);
    window.addEventListener('message',async e=>{
      if(!guidedFrame||e.source!==guidedFrame.contentWindow||e.origin!=='null'||!guidedDialog.open||!guidedValid(guidedEpoch,guidedOwner))return;
      const m=e.data||{};
      if(m.type==='qovark-guided-ready'){
        guidedFrame.contentWindow.postMessage({type:'qovark-guided-init',token:guidedToken,state:guidedState},'*');return;
      }
      if(m.type!=='qovark-guided-request'||m.token!==guidedToken||!Number.isSafeInteger(m.requestId)||guidedBusy||!(guidedRoute===uploadPath?['prepare','plan','run','web']:['plan','run']).includes(m.action))return;
      const uid=guidedOwner,ticket=guidedEpoch,frame=guidedFrame,token=guidedToken,route=guidedRoute;guidedBusy=true;
      try{
        const state=await api.request(route+'/'+m.action,{method:'POST',body:JSON.stringify(m.body)});
        if(!guidedValid(ticket,uid)||guidedFrame!==frame||guidedToken!==token)return;
        if(m.action!=='prepare'){
          if(route===uploadPath)uploadState=state;else sampleState=state;
          guidedState=state;paintGuidedEntry();
        }
        frame.contentWindow.postMessage({type:'qovark-guided-response',token,requestId:m.requestId,state},'*');
      }catch(err){
        if(guidedValid(ticket,uid)&&guidedFrame===frame&&guidedToken===token)frame.contentWindow.postMessage({type:'qovark-guided-response',token,requestId:m.requestId,error:err?.message||'Request not confirmed.'},'*');
      }finally{if(guidedValid(ticket,uid)&&guidedFrame===frame)guidedBusy=false;}
    });
    const q=s=>root.querySelector(s),form=q('form'),note=q('[role=status]'),results=q('.tx-findings');
    const webPanel=entry.querySelector('.tx-web-pilot');
    const mainHistory=entry.querySelector('.tx-main-history'),mainControls=entry.querySelector('.tx-library-controls'),
      mainCount=entry.querySelector('.tx-library-count'),mainSearch=mainControls.querySelector('input'),mainFilter=mainControls.querySelector('select'),
      modeDocs=entry.querySelector('#tx-document-workspace'),modeWeb=entry.querySelector('#tx-web-workspace'),webUnavailable=entry.querySelector('.tx-web-unavailable'),
      webModeState=entry.querySelector('[data-web-state]'),documentModeState=entry.querySelector('[data-document-state]');
    let chosenMode='documents',modePicked=false,historyOwner=null,savedChecks=[];
    function selectReviewMode(mode,{manual=false}={}){
      chosenMode=mode==='web'?'web':'documents';if(manual)modePicked=true;
      modeDocs.hidden=chosenMode!=='documents';modeWeb.hidden=chosenMode!=='web';
      for(const button of entry.querySelectorAll('[data-review-mode]'))button.setAttribute('aria-pressed',String(button.dataset.reviewMode===chosenMode));
    }
    for(const button of entry.querySelectorAll('[data-review-mode]'))button.onclick=()=>selectReviewMode(button.dataset.reviewMode,{manual:true});
    selectReviewMode('documents');
    function setWebModeStatus(value){
      webModeState.textContent=value;webModeState.dataset.available=String(value!=='Restricted');
      webUnavailable.hidden=!webPanel.hidden;
    }
    setWebModeStatus('Restricted');
    if (!api.processing) q('.tx-identity small').textContent='Source matches show agreement with supplied text only.';
    const documentStatus=window.mountWorkspaceUpload(form.elements.document,'Choose document');
    const sourceStatus=window.mountWorkspaceUpload(form.elements.sources,'Add supporting files');
    const submit=form.querySelector('[type=submit]');
    const names={reading:'Reading document',claims:'Identifying claims',comparing:'Comparing supporting information',
      research:'Identifying claims that need external evidence','model-reviewed':'AI review verified against source evidence',preparing:'Preparing findings',limited:'Preview limited to the first 60 claims',
      duplicate:'A copy of the document was excluded as evidence',unreadable:'Some attached files could not be read and were excluded'};
    let epoch=0,owner=null,context=null,job=null,poll=null,request=null,historyEpoch=0,stream=null,historyTimer;
    let betaOwner=null,beta=false,betaAI=false,pilotAI=false,pilotFormats=false,betaFormats=false,pilotOcr=false,betaOcr=false,availabilityEpoch=0;
    const canProcess=()=>api.processing||beta;
    function showBetaEntry(allowed){
      const actions=entry.querySelector('.tx-direct-actions');
      actions.replaceChildren();
      const enabled=Boolean(api.processing||allowed);
      actions.hidden=!enabled;
      documentModeState.textContent=enabled?'Ready to review':'Saved checks';
      if(!enabled)return;
      const button=document.createElement('button');button.type='button';button.className='page-action-btn';
      button.textContent=api.processing?'Direct document check':'Start limited Recheck test';
      button.onclick=()=>api.unlock(()=>open());
      actions.append(button);
      if(!api.processing&&pilotAI){const info=document.createElement('small');info.className='tx-availability';info.textContent='One AI-assisted check · supplied fictional files only';actions.append(info);}
    }
    async function refreshBeta(){
      if(api.processing||api.available===false)return;
      const uid=api.uid(),n=++availabilityEpoch;
      betaOwner=null;pilotAI=false;pilotFormats=false;pilotOcr=false;showBetaEntry(false);
      if(!uid||api.allowed?.()===false)return;
      try{
        const c=await api.request(path+'/pilot');
        if(n!==availabilityEpoch||uid!==api.uid()||api.allowed?.()===false)return;
        if(c?.processingAllowed&&c.creditMode==='owner-beta'){betaOwner=uid;pilotAI=c.aiAssisted===true;pilotFormats=c.multiFileFormats===true;pilotOcr=pilotFormats&&c.localOcr===true;showBetaEntry(true);}
      }catch{}
    }

    const cancel=q('[data-cancel]'),stop=q('[data-stop]'),confirmCancel=q('.tx-cancel'),meter=q('progress');
    const pending=c=>c && ['queued','processing'].includes(c.status);
    const valid=n=>n===epoch && owner && owner===api.uid() && api.allowed?.()!==false && root.open;
    function add(parent,tag,text){
      const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
    }
    function addCitedLinks(parent,excerpt){
      const links=citedLinks(excerpt);
      if(!links.length)return;
      const group=add(parent,'div','');group.className='tx-cited-links';
      add(group,'small','Links cited in supplied text · not retrieved or verified');
      for(const ref of links){
        const a=add(group,'a',ref.host+' ↗');a.href=ref.href;
        a.target='_blank';a.rel='noopener noreferrer';a.title=ref.href;
        a.setAttribute('aria-label','Open unverified cited link: '+ref.href);
      }
    }
    let webEpoch=0,webOwner=null,webBusy=false,webPoll=null,webPollVersion=0;
    const webPath=path+'/web-pilot';
    function clearWeb(){
      ++webEpoch;stopWebPolling();webOwner=null;webBusy=false;webPanel.hidden=true;webPanel.replaceChildren();
      setWebModeStatus('Restricted');
      webUnavailable.querySelector('h3').textContent='Public web review is restricted';
      webUnavailable.querySelector('p').textContent='New web checks are being validated before wider access. You can still read the methodology and its verified example.';
    }
    function validWeb(n,uid){return webEpoch===n&&webOwner===uid&&api.uid()===uid&&api.allowed?.()!==false;}
    function publicSourceUrl(raw){
      try{
        const u=new URL(raw);
        if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&['science.nasa.gov','www.nasa.gov'].includes(u.hostname))return u.href;
      }catch{}return null;
    }
    const webStages=[
      ['discovering','Find relevant sources','Identify public pages that may address the claim.'],
      ['reading','Read original evidence','Retrieve and examine the actual source text.'],
      ['comparing','Compare the statement','Check whether the source explicitly supports the claim.'],
      ['saving','Record the finding','Save the conclusion, quotation and source details.']
    ];
    const webPhaseLabels={discovering:'Searching relevant public sources…',reading:'Reading original source pages…',
      comparing:'Comparing retrieved evidence with the claim…',extracting:'Retrieving source text when direct access is unavailable…',
      reviewed:'Preparing the evidence finding…',saving:'Saving the evidence record…','saving-failure':'Recording the unsuccessful review…'};
    const quantity=(v)=>Number.isInteger(v)&&v>=0?v:0;
    function block(parent,cls,tag='div'){const el=add(parent,tag,'');el.className=cls;return el;}
    function webProgress(parent,s){
      const completed=s.state==='complete',failed=s.state==='failed',p=s.progress||{},r=s.result||{};
      const direct=(p.method||r.method)==='cited-source',phase=p.phase;
      const wrap=block(parent,'tx-web-progress');
      const top=block(wrap,'tx-web-section-head');
      add(top,'h4',completed?'Review process':failed?'Review interrupted':'Review in progress');
      if(completed)add(top,'span','Saved').className='tx-web-state done';
      else if(!failed)add(top,'span',phase?'Live':'Pending').className='tx-web-state live';
      const list=block(wrap,'tx-web-steps','ol');
      const stages=webStages.filter(stage=>!direct||stage[0]!=='discovering');
      for(const [key,title,detail] of stages){
        const item=block(list,'tx-web-step','li');
        const discoveryDone=key==='discovering'&&phase&&phase!=='discovering'&&phase!=='saving-failure';
        const retrievalDone=key==='reading'&&((phase==='reviewed'||phase==='saving')||quantity(p.examined)>=quantity(p.candidates)&&quantity(p.candidates)>0);
        const comparisonDone=key==='comparing'&&(phase==='reviewed'||phase==='saving');
        const done=completed?(key==='discovering'?quantity(r.searches)>0:key==='reading'?quantity(r.opened)+quantity(r.extracted)>0:key==='comparing'?quantity(r.opened)+quantity(r.extracted)>0:true):!failed&&(discoveryDone||retrievalDone||comparisonDone);
        const active=!completed&&!failed&&!done&&(phase===key||(key==='reading'&&phase==='extracting')||(key==='comparing'&&phase==='reviewed')||(key==='saving'&&phase==='saving-failure'));
        item.dataset.stage=done?'done':active?'active':completed?'skipped':'waiting';
        const icon=block(item,'tx-web-step-icon','span');icon.textContent=done?'✓':active?'•':completed?'–':String(stages.findIndex(x=>x[0]===key)+1);icon.setAttribute('aria-hidden','true');
        const words=block(item,'tx-web-step-copy');add(words,'strong',title);add(words,'small',detail);
        add(item,'small',done?'Done':active?'In progress':completed?'No evidence read':failed?'Not confirmed':'Waiting').className='tx-web-step-label';
      }
      if(!completed&&!failed){
        const msg=add(wrap,'p',webPhaseLabels[phase]||'Waiting for confirmed server progress.');msg.setAttribute('role','status');
        if(phase&&quantity(p.candidates)>0)add(wrap,'small',quantity(p.examined)+' / '+quantity(p.candidates)+' candidate pages checked');
      }
    }
    function webResult(parent,s){
      const r=s.result,supported=r.classification==='supported'&&s.state==='complete';
      const conclusion=block(parent,'tx-web-verdict');
      conclusion.dataset.result=supported?'supported':s.state==='failed'?'failed':'unconfirmed';
      const label=block(conclusion,'tx-web-verdict-label');add(label,'span',supported?'✓':s.state==='failed'?'!':'?').className='tx-web-verdict-icon';
      add(label,'strong',supported?'Source match':s.state==='failed'?'Review interrupted':'Not enough evidence');
      add(conclusion,'p',supported?'The retrieved source contains the same statement or explicitly supports the same relationship.':s.state==='failed'?'The check did not complete. No automatic retry was made.':'No matching source statement was established. This does not mean the claim is false.');
      const sources=Array.isArray(r.sources)?r.sources.filter(source=>publicSourceUrl(source.url)):[];
      const stats=block(parent,'tx-web-stats');
      for(const [value,title] of [[sources.length,'Supporting sources'],[quantity(r.opened),'Original pages read'],[quantity(r.searches),'Search attempts']]){
        const stat=block(stats,'tx-web-stat');add(stat,'strong',String(value));add(stat,'small',value===1?title.replace('Supporting sources','Supporting source').replace('Original pages read','Original page read').replace('Search attempts','Search attempt'):title);
      }
      if(quantity(r.extractions))add(parent,'small',quantity(r.extracted)+' page text extraction(s) completed.');
      const grid=block(parent,'tx-web-review-grid');
      const evidence=block(grid,'tx-web-evidence');
      const evidenceHead=block(evidence,'tx-web-section-head');add(evidenceHead,'h4','Supporting evidence');add(evidenceHead,'span',String(sources.length)+' found').className='tx-web-state';
      if(!sources.length)add(evidence,'p','No source passage could be verified. Review the checked pages below.');
      for(const [index,source] of sources.entries()){
        const href=publicSourceUrl(source.url);if(!href)continue;
        const card=block(evidence,'tx-web-source','article');
        const head=block(card,'tx-web-source-head');
        const identity=block(head,'tx-web-source-identity');
        const glyph=block(identity,'tx-web-source-glyph','span');glyph.textContent=(source.publisher||'Source').slice(0,1);glyph.setAttribute('aria-hidden','true');
        const brand=block(identity,'div');add(brand,'small','Source '+(index+1)+' · '+(source.publisher||'Publisher'));add(brand,'strong',new URL(href).hostname);
        add(head,'span',source.match_kind==='equivalent-relation'?'Meaning match':'Exact match').className='tx-web-state done';
        const link=add(card,'a',source.title||source.publisher||'Public source');link.href=href;link.target='_blank';link.rel='noopener noreferrer';link.className='tx-web-source-title';
        const quote=block(card,'tx-web-quote');add(quote,'small','Verified source passage');add(quote,'blockquote',source.excerpt||'');
        const metadata=block(card,'tx-web-source-meta');
        add(metadata,'span',source.location||'Extracted text');
        add(metadata,'span',source.retrieved_via==='web-extract'?'Retrieved via text extraction':'Read from original page');
        if(source.match_kind==='equivalent-relation')add(metadata,'span','Matches the same explicit relationship in different wording');
        if(Array.isArray(source.redirects)&&source.redirects.length)add(metadata,'span','Original page opened through an approved redirect');
        const date=new Date(source.retrieved_at);if(Number.isFinite(date.getTime()))add(metadata,'span','Retrieved '+date.toLocaleString());
        const visit=add(card,'a','Open original source ↗');visit.href=href;visit.target='_blank';visit.rel='noopener noreferrer';visit.className='tx-web-source-action';
      }
      webProgress(grid,s);
      const leads=Array.isArray(r.leads)?r.leads.filter(lead=>publicSourceUrl(lead.url)).slice(0,2):[];
      if(leads.length){
        const review=block(parent,'tx-web-leads','details');review.open=!supported;
        add(review,'summary','Pages examined ('+leads.length+')');
        for(const lead of leads){
          const row=block(review,'tx-web-lead'),href=publicSourceUrl(lead.final_url)||publicSourceUrl(lead.url);
          const a=add(row,'a',new URL(href).hostname+new URL(href).pathname);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
          const match=lead.direct==='match'||lead.extraction==='match';
          const state=add(row,'span',match?'Supports claim':lead.direct==='no-match'||lead.extraction==='no-match'?'No matching statement':'Unavailable');state.className='tx-web-state'+(match?' done':'');
        }
      }
      const note=block(parent,'tx-web-footnote');add(note,'strong','Interpret the finding');add(note,'p','Source agreement is not a guarantee of truth. Consider the publisher, date and context before relying on the claim. No document was changed.');
    }
    function stopWebPolling(){++webPollVersion;clearTimeout(webPoll);webPoll=null;}
    function startWebPolling(n,uid){
      stopWebPolling();
      const version=webPollVersion,live=()=>validWeb(n,uid)&&version===webPollVersion;
      let checks=0;
      const tick=async()=>{
        if(!live()||++checks>55)return;
        try{
          const fresh=await api.request(webPath);
          if(!live())return;
          if(fresh?.state==='complete'||fresh?.state==='failed'){stopWebPolling();webBusy=false;paintWeb(fresh,n,uid);return;}
          if(fresh?.state==='running')paintWeb(fresh,n,uid);
        }catch{}
        if(live())webPoll=setTimeout(tick,850);
      };
      webPoll=setTimeout(tick,500);
    }
    function paintWeb(s,n,uid){
      if(!validWeb(n,uid))return;
      webPanel.replaceChildren();
      webPanel.hidden=!s?.available&&!s?.state;
      if(webPanel.hidden){
        setWebModeStatus(s?.linkedReview?'Linked from document':'Restricted');
        if(s?.linkedReview){
          webUnavailable.querySelector('h3').textContent='Find evidence inside a saved document';
          webUnavailable.querySelector('p').textContent='Open your saved document check and select its approved missing claim to research public evidence.';
        }
        return;
      }
      setWebModeStatus(s.state==='complete'||s.state==='failed'?'Saved result':s.state==='running'?'In progress':'Owner test ready');
      if(!modePicked)selectReviewMode('web');
      const head=block(webPanel,'tx-web-head');
      const headWords=block(head,'tx-web-head-copy');add(headWords,'span','EVIDENCE REVIEW').className='tx-web-eyebrow';
      const heading=add(headWords,'h3','Public web evidence');heading.className='tx-web-title';
      add(headWords,'p','Check a statement against retrieved, identifiable sources.');
      add(head,'span','Owner only').className='tx-web-state owner';
      const claim=block(webPanel,'tx-web-claim');add(claim,'small','STATEMENT UNDER REVIEW');add(claim,'blockquote',s.claim||s.result?.claim||'');
      if(s.available){
        const options=block(webPanel,'tx-web-options');
        const searchCard=block(options,'tx-web-option');
        add(searchCard,'h4','Find supporting evidence');
        add(searchCard,'p','Search for relevant public articles, read the source and compare the statement without sending private workspace data.');
        const consent=add(searchCard,'label','');consent.className='tx-web-consent';
        const box=document.createElement('input');box.type='checkbox';consent.append(box);
        add(consent,'span','I confirm this is public information. No private workspace data is sent.');
        const button=add(searchCard,'button','Search public sources');button.type='button';button.className='page-action-btn accent';button.disabled=true;
        box.disabled=s.searchAvailable===false;
        box.onchange=()=>button.disabled=!box.checked||webBusy||s.searchAvailable===false;
        const citedHref=publicSourceUrl(s.citedUrl);
        let citedButton=null;
        if(citedHref){
          const direct=block(options,'tx-web-option');
          add(direct,'h4','Verify a known source');
          const citation=add(direct,'a','NASA Moon Facts ↗');citation.href=citedHref;citation.target='_blank';citation.rel='noopener noreferrer';
          add(direct,'p','Read this original page directly. No search or extraction service needed.');
          citedButton=add(direct,'button','Check cited source');citedButton.type='button';citedButton.className='page-action-btn';
        }
        const status=add(webPanel,'p',s.searchAvailable===false?'Search is unavailable. The cited source can still be checked.':'One owner-only check. No analysis credit or AI attempt used.');status.className='tx-web-disclosure';status.setAttribute('role','status');
        async function submitWeb(payload,message){
          if(!validWeb(n,uid)||webBusy)return;
          webBusy=true;box.disabled=button.disabled=true;if(citedButton)citedButton.disabled=true;status.textContent=message;
          startWebPolling(n,uid);
          try{
            const response=await api.request(webPath,{method:'POST',body:JSON.stringify(payload)});
            if(validWeb(n,uid)){stopWebPolling();paintWeb(response,n,uid);}
          }catch{
            if(validWeb(n,uid)){
              if(status.isConnected)status.textContent='Request not confirmed. Checking saved status; no automatic retry.';
            }
          }finally{if(validWeb(n,uid))webBusy=false;}
        }
        button.onclick=()=>{
          if(!validWeb(n,uid)||!box.checked||webBusy)return;
          if(s.searchAvailable===false)return;
          submitWeb({fixture:'earth-moon',confirmPublicSearch:true,confirmPublicExtract:true},'Requesting your evidence check…');
        };
        if(citedButton)citedButton.onclick=()=>submitWeb({fixture:'earth-moon',confirmPublicSource:true},'Requesting your cited-source review…');
      }else if(s.state==='running'){
        webProgress(webPanel,s);
        add(webPanel,'small','Check recorded. Progress reflects the server; no automatic retry.');
      }else if(s.result){
        webResult(webPanel,s);
      }
    }
    async function refreshWeb(){
      const uid=api.uid();
      if(!uid||api.available===false||api.allowed?.()===false){clearWeb();return;}
      if(webBusy&&webOwner===uid)return;
      if(webOwner!==uid){clearWeb();webOwner=uid;}else{++webEpoch;stopWebPolling();}
      const n=webEpoch;
      try{const response=await api.request(webPath);if(validWeb(n,uid)){paintWeb(response,n,uid);if(response?.state==='running')startWebPolling(n,uid);}}
      catch{if(validWeb(n,uid))clearWeb();}
    }
    // This secondary receipt is attached to the saved gap, never a change
    // to the original document verdict or the analysis credit.
    let linkedPoll=null,linkedEpoch=0;
    function stopLinked(){++linkedEpoch;clearTimeout(linkedPoll);linkedPoll=null;}
    function showLinked(c,n){
      if(!c.findings.some(f=>f.classification==='unconfirmed'&&f.type==='missing evidence'))return;
      stopLinked();const ticket=linkedEpoch,uid=owner;
      const live=()=>ticket===linkedEpoch&&valid(n)&&job?.id===c.id&&uid===api.uid();
      const href=webPath+'/linked/'+encodeURIComponent(c.id);
      let panel=null,busy=false,checks=0;
      function paintLinked(s){
        if(!live()||!s?.claimId||s.linked?.checkId!==c.id||s.linked?.claimId!==s.claimId)return;
        if(!s.available&&!s.state)return;
        const index=c.findings.findIndex(f=>f.claim?.id===s.claimId&&f.classification==='unconfirmed'&&f.type==='missing evidence');
        if(index<0||!results.children[index])return;
        if(!panel){panel=block(results.children[index],'tx-web-pilot tx-linked-evidence','section');panel.setAttribute('aria-label','Linked public web evidence');}
        panel.replaceChildren();
        const heading=block(panel,'tx-web-section-head');add(heading,'h4','Public evidence follow-up');
        add(heading,'span',s.result?'Saved result':s.state==='running'?'In progress':'Available').className='tx-web-state';
        add(panel,'p','Original finding: unconfirmed against your supplied files. This separate web review does not edit the report.');
        const claim=block(panel,'tx-web-claim');add(claim,'small','PUBLIC STATEMENT TO CHECK');add(claim,'blockquote',s.claim);
        if(s.result&&['complete','failed'].includes(s.state)){webResult(panel,s);return;}
        if(s.state==='running'){webProgress(panel,s);return;}
        if(!s.available)return;
        const options=block(panel,'tx-linked-options');
        const consent=block(options,'tx-web-consent','label');
        const box=document.createElement('input');box.type='checkbox';consent.append(box);
        add(consent,'span','I confirm this displayed statement is public. Only the approved public search phrase is sent; my files, account details and other claims stay private.');
        const controls=block(options,'tx-linked-controls');
        const searchButton=add(controls,'button','Search public sources');searchButton.type='button';searchButton.className='page-action-btn accent';searchButton.disabled=true;
        const directButton=add(controls,'button','Check known NASA source');directButton.type='button';directButton.className='page-action-btn';directButton.disabled=true;
        const sourceUrl=publicSourceUrl(s.citedUrl);
        directButton.hidden=!sourceUrl;
        if(sourceUrl){const link=add(options,'a','Preview the original NASA source ↗');link.href=sourceUrl;link.target='_blank';link.rel='noopener noreferrer';}
        const status=add(options,'small','One separate owner-only web check. No AI or document-analysis credit used.');status.setAttribute('role','status');
        box.onchange=()=>{searchButton.disabled=busy||!box.checked||!s.searchAvailable;directButton.disabled=busy||!box.checked||!sourceUrl;};
        async function submit(payload){
          if(!live()||!box.checked||busy)return;
          busy=true;box.disabled=searchButton.disabled=directButton.disabled=true;status.textContent='Starting your public evidence follow-up…';
          checks=0;startPolling();
          try{
            const r=await api.request(href,{method:'POST',body:JSON.stringify(payload)});
            if(live()){clearTimeout(linkedPoll);paintLinked(r);}
          }catch{
            if(live()&&status.isConnected)status.textContent='Result not yet confirmed. Checking saved status without resending.';
          }finally{busy=false;}
        }
        searchButton.onclick=()=>{if(s.searchAvailable)submit({claimId:s.claimId,confirmPublicSearch:true,confirmPublicExtract:true});};
        directButton.onclick=()=>{if(sourceUrl)submit({claimId:s.claimId,confirmPublicSource:true});};
      }
      function startPolling(){
        clearTimeout(linkedPoll);
        const tick=async()=>{
          if(!live()||++checks>50)return;
          try{
            const s=await api.request(href);if(!live())return;
            if(s?.state==='complete'||s?.state==='failed'){paintLinked(s);return;}
            if(s?.state==='running')paintLinked(s);
          }catch{}
          if(live())linkedPoll=setTimeout(tick,1000);
        };
        linkedPoll=setTimeout(tick,700);
      }
      api.request(href).then(s=>{if(!live())return;paintLinked(s);if(s?.state==='running')startPolling();}).catch(()=>{});
    }
    function clear(){
      stopLinked();
      ++epoch;
      clearTimeout(poll);
      stream?.abort();
      stream=null;
      meter.hidden=cancel.hidden=confirmCancel.hidden=true;
      stop.disabled=false;
      root.dataset.state='idle';
      form.reset();
      submit.disabled=false;
      q('textarea').value=note.textContent=q('h3').textContent='';
      q('footer').hidden=true;q('.tx-report-brand').hidden=true;
      for(const node of [results,q('ol'),q('.tx-history')])node.replaceChildren();
      owner=context=job=request=null;beta=false;
    }
    const phoneMode=matchMedia('(max-width:767px)');
    function setMinimized(minimized){
      minimized=Boolean(minimized)&&!phoneMode.matches;
      q('[data-minimize]').hidden=phoneMode.matches;
      root.dataset.minimized=String(minimized);
      app.dataset.smartRecheck=minimized?'minimized':'expanded';
      q('[data-minimize]').setAttribute('aria-expanded',String(!minimized));
      q('[data-minimize]').setAttribute('aria-label',minimized?'Restore Smart Recheck':'Minimize Smart Recheck');
      q('[data-dock-status]').hidden=!minimized;
      q('[data-dock-status]').textContent=job?.status==='completed'?'Check saved':pending(job)?'Check in progress':job?.status==='failed'||job?.status==='cancelled'?'Check stopped':'Review';
      api.resize?.();
    }
    function close(){
      if(root.open)root.close();
      delete app.dataset.smartRecheck;
      clear();api.resize?.();
    }
    q('[data-close]').onclick=close;
    q('[data-minimize]').onclick=()=>{if(valid(epoch)&&!phoneMode.matches)setMinimized(root.dataset.minimized!=='true');};
    q('[data-minimize]').hidden=phoneMode.matches;
    phoneMode.addEventListener('change',()=>{q('[data-minimize]').hidden=phoneMode.matches;if(root.open&&phoneMode.matches&&root.dataset.minimized==='true')setMinimized(false);});
    root.oncancel=e=>{e.preventDefault();close();};
    const protect=()=>{
      const uid=api.uid(),locked=api.allowed?.()===false;
      if(root.open&&(!owner||owner!==api.uid()||api.allowed?.()===false))close();
      if(guidedOwner&&(guidedOwner!==uid||locked))clearGuided();
      if(webOwner&&(webOwner!==api.uid()||api.allowed?.()===false))clearWeb();
      if(historyOwner&&(historyOwner!==uid||locked)){
        clearMainHistory();modePicked=false;selectReviewMode('documents');
        mainMessage('Your review history is private',uid?'Unlock the workspace to view saved checks.':'Sign in to view your saved reviews.',{unlock:!!uid});
      }
      if(betaOwner&&(betaOwner!==uid||locked)){betaOwner=null;showBetaEntry(false);}
    };
    api.observeIdentity?.(protect);
    const lock=document.getElementById('qovarkAppLockShield');
    if(lock)new MutationObserver(protect).observe(lock,{attributes:true,attributeFilter:['style','class']});
    setInterval(protect,300);
    const title=c=>c.title+(c.version?' · '+(c.kind==='final'?'Final report':'Draft')+' v'+c.version:'');
    function paint(c,n){
      if(!valid(n)||!c||c.task_id!==(context?.task_id||null)||c.kind!==(context?.kind||'upload')||c.version!==(context?.version||null)||
        (job && (job.id!==c.id||!pending(job)||job.findings.length>c.findings.length)))return;
      const previous=job?.status;
      job=c;
      q('h3').textContent=title(c);
      form.hidden=true;
      const done=c.status==='completed',cancelled=c.status==='cancelled',failed=c.status==='failed';
      q('.tx-report-brand').hidden=!done&&!c.findings.length;
      const stage=c.events.at(-1);
      root.dataset.state=done?'complete':failed||cancelled?'stopped':(stage||'queued');
      if(root.dataset.minimized==='true')q('[data-dock-status]').textContent=done?'Check saved':failed||cancelled?'Check stopped':'Check in progress';
      cancel.hidden=!canProcess()||!pending(c)||!confirmCancel.hidden;
      if(!pending(c))confirmCancel.hidden=true;
      meter.hidden=!c.plan?.planned;
      if(!meter.hidden){meter.max=c.plan.planned;meter.value=c.findings.length;}
      q('ol').replaceChildren();
      for(const stage of new Set(c.events))add(q('ol'),'li',names[stage]||stage);
      for(const f of c.findings.slice(results.children.length)){
        const card=add(results,'article','');
        card.dataset.state=f.classification;
        const label=add(card,'label','');
        if(context){
          const choice=document.createElement('input');choice.type='checkbox';choice.dataset.findingSelect='true';choice.value=results.children.length-1;
          label.append(choice);
        }
        add(label,'strong',f.classification+' · '+f.type);
        add(card,'blockquote',f.claim.excerpt);
        add(card,'small','Document · '+(f.claim.location||('line '+f.claim.line+(f.claim.sentence?' · sentence '+f.claim.sentence:''))));
        addCitedLinks(card,f.claim.excerpt);
        add(card,'p',f.explanation);
        if(f.type==='external research'){
          const badge=add(card,'span','Web evidence needed · not searched');badge.className='tx-web-needed';
        }
        for(const ref of f.evidence){
          const provenance=add(card,'div','');provenance.className='tx-source-card';
          add(provenance,'small',(ref.source?'Source '+ref.source+' · ':'Document · ')+ref.name+' · '+(ref.location||('line '+ref.line)));
          add(provenance,'blockquote',ref.excerpt);
          addCitedLinks(provenance,ref.excerpt);
        }
        if(f.suggestion)add(card,'p','Suggested correction: '+f.suggestion);
      }
      const counts=c.findings.length+(c.plan?' of '+c.plan.total:'')+' claims examined';
      q('footer').hidden=!api.processing||!context||!c.findings.length||pending(c);
      const reviewed=c.events.includes('model-reviewed');
      note.textContent=done?(reviewed?'AI-assisted check saved · ':'Check saved · ')+counts+(beta||reviewed?' · 1 internal test credit settled':api.processing?' · 1 simulated credit settled':''):
        failed||cancelled?(cancelled?'Cancelled':'Check interrupted')+' · '+counts:
        c.status==='queued'?'Queued · credit reserved':'Checking · '+counts;
      if(!pending(c)){
        if(done&&previous!==c.status)showLinked(c,n);
        if(previous!==c.status){
          window.dispatchEvent(new Event('qovark-task-saved'));
          if(done)api.alerts?.();
          if(services.classList.contains('active'))servicesHistory();
        }
      }
    }
    async function refresh(id,n){
      if(!valid(n))return;
      const controller=stream=new AbortController();
      const signal=controller.signal;
      const accept=c=>{if(!signal.aborted && c?.id===id)paint(c,n);};
      try{
        accept((await api.request(path+'/'+id,{signal})).check);
        if(!valid(n)||!pending(job))return;
        await api.request(path+'/'+id+'/stream',{signal,onSnapshot:accept});
      }catch(error){
        if(!valid(n)||signal.aborted)return;
        if([401,403,423].includes(error.status)){close();return;}
        if(!job && error.status===404){note.textContent='Saved check unavailable.';return;}
        if(!job||pending(job))note.textContent='Reconnecting to the saved check…';
      }
      // A reconnect reads the current snapshot, never resubmits or reserves credit.
      if(valid(n)&&!signal.aborted&&(!job||pending(job)))poll=setTimeout(()=>refresh(id,n),1500);
    }
    cancel.onclick=()=>{cancel.hidden=true;confirmCancel.hidden=false;q('[data-keep]').focus();};
    q('[data-keep]').onclick=()=>{confirmCancel.hidden=true;cancel.hidden=false;cancel.focus();};
    stop.onclick=async()=>{
      const n=epoch;
      if(!valid(n)||!pending(job)||stop.disabled)return;
      stop.disabled=true;
      try{
        const {check}=await api.request(path+'/'+job.id+'/cancel',{method:'POST',body:JSON.stringify({confirmCancellation:true})});
        if(!valid(n))return;
        paint(check,n);
        if(!pending(job)){stream?.abort();clearTimeout(poll);}
      }catch{if(valid(n)&&pending(job))note.textContent='Cancellation could not be confirmed. Check the saved status before retrying.';}
      finally{if(valid(n))stop.disabled=false;}
    };
    const checkStatusLabels={completed:'Completed',queued:'Queued',processing:'In progress',failed:'Failed',cancelled:'Cancelled'};
    function clearMainHistory(){
      ++historyEpoch;historyOwner=null;savedChecks=[];mainSearch.value='';mainFilter.value='all';mainControls.hidden=mainCount.hidden=true;
      mainHistory.replaceChildren();clearTimeout(historyTimer);
    }
    function mainMessage(title,description,{retry=false,unlock=false}={}){
      mainHistory.replaceChildren();
      const card=block(mainHistory,'tx-library-empty'),symbol=block(card,'tx-empty-icon','span');
      symbol.textContent='◇';symbol.setAttribute('aria-hidden','true');
      add(card,'strong',title);add(card,'p',description);
      if(retry||unlock){const button=add(card,'button',unlock?'Unlock workspace':'Try again');button.type='button';button.className='page-action-btn';button.onclick=()=>api.unlock(()=>servicesHistory());}
    }
    function renderMainHistory(){
      if(!historyOwner||historyOwner!==api.uid()||api.allowed?.()===false){clearMainHistory();return;}
      const term=mainSearch.value.trim().toLocaleLowerCase(),filter=mainFilter.value;
      const list=savedChecks.filter(c=>(!term||String(c.title||'').toLocaleLowerCase().includes(term))&&
        (filter==='all'||filter==='active'&&pending(c)||filter==='completed'&&c.status==='completed'||filter==='attention'&&['failed','cancelled'].includes(c.status)));
      mainCount.hidden=false;mainCount.textContent=String(list.length)+(list.length===1?' review':' reviews')+(list.length!==savedChecks.length?' of '+savedChecks.length:' shown');
      mainControls.hidden=savedChecks.length===0;mainHistory.replaceChildren();
      if(!list.length){
        if(savedChecks.length)mainMessage('No matching reviews','Adjust the search or status filter to see more checks.');
        else mainMessage('No saved document checks yet','Once a document review is saved, its findings will appear here.');
        return;
      }
      const activeOwner=historyOwner,ticket=historyEpoch;
      for(const c of list){
        const button=block(mainHistory,'tx-review-row','button');button.type='button';
        const kind=block(button,'tx-review-file-icon','span');kind.setAttribute('aria-hidden','true');
        kind.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h5"/></svg>';
        const copy=block(button,'tx-review-row-copy');add(copy,'strong',String(c.title||'Document check'));
        const rowMeta=block(copy,'div');
        const contextLabel=c.task_id?(c.kind==='final'?'Final report':'Draft report')+(c.version?' · v'+c.version:''):'Independent document';
        add(rowMeta,'small',contextLabel);
        const created=new Date(c.created_at);if(Number.isFinite(created.getTime()))add(rowMeta,'small',created.toLocaleString());
        const badge=add(button,'span',checkStatusLabels[c.status]||'Saved');badge.className='tx-review-status';badge.dataset.state=Object.hasOwn(checkStatusLabels,c.status)?c.status:'saved';
        const arrow=block(button,'tx-review-chevron','span');arrow.setAttribute('aria-hidden','true');arrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 7 7-7 7"/></svg>';
        button.onclick=()=>{
          if(ticket!==historyEpoch||activeOwner!==api.uid()||api.allowed?.()===false)return;
          if(c.task_id){close();api.openReport(c);return;}
          open(null,c.id);
        };
      }
    }
    mainSearch.addEventListener('input',renderMainHistory);mainFilter.addEventListener('change',renderMainHistory);
    async function history(container,task,scope){
      const uid=api.uid(),isMain=container===mainHistory,ticket=isMain?++historyEpoch:0,n=epoch;
      if(!isMain)container.replaceChildren();
      if(isMain){
        const existing=historyOwner===uid&&uid&&api.allowed?.()!==false&&savedChecks.length>0;
        if(historyOwner!==uid){mainSearch.value='';mainFilter.value='all';}
        historyOwner=uid&&api.allowed?.()!==false?uid:null;
        if(!existing){savedChecks=[];mainControls.hidden=mainCount.hidden=true;}
        if(api.available===false){mainMessage('Saved checks unavailable','Document findings will appear here when the workspace is available.');return;}
        if(!uid||api.allowed?.()===false){mainMessage('Your review history is private',uid?'Unlock the workspace to view saved checks.':'Sign in to view your saved reviews.',{unlock:!!uid});return;}
        if(!existing)mainMessage('Loading saved reviews','Retrieving your account’s review history.');
      }
      if(api.available===false){add(container,'small','Saved Smart Recheck findings will appear here when available.');return;}
      if(!uid){add(container,'small','Sign in and unlock the workspace to view your checks.');return;}
      const query=task?'?task='+task+(scope?'&version='+scope.version+'&kind='+scope.kind:''):'?scope=all';
      const current=()=>uid===api.uid()&&api.allowed?.()!==false&&(ticket?ticket===historyEpoch:valid(n));
      try {
        const {checks}=await api.request(path+query);
        if(!current())return;
        if(isMain){savedChecks=Array.isArray(checks)?checks:[];renderMainHistory();}
        else if(!checks.length)add(container,'small','No saved checks yet.');
        for(const c of isMain?[]:checks){
          const button=add(container,'button',title(c)+' · '+c.status+' · '+new Date(c.created_at).toLocaleString());
          button.className='page-action-btn';
          button.onclick=()=>{
            if(!current())return;
            if(c.task_id&&!scope){close();api.openReport(c);return;}
            open(scope,c.id);
          };
        }
        const running=checks.find(pending);
        if(scope&&running&&!job&&!submit.disabled&&form.hidden===false)open(scope,running.id,root.dataset.minimized==='true');
        if(ticket&&running&&services.classList.contains('active'))historyTimer=setTimeout(()=>{
          if(current()&&services.classList.contains('active'))servicesHistory();
        },5000);
      } catch (error) {
        if(!current())return;
        if(isMain){savedChecks=[];mainControls.hidden=mainCount.hidden=true;mainMessage('Could not load saved reviews',error.status===404?'Saved reviews are currently unavailable.':'Check your connection and try again.',{retry:true});return;}
        add(container,'small',error.status===404?'Saved checks are currently unavailable.':'Could not load saved checks.');
        const retry=add(container,'button','Retry');
        retry.type='button';
        retry.className='page-action-btn';
        retry.onclick=()=>api.unlock(()=>history(container,task,scope));
      }
    }
    function servicesHistory(){clearTimeout(historyTimer);refreshBeta();refreshWeb();refreshGuided();return history(mainHistory);}
    function open(scope=null,id=null,preserveMinimized=false){
      if(!api.uid()||api.allowed?.()===false){if(api.uid())api.unlock(()=>{if(api.allowed?.()!==false)open(scope,id,preserveMinimized);});return;}
      clear();
      owner=api.uid();
      if(!owner)return;
      context=scope;
      beta=!!(!scope&&betaOwner===owner);betaAI=beta&&pilotAI;betaFormats=betaAI&&pilotFormats;betaOcr=betaFormats&&pilotOcr;
      form.hidden=!!id||!canProcess();
      q('.tx-identity small').textContent=betaOcr?'Owner test · PNG, JPEG, scanned or searchable PDF, Word, Excel and existing TXT/CSV formats. Max 256 KiB per file, three PDF pages. Scans are read on the server before credit reservation. Only the supplied fictional text is sent to an external AI service. One credit and one existing assistant attempt.':betaFormats?'AI-assisted owner test · Supplied fictional content only. Report: TXT, Word, searchable PDF or Excel. Evidence: CSV, TXT, Word, searchable PDF or Excel. Max 256 KiB per file. One credit and one existing assistant attempt; fictional extracted content is sent to an external AI service. No external research.':betaAI?'AI-assisted owner test · Use the two supplied fictional files only. Their contents will be processed by an external AI service. One internal test credit and one existing assistant attempt; no external research.':beta?'Restricted test · source verification only. One internal test credit; no paid AI or external research.':api.processing?'Simulated credits · No live external research. Source matches show agreement with supplied text only.':'Source matches show agreement with supplied text only.';
      q('.tx-confirm').lastChild.textContent=betaAI?' Confirm fictional files and reserve 1 internal test credit':beta?' Reserve 1 internal test credit':' Reserve 1 simulated credit';
      q('.tx-cancel p').textContent=beta?'Stop checking and release the internal test credit? Saved findings will remain available.':'Stop checking and release the simulated credit? Saved findings will remain available.';
      form.elements.document.accept=betaFormats?('.txt,.docx,.pdf,.xlsx'+(betaOcr?',.png,.jpg,.jpeg':'')):beta?'.txt':'';
      form.elements.sources.accept=betaFormats?('.csv,.txt,.docx,.pdf,.xlsx'+(betaOcr?',.png,.jpg,.jpeg':'')):beta?'.csv':'';form.elements.sources.multiple=!beta;
      form.elements.document.parentElement.hidden=!!scope;
      form.elements.document.disabled=!!scope;
      form.elements.document.required=!scope;
      q('h3').textContent=scope?title(scope):'Independent document';
      api.suppressAssistant?.();
      if(!root.open)root.show();
      setMinimized(preserveMinimized);
      q('section').scrollTop=0;
      if(id){note.textContent='Opening saved check…';refresh(id,epoch);}
      else if(scope?.version)history(q('.tx-history'),scope.task_id,scope);
    }
    showBetaEntry(false);
    form.onchange=()=>{request=null;};
    form.onsubmit=async e=>{
      e.preventDefault();
      const n=epoch;
      if(!canProcess()||!valid(n)||!form.elements.credit.checked||submit.disabled)return;
      if(betaFormats){
        const document=form.elements.document.files[0],sources=Array.from(form.elements.sources.files);
        if(!document||sources.length!==1||!form.elements.document.accept.split(',').includes('.'+document.name.split('.').pop().toLowerCase())||!form.elements.sources.accept.split(',').includes('.'+sources[0].name.split('.').pop().toLowerCase())||
           [document,...sources].some(f=>f.size>256*1024||f.size<1)){note.textContent='Choose one supported fictional report and one supporting file, each 256 KiB or smaller.';return;}
      }
      const data=new FormData();
      data.set('requestId',request ||= crypto.randomUUID());
      data.set('creditConfirmed','true');if(betaAI)data.set('fictionalTestConfirmed','true');
      data.set('kind',context?.kind||'upload');
      if(context){data.set('task',context.task_id);data.set('version',context.version);}
      else data.set('document',form.elements.document.files[0]);
      for(const f of form.elements.sources.files)data.append('sources',f);
      submit.disabled=true;
      note.textContent=betaOcr?'Reading the supplied document and evidence…':'Submitting document…';
      documentStatus('Uploading document…');
      sourceStatus('Uploading supporting files…');
      try {
        const {check}=await api.request(path,{method:'POST',body:data});
        if(!valid(n))return;
        if(!context)servicesHistory();
        window.dispatchEvent(new Event('qovark-task-saved'));
        open(context,check.id,root.dataset.minimized==='true');
      } catch(error){
        if(valid(n)){
          const formatErrors={RECHECK_FORMAT_LIMIT:'Use one supported report and one source, each 256 KiB or smaller; PDFs must have at most three pages.',RECHECK_SEARCHABLE_PDF_REQUIRED:'This PDF contains a page without selectable text. Use a searchable PDF; scanned pages need OCR.',RECHECK_FORMAT_UNREADABLE:'The file could not be read as a supported document or complete two-column inventory table.',RECHECK_OCR_UNREADABLE:'Some text or numbers could not be read clearly. Upload a sharper copy. No credit reserved.',RECHECK_OCR_UNAVAILABLE:'Scan reading is currently unavailable. Use a searchable document. No credit reserved.',RECHECK_OCR_BUSY:'Scan reading is busy. Try again shortly. No credit reserved.',RECHECK_OCR_LIMIT:'Scan reading exceeded the safe time or complexity limit. Use a smaller, clearer document. No credit reserved.',RECHECK_FIXTURE_REQUIRED:'Use the supplied fictional demo content and confirm external AI processing.'};
          note.textContent=formatErrors[error.code]||error.message;
          documentStatus('Upload could not be confirmed.');
          sourceStatus('Upload could not be confirmed.');
        }
      }
      finally {if(valid(n))submit.disabled=false;}
    };
    q('footer button').onclick=()=>{
      if(!valid(epoch)||!context||!job)return;
      const selected=[...results.querySelectorAll('input[data-finding-select]:checked')].map(el=>job.findings[Number(el.value)]);
      if(!selected.length){note.textContent='Select at least one finding.';note.scrollIntoView();return;}
      const text=[q('textarea').value.trim(),...selected.map(f=>'Line '+f.claim.line+' “'+f.claim.excerpt+'” — '+f.explanation+(f.suggestion?' '+f.suggestion:'')+
        f.evidence.map(r=>' ['+r.name+', line '+r.line+': '+r.excerpt+']').join(''))].filter(Boolean).join('\n\n');
      if(text.length>10000){note.textContent='Select fewer findings for this revision.';note.scrollIntoView();return;}
      if(api.revise(context,text)){close();api.focus();}
      else note.textContent='Reopen this report version when its current revision finishes.';
    };
    return {open,close,servicesHistory,minimize(){if(valid(epoch))setMinimized(true);},reset(){close();clearWeb();clearGuided();historyEpoch++;availabilityEpoch++;betaOwner=null;pilotAI=false;pilotFormats=false;pilotOcr=false;showBetaEntry(false);clearTimeout(historyTimer);clearMainHistory();modePicked=false;selectReviewMode('documents');},
      history(task){
        api.unlock(()=>{
          open({task_id:task.id,title:task.name});
          form.hidden=true;
          history(q('.tx-history'),task.id);
        });
      }};
  };
})();
