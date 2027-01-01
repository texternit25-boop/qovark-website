// Bounded, tab-local recovery for explicitly edited, unprotected report drafts.
// This is never a source of authorization: the server still checks ownership,
// revision and the idempotency key before creating a new version.
(function (root) {
  const prefix='qovark_manual_recovery_v1:';
  const bytes=value=>new TextEncoder().encode(value).length;
  const validId=value=>typeof value==='string'&&value.length>0&&value.length<=128;
  const validVersion=value=>Number.isSafeInteger(value)&&value>0&&value<=2147483647;
  const fingerprint=value=>{
    const s=String(value);let a=2166136261,b=5381;
    for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}
    return s.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);
  };
  function create(storage) {
    const ownerPrefix=owner=>prefix+encodeURIComponent(owner)+':';
    const key=(owner,task,version)=>ownerPrefix(owner)+encodeURIComponent(task)+':'+version;
    function keys(owner) {
      if(!storage||!validId(owner))return [];
      const found=[];
      try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(ownerPrefix(owner)))found.push(k);}}catch{}
      return found;
    }
    function decode(k,owner,task) {
      try{
        const v=JSON.parse(storage.getItem(k));
        if(!v||v.owner!==owner||v.task!==task||!validVersion(v.version)||
          k!==key(owner,task,v.version)||typeof v.content!=='string'||bytes(v.content)>320000||
          typeof v.baseHash!=='string'||!Number.isFinite(v.at))return null;
        return v;
      }catch{return null;}
    }
    function read(owner,task,version) {
      if(!storage||!validId(owner)||!validId(task)||!validVersion(version))return null;
      return decode(key(owner,task,version),owner,task);
    }
    function list(owner,task) {
      if(!validId(owner)||!validId(task))return [];
      return keys(owner).map(k=>decode(k,owner,task)).filter(Boolean).sort((a,b)=>b.at-a.at);
    }
    function all(owner) {
      return keys(owner).map(k=>{
        try{const v=JSON.parse(storage.getItem(k));return validId(v?.task)?decode(k,owner,v.task):null;}catch{return null;}
      }).filter(Boolean);
    }
    function write(v) {
      if(!storage||!validId(v?.owner)||!validId(v?.task)||!validVersion(v.version)||
        typeof v.content!=='string'||bytes(v.content)>320000||typeof v.baseHash!=='string')return false;
      try{
        const k=key(v.owner,v.task,v.version);
        // Never evict a different unsaved edit to make room.
        if(storage.getItem(k)===null&&keys(v.owner).length>=4)return false;
        storage.setItem(k,JSON.stringify({...v,at:Date.now()}));return true;
      }catch{return false;}
    }
    function remove(owner,task,version) {
      if(!storage||!validId(owner)||!validId(task)||!validVersion(version))return;
      try{storage.removeItem(key(owner,task,version));}catch{}
    }
    function removeMatching(owner,task,version,content,requestId) {
      const v=read(owner,task,version);
      if(v&&v.content===content&&v.requestId===requestId)remove(owner,task,version);
    }
    function clearOwner(owner) {for(const k of keys(owner)){try{storage.removeItem(k);}catch{}}}
    return {read,list,all,write,remove,removeMatching,clearOwner};
  }
  const api={create,fingerprint};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.QovarkDraftRecovery=api;
})(typeof window==='undefined'?null:window);

