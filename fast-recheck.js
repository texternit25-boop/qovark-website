(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.QovarkFastRecheck=api;
})(globalThis,function(){
 'use strict';
 const key=(file,node)=>file.id+':'+file.hash+':'+node.id;
 const leaves=node=>node.children?.length?node.children.flatMap(leaves):[node];
 const fileLeaves=file=>(file.sections||[]).flatMap(leaves);
 const allKeys=files=>files.flatMap(file=>fileLeaves(file).map(n=>key(file,n)));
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
   if(refs.length)focus.push({file:file.name,references:refs});
   else if(file.sections?.length)excluded.push(file.name);
  }
  return {focus,excludedFromFocus:excluded,uninspected:files.filter(f=>f.status!=='readable').map(f=>({file:f.name,status:f.status}))};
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
 function mount(api,app){
  const dialog=document.createElement('dialog');
  dialog.id='fastRecheck';dialog.setAttribute('aria-labelledby','frHeading');
  dialog.innerHTML=`<header><div><small>Prepare supporting evidence</small><h2 id="frHeading">Fast Recheck</h2></div><button type="button" data-close aria-label="Close Fast Recheck">×</button></header>
   <div class="fr-body"><div class="fr-summary-row"><p class="fr-summary">Choose the sections that matter to this task.</p><span class="fr-count" aria-live="polite">0 of 0 sections selected</span></div>
   <div class="fr-actions"><button type="button" data-all>Select all</button><button type="button" data-none>Deselect all</button><button type="button" data-back>Previous</button><button type="button" data-refine>Refine</button></div>
   <div class="fr-list"></div>
   <label class="fr-note">Additional instructions (optional)<textarea maxlength="4000" rows="3" placeholder="What should the analysis focus on?"></textarea></label>
   <p class="fr-retain">Only selected evidence and essential context will be prepared. Excluded areas may contain important totals or qualifications. Originals stay unchanged.</p>
   </div><div class="fr-status" role="status" aria-live="polite"></div>
   <footer><button type="button" data-chat title="Return to Fast Chat to add or replace files">Back to chat</button><button type="button" data-recheck>Recheck</button><button type="button" class="fr-primary" data-continue>Continue to scope →</button></footer>`;
  app.append(dialog);
  const el=s=>dialog.querySelector(s),list=el('.fr-list'),status=el('[role=status]'),note=el('textarea');
  let task,base,callback,guard,files=[],selected=new Set(),collapsed=new Set(),depth=0,generation=0,pending=false,failed=false,identity='',cacheOwner='';
  const drafts=new Map(); // Bounded, in-memory only; never share across accounts.
  const allowed=()=>dialog.open&&guard?.()===true;
  const setStatus=value=>status.textContent=value;
  const button=(label,handler,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=handler;return b;};
  const line=(className,value)=>{const d=document.createElement('div');d.className=className;d.textContent=value;return d;};
  const redraw=()=>{
   if(!allowed())return;
   const focused=document.activeElement?.dataset?.frFocus;
   list.replaceChildren();
   el('.fr-count').textContent=countsLabel(sectionCounts(files,selected));
   const visible=frontier(files,selected,depth);
   for(const [fileIndex,file] of files.entries()){
    const card=document.createElement('section');card.className='fr-file';
    const header=document.createElement('div');header.className='fr-file-head';
    const icon=document.createElement('span');icon.className='fr-file-icon';icon.setAttribute('aria-hidden','true');icon.textContent=(file.name.split('.').at(-1)||'FILE').slice(0,4).toUpperCase();
    const title=document.createElement('div');title.className='fr-file-title';title.append(line('fr-name',file.name),line('fr-meta',[globalThis.QovarkInputLimits?.labelBytes(file.size)||file.size+' B',file.pages?file.pages+' pages':null,file.status==='readable'?'Readable':file.status==='partial'?'Partially inspected':'Not fully inspected'].filter(Boolean).join(' · ')));
    title.append(line('fr-file-count',countsLabel(sectionCounts([file],selected))));
    const groupKey=file.id+':'+file.hash,groupId='fr-group-'+fileIndex,isCollapsed=collapsed.has(groupKey);
    const group=document.createElement('div');group.id=groupId;group.hidden=isCollapsed;group.className='fr-group';
    const fold=button(isCollapsed?'Expand':'Collapse',()=>{if(isCollapsed)collapsed.delete(groupKey);else collapsed.add(groupKey);redraw();});
    fold.className='fr-fold';fold.setAttribute('aria-label',(isCollapsed?'Expand ':'Collapse ')+file.name);fold.setAttribute('aria-expanded',String(!isCollapsed));fold.setAttribute('aria-controls',groupId);fold.dataset.frFocus='fold:'+groupKey;
    const chevron=document.createElement('span');chevron.setAttribute('aria-hidden','true');chevron.className='fr-chevron';fold.replaceChildren(chevron);
    header.append(icon,title,fold);
    const ids=fileLeaves(file).map(n=>key(file,n));if(ids.length){
     const has=ids.some(id=>selected.has(id));const include=button(has?'Exclude':'Include',()=>{for(const id of ids){if(has)selected.delete(id);else selected.add(id);}redraw();});include.dataset.frFocus='include:'+groupKey;include.setAttribute('aria-label',(has?'Exclude ':'Include ')+file.name);header.append(include);
    }
    card.append(header);
    for(const warning of file.warnings||[])group.append(line('fr-warning',warning));
    for(const row of visible.filter(r=>r.file.id===file.id)){
     const label=document.createElement('label');label.className='fr-row';
     const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=row.state.all;checkbox.indeterminate=row.state.some&&!row.state.all;checkbox.dataset.frFocus='section:'+key(file,row.node);
     const detail=document.createElement('span');detail.className='fr-row-details';
     detail.append(line('fr-section',row.node.title+(row.node.candidate?' · Possible heading':'')),line('fr-location',row.node.location));
     if(row.node.sample)detail.append(line('fr-sample',row.node.sample));
     checkbox.onchange=()=>{selected=toggle(file,row.node,selected,checkbox.checked);redraw();};
     label.append(checkbox,detail);group.append(label);
    }
    card.append(group);list.append(card);
   }
   if(!files.length&&!pending)list.append(line('fr-empty','No document sections available. You can continue with the original scope.'));
   const canRefine=visible.some(r=>r.state.some&&r.node.children?.length);
   el('[data-refine]').disabled=pending||!canRefine;
   el('[data-back]').disabled=pending||depth===0;
   el('[data-all]').disabled=pending||!allKeys(files).length;
   el('[data-none]').disabled=pending||!selected.size;
   el('[data-continue]').disabled=pending||failed||!selected.size;
   el('[data-recheck]').disabled=pending;
   if(focused){const replacement=Array.from(list.querySelectorAll('[data-fr-focus]')).find(node=>node.dataset.frFocus===focused);replacement?.focus({preventScroll:true});}
   el('.fr-summary').textContent=pending?'Reading saved attachments…':depth?'Refine the selected areas.':'Choose the sections that matter to this task.';
  };
  async function load(){
   const ticket=++generation;pending=true;failed=false;setStatus('Inspecting saved attachments…');redraw();
   try{
    const result=await api.request('/api/workspace/tasks/'+encodeURIComponent(task.id)+'/fast-recheck?revision='+task.revision);
    if(ticket!==generation||!allowed())return;
    if(result.id!==task.id||result.revision!==task.revision||!Array.isArray(result.files))throw Error('Could not confirm the current files.');
    selected=keepSelections(files,result.files,selected);files=result.files;
    const activeGroups=new Set(files.map(file=>file.id+':'+file.hash));collapsed=new Set([...collapsed].filter(id=>activeGroups.has(id)));
    setStatus(files.length?files.length+' '+(files.length===1?'file':'files')+' · '+files.filter(f=>f.sections?.length).length+' with readable sections.':'No saved attachments found.');
   }catch(e){
    if(ticket!==generation||!allowed())return;
    failed=true;setStatus(e?.message||'Inspection unavailable. Retry or continue without inspection.');
   }finally{if(ticket===generation&&allowed()){pending=false;redraw();}}
  }
  function remember(){
   if(!identity||!cacheOwner||cacheOwner!==api.uid())return;
   drafts.delete(identity);drafts.set(identity,{files,selected:new Set(selected),collapsed:new Set(collapsed),depth,failed,note:note.value});
   while(drafts.size>4)drafts.delete(drafts.keys().next().value);
  }
  function restore(id){
   const state=drafts.get(id);if(!state)return;
   drafts.delete(id);drafts.set(id,state);
   files=state.files;selected=new Set(state.selected);collapsed=new Set(state.collapsed);depth=state.depth;failed=state.failed;note.value=state.note;
  }
  function close(clear=false){
   generation++;pending=false;
   if(dialog.open)dialog.close();
   if(clear){files=[];selected=new Set();collapsed=new Set();depth=0;identity='';note.value='';failed=false;setStatus('');}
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
  el('[data-all]').onclick=()=>{selected=new Set(allKeys(files));redraw();};
  el('[data-none]').onclick=()=>{selected.clear();redraw();};
  el('[data-back]').onclick=()=>{if(depth>0)depth--;redraw();};
  el('[data-refine]').onclick=()=>{depth++;redraw();};
  el('[data-recheck]').onclick=()=>{
   if(!allowed())return;
   if(failed||!files.length)return load();
   // Existing immutable revision and extracted section IDs; no repeat parsing.
   setStatus('Inspection reused. Your selection is preserved. Reopen after changing the task files.');redraw();
  };
  el('[data-continue]').onclick=()=>{
   if(!allowed()||pending)return;
   let result,selection,summary;try{
    selection=buildSelection(files,selected);result=applyFocus(base,files,selected,note.value);
    summary={...sectionCounts(files,selected),fileCount:selection.sources.length,focus:focusPlan(files,selected).focus};
   }catch(e){setStatus(e.message);return;}
   const next=callback;close();next(result,selection,summary);
  };
  return {open(nextTask,brief,sourceGuard,onContinue){
   const uid=api.uid(),prefix=uid+':'+nextTask.id+':',id=prefix+nextTask.revision;
   if(cacheOwner!==uid){close(true);drafts.clear();cacheOwner=uid;}
   if(identity!==id){
    remember();close(true);
    // A changed task revision invalidates all previous source selections.
    for(const saved of drafts.keys())if(saved.startsWith(prefix)&&saved!==id)drafts.delete(saved);
    identity=id;restore(id);
   }
   task=nextTask;base=brief;callback=onContinue;guard=sourceGuard;
   api.texter?.minimize?.();api.suppressAssistant?.();fit();
   dialog.showModal();redraw();api.resize?.();
   if(files.length&&!failed)setStatus('Existing inspection restored.');
   else load();
  },reset({preserve=false}={}){
   if(preserve&&cacheOwner===api.uid()){remember();close(true);}
   else{close(true);drafts.clear();cacheOwner='';}
  }};
 }
 return {mount,allKeys,sectionCounts,checked,toggle,frontier,keepSelections,focusPlan,buildSelection,applyFocus};
});
