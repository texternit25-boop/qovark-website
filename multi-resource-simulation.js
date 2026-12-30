(function(root){
 'use strict';
 const words={
 en:{title:'Multi-resource simulation',notice:'Fictional local preview. No credits, models or actual task submission.',run:'Run fictional simulation',retry:'Resume simulation',details:'Operation handoffs',sequential:'Sequential',parallel:'Parallel',hybrid:'Hybrid',blocked:'Resolve the plan before simulating.',running:'Simulating…',queued:'Starting…',completed:'Fictional draft complete',interrupted:'Interrupted; completed checkpoints saved.',failed:'Simulation could not complete.',error:'Simulation unavailable. Refresh the plan.',ready:'Ready',pending:'Pending',reused:'Reused checkpoint',complete:'Completed',report:'Live fictional draft',download:'Download fictional TXT',review:'TEXTER: findings need review',handoff:'Measured handoff bytes',localHandoff:'Local-tool handoff bytes',nonLocalHandoff:'Simulated non-local handoff bytes',checking:'Checking…',notEstablished:'Not established',executed:'Operations completed',cached:'Checkpoint reuse',unresolved:'Unresolved findings',
 extraction:'Source preparation',calculation:'Calculation',comparison:'Comparison',summary:'Summary',reasoning:'Reasoning',visual:'Visual review',verification:'Internal evidence check',reporting:'Report preparation',local:'Local tools',lightweight:'Lightweight AI',standard:'Standard AI',advanced:'Advanced reasoning',clarification:'Clarification'},
 sw:{title:'Jaribio la rasilimali nyingi',notice:'Jaribio la ndani la mfano. Hakuna salio, modeli halisi au uwasilishaji wa kazi.',run:'Anza jaribio la mfano',retry:'Endelea na jaribio',details:'Hatua na upitishaji',sequential:'Hatua kwa hatua',parallel:'Sambamba',hybrid:'Mchanganyiko',blocked:'Tatua mahitaji ya mpango kabla ya jaribio.',running:'Jaribio linaendelea…',queued:'Linaanza…',completed:'Rasimu ya mfano imekamilika',interrupted:'Jaribio limekatizwa; hatua zilizokamilika zimehifadhiwa.',failed:'Jaribio halijakamilika.',error:'Jaribio halipatikani. Sasisha mpango.',ready:'Tayari',pending:'Inasubiri',reused:'Hatua iliyohifadhiwa',complete:'Imekamilika',report:'Rasimu ya mfano moja kwa moja',download:'Pakua TXT ya mfano',review:'TEXTER: Matokeo yanahitaji ukaguzi',handoff:'Baiti zilizopitishwa',localHandoff:'Baiti kati ya zana za ndani',nonLocalHandoff:'Baiti kwa rasilimali zisizo za ndani (mfano)',checking:'Inakaguliwa…',notEstablished:'Haijabainishwa',executed:'Hatua zilizokamilika',cached:'Hatua zilizotumika tena',unresolved:'Matokeo yasiyotatuliwa',
 extraction:'Maandalizi ya chanzo',calculation:'Hesabu',comparison:'Ulinganisho',summary:'Muhtasari',reasoning:'Uchanganuzi',visual:'Uhakiki wa picha',verification:'Ukaguzi wa ndani wa ushahidi',reporting:'Maandalizi ya ripoti',local:'Zana za ndani',lightweight:'AI nyepesi',standard:'AI ya kawaida',advanced:'Uchanganuzi wa kina',clarification:'Ufafanuzi'}
 };
 function render(host,spec,{language='en',state,onRun,disabled=false,opened=false}={}){
  if(spec?.version!==1||spec.mode!=='fictional-simulation')return;
  const c=words[language==='sw'?'sw':'en'],el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const section=el('section',null,'qa-multi-simulation');section.setAttribute('aria-label',c.title);
  section.append(el('h3',c.title),el('p',c.notice,'qa-sim-note'));
  const status=state?.status||'ready',active=['queued','running'].includes(status);
  const line=el('p',spec.blocked?c.blocked:c[status]||c.error,'qa-sim-status');line.setAttribute('role','status');line.dataset.state=status;section.append(line);
  const button=el('button',status==='interrupted'?c.retry:c.run,'page-action-btn qa-sim-run');button.type='button';button.disabled=disabled||spec.blocked||active||typeof onRun!=='function';button.onclick=onRun;section.append(button);
  const details=el('details',null,'qa-sim-details');details.open=opened||!!state;details.append(el('summary',c.details+' · '+(c[spec.strategy]||spec.strategy)));
  const list=el('ol',null,'qa-sim-ops'),indexes=new Map(spec.nodes.map((n,i)=>[n.id,i+1]));
  for(const n of spec.nodes){
   const row=el('li'),name=el('div',(c[n.operation]||n.operation)+(n.resourceClass===n.operation?'':' · '+(c[n.resourceClass]||n.resourceClass)),'qa-sim-name');
   const code=state?.statuses?.[n.id]||'pending',dependency=n.dependencies.map(x=>indexes.get(x)).filter(Boolean);
   row.append(name,el('small',(c[code]||c.pending)+(dependency.length?' · ← '+dependency.join(', '):'')));row.dataset.nodeState=code;list.append(row);
  }details.append(list);section.append(details);
  if(state?.report){
   section.append(el('h3',c.report));const content=el('pre',state.report,'qa-sim-draft');content.setAttribute('aria-label',c.report);content.setAttribute('data-qovark-user-content','');content.tabIndex=0;section.append(content);
   if(status==='completed'){const dl=el('button',c.download,'page-action-btn qa-sim-run');dl.type='button';dl.onclick=()=>{const url=URL.createObjectURL(new Blob([state.report],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='qovark-fictional-draft.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};section.append(dl);}
  }
  if(state?.stats){
   const stats=el('div',null,'qa-sim-stats');const add=(label,value)=>stats.append(el('span',label+': '+value));
   add(c.executed,state.stats.executed);add(c.cached,state.stats.reused);add(c.handoff,state.stats.handoffBytes);add(c.localHandoff,state.stats.localHandoffBytes);add(c.nonLocalHandoff,state.stats.nonLocalHandoffBytes);
   add(c.unresolved,status==='completed'&&state.stats.evidenceState==='established'&&Number.isInteger(state.stats.unresolved)?state.stats.unresolved:state.stats.evidenceState==='unavailable'?c.notEstablished:c.checking);section.append(stats);
   if(state.texter?.unresolved>0)section.append(el('p',c.review+' ('+state.texter.unresolved+')','qa-sim-warning'));
  }
  host.append(section);
 }
 root.QovarkMultiResourceSimulation={render};
})(window);
