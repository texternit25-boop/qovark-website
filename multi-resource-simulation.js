(function(root){
 'use strict';
 const words={
 en:{title:'Multi-resource simulation',notice:'Fictional local preview. No credits, models or actual task submission.',run:'Run fictional simulation',retry:'Resume simulation',details:'Operation handoffs',sequential:'Sequential',parallel:'Parallel',hybrid:'Hybrid',blocked:'Resolve the plan before simulating.',running:'Simulating…',queued:'Starting…',completed:'Fictional draft complete',interrupted:'Interrupted; completed checkpoints saved.',failed:'Simulation could not complete.',error:'Simulation unavailable. Refresh the plan.',ready:'Ready',pending:'Pending',reused:'Reused checkpoint',complete:'Completed',report:'Live fictional draft',download:'Download fictional TXT',review:'TEXTER: findings need review',handoff:'Measured handoff bytes',localHandoff:'Local-tool handoff bytes',nonLocalHandoff:'Simulated non-local handoff bytes',checking:'Checking…',notEstablished:'Not established',executed:'Operations completed',cached:'Checkpoint reuse',unresolved:'Unresolved findings',
 extraction:'Source preparation',calculation:'Calculation',comparison:'Comparison',summary:'Summary',reasoning:'Reasoning',visual:'Visual review',verification:'Internal evidence check',reporting:'Report preparation',local:'Local tools',lightweight:'Lightweight AI',standard:'Standard AI',advanced:'Advanced reasoning',clarification:'Clarification'},
 sw:{title:'Jaribio la rasilimali nyingi',notice:'Jaribio la ndani la mfano. Hakuna salio, modeli halisi au uwasilishaji wa kazi.',run:'Anza jaribio la mfano',retry:'Endelea na jaribio',details:'Hatua na upitishaji',sequential:'Hatua kwa hatua',parallel:'Sambamba',hybrid:'Mchanganyiko',blocked:'Tatua mahitaji ya mpango kabla ya jaribio.',running:'Jaribio linaendelea…',queued:'Linaanza…',completed:'Rasimu ya mfano imekamilika',interrupted:'Jaribio limekatizwa; hatua zilizokamilika zimehifadhiwa.',failed:'Jaribio halijakamilika.',error:'Jaribio halipatikani. Sasisha mpango.',ready:'Tayari',pending:'Inasubiri',reused:'Hatua iliyohifadhiwa',complete:'Imekamilika',report:'Rasimu ya mfano moja kwa moja',download:'Pakua TXT ya mfano',review:'TEXTER: Matokeo yanahitaji ukaguzi',handoff:'Baiti zilizopitishwa',localHandoff:'Baiti kati ya zana za ndani',nonLocalHandoff:'Baiti kwa rasilimali zisizo za ndani (mfano)',checking:'Inakaguliwa…',notEstablished:'Haijabainishwa',executed:'Hatua zilizokamilika',cached:'Hatua zilizotumika tena',unresolved:'Matokeo yasiyotatuliwa',
 extraction:'Maandalizi ya chanzo',calculation:'Hesabu',comparison:'Ulinganisho',summary:'Muhtasari',reasoning:'Uchanganuzi',visual:'Uhakiki wa picha',verification:'Ukaguzi wa ndani wa ushahidi',reporting:'Maandalizi ya ripoti',local:'Zana za ndani',lightweight:'AI nyepesi',standard:'AI ya kawaida',advanced:'Uchanganuzi wa kina',clarification:'Ufafanuzi'}
 };
 const supervisionWords={
 en:{heading:'TEXTER supervision',intro:'Separate from processing preference. No resource switch without your approval.',monitor:'Monitor only',assisted:'Assisted control',automatic:'Automatic management',monitorDesc:'Observe progress and report issues. You control recovery.',assistedDesc:'Ask TEXTER to investigate and recommend recovery. You approve any resource change.',automaticDesc:'TEXTER investigates failures and prepares options automatically within approved limits. You still approve every switch.',progress:'Fictional progress',pause:'Pause',resume:'Resume saved work',stop:'Stop',inspect:'Investigate failure',dismiss:'Dismiss options',cancel:'Review cancellation',confirmCancel:'Confirm cancellation',warning:'Cancellation ends this fictional run and releases unused reservations. Simulated units recorded for completed work remain in this test record; no real charge. Actual billing policy is not established here.',warningSpent:'Recorded units',warningReserved:'Units to release',approval:'Approve switch and resume',approveNote:'This switches only the interrupted operation. Completed checkpoints are preserved. No action without approval.',failedIssue:'Fictional failure',temporary:'Temporary processing failure',connection:'Connection interrupted', 'resource-unavailable':'Current resource is unavailable',nonrecoverable:'Cannot safely recover this run', noOptions:'No eligible alternative within the approved limits.',options:'Eligible recovery options',proposal:'Fictional resource',quote:'Units required',additional:'Change to reservation',limit:'Approved limit',reserved:'Reserved units',spent:'Completed-work units',remaining:'Available units after reservations',other:'Other reservations',emergency:'Emergency units remaining',finance:'Simulated credit record',preparing:'Preparing recovery options',pending:'Awaiting your decision',stale:'The action was not accepted. Reconnect to refresh; no switch is assumed.',reconnect:'Reconnect',reconnected:'Connect to saved fictional run',paused:'Paused at a saved checkpoint',pausing:'Pausing at the next safe checkpoint…',stopping:'Stopping; delayed results will be discarded…',stopped:'Stopped. Saved checkpoints are retained.',cancelled:'Cancelled. Unused fictional reservations released.', 'awaiting-recovery':'Work interrupted. Awaiting recovery decision.',interrupted:'Connection recovered; resume requires your action.',blocked:'Approved fictional resources or funds are insufficient.',complete:'Completed',running:'Running',connectionLost:'Connection lost. Reconnect to the same run; work may still be active.',manualCancel:'Pause or stop first to review cancellation.',attemptLimit:'Attempt limit reached',creditIssue:'Not enough available units',expenditureLimit:'Approved expenditure limit',reserveIssue:'Recovery limit reached',ownerDiag:'Owner-only internal diagnostics',internalAttempted:'Internal units attempted',emergencySpent:'Internal recovery units consumed',emergencyTotal:'Emergency recovery allowance',originalControls:'Original run controls',originalNotice:'The original evidence is no longer verified. You may stop and explicitly cancel the original run; no recovery, report access or new processing is authorized by these controls.',resourceIssue:'Resource unavailable',capabilityIssue:'Mandatory capability missing',contextIssue:'Insufficient input capacity',evidenceIssue:'Evidence is incompatible',reservationIssue:'Reservation is unavailable',details:'Why some resources were excluded',local:'Local tools',lightweight:'Lightweight AI',standard:'Standard AI',advanced:'Advanced reasoning',verification:'Internal evidence check'},
 sw:{heading:'Usimamizi wa TEXTER',intro:'Tofauti na upendeleo wa uchakataji. Rasilimali haitabadilishwa bila idhini yako.',monitor:'Ufuatiliaji tu',assisted:'Usimamizi unaosaidiwa',automatic:'Usimamizi otomatiki',monitorDesc:'Fuatilia maendeleo na toa taarifa za matatizo. Wewe unasimamia urejeshaji.',assistedDesc:'Omba TEXTER ichunguze na kupendekeza urejeshaji. Unaidhinisha kila badiliko la rasilimali.',automaticDesc:'TEXTER huchunguza hitilafu na kuandaa chaguo ndani ya mipaka iliyoidhinishwa. Bado unaidhinisha kila badiliko.',progress:'Maendeleo ya mfano',pause:'Sitisha kwa muda',resume:'Endelea na kazi iliyohifadhiwa',stop:'Simamisha',inspect:'Chunguza hitilafu',dismiss:'Ondoa mapendekezo',cancel:'Kagua ughairi',confirmCancel:'Thibitisha ughairi',warning:'Kughairi kunamaliza jaribio hili na kuachilia salio lililohifadhiwa lisilotumika. Vipimo vya kazi zilizokamilika hubaki kwenye rekodi ya mfano; hakuna malipo halisi. Sera halisi ya malipo haijaamuliwa hapa.',warningSpent:'Vipimo vilivyorekodiwa',warningReserved:'Vipimo vitakavyoachiliwa',approval:'Idhinisha badiliko na endelea',approveNote:'Hii hubadilisha rasilimali ya hatua iliyokatizwa pekee. Hatua zilizohifadhiwa zinaendelea kutumika. Hakuna badiliko bila idhini.',failedIssue:'Hitilafu ya mfano',temporary:'Hitilafu ya muda ya uchakataji',connection:'Muunganisho umekatika','resource-unavailable':'Rasilimali ya sasa haipatikani',nonrecoverable:'Jaribio hili haliwezi kurejeshwa kwa usalama',noOptions:'Hakuna chaguo linalofaa ndani ya mipaka iliyoidhinishwa.',options:'Chaguo zinazofaa za kurejesha',proposal:'Rasilimali ya mfano',quote:'Vipimo vinavyohitajika',additional:'Badiliko la salio lililohifadhiwa',limit:'Kikomo kilichoidhinishwa',reserved:'Vipimo vilivyohifadhiwa',spent:'Vipimo vya kazi iliyokamilika',remaining:'Vipimo vilivyobaki baada ya hifadhi',other:'Hifadhi nyingine',emergency:'Vipimo vya dharura vilivyobaki',finance:'Rekodi ya salio la mfano',preparing:'Inaandaa chaguo za urejeshaji',pending:'Inasubiri uamuzi wako',stale:'Kitendo hakikukubaliwa. Unganisha tena ili kusasisha; hakuna badiliko linalodhaniwa.',reconnect:'Unganisha tena',reconnected:'Unganisha na jaribio lililohifadhiwa',paused:'Imesitishwa kwenye hatua iliyohifadhiwa',pausing:'Inasitisha kwenye hatua salama…',stopping:'Inasimamisha; majibu yaliyochelewa yatatupwa…',stopped:'Imesimamishwa. Hatua zilizohifadhiwa zimebaki.',cancelled:'Imeghairiwa. Hifadhi ya mfano isiyotumika imeachiliwa.','awaiting-recovery':'Kazi imekatizwa. Inasubiri uamuzi wa urejeshaji.',interrupted:'Muunganisho umerejeshwa; endelea kwa uamuzi wako.',blocked:'Rasilimali au salio la mfano lililoidhinishwa halitoshi.',complete:'Imekamilika',running:'Inaendelea',connectionLost:'Muunganisho umekatika. Unganisha tena na jaribio lilelile; kazi inaweza kuwa bado inaendelea.',manualCancel:'Sitisha kwa muda au simamisha kabla ya kukagua ughairi.',attemptLimit:'Kikomo cha majaribio kimefikiwa',creditIssue:'Vipimo vinavyopatikana havitoshi',expenditureLimit:'Kikomo cha matumizi kilichoidhinishwa',reserveIssue:'Kikomo cha urejeshaji kimefikiwa',ownerDiag:'Taarifa za ndani kwa mmiliki pekee',internalAttempted:'Vipimo vya ndani vilivyojaribiwa',emergencySpent:'Vipimo vya ndani vya urejeshaji vilivyotumika',emergencyTotal:'Kikomo cha urejeshaji wa dharura',originalControls:'Vidhibiti vya jaribio la awali',originalNotice:'Ushahidi wa awali haujathibitishwa tena. Unaweza kusimamisha na kuthibitisha ughairi wa jaribio la awali; vidhibiti hivi haviruhusu urejeshaji, kufikia ripoti au uchakataji mpya.',resourceIssue:'Rasilimali haipatikani',capabilityIssue:'Uwezo wa lazima haupo',contextIssue:'Nafasi ya maudhui haitoshi',evidenceIssue:'Ushahidi haulingani',reservationIssue:'Hifadhi haipatikani',details:'Sababu za kuondoa baadhi ya rasilimali',local:'Zana za ndani',lightweight:'AI nyepesi',standard:'AI ya kawaida',advanced:'Uchanganuzi wa kina',verification:'Ukaguzi wa ndani wa ushahidi'}
 };
 function renderSupervision(section,language,state,selected,onMode,onControl,disabled,financeOpen,retireOnly=false){
  const c=supervisionWords[language==='sw'?'sw':'en'],el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const s=state?.supervision,mode=s?.mode||selected||'monitor',phase=s?.phase||state?.status||'ready';
  const box=el('div',null,'qa-supervision');
  box.append(el('h4',retireOnly?c.originalControls:c.heading),el('p',retireOnly?c.originalNotice:c.intro,retireOnly?'qa-sim-warning':'qa-sim-note'));
  const terminal=['completed','cancelled','failed','blocked'].includes(phase),busy=disabled||state?.controlPending===true||state?.status==='error';
  const choices=el('div',null,'qa-supervision-modes');choices.setAttribute('role','group');choices.setAttribute('aria-label',c.heading);
  for(const m of ['monitor','assisted','automatic']){const b=el('button',c[m],'page-action-btn qa-supervision-mode');b.type='button';b.dataset.supervisionMode=m;b.setAttribute('aria-pressed',String(mode===m));b.disabled=busy||terminal||state?.status==='queued'&&!s||!onMode;b.onclick=()=>onMode(m);choices.append(b);}
  if(!retireOnly)box.append(choices,el('p',c[mode+'Desc'],'qa-sim-note'));
  if(!s){section.append(box);return;}
  if(state?.status==='error')box.append(el('p',c.connectionLost,'qa-sim-warning'));
  else if(c[phase])box.append(el('p',c[phase],'qa-sim-status'));
  const progress=el('progress');progress.max=100;progress.value=s.progress;progress.setAttribute('aria-label',c.progress);progress.dataset.progress=String(s.progress);const progressLabel=el('p',c.progress+': '+s.progress+'%','qa-sim-status');progressLabel.dataset.supervisionProgressLabel='';box.append(progressLabel,progress);
  const actionGroup=el('div',null,'qa-supervision-actions');
  const action=(key,label,extra={},parent=actionGroup)=>{const b=el('button',c[label]||label,'page-action-btn qa-supervision-action');b.type='button';b.dataset.supervisionAction=key;b.disabled=busy||!onControl;b.onclick=()=>onControl(key,extra);parent.append(b);return b;};
  if(phase==='running'){if(!retireOnly)action('pause','pause');action('stop','stop');box.append(el('p',c.manualCancel,'qa-sim-note'));}
  else if(['pausing','queued','resuming','failing'].includes(phase))action('stop','stop');
  else if(['paused','stopped','interrupted','awaiting-recovery'].includes(phase)){
   if(!retireOnly){const resume=action('resume','resume');if(s.failure?.code==='resource-unavailable'||s.investigation?.bounded)resume.disabled=true;}
   if(phase!=='stopped')action('stop','stop');
   if(!retireOnly&&(phase==='awaiting-recovery'||phase==='stopped'&&s.failure)&&mode!=='monitor')action('inspect','inspect');
   action('cancel-warning','cancel');
  }
  box.append(actionGroup);
  if(state?.actionError)box.append(el('p',c.stale,'qa-sim-warning'));
  if(!retireOnly&&s.failure&&phase==='awaiting-recovery'){
   box.append(el('p',c.failedIssue+': '+(c[s.failure.code]||c.nonrecoverable)+' · '+s.failure.progress+'%','qa-sim-warning'));
   if(s.investigation){
    const list=el('div',null,'qa-supervision-options');list.append(el('h4',c.options),el('p',s.options.length?c.approveNote:c.noOptions,'qa-sim-note'));
    for(const opt of s.options){const row=el('div',null,'qa-supervision-option');row.append(el('strong',(c[opt.resourceClass]||c.proposal)+' · '+c.quote+': '+opt.cost),el('p',c.additional+': '+(opt.additionalHold>0?'+':'')+opt.additionalHold,'qa-sim-note'));
     const b=action('approve','approval',{optionId:opt.id},row);b.dataset.optionId=opt.id;list.append(row);}
    if(s.options.length)action('dismiss','dismiss',{},list);
    const failures={'attempt-limit':'attemptLimit','insufficient-credits':'creditIssue','expenditure-limit':'expenditureLimit','emergency-reserve':'reserveIssue','recovery-limit':'reserveIssue','unavailable':'resourceIssue','capabilities':'capabilityIssue','context':'contextIssue','evidence-incompatible':'evidenceIssue','reservation':'reservationIssue'};
    const why=Object.entries(s.investigation.rejected||{});if(why.length){const d=el('details');d.append(el('summary',c.details));const ul=el('ul');for(const [code,n] of why)ul.append(el('li',(c[failures[code]]||c.resourceIssue)+': '+n));d.append(ul);list.append(d);}
    box.append(list);
   }
  }
  if(s.warning){const warning=el('div',null,'qa-supervision-warning');warning.setAttribute('role','alert');warning.append(el('p',c.warning),el('p',c.warningSpent+': '+s.warning.spent+' · '+c.warningReserved+': '+s.warning.reserved));action('cancel-confirm','confirmCancel',{warningId:s.warning.id},warning);box.append(warning);}
  const f=s.finance;if(f){const d=el('details',null,'qa-supervision-finance');d.open=!!financeOpen;d.append(el('summary',c.finance));const dl=el('dl');for(const [key,k] of [['approvedLimit',c.limit],['otherReservations',c.other],['reserved',c.reserved],['spent',c.spent],['remainingCredits',c.remaining]]){const value=el('dd',String(f[key]));value.dataset.creditField=key;dl.append(el('dt',k),value);}d.append(dl);box.append(d);}
  if(s.ownerDiagnostics){
   const o=s.ownerDiagnostics,d=el('details',null,'qa-supervision-owner');d.append(el('summary',c.ownerDiag));
   const dl=el('dl');for(const [key,k] of [['attemptedUnits',c.internalAttempted],['emergencyReserve',c.emergencyTotal],['emergencyConsumed',c.emergencySpent],['emergencyRemaining',c.emergency]]){const value=el('dd',String(o[key]));value.dataset.ownerField=key;dl.append(el('dt',k),value);}d.append(dl);box.append(d);
  }
  section.append(box);
 }
 function render(host,spec,{language='en',state,onRun,supervisionMode,onSupervisionMode,onControl,financeOpen=false,disabled=false,opened=false}={}){
  if(spec?.version!==1||spec.mode!=='fictional-simulation')return;
  const c=words[language==='sw'?'sw':'en'],el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const section=el('section',null,'qa-multi-simulation');section.setAttribute('aria-label',c.title);
  section.append(el('h3',c.title),el('p',c.notice,'qa-sim-note'));
  const status=state?.status||'ready',active=['queued','running','pausing','stopping','resuming','failing'].includes(status),supervised=spec.supervisionAvailable===true,sc=supervisionWords[language==='sw'?'sw':'en'],retireOnly=spec.retireOnly===true;
  const line=el('p',spec.blocked?c.blocked:supervised&&status==='error'?(state?.reconnectExisting?sc.reconnected:sc.connectionLost):c[status]||sc[status]||c.error,'qa-sim-status');line.setAttribute('role','status');line.dataset.state=status;section.append(line);
  const button=el('button',supervised&&state?sc.reconnect:status==='interrupted'?c.retry:c.run,'page-action-btn qa-sim-run');button.type='button';button.disabled=disabled||spec.blocked||active||state?.controlPending||typeof onRun!=='function';button.hidden=supervised&&!!state&&status!=='error';button.onclick=onRun;section.append(button);
  if(supervised)renderSupervision(section,language,state,supervisionMode,onSupervisionMode,onControl,disabled,financeOpen,retireOnly);
  if(retireOnly){host.append(section);return;}
  const details=el('details',null,'qa-sim-details');details.open=opened||!!state;details.append(el('summary',c.details+' · '+(c[spec.strategy]||spec.strategy)));
  const list=el('ol',null,'qa-sim-ops'),indexes=new Map(spec.nodes.map((n,i)=>[n.id,i+1]));
  for(const n of spec.nodes){
   const row=el('li'),name=el('div',(c[n.operation]||n.operation)+(n.resourceClass===n.operation?'':' · '+(c[n.resourceClass]||n.resourceClass)),'qa-sim-name');
   const code=state?.statuses?.[n.id]||'pending',dependency=n.dependencies.map(x=>indexes.get(x)).filter(Boolean);
   if(state?.supervision?.overrides?.some(o=>o.nodeId===n.id))name.append(el('small',language==='sw'?'Rasilimali mbadala iliyoidhinishwa':'Approved alternate resource'));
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
 // During an unchanged supervision phase keep the actual controls mounted
 // while streaming progress, report text, operation statuses and safe
 // credit values. Rebuild only on state/authorization/structure changes.
 function updateLive(host,spec,state,language='en'){
  const section=host.querySelector('.qa-multi-simulation'),sup=state?.supervision;
  if(!section||!sup)return false;
  const c=words[language==='sw'?'sw':'en'],sc=supervisionWords[language==='sw'?'sw':'en'];
  const progress=section.querySelector('progress'),label=section.querySelector('[data-supervision-progress-label]');
  if(!progress||!label)return false;
  const report=section.querySelector('.qa-sim-draft'),stats=section.querySelector('.qa-sim-stats');
  if((!!state.report)!==!!report||(!!state.stats)!==!!stats)return false;
  progress.value=sup.progress;progress.dataset.progress=String(sup.progress);label.textContent=sc.progress+': '+sup.progress+'%';
  if(report&&report.textContent!==state.report)report.textContent=state.report;
  for(const d of section.querySelectorAll('[data-credit-field]'))d.textContent=String(sup.finance[d.dataset.creditField]);
  for(const d of section.querySelectorAll('[data-owner-field]')){if(!sup.ownerDiagnostics)return false;d.textContent=String(sup.ownerDiagnostics[d.dataset.ownerField]);}
  const rows=section.querySelectorAll('.qa-sim-ops li'),indices=new Map(spec.nodes.map((n,i)=>[n.id,i+1]));
  for(let i=0;i<rows.length;i++){
   const n=spec.nodes[i];if(!n)return false;const code=state.statuses?.[n.id]||'pending',dependency=n.dependencies.map(x=>indices.get(x)).filter(Boolean),small=rows[i].querySelector(':scope > small');
   rows[i].dataset.nodeState=code;if(small)small.textContent=(c[code]||c.pending)+(dependency.length?' · ← '+dependency.join(', '):'');
  }
  if(stats){
   const values=[[c.executed,state.stats.executed],[c.cached,state.stats.reused],[c.handoff,state.stats.handoffBytes],[c.localHandoff,state.stats.localHandoffBytes],[c.nonLocalHandoff,state.stats.nonLocalHandoffBytes],[c.unresolved,state.status==='completed'&&state.stats.evidenceState==='established'&&Number.isInteger(state.stats.unresolved)?state.stats.unresolved:state.stats.evidenceState==='unavailable'?c.notEstablished:c.checking]];
   if(stats.children.length!==values.length)return false;values.forEach(([k,v],i)=>{stats.children[i].textContent=k+': '+v;});
  }
  return true;
 }
 root.QovarkMultiResourceSimulation={render,updateLive};
})(window);
