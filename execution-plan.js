(function(root){
 'use strict';
 const labels={
  en:{
   heading:'Execution plan',readOnly:'Viewing does not reserve credits',simulated:'Simulated processing only',unavailable:'Processing unavailable',
   existing:'Existing analysis',ready:'Ready to review',blocked:'Needs attention',refresh:'Refresh plan',details:'Processing details',resources:'Evidence and resources',output:'Expected output',credit:'Credit requirement',
   operations:'Suggested approach',sequence:'What the worker will do',recommendations:'Preparation and recommendations',requirements:'Required before submission',optionalHeading:'Optional recommendations',reviewTask:'Return to task',requiredFiles:'Documents required',manualAlternative:'Approved manual-data alternative',manualProvided:'Manually supplied figures',duplicateEvidence:'Identical document content counts once, even with different filenames.',identityPending:'Some document identities are unverified. Matching-size files will be checked before any credit is reserved.',
   selected:'Selected evidence',full:'Original supporting files',files:'Files',extra:'Additional files',sections:'Selected sections',partial:'Some original content was not fully inspected.',
   prior:'Selection confirmed earlier. Original evidence will be checked again; this is not factual verification.',
   unread:'Content coverage has not been verified by this plan.',confirmed:'Confirmed scope',withContext:'Selected evidence with necessary context',
   simulatedCredit:'simulated credit',simulatedCredits:'simulated credits',none:'No new reservation',unknown:'Not available',reserved:'Reserved for this job',settled:'Settled for this job',released:'Released for this job',
   refreshNeeded:'Plan changed or could not be checked. Refresh before confirming.',preparing:'Checking execution plan…',scopeChanged:'The confirmed scope changed. Return to the task and reopen Deep Analysis.',
   advisory:'Recommendation',required:'Must resolve',conditional:'If applicable',worker:'Worker step',skip:'Not used',selectedStep:'Selected path',reuse:'Reuse existing',
   calculation:'Calculation', extraction:'Extraction', comparison:'Comparison', summary:'Summarisation', reporting:'Structured reporting', reasoning:'Reasoning and interpretation',
   validate:'Check source permissions and availability',extract:'Prepare source material',analyze:'Review extracted text sections',visual:'Review visual evidence',synthesize:'Prepare consolidated findings and retain differences',draft:'Prepare report sections',verify:'Check report structure, evidence and export',save:'Save the draft',
   existingStep:'Open saved job or draft; recover completed checkpoints where available',
   selectedReuse:'Reuse the confirmed source selection and references, not a new full-file selection.',
   revalidate:'The worker still reads selected originals to verify hashes and rebuild evidence; native full-document processing is bypassed afterward.',
   noWebNeeded:'External research is not indicated; this worker does not browse the web.',
   simpleReasoning:'Simple arithmetic is sufficient in principle. The current simulated worker still uses its standard report pipeline; no reduced reasoning or price is promised.',
   retainConflicts:'Keep conflicting figures and identify which source supports each value.',
   existingAdvice:'A saved job already exists. Do not submit it again; resume or open its draft. Completed matching checkpoints can be reused by the existing worker.',
   scope:'The confirmed scope is missing or has changed.',processing:'Simulated processing is currently unavailable.',selection:'The saved selection cannot be verified. Reopen Fast Recheck.',extraSelective:'Additional files cannot be combined with confirmed selective evidence. Return to Scope Brief.',
   limits:'Check the supporting file count and sizes.',missingFiles:'Required documents are missing. Add the remaining documents and refresh, or confirm a corrected Scope Brief.',missingData:'The figures needed for this task are missing. Supply the actual values or a relevant source.',optionalFiles:'Extra documents were suggested but are not required.',instructionsConflict:'The confirmed instructions conflict. Correct and confirm an achievable scope.',unsupportedOperation:'A requested action cannot be performed by Deep Analysis. Revise the scope before submitting.',optionalOperation:'An optional action is unavailable and will not be performed.',
   external:'Web research is required but unavailable. Supply relevant sources and confirm a revised source-based objective, or confirm a scope without web research.',externalOptional:'Optional web research is unavailable and will not be performed.',
   conflict:'The objective calls for reconciling conflicting evidence. No conflicts have been resolved yet.',extraUnread:'Additional files have not been inspected for relevance or contents.',
   coverage:'Excluded or unreadable sections may contain essential context.',content:'File presence is verified, not content coverage. Review supporting evidence if uncertain.',
   outputIssue:'The requested output format needs review.',
   scopeCorrection:'A confirmed scope is read-only. Create and confirm a corrected task if the objective or requirements must change.',simulationNote:'The simulated run tests the workflow using mock results. It does not establish the accuracy of the findings.',
   policy:'The plan does not start work. Charges, routing and checkpoint rules remain unchanged. Review the current plan and confirm separately.'
  },
  sw:{
   heading:'Mpango wa uchambuzi',readOnly:'Kuangalia mpango hakuhifadhi salio',simulated:'Uchakataji wa majaribio tu',unavailable:'Uchakataji haupatikani',
   existing:'Uchambuzi uliopo',ready:'Tayari kuhakikiwa',blocked:'Inahitaji ukaguzi',refresh:'Sasisha mpango',details:'Maelezo ya uchakataji',resources:'Ushahidi na rasilimali',output:'Matokeo yanayotarajiwa',credit:'Salio linalohitajika',
   operations:'Njia inayopendekezwa',sequence:'Hatua za uchakataji',recommendations:'Maandalizi na mapendekezo',requirements:'Lazima kabla ya kuwasilisha',optionalHeading:'Mapendekezo ya hiari',reviewTask:'Rudi kwenye kazi',requiredFiles:'Nyaraka zinazohitajika',manualAlternative:'Njia mbadala ya takwimu iliyoidhinishwa',manualProvided:'Takwimu zilizotolewa kwa mkono',duplicateEvidence:'Nyaraka zenye maudhui sawa huhesabiwa mara moja, hata zikiwa na majina tofauti.',identityPending:'Utambulisho wa baadhi ya nyaraka haujathibitishwa. Faili zenye ukubwa sawa zitahakikiwa kabla ya kuhifadhi salio lolote.',
   selected:'Ushahidi uliochaguliwa',full:'Faili asili za ushahidi',files:'Faili',extra:'Faili za ziada',sections:'Sehemu zilizochaguliwa',partial:'Baadhi ya maudhui asili hayakukaguliwa kikamilifu.',
   prior:'Uchaguzi ulithibitishwa awali. Ushahidi asili utakaguliwa tena; ukweli wa takwimu haujathibitishwa.',
   unread:'Mpango huu haujathibitisha maudhui ya ushahidi.',confirmed:'Wigo uliothibitishwa',withContext:'Ushahidi uliochaguliwa pamoja na muktadha muhimu',
   simulatedCredit:'salio la majaribio',simulatedCredits:'salio la majaribio',none:'Hakuna salio jipya litakalohifadhiwa',unknown:'Haipatikani',reserved:'Salio limehifadhiwa kwa kazi hii',settled:'Salio la kazi hii limekatwa',released:'Salio la kazi hii limerudishwa',
   refreshNeeded:'Mpango umebadilika au haukuweza kuhakikiwa. Usasishe kabla ya kuthibitisha.',preparing:'Inakagua mpango wa uchambuzi…',scopeChanged:'Wigo uliothibitishwa umebadilika. Rudi kwenye kazi na ufungue uchambuzi tena.',
   advisory:'Pendekezo',required:'Lazima kutatuliwa',conditional:'Ikiwa inahitajika',worker:'Hatua ya uchakataji',skip:'Haitatumika',selectedStep:'Ushahidi uliochaguliwa',reuse:'Tumia iliyopo',
   calculation:'Hesabu',extraction:'Utoaji wa taarifa',comparison:'Ulinganisho',summary:'Muhtasari',reporting:'Ripoti iliyopangwa',reasoning:'Uchanganuzi na ufafanuzi',
   validate:'Hakiki ruhusa na upatikanaji wa vyanzo',extract:'Andaa ushahidi wa chanzo',analyze:'Changanua sehemu za maandishi',visual:'Changanua ushahidi wa picha',synthesize:'Andaa matokeo yaliyounganishwa bila kufuta tofauti',draft:'Andaa sehemu za ripoti',verify:'Hakiki muundo, ushahidi na upakuaji',save:'Hifadhi rasimu',
   existingStep:'Fungua kazi au rasimu iliyohifadhiwa; endelea kutoka hatua zilizokamilika inapowezekana',
   selectedReuse:'Tumia uchaguzi uliothibitishwa na marejeo yake bila kuchagua faili nzima upya.',
   revalidate:'Mfumo bado husoma faili asili zilizochaguliwa ili kuhakiki uhalali wake na kuandaa ushahidi; hautatumia uchakataji wa faili nzima baada ya hapo.',
   noWebNeeded:'Hakuna utafiti wa nje ulioombwa; mfumo huu hautafuti kwenye mtandao.',
   simpleReasoning:'Hesabu rahisi inaweza kutosha. Mfumo wa sasa wa majaribio bado unatumia mchakato wa kawaida wa ripoti; hauahidi kupunguza uchanganuzi au gharama.',
   retainConflicts:'Hifadhi takwimu zinazokinzana na bainisha chanzo cha kila thamani.',
   existingAdvice:'Kazi iliyohifadhiwa tayari ipo. Usiwasilishe tena; endelea au fungua rasimu. Hatua zilizokamilika zinazolingana zinaweza kutumiwa tena.',
   scope:'Wigo uliothibitishwa haupo au umebadilika.',processing:'Uchakataji wa majaribio haupatikani kwa sasa.',selection:'Uchaguzi uliohifadhiwa hauwezi kuhakikiwa. Fungua Fast Recheck tena.',extraSelective:'Faili za ziada haziwezi kuunganishwa na ushahidi uliothibitishwa. Rudi kwenye wigo.',
   limits:'Hakiki idadi na ukubwa wa faili.',missingFiles:'Nyaraka muhimu hazijakamilika. Ongeza zilizobaki na usasishe mpango, au thibitisha wigo uliorekebishwa.',missingData:'Takwimu muhimu hazipo. Toa thamani halisi au chanzo kinachofaa.',optionalFiles:'Nyaraka za ziada zimependekezwa tu; si lazima.',instructionsConflict:'Maelekezo yanakinzana. Rekebisha na uthibitishe wigo unaotekelezeka.',unsupportedOperation:'Kitendo kilichoombwa hakiwezi kufanywa na Uchambuzi wa kina. Rekebisha wigo kabla ya kuwasilisha.',optionalOperation:'Kitendo cha hiari hakipatikani na hakitafanywa.',
   external:'Utafiti wa mtandaoni unahitajika lakini haupatikani. Toa vyanzo na uthibitishe lengo jipya linalotumia vyanzo hivyo, au uthibitishe wigo bila utafiti wa mtandaoni.',externalOptional:'Utafiti wa mtandaoni wa hiari haupatikani na hautafanywa.',
   conflict:'Lengo linahitaji kulinganisha ushahidi unaokinzana. Tofauti hazijatatuliwa.',extraUnread:'Maudhui na umuhimu wa faili za ziada bado hayajakaguliwa.',
   coverage:'Sehemu zilizoondolewa au zisizosomeka huenda zina muktadha muhimu.',content:'Upatikanaji wa faili umethibitishwa, si maudhui yake. Hakiki ushahidi ikiwa una shaka.',
   outputIssue:'Muundo wa matokeo unahitaji kukaguliwa.',
   scopeCorrection:'Wigo uliothibitishwa ni wa kusoma tu hapa. Unda na uthibitishe kazi iliyorekebishwa ikiwa lengo au mahitaji lazima yabadilike.',simulationNote:'Jaribio hutumia matokeo ya mfano kupima mtiririko wa kazi. Halithibitishi usahihi wa matokeo.',
   policy:'Mpango hauanzishi kazi. Masharti ya salio, uchakataji na urejeshaji hayajabadilika. Hakiki mpango na uthibitishe kando.'
  }
 };
 const copy=lang=>labels[lang==='sw'?'sw':'en'];
 // The app's resolved interface setting is separate from the objective's
 // detected language. Do not change the server plan or recommendation.
 const displayLanguage=plan=>{const chosen=document.documentElement?.getAttribute('data-qovark-language');return chosen==='en'||chosen==='sw'?chosen:plan?.language==='sw'?'sw':'en';};
 function render(host,plan,{refresh,onRefresh,onReview,onPreference,preference,simulationState,onSimulation,supervisionMode,onSupervisionMode,onSimulationControl,loading=false,error='',stale=false}={}){
  const lang=displayLanguage(plan),c=copy(lang),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const supervisionFinanceOpen=host.querySelector('.qa-supervision-finance')?.open===true;
  const open=host.querySelector('.qa-plan-details')?.open===true,resourceOpen=host.querySelector('.qa-resource-details')?.open??host.dataset.resourceOpen==='true',resourceFocus=host.contains(document.activeElement)?document.activeElement.dataset.preference:null,restoreFocus=host.contains(document.activeElement)&&document.activeElement.classList.contains('qa-plan-refresh');host.dataset.resourceOpen=String(resourceOpen);host.replaceChildren();host.hidden=false;
  const header=el('div',null,'qa-plan-header'),titles=el('div');
  const title=el('h2',c.heading);title.id='qa-plan-heading';titles.append(title,el('small',c.readOnly));header.append(titles);
  const button=el('button',c.refresh,'page-action-btn qa-plan-refresh');button.type='button';button.disabled=loading;button.hidden=plan?.existing===true;button.onclick=onRefresh||refresh;header.append(button);host.append(header);if(restoreFocus&&!loading&&!button.hidden)button.focus({preventScroll:true});
  const alert=el('p',loading?c.preparing:(error||stale?(error||c.refreshNeeded):''),'qa-plan-status');alert.setAttribute('role','status');alert.setAttribute('aria-live','polite');host.append(alert);
  if(!plan)return;
  const state=el('div',plan.existing?c.existing:plan.canSubmit&&!stale&&!error?c.ready:c.blocked,'qa-plan-badge');state.dataset.planState=plan.existing?'existing':plan.canSubmit&&!stale&&!error?'ready':'blocked';host.append(state,el('small',plan.processing==='simulated'?c.simulated:c.unavailable,'qa-plan-mode'));
  const info=el('dl',null,'qa-plan-grid');
  const add=(label,value)=>info.append(el('dt',label),el('dd',value));
  const translatedPlain=lang==='sw'&&plan.format==='txt'&&/^plain text report(?:\s*\(txt\))?$/i.test(String(plan.output).trim());
  add(c.output,translatedPlain?'Ripoti ya maandishi (TXT)':[plan.output,plan.format?'('+plan.format.toUpperCase()+')':''].filter(Boolean).join(' '));
  const e=plan.evidence,fileWord=n=>lang!=='sw'&&n===1?'file':c.files.toLowerCase(),coverage=e.mode==='selected'?e.confirmedFiles+' / '+e.originalFiles+' '+fileWord(e.originalFiles)+(e.selectedSections!==null?' · '+e.selectedSections+' / '+e.availableSections+' '+c.sections.toLowerCase():''):e.confirmedFiles+' '+fileWord(e.confirmedFiles);
  add(c.resources,(e.manualFiguresProvided&&!e.confirmedFiles&&!e.additionalFiles?c.manualProvided:coverage)+(e.additionalFiles?' + '+e.additionalFiles+' '+(lang!=='sw'&&e.additionalFiles===1?'additional file':c.extra.toLowerCase()):''));
  if(e.requiredFiles&&!plan.existing){
   const count=e.identityPending&&e.possibleDocuments!==e.availableDocuments?e.availableDocuments+'–'+e.possibleDocuments:e.availableDocuments;
   add(c.requiredFiles,e.manualAlternativeSatisfied?c.manualAlternative:count+' / '+e.requiredFiles);
  }
  
  const units=Number.isSafeInteger(plan.credit.units)?plan.credit.units+' '+(plan.credit.units===1?c.simulatedCredit:c.simulatedCredits):c.unknown;
  add(c.credit,plan.existing?units+' · '+(c[plan.credit.status]||c.unknown)+' · '+c.none:units+(plan.credit.newReservation?'':' · '+c.none));
  host.append(info);
  const badges=el('div',null,'qa-plan-ops');badges.setAttribute('aria-label',c.operations);
  plan.operations.forEach(op=>badges.append(el('span',c[op]||op)));host.append(el('h3',c.operations,'qa-plan-approach'),badges);
  if(plan.resourceRecommendation&&root.QovarkResourceRecommendations){
   root.QovarkResourceRecommendations.render(host,plan.resourceRecommendation,{onPreference,loading,preference,opened:resourceOpen,language:lang});
   if(resourceFocus&&!loading)host.querySelector('[data-preference='+resourceFocus+']')?.focus({preventScroll:true});
  }
  if(plan.multiResourceSimulation&&root.QovarkMultiResourceSimulation){
   root.QovarkMultiResourceSimulation.render(host,plan.multiResourceSimulation,{language:lang,state:simulationState,onRun:onSimulation,supervisionMode,onSupervisionMode,onControl:onSimulationControl,financeOpen:supervisionFinanceOpen,disabled:loading||stale||!!error});
  }
  if(e.identityPending&&!plan.existing){const note=el('p',c.identityPending,'qa-plan-identity');note.setAttribute('role','status');host.append(note);}
  const blockers=plan.outstanding.filter(item=>item.blocking),advisories=plan.outstanding.filter(item=>!item.blocking&&item.id!=='identityPending');
  const addIssues=(parent,items)=>{const list=el('ul');for(const item of items){const row=el('li',c[item.id==='output'?'outputIssue':item.id]||item.id);row.dataset.blocking=String(item.blocking);row.dataset.issue=item.id;list.append(row);}parent.append(list);};
  if(blockers.length){const section=el('div',null,'qa-plan-warnings');section.append(el('h3',c.requirements));addIssues(section,blockers);
   const scopeRequired=blockers.some(x=>['instructionsConflict','external','missingData','unsupportedOperation','missingFiles','selection','extraSelective','scope'].includes(x.id));
   if(scopeRequired){section.append(el('p',c.scopeCorrection,'qa-plan-correction'));if(onReview){const review=el('button',c.reviewTask,'page-action-btn qa-plan-review');review.type='button';review.disabled=loading;review.onclick=onReview;section.append(review);}}
   host.append(section);}
  const details=el('details',null,'qa-plan-details');details.open=open;details.append(el('summary',c.details+(advisories.length?' · '+advisories.length+' '+(lang==='sw'?'hiari':'optional') :'')));
  if(advisories.length){details.append(el('h3',c.optionalHeading));addIssues(details,advisories);}
  details.append(el('p',e.readiness==='previous-selection'?c.prior:c.unread));
  if(e.inspectionComplete===false)details.append(el('p',c.partial));
  details.append(el('h3',c.sequence));const steps=el('ol');
  for(const step of plan.steps){const li=el('li');li.append(el('span',c[step.id==='existing'?'existingStep':step.id]),el('small',c[step.state==='selected'?'selectedStep':step.state],'qa-plan-step-state'));steps.append(li);}details.append(steps);
  if(plan.advice.length){details.append(el('h3',c.recommendations));const list=el('ul');for(const key of plan.advice)list.append(el('li',c[key==='existing'?'existingAdvice':key]));details.append(list);}
  details.append(el('p',c.simulationNote),el('p',c.policy));host.append(details);
 }
 root.QovarkExecutionPlan={render,copy,displayLanguage};
})(window);
