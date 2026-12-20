(function () {
  window.mountWorkspaceReports = function (api) {
    const pages = document.getElementById('pagesView');
    const root = document.createElement('section');
    root.className = 'task-report';
    root.hidden = true;
    root.setAttribute('aria-labelledby','taskReportTitle');
    root.innerHTML = "<header class=\"tr-head\">\n  <button type=\"button\" data-library>← My Pages</button>\n  <h1 id=\"taskReportTitle\">Report</h1><p class=\"tr-meta\"></p>\n  <div class=\"tr-versions\" aria-label=\"Report versions\">\n    <button type=\"button\" data-kind=\"draft\" aria-pressed=\"true\">Drafts</button>\n    <button type=\"button\" data-kind=\"final\" aria-pressed=\"false\">Final Reports</button>\n    <label>Version <select name=\"version\" aria-label=\"Report version\"></select></label>\n  </div>\n  <div class=\"tr-actions\">\n    <button type=\"button\" name=\"copy\">Copy</button><button type=\"button\" name=\"read\">Read Aloud</button>\n    <label>Format <select name=\"format\" aria-label=\"Export format\"></select></label>\n    <button type=\"button\" name=\"export\">Export</button>\n    <button type=\"button\" data-revise hidden>Revise</button>\n    <button type=\"button\" data-approve hidden>Approve Final Report</button>\n  </div>\n  <form class=\"tr-revision\" hidden>\n    <label>Correction instructions<textarea name=\"correction\" required maxlength=\"10000\" rows=\"4\"></textarea></label>\n    <label>Additional supporting files<input name=\"files\" type=\"file\" multiple></label>\n    <label class=\"tr-credit\"><input name=\"credit\" type=\"checkbox\" required> Reserve 1 simulated credit for this revision</label>\n    <button type=\"submit\">Confirm and start revision</button>\n  </form>\n  <section class=\"tr-approval\" hidden>\n    <p></p><button type=\"button\" data-cancel-approve>Cancel</button>\n    <button type=\"button\" data-confirm-approve>Confirm final approval</button>\n  </section>\n  <p role=\"status\" aria-live=\"polite\"></p>\n</header>\n<article class=\"tr-document\" aria-label=\"Report content\"></article>";
    pages.append(root);
    const get = selector => root.querySelector(selector);
    const article = get('article'), status = get('[role=status]'), versionMenu = get('select[name=version]');
    const revision = get('form'), approve = get('.tr-approval');
    const time = value => value ? new Date(value).toLocaleString() : '—';
    const state = {id:null,owner:null,kind:'draft',version:null,item:null,report:null,list:null,epoch:0,selection:0};
    let submitting = false, approvePending = false, revisionRequest = null;
    const sessionKey = uid => 'qovarkTaskReport:'+uid;
    const endpoint = () => '/api/workspace/tasks/'+state.id+'/reports';
    const current = epoch => epoch===state.epoch && state.id && state.owner===api.uid();
    const changed = () => window.dispatchEvent(new Event('qovark-task-saved'));
    const formatOptions = [['pdf','PDF'],['docx','Word'],['xlsx','Excel'],['txt','Plain Text'],['html','HTML'],['csv','CSV']];
    for (const [format,label] of formatOptions) get('select[name=format]').add(new Option(label,format));

    function note(text) { status.textContent=text; }

    function resetForms() {
      revision.reset();
      revision.hidden=true;
      revisionRequest=null;
      approve.hidden=true;
      submitting=approvePending=false;
      for (const input of revision.elements) input.disabled=false;
      get('[data-confirm-approve]').disabled=false;
    }

    function close(clearSession=true) {
      if (clearSession && state.owner) {
        try { sessionStorage.removeItem(sessionKey(state.owner)); } catch {}
      }
      state.epoch++;
      state.selection++;
      state.id=state.owner=state.version=state.report=state.item=state.list=null;
      resetForms();
      root.hidden=true;
      pages.classList.remove('has-task-report');
      article.replaceChildren();
      note('');
      api.stop();
    }

    function setContent(text) {
      if (!text) article.replaceChildren();
      else article.innerHTML=api.markdown(text);
    }

    function showActions() {
      const ready=Boolean(state.report), already=state.list?.approvals.some(item=>item.version===state.version);
      const pending=state.list?.versions.some(item=>item.credit_status==='reserved');
      for (const name of ['copy','read','format','export']) get('[name='+name+']').disabled=!ready;
      get('[data-revise]').hidden=!ready;
      get('[data-revise]').disabled=!!pending;
      get('[data-approve]').hidden=!ready||state.kind==='final'||already;
      get('[data-approve]').disabled=!!pending;
      get('.tr-approval').hidden ||= !ready || !!pending;
    }

    function updateVersions() {
      const list=state.list;
      const drafts=list?.versions || [];
      const finals=list?.approvals || [];
      get('[data-kind=draft]').textContent='Drafts ('+drafts.filter(item=>item.credit_status==='settled').length+')';
      get('[data-kind=final]').textContent='Final Reports ('+finals.length+')';
      for (const button of root.querySelectorAll('[data-kind]'))
        button.setAttribute('aria-pressed',String(button.dataset.kind===state.kind));
      const items=state.kind==='draft'?drafts:finals;
      versionMenu.replaceChildren();
      for (const item of items) {
        const label=item.credit_status==='reserved'?' · Processing':item.credit_status==='released'?' · Interrupted':'';
        versionMenu.add(new Option('Version '+item.version+label,item.version));
      }
      versionMenu.disabled=!items.length;
      if (state.version) versionMenu.value=String(state.version);
      return items;
    }

    async function load(selection=null) {
      const epoch=state.epoch;
      const result=await api.request(endpoint());
      if (!current(epoch)) return;
      state.list=result;
      get('#taskReportTitle').textContent=result.task.name;
      const items=updateVersions();
      const target=items.find(item=>item.version===selection) ||
        (state.kind==='draft' && items.find(item=>item.credit_status==='settled')) || items[0];
      const pending=result.versions.find(item=>item.credit_status==='reserved');
      if (pending?.document_id) api.watch(pending.document_id,result.task.name,pending.version);
      await display(target || null);
    }

    async function display(item) {
      const epoch=state.epoch, selection=++state.selection, kind=state.kind;
      state.item=item;
      state.version=item?.version ?? null;
      state.report=null;
      resetForms();
      setContent('');
      showActions();
      get('.tr-meta').textContent='';
      if (!item) {
        note(kind==='final'?'This task has no approved reports.':'This task has no drafts yet.');
        return;
      }
      versionMenu.value=String(item.version);
      get('.tr-meta').textContent='Created '+time(item.created_at || item.draft_created_at)+
        ' · Modified '+time(item.document?.updated_at || item.draft_updated_at)+
        (item.approved_at?' · Approved '+time(item.approved_at):'');
      if (item.credit_status && item.credit_status!=='settled') {
        note(item.credit_status==='released'?'Analysis stopped. Any saved partial draft is retained.':'Connecting to the saved analysis…');
        if (item.document_id) api.watch(item.document_id,state.list.task.name,item.version);
        return;
      }

      note('Opening version '+item.version+'…');
      try {
        const {report}=await api.request(endpoint()+'/'+item.version+'?kind='+kind);
        if (!current(epoch)||selection!==state.selection) return;
        state.report=report;
        setContent(report.content);
        const pending=state.list.versions.find(entry=>entry.credit_status==='reserved');
        note(pending?'Version '+pending.version+' is processing. Select it to see the draft.':'');
      } catch (error) {
        if (current(epoch)&&selection===state.selection) note(error.message || 'Could not open this version.');
      } finally {
        if (current(epoch)&&selection===state.selection) showActions();
      }
    }

    async function open(task,kind='draft',selection=null) {
      const uid=api.uid();
      if (!uid || !task?.id) return;
      close(false);
      state.id=task.id;
      state.owner=uid;
      state.kind=kind;
      const epoch=state.epoch;
      return api.open(async()=>{
        if (!current(epoch)) return;
        try { sessionStorage.setItem(sessionKey(uid),task.id); } catch {}
        root.hidden=false;
        pages.classList.add('has-task-report');
        get('#taskReportTitle').textContent=task.name || 'Report';
        updateVersions();
        showActions();
        note('Loading report versions…');
        try { await load(selection); }
        catch (error) { if(current(epoch))note(error.message || 'Could not load report versions.'); }
      });
    }

    function onProgress(event) {
      const {uid,id,snapshot}=event.detail || {};
      if (uid!==api.uid() || uid!==state.owner || !state.list) return;
      const item=state.list.versions.find(version=>version.document_id===id);
      if (!item) return;
      const active=state.kind==='draft' && item.version===state.version;
      if (active && !state.report) {
        if (snapshot.draftSnapshot) setContent(snapshot.draftSnapshot);
        note(snapshot.message || String(snapshot.stage || '').replaceAll('_',' '));
      }
      if (item.credit_status==='reserved' && ['completed','failed'].includes(snapshot.status)) {
        const epoch=state.epoch;
        item.credit_status=snapshot.status==='completed'?'settled':'released';
        changed();
        load(state.version).catch(error=>{if(current(epoch))note(error.message || 'Could not refresh saved versions.');});
      }
    }

    for (const button of root.querySelectorAll('[data-kind]')) button.onclick=()=>{
      if (!current(state.epoch) || button.dataset.kind===state.kind || submitting || approvePending) return;
      state.kind=button.dataset.kind;
      const items=updateVersions();
      display((state.kind==='draft'&&items.find(item=>item.credit_status==='settled'))||items[0]||null);
    };
    versionMenu.onchange=()=>{
      const number=Number(versionMenu.value);
      const items=state.kind==='draft'?state.list?.versions:state.list?.approvals;
      display(items?.find(item=>item.version===number)||null);
    };
    get('[data-library]').onclick=close.bind(null,true);
    get('[data-revise]').onclick=()=>{
      approve.hidden=true;
      revision.hidden=!revision.hidden;
      if(!revision.hidden)revision.elements.correction.focus();
    };
    get('[data-approve]').onclick=()=>{
      revision.hidden=true;
      approve.hidden=false;
      get('.tr-approval p').textContent='Approve version '+state.version+' and save it in Final Reports?';
      get('[data-confirm-approve]').focus();
    };
    get('[data-cancel-approve]').onclick=()=>{approve.hidden=true;get('[data-approve]').focus();};
    get('[data-confirm-approve]').onclick=async()=>{
      if (!current(state.epoch)||!state.report||approvePending) return;
      const epoch=state.epoch, selection=state.selection, number=state.version;
      approvePending=get('[data-confirm-approve]').disabled=true;
      try {
        await api.request(endpoint()+'/'+number+'/approve',{method:'POST',body:JSON.stringify({confirmApproval:true})});
        if (!current(epoch)||selection!==state.selection) return;
        state.kind='final';
        changed();
        await load(number);
        if(current(epoch)) note('Version '+number+' approved and saved.');
      } catch (error) {
        if(current(epoch)&&selection===state.selection)note(error.message || 'Could not confirm approval.');
      } finally {
        if (current(epoch)&&selection===state.selection)approvePending=get('[data-confirm-approve]').disabled=false;
      }
    };

    revision.onsubmit=async event=>{
      event.preventDefault();
      if (!current(state.epoch)||!state.report||submitting||!revision.elements.credit.checked) return;
      const epoch=state.epoch, selection=state.selection;
      const body=new FormData(revision);
      if (!revision.elements.files.files.length) body.delete('files');
      body.delete('credit');
      body.set('creditConfirmed','true');
      revisionRequest ||= crypto.randomUUID();
      body.set('requestId',revisionRequest);
      submitting=true;
      for(const input of revision.elements)input.disabled=true;
      versionMenu.disabled=true;
      note('Submitting the revision…');
      try {
        const result=await api.request(endpoint()+'/'+state.version+'/revise',{method:'POST',body});
        if(!current(epoch)||selection!==state.selection)return;
        state.kind='draft';
        changed();
        await load(result.revision.version);
      } catch(error) {
        if(current(epoch)&&selection===state.selection)note(error.message || 'Could not confirm submission. Retry to recover it.');
      } finally {
        if(current(epoch)&&selection===state.selection) {
          submitting=false;
          for(const input of revision.elements)input.disabled=false;
          versionMenu.disabled=false;
        }
      }
    };
    revision.elements.correction.oninput=revision.elements.files.onchange=()=>{revisionRequest=null;};

    get('[name=copy]').onclick=async()=>{
      try { if (state.report) await navigator.clipboard.writeText(state.report.content); }
      catch { note('Clipboard is unavailable. Select the report text to copy.'); return; }
      if(state.report)note('Report copied.');
    };
    get('[name=read]').onclick=()=>{if(state.report)api.speak(article.innerText);};
    get('[name=export]').onclick=async()=>{
      if(!state.report) return;
      const epoch=state.epoch, selection=state.selection, format=get('[name=format]').value;
      const button=get('[name=export]');
      button.disabled=true;
      try {
        await api.export(endpoint()+'/'+state.version+'/export',state.kind,format,state.report);
        if(current(epoch)&&selection===state.selection)note('Export prepared.');
      } catch(error) {
        if(current(epoch)&&selection===state.selection)note(error.message || 'Export failed. Your saved report remains available.');
      } finally {
        if(current(epoch)&&selection===state.selection)button.disabled=false;
      }
    };
    window.addEventListener('qovark-report-progress',onProgress);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&state.id&&pages.classList.contains('active')&&!submitting&&!approvePending&&revision.hidden)load(state.version).catch(()=>{});
    });
    return {open,close,restore(){
      const uid=api.uid();
      let id;
      try { if(uid) id=sessionStorage.getItem(sessionKey(uid)); } catch {}
      if(id) open({id});
    }};
  };
})();
