// Shared deterministic intake. This is preparation, not analysis or verification.
(function(root){
  'use strict';
  const questions={
    Education:'What should the learner understand or be able to do?',
    Business:'What decision should the work support, and for whom?',
    Engineering:'What should the design or analysis achieve?',
    'Work & Operations':'Which process or outcome are you trying to improve?',
    Other:'What would you like to accomplish with this task?'
  };
  const contractions={thats:"that's",ive:"i've",im:"i'm",weve:"we've",havent:"haven't",hasnt:"hasn't",isnt:"isn't",dont:"don't",didnt:"didn't",cant:"can't",wont:"won't"};
  const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\b(thats|ive|im|weve|havent|hasnt|isnt|dont|didnt|cant|wont)\b/g,w=>contractions[w]).replace(/\s+/g,' ').trim();
  const sw=/\b(?:linganisha|andaa|tengeneza|andika|chambua|hakiki|hesabu|eleza|tafiti|nataka|ninahitaji|nisaidie|mauzo|gharama|ripoti|mwaka|masomo|wanafunzi|hesabu|mapato|hisa|bidhaa|nimemaliza|bado|ndiyo|ndio|hapana|badilisha|sahihisha|nimekupa|taarifa|faili|nyaraka|muhtasari|mpango|jedwali|sasa|tayari|mwezi|miezi|asilimia|matokeo|mahudhurio|idadi|shule|uhandisi|duka|hifadhi|wasilisho)\b/i;
  const action=/\b(?:build|write|create|compare|design|evaluate|analyse|analyze|calculate|review|check|proofread|edit|correct|verify|convert|extract|translate|compile|fix|inspect|explain|summari[sz]e|research|prepare|develop|draft|plan|assess|investigate|estimate|need|want|help me|find|produce|identify|improve|solve|determine|objective|goal|make|linganisha|andaa|tengeneza|andika|chambua|hakiki|hesabu|eleza|tafiti|nataka|ninahitaji|nisaidie|kagua|panga|fupisha|tafsiri|buni|rekebisha|thibitisha|bainisha|tathmini|toa)\b/i;
  const outputTypes=[
    ['report','ripoti',/\b(?:report|ripoti|taarifa ya)\b/i],
    ['presentation','wasilisho',/\b(?:presentation|slides?|wasilisho|pptx?)\b/i],
    ['summary','muhtasari',/\b(?:summary|muhtasari|summari[sz]e|fupisha)\b/i],
    ['spreadsheet','jedwali',/\b(?:spreadsheet|excel|xlsx|jedwali|table|csv)\b/i],
    ['essay','insha',/\b(?:essay|insha)\b/i],
    ['plan','mpango',/\b(?:plan|schedule|outline|mpango|ratiba|mpangilio)\b/i],
    ['proposal','pendekezo',/\b(?:proposal|pendekezo)\b/i],
    ['budget','bajeti',/\b(?:budget|bajeti)\b/i],
    ['checklist','orodha ya ukaguzi',/\b(?:checklist|orodha|list)\b/i],
    ['letter','barua',/\b(?:letter|email|memo|barua)\b/i],
    ['chart','chati',/\b(?:chart|graph|dashboard|chati)\b/i],
    ['code','msimbo',/\b(?:code|script|program|msimbo)\b/i],
    ['diagram','mchoro',/\b(?:diagram|mchoro)\b/i],
    ['design','muundo',/\b(?:design|model|muundo)\b/i],
    ['worksheet','zoezi',/\b(?:worksheet|exercise|zoezi)\b/i],
    ['quiz','maswali',/\b(?:quiz|maswali)\b/i],
    ['lesson','somo',/\b(?:lesson|somo)\b/i],
    ['comparison','ulinganisho',/\b(?:compare|comparison|linganisha|ulinganisho)\b/i],
    ['analysis','uchambuzi',/\b(?:analysis|analy[sz]e|chambua|uchambuzi|evaluate|tathmini|assess)\b/i],
    ['calculation','hesabu',/\b(?:calculate|calculation|hesabu)\b/i],
    ['review','ukaguzi',/\b(?:review|verify|check|hakiki|kagua)\b/i],
    ['explanation','maelezo',/\b(?:explain|eleza|explanation|maelezo)\b/i],
    ['translation','tafsiri',/\b(?:translate|tafsiri)\b/i]
  ];
  const formats=/\b(?:pdf|docx?|word|xlsx|excel|csv|pptx?|powerpoint|html|txt|plain text)\b/gi;
  const outputLabel=/^(?:expected output|deliverable|output|format|matokeo yanayotarajiwa|muundo)\s*[:–-]\s*/i;
  const outputCorrection=/^(?:actually|correction|sahihisha|badilisha|samahani)[:, ]+\s*/i;
  const outputText=t=>String(t).replace(outputCorrection,'');
  // A bare deliverable statement continues the current objective, not a second
  // task. Do not mistake instructions to include a chart/table for output.
  const bareDeliverable=/^(?:prepare|create|write|produce|andaa|tengeneza|andika)\s+(?:(?:a|an|the)\s+)?(?:(?:plain text|short|concise|detailed|two-page|pdf|word|excel)\s+)*(?:report|summary|presentation|spreadsheet|memo|ripoti(?: ya maandishi)?|muhtasari|wasilisho|jedwali)(?:\s+(?:in|as|kwa muundo wa)\s+(?:pdf|docx?|word|xlsx|excel|csv|pptx?|txt|plain text))?[.!]?$/i;
  const audienceContinuation=/^(?:(?:actually|correction|instead|sahihisha|badilisha|samahani|sasa|badala yake)[:, ]+)?(?:prepare|write|create|make|andaa|andika|tengeneza)\s+(?:(?:a|an|the)\s+)?(?:report|brief|document|presentation|summary|ripoti|muhtasari|wasilisho)\s+(?:for|kwa ajili ya|kwa)\s+[^.!?]+[.!]?$/i;
  // A short audience instruction continues the current objective. Avoid
  // interpreting words such as "research" or "summary" in recipient names
  // as a new output or objective; the scope engine resolves replacement.
  const shortAudienceContinuation=/^(?:(?:actually|correction|instead|sahihisha|badilisha|samahani|sasa|badala yake|and also|also|additionally|pia|maybe|perhaps|probably|labda|huenda|pengine|please|tafadhali)[:, ]+)*(?:(?:write|prepare|create|andika|andaa|tengeneza)(?:\s+it)?(?:\s+(?:also|pia))?|make\s+it)\s+(?:for|kwa ajili ya|kwa)\s+[^.!?]+[.!?]?$/i;
  const scopeDetailCorrection=/^(?:(?:actually|correction|instead|sahihisha|samahani|sasa)[:, ]+)?(?:replace|change|badilisha)\s+(?:the\s+)?(?:charts?|tables?|diagrams?|pictures?|graphs?|chati|jedwali|mchoro|picha|audience|hadhira|walengwa)\b/i;
  const supportingDirective=/^(?:use|include|add|show|tumia|jumuisha|ongeza|onyesha)\s+(?:(?:a|an|the)\s+)?(?:charts?|tables?|diagrams?|pictures?|graphs?|chati|jedwali|mchoro|picha)\b/i;
  const tokens=v=>norm(v).match(/[\p{L}\p{N}]+/gu)||[];
  const stop=new Set(tokens("i we a an the to please can could you my me for about help with some this that it on in as how do would like make want need give create prepare write produce draft detailed short long professional brief report proposal essay pdf memo presentation project output format file attached document work task build design compare analysis analyze analyse calculate review check explain summarize summary plan create table spreadsheet code chart list deliver objective goal data information something anything thing and or of from is be at year 2026 2025 2024 2027 linganisha andaa tengeneza andika chambua hakiki hesabu eleza tafiti nataka ninahitaji nisaidie kagua panga fupisha tafsiri buni rekebisha thibitisha bainisha tathmini toa ripoti muhtasari mpango jedwali wasilisho na ya za la wa cha kwa katika mwaka mwezi miezi hii huo hiyo sasa taarifa faili nyaraka kitu kazi mradi vizuri tafadhali kuhusu moja yote"));
  const subject=t=>tokens(t).filter(x=>!stop.has(x)&&!/^\d+$/.test(x)&&x.length>1).length>0;
  const greeting=/^(?:hi|hello|hey|thanks|thank you|good morning|good evening|habari|hujambo|mambo|asante|salama|shikamoo|poa)[.!\s]*$/i;
  const ordinary=/^(?:how are you|what (?:is|are) (?:your|you)|who are you|what can you do|what is (?:the )?(?:meaning|definition) of|what is [\p{L}\s]+\?|habari yako|unaendeleaje|wewe ni nani|nini maana ya|ni nini)\b/iu;
  const genericAttach=/^(?:please (?:analyse the attached image|inspect the attached file(?: and explain its contents)?)|attached(?: file| document)?|here(?: is| are)? (?:it|the file|the files|the document)|hii hapa|hizi hapa)[.!\s]*$/i;
  const pending=/\b(?:not yet|not (?:quite |all |really |fully )?(?:ready|done|finished|complete)|haven't (?:finished|uploaded|sent|attached)|have not (?:finished|uploaded|sent|attached)|not all|not everything|not the last|not the final|isn't all|isn't everything|don't proceed|do not proceed|one more (?:file|document|attachment)|another (?:file|document|attachment)|(?:will|need to|still need to) (?:upload|attach|send|share) (?:more|another|one|the remaining)|(?:one|a) (?:last|final) (?:file|document|attachment) to (?:add|send|upload|share)|more to (?:come|add|send|upload|share)|(?:need|want) to (?:add|send|upload|share) (?:more|another|one more)|hold on|wait(?: for)?|bado|sijamaliza|subiri|todavía no|pas encore)\b/i;
  const done=/\b(?:that(?:'s| is) (?:all|everything)|(?:i(?:'ve| have) )?finished (?:adding|providing|sending|sharing|uploading)|that(?:'s| is) it|nothing (?:more|else)(?: to (?:add|send|share))?|no (?:more|other|further) (?:files|documents|information|details|materials)|(?:shared|given|attached|provided|sent|uploaded|supplied) (?:you )?(?:everything|all\b)|(?:all|everything).{0,38}(?:provided|uploaded|sent|attached|supplied|shared)|you have everything|(?:i'm|i am|we're|we are) (?:all )?(?:done|finished|ready|set)|go ahead|(?:done|finished|all done|all set) (?:with|adding) (?:the |my )?(?:supporting )?(?:files|documents|information|details|materials)|ready to (?:proceed|create|move on|start)|nimemaliza|hiyo ni yote|nimekupa kila kitu|hakuna kingine|niko tayari|tuko tayari|endelea|ya terminé|eso es todo|c'est tout|j'ai terminé)\b/i;
  const explicit=/^(?:yes[,.! ]+)?(?:done|finished|ready|all done|all set|proceed|tayari|nimemaliza|endelea)(?:[,.! ]+(?:now|please|thanks|sasa|tafadhali))*[.! ]*$/i;
  const yes=/^(?:yes|yep|yeah|correct|absolutely|sure|ndiyo|ndio|sí|oui|all good|good to go|looks good|sawa)(?:[,!. ]+(?:please|thanks|thank you|tafadhali|asante))?[.! ]*$/i;
  const no=/^(?:no|nope|not now|hapana)[.! ]*$/i;
  const confirmAsk=/^(?:Have you finished (?:adding|providing|sharing) (?:all |the )?supporting (?:information|files|documents)\?|Is all (?:the )?supporting information ready\?|Have you provided everything needed\?|Je, umemaliza kuongeza taarifa zinazohitajika\?)$/i;
  const correction=/^(?:actually|instead|correction|change|make it|use|rather than|replace|i changed my mind|new objective|badilisha|sahihisha|badala ya|badala yake|tumia|samahani|nilimaanisha|lengo jipya|nimebadili mawazo|nataka sasa)(?:\b|(?=[:\s]))/i;
  const resume=/^(?:resume(?: the task)?|continue (?:the task|our task|where we left off)|let'?s continue(?: the task)?|pick up where we left off|where were we|tuendelee(?: na kazi)?|tunaendelea(?: na kazi)?|naendelea(?: na kazi)?|endelea na kazi(?: hii)?)[.!?\s]*$/i;
  const twoFiles=t=>/\b(?:two|both)\s+(?:source |supporting )?(?:files|documents|pdfs|spreadsheets)\b|\b(?:faili|nyaraka|hati)\s+mbili\b|\bmbili\s+(?:faili|nyaraka)\b/i.test(t);
  const groups={
    sales:/\b(?:sales?|revenue|turnover|mauzo|mapato)\b/i,
    costs:/\b(?:costs?|expenses?|expenditure|gharama|matumizi)\b/i,
    inventory:/\b(?:inventory|stock|warehouse|items|units|bidhaa|hisa|ghala|stoo)\b/i,
    education:/\b(?:students?|pupils?|grades?|marks?|attendance|school|wanafunzi|alama|mahudhurio|shule|matokeo)\b/i,
    engineering:/\b(?:load|stress|voltage|dimensions?|measurements?|beam|circuit|drawings?|vipimo|mkazo|volti|mchoro)\b/i,
    operations:/\b(?:delivery|deliveries|shipment|staff|shifts?|process|downtime|maintenance|orders?|usafirishaji|wafanyakazi|matengenezo|zamu)\b/i,
    unrelated:/\b(?:recipe|cooking|ingredients|football|holiday|vacation|weather|mapishi|chakula|mpira|likizo|hali ya hewa)\b/i
  };
  const topics=t=>Object.keys(groups).filter(k=>groups[k].test(norm(t).replace(/[_-]/g,' ').replace(/(?<=\p{L})(?=\d)|(?<=\d)(?=\p{L})/gu,' ')));
  // Identify actual year mentions, not arbitrary four-digit amounts or counts.
  // Offsets are used for surgical scope correction. No global number replacement.
  function periodRefs(value,{answer=false,objective=false}={}){
    const t=String(value||'');const refs=[];
    for(const m of t.matchAll(/\b(?:19|20)\d{2}\b/g)){
      const i=m.index,before=t.slice(Math.max(0,i-55),i),after=t.slice(i+4,i+44);
      if(/[\d.,]$/.test(before)||/^[\d]|^[.,]\d/.test(after))continue;
      if(/(?:\b(?:tzs|usd|ksh|kes|eur|sh|tsh|shilingi|amount|quantity|idadi)\s*[:=]?\s*|[$€£]\s*)$/i.test(before)||
        /^\s*(?:tzs|usd|ksh|kes|eur|sh|tsh|shilingi|milioni|million|thousand|units?|items?|pieces?|books?|students?|wanafunzi|bidhaa|vipande|kilograms?|kg|%)\b/i.test(after)||/^\s*%/.test(after))continue;
      if(/\b(?:paid|sold|bought|costs?|price|spent|charged|bei|gharama|nililipa|niliuza|nilinunua)\b[^.!?;]{0,24}\b(?:for|at|kwa)\s*$/i.test(before)&&!/\b(?:year|mwaka|period|kipindi)\b/i.test(before.slice(-24)))continue;
      const cue=/\b(?:reporting (?:year|period)|fiscal year|financial year|calendar year|year|period|mwaka|kipindi(?: cha taarifa)?|for|in|during|ya|za|wa|kwa mwaka|katika mwaka)\s*(?:kuwa|uwe|ni|to|is)?\s*[:=]?\s*$/i.test(before)||
        /^\s*(?:as (?:the )?|kama )?(?:reporting (?:year|period)|fiscal year|financial year|calendar year|year|mwaka|kipindi)\b/i.test(after);
      const explicitAnswer=answer&&(/^(?:\s*(?:use|choose|tumia|iwe|badilisha)?\s*)?(?:19|20)\d{2}[.!\s]*$/i.test(t)||
        /\b(?:use|choose|tumia|iwe)\s*$/i.test(before));
      const shorthand=objective&&/\b(?:report|ripoti|analysis|uchambuzi|compare|comparison|linganisha)\b/i.test(before)&&
        !/\b(?:sales|revenue|costs?|expenses?|mauzo|mapato|gharama|units?|items?|bidhaa)\s*(?:are|were|is|of|ni|yalikuwa|zilikuwa|=|:)\s*$/i.test(before)&&
        /^\s*[.!?]?$/.test(after);
      const leadingYear=objective&&/^\s*(?:(?:annual|quarterly|sales|finance|financial|inventory|attendance|mauzo|gharama)\s+)?(?:report|analysis|comparison|ripoti|uchambuzi|ulinganisho)\b/i.test(after);
      if(cue||explicitAnswer||shorthand||leadingYear)refs.push({year:m[0],index:i});
    }
    return refs;
  }
  function stripPeriods(t){const refs=periodRefs(t);let out=t;for(const ref of refs.reverse())out=out.slice(0,ref.index)+' '+out.slice(ref.index+4);return out;}
  function replacePeriod(t,from,to){
    const refs=periodRefs(t,{objective:true}).filter(ref=>ref.year===from);let out=t;
    for(const ref of refs.reverse())out=out.slice(0,ref.index)+to+out.slice(ref.index+4);
    return out;
  }
  const valueAfter=(metric,t)=>new RegExp('\\b(?:'+metric+')\\s*(?:are|were|is|of|ni|yalikuwa|zilikuwa|ilikuwa|=|:)?\\s*(?:tzs|usd|sh|tsh|\\$)?\\s*\\d[\\d,.]*','i').test(stripPeriods(t));
  const hasSales=t=>valueAfter('sales|revenue|mauzo|mapato',t);
  const hasCosts=t=>valueAfter('costs?|expenses?|gharama|matumizi',t);
  const concreteValues=t=>valueAfter('sales|revenue|costs?|expenses?|inventory|stock|marks?|attendance|mauzo|mapato|gharama|bidhaa|alama|mahudhurio',t)||
    /\b(?:has|have|contains?|holds?|ina|zina|kuna|zipo|ni)\s+(?:tzs|usd|sh|tsh|\$)?\s*\d[\d,.]*\s*(?:units?|items?|pieces?|books?|students?|wanafunzi|bidhaa|vipande|kg|kilograms?|%)\b/i.test(stripPeriods(t));
  // Only a standalone reporting-period instruction is superseded. A note
  // containing data, counts or monetary figures remains in the requirements.
  const periodInstruction=t=>periodRefs(t,{answer:true}).length>0&&!concreteValues(t)&&
    /^(?:(?:actually|correction|sahihisha|badilisha)[: ,]+)?(?:reporting (?:year|period)|fiscal year|financial year|calendar year|year|period|mwaka|kipindi|use|choose|tumia|iwe|for|in|during|(?:19|20)\d{2})\b/i.test(t)&&
    !/\b(?:include|add|also|show|calculate|compare|onyesha|ongeza|pia|hesabu|linganisha)\b/i.test(t);
  const refersToSource=t=>/\b(?:attached|uploaded|provided|supplied|this|these|the two)\s+(?:supporting\s+)?(?:files?|documents?|pdfs?|spreadsheet|report|statement|images?|csv|evidence)\b|\b(?:faili|nyaraka|ripoti|hati|picha)\s+(?:iliyoambatishwa|zilizoambatishwa|hii|hizi)\b/i.test(t);
  const needsSource=t=>refersToSource(t)||twoFiles(t)||topics(t).some(k=>k!=='unrelated')&&(/\b(?:actual|our|my|company|school|last|this year|mwaka|yetu|yangu|halisi|report|ripoti|compare|linganisha|calculate|hesabu|analysis|chambua|review|hakiki)\b/i.test(t)||periodRefs(t,{objective:true}).length>0)&&!/\b(?:template|example|sample|fictional|hypothetical|how to|mfano|kiolezo|buni|lesson|somo)\b/i.test(t);
  // A user can clarify the actual saved file contains another metric. This
  // does not attest to its correctness or coverage; no file is invented.
  const saidFileContains=(t,metric)=>{
    const yes=new RegExp('\\b(?:file|files|document|documents|spreadsheet|csv|workbook|faili|nyaraka|hati|ripoti)\\b[^.!?\\n]{0,80}\\b(?:contains?|includes?|has|have|covers?|ina|zina|inayo|zinayo|inajumuisha|zinajumuisha|imejumuisha|inaonyesha|zinaonyesha)\\b[^.!?\\n]{0,90}\\b(?:'+metric+')\\b','i');
    return String(t||'').split(/(?<=[.!?;])\s+|\n+/).some(line=>yes.test(line)&&!/\b(?:no|not|doesn.t|don.t|only|without|missing|haina|hazina|hakuna|pekee|bila)\b/i.test(line));
  };
  function targetOverlap(a,b){
    const words=t=>tokens(t).filter(x=>!stop.has(x)&&!/^\d+$/.test(x)&&x.length>2);
    const x=words(a), y=words(b);return x.some(word=>y.includes(word))||topics(a).some(k=>topics(b).includes(k));
  }
  function typeOf(t,language){
    const intent=t.replace(/\b(?:using|from|based on|kutoka|kwa kutumia)\s+(?:the |this |these |my |our |faili )?(?:attached |uploaded |provided )?(?:files?|documents?|reports?|pdfs?|spreadsheet|csv|nyaraka|ripoti|faili)\b.*$/i,'');
    const found=outputTypes.find(row=>row[2].test(intent));
    const fmt=[...new Set((intent.match(formats)||[]).map(s=>s.toLowerCase()))];
    const aliases={word:'docx',doc:'docx',excel:'xlsx',powerpoint:'pptx',ppt:'pptx','plain text':'txt'};
    const canonical=[...new Set(fmt.map(s=>aliases[s]||s))];
    return {label:found?.[language==='sw'?1:0]||canonical[0]||'',formats:canonical};
  }
  function inspect(turns,options={}){
    const files=new Set(),notes=[], historyObjectives=[];
    let goal='',output='',language='en',complete=false,waiting=false,asked=false,lastKind='ordinary',vague='',formatConflict=false,periodConflict=false,objectiveConflict=false;
    let explicitDeliverable='', types=[], conflictCandidates=[], period='', acknowledgedMismatch=false, lastAssistant='', unresolvedMismatch=false, periodCorrection='', originalPeriod='', supersededPeriods=[], supersededNotes=[], periodNotes=[], goalFromVague=false, pendingCoverage=new Set();
    for(const turn of (Array.isArray(turns)?turns:[])){
      if(turn.sender!=='user'){
        lastAssistant=String(turn.text||'').trim().replace(/^Mock Fast Chat · [^\n]*\n\n/,'');
        asked=confirmAsk.test(lastAssistant.replace(/^(?:Some file details suggest possible unrelated material; review them before continuing\. |Baadhi ya faili huenda hazihusiani na lengo; zikague\. )/,''))||/^Have you finished (?:adding|providing) (?:the )?supporting information\?$/i.test(lastAssistant);
        if(/^(?:The available file details suggest|Jina au taarifa zilizosomeka)/.test(lastAssistant))unresolvedMismatch=true;
        if(/(?:Can you share the expense figures or confirm an existing file contains them\?|Je, unaweza kutoa takwimu za gharama au kuthibitisha faili iliyopo ina gharama\?)$/.test(lastAssistant))pendingCoverage.add('costs');
        if(/(?:Can you share the sales figures or confirm an existing file contains them\?|Je, unaweza kutoa takwimu za mauzo au kuthibitisha faili iliyopo ina mauzo\?)$/.test(lastAssistant))pendingCoverage.add('sales');
        continue;
      }
      const raw=String(turn.text||'');
      const count=files.size;
      const text=raw.replace(/\[file attached: ([^\]\n]+)\]|📎[ \t]*([^\n]+)|\[image attached\]/gi,(_,a,b)=>{files.add((a||b||'Attached image').trim());return ''}).trim();
      if(turn.imageName)files.add(String(turn.imageName));
      const attached=count!==files.size||/\[(?:file|image) attached|📎/i.test(raw)||!!turn.imageName;
      if(attached){complete=false;waiting=false;acknowledgedMismatch=false;unresolvedMismatch=false}
      const n=norm(text);
      if(sw.test(n))language='sw';
      if(!n||genericAttach.test(n)){lastKind=attached?'attachment':'ordinary';asked=false;continue}
      if(resume.test(n)){lastKind=goal?'resume':'ordinary';continue}
      if(greeting.test(n)||ordinary.test(n)||(/[?？]$/.test(n)&&!action.test(n)&&!outputLabel.test(n)&&!pending.test(n))){lastKind='ordinary';asked=false;continue}
      const hold=pending.test(n)||no.test(n)||/\b(?:except (?:for )?(?:one|another|a|the|some)|(?:can't|cannot|won't|will not|didn't|did not) (?:upload|attach|send|share|finish))\b/i.test(n)||/\b(?:proceed|start|go ahead) (?:when|once|after|if) (?:i|we)\b/i.test(n)||/\b(?:do not|don't|cannot|can't|never)\b.{0,24}(?:proceed|go ahead|start|create scope)/i.test(n);
      if(hold){waiting=true;complete=false;lastKind='pending';asked=false;continue}
      const signoff=!/[?？]$/.test(n)&&(done.test(n)||explicit.test(n)||(asked&&yes.test(n)));
      const clean=text.split(/(?<=[.!;])\s+|,\s+(?=that|i've|go ahead|nothing|nimemaliza)/i).filter(p=>!done.test(norm(p))&&!explicit.test(norm(p))&&!yes.test(norm(p))).join(' ').trim();
      const input=signoff?clean:text;
      if(signoff){complete=true;waiting=false;lastKind='ready'}
      else if(yes.test(n)){
        if(/^(?:The available file details suggest|Jina au taarifa zilizosomeka)/.test(lastAssistant)){acknowledgedMismatch=true;unresolvedMismatch=false;}
        else {lastKind='answer';asked=false;continue}
        lastKind='answer';asked=false;complete=false;continue
      }
      else {complete=false;waiting=false;lastKind='detail'}
      asked=false;
      if(!input)continue;
      const explicitOutput=outputLabel.test(outputText(input));
      const deliverableContinuation=!!goal&&bareDeliverable.test(outputText(input));
      const scopeDetail=!!goal&&(audienceContinuation.test(input)||shortAudienceContinuation.test(input)||scopeDetailCorrection.test(input));
      const corrected=correction.test(input)||/^(?:Which objective|Ni lengo lipi)/.test(lastAssistant);
      // User wording remains exact in the conversation; corrections are kept as separate requirements.
      if(/\b(?:file is relevant|use (?:it|this file) anyway|keep (?:it|these files)|faili (?:hii )?inahusika|tumia faili hii)\b/i.test(input)){acknowledgedMismatch=true;unresolvedMismatch=false;}
      const subjectEnough=subject(input)||twoFiles(input)&&action.test(input)||/\d+\s*[+×*÷/]\s*\d+/.test(input)||(refersToSource(input)&&/\b(?:summari[sz]e|review|analy[sz]e|analyse|compare|check|verify|chambua|hakiki|linganisha|fupisha|kagua|eleza)\b/i.test(input));
      const actionFound=action.test(input);
      const kind=typeOf(input,language);
      const expectingPeriod=/^(?:Which reporting period|Ni kipindi kipi)/.test(lastAssistant);
      const correctionWithBareYear=corrected&&!!period&&/^(?:(?:actually|correction|badilisha|sahihisha|tumia|use)[: ,]+)*(?:19|20)\d{2}[.! ]*$/i.test(input);
      const yearRefs=periodRefs(input,{answer:expectingPeriod||correctionWithBareYear,objective:!goal||corrected&&actionFound&&kind.label});
      const positiveYear=corrected&&yearRefs.find(r=>/\b(?:use|tumia|iwe)\s+(?:the year |mwaka )?$/i.test(input.slice(0,r.index)));
      const years=positiveYear?[positiveYear.year]:[...new Set(yearRefs.map(r=>r.year))];
      const replacement=corrected&&!scopeDetail&&!explicitOutput&&!supportingDirective.test(outputText(input))&&actionFound&&kind.label&&subjectEnough&&
        (!/^(?:make it|badilisha|change)\b/i.test(input)||/\b(?:objective|goal|lengo|prepare|write|create|andaa|andika|tengeneza|chambua|linganisha)\b/i.test(input));
      if(!explicitOutput && !deliverableContinuation && !scopeDetail && (actionFound||kind.label) && subjectEnough && (!goal||replacement)){
        if(goal&&norm(goal)!==norm(input)){historyObjectives.push(goal);supersededNotes.push(...notes);}
        for(const rejected of conflictCandidates)if(norm(rejected)!==norm(input)){historyObjectives.push(rejected);supersededNotes.push(rejected);}
        conflictCandidates=[];
        objectiveConflict=false;if(corrected)explicitDeliverable='';periodCorrection='';supersededPeriods=[];periodNotes=[];goalFromVague=false;pendingCoverage.clear();
        goal=input;vague='';lastKind='objective';
        const priorExplicitOutput=notes.some(x=>outputLabel.test(outputText(x))&&!supersededNotes.includes(x))&&!corrected;
        if(kind.label&&!priorExplicitOutput)output=kind.label;
        if(!priorExplicitOutput){
          types=kind.formats;formatConflict=types.length>1&&!/\b(?:both|and also|both formats|zote mbili)\b/i.test(input);
        }
        period=years.length===1?years[0]:'';originalPeriod=period;periodConflict=false;
      }else if(goal&&!scopeDetail&&!deliverableContinuation&&!explicitOutput&&actionFound&&kind.label&&subjectEnough&&!corrected&&
        /^(?:prepare|create|write|build|design|andaa|tengeneza|andika|linganisha|compare|chambua)\b/i.test(input)&&
        !/\b(?:also|include|add|pia|ongeza)\b/i.test(input)&&norm(input)!==norm(goal)&&
        (!targetOverlap(goal,input)||(kind.label!==typeOf(goal,language).label&&!/\b(?:chart|table|appendix|section|chati|jedwali|sehemu)\b/i.test(input)))){
        objectiveConflict=true;conflictCandidates.push(input);
      }else if(!goal&&(actionFound||kind.label)){
        vague=input;lastKind='vague';if(kind.label)output=kind.label;
      }else if(!goal&&vague&&subjectEnough&&!ordinary.test(input)){
        goal=vague+'\n'+input;lastKind='objective';vague='';goalFromVague=true;
      }else if(!goal&&!explicitOutput){lastKind='ordinary';continue}
      if(explicitOutput||deliverableContinuation){
        const next=explicitOutput?outputText(input).replace(outputLabel,'').trim():outputText(input).replace(/^(?:prepare|create|write|produce|andaa|tengeneza|andika)\s+(?:(?:a|an|the)\s+)?/i,'').trim();
        const additive=/\b(?:both|and also|zote mbili)\b/i.test(input);
        const previous=norm(explicitDeliverable).replace(/[.!]$/,''),incoming=norm(next).replace(/[.!]$/,'');
        const previousType=typeOf(explicitDeliverable,language),nextType=typeOf(next,language);
        const formatCompatible=previousType.formats.length>0&&nextType.formats.length>0&&previousType.formats.slice().sort().join(',')===nextType.formats.slice().sort().join(',')&&
          (previousType.label===nextType.label||previousType.formats.includes(previousType.label)||nextType.formats.includes(nextType.label));
        const refinement=previous&&(incoming===previous||incoming.startsWith(previous+' ')||incoming.endsWith(' '+previous)||formatCompatible);
        formatConflict=Boolean(explicitDeliverable&&!refinement&&!outputCorrection.test(input)&&!additive);
        output=next;explicitDeliverable=next;types=kind.formats;
        if(types.length>1&&!additive)formatConflict=true;
      }
      else if(goal&&!scopeDetail&&input!==goal&&kind.label&&!supportingDirective.test(input)&&(corrected||/^(?:as a |as |in |iwe |kwa muundo wa )/i.test(input)||tokens(input).length<=3&&kind.formats.length)){
        output=kind.label+(kind.formats.length?' ('+kind.formats.join(', ')+')':'');types=kind.formats;
        formatConflict=types.length>1&&!/\b(?:both|and also|zote mbili)\b/i.test(input);
      }
      const figureDetail=concreteValues(input)||/\b(?:sales|revenue|expenses?|costs?|mauzo|mapato|gharama|matumizi|attendance|mahudhurio|stock|inventory|bidhaa|quantity|idadi|marks|alama)\b(?:\s+(?:figure|amount|total|kiasi|takwimu))?\s*(?:[:=]|\b(?:should be|should read|to|kuwa|ni|iwe|yawe|ziwe)\b)\s*(?:TZS|USD|KES|EUR|GBP|shilingi)?\s*[-+]?\d/i.test(input);
      if(goal&&years.length===1&&input!==goal&&(!figureDetail||!corrected||!period)){
        if(corrected||expectingPeriod||correctionWithBareYear){
          if(period&&period!==years[0]){
            periodCorrection=years[0];supersededPeriods.push(...periodNotes.filter(x=>periodInstruction(x)));
            if(periodInstruction(input)&&/\b(?:instead|not|badala)\b/i.test(input))supersededPeriods.push(input);
          }
          if(periodConflict){supersededPeriods.push(...periodNotes.filter(x=>periodInstruction(x)&&!periodRefs(x,{answer:true}).some(r=>r.year===years[0])));}
          period=years[0];periodConflict=false;periodNotes=periodInstruction(input)?[input]:[];
        }
        else if(period&&years[0]!==period&&!/\b(?:compare|linganisha|versus|vs|previous|historical|prior|zamani|reference)\b/i.test(input)){
          periodConflict=true;
          if(periodInstruction(input))periodNotes.push(input);
        }
        else if(!period){period=years[0];if(periodInstruction(input))periodNotes.push(input);}
        else if(periodInstruction(input))periodNotes.push(input);
      }
      if(input===goal&&kind.formats.length&&output&&!formatConflict)output+=' ('+kind.formats.join(', ')+')';
      notes.push(input);
      if(signoff)lastKind='ready';
    }
    const trusted=Array.isArray(options.authoritativeFiles)?options.authoritativeFiles.map(f=>typeof f==='string'?f:f?.label||f?.name).filter(Boolean):[...files];
    const unique=[...new Set(trusted)];
    const activeText=[goal,...notes.filter(x=>!historyObjectives.includes(x)&&!supersededNotes.includes(x)&&x!==goal)].join('\n');
    const targetTopics=topics(goal).filter(k=>k!=='unrelated');
    const hint=(options.fileHints||[]).map(f=>({name:f.name,text:String(f.text||'').slice(0,12000)}));
    const mismatches=unique.filter(name=>{
      const detected=topics([name,...hint.filter(h=>h.name===name).map(h=>h.text)].join(' '));
      return targetTopics.length>0&&detected.length>0&&!targetTopics.some(k=>detected.includes(k));
    });
    const relevant=unique.filter(x=>!mismatches.includes(x));
    const requiresBoth=targetTopics.includes('sales')&&targetTopics.includes('costs')&&/\b(?:compare|comparison|linganisha|ulinganisho|profit|faida|analyse|analyze|chambua|report|ripoti)\b/i.test(goal);
    const inlineSales=hasSales(activeText),inlineCosts=hasCosts(activeText);
    const hasFigures=requiresBoth?inlineSales&&inlineCosts:concreteValues(activeText);
    const required=needsSource(goal)&&!hasFigures;
    // A recognizably sales-only file does not prove expenses are present. A
    // user may clarify coverage; unknown and unreadable files remain uncertain.
    const fileCoverage=unique.map(name=>({name,topics:topics(name)})).filter(x=>!mismatches.includes(x.name));
    const salesCovered=inlineSales||fileCoverage.some(x=>x.topics.includes('sales'))||
      (unique.length>0&&saidFileContains(activeText,'sales|revenue|mauzo|mapato'));
    const costsCovered=inlineCosts||fileCoverage.some(x=>x.topics.includes('costs'))||
      (unique.length>0&&saidFileContains(activeText,'costs?|expenses?|gharama|matumizi'));
    const hintsForSavedFiles=hint.filter(h=>unique.includes(h.name)).map(h=>topics(h.text));
    const hintOnlySales=hintsForSavedFiles.some(t=>t.includes('sales')&&!t.includes('costs'));
    const hintOnlyCosts=hintsForSavedFiles.some(t=>t.includes('costs')&&!t.includes('sales'));
    const explicitFileTopic=fileCoverage.some(x=>x.topics.includes('sales')||x.topics.includes('costs'));
    const unknownSource=fileCoverage.some(x=>!x.topics.includes('sales')&&!x.topics.includes('costs'));
    // Content hints provide negative/advisory signals only. Saved source names
    // and user clarifications, not the assistant's words, remain the inputs to
    // authoritative readiness. The pending question persists across navigation.
    const needsSales=!salesCovered&&((inlineCosts&&!(unknownSource&&pendingCoverage.has('costs')))||hintOnlyCosts||pendingCoverage.has('sales')||
      (explicitFileTopic&&!(unknownSource&&pendingCoverage.has('costs')&&costsCovered)));
    const needsCosts=!costsCovered&&((inlineSales&&!(unknownSource&&pendingCoverage.has('sales')))||hintOnlySales||pendingCoverage.has('costs')||
      (explicitFileTopic&&!(unknownSource&&pendingCoverage.has('sales')&&salesCovered)));
    const coverageNeeded=requiresBoth&&required&&(unique.length>0||inlineSales||inlineCosts)&&(needsSales||needsCosts);
    let missing='';
    if(!goal)missing='objective';
    else if(objectiveConflict)missing='objectiveConflict';
    else if(formatConflict)missing='formatConflict';
    else if(periodConflict)missing='periodConflict';
    else if(!output)missing='output';
    else if(waiting)missing='pending';
    else if(twoFiles(goal)&&unique.length<2)missing='evidence';
    else if(coverageNeeded&&unique.length===0)missing=needsSales?'salesEvidence':'costsEvidence';
    else if(required&&unique.length===0)missing='evidence';
    else if(required&&((mismatches.length&&relevant.length===0)||unresolvedMismatch)&&!acknowledgedMismatch)missing='mismatch';
    else if(coverageNeeded)missing=needsSales?'salesEvidence':'costsEvidence';
    else if(!complete)missing='confirmation';
    const ready=!!goal&&!missing;
    const swahili=language==='sw';
    const q={
      objective:swahili?'Unataka kukamilisha kazi gani, na kuhusu nini?':vague?'What should this work be about?':questions[options.category]||questions.Other,
      objectiveConflict:swahili?'Ni lengo lipi unataka kukamilisha katika kazi hii?':'Which objective should this task focus on?',
      output:swahili?'Unataka matokeo yawe katika muundo gani?':'What would you like the final deliverable to be?',
      formatConflict:swahili?'Unataka muundo upi wa mwisho, au zote mbili?':'Which output format do you want, or do you need both?',
      periodConflict:swahili?'Ni kipindi kipi cha taarifa unachotaka kutumia?':'Which reporting period should the work use?',
      salesEvidence:unique.length?(swahili?'Je, unaweza kutoa takwimu za mauzo au kuthibitisha faili iliyopo ina mauzo?':'Can you share the sales figures or confirm an existing file contains them?'):(swahili?'Je, unaweza kutoa takwimu za mauzo au kuambatisha faili la mauzo?':'Can you share the sales figures or attach a sales file?'),
      costsEvidence:unique.length?(swahili?'Je, unaweza kutoa takwimu za gharama au kuthibitisha faili iliyopo ina gharama?':'Can you share the expense figures or confirm an existing file contains them?'):(swahili?'Je, unaweza kutoa takwimu za gharama au kuambatisha faili la gharama?':'Can you share the expense figures or attach an expense file?'),
      evidence:swahili?'Unaweza kutoa takwimu zinazohitajika hapa au kuambatisha faili husika?':'Can you share the required figures here or attach a relevant source file?',
      mismatch:swahili?'Jina au taarifa zilizosomeka zinaashiria faili huenda haihusiani na lengo. Je, faili hii ina taarifa zinazohitajika?':'The available file details suggest a possible mismatch with your objective. Does this file contain the required information?',
      pending:swahili?'Ongeza taarifa zilizobaki ukiwa tayari.':'Add the remaining information when ready.',
      confirmation:swahili?'Je, umemaliza kuongeza taarifa zinazohitajika?':'Have you finished adding supporting information?'
    };
    const guidance=mismatches.length&&missing!=='mismatch'&&!acknowledgedMismatch?(swahili?'Baadhi ya faili huenda hazihusiani na lengo; zikague.':'Some file details suggest possible unrelated material; review them before continuing.'):'';
    const message=ready?(swahili?'Unaweza kuunda Scope Brief sasa.':'You can now create your Scope Brief.'):q[missing];
    return {goal,notes,files:unique,complete,waiting,ready,missing,question:message,guidance,output,language,period,mismatches,lastKind,lastAssistant,historyObjectives,periodCorrection,originalPeriod,supersededPeriods,supersededNotes,goalFromVague};
  }
  function buildBrief(task,info){
    const effective=info.periodCorrection&&info.originalPeriod?replacePeriod(info.goal,info.originalPeriod,info.periodCorrection):info.goal;
    const lines=effective.split(/\n+|(?<=[.!?])\s+/).filter(Boolean);
    const objective=info.goalFromVague?effective:lines.shift()||effective;
    const supporting=info.goalFromVague?[]:lines;
    const extra=info.notes.filter(x=>x!==info.goal&&!info.historyObjectives.includes(x)&&!info.supersededNotes.includes(x)&&!outputLabel.test(outputText(x))&&!bareDeliverable.test(outputText(x))&&!info.supersededPeriods.includes(x))
      .flatMap(x=>x.split(/\n+|(?<=[.!?])\s+/)).filter(x=>x!==objective&&!outputLabel.test(outputText(x)));
    const requirements=[...new Set([...supporting,...extra])].join('\n');
    // Original words remain in chat. Only identified reporting-year spans are
    // changed after a deliberate correction; amounts and quantities are intact.
    return {objective,category:task.category,requirements,files:info.files.join('\n'),output:info.output};
  }
  const intake={inspect,questions,buildBrief};
  if(typeof module!=='undefined'&&module.exports)module.exports=intake;else root.taskIntake=intake;
})(globalThis);
