(function () {
  window.mountWorkspaceUpload = function (input, title, options={}) {
    const field = document.createElement('div');
    field.className = 'workspace-upload';
    input.before(field);
    field.innerHTML = '<button type="button" class="page-action-btn"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span></span></button><ul></ul><small role="status"></small>';
    const choose = field.querySelector('button');
    const list = field.querySelector('ul');
    const status = field.querySelector('[role=status]');
    choose.querySelector('span').textContent = title;
    choose.onclick = () => input.click();
    input.classList.add('workspace-upload-input');
    input.tabIndex = -1;
    input.setAttribute('aria-label', title);
    input.addEventListener('invalid', () => {
      status.textContent = 'Select a file to continue.';
      choose.focus();
    });
    function paint() {
      const files = Array.from(input.files);
      choose.disabled = input.disabled;
      list.replaceChildren();
      for (const [index, file] of files.entries()) {
        const row = document.createElement('li');
        const icon = document.createElement('span');
        icon.className = 'qovark-attachment-file-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Z"/><path d="M13 3v7h7M8 14h8M8 17h6"/></svg>';
        const label = document.createElement('div');
        label.className = 'qv-upload-file-info';
        const name = document.createElement('strong');
        name.textContent = file.name;
        const size = file.size < 1024 ? file.size + ' B' : file.size < 1048576 ?
          (file.size / 1024).toFixed(1) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB';
        const caption = document.createElement('small');
        caption.textContent = size;
        label.append(name, caption);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'page-action-btn qv-upload-remove';
        remove.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg>';
        remove.title = 'Remove ' + file.name;
        remove.setAttribute('aria-label', 'Remove ' + file.name);
        remove.disabled = input.disabled;
        remove.onclick = () => {
          const selection = new DataTransfer();
          files.forEach((item, i) => { if (i !== index) selection.items.add(item); });
          input.files = selection.files;
          input.dispatchEvent(new Event('change', {bubbles:true}));
          (list.children[index]?.lastElementChild || choose).focus();
        };
        row.append(icon, label, remove);
        list.append(row);
      }
    }
    let version=0,phase="empty",problem="";
    function state(next,issue=""){
      phase=next;problem=issue;
      field.toggleAttribute("data-preparing",phase==="preparing");
      field.toggleAttribute("data-invalid",phase==="invalid");
      status.textContent=issue||(phase==="preparing"?"Preparing files…":phase==="ready"?"Ready to send":options.hint||"Up to 5 files · 20 MB each · 50 MB total");
      options.onState?.({phase,issue,ready:phase==="ready"||phase==="empty"});
    }
    async function selected(){
      const files=Array.from(input.files),ticket=++version;
      paint();
      if(!files.length){state("empty");return;}
      const validate=options.validate||((list)=>window.QovarkInputLimits.deepFileIssue(list));
      const issue=validate(files);
      if(issue){state("invalid",issue);return;}
      state("preparing");
      try{
        for(const file of files){
          const bytes=await file.arrayBuffer();
          if(ticket!==version)return;
          if(bytes.byteLength!==file.size||!bytes.byteLength)throw Error("Could not read "+file.name+".");
          const contentIssue=options.validateBytes?.(bytes,file);
          if(contentIssue)throw Error(contentIssue);
        }
        if(ticket===version)state("ready");
      }catch(error){if(ticket===version)state("invalid",error?.message||"Could not prepare the selected files.");}
    }
    input.addEventListener('change', selected);
    input.form?.addEventListener('reset', () => {version++;queueMicrotask(selected);});
    new MutationObserver(paint).observe(input, {attributes:true,attributeFilter:['disabled']});
    queueMicrotask(selected);
    const update=text=>{if(input.files.length&&phase==="ready")status.textContent=text;};
    update.ready=()=>phase==="ready"||phase==="empty"&&!input.files.length;
    update.issue=()=>problem||(phase==="preparing"?"Preparing files…":"");
    update.recheck=selected;
    return update;
  };
})();

