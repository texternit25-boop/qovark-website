(function(root){
  const {inspect,questions,buildBrief}=typeof module!=='undefined'&&module.exports?require('./scope-intake'):root.taskIntake;
  const draft=buildBrief;
  const canReview=(task,info)=>task?.document_compatibility_available===true&&!!(info.goal&&info.output&&info.complete&&!info.waiting&&info.files.length&&['evidence','mismatch','salesEvidence','costsEvidence'].includes(info.missing));
  const intakeSignature=info=>JSON.stringify([info.goal,info.output,info.missing,info.notes,info.files,info.period,info.ready]);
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
        <section class="qs-generation" hidden aria-label="Scope preparation">
          <strong data-generation-title></strong>
          <p data-generation-summary></p>
          <details><summary data-generation-detail></summary><ul data-generation-notes></ul></details>
        </section>
        <label>Objective<textarea name="objective" rows="2" maxlength="4000" required></textarea></label>
        <label>Category<select name="category"></select></label>
        <label>Requirements<textarea name="requirements" rows="3" maxlength="24000" placeholder="Constraints, audience and priorities"></textarea></label>
        <label>Supporting files<textarea name="files" rows="2" maxlength="8000" placeholder="No files supplied"></textarea></label>
        <section class="qs-selected-evidence" hidden aria-label="Selected evidence"><strong>Selected evidence</strong><div data-fr-summary></div><small>Original files stay intact. Excluded areas may contain important context.</small></section>
        <label>Expected output<textarea name="output" rows="2" maxlength="4000" placeholder="Describe the deliverable and format" required></textarea></label>
        <section class="qs-compat" hidden aria-label="Document compatibility">
          <div class="qs-compat-head"><strong data-compat-title>Document compatibility</strong><button type="button" data-compat-check>Check again</button></div>
          <p data-compat-status aria-live="polite"></p>
          <div data-compat-coverage></div><div data-compat-docs></div>
          <div class="qs-compat-actions">
            <button type="button" data-compat-category hidden></button>
            <button type="button" data-compat-selection>Review selection</button>
            <button type="button" data-compat-chat>Add files in chat</button><button type="button" data-compat-manual hidden>Supply figures manually</button><div data-compat-figure hidden></div>
            <button type="button" class="qs-action" data-compat-review hidden>Keep reviewed selection</button>
          </div>
        </section>
      </div>
      <div role="status"></div>
      <section class="qs-period-review" hidden aria-label="Reporting period warning">
        <strong>Review the reporting period</strong>
        <p data-period-message></p><ul data-period-issues></ul>
        <div><button type="button" data-period-review>Review selection</button><button type="button" class="qs-action" data-period-continue>Continue with selection</button></div>
      </section>
      <footer><div class="qs-tools">
        <button type="button" aria-label="Copy" title="Copy"><i class="fa-solid fa-copy" aria-hidden="true"></i><span>Copy</span></button>
        <button type="button" aria-label="Read Aloud" title="Read Aloud"><i class="fa-solid fa-volume-high" aria-hidden="true"></i><span>Read Aloud</span></button>
        </div><button class="qs-action" type="submit">Continue →</button></footer>
    </form>`;
    const app=document.getElementById('appContent');
    app.append(dialog);
    const fastRecheck=window.QovarkFastRecheck?.mount(api,app);
    const form=dialog.querySelector('form'),status=form.querySelector('[role=status]');
    const close=form.querySelector('header button'),[copy,read]=form.querySelectorAll('.qs-tools button'),save=form.querySelector('button[type=submit]');
    for(const name of Object.keys(questions))form.elements.category.add(new Option(name,name));
    const periodPanel=form.querySelector('.qs-period-review');
    const periodReview=periodPanel.querySelector('[data-period-review]'),periodContinue=periodPanel.querySelector('[data-period-continue]');
    let preparedSelection=null,preparedSource='',periodApproval=null,preparedGeneration=null;
    const generationPanel=form.querySelector('.qs-generation');
    const compatPanel=form.querySelector('.qs-compat'),ce=s=>compatPanel.querySelector(s);
    let compatibilityActive=false,compatibilityState=null,compatibilityTicket=0,compatibilityBusy=false;
    const compatSignature=()=>JSON.stringify([api.uid(),editing?.id,editing?.revision,current?.revision,intakeSignature(inspect(api.turns(),{category:current?.category})),values(),preparedSelection]);
    const sayCompat=t=>{ce('[data-compat-status]').textContent=t;};
    const clearCompatibility=(message='Check the current supporting documents.')=>{
      compatibilityTicket++;compatibilityBusy=false;compatibilityState=null;save.classList.remove('qs-blocked');save.removeAttribute('aria-disabled');
      ce('[data-compat-docs]').replaceChildren();ce('[data-compat-coverage]').replaceChildren();
      ce('[data-compat-category]').hidden=true;ce('[data-compat-review]').hidden=true;ce('[data-compat-manual]').hidden=true;ce('[data-compat-figure]').hidden=true;ce('[data-compat-figure]').replaceChildren();
      ce('[data-compat-check]').disabled=false;sayCompat(message);
    };
    const isSw=()=>document.documentElement.lang==='sw'||preparedGeneration?.language==='sw'||/\b(?:linganisha|andaa|chambua|hakiki|mauzo|gharama|ripoti|mwaka|nyaraka|faili|wanafunzi|mahudhurio|alama|matengenezo|vipimo|ghala|utafiti|mazingira|taarifa|wasilisho)\b/i.test(form.elements.objective.value+' '+form.elements.output.value);
    const local=(en,sw)=>isSw()?sw:en;
    const mk=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value;return n;};
    function validateCompatibility(result,task,brief,selection){
      const a=result?.assessment;
      if(!a||result.id!==task.id||result.revision!==task.revision||a.version!==1||
        !/^[a-f0-9]{64}$/.test(a.fingerprint||'')||!['en','sw'].includes(a.language)||a.category!==brief.category||
        typeof a.blocking!=='boolean'||typeof a.needsReview!=='boolean'||typeof a.outputWarning!=='boolean'||typeof a.ambiguous!=='boolean'||
        !Array.isArray(a.documents)||a.documents.length>5||
        (a.recommendedCategory!==null&&(!Object.keys(questions).includes(a.recommendedCategory)||a.recommendedCategory===brief.category)))
        throw Error('Invalid document review.');
      const selected=new Map(selection.sources.map(s=>[s.attachmentId,s.sha256])),seen=new Set();
      for(const d of a.documents){
        if(typeof d.attachmentId!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(d.attachmentId)||
          seen.has(d.attachmentId)||(d.sha256!==null&&!/^[a-f0-9]{64}$/.test(d.sha256||''))||
          typeof d.name!=='string'||d.name.length>180||!Number.isSafeInteger(d.fileNumber)||d.fileNumber<1||d.fileNumber>5||!['not-applicable','not-requested','matching','outside','unknown','mixed'].includes(d.periodStatus)||!Array.isArray(d.periodYears)||d.periodYears.some(y=>!Number.isSafeInteger(y))||!['relevant','partial','unrelated','unable'].includes(d.status)||
          typeof d.label!=='string'||d.label.length>60||typeof d.reason!=='string'||d.reason.length>500||
          typeof d.included!=='boolean'||d.included!==selected.has(d.attachmentId)||d.included&&selected.get(d.attachmentId)!==d.sha256||
          typeof d.ocr!=='boolean'||!Array.isArray(d.selectedLabels)||d.selectedLabels.length>20||d.selectedLabels.some(t=>typeof t!=='string'||t.length>100))
          throw Error('The supporting documents changed. Reopen Fast Recheck.');
        seen.add(d.attachmentId);
      }
      if([...selected.keys()].some(id=>!seen.has(id)))throw Error('Selected documents changed.');
      for(const k of ['requested','present','missing','available','missingData'])if(!Array.isArray(a.coverage?.[k])||a.coverage[k].length>20||a.coverage[k].some(t=>typeof t!=='string'||t.length>100))throw Error('Invalid document coverage.');
      return a;
    }
    function renderCompatibility(a){
      const sw=a.language==='sw',t=(en,swText)=>sw?swText:en;
      ce('[data-compat-title]').textContent=t('Document compatibility','Uhusiano wa nyaraka');
      ce('[data-compat-check]').textContent=t('Check again','Kagua tena');
      ce('[data-compat-selection]').textContent=t('Review selection','Kagua uteuzi');
      ce('[data-compat-chat]').textContent=t('Add files in chat','Ongeza faili kwenye mazungumzo');
      ce('[data-compat-manual]').textContent=t('Supply figures manually','Weka takwimu mwenyewe');
      ce('[data-compat-manual]').hidden=!a.coverage.missingData.length;
      save.textContent=t('Confirm Scope Brief','Thibitisha muhtasari wa kazi');
      ce('[data-compat-review]').textContent=t('Acknowledge notes','Kubali maelezo');
      const coverage=ce('[data-compat-coverage]');coverage.replaceChildren();
      const complete=!a.blocking&&!a.coverage.missing.length&&!a.coverage.missingData.length;
      coverage.className='qs-compat-combined';coverage.dataset.completeness=complete?'complete':a.blocking?'blocked':'review';
      coverage.append(mk('strong','qs-compat-section-title',t('Combined selected evidence','Ushahidi wa pamoja uliochaguliwa')));
      coverage.append(mk('p','qs-compat-completeness',complete?t('Required topics and figures identified in the selection.','Mada na takwimu zinazohitajika zimetambuliwa kwenye uteuzi.'):a.blocking?t('Required evidence incomplete','Ushahidi unaohitajika haujakamilika'):t('Coverage needs review','Ukamilifu wa ushahidi unahitaji ukaguzi')));
      if(a.coverage.present.length)coverage.append(mk('p','qs-compat-coverage',t('Identified across selection: ','Zimetambuliwa katika uteuzi: ')+a.coverage.present.join(', ')));
      if(a.coverage.missing.length)coverage.append(mk('p','qs-compat-warning',t('Not clearly identified in selection: ','Hazijaonekana wazi kwenye uteuzi: ')+a.coverage.missing.join(', ')));
      if(a.coverage.missingData.length)coverage.append(mk('p','qs-compat-warning',t('Figures not clearly identified: ','Takwimu hazijaonekana wazi: ')+a.coverage.missingData.join(', ')));
      if(a.blocking)coverage.append(mk('p','qs-compat-warning',t('Required evidence is missing or the reporting period is unclear. Add matching evidence or supply attributed figures before confirming.','Ushahidi unaohitajika haupo au kipindi hakijaeleweka. Ongeza ushahidi unaolingana au weka takwimu zenye chanzo kabla ya kuthibitisha.')));
      if(a.periodConflict)coverage.append(mk('p','qs-compat-warning',t('Clarify the requested reporting period.','Fafanua kipindi cha taarifa kinachohitajika.')));
      for(const f of a.manualFigures||[])coverage.append(mk('p','qs-compat-inclusion',t('User-supplied, not document-verified: ','Takwimu za mtumiaji, hazijathibitishwa kwa nyaraka: ')+(f.metric==='sales'?t('Sales','Mauzo'):t('Expenses','Gharama'))+' · '+f.value+' · '+f.period+' · '+f.source));
      if(a.outputWarning)coverage.append(mk('p','qs-compat-warning',t('Check that the expected output matches your objective.','Hakiki kama matokeo yanayotarajiwa yanaendana na lengo.')));
      if(a.ambiguous)coverage.append(mk('p','qs-compat-warning',t('Some objective wording needs manual review.','Baadhi ya maneno ya lengo yanahitaji uhakiki.')));
      if(a.recommendedCategory)coverage.append(mk('p','qs-compat-warning',t('Suggested category: ','Kategoria inayopendekezwa: ')+a.recommendedCategory));
      const list=ce('[data-compat-docs]');list.replaceChildren(mk('strong','qs-compat-section-title qs-compat-doc-title',t('Individual document contributions','Michango ya kila nyaraka')));
      
      for(const d of [...a.documents].sort((x,y)=>x.fileNumber-y.fileNumber)){
        const article=mk('article','qs-compat-doc','');article.dataset.status=d.status;
        const heading=mk('div','qs-compat-doc-head','');
        const topicLabel=d.status==='partial'&&d.selectedLabels.length?t('Topic match · partial coverage','Mada husika · sehemu ya ushahidi'):d.label;
        heading.append(mk('strong','',t('File ','Faili ')+d.fileNumber+' · '+d.name),mk('span','qs-compat-badge',topicLabel));
        article.append(heading,mk('p','qs-compat-reason',d.reason));
        if(!['not-applicable','not-requested'].includes(d.periodStatus)){
          const labels={matching:t('Period matches','Kipindi kinaendana'),outside:t('Outside reporting period','Nje ya kipindi cha taarifa'),unknown:t('Period unclear','Kipindi hakieleweki'),mixed:t('Mixed periods','Vipindi tofauti')};
          const periodBadge=mk('small','qs-compat-period',labels[d.periodStatus]+(d.periodYears.length?' · '+d.periodYears.join(', '):''));
          periodBadge.dataset.period=d.periodStatus;article.append(periodBadge);
          if(d.included&&d.selectedPeriodStatus&&d.selectedPeriodStatus!==d.periodStatus&&labels[d.selectedPeriodStatus]){
            const selectedBadge=mk('small','qs-compat-period',t('Selected sections: ','Sehemu zilizochaguliwa: ')+labels[d.selectedPeriodStatus]);selectedBadge.dataset.period=d.selectedPeriodStatus;article.append(selectedBadge);
          }
        }
        article.append(
          mk('small','qs-compat-inclusion',d.included?t('Included in evidence selection','Imejumuishwa kwenye uteuzi'):t('Not selected · original retained','Haijachaguliwa · asili imehifadhiwa')));
        if(d.included&&d.selectedLabels.length){
          const period=d.selectedPeriodStatus||d.periodStatus;
          const topicText=['outside','unknown','mixed'].includes(period)?t('Topics detected (check period): ','Mada zilizopatikana (hakiki kipindi): '):t('Topics in selected sections: ','Mada katika sehemu zilizochaguliwa: ');
          article.append(mk('small','qs-compat-inclusion',topicText+d.selectedLabels.join(', ')));
        }
        if(d.ocr)article.append(mk('small','qs-compat-warning',t('OCR text: review original if unsure.','Maandishi ya OCR: hakiki asili.')));
        if(d.included&&d.status!=='relevant'){
          const explain=mk('button','qs-compat-explain',t('Explain relevance','Eleza uhusiano'));explain.type='button';
          explain.onclick=()=>{
            if(!active()||!compatibilityState)return;
            explain.hidden=true;const field=document.createElement('textarea');field.maxLength=600;field.rows=2;
            field.setAttribute('aria-label',t('Your explanation for ','Maelezo yako kuhusu ')+d.name);field.placeholder=t('How does this document support the task?','Nyaraka hii inasaidiaje kazi?');
            const add=mk('button','qs-compat-explain',t('Save explanation','Hifadhi maelezo'));add.type='button';
            add.onclick=()=>{const v=field.value.trim().replace(/[\r\n]+/g,' ');if(!v)return;
              const requirements=form.elements.requirements;const next=[requirements.value,t('Explanation for attachment File ','Maelezo ya nyaraka Faili ')+d.fileNumber+' · '+d.name+' (ref '+d.attachmentId.slice(-6)+'): '+v].filter(Boolean).join('\n');
              if(next.length>24000){sayCompat(t('Requirements are too long. Shorten the explanation.','Mahitaji ni marefu mno. Fupisha maelezo.'));return;}
              requirements.value=next;requirements.dispatchEvent(new Event('input',{bubbles:true}));
            };article.append(field,add);field.focus();
          };article.append(explain);
        }
        list.append(article);
      }
      const category=ce('[data-compat-category]');category.hidden=!a.recommendedCategory;
      if(a.recommendedCategory){category.textContent=t('Use ','Tumia ')+a.recommendedCategory;
        category.onclick=()=>{if(!active()||compatibilityState?.assessment!==a)return;form.elements.category.value=a.recommendedCategory;form.elements.category.dispatchEvent(new Event('input',{bubbles:true}));};}
      ce('[data-compat-review]').hidden=!a.needsReview||a.blocking;save.classList.toggle('qs-blocked',a.blocking);if(a.blocking)save.setAttribute('aria-disabled','true');else save.removeAttribute('aria-disabled');
      sayCompat(a.blocking?t('Resolve missing evidence before confirming.','Kamilisha ushahidi unaokosekana kabla ya kuthibitisha.'):a.needsReview?t('Review the notes, adjust your evidence, or deliberately keep it.','Hakiki maelezo, rekebisha uteuzi, au uendelee kwa hiari.'):
        t('No clear compatibility concern found in the inspected content.','Hakuna tatizo wazi la uhusiano katika maudhui yaliyokaguliwa.'));
    }
    async function checkDocuments(){
      if(!compatibilityActive||!active()||compatibilityBusy||!preparedSelection)return;
      const ticket=++compatibilityTicket,epochAtStart=epoch,task=editing,brief=values(),selection=preparedSelection,sig=compatSignature();
      compatibilityState=null;compatibilityBusy=true;save.classList.remove('qs-blocked');save.removeAttribute('aria-disabled');ce('[data-compat-check]').disabled=true;
      ce('[data-compat-review]').hidden=true;ce('[data-compat-category]').hidden=true;
      sayCompat(local('Checking saved documents…','Inakagua nyaraka zilizohifadhiwa…'));
      try{
        const r=await api.request('/api/workspace/tasks/'+encodeURIComponent(task.id)+'/document-compatibility?revision='+task.revision,{
          method:'POST',body:JSON.stringify({brief,selection})
        });
        if(ticket!==compatibilityTicket||epochAtStart!==epoch||!active()||sig!==compatSignature())return;
        const a=validateCompatibility(r,task,brief,selection);
        compatibilityState={assessment:a,signature:sig,reviewed:false};renderCompatibility(a);
      }catch(e){if(ticket===compatibilityTicket&&active()){clearCompatibility(local('Document review unavailable. Check again without changing your selection.','Ukaguzi wa nyaraka haupatikani. Kagua tena bila kubadilisha uteuzi wako.'));}}
      finally{if(ticket===compatibilityTicket){compatibilityBusy=false;ce('[data-compat-check]').disabled=false;}}
    }
    ce('[data-compat-check]').onclick=checkDocuments;
    ce('[data-compat-review]').onclick=()=>{
      if(!active()||!compatibilityState||compatibilityState.signature!==compatSignature()||compatibilityState.assessment.blocking)return;
      compatibilityState.reviewed=true;ce('[data-compat-review]').hidden=true;
      sayCompat(local('Notes acknowledged. Confirm the Scope Brief when ready.','Maelezo yamekubaliwa. Thibitisha muhtasari wa kazi ukiwa tayari.'));
    };
    ce('[data-compat-manual]').onclick=()=>{
      if(!active()||!compatibilityState)return;
      const box=ce('[data-compat-figure]');box.hidden=false;box.replaceChildren();
      const addField=(label,placeholder)=>{const row=mk('div','qs-figure-field',''),caption=mk('span','',label),field=document.createElement('input');field.type='text';field.placeholder=placeholder;field.setAttribute('aria-label',label);row.append(caption,field);box.append(row);return field;};
      box.append(mk('p','qs-compat-inclusion',local('Provide an actual figure and its source. It will be marked as user-supplied, not verified from documents.','Weka takwimu halisi na chanzo chake. Zitawekwa kama takwimu za mtumiaji, si zilizothibitishwa kwa nyaraka.')));
      const metric=document.createElement('select');metric.setAttribute('aria-label',local('Figure type','Aina ya takwimu'));
      for(const [k,en,kis] of [['sales','Sales','Mauzo'],['expenses','Expenses','Gharama']])metric.add(new Option(local(en,kis),k));
      box.append(metric);
      const value=addField(local('Value and unit','Thamani na kipimo'),'9000 TZS'),period=addField(local('Reporting period','Kipindi cha taarifa'),'2026'),source=addField(local('Source of figure','Chanzo cha takwimu'),local('Cashbook, page 2','Daftari la fedha, ukurasa 2'));
      value.maxLength=60;period.maxLength=80;source.maxLength=300;
      const add=mk('button','qs-compat-explain',local('Save supplied figure','Hifadhi takwimu'));add.type='button';box.append(add);
      add.onclick=()=>{
        const v=value.value.trim(),p=period.value.trim(),src=source.value.trim().replace(/[\r\n]+/g,' ');
        if(!/^[-+]?\d[\d,.]*(?:\s+(?:TZS|USD|KES|units?|vipande|shilingi|milioni|million))?$/i.test(v)||!p||!src||/[|\r\n]/.test(p+src)){sayCompat(local('Enter a number, reporting period and source.','Weka namba, kipindi cha taarifa na chanzo.'));return;}
        const field=form.elements.requirements,k=metric.value==='sales'?local('sales','mauzo'):local('expenses','gharama');
        const line=local('User-supplied figure: ','Takwimu alizotoa mtumiaji: ')+k+' | '+v+' | '+p+' | '+local('Source: ','Chanzo: ')+src;
        const next=[field.value,line].filter(Boolean).join('\n');if(next.length>24000)return;
        field.value=next;field.dispatchEvent(new Event('input',{bubbles:true}));checkDocuments();
      };
      metric.focus();
    };
    ce('[data-compat-chat]').onclick=()=>{if(active()&&!saving)closeDock();};
    ce('[data-compat-selection]').onclick=()=>{
      if(!active()||saving||!fastRecheck)return;
      const nextTask=editing,brief=values(),source=preparedSource,generation=preparedGeneration,ticket=epoch;
      closeDock();
      fastRecheck.open(nextTask,brief,()=>ticket===epoch&&valid()&&current.id===nextTask.id&&!dialog.open,
        (prepared,selection,summary)=>show(nextTask,prepared,source,selection,summary,generation),{clearNote:true});
    };
    const clearPeriod=()=>{periodApproval=null;periodPanel.hidden=true;save.hidden=!!editing?.scope_confirmed_at;};
    const periodSignature=(task,brief,selection)=>JSON.stringify([api.uid(),task.id,task.revision,brief,selection]);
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
    function show(task,brief,source='',selection=null,summary=null,generation=null){
      editing=task;preparedSelection=selection;preparedSource=source;preparedGeneration=generation;clearPeriod();
      compatibilityActive=task.document_compatibility_available===true&&!!selection&&!task.scope_confirmed_at;
      clearCompatibility();compatPanel.hidden=!compatibilityActive;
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
      {
        const labels={objective:['Objective','Lengo'],category:['Category','Kategoria'],requirements:['Requirements','Mahitaji'],files:[compatibilityActive?'Selected supporting files':'Supporting files',compatibilityActive?'Faili za ushahidi zilizochaguliwa':'Faili za ushahidi'],output:['Expected output','Matokeo yanayotarajiwa']};
        for(const [key,words] of Object.entries(labels))form.elements[key].parentElement.firstChild.textContent=local(...words);
        form.elements.requirements.placeholder=local('Constraints, audience and priorities','Vikwazo, hadhira na vipaumbele');
        form.elements.files.placeholder=local('No files supplied','Hakuna faili zilizotolewa');
        form.elements.output.placeholder=local('Describe the deliverable and format','Eleza matokeo yanayotarajiwa na muundo wake');
        close.setAttribute('aria-label',local('Close scope brief','Funga muhtasari wa kazi'));
        generationPanel.setAttribute('aria-label',local('Scope preparation','Maandalizi ya muhtasari'));
        evidence.setAttribute('aria-label',local('Selected evidence','Ushahidi uliochaguliwa'));
        compatPanel.setAttribute('aria-label',local('Document compatibility','Uhusiano wa nyaraka'));
        periodPanel.setAttribute('aria-label',local('Reporting period warning','Onyo kuhusu kipindi cha taarifa'));
        ce('[data-compat-title]').textContent=local('Document compatibility','Uhusiano wa nyaraka');
        ce('[data-compat-check]').textContent=local('Check again','Kagua tena');
        ce('[data-compat-selection]').textContent=local('Review selection','Kagua uteuzi');
        ce('[data-compat-chat]').textContent=local('Add files in chat','Ongeza faili kwenye mazungumzo');
        ce('[data-compat-manual]').textContent=local('Supply figures manually','Weka takwimu mwenyewe');
        ce('[data-compat-review]').textContent=local('Keep reviewed selection','Hifadhi uteuzi uliokaguliwa');
        if(compatibilityActive)sayCompat(local('Check the current supporting documents.','Kagua nyaraka za ushahidi zilizopo.'));

        form.elements.files.readOnly=confirmed||compatibilityActive;dialog.querySelector('#qsHeading').textContent=local('Scope Brief','Muhtasari wa kazi');
        save.textContent=local(compatibilityActive?'Confirm Scope Brief':'Continue →','Thibitisha muhtasari wa kazi');
        evidence.querySelector('strong').textContent=local('Selected evidence','Ushahidi uliochaguliwa');
        evidence.querySelector('small').textContent=local('Original files stay intact. Excluded areas may contain important context.','Faili asili zinahifadhiwa. Sehemu zilizoondolewa zinaweza kuwa na muktadha muhimu.');
        if(savedSummary?.originalCount)details.append(mk('p','qs-compat-inclusion',local('Original files retained: ','Faili asili zimehifadhiwa: ')+savedSummary.originalCount));
        periodPanel.querySelector('strong').textContent=local('Review the reporting period','Hakiki kipindi cha taarifa');
        periodReview.textContent=local('Review selection','Kagua uteuzi');
        periodContinue.textContent=local(compatibilityActive?'Confirm with reviewed evidence':'Continue with selection','Thibitisha kwa ushahidi uliokaguliwa');
        const catLabels={Education:'Elimu',Business:'Biashara',Engineering:'Uhandisi','Work & Operations':'Kazi na uendeshaji',Other:'Nyingine'};
        for(const opt of form.elements.category.options)opt.textContent=local(opt.value,catLabels[opt.value]||opt.value);
        copy.querySelector('span').textContent=local('Copy','Nakili');read.querySelector('span').textContent=local('Read Aloud','Soma kwa sauti');
        copy.setAttribute('aria-label',copy.querySelector('span').textContent);read.setAttribute('aria-label',read.querySelector('span').textContent);copy.title=copy.querySelector('span').textContent;read.title=read.querySelector('span').textContent;
        if(savedSummary&&isSw()){const fc=savedSummary.fileCount??savedSummary.selectedFileCount;details.firstElementChild.textContent=(savedSummary.selected??savedSummary.selectedSectionCount)+' kati ya '+(savedSummary.available??savedSummary.availableSectionCount)+' sehemu zimechaguliwa katika faili '+fc+'.';}

      }
      const gen=preparedGeneration,hasGen=gen?.version===1;
      generationPanel.hidden=confirmed||!hasGen;
      if(hasGen&&!confirmed){
        const method=gen.method;
        generationPanel.querySelector('[data-generation-title]').textContent=method==='ai-assisted'?local('AI-assisted organization','Mpangilio uliosaidiwa na AI'):method==='simulated'?local('Simulated organization','Mpangilio wa majaribio'):local('Organized from your conversation','Yamepangwa kutoka mazungumzo yako');
        generationPanel.querySelector('[data-generation-summary]').textContent=method==='ai-assisted'?(gen.generationMode==='rewrite'?local('AI consolidated requirements using validated source wording. Review before confirming.','AI iliunganisha mahitaji kwa kutumia maelekezo ya chanzo yaliyokaguliwa. Kagua kabla ya kuthibitisha.'):local('Your instructions and figures are preserved. AI only helped arrange them.','Maelekezo na takwimu zako zimehifadhiwa. AI ilisaidia mpangilio pekee.')):method==='simulated'?local('Fictional organizer, not a live model.','Mpangilio wa mfano, si modeli halisi.'):local('Prepared locally, without AI generation. Review and edit before confirming.','Yameandaliwa ndani ya mfumo, bila uzalishaji wa AI. Kagua na hariri kabla ya kuthibitisha.');
        const details=generationPanel.querySelector('details');details.open=false;
        generationPanel.querySelector('[data-generation-detail]').textContent=local('Preparation notes','Maelezo ya maandalizi');
        const notes=generationPanel.querySelector('[data-generation-notes]');notes.replaceChildren();
        if(gen.abandoned)notes.append(mk('li','',local('Earlier replaced instructions were omitted.','Maelekezo yaliyobadilishwa yameondolewa.')));
        const warnings=Array.isArray(gen.warnings)?gen.warnings:[];
        if(warnings.includes('assistant-suggestions-not-applied')||warnings.includes('user-recommendation-not-applied'))notes.append(mk('li','',local('Suggestions are not confirmed instructions. Restate any suggestion you wish to adopt.','Mapendekezo si maelekezo yaliyothibitishwa. Taja pendekezo unalotaka kutumia.')));
        if(warnings.includes('possible-conflicting-figures')){notes.append(mk('li','',local('Possible conflicting figures were retained. Check their sources and reporting period.','Takwimu zinazoweza kukinzana zimehifadhiwa. Kagua vyanzo na kipindi chake.')));details.open=true;}
        if(warnings.includes('duplicate-filenames'))notes.append(mk('li','',local('Files sharing a name remain separate attachments. Review them in supporting documents.','Faili zenye jina moja bado ni nyaraka tofauti. Zikague kwenye nyaraka za ushahidi.')));
        if(warnings.some(w=>String(w).startsWith('intake-'))||warnings.includes('review-supporting-files')){notes.append(mk('li','',local('Supporting information still needs review.','Taarifa za ushahidi bado zinahitaji ukaguzi.')));details.open=true;}
        if(method==='local'&&gen.reason&&!['local-preparation','local-sufficient','supporting-evidence-review'].includes(gen.reason))notes.append(mk('li','',local('Intelligent generation was unavailable or could not be validated. The local draft keeps your wording.','Uzalishaji wa AI haukupatikana au haukuthibitishwa. Rasimu ya mfumo imehifadhi maneno yako.')));
        if(!notes.childElementCount)notes.append(mk('li','',local('No suggestions were added as confirmed requirements.','Hakuna mapendekezo yaliyoongezwa kama mahitaji yaliyothibitishwa.')));
      }
      status.textContent=confirmed?local('Confirmed scope','Muhtasari umethibitishwa'):hasGen?local('Review before confirming.','Kagua kabla ya kuthibitisha.'):source==='fallback'?local('Draft from this conversation · No AI generation.','Rasimu kutoka kwenye mazungumzo · Bila uzalishaji wa AI.'):source==='mock'?local('Simulated draft · Review before saving.','Rasimu ya majaribio · Kagua kabla ya kuhifadhi.'):local('Review before confirming.','Kagua kabla ya kuthibitisha.');

      api.texter?.minimize?.();
      api.suppressAssistant?.();
      fit();app.dataset.scopeDock='open';
      const composer=document.getElementById('inputArea');if(composer&&!composer.inert){composer.inert=true;blockedComposer=true;}
      if(!dialog.open)dialog.show();
      api.resize?.();form.querySelector('.qs-body').scrollTop=0;
      if(compatibilityActive)checkDocuments();
    }
    function closeDock(){
      clearPeriod();compatibilityActive=false;clearCompatibility();compatPanel.hidden=true;
      if(dialog.open)dialog.close();
      delete app.dataset.scopeDock;
      if(blockedComposer){const composer=document.getElementById('inputArea');if(composer)composer.inert=false;blockedComposer=false;}
      api.resize?.();
    }
    function reset(nextOwner=null){
      const preserve=Boolean(owner&&owner===nextOwner&&api.uid()===owner);
      epoch++;signature='';card.remove();current=null;owner=null;editing=null;preparedSelection=null;preparedGeneration=null;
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
      try{await navigator.clipboard.writeText(plain());status.textContent=local('Copied.','Imenakiliwa.')}
      catch{status.textContent=local('Copy unavailable. Select the text to copy it manually.','Haikuweza kunakiliwa. Chagua maandishi ili kuyanakili mwenyewe.')}
    };
    read.onclick=()=>{if(active())api.speak(plain())};
    form.addEventListener('input',e=>{if(periodApproval){clearPeriod();status.textContent=local('Scope changed. Review the reporting period again.','Muhtasari umebadilika. Kagua kipindi cha taarifa tena.');}
      if(compatibilityActive&&['objective','category','requirements','files','output'].includes(e.target.name))clearCompatibility(local('Scope changed. Check documents again before continuing.','Maelezo yamebadilika. Kagua nyaraka tena.'));});
    const showPeriodWarning=(check,signature)=>{
      const {outside,uncertain,conflict,issues}=check;
      const total=preparedSelection.sources.reduce((n,s)=>n+s.sectionIds.length,0),known=new Set(preparedSelection.sources.flatMap(s=>s.sectionIds.map(id=>s.attachmentId+':'+s.sha256+':'+id)));
      if(!Number.isSafeInteger(outside)||outside<0||!Number.isSafeInteger(uncertain)||uncertain<0||outside+uncertain>total||typeof conflict!=='boolean'||!Array.isArray(issues)||issues.length>8||issues.length!==Math.min(8,outside+uncertain)||new Set(issues.map(i=>i.attachmentId+':'+i.sha256+':'+i.sectionId)).size!==issues.length||issues.some(i=>!known.has(i.attachmentId+':'+i.sha256+':'+i.sectionId)||!['outside','uncertain'].includes(i.kind)))throw Error('Invalid period check');
      if(!outside&&!uncertain&&!conflict)return false;
      const copy=[];
      if(conflict)copy.push(local('Your objective and requirements specify different reporting periods.','Lengo na mahitaji yanataja vipindi tofauti.'));
      if(outside)copy.push(local(outside+' selected '+(outside===1?'section appears':'sections appear')+' outside the requested period.','Sehemu '+outside+' ziko nje ya kipindi kinachohitajika.'));
      if(uncertain)copy.push(local(uncertain+' selected '+(uncertain===1?'section has':'sections have')+' an unclear or mixed period.','Sehemu '+uncertain+' zina kipindi kisichoeleweka au vipindi tofauti.'));
      periodPanel.querySelector('[data-period-message]').textContent=copy.join(' ')+local(' Review your choices, or deliberately keep them.',' Kagua uteuzi wako au ukubali kwa hiari.');
      // File name and location come from the already inspected selection; no raw text or HTML.
      const list=periodPanel.querySelector('[data-period-issues]');list.replaceChildren();
      for(const issue of issues){
        const label=fastRecheck?.describeReference(issue);
        if(!label)continue;
        const row=document.createElement('li');row.textContent=label+' · '+(issue.kind==='outside'?local('Outside period','Nje ya kipindi'):local('Period unclear','Kipindi hakieleweki'));list.append(row);
      }
      if(outside+uncertain>issues.length){const row=document.createElement('li');row.textContent=local('And '+(outside+uncertain-issues.length)+' more. Review the selection.','Na nyingine '+(outside+uncertain-issues.length)+'. Kagua uteuzi.');list.append(row);}
      periodApproval=signature;periodPanel.hidden=false;save.hidden=true;status.textContent=local('Selection has not been saved.','Uteuzi bado haujahifadhiwa.');
      periodReview.focus({preventScroll:true});return true;
    };
    periodReview.onclick=()=>{
      if(!active()||saving||!periodApproval||!fastRecheck)return;
      const nextTask=editing,brief=values(),source=preparedSource,generation=preparedGeneration,ticket=epoch;
      closeDock();
      fastRecheck.open(nextTask,brief,()=>ticket===epoch&&valid()&&current.id===nextTask.id&&!dialog.open,
        (prepared,selection,summary)=>show(nextTask,prepared,source,selection,summary,generation),{clearNote:true});
    };
    periodContinue.onclick=()=>{if(periodApproval)submitScope(true);};
    form.onsubmit=e=>{e.preventDefault();submitScope(false);};
    async function submitScope(deliberate=false){
      if(!active()||saving||editing.scope_confirmed_at)return;
      const brief=values(),{id,revision}=editing,ticket=epoch;
      if(!brief.objective.trim()||!brief.output.trim()){
        status.textContent=local('Add an objective and expected output.','Ongeza lengo na matokeo yanayotarajiwa.');return;
      }
      if(compatibilityActive&&(!compatibilityState||compatibilityState.signature!==compatSignature()||
        (compatibilityState.assessment.blocking||compatibilityState.assessment.needsReview&&!compatibilityState.reviewed))){
        status.textContent=compatibilityBusy?local('Wait for document review.','Subiri ukaguzi wa nyaraka.'):compatibilityState?.assessment.blocking?local('Supply required evidence first.','Kamilisha ushahidi unaohitajika kwanza.'):local('Review the current documents first.','Kagua nyaraka za sasa kwanza.');
        compatPanel.scrollIntoView({block:'nearest'});return;
      }
      const documentApproval=compatibilityActive?{version:1,fingerprint:compatibilityState.assessment.fingerprint,reviewed:compatibilityState.reviewed}:null;
      saving=save.disabled=close.disabled=true;
      form.querySelector('.qs-body').inert=true;
      const signature=periodSignature(editing,brief,preparedSelection);
      const bypass=deliberate&&periodApproval===signature;
      clearPeriod();
      status.textContent=preparedSelection&&!bypass?local('Checking reporting period…','Inakagua kipindi cha taarifa…'):local('Saving scope…','Inahifadhi muhtasari…');
      try{
        if(preparedSelection&&!bypass){
          const check=await api.request('/api/workspace/tasks/'+encodeURIComponent(id)+'/fast-recheck/period-review?revision='+revision,{
            method:'POST',body:JSON.stringify({objective:brief.objective,instructions:compatibilityActive?brief.requirements.split('\n').filter(line=>!/^(?:Explanation for attachment|Maelezo ya nyaraka|User-supplied figure|Takwimu alizotoa mtumiaji):? /i.test(line)).join('\n'):brief.requirements,selection:preparedSelection})
          });
          if(ticket!==epoch||!active()||signature!==periodSignature(editing,values(),preparedSelection))return;
          if(check.id!==id||check.revision!==revision)throw Error('Invalid period check');
          if(showPeriodWarning(check,signature))return;
        }
        status.textContent=local('Saving scope…','Inahifadhi muhtasari…');
        const {task}=await api.request('/api/workspace/tasks/scope',{
          method:'POST',body:JSON.stringify({id,revision,brief,ready:true,...(preparedSelection?{fastRecheckSelection:preparedSelection}:{}),...(documentApproval?{documentCompatibilityApproval:documentApproval}:{}),...(preparedGeneration?.fingerprint?{generationFingerprint:preparedGeneration.fingerprint}:{})})
        });
        if(ticket!==epoch||!active())return;
        if(task?.id!==id||!task.scope_confirmed_at||!task.scope_brief)throw Error();
        closeDock();onSaved(task);api.toast(local('Scope brief confirmed','Muhtasari wa kazi umethibitishwa'));
      }catch(error){
        if(ticket===epoch&&error.code==='DOCUMENT_COMPATIBILITY_REVIEW'){clearCompatibility(local('Document review changed. Check again.','Ukaguzi wa nyaraka umebadilika. Kagua tena.'));status.textContent=local('Review the current documents before saving.','Kagua nyaraka zilizopo kabla ya kuhifadhi.');}
        else if(ticket===epoch&&error.code==='SCOPE_GENERATION_STALE')status.textContent=local('Conversation or supporting files changed. Copy your edits and reopen the Scope Brief.','Mazungumzo au nyaraka zimebadilika. Nakili marekebisho yako kisha fungua muhtasari tena.');
        else if(ticket===epoch&&error.code==='TASK_INTAKE_INCOMPLETE'&&typeof error.payload?.error==='string')status.textContent=error.payload.error+local(' Return to chat to supply the missing information.',' Rudi kwenye mazungumzo kutoa taarifa zinazohitajika.');
        else if(ticket===epoch)status.textContent=error.code==='FAST_RECHECK_SELECTION'&&[400,403,409,422].includes(error.status)&&typeof error.payload?.error==='string'?
          error.payload.error+local(' Your edits are still here.',' Marekebisho yako bado yapo.'):error.status===409?
          local('This task changed. Copy your edits, then reopen the latest version.','Kazi hii imebadilika. Nakili marekebisho yako kisha fungua toleo jipya.'):
          local('Scope not saved. Your edits and selection are still here. Check your connection and retry.','Muhtasari haujahifadhiwa. Marekebisho na uteuzi wako bado vipo. Kagua muunganisho wako na ujaribu tena.');
      }finally{
        saving=save.disabled=close.disabled=false;
        form.querySelector('.qs-body').inert=false;
      }
    }
    create.onclick=async()=>{
      if(!valid()||api.busy()||processing||dialog.open)return;
      if(current.scope_brief)return show(current,current.scope_brief);
      const info=inspect(api.turns(),{category:current.category}),ticket=epoch,task=current;
      const requestedIntake=intakeSignature(info);
      if(!info.ready&&!canReview(task,info))return;
      const uiSw=info.language==='sw'||document.documentElement.lang==='sw';const t=(en,sw)=>uiSw?sw:en;
      processing=true;api.hud(t('Creating scope brief…','Inaandaa muhtasari wa kazi…'));
      try{
        const result=await api.request('/api/workspace/tasks/scope/generate',{
          method:'POST',body:JSON.stringify({id:task.id,ready:true})
        });
        if(ticket!==epoch||!valid()||api.busy()||task.id!==current.id||dialog.open)return;
        const latest=inspect(api.turns(),{category:task.category});
        if((!latest.ready&&!canReview(task,latest))||result.id!==task.id||intakeSignature(latest)!==requestedIntake){api.toast(t('Task details changed. Reopen Create Scope Brief.','Taarifa za kazi zimebadilika. Fungua tena maandalizi ya muhtasari.'));return}
        const brief=result.brief;
        if(!brief||typeof brief.objective!=='string'||typeof brief.requirements!=='string'||typeof brief.output!=='string'||typeof brief.files!=='string'||brief.category!==task.category)throw Error('Scope draft could not be validated.');
        if(result.source==='fallback'&&result.labels?.length)brief.files=result.labels.join('\n');
        const nextTask={...task,revision:result.revision,document_compatibility_available:result.documentCompatibilityAvailable===true};
        if(result.fastRecheckAvailable===true&&fastRecheck){
          fastRecheck.open(nextTask,brief,()=>ticket===epoch&&valid()&&task.id===current.id&&!dialog.open,(prepared,selection,summary)=>show(nextTask,prepared,result.source,selection,summary,result.generation));
        }else show(nextTask,brief,result.source,null,null,result.generation);
      }catch(error){
        if(ticket===epoch)api.toast(error.code==='TASK_INTAKE_INCOMPLETE'&&typeof error.payload?.error==='string'?error.payload.error:error.message||t('Could not prepare scope. Please retry.','Muhtasari haukuandaliwa. Jaribu tena.'));
      }finally{processing=false;api.hide()}
    };
    function sync(task,uid){
      if(owner!==uid||current?.id!==task?.id)reset(uid);
      owner=uid;current=task;
      if(!valid()||api.busy()){card.remove();signature='';return}
      const turns=api.turns(),last=turns.at(-1);
      const info=inspect(turns,{category:task.category});
      if(compatibilityActive&&compatibilityState&&dialog.open&&compatibilityState.signature!==compatSignature()){
        clearCompatibility(local('Task details or supporting files changed. Reopen the current scope or check again.','Taarifa za kazi au faili za ushahidi zimebadilika. Fungua muhtasari tena au kagua upya.'));
      }
      const key=[task.id,task.revision,turns.length,last?.text,intakeSignature(info)].join('|');
      if(key===signature && (card.isConnected||!turns.length&&!task.scope_brief))return;
      signature=key;
      if(!turns.length&&!task.scope_brief){card.remove();return}
      const confirmed=!!task.scope_confirmed_at&&!!task.scope_brief;
      const reviewEarly=canReview(task,info);
      create.hidden=!confirmed&&!info.ready&&!reviewEarly;
      const t=(en,sw)=>info.language==='sw'||document.documentElement.lang==='sw'?sw:en;
      create.textContent=confirmed?t('View Scope Brief','Fungua muhtasari wa kazi'):reviewEarly?t('Review supporting documents','Kagua nyaraka za ushahidi'):t('Create Scope Brief','Andaa muhtasari wa kazi');
      ask.textContent=confirmed?'':info.ready?
        t('Create a Scope Brief when you are ready.','Andaa muhtasari wa kazi ukiwa tayari.'):info.lastKind==='ordinary'?'':info.question;
      // Do not echo a question that TEXTER has just asked in the transcript.
      if(last?.sender==='ai'&&ask.textContent&&String(last.text||'').includes(ask.textContent))ask.textContent='';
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

