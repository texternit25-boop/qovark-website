(function () {
  window.mountTaskAnalysis = function (api) {
    const page = document.getElementById('taskAnalysisPage');
    const panel = document.createElement('div');
    panel.className = 'qa-task-pane';
    panel.innerHTML = `<header><h1>Deep Analysis</h1>
      <button class="page-action-btn" type="button" data-back>← Fast Chat</button></header>
      <section class="qa-brief" aria-labelledby="qa-brief-heading">
        <h2 id="qa-brief-heading">Confirmed scope</h2><dl></dl>
        <div class="qa-support"><h3>Verified supporting files</h3><ul></ul></div>
      </section>
      <section class="qa-plan" aria-labelledby="qa-plan-heading" hidden></section>
      <form><div class="qa-add"><input type="file" name="files" multiple></div>
        <fieldset hidden><legend>Confirm simulated credits</legend>
          <label><input type="checkbox" name="credit"> <span data-credit-label>Reserve 1 simulated credit for this analysis</span></label>
        </fieldset>
        <div class="qa-submit-row"><p role="status" aria-live="polite"></p><button type="button" class="bu-secondary qa-meter-details" hidden>Usage &amp; credits</button>
          <button class="dw-btn primary-submit" type="submit">Submit for Deep Analysis</button>
        </div>
      </form>`;
    page.append(panel);
    panel.querySelector('[data-back]').onclick = () => api.back(current);
    const form = panel.querySelector('form');
    const submit = form.querySelector('[type=submit]');
    let confirmedSourceSizes=[],effectiveLimits={};
    const uploadStatus = window.mountWorkspaceUpload(form.elements.files,'Add supporting files',{
      validate:files=>window.QovarkInputLimits.deepFileIssue([...confirmedSourceSizes,...files],{...effectiveLimits,allowUnknown:true}),
      onState:()=>applyQuota()
    });
    const confirmation = form.querySelector('fieldset');
    const status = form.querySelector('.qa-submit-row [role=status]');
    const usageButton=panel.querySelector('.qa-meter-details');usageButton.onclick=()=>api.quota?.open();
    let selectiveEvidence=false;
    let planSupported=false,plan=null,planLoading=false,planError='',planNotice='',planEpoch=0,planScopeStale=false,preparedFiles=null;
    let recommendationSupported=false,processingPreference='automatic';
    let simulationState=null,simulationEpoch=0,supervisionMode='monitor';
    const simulationTerminal=['completed','failed','blocked','cancelled'];
    const supervisionLocked=()=>!!simulationState&&(simulationState.retireOnly||!!plan?.multiResourceSimulation?.supervisionAvailable&&!simulationTerminal.includes(simulationState.status));
    const displayLanguage=value=>window.QovarkExecutionPlan?.displayLanguage?.(value)||value?.language||'en';
    const planBlocks=()=>planSupported&&(!plan||planLoading||!!planError||planScopeStale||!plan.canSubmit);
    function clearCredit(){
      confirmation.hidden=true;form.elements.credit.checked=false;form.elements.credit.required=false;
    }
    function paintPlan(error=''){
      if(!planSupported)return;
      const host=panel.querySelector('.qa-plan');
      const ui=window.QovarkExecutionPlan;
      if(!ui){planError='Execution plan could not load. Reopen Deep Analysis.';return;}
      if(simulationState?.retireOnly){
        const open=host.querySelector('.qa-supervision-finance')?.open===true;
        host.hidden=false;host.replaceChildren();
        window.QovarkMultiResourceSimulation?.render(host,{version:1,mode:'fictional-simulation',supervisionAvailable:true,retireOnly:true,nodes:[],snapshot:simulationState.snapshot},{language:displayLanguage(plan),state:simulationState,onRun:runSimulation,onControl:simulationControl,financeOpen:open});
        const b=document.createElement('button');b.type='button';b.className='page-action-btn';
        const terminal=simulationTerminal.includes(simulationState.status),sw=displayLanguage(plan)==='sw';
        b.textContent=terminal?(sw?'Rudi kwenye mpango':'Return to plan'):(sw?'Hakiki wigo wa sasa':'Recheck current scope');b.disabled=!!simulationState.controlPending;b.onclick=()=>openTaskAfterRetirement();host.append(b);
        applyQuota();return;
      }
      ui.render(host,plan,{simulationState,onSimulation:plan?.multiResourceSimulation?runSimulation:undefined,supervisionMode,onSupervisionMode:changeSupervisionMode,onSimulationControl:simulationControl,onRefresh:()=>refreshPlan(),preference:processingPreference,onPreference:recommendationSupported&&!supervisionLocked()?changePreference:undefined,onReview:()=>{if(current&&valid(ticket)&&!pending){clearCredit();api.back(current);}},loading:planLoading,error:error||planError||planNotice,stale:planScopeStale});
      if(plan?.multiResourceSimulation?.supervisionAvailable)applyQuota();
    }
    function simulationParams(){return {processingPreference,executionPlanFingerprint:plan.fingerprint,recommendationFingerprint:plan.resourceRecommendation.fingerprint,simulationSnapshot:plan.multiResourceSimulation.snapshot};}
    function applySimulationResponse(r){
      if(r.mode!=='fictional-simulation')throw Error('Simulation unavailable.');
      for(const e of r.events||[]){
        if(e.sequence<=(simulationState.after||0))continue;
        simulationState.after=e.sequence;
        if(e.type==='operation')simulationState.statuses[e.nodeId]=e.status;
        if(e.type==='report-delta')simulationState.report=e.draft;
      }
      simulationState.status=r.state;simulationState.report=typeof r.report==='string'?r.report:simulationState.report;
      if(r.stats)simulationState.stats=r.stats;if(Object.hasOwn(r,'texter'))simulationState.texter=r.texter;
      if(r.supervision){simulationState.supervision=r.supervision;supervisionMode=r.supervision.mode;if(r.nodeStatuses)simulationState.statuses={...r.nodeStatuses};}
    }
    const simulationContext=()=>{
      const epoch=ticket,seq=++simulationEpoch,snapshot=simulationState?.retireOnly?simulationState.snapshot:plan.multiResourceSimulation.snapshot,base='/api/workspace/tasks/'+current.id+'/analysis/simulation';
      return {base,snapshot,active:()=>valid(epoch)&&seq===simulationEpoch&&(simulationState?.retireOnly?simulationState.snapshot===snapshot:plan?.multiResourceSimulation?.snapshot===snapshot)};
    };
    function enterOriginalControl(r){
      if(r?.mode!=='fictional-simulation'||r.controlOnly!==true||!r.supervision||!(/^[a-f0-9]{64}$/.test(r.id||'')&&/^[a-f0-9]{64}$/.test(r.snapshot||'')))return false;
      simulationState={snapshot:r.snapshot,runId:r.id,status:r.state,supervision:r.supervision,retireOnly:true,statuses:{},after:0,report:'',stats:null};
      supervisionMode=r.supervision.mode;clearCredit();return true;
    }
    async function originalStatus(ctx){
      const r=await api.request(ctx.base+'/'+simulationState.runId+'/control-state');
      if(!ctx.active())return false;
      if(!enterOriginalControl(r))throw Error('Original controls unavailable.');return true;
    }
    async function discoverOriginal(epoch){
      if(!current||!valid(epoch))return false;
      try{
        const r=await api.request('/api/workspace/tasks/'+current.id+'/analysis/simulation/original-control');
        if(!valid(epoch)||!r.original||!enterOriginalControl(r.original))return false;
        simulationEpoch++;planSupported=true;clearCredit();paintPlan();return true;
      }catch{return false;}
    }
    function openTaskAfterRetirement(){if(current&&valid(ticket)&&simulationState?.retireOnly&&!simulationState.controlPending)open(current,{review:reviewOnly});}
    async function pollSimulation(ctx){
      for(let n=0;n<1000&&ctx.active();n++){
        const prior=simulationState.supervision?{version:simulationState.supervision.version,status:simulationState.status,retireOnly:!!simulationState.retireOnly}:null;
        let r;
        if(simulationState.retireOnly){if(!await originalStatus(ctx))return;r={state:simulationState.status};}
        else{
          try{r=await api.request(ctx.base+'/'+simulationState.runId+'/events?after='+(simulationState.after||0));}
          catch(e){if(!ctx.active())return;if(plan?.multiResourceSimulation?.supervisionAvailable&&[404,409,503].includes(e?.status)){if(!await originalStatus(ctx))return;r={state:simulationState.status};}else throw e;}
          if(!ctx.active())return;
          if(!simulationState.retireOnly)applySimulationResponse(r);
        }
        const live=prior&&simulationState.supervision&&prior.version===simulationState.supervision.version&&prior.status===simulationState.status&&prior.retireOnly===!!simulationState.retireOnly&&stateLiveUpdate();
        if(!live)paintPlan();
        if((simulationState.retireOnly||(simulationState.after||0)>=r.latestSequence)&&['completed','interrupted','failed','blocked','paused','stopped','awaiting-recovery','cancelled'].includes(r.state))return;
        await new Promise(r=>setTimeout(r,120));
      }
      if(ctx.active()){simulationState.status='error';paintPlan();}
    }
    function stateLiveUpdate(){
      const spec=simulationState?.retireOnly?{supervisionAvailable:true,nodes:[]}:plan?.multiResourceSimulation;
      return !!spec?.supervisionAvailable&&window.QovarkMultiResourceSimulation?.updateLive?.(panel.querySelector('.qa-plan'),spec,simulationState,displayLanguage(plan))===true;
    }
    async function runSimulation(){
      if(simulationState?.retireOnly&&simulationState.runId&&current&&valid(ticket)&&!simulationState.controlPending){
        const ctx=simulationContext();
        try{if(await originalStatus(ctx)){paintPlan();await pollSimulation(ctx);}}catch{if(ctx.active()){simulationState.status='error';paintPlan();}}
        return;
      }
      const sim=plan?.multiResourceSimulation;
      if(!sim||sim.blocked||planLoading||planScopeStale||planError||!current||!valid(ticket)||pending||simulationState?.controlPending||['queued','running','pausing','stopping'].includes(simulationState?.status))return;
      const ctx=simulationContext(),previous=simulationState?.snapshot===ctx.snapshot?simulationState:null;
      const requestId=previous?.requestId||crypto.randomUUID(),supervised=sim.supervisionAvailable===true;
      // Reconnect to the same immutable request/run ID. A lost response is
      // never treated as consent to resume or switch resources.
      if(supervised&&previous?.runId){
        simulationState={...previous,status:'queued',actionError:false,controlPending:false};paintPlan();
        try{
          let r;
          try{r=await api.request(ctx.base+'/'+previous.runId+'/events?after='+(previous.after||0));}
          catch(e){if(ctx.active()&&[404,409,503].includes(e?.status)&&await originalStatus(ctx)){paintPlan();await pollSimulation(ctx);return;}throw e;}
          if(!ctx.active())return;applySimulationResponse(r);
          if(r.supervision&&['queued','running','pausing','stopping','failing','resuming'].includes(r.supervision.phase)){
            const command={action:'recover-connection',version:r.supervision.version,commandId:crypto.randomUUID()};
            const recovered=await api.request(ctx.base+'/'+previous.runId+'/control',{method:'POST',body:JSON.stringify({...simulationParams(),command})});
            if(!ctx.active())return;applySimulationResponse(recovered);
          }
          paintPlan();await pollSimulation(ctx);
        }catch{if(ctx.active()){simulationState.status='error';paintPlan();}}
        return;
      }
      simulationState={snapshot:ctx.snapshot,requestId,status:'queued',statuses:{},after:0,report:previous?.report||'',stats:null,startMode:previous?.startMode||supervisionMode};paintPlan();
      try{
        const started=await api.request(ctx.base,{method:'POST',body:JSON.stringify({requestId,...simulationParams(),...(supervised?{supervisionMode:simulationState.startMode}:{})})});
        if(!ctx.active())return;
        if(started.mode!=='fictional-simulation'||typeof started.runId!=='string')throw Error('Simulation unavailable.');
        simulationState.runId=started.runId;await pollSimulation(ctx);
      }catch{if(ctx.active()){simulationState.status='error';paintPlan();}}
    }
    function changeSupervisionMode(next){
      if(!plan?.multiResourceSimulation?.supervisionAvailable||!['monitor','assisted','automatic'].includes(next)||next===(simulationState?.supervision?.mode||supervisionMode))return;
      if(!simulationState){supervisionMode=next;paintPlan();return;}
      if(simulationState.supervision)simulationControl('set-mode',{mode:next});
    }
    async function simulationControl(action,extra={}){
      const retreat=['stop','cancel-warning','cancel-confirm'].includes(action);
      if(!simulationState?.runId||!simulationState.supervision||simulationState.controlPending||simulationState.status==='error'||!current||!valid(ticket)||
        (!retreat&&(simulationState.retireOnly||!plan?.multiResourceSimulation?.supervisionAvailable||planScopeStale||planLoading)))return;
      const ctx=simulationContext(),command={action,version:simulationState.supervision.version,commandId:crypto.randomUUID(),...extra};
      simulationState.controlPending=true;simulationState.actionError=false;paintPlan();
      try{
        const r=await api.request(ctx.base+'/'+simulationState.runId+'/control',{method:'POST',body:JSON.stringify({...retreat?{simulationSnapshot:simulationState.snapshot}:simulationParams(),command})});
        if(!ctx.active())return;simulationState.controlPending=false;if(simulationState.retireOnly)enterOriginalControl(r);else applySimulationResponse(r);paintPlan();await pollSimulation(ctx);
      }catch{
        if(ctx.active()){
         // A rejection or lost response cannot imply that a switch occurred.
         // Reconnect will observe server truth without replaying the command.
         simulationState.controlPending=false;simulationState.actionError=true;simulationState.status='error';paintPlan();
        }
      }
    }
    async function changePreference(next){
      if(supervisionLocked()||!recommendationSupported||!['automatic','fast','balanced','precision'].includes(next)||next===processingPreference||pending||planLoading||!valid(ticket))return;
      const epoch=ticket;processingPreference=next;clearCredit();await refreshPlan();
      if(valid(epoch)&&processingPreference===next&&!pending)panel.querySelector('[data-preference='+next+']')?.focus({preventScroll:true});
    }
    function localizeShell(){
      if(!planSupported||!plan)return;
      const sw=displayLanguage(plan)==='sw';
      panel.querySelector('h1').textContent=sw?'Uchambuzi wa kina':'Deep Analysis';
      panel.querySelector('#qa-brief-heading').textContent=sw?'Wigo uliothibitishwa':'Confirmed scope';
      panel.querySelector('.qa-support h3').textContent=sw?'Faili za ushahidi zilizothibitishwa':'Verified supporting files';
      const terms=[...panel.querySelectorAll('.qa-brief dt')];
      const dictionary={'Category':'Aina ya kazi','Objective':'Lengo','Requirements':'Mahitaji','Expected output':'Matokeo yanayotarajiwa','Supporting file notes':'Maelezo ya faili'};
      for(const term of terms){const label=term.dataset.scopeLabel||term.textContent;term.textContent=sw?(dictionary[label]||label):label;}
      const outputTerm=terms.find(term=>term.dataset.scopeLabel==='Expected output');
      if(outputTerm?.nextElementSibling&&plan.format==='txt'&&/^plain text report(?:\s*\(txt\))?$/i.test(String(plan.output).trim()))
        outputTerm.nextElementSibling.textContent=sw?'Ripoti ya maandishi (TXT)':current.scope_brief.output;
      const back=panel.querySelector('[data-back]'),standalone=window.isQovarkStandaloneAnalysis?.(current);
      back.textContent=sw?(standalone?'← Uchambuzi wa kina':'← Mazungumzo'):(standalone?'← Deep Analysis':'← Fast Chat');
      const noFiles=panel.querySelector('.qa-support li[data-empty-files]');if(noFiles)noFiles.textContent=sw?'Hakuna faili zilizothibitishwa':'No verified files';
      const add=panel.querySelector('.workspace-upload > button span');if(add)add.textContent=sw?'Ongeza faili za ushahidi':'Add supporting files';
      if(!plan.existing&&plan.credit?.kind==='simulated'&&Number.isSafeInteger(plan.credit.units)){
        const units=plan.credit.units;
        confirmation.querySelector('legend').textContent=sw?'Thibitisha salio la majaribio':'Confirm simulated credits';
        confirmation.querySelector('[data-credit-label]').textContent=sw?'Hifadhi salio '+units+' la majaribio kwa uchambuzi huu':'Reserve '+units+' simulated credit'+(units===1?'':'s')+' for this analysis';
      }
    }
    function setPlan(next){
      if(simulationState&&next.multiResourceSimulation?.snapshot!==simulationState.snapshot){simulationEpoch++;simulationState=null;}
      const ext=next.multiResourceSimulation,original=next.originalSupervisedRun;
      if(original&&(!ext||ext.snapshot!==original.snapshot)){simulationEpoch++;enterOriginalControl(original);}
      if(!simulationState&&ext?.supervisionAvailable&&/^[a-f0-9]{64}$/.test(ext.existingRunId||'')){
        simulationState={snapshot:ext.snapshot,runId:ext.existingRunId,requestId:crypto.randomUUID(),status:'error',reconnectExisting:true,statuses:{},after:0,report:'',stats:null};
      }
      plan=next;if(next.resourceRecommendation?.mode==='recommendation-only')recommendationSupported=true;localizeShell();
      const brief=current?.scope_brief;
      planScopeStale=!next.existing&&((Number.isSafeInteger(current?.revision)&&next.revision!==current.revision)||
        (brief&&[next.objective,next.requirements,next.output,next.filesNote,next.category].some((v,i)=>v!==[brief.objective,brief.requirements,brief.output,brief.files,brief.category][i])));
      if(planScopeStale)planError=window.QovarkExecutionPlan?.copy(displayLanguage(next)).scopeChanged||'The confirmed scope changed. Reopen Deep Analysis.';
      if(!next.existing){
        canProcess=Boolean(api.processing&&next.processing==='simulated');
        // Existing selective mode and pilot restrictions remain in force.
      }
    }
    async function descriptors(){
      const files=Array.from(form.elements.files.files);
      if(preparedFiles&&preparedFiles.files.length===files.length&&files.every((f,i)=>f===preparedFiles.files[i]))return preparedFiles.values;
      const values=[];
      for(const file of files){
        const bytes=await file.arrayBuffer();
        if(bytes.byteLength!==file.size||!bytes.byteLength)throw Error('Unreadable file.');
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        values.push({name:file.name,type:file.type||'application/octet-stream',size:file.size,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')});
      }
      preparedFiles={files,values};
      return values;
    }
    async function refreshPlan({beforeSubmit=false}={}){
      if(!planSupported||!current||!valid(ticket)||pending||loaded!==true)return false;
      if(uploadStatus.ready?.()===false)return false;
      const epoch=ticket,seq=++planEpoch,old=plan?.fingerprint,oldRecommendation=plan?.resourceRecommendation?.fingerprint,wasConfirmed=form.elements.credit.checked;
      planLoading=true;planError='';planNotice='';paintPlan();applyQuota();
      try{
        const files=await descriptors();
        if(!valid(epoch)||seq!==planEpoch)return false;
        const result=await api.request('/api/workspace/tasks/'+current.id+'/analysis/plan',{method:'POST',body:JSON.stringify({files,...(recommendationSupported?{processingPreference}:{})})});
        if(!valid(epoch)||seq!==planEpoch)return false;
        const next=result.executionPlan;
        if(next?.version!==1||!next.fingerprint)throw Error('Missing plan.');
        if(recommendationSupported&&next.resourceRecommendation?.preference!==processingPreference)throw Error('Resource recommendation changed.');
        if(next.existing){
          // Ambiguous response / repeated submission: recover the existing job,
          // not another reservation or another submit.
          await open(current,{review:reviewOnly});return false;
        }
        setPlan(next);
        const changed=old!==next.fingerprint||(recommendationSupported&&oldRecommendation!==next.resourceRecommendation?.fingerprint);
        if(changed||!next.canSubmit||planScopeStale)clearCredit();
        if(beforeSubmit&&changed){planNotice=window.QovarkExecutionPlan.copy(displayLanguage(plan)).refreshNeeded;return false;}
        return !planScopeStale&&next.canSubmit&&(!beforeSubmit||!wasConfirmed||form.elements.credit.checked);
      }catch(error){
        if(valid(epoch)&&seq===planEpoch){
          planError=window.QovarkExecutionPlan?.copy(displayLanguage(plan)).refreshNeeded||'Execution plan unavailable. Refresh before confirming.';
          clearCredit();
          await discoverOriginal(epoch);
        }return false;
      }finally{
        if(valid(epoch)&&seq===planEpoch){planLoading=false;paintPlan();applyQuota();}
      }
    }
    // Every new upload/removal invalidates the reviewed preview, even when
    // names and byte counts are identical. Match the actual bytes on submit.
    form.elements.files.addEventListener?.('change',()=>{
      if(!planSupported)return;
      planEpoch++;planLoading=false;preparedFiles=null;planNotice='';planError=window.QovarkExecutionPlan.copy(displayLanguage(plan)).refreshNeeded;
      clearCredit();paintPlan();applyQuota();
    });
    let current, owner, ticket = 0, pending = false, loaded = false, reviewOnly=false, canProcess=false, pilot=false, submissionId=null,quotaBlocked=false,productionBeta=false,baseNotice="";

    function valid(epoch) {
      return epoch === ticket && owner && api.uid() === owner && current;
    }

    function close() {
      ticket++;
      owner = current = null;
      pending = loaded = canProcess = pilot = false;selectiveEvidence=false;
      if(planSupported){
        const host=panel.querySelector('.qa-plan');host.hidden=true;delete host.dataset.resourceOpen;host.replaceChildren();
        panel.querySelector('h1').textContent='Deep Analysis';panel.querySelector('#qa-brief-heading').textContent='Confirmed scope';
        panel.querySelector('.qa-support h3').textContent='Verified supporting files';
        const add=panel.querySelector('.workspace-upload > button span');if(add)add.textContent='Add supporting files';
      }
      planEpoch++;simulationEpoch++;simulationState=null;supervisionMode='monitor';planSupported=false;recommendationSupported=false;processingPreference='automatic';plan=null;planLoading=false;planError='';planNotice='';planScopeStale=false;preparedFiles=null;
      submissionId=null;quotaBlocked=productionBeta=false;baseNotice="";usageButton.hidden=true;form.elements.credit.disabled=false;
      page.classList.remove('active');
      form.reset();
      form.elements.credit.required = false;
      panel.querySelector('dl').replaceChildren();
      panel.querySelector('ul').replaceChildren();
      status.textContent = '';
    }

    function showPages(analysis) {
      if (!analysis.document_id) {
        status.textContent = 'The draft was removed from Pages.';
        submit.disabled = true;
        return;
      }
      api.pages(current,analysis);
    }

    async function open(task, {review=false}={}) {
      if (!api.uid() || !task.scope_brief) return;
      close();
      reviewOnly=review;
      current = task;
      panel.querySelector('[data-back]').textContent = window.isQovarkStandaloneAnalysis?.(task) ? '← Deep Analysis' : '← Fast Chat';
      owner = api.uid();
      const epoch = ticket;
      // Scope/PIN navigation authorizes the existing page before presenting its task content.
      return api.open(async () => {
        if (!valid(epoch)) return;
        page.scrollTop = panel.scrollTop = 0;
        await loadTask(task, epoch, review);
      }, task);
    }

    async function loadTask(task, epoch, review) {
      const details = panel.querySelector('dl');
      for (const [label,value] of [
        ['Category',task.category],['Objective',task.scope_brief.objective],
        ['Requirements',task.scope_brief.requirements],['Expected output',task.scope_brief.output],
        ['Supporting file notes',task.scope_brief.files]
      ]) {
        if (!value) continue;
        const term = document.createElement('dt');
        const definition = document.createElement('dd');
        term.setAttribute?.('data-scope-label',label);term.textContent = label;
        definition.setAttribute?.('data-qovark-user-content','');definition.textContent = value;
        details.append(term,definition);
      }
      confirmation.hidden = true;
      form.elements.files.disabled = true;
      form.elements.files.parentElement.hidden = true;
      submit.disabled = true;
      submit.hidden = true;
      submit.textContent = 'Submit for Deep Analysis';
      status.textContent = 'Loading supporting files…';
      try {
        await api.quota?.refresh();if(!valid(epoch))return;
        const result = await api.request('/api/workspace/tasks/'+task.id+'/analysis');
        if (!valid(epoch)) return;
        selectiveEvidence=result.selectiveEvidence===true;effectiveLimits=result.limits||{};confirmedSourceSizes=Array.isArray(result.fileSizes)?result.fileSizes.map(size=>({size})):Array.from(result.files||[],()=>({size:null}));
        const list = panel.querySelector('ul');
        // Keep descriptive notes, but don't list the same verified names twice.
        const notes=task.scope_brief.files?.trim();
        if(notes && notes===result.files?.join('\n')){
          details.lastElementChild.remove();
          details.lastElementChild.remove();
        }
        for (const file of result.files?.length ? result.files : ['No verified files']) {
          const item = document.createElement('li');
          item.textContent = file;
          if(result.files?.length)item.setAttribute?.('data-qovark-user-content','');else item.setAttribute?.('data-empty-files','true');
          list.append(item);
        }
        status.textContent = '';
        const stored=Array.isArray(result.analysis)?result.analysis[0]:result.analysis;
        if (stored) {
          submit.hidden = false;
          submit.textContent = 'Open draft in Pages';
          submit.disabled = false;
          loaded = stored;
          form.elements.files.parentElement.hidden = true;
        } else {
          loaded = true;
          // Only the authenticated task endpoint can authorize a wallet pilot.
          productionBeta=result.creditMode==='production-beta';
          pilot=['pilot','production-beta'].includes(result.creditMode) && result.processingAllowed===true && result.creditUnits===1;
          canProcess=pilot || (api.processing && result.processingAllowed!==false && !['pilot','production-beta'].includes(result.creditMode));
          confirmation.querySelector('legend').textContent=productionBeta?'Confirm analysis credit':pilot?'Confirm limited test credit':'Confirm simulated credits';
          confirmation.querySelector('[data-credit-label]').textContent=productionBeta?'Reserve 1 analysis credit on submission':pilot?'Reserve 1 QOVARK credit for this one-report test':'Reserve 1 simulated credit for this analysis';
          form.elements.files.parentElement.hidden = review || !canProcess || pilot || selectiveEvidence;
          form.elements.files.disabled = review || !canProcess || pilot || selectiveEvidence;
          submit.hidden = review;
          if(!canProcess)submit.textContent='Analysis unavailable';
          if (!canProcess) status.textContent = 'New analysis is unavailable. You can still review the confirmed scope.';
          else if (review) status.textContent = 'No saved analysis is available.';
          else if(selectiveEvidence)status.textContent='Only the selected evidence and its necessary context will be used. Original documents remain intact.';
          else if(productionBeta) status.textContent='Limited beta: use a confirmed TXT or CSV with a plain-text inventory or evidence scope. One credit is reserved before analysis.';
          else if(pilot) status.textContent='Limited one-report test: use a confirmed TXT or CSV. One internal credit is reserved before analysis.';
          baseNotice=status.textContent;submit.disabled = !canProcess || review;
          applyQuota();
        }
        if(result.executionPlan){
          planSupported=true;setPlan(result.executionPlan);paintPlan();applyQuota();
          if(stored&&displayLanguage(plan)==='sw')submit.textContent='Fungua rasimu katika Pages';

        }
      } catch(error) {
        if (!valid(epoch)) return;
        status.textContent = error.message || 'Could not load this task.';
        if(await discoverOriginal(epoch)){submit.hidden=true;submit.disabled=true;return;}
        submit.hidden = false;
        submit.textContent = 'Retry';
        submit.disabled = false;
      }
    }

    function applyQuota(){
      if(!current||pending||loaded!==true||reviewOnly)return;
      const blocked=api.quota?.blocked('analysis')===true,wasBlocked=quotaBlocked;quotaBlocked=blocked;
      if(wasBlocked&&!blocked&&!canProcess){open(current,{review:reviewOnly});return;}
      usageButton.hidden=!blocked&&!productionBeta;
      form.elements.credit.disabled=blocked;
      const confirmedIssue=!pilot&&window.QovarkInputLimits?.deepFileIssue(confirmedSourceSizes,{...effectiveLimits,allowUnknown:true});
      const intakeBlocked=!pilot&&(Boolean(confirmedIssue)||uploadStatus.ready?.()===false);
      if(planSupported&&blocked&&!wasBlocked)clearCredit();
      submit.disabled=!canProcess||blocked||intakeBlocked||planBlocks()||supervisionLocked();
      submit.textContent=!canProcess||blocked?'Analysis unavailable':intakeBlocked?'Check supporting files':planBlocks()?'Review execution plan':confirmation.hidden?'Submit for Deep Analysis':'Confirm and submit';
      if(planSupported&&displayLanguage(plan)==='sw')submit.textContent=!canProcess||blocked?'Uchambuzi haupatikani':intakeBlocked?'Hakiki faili za ushahidi':planBlocks()?'Hakiki mpango wa uchambuzi':confirmation.hidden?'Wasilisha kwa uchambuzi':'Thibitisha na uwasilishe';
      status.textContent=blocked?api.quota.reason('analysis'):intakeBlocked?(confirmedIssue||uploadStatus.issue?.()||'Preparing files…'):baseNotice;
      if(plan?.multiResourceSimulation?.supervisionAvailable||simulationState?.retireOnly){
        const locked=supervisionLocked();
        form.elements.files.disabled=locked||reviewOnly||!canProcess||pilot||selectiveEvidence;
        if(locked){clearCredit();status.textContent=displayLanguage(plan)==='sw'?'Kamilisha au ghairi jaribio la usimamizi kwanza.':'Finish or cancel the supervised simulation first.';}
      }
      if(planSupported&&displayLanguage(plan)==='sw'&&!blocked&&!intakeBlocked&&!supervisionLocked()){
        if(!canProcess)status.textContent='Uchambuzi mpya haupatikani. Unaweza kuhakiki wigo.';
        else if(selectiveEvidence)status.textContent='Ushahidi uliochaguliwa na muktadha muhimu pekee vitatumika. Faili asili zitahifadhiwa.';
      }
    }
    document.addEventListener?.('qovark:ui-language-changed',()=>{
      if(!planSupported||!plan||!current||!valid(ticket))return;
      localizeShell();paintPlan();applyQuota();
      if(loaded&&loaded!==true)submit.textContent=displayLanguage(plan)==='sw'?'Fungua rasimu katika Pages':'Open draft in Pages';
    });
    api.quota?.subscribe(applyQuota);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!valid(ticket) || pending) return;
      if (!loaded) return open(current,{review:reviewOnly});
      if (loaded !== true) return showPages(loaded);
      if (reviewOnly || !canProcess || supervisionLocked()) return;
      if(api.quota?.blocked('analysis')){api.quota.open();applyQuota();return;}
      if(!pilot&&(window.QovarkInputLimits?.deepFileIssue(confirmedSourceSizes,{...effectiveLimits,allowUnknown:true})||uploadStatus.ready?.()===false)){applyQuota();return;}
      if(planSupported){
        const confirmationEpoch=ticket;
        if(planBlocks()||!await refreshPlan({beforeSubmit:true}))return;
        if(!valid(confirmationEpoch)||pending||loaded!==true||planBlocks()||api.quota?.blocked('analysis'))return;
      }
      if (confirmation.hidden) {
        confirmation.hidden = false;
        submit.textContent = planSupported&&displayLanguage(plan)==='sw'?'Thibitisha na uwasilishe':'Confirm and submit';
        form.elements.credit.required = true;
        form.elements.credit.focus();
        return;
      }
      if (!form.elements.credit.checked) return;
      const epoch = ticket;
      const body = new FormData(form);
      body.delete('credit');
      if (!form.elements.files.files.length) body.delete('files');
      body.set('creditConfirmed','true');
      if(planSupported)body.set('executionPlanFingerprint',plan.fingerprint);
      submissionId ||= crypto.randomUUID();
      body.set('requestId',submissionId);
      pending = submit.disabled = form.elements.files.disabled = true;
      status.textContent = 'Submitting…';
      uploadStatus('Uploading selected files…');
      try {
        const {analysis} = await api.request('/api/workspace/tasks/'+current.id+'/analysis',{method:'POST',body});
        if (!valid(epoch)) return;
        loaded = analysis;
        window.dispatchEvent(new Event('qovark-task-saved'));
        status.textContent = '';
        confirmation.hidden = true;
        form.elements.credit.required = false;
        submit.textContent = 'Open draft in Pages';
        showPages(analysis);
      } catch (error) {
        if (valid(epoch)) {
          status.textContent = error.message || 'Could not confirm submission. Retry to check the saved job.';
          uploadStatus('Upload could not be confirmed. Files are still selected.');
          if(planSupported){
            clearCredit();
            if(error.code==='EXECUTION_PLAN_DUPLICATE_EVIDENCE'&&error.payload?.executionPlan?.version===1){
              planError='';planNotice='';setPlan(error.payload.executionPlan);paintPlan();
            }else{
              planError=window.QovarkExecutionPlan.copy(displayLanguage(plan)).refreshNeeded;paintPlan();
            }
          }
        }
      } finally {
        if (valid(epoch)) {
          pending = false;
          submit.disabled = loaded !== true && !loaded.document_id;
          form.elements.files.disabled = pilot || selectiveEvidence || loaded !== true;
          api.quota?.refresh(true);applyQuota();
        }
      }
    };
    return {open,close,taskId:()=>current?.id};
  };
})();

