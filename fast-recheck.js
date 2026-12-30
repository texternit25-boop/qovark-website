(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.QovarkFastRecheck=api;
})(globalThis,function(){
 'use strict';
 const key=(file,node)=>file.id+':'+file.hash+':'+node.id;
 const displayFileName=(file,files)=>files.filter(f=>f.name===file.name).length>1?file.name+' · '+file.id.slice(-6):file.name;
 const leaves=node=>node.children?.length?node.children.flatMap(leaves):[node];
 const fileLeaves=file=>(file.sections||[]).flatMap(leaves);
 const allKeys=files=>files.flatMap(file=>fileLeaves(file).map(n=>key(file,n)));
 const fileLabel=(file,files,sw=false)=>(sw?'Faili ':'File ')+(files.indexOf(file)+1)+' · '+String(file.name).replace(/[\r\n\t]/g,' ');
 const replacementCandidates=(files,old)=>files.filter(f=>f.id!==old.id&&f.hash&&fileLeaves(f).length);
 function replaceSavedFile(files,oldRef,newRef,selected,excluded,excludedFiles){
  const find=ref=>files.find(f=>f.id===ref.id&&f.hash===ref.hash);
  const old=find(oldRef),next=find(newRef);
  if(!old||!next||!fileLeaves(old).some(n=>selected.has(key(old,n)))||!replacementCandidates(files,old,selected,excluded,excludedFiles).includes(next))throw Error('Choose a current, readable replacement file.');
  let state=manualSelection(files,selected,excluded,excludedFiles,fileLeaves(old).map(n=>key(old,n)),false);
  return fileLeaves(next).some(n=>selected.has(key(next,n)))?state:manualSelection(files,state.selected,state.excluded,state.excludedFiles,fileLeaves(next).map(n=>key(next,n)),true);
 }
 const sectionCounts=(files,selected)=>{const keys=allKeys(files);return {selected:keys.filter(id=>selected.has(id)).length,available:keys.length};};
 const countsLabel=counts=>counts.selected+' of '+counts.available+' sections selected';
 const checked=(file,node,selected)=>{const ids=leaves(node).map(n=>key(file,n)),count=ids.filter(id=>selected.has(id)).length;return {all:ids.length>0&&ids.length===count,some:count>0};};
 function toggle(file,node,selected,value){
  const next=new Set(selected);for(const n of leaves(node)){const id=key(file,n);if(value)next.add(id);else next.delete(id);}return next;
 }
 function keepSelections(previous,files,selected){
  const known=new Set(allKeys(previous)),next=new Set();
  for(const id of allKeys(files))if(!known.has(id)||selected.has(id))next.add(id);
  return next;
 }
 function frontier(files,selected,depth){
  const rows=[];
  function visit(file,node,level){
   const state=checked(file,node,selected);
   if(level<depth&&node.children?.length&&state.some)for(const child of node.children)visit(file,child,level+1);
   else if(level>=depth||state.some)rows.push({file,node,state});
  }
  for(const file of files)for(const n of file.sections||[])visit(file,n,0);
  return rows;
 }
 function focusPlan(files,selected){
  const focus=[],excluded=[];
  for(const file of files){
   const refs=[];
   function visit(node){
    const state=checked(file,node,selected);
    if(state.all)refs.push({section:node.title,location:node.location});
    else if(state.some)for(const sub of node.children||[])visit(sub);
   }
   for(const node of file.sections||[])visit(node);
   if(refs.length)focus.push({file:displayFileName(file,files),references:refs});
   else if(file.sections?.length)excluded.push(displayFileName(file,files));
  }
  return {focus,excludedFromFocus:excluded,uninspected:files.filter(f=>f.status!=='readable').map(f=>({file:displayFileName(f,files),status:f.status}))};
 }
 function buildSelection(files,selected){
  const sources=[];
  for(const file of files){const sectionIds=fileLeaves(file).filter(n=>selected.has(key(file,n))).map(n=>n.id);
   if(sectionIds.length)sources.push({attachmentId:file.id,sha256:file.hash,sectionIds});
  }
  if(!sources.length)throw Error('Select at least one readable section to continue.');
  return {version:1,sources};
 }
 function applyFocus(brief,files,selected,note){
  // Only the user's own words belong in the editable instructions. The
  // separate selection sent at confirmation contains references, never text.
  buildSelection(files,selected);
  const next={...brief,requirements:[brief.requirements,note.trim()?note.trim():''].filter(Boolean).join('\n\n')};
  if(next.requirements.length>24000||new TextEncoder().encode(JSON.stringify(next)).length>65000)throw Error('The scope is too long. Shorten your additional instructions.');
  return next;
 }
 // A suggestion response contains only existing hash-qualified leaf IDs and
 // short plain-text reasons. Reject changes, duplicate IDs, and unknown leaves.
 function validateSuggestions(result,task,files){
  if(!result||result.id!==task.id||result.revision!==task.revision||!['matched','uncertain','no-match'].includes(result.status)||!Array.isArray(result.sources)||!Array.isArray(result.matches)||result.matches.length>32||result.sources.length!==files.length)throw Error('Suggestions could not be confirmed for the current files.');
  const known=new Map(),byFile=new Map();
  for(const file of files){
   byFile.set(file.id,file);
   function visit(node,headings){
    if(node.children?.length){for(const child of node.children)visit(child,[...headings,node.title]);return;}
    known.set(key(file,node),{file,node,heading:headings.filter(h=>!/^Page \d+$|^Table$|^Worksheet$/.test(h)).at(-1)||node.title});
   }
   for(const node of file.sections||[])visit(node,[]);
  }
  const sourceSet=new Set();
  for(const source of result.sources){
   const file=byFile.get(source.attachmentId);
   if(!file||sourceSet.has(file.id)||file.hash!==source.sha256||fileLeaves(file).length!==source.sectionCount)throw Error('The supporting files changed. Reopen Fast Recheck.');
   sourceSet.add(file.id);
  }
  const seen=new Set(),matches=[];
  for(const match of result.matches){
   const id=match.attachmentId+':'+match.sha256+':'+match.sectionId,found=known.get(id);
   if(!found||seen.has(id)||!Array.isArray(match.reasons)||!match.reasons.length||match.reasons.length>3||!match.reasons.every(r=>typeof r==='string'&&r.length<=180))throw Error('A suggested section is unavailable. Reopen Fast Recheck.');
   if(match.confidence!==undefined&&!['strong','optional'].includes(match.confidence))throw Error('A suggested section needs review.');
   seen.add(id);matches.push({...found,id,reasons:match.reasons,confidence:match.confidence==='strong'?'strong':'optional'});
  }
  if((result.status==='matched')!==Boolean(matches.length))throw Error('Suggestions could not be confirmed.');
  const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  return {status:result.status,matches,weakMatches:count(result.weakMatches),totalMatches:count(result.totalMatches),limitedFiles:count(result.limitedFiles),truncated:result.truncated===true,periodExcluded:count(result.periodExcluded),reason:typeof result.reason==='string'?result.reason.slice(0,240):''};
 }
 const snapshotSelection=(selected,depth,collapsed,excluded=new Set(),excludedFiles=new Set())=>({selected:new Set(selected),depth,collapsed:new Set(collapsed),excluded:new Set(excluded),excludedFiles:new Set(excludedFiles)});
 const isExcluded=(m,excluded,excludedFiles)=>excluded.has(m.id)||excludedFiles.has(m.file.id);
 const defaultProposal=(matches,excluded,excludedFiles)=>new Set(matches.filter(m=>m.confidence==='strong'&&!isExcluded(m,excluded,excludedFiles)).map(m=>m.id));
 // Manual exclusions are separate from ordinary unselected items. Re-reading a
 // revision never reuses stale leaf IDs; changed sources with exclusions stay
 // blocked until the user deliberately restores them.
 function reconcileSelection(previous,files,selected,excluded,excludedFiles,initial=false){
  const old=new Map(previous.map(f=>[f.id,f])),next=new Set(),blocked=new Set(),blockedFiles=new Set();
  for(const file of files){
   const before=old.get(file.id),ids=fileLeaves(file).map(n=>key(file,n));
   const oldIds=before?fileLeaves(before).map(n=>key(before,n)):[];
   const whole=excludedFiles.has(file.id),changed=before&&before.hash!==file.hash&&oldIds.some(id=>excluded.has(id));
   if(whole||changed){blockedFiles.add(file.id);ids.forEach(id=>blocked.add(id));continue;}
   for(const id of ids){if(excluded.has(id))blocked.add(id);else if(initial||selected.has(id))next.add(id);}
  }
  return {selected:next,excluded:blocked,excludedFiles:blockedFiles};
 }
 function manualSelection(files,selected,excluded,excludedFiles,ids,value){
  const next=new Set(selected),blocked=new Set(excluded),whole=new Set(excludedFiles),changed=new Set(ids);
  for(const f of files)if(whole.has(f.id))for(const n of fileLeaves(f))blocked.add(key(f,n));
  for(const file of files){
   const keys=fileLeaves(file).map(n=>key(file,n)),affected=keys.filter(id=>changed.has(id));if(!affected.length)continue;
   for(const id of affected){if(value){next.add(id);blocked.delete(id);}else{next.delete(id);blocked.add(id);}}
   if(value)whole.delete(file.id);else if(keys.length&&keys.every(id=>blocked.has(id)))whole.add(file.id);
  }
  return {selected:next,excluded:blocked,excludedFiles:whole};
 }
 function applySuggestionSelection(mode,files,matches,proposed,restorations,selected,excluded,excludedFiles,declined=new Set()){
  if(!['add','replace'].includes(mode))throw Error('Choose how to apply matches.');
  const allowed=new Map(matches.map(m=>[m.id,m])),known=new Set(allKeys(files)),chosen=new Set(),blocked=new Set(excluded),whole=new Set(excludedFiles);
  for(const f of files)if(whole.has(f.id))for(const n of fileLeaves(f))blocked.add(key(f,n));
  for(const id of proposed){
   const m=allowed.get(id);if(!m||!known.has(id))throw Error('A suggested section changed. Reopen Fast Recheck.');
   if(isExcluded(m,blocked,whole)&&!restorations.has(id))continue;
   chosen.add(id);
  }
  if(!chosen.size)throw Error('Choose at least one match.');
  for(const id of chosen){const m=allowed.get(id);if(restorations.has(id)){blocked.delete(id);whole.delete(m.file.id);}}
  const next=mode==='add'?new Set([...selected,...chosen]):chosen;
  // A deliberate unchecked review choice is retained when the applied mode
  // leaves it out. Add must not remove an already manually selected item.
  for(const id of declined)if(allowed.has(id)&&known.has(id)&&!next.has(id))blocked.add(id);
  for(const file of files){const ids=fileLeaves(file).map(n=>key(file,n));if(ids.length&&ids.every(id=>blocked.has(id)))whole.add(file.id);}
  for(const file of files)for(const node of fileLeaves(file)){const id=key(file,node);if(blocked.has(id)||whole.has(file.id))next.delete(id);}
  if(!next.size)throw Error('Choose at least one readable section.');
  return {selected:next,excluded:blocked,excludedFiles:whole};
 }
 function mount(api,app){
  const dialog=document.createElement('dialog');
  dialog.id='fastRecheck';dialog.setAttribute('aria-labelledby','frHeading');
  dialog.innerHTML=`<header><div><small>Prepare supporting evidence</small><h2 id="frHeading">Fast Recheck</h2></div><button type="button" data-close aria-label="Close Fast Recheck">×</button></header>
   <div class="fr-body"><div class="fr-summary-row"><p class="fr-summary">Choose the sections that matter to this task.</p><span class="fr-count" aria-live="polite">0 of 0 sections selected</span></div>
   <div class="fr-actions"><button type="button" data-all>Select all</button><button type="button" data-none>Deselect all</button><button type="button" data-back>Previous</button><button type="button" data-refine>Refine</button></div>
   <div class="fr-suggest-bar"><button type="button" data-suggest class="fr-texter"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="5"/><path d="M12 3v4M8 12v1m8-1v1M9 16h6"/></svg><span>Suggest with TEXTER</span></button><span class="fr-suggest-hint">Uses your objective or instructions below.</span><button type="button" data-undo hidden>Undo suggestions</button></div>
   <section class="fr-proposal" aria-label="TEXTER suggestions" hidden></section>
   <div class="fr-list"></div>
   <label class="fr-note">Additional instructions (optional)<textarea maxlength="4000" rows="3" placeholder="What should the analysis focus on?"></textarea></label>
   <p class="fr-retain">Only selected evidence and essential context will be prepared. Excluded areas may contain important totals or qualifications. Originals stay unchanged.</p>
   </div><div class="fr-status" role="status" aria-live="polite"></div>
   <footer><button type="button" data-chat title="Return to Fast Chat to add or replace files">Back to chat</button><button type="button" data-recheck>Recheck</button><button type="button" class="fr-primary" data-continue>Continue to scope →</button></footer>`;
  app.append(dialog);
  const el=s=>dialog.querySelector(s),list=el('.fr-list'),status=el('[role=status]'),note=el('textarea');
  let task,base,callback,guard,files=[],selected=new Set(),collapsed=new Set(),depth=0,generation=0,pending=false,failed=false,identity='',cacheOwner='';
  let proposal=null,proposed=new Set(),restorations=new Set(),declined=new Set(),suggestionBusy=false,suggestionEpoch=0,undo=null;
  let excluded=new Set(),excludedFiles=new Set(),carried=null,replacing=null,undoKind='suggestions';
  const localized=()=>task?.document_compatibility_available===true,sw=()=>localized()&&/\b(?:linganisha|andaa|chambua|hakiki|mauzo|gharama|ripoti|mwaka|nyaraka|faili|wanafunzi|mahudhurio)\b/i.test(base?.objective||''),t=(en,kis)=>sw()?kis:en;
  const drafts=new Map(); // Bounded, in-memory only; never share across accounts.
  const allowed=()=>dialog.open&&guard?.()===true;
  const setStatus=value=>status.textContent=value;
  const button=(label,handler,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=handler;return b;};
  const line=(className,value)=>{const d=document.createElement('div');d.className=className;d.textContent=value;return d;};
  const invalidateSuggestion=()=>{suggestionEpoch++;suggestionBusy=false;proposal=null;proposed.clear();restorations.clear();declined.clear();};
  function changeManual(ids,value){
   if(!allowed()||pending)return;
   const hadUndo=Boolean(undo);
   ({selected,excluded,excludedFiles}=manualSelection(files,selected,excluded,excludedFiles,ids,value));
   // Undo is a snapshot, not a merge: any subsequent manual choice invalidates it.
   undo=null;replacing=null;
   if(proposal||suggestionBusy)invalidateSuggestion();
   setStatus(hadUndo?'Manual choices kept. Earlier suggestion undo is no longer available.':'Selection changed.');
   redraw();
  }
  function renderProposal(){
   const panel=el('.fr-proposal'),btn=el('[data-suggest]'),undoBtn=el('[data-undo]');
   btn.disabled=pending||failed||suggestionBusy||!allKeys(files).length;
   btn.querySelector('span').textContent=suggestionBusy?t('Finding matches…','Inatafuta zinazolingana…'):t('Suggest with TEXTER','Mapendekezo ya TEXTER');
   el('.fr-suggest-hint').textContent=t('Uses your objective or instructions below.','Hutumia lengo au maelekezo yako hapa chini.');
   undoBtn.hidden=!undo;undoBtn.disabled=pending||suggestionBusy;undoBtn.textContent=undoKind==='replacement'?t('Undo replacement','Tengua ubadilishaji'):t('Undo suggestions','Tengua mapendekezo');
   panel.hidden=!proposal;panel.replaceChildren();if(!proposal)return;
   const title=line('fr-proposal-title',proposal.status==='matched'?'Review matches':'No clear matches');title.setAttribute('role','heading');title.setAttribute('aria-level','3');
   const caption=line('fr-proposal-copy',proposal.reason||'Word matches only. Choose what to include.');panel.append(title,caption);
   if(proposal.status==='matched'){
    const countText=()=>proposed.size+' of '+proposal.matches.length+' chosen';
    const noNew=()=>![...proposed].some(id=>!selected.has(id));
    const count=line('fr-proposal-count',countText());count.setAttribute('aria-live','polite');panel.append(count);
    if(proposal.periodExcluded)panel.append(line('fr-proposal-copy',proposal.periodExcluded+' '+(proposal.periodExcluded===1?'section':'sections')+' outside the requested period.'));
    if(proposal.truncated)panel.append(line('fr-proposal-copy','Showing '+proposal.matches.length+' of '+proposal.totalMatches+' matches. Narrow your focus before applying.'));
    const review=document.createElement('div');review.className='fr-proposal-list';
    for(const [index,m] of proposal.matches.entries()){
     const blocked=isExcluded(m,excluded,excludedFiles),optional=m.confidence!=='strong';
     const row=document.createElement('div');row.className='fr-proposal-row';
     const check=document.createElement('input');check.type='checkbox';check.id='fr-review-match-'+index;check.checked=proposed.has(m.id);
     check.setAttribute('aria-label',(blocked?'Restore excluded section ':optional?'Choose possible match ':'Choose match ')+m.heading+' · '+displayFileName(m.file,files)+' · '+m.node.location);
     const detail=document.createElement('div');detail.className='fr-row-details';
     const label=document.createElement('label');label.htmlFor=check.id;label.className='fr-proposal-choice';
     label.append(line('fr-proposal-file',displayFileName(m.file,files)),line('fr-section',m.heading),line('fr-location',m.node.location));
     if(blocked||optional){const tag=line('fr-match-tag',blocked?(optional?'Excluded · possible match · check to restore':'Excluded · check to restore'):'Possible match');if(blocked)tag.dataset.excluded='true';label.append(tag);}
     const why=document.createElement('details');why.className='fr-why';const summary=document.createElement('summary');summary.textContent='Why suggested';why.append(summary,line('fr-reason',m.reasons.join(' · ')));
     detail.append(label,why);
     check.addEventListener('change',()=>{if(check.checked){proposed.add(m.id);declined.delete(m.id);if(blocked)restorations.add(m.id);}else{proposed.delete(m.id);restorations.delete(m.id);declined.add(m.id);}count.textContent=countText();add.disabled=!proposed.size||proposal.truncated||noNew();replace.disabled=!proposed.size||proposal.truncated;});
     row.append(check,detail);review.append(row);
    }
    panel.append(review,line('fr-proposal-copy','Add keeps your selection. Replace uses chosen matches.'));
    const actions=document.createElement('div');actions.className='fr-proposal-actions';
    const apply=mode=>{
     if(!allowed()||!proposal||proposal.truncated||!proposed.size)return;
     try{const next=applySuggestionSelection(mode,files,proposal.matches,proposed,restorations,selected,excluded,excludedFiles,declined);
      undo=snapshotSelection(selected,depth,collapsed,excluded,excludedFiles);undoKind='suggestions';replacing=null;({selected,excluded,excludedFiles}=next);depth=0;
      for(const file of files)if(fileLeaves(file).some(n=>selected.has(key(file,n))))collapsed.delete(file.id+':'+file.hash);
      invalidateSuggestion();setStatus(mode==='add'?'Matches added. Undo is available.':'Selection replaced. Undo is available.');redraw();el('[data-undo]').focus({preventScroll:true});
     }catch(e){setStatus(e.message);}
    };
    const add=button('Add matches',()=>apply('add'),!proposed.size||proposal.truncated||noNew());add.className='fr-apply';
    const replace=button('Replace selection',()=>apply('replace'),!proposed.size||proposal.truncated);
    const keep=button('Keep manual',()=>{invalidateSuggestion();setStatus('Manual selections unchanged.');redraw();btn.focus({preventScroll:true});});keep.setAttribute('aria-label','Keep manual selections');
    actions.append(add,replace,keep);panel.append(actions);
   }else{
    panel.append(button('Keep manual selections',()=>{invalidateSuggestion();setStatus('Manual selections unchanged.');redraw();btn.focus({preventScroll:true});}));
   }
   if(proposal.limitedFiles)panel.append(line('fr-proposal-copy',proposal.limitedFiles+' '+(proposal.limitedFiles===1?'file was':'files were')+' not fully inspected.'));
  }
  async function suggest(){
   if(!allowed()||pending||failed||suggestionBusy)return;
   const ticket=++suggestionEpoch,activeGeneration=generation,taskAtStart=task,requestNote=note.value;
   proposal=null;proposed.clear();restorations.clear();declined.clear();suggestionBusy=true;setStatus('Matching words and headings…');renderProposal();el('[data-continue]').disabled=true;
   try{
    const result=await api.request('/api/workspace/tasks/'+encodeURIComponent(taskAtStart.id)+'/fast-recheck/suggestions?revision='+taskAtStart.revision,{
     method:'POST',body:JSON.stringify({objective:String(base?.objective||''),instructions:requestNote})
    });
    if(ticket!==suggestionEpoch||activeGeneration!==generation||!allowed()||note.value!==requestNote)return;
    proposal=validateSuggestions(result,taskAtStart,files);proposed=defaultProposal(proposal.matches,excluded,excludedFiles);
    setStatus(proposal.status==='matched'?'Matches ready. Selection unchanged.':'Your selection has not changed.');
   }catch(e){
    if(ticket===suggestionEpoch&&activeGeneration===generation&&allowed())setStatus(e?.message||'Suggestions unavailable. Manual selections unchanged.');
   }finally{
    if(ticket===suggestionEpoch&&activeGeneration===generation&&allowed()){suggestionBusy=false;redraw();if(proposal){if(innerHeight>=720)el('.fr-body').scrollTop=0;else el('.fr-proposal').scrollIntoView({block:'nearest'});}}
   }
  }
  const redraw=()=>{
   if(!allowed())return;
   {
    for(const [sel,en,kis] of [['[data-all]',localized()?'Select available':'Select all','Chagua zinazopatikana'],['[data-none]','Deselect all','Ondoa uteuzi wote'],['[data-back]','Previous','Rudi'],['[data-refine]','Refine','Boresha uteuzi'],['[data-chat]',localized()?'Add files in chat':'Back to chat','Ongeza faili kwenye mazungumzo'],['[data-recheck]','Recheck','Kagua tena'],['[data-continue]',localized()?'Apply selection':'Continue to scope →','Tumia uteuzi']])el(sel).textContent=t(en,kis);
    el('header small').textContent=t('Prepare supporting evidence','Andaa ushahidi wa kazi');
    el('.fr-retain').textContent=t('Only selected evidence and essential context will be prepared. Originals stay unchanged.','Ushahidi uliochaguliwa na muktadha muhimu pekee utatumika. Asili hazitabadilishwa.');
    note.placeholder=t('What should the analysis focus on?','Uchambuzi uzingatie nini?');note.parentElement.firstChild.textContent=t('Additional instructions (optional)','Maelekezo ya ziada (hiari)');
   }
   const focused=document.activeElement?.dataset?.frFocus;
   list.replaceChildren();
   const c=sectionCounts(files,selected);el('.fr-count').textContent=sw()?c.selected+' kati ya '+c.available+' sehemu zimechaguliwa':countsLabel(c);
   const visible=frontier(files,selected,depth);
   for(const [fileIndex,file] of files.entries()){
    const card=document.createElement('section');card.className='fr-file';
    const header=document.createElement('div');header.className='fr-file-head';
    const icon=document.createElement('span');icon.className='fr-file-icon';icon.setAttribute('aria-hidden','true');icon.textContent=(file.name.split('.').at(-1)||'FILE').slice(0,4).toUpperCase();
    const title=document.createElement('div');title.className='fr-file-title';title.append(line('fr-name',localized()?fileLabel(file,files,sw()):displayFileName(file,files)),line('fr-meta',[globalThis.QovarkInputLimits?.labelBytes(file.size)||file.size+' B',file.pages?file.pages+' pages':null,file.status==='readable'?t('Readable','Inasomeka'):file.status==='partial'?t('Partially inspected','Imechunguzwa kwa sehemu'):t('Not fully inspected','Haijachunguzwa kikamilifu')].filter(Boolean).join(' · ')));
    const fc=sectionCounts([file],selected);title.append(line('fr-file-count',sw()?fc.selected+' kati ya '+fc.available+' sehemu zimechaguliwa':countsLabel(fc)));
    const groupKey=file.id+':'+file.hash,groupId='fr-group-'+fileIndex,isCollapsed=collapsed.has(groupKey);
    const group=document.createElement('div');group.id=groupId;group.hidden=isCollapsed;group.className='fr-group';
    const fold=button(isCollapsed?'Expand':'Collapse',()=>{if(isCollapsed)collapsed.delete(groupKey);else collapsed.add(groupKey);redraw();});
    fold.className='fr-fold';fold.setAttribute('aria-label',(isCollapsed?'Expand ':'Collapse ')+displayFileName(file,files));fold.setAttribute('aria-expanded',String(!isCollapsed));fold.setAttribute('aria-controls',groupId);fold.dataset.frFocus='fold:'+groupKey;
    const chevron=document.createElement('span');chevron.setAttribute('aria-hidden','true');chevron.className='fr-chevron';fold.replaceChildren(chevron);
    header.append(icon,title,fold);
    const ids=fileLeaves(file).map(n=>key(file,n));if(ids.length){
     const has=ids.some(id=>selected.has(id));const include=button(has?t('Exclude','Ondoa'):t('Include','Jumuisha'),()=>changeManual(ids,!has));include.dataset.frFocus='include:'+groupKey;include.setAttribute('aria-label',(has?'Exclude ':'Include ')+displayFileName(file,files));header.append(include);
    }
    card.append(header);
    if(localized()&&ids.some(id=>selected.has(id))){
     const box=document.createElement('div');box.className='fr-replace';
     const opener=button(t('Replace file','Badilisha faili'),()=>{if(!allowed()||pending)return;replacing=groupKey;invalidateSuggestion();redraw();});
     opener.dataset.replaceFile=file.id;box.append(opener);
     if(replacing===groupKey){
      const candidates=replacementCandidates(files,file,selected,excluded,excludedFiles);
      box.append(line('fr-meta',t('Choose a saved replacement. The original will stay saved but leave the active evidence.','Chagua faili mbadala iliyohifadhiwa. Asili itahifadhiwa lakini itaondolewa kwenye ushahidi uliochaguliwa.')));
      box.append(line('fr-meta',t('For a new replacement, add it in chat first. Your selection will stay unchanged until you choose it here.','Ongeza faili mbadala mpya kwenye mazungumzo kwanza. Uteuzi wako hautabadilika hadi uichague hapa.')));
      for(const replacement of candidates){
       const wasBlocked=excludedFiles.has(replacement.id)||fileLeaves(replacement).some(n=>excluded.has(key(replacement,n)));
       const choose=button((wasBlocked?t('Restore and use ','Rejesha na utumie '):t('Use ','Tumia '))+fileLabel(replacement,files,sw()),()=>{
        if(!allowed()||pending)return;
        try{const next=replaceSavedFile(files,file,replacement,selected,excluded,excludedFiles);
         undo=snapshotSelection(selected,depth,collapsed,excluded,excludedFiles);undoKind='replacement';({selected,excluded,excludedFiles}=next);
         replacing=null;invalidateSuggestion();setStatus(t('Replacement applied. Original retained.','Faili imebadilishwa. Asili imehifadhiwa.'));redraw();
        }catch(e){setStatus(e.message);}
       });choose.dataset.replacementChoice=replacement.id;box.append(choose);
      }
      box.append(button(t('Cancel','Ghairi'),()=>{replacing=null;redraw();}));
      box.append(button(t('Add file in chat','Ongeza faili kwenye mazungumzo'),()=>{remember();close();}));
     }
     card.append(box);
    }
    for(const warning of file.warnings||[])group.append(line('fr-warning',warning));
    for(const row of visible.filter(r=>r.file.id===file.id)){
     const label=document.createElement('label');label.className='fr-row';
     const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=row.state.all;checkbox.indeterminate=row.state.some&&!row.state.all;checkbox.dataset.frFocus='section:'+key(file,row.node);
     const detail=document.createElement('span');detail.className='fr-row-details';
     detail.append(line('fr-section',(sw()?({'Table':'Jedwali','Worksheet':'Karatasi ya kazi','Extracted text':'Maandishi yaliyotolewa'}[row.node.title]||row.node.title):row.node.title)+(row.node.candidate?t(' · Possible heading',' · Huenda ni kichwa'):'')),line('fr-location',row.node.location));
     if(row.node.sample)detail.append(line('fr-sample',sw()?row.node.sample.replace(/^(\d+) data rows?$/,'Safu za data: $1'):row.node.sample));
     checkbox.onchange=()=>changeManual(leaves(row.node).map(n=>key(file,n)),checkbox.checked);
     label.append(checkbox,detail);group.append(label);
    }
    card.append(group);list.append(card);
   }
   if(!files.length&&!pending)list.append(line('fr-empty','No document sections available. You can continue with the original scope.'));
   const canRefine=visible.some(r=>r.state.some&&r.node.children?.length);
   el('[data-refine]').disabled=pending||!canRefine;
   el('[data-back]').disabled=pending||depth===0;
   el('[data-all]').disabled=pending||!allKeys(files).length;
   el('[data-none]').disabled=pending||!allKeys(files).length||allKeys(files).every(id=>excluded.has(id));
   el('[data-continue]').disabled=pending||failed||suggestionBusy||proposal?.status==='matched'||!selected.size;
   el('[data-recheck]').disabled=pending;
   if(focused){const replacement=Array.from(list.querySelectorAll('[data-fr-focus]')).find(node=>node.dataset.frFocus===focused);replacement?.focus({preventScroll:true});}
   renderProposal();
   el('.fr-summary').textContent=pending?t('Reading saved attachments…','Inasoma faili zilizohifadhiwa…'):depth?t('Refine the selected areas.','Boresha sehemu zilizochaguliwa.'):t('Choose the sections that matter to this task.','Chagua sehemu zinazohusu kazi hii.');
  };
  async function load(){
   const ticket=++generation;invalidateSuggestion();undo=null;replacing=null;pending=true;failed=false;setStatus(t('Inspecting saved attachments…','Inakagua faili zilizohifadhiwa…'));redraw();
   try{
    const result=await api.request('/api/workspace/tasks/'+encodeURIComponent(task.id)+'/fast-recheck?revision='+task.revision);
    if(ticket!==generation||!allowed())return;
    if(result.id!==task.id||result.revision!==task.revision||!Array.isArray(result.files))throw Error('Could not confirm the current files.');
    const prior=carried||{files,selected,excluded,excludedFiles};const initial=!prior.files.length&&!carried;
    ({selected,excluded,excludedFiles}=reconcileSelection(prior.files,result.files,prior.selected,prior.excluded,prior.excludedFiles,initial));carried=null;files=result.files;
    const activeGroups=new Set(files.map(file=>file.id+':'+file.hash));collapsed=new Set([...collapsed].filter(id=>activeGroups.has(id)));
    setStatus(files.length?(sw()?'Faili '+files.length+' · '+files.filter(f=>f.sections?.length).length+' zinazosomeka.':files.length+' '+(files.length===1?'file':'files')+' · '+files.filter(f=>f.sections?.length).length+' with readable sections.'):t('No saved attachments found.','Hakuna faili zilizohifadhiwa.'));
   }catch(e){
    if(ticket!==generation||!allowed())return;
    failed=true;setStatus(e?.message||'Inspection unavailable. Retry or continue without inspection.');
   }finally{if(ticket===generation&&allowed()){pending=false;redraw();}}
  }
  function remember(){
   if(!identity||!cacheOwner||cacheOwner!==api.uid())return;
   drafts.delete(identity);drafts.set(identity,{files,selected:new Set(selected),collapsed:new Set(collapsed),depth,failed,note:note.value,carried:carried?{files:carried.files,selected:new Set(carried.selected),excluded:new Set(carried.excluded),excludedFiles:new Set(carried.excludedFiles)}:null,excluded:new Set(excluded),excludedFiles:new Set(excludedFiles),undoKind,undo:undo?snapshotSelection(undo.selected,undo.depth,undo.collapsed,undo.excluded,undo.excludedFiles):null});
   while(drafts.size>4)drafts.delete(drafts.keys().next().value);
  }
  function restore(id){
   const state=drafts.get(id);if(!state)return;
   drafts.delete(id);drafts.set(id,state);
   files=state.files;selected=new Set(state.selected);collapsed=new Set(state.collapsed);depth=state.depth;failed=state.failed;note.value=state.note;carried=state.carried?{files:state.carried.files,selected:new Set(state.carried.selected),excluded:new Set(state.carried.excluded),excludedFiles:new Set(state.carried.excludedFiles)}:null;excluded=new Set(state.excluded||[]);excludedFiles=new Set(state.excludedFiles||[]);undoKind=state.undoKind||'suggestions';undo=state.undo?snapshotSelection(state.undo.selected,state.undo.depth,state.undo.collapsed,state.undo.excluded,state.undo.excludedFiles):null;
  }
  function close(clear=false){
   generation++;invalidateSuggestion();pending=false;replacing=null;
   if(dialog.open)dialog.close();
   if(clear){undo=null;carried=null;excluded=new Set();excludedFiles=new Set();files=[];selected=new Set();collapsed=new Set();depth=0;identity='';note.value='';failed=false;setStatus('');}
   task=base=callback=guard=null;api.resize?.();
  }
  function fit(){
   const v=window.visualViewport,top=v?.offsetTop||0,height=v?.height||innerHeight;
   dialog.style.setProperty('--fr-height',height+'px');dialog.style.setProperty('--fr-top',top+'px');
   dialog.style.setProperty('--fr-bottom',Math.max(0,innerHeight-height-top)+'px');
  }
  window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
  el('[data-close]').onclick=el('[data-chat]').onclick=()=>close();
  dialog.oncancel=e=>{e.preventDefault();close();};
  el('[data-suggest]').onclick=suggest;
  el('[data-undo]').onclick=()=>{if(!allowed()||!undo)return;selected=new Set(undo.selected);depth=undo.depth;collapsed=new Set(undo.collapsed);excluded=new Set(undo.excluded);excludedFiles=new Set(undo.excludedFiles);undo=null;replacing=null;invalidateSuggestion();setStatus(t('Previous selection restored.','Uteuzi wa awali umerejeshwa.'));redraw();el('[data-suggest]').focus({preventScroll:true});};
  note.addEventListener('input',()=>{if(proposal||suggestionBusy){invalidateSuggestion();setStatus('Instructions changed. Suggest again if needed.');redraw();}});
  el('[data-all]').onclick=()=>changeManual(localized()?allKeys(files).filter(id=>!excluded.has(id)&&!files.some(f=>excludedFiles.has(f.id)&&id.startsWith(f.id+':'))):allKeys(files),true);
  el('[data-none]').onclick=()=>changeManual(allKeys(files),false);
  el('[data-back]').onclick=()=>{if(depth>0)depth--;redraw();};
  el('[data-refine]').onclick=()=>{depth++;redraw();};
  el('[data-recheck]').onclick=()=>{
   if(!allowed())return;
   if(failed||!files.length)return load();
   // Existing immutable revision and extracted section IDs; no repeat parsing.
   setStatus('Inspection reused. Your selection is preserved. Reopen after changing the task files.');redraw();
  };
  el('[data-continue]').onclick=()=>{
   if(!allowed()||pending||suggestionBusy||proposal?.status==='matched')return;
   let result,selection,summary;try{
    selection=buildSelection(files,selected);result=applyFocus(base,files,selected,note.value);
    summary={...sectionCounts(files,selected),fileCount:selection.sources.length,focus:focusPlan(files,selected).focus};
    if(localized()){result.files=files.filter(f=>selection.sources.some(s=>s.attachmentId===f.id)).map(f=>fileLabel(f,files,sw())).join('\n');
     summary.originalCount=files.length;summary.focus=summary.focus.map((entry,i)=>({...entry,file:fileLabel(files.filter(f=>selection.sources.some(s=>s.attachmentId===f.id))[i],files,sw())}));}
   }catch(e){setStatus(e.message);return;}
   const next=callback;close();next(result,selection,summary);
  };
  return {open(nextTask,brief,sourceGuard,onContinue,{clearNote=false}={}){
   const uid=api.uid(),prefix=uid+':'+nextTask.id+':',id=prefix+nextTask.revision;
   if(cacheOwner!==uid){close(true);drafts.clear();cacheOwner=uid;}
   if(identity!==id){
    remember();close(true);
    // Carry choices only within this account/task. The next inspection must
    // still revalidate the revision and hashes before any selected leaf exists.
    let previous=null;
    for(const [saved,state] of drafts)if(saved.startsWith(prefix)&&saved!==id)previous=state;
    for(const saved of drafts.keys())if(saved.startsWith(prefix)&&saved!==id)drafts.delete(saved);
    identity=id;restore(id);
    if(previous&&!files.length&&!carried){const old=previous.carried||previous;carried={files:old.files,selected:new Set(old.selected),excluded:new Set(old.excluded||[]),excludedFiles:new Set(old.excludedFiles||[])};}
   }
   task=nextTask;base=brief;callback=onContinue;guard=sourceGuard;
   if(clearNote)note.value='';
   api.texter?.minimize?.();api.suppressAssistant?.();fit();
   dialog.showModal();redraw();api.resize?.();
   if(files.length&&!failed)setStatus(t('Existing inspection restored.','Ukaguzi uliopo umerejeshwa.'));
   else load();
  },describeReference(issue){
   if(cacheOwner!==api.uid())return '';
   const file=files.find(f=>f.id===issue.attachmentId&&f.hash===issue.sha256);
   if(!file)return '';
   function visit(node,parents=[]){
    if(node.children?.length){for(const child of node.children){const result=visit(child,[...parents,node.title]);if(result)return result;}}
    else if(node.id===issue.sectionId)return [...parents,node.title].filter(t=>!/^Extracted text$|^Table$|^Worksheet$/.test(t)).at(-1)||node.location;
   }
   for(const node of file.sections||[]){const title=visit(node);if(title){const leaf=fileLeaves(file).find(n=>n.id===issue.sectionId);return displayFileName(file,files)+' · '+title+(title===leaf.location?'':' ('+leaf.location+')');}}
   return '';
  },reset({preserve=false}={}){
   if(preserve&&cacheOwner===api.uid()){remember();close(true);}
   else{close(true);drafts.clear();cacheOwner='';}
  }};
 }
 return {mount,allKeys,sectionCounts,checked,toggle,frontier,keepSelections,focusPlan,buildSelection,applyFocus,validateSuggestions,snapshotSelection,defaultProposal,reconcileSelection,manualSelection,applySuggestionSelection,replaceSavedFile,replacementCandidates};
});