(function(){
  'use strict';
  if(!window.HTMLDialogElement||typeof HTMLDialogElement.prototype.showModal!=='function')return;
  const records=new Map();
  let modal=null,current=null,queued=false;
  const labels={briefFormat:'Report format',deepWorkPreviewSourceSelect:'Attached file',voiceSelect:'Choose a voice',qovarkFeedbackArea:'Feedback area',qovarkFeedbackSentiment:'Feedback type'};
  function labelFor(select){
    const explicit=select.getAttribute('aria-label')||labels[select.id];
    if(explicit)return explicit;
    const label=select.labels?.[0]||select.closest('label');
    if(label){const copy=label.cloneNode(true);copy.querySelectorAll('select,button,.qv-select-trigger').forEach(n=>n.remove());const title=copy.textContent.trim();if(title)return title;}
    return select.name||'Choose an option';
  }
  function isVisible(select){return select.isConnected&&!select.hidden&&getComputedStyle(select).display!=='none'&&getComputedStyle(select).visibility!=='hidden'&&select.getClientRects().length>0;}
  function canEnhance(select){return !select.multiple&&select.size<=1&&select.getAttribute('aria-hidden')!=='true'&&!select.classList.contains('report-export-format-state')&&isVisible(select);}
  function getSignature(s){return JSON.stringify([s.selectedIndex,s.disabled,[...s.options].map(o=>[o.value,o.textContent,o.disabled,o.hidden,o.parentElement?.disabled])]);}
  function makeModal(){
    if(modal)return modal;
    modal=document.createElement('dialog');modal.className='qv-picker-dialog';modal.id='qovarkSelectPicker';modal.setAttribute('aria-labelledby','qovarkSelectPickerTitle');
    modal.innerHTML='<header><div><small>QOVARK</small><h2 id="qovarkSelectPickerTitle">Choose an option</h2></div><button type="button" class="qv-picker-close" aria-label="Close choices">×</button></header><div class="qv-picker-options" role="group" aria-label="Available options"></div>';
    document.body.append(modal);
    modal.querySelector('.qv-picker-close').onclick=()=>closePicker();
    modal.addEventListener('cancel',e=>{e.preventDefault();closePicker();});
    modal.addEventListener('close',()=>{if(!modal.open&&current)finishClose();});
    modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePicker();}});
    modal.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker();return;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      const options=[...modal.querySelectorAll('.qv-picker-option:not(:disabled)')];if(!options.length)return;
      const i=options.indexOf(document.activeElement);let next=e.key==='Home'?0:e.key==='End'?options.length-1:e.key==='ArrowDown'?(i+1)%options.length:(i<0?options.length-1:(i-1+options.length)%options.length);
      e.preventDefault();options[next].focus();
    });
    return modal;
  }
  function finishClose(){
    const was=current;current=null;if(!was)return;
    was.button.setAttribute('aria-expanded','false');if(was.button.isConnected&&!was.button.hidden&&!was.button.disabled)was.button.focus({preventScroll:true});
  }
  function closePicker(){if(modal?.open)modal.close();finishClose();}
  function renderChoices(record,focus=false){
    if(!modal)return;
    const select=record.select,list=modal.querySelector('.qv-picker-options');modal.querySelector('h2').textContent=labelFor(select);list.replaceChildren();
    let lastGroup=null;
    [...select.options].forEach((option,index)=>{
      if(option.hidden||option.parentElement?.hidden)return;
      if(option.parentElement?.tagName==='OPTGROUP'&&option.parentElement!==lastGroup){lastGroup=option.parentElement;const heading=document.createElement('div');heading.className='qv-picker-group';heading.textContent=lastGroup.label;list.append(heading);}
      const btn=document.createElement('button');btn.type='button';btn.className='qv-picker-option';btn.dataset.index=String(index);
      btn.disabled=option.disabled||option.parentElement?.disabled===true;btn.setAttribute('aria-pressed',String(index===select.selectedIndex));
      const title=document.createElement('span');title.textContent=option.textContent||option.label||'Unnamed option';const check=document.createElement('span');check.className='qv-picker-check';check.textContent=index===select.selectedIndex?'✓':'';check.setAttribute('aria-hidden','true');
      btn.append(title,check);list.append(btn);
      btn.onclick=()=>{
        if(current!==record||select.disabled||!select.isConnected||option.disabled||option.parentElement?.disabled||select.options[index]!==option)return;
        const changed=select.selectedIndex!==index;select.selectedIndex=index;closePicker();syncRecord(record);
        if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
        queueScan();
      };
    });
    if(!list.querySelector('button')){const empty=document.createElement('p');empty.className='qv-picker-empty';empty.textContent='No choices available.';list.append(empty);}
    if(focus){const selected=list.querySelector('.qv-picker-option[aria-pressed=true]:not(:disabled)')||list.querySelector('.qv-picker-option:not(:disabled)');(selected||modal.querySelector('.qv-picker-close')).focus({preventScroll:true});selected?.scrollIntoView({block:'nearest'});}
  }
  function openPicker(record){
    if(record.select.disabled||record.button.hidden||!isVisible(record.select))return;
    if(current===record&&modal?.open)return;
    if(current)closePicker();
    if(document.querySelector('#blurLayer.active,#qovarkAppLockShield[style*="display: flex"]'))return;
    const d=makeModal();current=record;record.button.setAttribute('aria-expanded','true');renderChoices(record);
    try{d.showModal();renderChoices(record,true);}catch{finishClose();}
  }
  function syncRecord(record){
    const {select,button,text}=record;
    if(!select.isConnected){if(current===record)closePicker();button.remove();records.delete(select);return;}
    const visible=isVisible(select),disabled=select.disabled||select.matches(':disabled');button.hidden=!visible;button.disabled=disabled;
    const selected=select.selectedOptions[0];text.textContent=selected?.textContent||selected?.label||'Choose an option';
    button.setAttribute('aria-label',labelFor(select)+': '+text.textContent);
    if(select.validity?.valid)button.removeAttribute('aria-invalid');
    const next=getSignature(select);if(current===record){if(!visible||disabled||document.querySelector('#blurLayer.active,#qovarkAppLockShield[style*="display: flex"]'))closePicker();else if(record.signature!==next)renderChoices(record,true);}
    record.signature=next;
  }
  function enhance(select){
    if(records.has(select)||!canEnhance(select))return;
    const button=document.createElement('button');button.type='button';button.className='qv-select-trigger';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','qovarkSelectPicker');
    const text=document.createElement('span');text.className='qv-select-value';const arrow=document.createElement('span');arrow.className='qv-select-chevron';arrow.setAttribute('aria-hidden','true');button.append(text,arrow);
    select.after(button);select.classList.add('qv-select-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
    const record={select,button,text,signature:''};records.set(select,record);
    button.onclick=e=>{e.preventDefault();e.stopPropagation();openPicker(record);};
    button.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openPicker(record);}});
    select.addEventListener('focus',()=>{if(!button.hidden&&!button.disabled)button.focus({preventScroll:true});});
    select.addEventListener('click',e=>{e.preventDefault();openPicker(record);});
    select.addEventListener('input',()=>syncRecord(record));select.addEventListener('change',()=>syncRecord(record));
    select.addEventListener('invalid',e=>{e.preventDefault();button.setAttribute('aria-invalid','true');if(!button.hidden)button.focus();});
    select.form?.addEventListener('reset',()=>queueMicrotask(()=>syncRecord(record)));
    syncRecord(record);
  }
  function scan(){queued=false;for(const record of records.values())syncRecord(record);document.querySelectorAll('select:not(.qv-select-native)').forEach(enhance);}
  function queueScan(){if(queued)return;queued=true;requestAnimationFrame(scan);}
  window.addEventListener('keydown',event=>{if(modal?.open&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();closePicker();}},true);
  function init(){scan();new MutationObserver(changes=>{
    if(changes.some(m=>m.target instanceof Element&&(m.target.matches('select,option,optgroup,dialog')||m.target.querySelector('select')||[...m.addedNodes].some(n=>n instanceof Element&&(n.matches('select')||n.querySelector('select'))))))queueScan();
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden','style','class','selected','aria-hidden','open']});
    setInterval(()=>{if(document.visibilityState==='visible')for(const rec of records.values())syncRecord(rec);},500);
  }
  if(document.body)init();else document.addEventListener('DOMContentLoaded',init,{once:true});
})();
