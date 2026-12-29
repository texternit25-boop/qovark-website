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
    const status = form.querySelector('[role=status]');
    const usageButton=panel.querySelector('.qa-meter-details');usageButton.onclick=()=>api.quota?.open();
    let selectiveEvidence=false;
    let current, owner, ticket = 0, pending = false, loaded = false, reviewOnly=false, canProcess=false, pilot=false, submissionId=null,quotaBlocked=false,productionBeta=false,baseNotice="";

    function valid(epoch) {
      return epoch === ticket && owner && api.uid() === owner && current;
    }

    function close() {
      ticket++;
      owner = current = null;
      pending = loaded = canProcess = pilot = false;selectiveEvidence=false;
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
        term.textContent = label;
        definition.textContent = value;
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
      } catch(error) {
        if (!valid(epoch)) return;
        status.textContent = error.message || 'Could not load this task.';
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
      submit.disabled=!canProcess||blocked||intakeBlocked;
      submit.textContent=!canProcess||blocked?'Analysis unavailable':intakeBlocked?'Check supporting files':confirmation.hidden?'Submit for Deep Analysis':'Confirm and submit';
      status.textContent=blocked?api.quota.reason('analysis'):intakeBlocked?(confirmedIssue||uploadStatus.issue?.()||'Preparing files…'):baseNotice;
    }
    api.quota?.subscribe(applyQuota);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!valid(ticket) || pending) return;
      if (!loaded) return open(current,{review:reviewOnly});
      if (loaded !== true) return showPages(loaded);
      if (reviewOnly || !canProcess) return;
      if(api.quota?.blocked('analysis')){api.quota.open();applyQuota();return;}
      if(!pilot&&(window.QovarkInputLimits?.deepFileIssue(confirmedSourceSizes,{...effectiveLimits,allowUnknown:true})||uploadStatus.ready?.()===false)){applyQuota();return;}
      if (confirmation.hidden) {
        confirmation.hidden = false;
        submit.textContent = 'Confirm and submit';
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

