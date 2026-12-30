(function(root){
 'use strict';
 const labels={
 en:{
  heading:'Processing preference',automatic:'QOVARK Automatic',fast:'Fast',balanced:'Balanced',precision:'Precision',recommended:'Recommended',
  automaticDesc:'Minimum suitable resources for each step.',fastDesc:'Faster suitable resources where available; simulated cost may rise.',balancedDesc:'More depth for interpretation when needed.',precisionDesc:'Extra care for accuracy and internal evidence checks where useful.',
  updating:'Updating recommendations…',stale:'Refresh to see recommendations for this preference.',unsupported:'Requested action',unsupportedAction:'This action is not supported by Deep Analysis.',formatStep:'Format output',draftStep:'Draft narrative',notice:'Recommendation only. The current worker and credit requirement are unchanged.',
  detail:'Suggested resources',available:'Suggested',conditional:'Needs evidence check',unavailable:'Resource unavailable',blocked:'Resolve the required items first.',reuse:'Resume the saved job; no new resource recommendation.',
  estimation:'Fictional planning units',partial:'Partial estimate only',unknown:'Not available',noContext:'Source capacity cannot be confirmed from metadata alone.',local:'Local tools',lightweight:'Lightweight AI',standard:'Standard AI',advanced:'Advanced reasoning',verification:'Internal evidence check',clarification:'User clarification',
  calculation:'Calculation',extraction:'Extraction',visual:'Visual interpretation',comparison:'Comparison',summary:'Summarisation',reporting:'Report preparation',reasoning:'Reasoning',research:'External research',
  exactArithmetic:'Reliable arithmetic without extra reasoning.',nativeExtraction:'Existing document extraction; readability must be checked.',selectedReuse:'Use selected evidence and preserve source references.',numericComparison:'Compare supplied values directly.',comparisonInterpretation:'Compare meaning and context.',complexJudgment:'Complex judgments or multi-step reasoning are requested.',summaryText:'Summarise text at the necessary depth.',interpretation:'Interpret findings at the necessary depth.',narrativeDraft:'Draft the requested narrative.',formatOutput:'Format the result without additional reasoning.',independentCheck:'Cross-check findings against evidence within Deep Analysis.',visualInterpretation:'Interpret visual evidence; availability and readability need review.',resolveRequirements:'Clarify or supply what is required.',clarifyObjective:'Clarify the expected operation or deliverable.',reviewEvidence:'Review incomplete or uncertain source coverage.',sourceConflict:'The instructions exclude documents, but files are attached. Review the scope; the current worker does not skip them.',missingVisual:'Supply the image, chart or diagram before choosing a visual resource.',externalRequired:'External research is required but not supported by this worker.',unknownFormat:'Source format cannot be confirmed from available metadata.',noCapability:'No profile meets the required capabilities.',contextLimit:'No suitable profile has enough declared input capacity.',speedTradeoff:'Fast preference raises the fictional cost for this step.',speedLimited:'No faster capable profile is available.',costNote:'Fictional profiles and fixed simulated units, not prices, tokens, times or actual credits. No provider is dispatched.'
 },
 sw:{
  heading:'Upendeleo wa uchakataji',automatic:'QOVARK Otomatiki',fast:'Haraka',balanced:'Uwiano',precision:'Usahihi',recommended:'Inapendekezwa',
  automaticDesc:'Rasilimali zinazotosha kwa kila hatua.',fastDesc:'Rasilimali za haraka zinazofaa; gharama ya mfano inaweza kuongezeka.',balancedDesc:'Ufafanuzi wa kina zaidi inapohitajika.',precisionDesc:'Tahadhari zaidi kwa usahihi na ukaguzi wa ndani wa ushahidi inapofaa.',
  updating:'Inasasisha mapendekezo…',stale:'Sasisha ili kuona mapendekezo ya upendeleo huu.',unsupported:'Kitendo kilichoombwa',unsupportedAction:'Kitendo hiki hakipatikani katika Uchambuzi wa kina.',formatStep:'Panga matokeo',draftStep:'Andaa rasimu',notice:'Pendekezo tu. Uchakataji wa sasa na salio linalohitajika havijabadilika.',
  detail:'Rasilimali zinazopendekezwa',available:'Pendekezo',conditional:'Ushahidi unahitaji ukaguzi',unavailable:'Rasilimali haipatikani',blocked:'Tatua mahitaji ya lazima kwanza.',reuse:'Endelea na kazi iliyohifadhiwa; hakuna pendekezo jipya.',
  estimation:'Vipimo vya gharama vya mfano',partial:'Makadirio ya sehemu tu',unknown:'Haipatikani',noContext:'Uwezo wa kupokea maudhui hauwezi kuthibitishwa kutokana na sifa za faili pekee.',local:'Zana za ndani',lightweight:'AI nyepesi',standard:'AI ya kawaida',advanced:'Uchanganuzi wa kina',verification:'Ukaguzi wa ndani wa ushahidi',clarification:'Ufafanuzi wa mtumiaji',
  calculation:'Hesabu',extraction:'Utoaji wa taarifa',visual:'Ufafanuzi wa picha',comparison:'Ulinganisho',summary:'Muhtasari',reporting:'Maandalizi ya ripoti',reasoning:'Uchanganuzi',research:'Utafiti wa nje',
  exactArithmetic:'Hesabu za moja kwa moja bila uchanganuzi wa ziada.',nativeExtraction:'Toa taarifa kwa zana zilizopo; hakiki usomaji.',selectedReuse:'Tumia ushahidi uliochaguliwa na marejeo yake.',numericComparison:'Linganisha thamani zilizotolewa moja kwa moja.',comparisonInterpretation:'Linganisha maana na muktadha.',complexJudgment:'Tathmini changamano au ya hatua nyingi imeombwa.',summaryText:'Fupisha maandishi kwa kina kinachohitajika.',interpretation:'Fafanua matokeo kwa kina kinachohitajika.',narrativeDraft:'Andaa rasimu ya maelezo iliyoombwa.',formatOutput:'Panga matokeo bila uchanganuzi wa ziada.',independentCheck:'Hakiki matokeo kwa kulinganisha na ushahidi ndani ya Uchambuzi wa kina.',visualInterpretation:'Fafanua picha; hakiki upatikanaji na usomaji.',resolveRequirements:'Fafanua au toa taarifa zinazohitajika.',clarifyObjective:'Fafanua lengo au matokeo yanayotarajiwa.',reviewEvidence:'Hakiki ushahidi usiokamilika au wenye shaka.',sourceConflict:'Maelekezo yanakataza nyaraka lakini faili zimeambatishwa. Hakiki wigo; mfumo wa sasa hauziruki.',missingVisual:'Toa picha, chati au mchoro kabla ya kuchagua rasilimali ya picha.',externalRequired:'Utafiti wa nje unahitajika lakini haupatikani katika mfumo huu.',unknownFormat:'Aina ya faili haiwezi kuthibitishwa kwa sifa zilizopo.',noCapability:'Hakuna rasilimali inayotimiza uwezo unaohitajika.',contextLimit:'Hakuna rasilimali inayoweza kupokea kiasi hiki cha maudhui.',speedTradeoff:'Upendeleo wa haraka unaongeza gharama ya mfano hapa.',speedLimited:'Hakuna rasilimali inayofaa na iliyo haraka zaidi.',costNote:'Hivi ni vipimo vya mfano, si bei, tokeni, muda au salio halisi. Hakuna huduma ya AI inayotumiwa.'
 }};
 // Status and resource class use separate text slots. Do not expose simulated
 // vendor/model IDs, raw capability codes, pricing or arbitrary HTML.
 function render(host,result,{onPreference,loading=false,preference,opened=false,language}={}){
  if(result?.version!==1||result.mode!=='recommendation-only')return;
  const c=labels[language==='en'||language==='sw'?language:result.language==='en'?'en':'sw'],el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const section=el('section',null,'qa-resource-recommendation');section.setAttribute('aria-label',c.heading);
  section.append(el('h3',c.heading));
  if(result.status==='reuse'){section.append(el('p',c.reuse,'qa-resource-note'));host.append(section);return;}
  const choices=el('div',null,'qa-resource-prefs');choices.setAttribute('role','group');choices.setAttribute('aria-label',c.heading);
  const selected=preference||result.preference;
  for(const key of ['automatic','fast','balanced','precision']){
   const b=el('button',null,'page-action-btn qa-resource-choice');b.type='button';b.dataset.preference=key;b.setAttribute('aria-pressed',String(selected===key));b.disabled=loading||typeof onPreference!=='function';
   b.append(el('span',c[key]));if(key==='automatic')b.append(el('small',c.recommended));b.onclick=()=>onPreference?.(key);choices.append(b);
  }
  section.append(choices,el('p',c[selected+'Desc']||c.automaticDesc,'qa-resource-desc'),el('p',c.notice,'qa-resource-note'));
  if(loading||result.preference!==selected){section.append(el('p',loading?c.updating:c.stale,'qa-resource-note'));host.append(section);return;}
  if(result.status==='blocked')section.append(el('p',c.blocked,'qa-resource-warning'));
  else if(result.status==='unavailable')section.append(el('p',c.unavailable,'qa-resource-warning'));
  const details=el('details',null,'qa-resource-details');details.open=opened;
  details.append(el('summary',c.detail+' · '+result.operations.length));
  const list=el('ul',null,'qa-resource-list');
  for(const row of result.operations){
   const item=el('li'),top=el('div',null,'qa-resource-row');
   top.append(el('span',c[row.reason==='formatOutput'?'formatStep':row.reason==='narrativeDraft'?'draftStep':row.operation]||c.unknown),el('strong',row.resourceClass==='verification'&&row.operation==='verification'?c.available:row.resourceClass?c[row.resourceClass]:c.unavailable));item.append(top);
   if(row.status==='conditional')item.append(el('small',c.conditional,'qa-resource-warning'));
   item.append(el('p',c[row.reason]||c.unknown));if(row.speedTradeoff)item.append(el('small',c.speedTradeoff,'qa-resource-note'));if(row.speedLimited)item.append(el('small',c.speedLimited,'qa-resource-note'));
   list.append(item);
  }
  details.append(list);
  const units=Number.isSafeInteger(result.simulatedUnits)?String(result.simulatedUnits):c.unknown;
  details.append(el('p',c.estimation+': '+units+(result.partial?' · '+c.partial:''),'qa-resource-cost'));
  if(result.context==='unverified')details.append(el('p',c.noContext,'qa-resource-note'));
  details.append(el('p',c.costNote,'qa-resource-note'));section.append(details);host.append(section);
 }
 root.QovarkResourceRecommendations={render};
})(window);