if(typeof window!=='undefined') (function () {
  // Presentation only: retain the server's credit-release and retry statements.
  function reportProgressLabel(snapshot) {
    const message=String(snapshot.message || '');
    if(message==='Local beta analysis stopped without a complete report. Reserved credit released; no automatic retry.')
      return 'Analysis stopped before a complete report was ready. Reserved credit released; no automatic retry.';
    return message || String(snapshot.stage || '').replaceAll('_',' ');
  }

  window.mountWorkspaceReports = function (api) {
    const pages=document.getElementById('pagesView');
    const root=document.getElementById('reportReaderModal');
    const get=selector=>root.querySelector(selector);
    const article=get('#readerReportContent');
    const actions=get('.report-reader-actions');
    const readerScroll=get('.report-reader-scroll');
    const actionHome=document.createComment('Original report controls');
    actions.before(actionHome);
    const exportButton=get('#openReportExportModalBtn');
    const copyButton=get('#copyReportBtn');
    const format=get('#reportExportFormat');
    const legacyControls=[...actions.childNodes];
    const legacyPicker=[...exportButton.childNodes];
    const pickerClass=exportButton.className;
    const context=()=>({task_id:state.id,version:state.version,kind:state.kind,title:state.list.task.name});
    function control(label,attribute,icon){
      const button=document.createElement('button');
      button.type='button';
      button.className='page-action-btn';
      button.setAttribute(attribute,'');
      if(icon) button.innerHTML='<i class="fa-solid fa-'+icon+'" aria-hidden="true"></i>';
      button.append(label);
      return button;
    }
    const reviseButton=control('Revise','data-revise');
    const editButton=control('Edit draft','data-manual-edit');
    const approveButton=control('Approve Final Report','data-approve');
    approveButton.classList.add('accent');
    const readButton=control('Read Aloud','data-read','volume-high');
    const more=control('','data-more','ellipsis');
    more.setAttribute('aria-label','More report actions');
    more.title='More report actions';
    const tools=document.createElement('div');
    tools.id='taskReportTools';
    tools.setAttribute('role','group');
    tools.setAttribute('aria-label','Report tools');
    more.setAttribute('aria-controls',tools.id);
    function expandTools(open){
      more.setAttribute('aria-expanded',String(open));
      tools.hidden=!open;
    }
    more.onclick=()=>expandTools(tools.hidden);
    tools.append(readButton);
    if(api.texter){
      const check=control(api.processing ? 'Smart Recheck' : 'Saved checks','data-texter','list-check');
      check.onclick=()=>{if(reading()&&state.report)api.texter.open(context());};
      tools.append(check);
    }
    tools.addEventListener('click',event=>{
      if(event.target.closest('button')){
        expandTools(false);
        if(tools.contains(document.activeElement)) more.focus();
      }
    });
    root.addEventListener('keydown',event=>{
      if(event.key==='Escape' && reading() && !tools.hidden){
        event.stopPropagation();
        expandTools(false);
        more.focus();
      }
    });
    actions.insertAdjacentHTML('afterend',`<div class="task-review"><form class="tr-revision" hidden>
    <label>Correction instructions<textarea name="correction" required maxlength="10000" rows="4"></textarea></label>
    <div><input name="files" type="file" multiple></div>
    <label class="tr-credit"><input name="credit" type="checkbox" required> Reserve 1 simulated credit for this revision</label>
    <button class="page-action-btn" type="submit">Confirm and start revision</button>
  </form>
  <form class="tr-manual-edit" hidden>
    <label>Correct draft text<textarea name="content" required maxlength="320000" rows="12" spellcheck="true"></textarea></label>
    <p>Save a new version without AI or credits. The original report remains unchanged. Review the correction before approving it.</p>
    <p class="tr-save-status" role="status" aria-live="polite"></p>
    <details class="tr-recovered-copy" hidden>
      <summary></summary><textarea readonly rows="5" aria-label="Previous unsaved edit"></textarea>
      <div class="tr-manual-actions"><button class="page-action-btn" type="button" data-copy-recovered>Copy edit</button>
      <button class="page-action-btn" type="button" data-discard-recovered>Discard local copy</button></div>
    </details>
    <div class="tr-manual-actions"><button class="page-action-btn accent" type="submit">Save as new draft</button><button class="page-action-btn" type="button" data-cancel-edit>Cancel</button></div>
  </form>
  <p role="status" aria-live="polite"></p>
  <progress aria-label="Report preparation" hidden></progress>
</div>`);
    const review=get('.task-review');
    const status=review.querySelector(':scope > [role=status]');
    const meter=review.querySelector('progress');
    // Version-bound approval checks stay in the existing report reader.
    const integrityPanel=document.createElement('section');
    integrityPanel.className='tr-integrity';
    integrityPanel.hidden=true;
    integrityPanel.setAttribute('aria-label','Final approval review');
    review.insertBefore(integrityPanel,status);
    const sw=()=>String(window.QovarkLocalization?.getLanguage?.()||document.documentElement.lang).toLowerCase().startsWith('sw');
    const tr=(en,swText)=>sw()?swText:en;
    function clearIntegrity(){integrityPanel.hidden=true;integrityPanel.replaceChildren();}
    function element(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
    const issueLabel=code=>{
      const k=String(code).split(':')[0];
      const labels={
       missing_requirement:['A required section or item is missing.','Sehemu au kipengele kinachohitajika hakipo.'],
       structured_output:['The requested table is incomplete.','Jedwali lililoombwa halijakamilika.'],
       core_arithmetic:['A core calculation does not balance.','Hesabu muhimu hailingani.'],
       source_figure_conflict:['A figure conflicts with the selected source.','Takwimu inakinzana na chanzo kilichochaguliwa.'],
       source_evidence_conflict:['Selected sources disagree on a figure.','Vyanzo vilivyochaguliwa vinakinzana kuhusu takwimu.'],
       known_conflict:['A known contradiction remains unresolved.','Tofauti iliyobainishwa bado haijatatuliwa.'],
       core_unconfirmed:['A core finding is unconfirmed.','Tokeo muhimu halijathibitishwa.'],
       unmarked_unresolved:['Move the unresolved finding to Needs Review or correct it.','Hamishia tokeo lisilotatuliwa kwenye Yanayohitaji ukaguzi au ulisahihishe.'],
       stale_basis:['The confirmed scope or evidence changed.','Wigo uliothibitishwa au ushahidi umebadilika.'],
       selection_unverified:['The selected sections could not be verified. Reopen Fast Recheck.','Sehemu zilizochaguliwa hazikuweza kuhakikiwa. Fungua tena Fast Recheck.'],
       evidence_unverified:['The original evidence could not be verified.','Ushahidi wa awali haukuweza kuhakikiwa.'],
       missing_evidence:['A required supporting file is missing.','Faili muhimu ya ushahidi haipo.'],
       incomplete_marker:['An unfinished placeholder remains.','Alama ya sehemu ambayo haijakamilika bado ipo.'],
       open_fence:['A code block is not closed.','Kipande cha msimbo hakijafungwa.'],
       empty:['The draft is too short.','Rasimu ni fupi sana.'],
       structure_limit:['The report has too many sections to check safely.','Ripoti ina sehemu nyingi mno kukaguliwa kwa usalama.'],
       scope_limit:['The confirmed requirements exceed the check limit. Shorten the scope.','Mahitaji yaliyothibitishwa yanazidi kikomo cha ukaguzi. Fupisha wigo.'],
       finding_limit:['Too many saved findings to check safely.','Matokeo yaliyohifadhiwa ni mengi mno kukaguliwa kwa usalama.']
      };return (labels[k]||['This item needs review.','Kipengele hiki kinahitaji ukaguzi.'])[sw()?1:0];
    };
    function placeActions(taskReader){
      // Swap the contents of the existing reader toolbar. Keep the original nodes
      // and their listeners for standalone reports, including the Analyst workflow.
      if(taskReader){
        if(actions.classList.contains('task-report-actions'))return;
        actions.classList.replace('report-reader-actions','task-report-actions');
        exportButton.className='page-action-btn';
        exportButton.innerHTML='<i class="fa-solid fa-download" aria-hidden="true"></i><span>Export</span>';
        exportButton.setAttribute('aria-label','Export');
        tools.prepend(copyButton);
        actions.replaceChildren(editButton,reviseButton,exportButton,more,format,tools);
        article.before(actions,review);
      } else {
        actions.classList.replace('task-report-actions','report-reader-actions');
        exportButton.removeAttribute('aria-label');
        exportButton.className=pickerClass;
        exportButton.replaceChildren(...legacyPicker);
        actions.replaceChildren(...legacyControls);
        actionHome.after(actions,review);
      }
    }
    const draftPanel=pages.querySelector('#pagesDeepAnalysisPanel');
    const finalPanel=pages.querySelector('#pagesServiceWorkPanel');
    const archive=document.createElement('details');
    archive.className='report-archive';
    archive.hidden=true;
    archive.innerHTML='<summary>Standalone reports</summary><div class="pages-list"></div>';
    draftPanel.append(archive);
    const heading=pages.querySelector('.service-work-panel-heading');
    const draftHeading=heading.cloneNode(true);
    draftHeading.querySelector('i').className='fa-solid fa-file-lines';
    draftPanel.prepend(draftHeading);
    const labels=[
      ['#pagesDeepTab span','Drafts'],['#pagesServiceTab span','Final Reports'],
      ['.view-subtitle',''],['#pagesServiceWorkContent h2','Final Reports'],
      ['#pagesServiceWorkContent .service-work-eyebrow','APPROVED'],
      ['#pagesServiceWorkContent .service-work-panel-heading p',''],
      ['#pagesServiceWorkEmpty strong','No final reports yet'],
      ['#pagesServiceWorkEmpty span','Approved versions will appear here.'],
      ['#pagesEmptyState h3','No drafts yet'],['#pagesEmptyState p','']
    ].map(([selector,label])=>{const el=pages.querySelector(selector);return {el,label,original:el.textContent};});
    draftHeading.querySelector('h2').textContent='Drafts';
    draftHeading.querySelector('.service-work-eyebrow').textContent='VERSIONS';
    draftHeading.querySelector('p').remove();
    const panelNames=[draftPanel,finalPanel].map(p=>p.getAttribute('aria-label'));
    function mode(enabled) {
      archive.hidden=true;
      archive.lastElementChild.replaceChildren();
      for(const {el,label,original} of labels) el.textContent=enabled?label:original;
      draftPanel.setAttribute('aria-label',enabled?'Drafts':panelNames[0]);
      finalPanel.setAttribute('aria-label',enabled?'Final Reports':panelNames[1]);
      if(enabled) {
        pages.dataset.reportCollection=state.id?'task':'all';
        if(state.id)pages.dataset.reportTask=state.id;
      } else {
        delete pages.dataset.reportTask;
        delete pages.dataset.reportCollection;
      }
    }
    const revision = get('.tr-revision');
    const manual=get('.tr-manual-edit');
    const manualInput=manual.elements.content;
    let manualRequest=null,manualSaving=false,manualContext=null,manualTimer=null,staleCopy=null;
    let recoveryStorage=null;try{recoveryStorage=window.sessionStorage;}catch{}
    const recovery=window.QovarkDraftRecovery.create(recoveryStorage);
    // Protected sections and storage failures use bounded memory only, never
    // persistent browser storage. A new edit cannot evict another unsaved one.
    const memoryDrafts=new Map(),memoryKey=(owner,task,version)=>JSON.stringify([owner,task,version]);
    function removeLocal(owner,task,version){
      recovery.remove(owner,task,version);memoryDrafts.delete(memoryKey(owner,task,version));
    }
    function copiesFor(owner,task,allowDisk){
      const all=allowDisk?recovery.list(owner,task):[];
      for(const v of memoryDrafts.values())if(v.owner===owner&&v.task===task){
        const at=all.findIndex(x=>x.version===v.version);
        if(at>=0)all.splice(at,1);all.push(v);
      }
      return all.sort((a,b)=>b.at-a.at);
    }
    function clearRecovery(owner){
      recovery.clearOwner(owner);
      for(const [k,v] of memoryDrafts)if(v.owner===owner)memoryDrafts.delete(k);
    }
    const manualStatus=manual.querySelector('.tr-save-status');
    const recoveryDetails=manual.querySelector('.tr-recovered-copy');
    const recoveryText=recoveryDetails.querySelector('textarea');
    const mayRecover=()=>{try{return api.canRecoverDraft?.()===true&&state.item?.document?.is_secured!==true;}catch{return false;}};
    const dirty=()=>!!manualContext&&manualInput.value!==manualContext.baseContent;
    function updateManualStatus(localOK=true) {
      if(!manualContext)return;
      const offline=navigator.onLine===false;
      manualStatus.textContent=manualSaving?tr('Saving…','Inahifadhi…'):
        offline?tr('Offline · '+(dirty()?'Unsaved':'Saved'), 'Nje ya mtandao · '+(dirty()?'Haijahifadhiwa':'Imehifadhiwa')):
        dirty()?tr('Unsaved','Haijahifadhiwa'):tr('Saved','Imehifadhiwa');
      if(dirty()&&!localOK)manualStatus.textContent+=' · '+tr('Keep this tab open; local recovery is unavailable.',
        'Acha kichupo hiki wazi; urejeshaji wa ndani haupatikani.');
    }
    function flushManual() {
      if(manualTimer!==null){clearTimeout(manualTimer);manualTimer=null;}
      if(!manualContext||manualContext.owner!==api.uid())return false;
      const c=manualContext;
      if(!dirty()){
        removeLocal(c.owner,c.task,c.version);updateManualStatus();return true;
      }
      const v={owner:c.owner,task:c.task,version:c.version,baseHash:c.baseHash,
        content:manualInput.value,requestId:manualRequest,at:Date.now()};
      const k=memoryKey(c.owner,c.task,c.version);
      if(mayRecover()&&recovery.write(v)){
        memoryDrafts.delete(k);updateManualStatus();return true;
      }
      if(memoryDrafts.has(k)||memoryDrafts.size<4)memoryDrafts.set(k,v);
      updateManualStatus(false);return false;
    }
    function showStaleCopy(copy) {
      staleCopy=copy||null;recoveryDetails.hidden=!copy;recoveryDetails.open=false;
      recoveryText.value=copy?.content||'';
      if(copy){
        recoveryDetails.querySelector('summary').textContent=tr('Earlier unsaved edit from v'+copy.version+' (review before copying)',
          'Marekebisho ya awali yasiyohifadhiwa ya toleo '+copy.version+' (kagua kabla ya kunakili)');
        recoveryText.setAttribute('aria-label',tr('Earlier unsaved edit','Marekebisho ya awali yasiyohifadhiwa'));
      }
    }
    function startManual() {
      manual.querySelector('label').firstChild.textContent=tr('Correct draft text','Rekebisha maandishi ya rasimu');
      manual.querySelector('p:not([role])').textContent=tr(
        'Save a new version without AI or credits. The original report remains unchanged. Review the correction before approving it.',
        'Hifadhi toleo jipya bila AI au salio. Ripoti ya awali haitabadilika. Kagua marekebisho kabla ya kuyaidhinisha.');
      manual.querySelector('button[type=submit]').textContent=tr('Save as new draft','Hifadhi kama rasimu mpya');
      manual.querySelector('[data-cancel-edit]').textContent=tr('Cancel','Ghairi');
      recoveryDetails.querySelector('[data-copy-recovered]').textContent=tr('Copy edit','Nakili marekebisho');
      recoveryDetails.querySelector('[data-discard-recovered]').textContent=tr('Discard local copy','Tupa nakala ya ndani');
      const owner=state.owner,task=state.id,version=Number(state.version),baseContent=state.report.content;
      const k=memoryKey(owner,task,version);
      if(memoryDrafts.size>=4&&!memoryDrafts.has(k)){
        note(tr('Finish or discard an unsaved edit before starting another.',
          'Kamilisha au tupa marekebisho yasiyohifadhiwa kabla ya kuanza mengine.'));return false;
      }
      manualContext={owner,task,version,baseContent,baseHash:window.QovarkDraftRecovery.fingerprint(baseContent)};
      manualRequest=null;manualInput.value=baseContent;showStaleCopy(null);
      const allowed=mayRecover();
      if(!allowed)recovery.clearOwner(owner);
      const copies=copiesFor(owner,task,allowed);
      // A save may have succeeded before its response was lost.
      for(const copy of copies)if(copy.content===baseContent)removeLocal(owner,task,copy.version);
      const available=copiesFor(owner,task,allowed);
      const same=available.find(x=>x.version===version&&x.baseHash===manualContext.baseHash);
      if(same){manualInput.value=same.content;manualRequest=same.requestId||null;}
      const stale=available.find(x=>x.version!==version||x.baseHash!==manualContext.baseHash);
      showStaleCopy(stale);
      updateManualStatus(!memoryDrafts.has(k));
      return true;
    }
    recoveryDetails.querySelector('[data-copy-recovered]').onclick=async()=>{
      if(!staleCopy||manualContext?.owner!==api.uid())return;
      try{await navigator.clipboard.writeText(staleCopy.content);note(tr('Local edit copied.','Marekebisho ya ndani yamenakiliwa.'));}
      catch{recoveryText.focus();recoveryText.select();note(tr('Select and copy the local edit.','Chagua na unakili marekebisho ya ndani.'));}
    };
    recoveryDetails.querySelector('[data-discard-recovered]').onclick=async()=>{
      const copy=staleCopy;
      if(!copy||manualContext?.owner!==api.uid()||!await api.confirm(tr('Discard this local copy? The saved report will not change.',
        'Utupe nakala hii ya ndani? Ripoti iliyohifadhiwa haitabadilika.'),{title:tr('Discard local copy','Tupa nakala ya ndani'),confirmText:tr('Discard','Tupa')}))return;
      if(!manualContext||manualContext.owner!==api.uid()||staleCopy!==copy)return;
      removeLocal(copy.owner,copy.task,copy.version);
      showStaleCopy(copiesFor(copy.owner,copy.task,mayRecover()).find(x=>x.version!==manualContext.version||x.baseHash!==manualContext.baseHash));
    };
    window.addEventListener('pagehide',flushManual);
    window.addEventListener('beforeunload',event=>{
      if(!manual.hidden&&dirty()){flushManual();event.preventDefault();event.returnValue='';}
    });
    window.addEventListener('qovark-workspace-locked',event=>{
      const owner=event.detail?.uid;if(!owner)return;
      // Move only this editor's records into memory before the lock clears
      // browser storage. No protected text remains in sessionStorage.
      if(manualContext?.owner===owner&&dirty()){
        const c=manualContext;
        memoryDrafts.set(memoryKey(owner,c.task,c.version),{owner,task:c.task,version:c.version,
          baseHash:c.baseHash,content:manualInput.value,requestId:manualRequest,at:Date.now()});
      }
      for(const v of recovery.all(owner))if(!v.task.startsWith('standalone-')){
        const k=memoryKey(owner,v.task,v.version);
        if(!memoryDrafts.has(k)||memoryDrafts.get(k).at<v.at)memoryDrafts.set(k,v);
        recovery.remove(owner,v.task,v.version);
      }
      if(manualContext?.owner===owner){
        manualContext=null;if(manualTimer!==null){clearTimeout(manualTimer);manualTimer=null;}
        manual.reset();manual.hidden=true;manualRequest=null;manualSaving=false;showStaleCopy(null);showActions();
      }
    });
    window.addEventListener('qovark-security-scopes-changed',event=>{
      if(event.detail?.uid&&!mayRecover())recovery.clearOwner(event.detail.uid);
    });
    window.addEventListener('online',()=>updateManualStatus());
    window.addEventListener('offline',()=>updateManualStatus());
    const uploadStatus = window.mountWorkspaceUpload(revision.elements.files,'Add supporting files',{
      onState:({ready})=>{const button=revision.querySelector('[type=submit]');if(button&&!revision.hidden&&!submitting)button.disabled=!ready;}
    });
    const time = value => value ? new Date(value).toLocaleString() : '—';
    const state = {id:null,owner:null,kind:'draft',version:null,item:null,report:null,list:null,epoch:0,selection:0};
    let submitting = false, approvePending = false, revisionRequest = null;
    const sessionKey = uid => 'qovarkTaskReport:'+uid;
    const endpoint = () => '/api/workspace/tasks/'+state.id+'/reports';
    const current = epoch => epoch===state.epoch && state.id && state.owner===api.uid();
    const changed = () => window.dispatchEvent(new Event('qovark-task-saved'));

    let refresh=0, openRequest=0, exporting=false;
    const reading=()=>root.classList.contains('task-reader') && root.classList.contains('active');
    function note(text) { status.textContent=text; }
    function resetForms() {
      if(manualContext)flushManual();
      manualContext=null;showStaleCopy(null);
      expandTools(false);
      clearIntegrity();
      meter.hidden=true;
      revision.reset();
      revision.hidden=true;
      manual.reset(); manual.hidden=true; manualRequest=null; manualSaving=false;
      for(const el of manual.elements)el.disabled=false;
      exporting=false;
      revisionRequest=null;
      submitting=approvePending=false;
      for (const input of revision.elements) input.disabled=false;
    }


    function leaveReader() {
      // Smart Recheck keeps its own owner-bound document context when the reader closes.
      state.selection++;
      state.version=state.report=state.item=null;
      resetForms();
      api.stop();
      api.clearReader();
      get('#readerOverviewSource').previousElementSibling.textContent='Source file';
      root.classList.remove('task-reader','active');
      placeActions(false);
      actions.hidden=false;
      article.replaceChildren();
      get('#readerReportTitle').textContent=get('#readerReportMeta').textContent=get('#readerOverviewSource').textContent=get('#readerOverviewCategory').textContent='';
      note('');
      for(const el of actions.querySelectorAll('#copyReportBtn,#downloadReportBtn,#openReportExportModalBtn')) el.disabled=false;
    }

    function close(clearSession=true) {
      openRequest++;
      pages.removeAttribute('aria-busy');
      if (clearSession && state.owner) {
        try { sessionStorage.removeItem(sessionKey(state.owner)); } catch {}
      }
      state.epoch++;
      if(root.classList.contains('task-reader')) leaveReader();
      state.id=state.owner=state.list=null;
      if(pages.dataset.reportCollection) {
        mode(false);
        api.render();
      }
    }

    function approved(version){
      return state.list.approvals.some(item=>String(item.version)===String(version));
    }
    function canApprove(){
      return reading() && state.report && manual.hidden && state.kind==='draft' && state.displayKind==='draft' &&
        !state.item?.approved_at && !approved(state.version);
    }
    function canEdit(){
      const latest=state.list?.versions.filter(item=>item.credit_status==='settled').reduce((max,item)=>Math.max(max,Number(item.version)),0);
      return reading()&&state.report&&state.list?.manualEdit===true&&state.kind==='draft'&&state.displayKind==='draft'&&Number(state.version)===latest&&state.item?.document?.is_secured!==true&&!state.list.versions.some(item=>item.credit_status==='reserved');
    }
    function showActions() {
      const pending=state.list.versions.some(item=>item.credit_status==='reserved');
      actions.hidden=!state.report;
      exportButton.disabled=!state.report||exporting||!manual.hidden;
      editButton.hidden=state.list?.manualEdit!==true||state.kind!=='draft';
      editButton.disabled=!canEdit()||manualSaving||!manual.hidden;
      reviseButton.hidden=!api.processing;
      reviseButton.disabled=pending || !api.processing || !manual.hidden;
      approveButton.disabled=pending||approvePending||!manual.hidden;
      if(canApprove()){
        if(!approveButton.isConnected) reviseButton.after(approveButton);
      } else {
        approveButton.remove();

      }
    }

    function dates(item) {
      return 'Created '+time(item.created_at || item.draft_created_at)+
        ' · Modified '+time(item.document?.updated_at || item.draft_updated_at)+
        (item.approved_at?' · Approved '+time(item.approved_at):'');
    }

    function populate(kind,items,{acrossTasks=false}={}) {
      const final=kind==='final';
      const list=pages.querySelector(final?'#pagesServiceWorkList':'#pagesList');
      const empty=pages.querySelector(final?'#pagesServiceWorkEmpty':'#pagesEmptyState');
      list.replaceChildren();
      list.style.display=items.length?'flex':'none';
      empty.style.display=items.length?'none':'flex';
      const epoch=state.epoch;
      for(const item of items) {
        const interrupted=item.credit_status==='released', pending=item.credit_status==='reserved';
        const card=api.card({title:(acrossTasks?item.task.name+' · ':'')+'Version '+item.version,description:dates(item),
          durationText:final?'Approved':(acrossTasks?item.approved:approved(item.version))?'Approved copy saved':item.revision_origin==='manual'?'Manually corrected draft':'Saved draft',
          outputFormat:item.document?.output_format,etaText:interrupted?'Interrupted':'Processing',
          status:interrupted?'failed':pending?'processing':'ready'});
        const open=card.querySelector('.open-page-btn');
        card.querySelector('.page-card-actions').replaceChildren(open);
        open.onclick=()=>acrossTasks ? openFromAll(item.task,kind,item.version) : select(kind,item,epoch);
        list.append(card);
      }
    }

    let allRequest = 0;
    let backToAll = false;
    function openFromAll(task,kind,version) {
      open(task,kind,version,false,null,true);
    }
    async function openAll(kind='draft') {
      const uid=api.uid(), ticket=++allRequest;
      if (!uid) return;
      return api.open(async()=>{
        if (ticket!==allRequest || uid!==api.uid()) return;
        close();
        backToAll=false;
        mode(true);
        delete pages.dataset.reportTask;
        pages.dataset.reportCollection='all';
        const subtitle=pages.querySelector('.view-subtitle');
        const currentList=()=>uid===api.uid() && ticket===allRequest && pages.dataset.reportCollection==='all';
        subtitle.textContent='Loading reports…';
        populate('draft',[]);
        populate('final',[]);
        pages.setAttribute('aria-busy','true');
        api.pane(kind==='final'?'service':'deep',false);
        try {
          const {tasks=[],trashed=[]}=await api.request('/api/workspace/tasks');
          // Archived task reports remain attached to the archived task; never leak them into standalone Pages.
          const candidates=[...tasks,...trashed].filter(task=>task.scope_confirmed_at || task.draft_count || task.final_count || task.analysis_pending || ['draft','final','analysis'].includes(task.stage));
          const drafts=[], finals=[];
          let unavailable=false;
          for (let start=0; start<candidates.length && currentList(); start+=6) {
            const results=await Promise.allSettled(candidates.slice(start,start+6).map(async task=>({
              listedTask:task, ...await api.request('/api/workspace/tasks/'+task.id+'/reports')
            })));
            for (const result of results) {
              if(result.status==='rejected'){unavailable=true;continue;}
              const {listedTask,versions,approvals}=result.value;
              const task={...result.value.task,category:listedTask.category,chat_id:listedTask.chat_id};
              for (const item of versions) drafts.push({...item,task,approved:approvals.some(report=>report.version===item.version)});
              for (const item of approvals) finals.push({...item,task});
            }
          }
          if (!currentList()) return;
          const timestamp=item=>Date.parse(item.approved_at || item.document?.updated_at || item.created_at || 0);
          // Conversation Pages are a separate collection. Task reports are
          // opened exclusively through their owning task and its workflow.
          populate('draft',drafts.filter(item=>/^analysis_[0-9a-f]{32}$/i.test(item.task.chat_id||'')).sort((a,b)=>timestamp(b)-timestamp(a)),{acrossTasks:true});
          populate('final',finals.filter(item=>/^analysis_[0-9a-f]{32}$/i.test(item.task.chat_id||'')).sort((a,b)=>timestamp(b)-timestamp(a)),{acrossTasks:true});
          if(!unavailable) {
            const taskDocuments=new Set([...drafts,...finals].map(item=>item.document_id).filter(Boolean));
            const earlier=api.standalone().filter(page=>page.id&&!taskDocuments.has(page.id));
            for(const item of earlier){
              const card=api.card(item);
              const button=card.querySelector('.open-page-btn');
              card.querySelector('.page-card-actions').replaceChildren(button);
              button.onclick=()=>api.openStandalone(item);
              archive.lastElementChild.append(card);
            }
            archive.hidden=!earlier.length;archive.open=!!earlier.length;
            if(earlier.length)pages.querySelector('#pagesEmptyState').style.display='none';
          }
          subtitle.textContent=unavailable?'Could not safely separate reports. Reopen Pages to retry.':'Standalone reports · Task reports stay inside each task';
        } catch {
          if(currentList())subtitle.textContent='Reports unavailable. Reopen Pages to retry.';
        } finally {
          if(currentList())pages.removeAttribute('aria-busy');
        }
      });
    }
    function select(kind,item,epoch) {
      api.unlock(()=>{
        if(!current(epoch)||!pages.classList.contains('active')) return;
        state.kind=kind;
        display(item);
      });
    }

    async function load(selection=null,auto=false) {
      if(!pages.dataset.reportTask || !current(state.epoch))return;
      const epoch=state.epoch, request=++refresh, previous=state.selection;
      const result=await api.request(endpoint());
      if (!current(epoch)||refresh!==request) return;
      state.list=result;
      pages.querySelector('.view-subtitle').textContent=result.task.name;
      populate('draft',result.versions);
      populate('final',result.approvals);
      if(reading()) showActions();
      const items=state.kind==='draft'?result.versions:result.approvals;
      const target=items.find(item=>item.version===selection) ||
        (auto && items.find(item=>item.credit_status==='reserved')) ||
        (state.kind==='draft' && items.find(item=>item.credit_status==='settled')) || items[0];
      if(target && previous===state.selection) {
        if(auto) select(state.kind,target,epoch);
        else if(selection && reading()) await display(target);
      }
      const pending=result.versions.find(item=>item.credit_status==='reserved');
      if (pending?.document_id && pending.version!==state.version) api.watch(pending.document_id,result.task.name,pending.version);
    }

    async function display(item) {
      const epoch=state.epoch, selection=++state.selection, kind=state.kind;
      const sameReport=reading()&&state.version===item.version&&state.displayKind===kind;
      const lastPreview=sameReport?state.previewText:'';
      state.previewText=lastPreview;
      state.displayKind=kind;
      state.item=item;
      state.version=item.version;
      state.report=null;
      resetForms();
      api.stop();
      const page={taskReport:true,pane:kind==='final'?'service':'deep',category:state.category,
        title:(kind==='final'?'Final report':'Draft')+' v'+item.version,
        fileName:state.list.task.name,content:lastPreview,status:'processing',output_format:item.document?.output_format};
      function present(report,keepView=false) {
        const scrollTop=readerScroll.scrollTop;
        const view=keepView?{...page,keepOverview:true}:page;
        api.reader(report?{...view,content:report.content,status:'ready',output_format:report.output_format}:view);
        placeActions(true);
        if(keepView)readerScroll.scrollTop=scrollTop;
        get('#readerReportMeta').textContent=dates(item)+(item.revision_origin==='manual'?' · Manual correction':'');
        get('#readerOverviewSource').previousElementSibling.textContent='Task';
        if(item.credit_status==='released')get('#readerOverviewStatus').textContent='Interrupted';
        showActions();
      }
      present(null,sameReport);
      if (item.credit_status && item.credit_status!=='settled') {
        note(item.credit_status==='released'?'Analysis stopped. Any saved partial draft is retained.':'Preparing your report…');
        if(item.credit_status==='reserved'){
          meter.removeAttribute('value');
          meter.hidden=false;
        }
        if(item.document_id)api.watch(item.document_id,state.list.task.name,item.version);
        return;
      }
      note('Opening version '+item.version+'…');
      try {
        const {report}=await api.request(endpoint()+'/'+item.version+'?kind='+kind);
        if (!current(epoch)||selection!==state.selection||!reading()) return;
        state.report=report;
        present(report,true);
        if(state.checkId){
          api.texter?.open?.(context(),state.checkId);
          state.checkId=null;
        }
        note('');
      } catch(error) {
        if(current(epoch)&&selection===state.selection)note(error.message || 'Could not open this version.');
      }
    }

    async function open(task,kind='draft',selection=null,auto=false,checkId=null,fromAll=false) {
      allRequest++;
      const uid=api.uid();
      if(!uid||!task?.id)return;
      const ticket=++openRequest;
      return api.open(async()=>{
        if(ticket!==openRequest||uid!==api.uid())return;
        const sameTask=state.id===task.id && state.owner===uid;
        if(!sameTask)close();
        backToAll=fromAll;
        state.id=task.id;
        state.owner=uid;
        state.kind=kind;
        state.category=task.category || (sameTask ? state.category : null);
        state.checkId=checkId;
        const epoch=state.epoch;
        try { sessionStorage.setItem(sessionKey(uid),task.id); } catch {}
        mode(true);
        const subtitle=pages.querySelector('.view-subtitle');
        const title=task.name||state.list?.task.name;
        subtitle.textContent=sameTask&&title?title:[title,'Loading reports…'].filter(Boolean).join(' · ');
        if(!sameTask){
          draftPanel.scrollTop=finalPanel.scrollTop=0;
          populate('draft',[]);
          populate('final',[]);
        }
        pages.setAttribute('aria-busy','true');
        api.pane(kind==='final'?'service':'deep',false);
        const request=openRequest;
        try { await load(selection,auto || !!selection); }
        catch(error) { if(current(epoch)&&request===openRequest)subtitle.textContent=[title,error.message||'Could not load reports.'].filter(Boolean).join(' · '); }
        finally { if(request===openRequest)pages.removeAttribute('aria-busy'); }
      });
    }

    function onProgress(event) {
      const {uid,id,snapshot}=event.detail || {};
      if (uid!==api.uid() || uid!==state.owner || !state.list) return;
      const item=state.list.versions.find(version=>version.document_id===id);
      if (!item) return;
      const active=reading() && state.kind==='draft' && item.version===state.version;
      if (active && !state.report) {
        if(snapshot.status==='failed'&&/^BETA_/.test(String(snapshot.lastSafeErrorCode||''))){state.previewText='';article.replaceChildren();}
        else if (snapshot.draftSnapshot){
          state.previewText=snapshot.draftSnapshot;
          article.innerHTML=api.markdown(snapshot.draftSnapshot);
        }
        const total=Number(snapshot.totalUnits), complete=Number(snapshot.completedUnits);
        if(total>0 && snapshot.completedUnits!=null){
          meter.max=total;
          meter.value=Math.min(total,Math.max(0,complete));
        } else meter.removeAttribute('value');
        meter.hidden=snapshot.status==='completed'||snapshot.status==='failed'||item.credit_status==='released';
        note(reportProgressLabel(snapshot));
      }
      if (item.credit_status==='reserved' && ['completed','failed'].includes(snapshot.status)) {
        const epoch=state.epoch;
        item.credit_status=snapshot.status==='completed'?'settled':'released';
        changed();
        load(active?state.version:null).catch(error=>{if(current(epoch))note(error.message || 'Could not refresh saved versions.');});
      }
    }

    editButton.onclick=()=>{
      if(!canEdit()||manualSaving||submitting||approvePending)return;
      expandTools(false); revision.hidden=true;clearIntegrity();
      if(!startManual())return;
      manual.hidden=false; showActions(); manualInput.focus();
    };
    manual.querySelector('[data-cancel-edit]').onclick=async()=>{
      if(manualSaving)return;
      const c=manualContext;
      if(dirty()&&!await api.confirm(tr('Discard these unsaved changes?','Utupe mabadiliko haya ambayo hayajahifadhiwa?'),
        {title:tr('Discard changes','Tupa mabadiliko'),confirmText:tr('Discard','Tupa')}))return;
      if(c!==manualContext)return;
      if(c)removeLocal(c.owner,c.task,c.version);
      manualContext=null;if(manualTimer!==null){clearTimeout(manualTimer);manualTimer=null;}
      manual.reset(); manual.hidden=true; manualRequest=null; note(''); showActions(); editButton.focus();
    };
    manualInput.oninput=()=>{
      manualRequest=null;updateManualStatus(mayRecover());
      if(manualTimer!==null)clearTimeout(manualTimer);
      manualTimer=setTimeout(flushManual,300);
    };
    manual.onsubmit=async event=>{
      event.preventDefault();
      if(manual.hidden||manualSaving||!current(state.epoch)||!state.report)return;
      if(!canEdit()&&!manualRequest){note('Reopen the latest draft before saving.');return;}
      const content=manualInput.value;
      if(content===state.report.content){note('No changes to save.');return;}
      if(content.trim().length<40||new TextEncoder().encode(content).length>320000){note('Enter at least 40 characters and no more than 320 KB.');return;}
      if(navigator.onLine===false){flushManual();updateManualStatus();return;}
      const epoch=state.epoch, selection=state.selection, number=state.version, c=manualContext;
      manualRequest ||= crypto.randomUUID(); manualSaving=true;
      const requestId=manualRequest;
      flushManual();updateManualStatus();
      for(const el of manual.elements)el.disabled=true;
      note(tr('Saving a new draft…','Inahifadhi rasimu mpya…'));
      try{
        const result=await api.request(endpoint()+'/'+number+'/manual-edit',{method:'POST',body:JSON.stringify({requestId,content})});
        if(!result?.revision?.version)throw Error('Save not confirmed');
        if(c&&c.owner===api.uid()){
          recovery.removeMatching(c.owner,c.task,c.version,content,requestId);
          const k=memoryKey(c.owner,c.task,c.version),v=memoryDrafts.get(k);
          if(v&&v.content===content&&v.requestId===requestId)memoryDrafts.delete(k);
        }
        if(!current(epoch))return;
        manualContext=null;changed();
        if(selection!==state.selection){await load();return;}
        state.kind='draft';
        try{
          await load(result.revision.version);
          if(current(epoch))note(tr('Corrected version '+result.revision.version+' saved. No credits used.',
            'Toleo '+result.revision.version+' limehifadhiwa. Hakuna salio lililotumika.'));
        }catch{
          if(current(epoch))note(tr('Version '+result.revision.version+' was saved. Reopen to refresh.',
            'Toleo '+result.revision.version+' limehifadhiwa. Fungua tena kusasisha.'));
        }
      }catch(error){
        if(current(epoch)&&selection===state.selection){
          flushManual();updateManualStatus();
          note(error.message||tr('Save not confirmed. Retry the same edit.','Uhifadhi haujathibitishwa. Jaribu tena marekebisho hayo.'));
        }
      }finally{
        if(current(epoch)&&selection===state.selection){
          manualSaving=false;for(const el of manual.elements)el.disabled=false;showActions();updateManualStatus();
        }
      }
    };

    reviseButton.onclick=()=>{
      if(!manual.hidden)return;
      expandTools(false);
      revision.hidden=!revision.hidden;
      if(!revision.hidden)revision.elements.correction.focus();
    };
    async function submitApproved(info,reviewed,included,epoch,selection,number){
      if(!current(epoch)||selection!==state.selection||!canApprove()||approvePending)return;
      const confirmed=await api.confirm(
        included.length?tr('Approve this version with the selected unverified findings visibly marked?','Uidhinishe toleo hili pamoja na matokeo yaliyochaguliwa ambayo yatawekewa onyo?'):
          tr('Save version '+number+' as an approved final report?','Hifadhi toleo '+number+' kama ripoti ya mwisho iliyoidhinishwa?'),
        {title:tr('Approve Final Report','Idhinisha ripoti ya mwisho'),confirmText:tr('Approve version '+number,'Idhinisha toleo '+number)});
      if(!confirmed||!current(epoch)||selection!==state.selection||!canApprove()||approvePending)return;
      approvePending=approveButton.disabled=true;
      try{
        await api.request(endpoint()+'/'+number+'/approve',{method:'POST',body:JSON.stringify({
          confirmApproval:true,fingerprint:info.fingerprint,reviewed,included,confirmUnresolved:included.length>0
        })});
        if(!current(epoch))return;
        if(selection!==state.selection){changed();await load();return;}
        clearIntegrity();state.kind='final';changed();await load(number);
        if(current(epoch))note(tr('Version '+number+' approved and saved.','Toleo '+number+' limeidhinishwa na kuhifadhiwa.'));
      }catch(error){
        if(current(epoch)&&selection===state.selection){
          clearIntegrity();note(tr('Approval was not confirmed. Reopen the check or view Final Reports.','Idhini haijathibitishwa. Fungua ukaguzi tena au uone ripoti za mwisho.'));
        }
      }finally{if(current(epoch)&&selection===state.selection){approvePending=false;showActions();}}
    }
    function presentIntegrity(info,epoch,selection,number){
      clearIntegrity();integrityPanel.hidden=false;
      const title=element('strong',tr('Before final approval','Kabla ya idhini ya mwisho'));
      integrityPanel.append(title,element('p',tr('The working draft remains available. Only confirmed requirements are checked here; factual accuracy still needs your review.',
        'Rasimu bado inapatikana. Mahitaji yaliyothibitishwa pekee yanakaguliwa hapa; usahihi wa taarifa bado unahitaji ukaguzi wako.')));
      const blockers=Array.isArray(info.blockers)?info.blockers:[];
      if(blockers.length){
        const list=element('ul');for(const b of blockers){
          const li=element('li',issueLabel(b.code));
          if(String(b.code).startsWith('missing_requirement'))li.append(' '+String(b.message||'').slice(0,220));
          list.append(li);
        }integrityPanel.append(list);
      }
      const reviews=[],choices=[];
      if(!blockers.length){
        for(const r of info.review||[]){
          const label=element('label'),box=element('input');box.type='checkbox';box.value=r.id;
          const reviewText=r.kind==='objective'?tr('Objective: ','Lengo: ')+r.text:
              r.kind==='calculation'?tr('Check the calculation, units and reporting periods.','Kagua hesabu, vipimo na vipindi vya taarifa.'):
              r.kind==='quality'?tr('The existing quality check did not confirm this draft. Review its claims and sources.','Ukaguzi wa awali haukuthibitisha rasimu hii. Kagua madai na vyanzo vyake.'):
              r.kind==='source'?tr('Check supporting evidence that the local checker could not read completely.','Kagua ushahidi ambao mfumo wa ndani haukuweza kuusoma kikamilifu.'):r.text;
            label.append(box,element('span',tr('I checked: ','Nimekagua: ')+String(reviewText)));
          integrityPanel.append(label);reviews.push(box);
        }
        if(info.optional?.length&&info.warningFormatRestricted){
          integrityPanel.append(element('p',tr('Unverified findings are excluded. This export format cannot preserve their warning.',
            'Matokeo yasiyothibitishwa yameondolewa. Aina hii ya faili haiwezi kuhifadhi onyo lake.')));
        }else if(info.optional?.length){
          integrityPanel.append(element('p',tr('Unverified findings are excluded by default. Select only if you want them included with a visible warning.',
            'Matokeo yasiyothibitishwa yanaondolewa kwa kawaida. Chagua tu ikiwa unataka yajumuishwe pamoja na onyo linaloonekana.')));
          for(const r of info.optional){
            const label=element('label'),box=element('input');box.type='checkbox';box.value=r.id;
            const labelText=r.status==='discrepancy'?tr('Include unresolved discrepancy: ','Jumuisha tofauti isiyotatuliwa: '):tr('Include as unverified: ','Jumuisha kama halijathibitishwa: ');
            const excerpt=String(r.text).replace(/^#{1,6}\s+[^\n]*\n?/,'').trim().slice(0,200);
            label.append(box,element('span',labelText+excerpt));
            integrityPanel.append(label);choices.push(box);
          }
        }
      }
      const controls=element('div');controls.className='tr-integrity-actions';
      const back=element('button',tr('Back to draft','Rudi kwenye rasimu'));back.type='button';back.className='page-action-btn';
      back.onclick=()=>{clearIntegrity();approveButton.focus();};controls.append(back);
      if(!blockers.length){
        const next=element('button',tr('Continue to approval','Endelea kuidhinisha'));next.type='button';next.className='page-action-btn accent';
        const ready=()=>{next.disabled=reviews.some(b=>!b.checked);};
        for(const box of reviews)box.onchange=ready;ready();
        next.onclick=()=>{if(next.disabled)return;return submitApproved(info,reviews.filter(b=>b.checked).map(b=>b.value),
          choices.filter(b=>b.checked).map(b=>b.value),epoch,selection,number);};
        controls.append(next);
      }
      integrityPanel.append(controls);back.focus();
    }
    approveButton.onclick=async()=>{
      if(!current(state.epoch)||!canApprove()||approveButton.disabled||approvePending)return;
      const epoch=state.epoch,selection=state.selection,number=state.version;
      expandTools(false);revision.hidden=true;clearIntegrity();
      approvePending=approveButton.disabled=true;
      note(tr('Checking this version…','Inakagua toleo hili…'));
      try{
        const {integrity:info}=await api.request(endpoint()+'/'+number+'/integrity');
        if(!current(epoch)||selection!==state.selection)return;
        if(!info?.fingerprint)throw Error('No validation');
        note('');approvePending=false;showActions();
        if(info.blockers?.length||info.review?.length||info.optional?.length){
          presentIntegrity(info,epoch,selection,number);return;
        }
        await submitApproved(info,[],[],epoch,selection,number);
      }catch{
        if(current(epoch)&&selection===state.selection)note(tr('Could not check this draft. Your saved work is unchanged.',
          'Rasimu haikuweza kukaguliwa. Kazi yako iliyohifadhiwa haijabadilika.'));
      }finally{if(current(epoch)&&selection===state.selection){approvePending=false;showActions();}}
    };

    revision.onsubmit=async event=>{
      event.preventDefault();
      if (!api.processing || !manual.hidden) return;
      if (!current(state.epoch)||!state.report||submitting||!revision.elements.credit.checked) return;
      if(uploadStatus.ready?.()===false){note(uploadStatus.issue?.()||'Wait until supporting files are ready.');return;}
      const epoch=state.epoch, selection=state.selection;
      const body=new FormData(revision);
      if (!revision.elements.files.files.length) body.delete('files');
      body.delete('credit');
      body.set('creditConfirmed','true');
      revisionRequest ||= crypto.randomUUID();
      body.set('requestId',revisionRequest);
      submitting=true;
      for(const input of revision.elements)input.disabled=true;

      note('Submitting the revision…');
      uploadStatus('Uploading selected files…');
      try {
        const result=await api.request(endpoint()+'/'+state.version+'/revise',{method:'POST',body});
        if(!current(epoch))return;
        if(selection!==state.selection) { changed(); await load(); return; }
        state.kind='draft';
        changed();
        await load(result.revision.version);
      } catch(error) {
        if(current(epoch)&&selection===state.selection){
          note(error.message || 'Could not confirm submission. Retry to recover it.');
          uploadStatus('Upload could not be confirmed. Files are still selected.');
        }
      } finally {
        if(current(epoch)&&selection===state.selection) {
          submitting=false;
          for(const input of revision.elements)input.disabled=false;

        }
      }
    };
    revision.elements.correction.oninput=revision.elements.files.onchange=()=>{revisionRequest=null;};

    readButton.onclick=()=>{if(state.report)api.speak(article.innerText);};
    // The shared export picker also serves standalone reports. For task
    // reports, CSV must not silently discard narrative, code or review notes.
    // This is guidance only; the server independently enforces the same rule.
    // Keep this lightweight fallback in sync with the server's
    // csvWarningHeading. The server's version-bound policy remains authoritative.
    function csvWarningHeading(value){
      const h=String(value??'').normalize('NFKC').toLowerCase()
        .replace(/[*_\x60]/g,' ').replace(/\s+/g,' ').trim();
      if(/^(?:no|zero) (?:unconfirmed|unverified|unresolved|conflicting) (?:findings|figures|numbers|claims|results)[.!]?$/.test(h))return false;
      return /\b(?:needs? (?:review|verification|confirmation)|unconfirmed|unverified|unresolved|unvalidated|unsubstantiated|disputed|uncertain|discrepanc\w*|not (?:yet )?(?:verified|confirmed|validated|resolved)|pending (?:review|verification|confirmation))\b/.test(h) ||
        /\b(?:conflicting|inconsistent|contradictory|unreconciled) (?:figures|numbers|data|findings|claims|results|evidence|values|totals)\b|\b(?:figures|numbers|data|findings|claims|results|values|totals) (?:in conflict|conflict|disagree)\b/.test(h) ||
        /\b(?:ha(?:zi|ya|i|u|wa|tu|ku|ta)?jathibitishw\w*|(?:isiyo|yasiyo|zisizo|usio|lisilo)thibitishw\w*|zinazokinzana|yanayokinzana|inayokinzana|zinazopingana|yanayopingana|zinapingana|zinakinzana|yanahitaji ukaguzi|zinahitaji ukaguzi|yanayohitaji ukaguzi|isiyotatuliwa|tofauti zisizotatuliwa)\b/.test(h);
    }
    function csvCanRepresent(content,policy){
      if(policy?.allowed===false)return false;
      const lines=String(content||'').replace(/\r\n?/g,'\n').split('\n');
      let tables=0,inside=false,rows=0;
      for(let i=0;i<lines.length;i++){
        const line=lines[i].trim();
        if(!line) {inside=false;continue;}
        if(/^#{1,6}\s+/.test(line)||/^(?:-{3,}|\*{3,}|_{3,})$/.test(line)){
          if(csvWarningHeading(line.replace(/^#{1,6}\s+/,'')))return false;
          inside=false;continue;
        }
        const next=String(lines[i+1]||'').trim();
        if(line.includes('|')&&next.includes('|')&&next.replace(/^\||\|$/g,'').split('|').every(c=>/^\s*:?-{3,}:?\s*$/.test(c))){
          tables++;inside=true;rows=0;i++;continue;
        }
        if(inside&&line.includes('|')){rows++;continue;}
        return false;
      }
      return tables===1&&rows>0;
    }
    function updateExportFidelityHint(){
      if(!reading()||!state.report)return;
      const modal=document.getElementById('reportExportModal');
      if(!modal)return;
      const names=sw()?{pdf:'Hati ya PDF',docx:'Hati ya Word',xlsx:'Kitabu cha Excel',
        html:'Hati ya HTML',txt:'Maandishi tupu',csv:'Data ya CSV'}:
        {pdf:'PDF document',docx:'Word document',xlsx:'Excel workbook',html:'HTML document',txt:'Plain text',csv:'CSV data'};
      const heading=modal.querySelector('#reportExportModalTitle');
      if(heading)heading.textContent=tr('Export your report','Pakua ripoti yako');
      const intro=modal.querySelector('.report-export-modal-head p');
      if(intro)intro.textContent=tr('Choose the file type QOVARK should prepare.','Chagua aina ya faili unayotaka QOVARK itayarishe.');
      const cancel=modal.querySelector('#cancelReportExportModalBtn');
      if(cancel)cancel.textContent=tr('Cancel','Ghairi');
      const descriptions=sw()?{pdf:'Kwa kusoma na kushiriki',docx:'Inaweza kuhaririwa',xlsx:'Data iliyopangwa',
        html:'Kivinjari cha wavuti',txt:'Faili ndogo ya maandishi',csv:'Safu za data'}:
        {pdf:'For reading and sharing',docx:'Editable report',xlsx:'Structured data',
        html:'Open in a browser',txt:'Lightweight text',csv:'Tabular data'};
      for(const option of modal.querySelectorAll('[data-export-format]')){
        const key=option.dataset.exportFormat,title=option.querySelector('strong'),detail=option.querySelector('small');
        if(title&&names[key])title.textContent=names[key];
        if(detail&&descriptions[key])detail.textContent=option.disabled&&key==='xlsx'
          ?tr('Needs structured data','Inahitaji data iliyopangwa'):descriptions[key];
      }
      const hint=modal.querySelector('#reportExportModalHint');
      if(hint)hint.textContent=tr('Written formats preserve the full report. CSV requires a table-only report.',
        'Aina za maandishi huhifadhi ripoti nzima. CSV inahitaji ripoti yenye jedwali pekee.');
      const compatibility=modal.querySelector('#reportExportCompatibilityHint');
      if(compatibility)compatibility.textContent=tr('Excel requires structured content.','Excel inahitaji data iliyopangwa.');
      const confirm=modal.querySelector('#confirmReportExportBtn');
      if(confirm){
        const selected=String(format.value||'pdf').toUpperCase();
        const icon=document.createElement('i');icon.className='fa-solid fa-download';icon.setAttribute('aria-hidden','true');
        confirm.replaceChildren(icon,document.createTextNode(' '+tr('Prepare ','Andaa ')+selected));
      }
      const option=modal.querySelector('#reportExportModalOptions [data-export-format="csv"]');
      if(!option||csvCanRepresent(state.report.content,state.report.csvPolicy))return;
      const message=state.report.csvPolicy?.code==='CSV_UNRESOLVED_WARNING'
        ?tr('CSV would omit unresolved warnings. Choose a written format.',
          'CSV ingeacha maonyo ambayo hayajatatuliwa. Chagua ripoti yenye maandishi.')
        :tr('CSV would omit report text or warnings. Choose a written format.',
          'CSV ingeacha maandishi au maonyo ya ripoti. Chagua ripoti yenye maandishi.');
      option.disabled=true;option.classList.add('format-unavailable');
      option.setAttribute('aria-disabled','true');option.title=message;
      const optionHint=option.querySelector('small');if(optionHint)optionHint.textContent=message;
      if(format.value==='csv'){
        const pdf=document.querySelector('#reportExportModalOptions [data-export-format="pdf"]');
        if(pdf&&!pdf.disabled)pdf.click();
      }
    }
    exportButton.addEventListener('click',()=>setTimeout(updateExportFidelityHint,0),true);
    document.getElementById('reportExportModalOptions')?.addEventListener('click',()=>setTimeout(updateExportFidelityHint,0),true);

    async function download(format){
      if(!state.report||!current(state.epoch)||exporting) return;
      const epoch=state.epoch, selection=state.selection;
      exporting=exportButton.disabled=true;
      try {
        await api.export(endpoint()+'/'+state.version+'/export',state.kind,format,state.report);
        if(current(epoch)&&selection===state.selection)note('Export prepared.');
      } catch(error) {
        if(current(epoch)&&selection===state.selection)note(error.message || 'Export failed. Your saved report remains available.');
      } finally {
        if(current(epoch)&&selection===state.selection)exporting=exportButton.disabled=false;
      }
    };
    window.addEventListener('qovark-report-progress',onProgress);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && pages.classList.contains('active') && pages.dataset.reportTask) load().catch(()=>{});
    });
    function revise(ctx,text){
      if(!reading()||!state.report||ctx.task_id!==state.id||ctx.version!==state.version||
        ctx.kind!==state.kind||reviseButton.disabled||submitting||approvePending||!manual.hidden)return false;
      const combined=[revision.elements.correction.value,text].filter(Boolean).join('\n\n');
      if(combined.length>10000)return false;
      revision.hidden=false;
      revisionRequest=null;
      revision.elements.correction.value=combined;
      revision.elements.credit.checked=false;
      return true;
    }
    function syncCategory(task){
      if(!current(state.epoch)||state.id!==task.id||!task.category||state.category===task.category)return;
      state.category=task.category;
      if(reading())get('#readerOverviewCategory').textContent=task.category;
    }
    return {open,openAll,close,download,leaveReader,revise,syncCategory,
      clearRecovery,returnToPages(){
      if(!backToAll)return false;
      openAll(state.kind);
      return true;
    },restore(){
      const uid=api.uid();
      let id;
      try { if(uid) id=sessionStorage.getItem(sessionKey(uid)); } catch {}
      if(id) open({id},'draft',null,true);
      else openAll();
    }};
  };
})();


// The legacy Pages reader has no task-version editor. Its optional edit creates
// a separate, unapproved copy; task reports always keep the versioned workflow.
if(typeof window!=='undefined') window.mountQovarkStandaloneEditor=function(api){
  const button=document.getElementById('editStandaloneCopyBtn'),form=document.getElementById('standaloneManualForm');
  if(!button||!form)return null;
  const input=form.elements.content,status=form.querySelector('[role=status]');
  const stale=form.querySelector('details'),staleText=stale.querySelector('textarea');
  let page=null,edit=null,requestId=null,timer=null,saving=false;
  const memory=new Map();
  let storage=null;try{storage=window.sessionStorage;}catch{}
  const recovery=window.QovarkDraftRecovery.create(storage);
  const tr=(en,sw)=>window.QovarkLocalization?.getLanguage?.()==='sw'?sw:en;
  const canDisk=()=>{try{return api.canRecover()===true;}catch{return false;}};
  const key=id=>'standalone-'+id;
  const memKey=(owner,id)=>JSON.stringify([owner,id]);
  const dirty=()=>!!edit&&input.value!==edit.content;
  function label(local=true){
    if(!edit)return;
    status.textContent=saving?tr('Saving…','Inahifadhi…'):
      navigator.onLine===false?tr('Offline · '+(dirty()?'Unsaved':'Saved'),'Nje ya mtandao · '+(dirty()?'Haijahifadhiwa':'Imehifadhiwa')):
      dirty()?tr('Unsaved','Haijahifadhiwa'):tr('Saved','Imehifadhiwa');
    if(dirty()&&!local)status.textContent+=' · '+tr('Keep this tab open; local recovery is unavailable.',
      'Acha kichupo hiki wazi; urejeshaji wa ndani haupatikani.');
  }
  function flush(){
    if(timer!==null){clearTimeout(timer);timer=null;}
    if(!edit||edit.owner!==api.uid())return false;
    const k=memKey(edit.owner,edit.id);
    if(!dirty()){recovery.remove(edit.owner,key(edit.id),1);memory.delete(k);label();return true;}
    const v={owner:edit.owner,task:key(edit.id),version:1,baseHash:edit.base,content:input.value,requestId,at:Date.now()};
    if(canDisk()&&recovery.write(v)){memory.delete(k);label();return true;}
    if(memory.has(k)||memory.size<4)memory.set(k,v);
    label(false);return false;
  }
  function close(){
    if(edit)flush();
    edit=null;requestId=null;saving=false;form.hidden=true;form.reset();
    for(const el of form.elements)el.disabled=false;
    stale.hidden=true;staleText.value='';
  }
  function show(next){
    if(edit&&page?.id===next?.id&&edit.base===next.manualCopyBasis&&!next?.taskReport)return;
    close();page=next;
    button.hidden=!(next?.id&&!next.taskReport&&!next.is_secured&&next.manualCopyBasis&&api.uid());
    button.querySelector('span').textContent=tr('Edit a copy','Hariri nakala');
    form.querySelector('label').firstChild.textContent=tr('Report copy','Nakala ya ripoti');
    form.querySelector('button[type=submit]').textContent=tr('Save as new copy','Hifadhi kama nakala mpya');
    form.querySelector('[data-cancel-copy]').textContent=tr('Cancel','Ghairi');
    stale.querySelector('summary').textContent=tr('Earlier local edit','Marekebisho ya awali ya ndani');
    stale.querySelector('[data-copy-stale]').textContent=tr('Copy edit','Nakili marekebisho');
    stale.querySelector('[data-discard-stale]').textContent=tr('Discard local copy','Tupa nakala ya ndani');
  }
  button.onclick=()=>{
    if(!page?.manualCopyBasis||!api.uid()||saving)return;
    const owner=api.uid(),id=page.id,k=memKey(owner,id);
    if(memory.size>=4&&!memory.has(k)){status.textContent=tr('Finish or discard an unsaved edit first.','Kamilisha au tupa marekebisho yasiyohifadhiwa kwanza.');form.hidden=false;return;}
    edit={owner,id,base:page.manualCopyBasis,content:String(page.content??page.final_report??'')};
    requestId=null;input.value=edit.content;stale.hidden=true;staleText.value='';
    const local=memory.get(k)||(canDisk()?recovery.read(owner,key(id),1):null);
    if(!canDisk())recovery.clearOwner(owner);
    if(local){
      if(local.content===edit.content){recovery.remove(owner,key(id),1);memory.delete(k);}
      else if(local.baseHash===edit.base){input.value=local.content;requestId=local.requestId||null;}
      else{stale.hidden=false;staleText.value=local.content;}
    }
    form.hidden=false;label(!memory.has(k));input.focus();
  };
  input.oninput=()=>{requestId=null;label(canDisk());if(timer!==null)clearTimeout(timer);timer=setTimeout(flush,300);};
  form.querySelector('[data-cancel-copy]').onclick=async()=>{
    const e=edit;if(!e||saving)return;
    if(dirty()&&!await api.confirm(tr('Discard these unsaved changes?','Utupe mabadiliko haya ambayo hayajahifadhiwa?'),
      {title:tr('Discard changes','Tupa mabadiliko'),confirmText:tr('Discard','Tupa')}))return;
    if(edit!==e||e.owner!==api.uid())return;
    recovery.remove(e.owner,key(e.id),1);memory.delete(memKey(e.owner,e.id));edit=null;close();
  };
  stale.querySelector('[data-copy-stale]').onclick=async()=>{
    if(!edit||edit.owner!==api.uid())return;
    try{await navigator.clipboard.writeText(staleText.value);}
    catch{staleText.focus();staleText.select();}
  };
  stale.querySelector('[data-discard-stale]').onclick=async()=>{
    const e=edit;if(!e||!await api.confirm(tr('Discard the earlier local copy?','Utupe nakala ya awali ya ndani?'),
      {title:tr('Discard local copy','Tupa nakala ya ndani'),confirmText:tr('Discard','Tupa')}))return;
    if(edit!==e||e.owner!==api.uid())return;
    recovery.remove(e.owner,key(e.id),1);memory.delete(memKey(e.owner,e.id));stale.hidden=true;staleText.value='';
  };
  form.onsubmit=async event=>{
    event.preventDefault();const e=edit,content=input.value;
    if(!e||e.owner!==api.uid()||saving||!dirty())return;
    if(content.trim().length<40||new TextEncoder().encode(content).length>320000||content.includes('\0')){
      status.textContent=tr('Enter valid report text (40 characters to 320 KB).','Andika maandishi halali (herufi 40 hadi KB 320).');return;
    }
    if(navigator.onLine===false){flush();label();return;}
    requestId ||= crypto.randomUUID();const id=requestId;saving=true;flush();label();let failed=false;
    for(const el of form.elements)el.disabled=true;
    try{
      const result=await api.save(e.id,{requestId:id,content,base:e.base});
      if(!result?.document?.id)throw Error('Save not confirmed');
      if(api.uid()!==e.owner)return;
      recovery.removeMatching(e.owner,key(e.id),1,content,id);memory.delete(memKey(e.owner,e.id));
      if(edit!==e)return;
      edit=null;close();api.open(result.document);
    }catch(error){
      failed=true;
      if(edit===e&&api.uid()===e.owner){
        saving=false;flush();
        status.textContent=error.code==='MANUAL_COPY_STALE'?tr('The original changed. Reopen it and compare your local edit.','Ripoti ya awali imebadilika. Ifungue tena na ulinganishe marekebisho.'):
          error.code==='MANUAL_COPY_GONE'?tr('The saved copy was deleted. Change the text to start a new copy.','Nakala iliyohifadhiwa imefutwa. Badilisha maandishi ili kuanza nakala mpya.'):
          error.code==='MANUAL_COPY_REQUEST_CONFLICT'?tr('This save request contains different text. Change the text before saving.','Ombi hili lina maandishi tofauti. Badilisha maandishi kabla ya kuhifadhi.'):
          tr('Save not confirmed. Retry the same edit.','Uhifadhi haujathibitishwa. Jaribu tena.');
      }
    }finally{for(const el of form.elements)el.disabled=false;if(edit===e){saving=false;if(!failed)label();}}
  };
  window.addEventListener('pagehide',flush);
  window.addEventListener('beforeunload',event=>{if(edit&&dirty()){flush();event.preventDefault();event.returnValue='';}});
  window.addEventListener('online',()=>label());window.addEventListener('offline',()=>label());
  window.addEventListener('qovark-workspace-locked',event=>{
    const owner=event.detail?.uid;if(!owner)return;
    if(edit?.owner===owner){
      if(dirty())memory.set(memKey(owner,edit.id),{owner,task:key(edit.id),version:1,baseHash:edit.base,
        content:input.value,requestId,at:Date.now()});
      edit=null;close();
    }
    for(const v of recovery.all(owner))if(v.task.startsWith('standalone-')){
      const k=memKey(owner,v.task.slice('standalone-'.length));
      if(!memory.has(k)||memory.get(k).at<v.at)memory.set(k,v);
      recovery.remove(owner,v.task,1);
    }
  });
  window.addEventListener('qovark-security-scopes-changed',event=>{if(event.detail?.uid&&!canDisk())recovery.clearOwner(event.detail.uid);});
  const observer=new MutationObserver(()=>{if(edit&&!document.getElementById('reportReaderModal').classList.contains('active'))close();});
  observer.observe(document.getElementById('reportReaderModal'),{attributes:true,attributeFilter:['class']});
  return {show,clearOwner(owner){recovery.clearOwner(owner);for(const [k,v] of memory)if(v.owner===owner)memory.delete(k);
    if(edit?.owner===owner){edit=null;close();}}};
};
