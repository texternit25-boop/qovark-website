/* TEXTER workspace intent and handoff protocol. No inference, storage, fetch or submission. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QovarkTexterIntelligence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION='workspace-intelligence-v2', bytes=s=>new TextEncoder().encode(s).length;
 const clean=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ');
 const key=s=>clean(s).toLowerCase();
 const lang=(q,preferred='en')=>/\b(?:tafadhali|fungua|onyesha|orodhesha|kazi|mradi|miradi|mazungumzo|faili|ukurasa|kurasa|arifa|huduma|mipangilio|hatua|nifanye|nisaidie|ninahitaji|andaa|andika|eleza|chambua|linganisha|hesabu|fupisha|tafsiri|hakiki|endelea|futa|badilisha|hamisha|thibitisha|salio|nina|nimebakiza|nimebakiwa|sijui|nianzie|naanzaje|nawezaje|uchambuzi|hadhira|gharama|mauzo|muhtasari|habari|asante|je|kwa|ya|ipi|zangu)\b/i.test(q)?'sw':preferred==='sw'?'sw':'en';
 const words=Object.freeze({
  workspace:['workspace','eneo la kazi'],projects:['projects','miradi'],tasks:['tasks','kazi'],conversations:['conversations','mazungumzo'],chat:['fast chat','chat','mazungumzo ya haraka'],analysis:['deep analysis','uchambuzi wa kina'],pages:['pages','kurasa'],files:['files','faili','nyaraka'],alerts:['alerts','arifa'],services:['services','huduma','smart recheck'],settings:['settings','mipangilio'],usage:['usage','usage details','credits','credit balance','allowance','salio','salio la mikopo','matumizi']
 });
 const aliases=Object.fromEntries(Object.entries(words).flatMap(([k,vs])=>vs.map(v=>[v,k])));
 const trimName=s=>String(s||'').trim().replace(/^["“‘']|["”’']$/g,'').trim();
 const knownName=s=>{const n=trimName(s);return n&&n.length<=100&&!/[\u0000-\u001f\u007f]/.test(n)?n:null};
 const stageNames={'fast recheck':'Fast Recheck','uchaguzi wa ushahidi':'Fast Recheck',scope:'Scope Brief','scope brief':'Scope Brief','muhtasari wa kazi':'Scope Brief',analysis:'Deep Analysis','deep analysis':'Deep Analysis','uchambuzi wa kina':'Deep Analysis',draft:'Draft','draft report':'Draft',rasimu:'Draft',final:'Final','final report':'Final','ripoti ya mwisho':'Final','smart recheck':'Smart Recheck','recheck history':'Smart Recheck','ukaguzi':'Smart Recheck'};
 const workflow=Object.freeze({
  start:['Start in Fast Chat with your objective and any supporting files, or open Tasks → New task. Review the Scope Brief before choosing Deep Analysis. Nothing starts until you confirm it.','Anzia Fast Chat kwa kueleza lengo na kuambatisha faili muhimu, au fungua Kazi → Kazi mpya. Kagua muhtasari kabla ya kuchagua uchambuzi wa kina. Hakuna uchakataji unaoanza bila uthibitisho wako.'],
  Chat:['Start or open an owned task in Fast Chat. State your objective, deliverable and evidence. Ask for the Scope Brief when the intake is ready.','Fungua kazi yako katika Fast Chat. Eleza lengo, matokeo na ushahidi. Andaa muhtasari wa kazi taarifa zikikamilika.'],
  'Scope Brief':['Review all five Scope Brief fields, correct missing details and choose the evidence. Confirm it yourself before Deep Analysis.','Kagua vipengele vitano vya muhtasari, sahihisha taarifa na chagua ushahidi. Thibitisha mwenyewe kabla ya uchambuzi wa kina.'],
  'Deep Analysis':['Review the execution plan and evidence requirements. Only the normal Analysis controls can confirm credits and start processing.','Kagua mpango wa uchambuzi na ushahidi. Tumia vidhibiti vya uchambuzi kuthibitisha mikopo na kuanza mwenyewe.'],
  Draft:['Open the saved draft in Pages, read it and download it if desired. Smart Recheck is optional; you decide whether to verify or approve.','Fungua rasimu iliyohifadhiwa kwenye Kurasa, isome na upakue ukitaka. Smart Recheck ni hiari; wewe unaamua kuhakiki au kuidhinisha.'],
  Final:['Review the approved final version and export through Pages. Earlier versions remain available.','Kagua toleo la mwisho lililoidhinishwa na upakue kupitia Kurasa. Matoleo ya awali yanabaki.'],
  'Fast Recheck':['During preparation, review and select relevant sections of the original sources. Apply the selection yourself and confirm the Scope Brief separately. Fast Recheck does not start analysis or Smart Recheck.','Wakati wa maandalizi, kagua na chagua sehemu muhimu za vyanzo asili. Tumia uteuzi mwenyewe na thibitisha muhtasari kando. Fast Recheck haianzi uchambuzi wala Smart Recheck.'],
  Recovery:['Open the existing Deep Analysis progress or recovery controls. Review saved checkpoints, availability and any proposed resource switch. Approve a recovery action yourself; do not submit a duplicate job.','Fungua vidhibiti vya maendeleo au urejeshaji wa uchambuzi. Kagua hatua zilizohifadhiwa na chaguo la rasilimali. Idhinisha urejeshaji mwenyewe; usitume kazi mara mbili.'],
  'Smart Recheck':['Open Smart Recheck only when you want an independent review. Select evidence and approve any required processing yourself; it never starts automatically.','Fungua Smart Recheck ukitaka ukaguzi huru. Chagua ushahidi na idhinisha uchakataji mwenyewe; hauanzi kiotomatiki.']
 });
 // Bounded bilingual grammar for routine workspace questions. A named task
 // is merely a lookup hint; the server resolves it against the owner's records.
 function workspaceQuestion(q){
  const n=key(q).replace(/[’‘]/g,"'");
  // Preserve the existing direct Usage navigation commands.
  if(n==='show my credits')return null;
  if(n==='what is my credit balance')return {kind:'navigate',route:'usage',query:'allowance',detail:'balance'};
  const readName=value=>{const v=knownName(value);return v&&!/[\r\n]/.test(v)?v:null;};
  const result=(query,extra={})=>({kind:'context',query,...extra});
  const named=(query,value,extra={})=>value&&!readName(value)?{kind:'clarify'}:result(query,{...extra,...(value?{name:readName(value)}:{})});
  const report=value=>{
   const qualifier=n.replace(/ (?:for|of|from) .*$| (?:ya|kwa) kazi .*$/,'');
   return named('report-guide',value,{reportType:/\b(?:completed|finished|iliyokamilika)\b/.test(qualifier)?'completed':/\b(?:final|mwisho)\b/.test(qualifier)?'final':'saved'});
  };
  const credit='(?:credits?|(?:analysis|report) credits?|(?:daily |fast chat )?repl(?:y|ies)|allowances?|credit balance|balance)';
  const own='(?:my |the )?(?:remaining |available |current |unused )?'+credit;
  if(/^(?:how (?:can|do) i (?:see|check|find) how (?:many|much) (?:credits?|replies) i (?:have|have left)|(?:what|how many) (?:credits?|replies) (?:do i have left|have i got left)|where (?:can|do) i see my (?:remaining )?(?:credits?|replies)|(?:nina|nimebakiwa na|nimebakiza) (?:credits|mikopo) (?:ngapi|mingapi)|(?:nawezaje|ninawezaje) (?:kuangalia|kuona|kukagua) (?:credits|salio) (?:zangu|langu))$/.test(n))
    return result('allowance',{detail:/^(?:how (?:can|do) i (?:see|check|find)|where|nawezaje|ninawezaje)/.test(n)?'how':'balance'});
  if(new RegExp('^(?:how (?:many|much) (?:'+credit+')(?: do i have| have i got| remain| are left| left| do i have left| do i have remaining| do i have available)?|what(?: is|\x27s) '+own+'|(?:how (?:do|can|should) i|where (?:do|can|should) i|how to|where to) (?:check|see|view|find|access|look at) '+own+'|(?:show|check|view) '+own+')$','i').test(n) ||
     /^(?:nina (?:salio|mikopo|credit|credits) (?:gani|kiasi gani|mingapi)|nimebakiza (?:salio|mikopo|credits)(?: kiasi gani| gani| mingapi)|nimebakiwa na (?:salio|mikopo|credits)(?: kiasi gani| gani| mingapi)|(?:salio|mikopo|credits) (?:langu|zangu|yangu)(?: ni (?:kiasi gani|mingapi|gani))?|(?:nawezaje|ninawezaje) (?:kuangalia|kuona|kukagua|kuhakiki) (?:salio|mikopo|credits)(?: langu| zangu| iliyobaki)?|(?:onyesha|angalia) (?:salio|mikopo)(?: langu| zangu)?)$/i.test(n) ||
     /^(?:how (?:do|can) i|where (?:do|can) i) (?:check|see|view|find) (?:my )?(?:salio|mikopo)(?: iliyobaki| langu| zangu)?$/i.test(n)){
    return result('allowance',{detail:/^(?:how|where|where to|how to|nawezaje|ninawezaje)\b/.test(n)?'how':'balance'});
  }
  if(/^(?:how (?:do|can|should) i start|where (?:do|can|should) i start|where to start|how to start|how do i get started|how can i get started|where do i begin|how do i begin|sijui nianzie wapi|sijui nianze wapi|nianzie wapi|nianze wapi|naanzaje|nitaanzaje|nawezaje kuanza|jinsi ya kuanza)(?: (?:with|using|in) (?:qovark|the workspace))?$/.test(n))
    return {kind:'workflow',stage:'start'};
  // Questions about a particular job or a paused task do not authorize
  // recovery. Mixed-language forms remain bounded to workspace nouns.
  let extra=n.match(/^(?:what (?:happened to|went wrong with)|what(?:'s| is) (?:the )?happening with) (?:my |the )?(?:deep analysis|analysis|task)(?: (?:for|of|in) (?:task )?(.+))?$/);
  if(extra)return named('investigate',extra[1],{hint:'status'});
  extra=n.match(/^(?:my (?:deep analysis|analysis|task) (?:is|has) (paused|stopped|failed|stuck)|(?:uchambuzi|kazi) (?:wangu|yangu) (umesimama|imekwama|imeshindwa))\s*[,;.!—–-]\s*(?:what (?:should|do) i do(?: next)?|nifanye nini|naweza kufanya nini)$/);
  if(extra)return result('investigate',{hint:/fail|shindwa/.test(extra[1]||extra[2])?'failed':'paused'});
  if(extra)return named('investigate',extra[1],{hint:'status'});
  extra=n.match(/^(?:what is the status of|what's the status of|show me the status of) (?:my |the )?(?:task|analysis)(?: (.+))?$/);
  if(extra)return named('status',extra[1]);
  extra=n.match(/^(?:why (?:did|is)|kwa nini|mbona) (?:my |the )?(?:deep analysis|analysis|task|uchambuzi|kazi)(?: wangu| yangu| wa kina)? (fail(?:ed)?|paused|stopped|stuck|umesimama|imesimama|umekwama|imekwama|umeshindwa|imeshindwa)(?: (?:for|of|ya|kwa) (?:task |kazi )?(.+))?$/);
  if(extra)return named('investigate',extra[2],{hint:/fail|shindwa/.test(extra[1])?'failed':'paused'});
  extra=n.match(/^(?:(?:can i|how (?:do|can|should) i|how to) (?:resume|continue|recover|restart|ku-resume) (?:my |the )?(?:deep analysis|analysis|task|uchambuzi|kazi)(?: wangu| yangu| wa kina)?|i (?:need|want) to (?:resume|continue|recover) (?:my |the )?(?:deep analysis|analysis|task))(?: (?:for|of|ya|kwa) (?:task |kazi )?(.+))?$/);
  if(extra)return named('resume',extra[1]);
  let m=n.match(/^(?:why (?:did|has|has my|is|was)|why is my|why did my|why has my) (?:my |the )?(deep analysis|analysis|task)(?: (?:for|of) (?:task )?(.+?))? (fail(?:ed)?|paus(?:e|ed)|stop(?:ped)?|stuck|interrupt(?:ed)?|not progress(?:ing)?)(?: (?:for|in) (?:task )?(.+))?$/i);
  if(!m)m=n.match(/^why (?:did|has|is|was) (?:my |the )?(deep analysis|analysis|task) (fail(?:ed)?|paus(?:e|ed)|stop(?:ped)?|stuck|interrupt(?:ed)?|not progress(?:ing)?)(?: (?:for|in|of) (?:task )?(.+))?$/i);
  if(m){
    const raw=m.length===5?m[3]:m[2],name=m.length===5?(m[2]||m[4]):m[3];
    const hint=/fail/.test(raw)?'failed':/paus|stuck|not progress/.test(raw)?'paused':'stopped';
    return named('investigate',name,{hint});
  }
  m=n.match(/^why (?:is|was) (?:my |the )?task (.+?) (paused|stopped|failed|stuck)$/i);
  if(m)return named('investigate',m[1],{hint:m[2]==='failed'?'failed':'paused'});
  m=n.match(/^(?:kwa nini|kwanini|mbona) (?:uchambuzi|kazi)(?: wangu| yangu| wa kina)? (umesimama|imesimama|umekwama|imekwama|umeshindwa|imeshindwa|umegandishwa|imeahirishwa)(?: (?:kwa|katika) kazi (.+))?$/i);
  if(m)return named('investigate',m[2],{hint:/shindwa/.test(m[1])?'failed':'paused'});
  m=n.match(/^(?:why (?:did|has|is)|kwa nini|kwanini) (?:my )?(?:deep analysis|analysis|task|uchambuzi|kazi)(?: yangu| wangu)? (?:fail(?:ed)?|paused|stopped|umesimama|imesimama|umeshindwa)(?: (?:for|ya) (?:task |kazi )?(.+))?$/i);
  if(m)return named('investigate',m[1],{hint:/fail|shindwa/.test(n)?'failed':'paused'});
  m=n.match(/^(?:(?:how (?:do|can|should) i|how to|where (?:do|can) i) (?:resume|continue|recover|restart) (?:my |the )?(?:deep analysis|analysis|task|saved work|interrupted work)|(?:nawezaje|ninawezaje) (?:kuendelea na|kurejesha|kuanzisha tena) (?:uchambuzi|kazi)(?: wangu| yangu| wa kina)?|(?:how (?:do|can) i) (?:continue|resume) (?:uchambuzi|kazi)(?: wangu| yangu)?) (?:for|of|ya|kwa) (?:task |kazi )?(.+)$/i);
  if(m)return named('resume',m[1]);
  if(/^(?:(?:how (?:do|can|should) i|how to|where (?:do|can) i) (?:resume|continue|recover|restart) (?:my |the )?(?:deep analysis|analysis|task|saved work|interrupted work)|(?:nawezaje|ninawezaje) (?:kuendelea na|kurejesha|kuanzisha tena) (?:uchambuzi|kazi)(?: wangu| yangu| wa kina)?|(?:how (?:do|can) i) (?:continue|resume) (?:uchambuzi|kazi)(?: wangu| yangu)?)$/i.test(n))
    return result('resume');
  m=n.match(/^(?:how (?:do|can) i|where (?:do|can) i) (?:check|review|verify|recheck) (?:my |the )?(?:completed|finished|final|saved) report(?: (?:for|of|from) task (.+))?$/);
  if(m)return report(m[1]);
  if(/^(?:check|review|verify|recheck|double[- ]check) (?:my |the )?(?:completed|finished|final|saved) report for (?:errors|mistakes|accuracy|accuracy of figures)$/.test(n))return report(null);
  m=n.match(/^(?:check|review|verify|recheck|double[- ]check) (?:my |the )?(?:completed|finished|final|saved) report(?: (?:for|of|from) (?:task )?(.+))?$/i);
  if(m)return report(m[1]);
  m=n.match(/^(?:hakiki|kagua|angalia) (?:ripoti|rasimu) (?:yangu |ya )?(?:iliyokamilika|ya mwisho|iliyohifadhiwa)(?: (?:ya|kwa) (?:kazi )?(.+))?$/i);
  if(m)return report(m[1]);
  if(/^(?:check|review|verify|recheck) my report$|^(?:hakiki|kagua) ripoti yangu$/i.test(n))return result('report-clarify');
  return null;
 }
 function classify(raw,preferred='en'){
  if(typeof raw!=='string'||!raw.trim()||bytes(raw)>16000||Array.from(raw).length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw))return {kind:'invalid',language:preferred==='sw'?'sw':'en'};
  const language=lang(raw,preferred),original=raw;let q=clean(raw).replace(/^(?:(?:hey[, ]+)?texter[,!: ]+|please\s+|tafadhali\s+|(?:i want to|i would like to|nataka|ninahitaji|naomba)\s+|(?:could|can|would|will) you\s+(?:please\s+)?)+/i,'').replace(/[.!?]+$/,'').trim(),n=q.toLowerCase();
  const out=(kind,extra={})=>({kind,language,...extra});
  if(/^(?:hello|hi|hey|good (?:morning|afternoon|evening)|habari|hujambo|mambo|asante|thanks|thank you)$/i.test(q))return out('greeting');
  // Recognise questions about the *workspace* before the broad Fast Chat
  // question matcher. These are read-only intents, not commands or consent.
  // Patterns are anchored: e.g. "How do I start a business?" remains a
  // substantive request. No file contents, account data or history are inferred.
  const workspace=workspaceQuestion(q);
  if(workspace)return out(workspace.kind,workspace);
  // Exact commands, never substring matches inside substantive requests.
  let m=q.match(/^(?:open|go to|take me to|navigate to|show me|fungua|nenda (?:kwenye|kwa)|nipeleke (?:kwenye|kwa)|onyesha)\s+(?:(?:my|the)\s+)?(.+)$/i);
  if(m&&Object.hasOwn(aliases,key(m[1])))return out('navigate',{route:aliases[key(m[1])]});
  if(/^(?:how many (?:ai )?(?:replies|credits)(?: do i have| are left| left)?|when (?:do|will) (?:my )?(?:credits|allowances|replies) reset|show (?:my )?(?:usage|credits|credit balance|remaining credits)|what is my (?:remaining allowance|credit balance)|salio langu|mikopo mingapi imebaki|onyesha salio)$/i.test(q))return out('navigate',{route:'usage'});
  if(/^(?:what (?:can|does) texter do|help|what can you do|unaweza kufanya nini|texter anaweza kufanya nini|nisaidie kutumia qovark)$/i.test(q))return out('help');
  // Workflow explanations are not commands to start a stage.
  m=q.match(/^(?:(?:what is|how (?:do|can) i (?:use|start|create|review|open)|guide me (?:through|to)|help me (?:with|use)|explain|where (?:do|can) i (?:find|use)|jinsi ya (?:kutumia|kuanza|kuandaa|kukagua|kufungua)|nawezaje (?:kutumia|kuanza|kuandaa|kukagua|kufungua)|eleza|nisaidie (?:kutumia|kuandaa))\s+)(.+)$/i);
  if(m&&Object.hasOwn(stageNames,key(m[1])))return out('workflow',{stage:stageNames[key(m[1])]});
  if(/^(?:guide me through (?:the |my )?workflow|how does (?:the |my )?workflow work|how do i finish (?:my |a )?task|ni hatua gani za kazi|nisaidie hatua za kazi|nifanye nini ili nikamilishe kazi)$/i.test(q))return out('workflow',{stage:'all'});
  if(/^(?:how (?:do|can) i (?:create|start|open) (?:a |new )?task|how (?:do|can) i (?:upload|attach|add) (?:a |the )?(?:file|document|attachment)|jinsi ya (?:kuunda|kuanzisha) kazi|nawezaje (?:kuunda|kuanzisha) kazi|jinsi ya (?:kupakia|kuambatisha) faili)$/i.test(q))return out('workflow',{stage:'Chat'});
  if(/^(?:how (?:do|can) i (?:recover|resume) (?:saved|interrupted|failed) (?:work|analysis)|how does recovery work|jinsi ya kurejesha (?:kazi|uchambuzi))$/i.test(q))return out('workflow',{stage:'Recovery'});
  if(/^(?:how (?:do|can) i approve (?:a |the )?(?:report|draft)|jinsi ya kuidhinisha (?:ripoti|rasimu))$/i.test(q))return out('workflow',{stage:'Draft'});
  if(/^(?:how (?:do|can) (?:credits|allowances) work|how are credits used|mikopo inafanyaje kazi)$/i.test(q))return out('workflow',{stage:'Deep Analysis'});
  if(/^(?:open|fungua) (?:the )?(?:current task|kazi ya sasa)$/i.test(q))return out('named',{target:{kind:'task',name:'current task'}});
  // Explicit named navigation is resolved again by the existing owned sidebar.
  m=q.match(/^(?:open|show me|take me to|go to|fungua|onyesha|nenda (?:kwenye|kwa)|nipeleke (?:kwenye|kwa))\s+(?:the\s+)?(project|mradi|task|kazi|conversation|chat|mazungumzo)\s+(.+)$/i);
  if(m){const name=knownName(m[2].replace(/^(?:named|called|inayoitwa)\s+/i,''));if(name)return out('named',{target:{kind:/project|mradi/i.test(m[1])?'project':/task|kazi/i.test(m[1])?'task':'conversation',name}});return out('clarify');}
  m=q.match(/^(?:open|show me|go to|fungua|onyesha)\s+(?:the\s+)?(scope(?: brief)?|(?:deep )?analysis|draft(?: report)?|final(?: report)?|smart recheck|recheck history|muhtasari wa kazi|uchambuzi wa kina|rasimu|ripoti ya mwisho|ukaguzi)\s+(?:of|for|in|wa|ya|kwa)\s+(?:the\s+)?(?:task\s+|kazi\s+)?(.+)$/i);
  if(m){const name=knownName(m[2]);if(name){const stage=stageNames[key(m[1])];return out('named',{target:{kind:'task-stage',stage:stage==='Scope Brief'?'scope':stage==='Deep Analysis'?'analysis':stage==='Smart Recheck'?'recheck':stage.toLowerCase(),name}});}return out('clarify');}
  if(/^(?:show (?:me )?(?:my )?(?:workspace|task) progress|(?:what is|what's) (?:my )?(?:workspace|task) (?:status|progress)|(?:workspace|task) (?:status|progress)|how (?:is|are) my (?:workspace|tasks) (?:going|doing)|how far (?:have i got|am i)|how is my work going|give me (?:a |an )?(?:workspace |work )?(?:overview|update)|summarize my workspace|onyesha maendeleo(?: ya kazi(?: zangu)?)?|maendeleo ya kazi zangu|hali ya kazi zangu|how many tasks (?:do i have|are (?:complete|completed|unfinished|remaining|left)))$/i.test(q))return out('context',{query:'progress'});
  if(/^(?:(?:which|what) task should i (?:work on|do|focus on) next|what(?:'s| is) next|what should i (?:do|work on) next|recommend (?:my )?next task|prioriti[sz]e my tasks|what is my next priority|what is my next step|what should i do now|where should i start|what is the most important task|explain my next steps|kazi ipi (?:ifuata|nifanye sasa|nifanye kwanza)|nifanye nini sasa|hatua inayofuata|ni kazi ipi inayofuata)$/i.test(q))return out('context',{query:'next'});
  if(/^(?:what (?:have i|did i) (?:finished|complete|completed|finish)|what work is (?:done|finished|complete)|show my completed work)$/i.test(q))return out('context',{query:'list',filter:'completed'});
  if(/^(?:what needs my attention|which work needs attention|what has failed|show tasks with errors)$/i.test(q))return out('context',{query:'list',filter:'failed'});
  m=q.match(/^(?:(?:list|show)(?: me)?(?: my| all)? |which tasks are |orodhesha |onyesha )(unfinished tasks|completed tasks|running tasks|failed tasks|tasks|unfinished|completed|complete|running|failed|projects|unassigned tasks|tasks without a project|kazi|kazi zangu|miradi|miradi yangu|kazi ambazo hazijakamilika|kazi zilizokamilika|kazi zinazoendelea|kazi zilizoshindwa|kazi zisizo na mradi)$/i);
  if(m){const s=key(m[1]),filter=/projects|miradi/.test(s)?'projects':/unfinished|hazijakamilika/.test(s)?'unfinished':/completed|complete$|zilizokamilika/.test(s)?'completed':/running|zinazoendelea/.test(s)?'running':/failed|zilizoshindwa/.test(s)?'failed':/unassigned|without a project|zisizo na mradi/.test(s)?'unassigned':'all';return out('context',{query:'list',filter});}
  m=q.match(/^(?:list|show)(?: me)? tasks (?:in|under) (?:project )?(.+)$|^(?:orodhesha|onyesha) kazi (?:katika|za) mradi\s+(.+)$/i);
  if(m){const name=knownName(m[1]||m[2]);return name?out('context',{query:'project-tasks',name}):out('clarify');}
  m=q.match(/^(?:(?:show|check|get) (?:the )?status of(?: task)?|how is task|hali ya (?:kazi|task)|onyesha hali ya (?:kazi|task))\s+(.+)$/i);
  if(m){const name=knownName(m[1]);return name?out('context',{query:'status',name}):out('clarify');}
  if(/^(?:organize|organise|review|audit|stabilize|stabilise) (?:my |the )?workspace$|^(?:panga|kagua) (?:eneo la kazi|kazi zangu)$/i.test(q))return out('context',{query:'organize'});
  // Consequential operations are routed only to existing explicit controls.
  m=q.match(/^(create|add|make|unda|ongeza|tengeneza)\s+(?:a |new )?(project|task|mradi|kazi)(?: called| named| inayoitwa)?\s+(.+)$/i);
  if(m){if(/^(?:proposal|plan|list|schedule|timeline|summary|report|description|pendekezo|mpango|orodha|ratiba|ripoti)\b/i.test(m[3]))return out('chat',{original});return out('action',{command:'Create '+(/project|mradi/i.test(m[2])?'project':'task')+' '+m[3]});}
  m=q.match(/^(?:rename|badilisha jina la)\s+(project|task|mradi|kazi)\s+(.+?)\s+(?:to|kuwa)\s+(.+)$/i);
  if(m)return out('action',{command:'Rename '+(/project|mradi/i.test(m[1])?'project':'task')+' '+m[2]+' to '+m[3]});
  m=q.match(/^(?:move task|hamisha kazi)\s+(.+?)\s+(?:to project|kwenye mradi)\s+(.+)$/i);
  if(m)return out('action',{command:'Move task '+m[1]+' to project '+m[2]});
  if(/^(?:switch|change|badilisha|hamia) (?:to |kwa )?(?:fast|balanced|precision|qovark automatic)(?: mode)?$/i.test(q))return out('approval');
  if(/^(?:pause|resume|stop|cancel|retry|sitisha|endelea|ghairi)$/i.test(q))return out('approval');
  if(/^(?:delete|remove|trash|move to trash|futa|ondoa|approve|confirm|idhinisha|thibitisha|submit|start|run|retry|stop|cancel|pause|resume|anza|wasilisha|sitisha|ghairi|endelea|switch|change|badilisha|spend|buy|pay|purchase|lipa|nunua|export|download|share|pakua|shiriki)\b/i.test(q)&&/\b(?:task|project|conversation|chat|workspace|report|analysis|scope|draft|final|recheck|credit|credits|resource|resources|provider|model|payment|balance|account|security|pin|file|files|kazi|mradi|mazungumzo|ripoti|uchambuzi|muhtasari|rasimu|mikopo|rasilimali|akaunti|usalama|faili|nyaraka)\b/i.test(q))return out('approval');
  if(/^(?:open|show|find|locate|which|where|fungua|onyesha|tafuta|iko wapi|ipi|zipi|wapi)\b/i.test(q)&&/\b(?:my|saved|workspace|task|project|conversation|reports?|files?|settings|zangu|yangu|kazi|mradi|mazingumzo|mazungumzo|ripoti|faili|mipangilio)\b/i.test(q))return out('clarify');
  if(/^(?:explain|summari[sz]e|analy[sz]e|review|translate|rewrite|compare|calculate|elaborate|eleza|fupisha|chambua|tafsiri|linganisha|hesabu)\s+(?:this|that|it|these|hii|hiyo|hizi|hicho|hivi)(?:\s+(?:please|tafadhali))?$/i.test(q)||/^(?:continue|endelea|do it|fanya hivyo|help me|nisaidie|it|hii|hiyo)$/i.test(q))return out('clarify',{needsReference:true});
  if(/^(?:explain|summari[sz]e|analy[sz]e|review|translate|rewrite|compare|calculate|draft|write|prepare|create|make|design|research|evaluate|assess|check|solve|find|recommend|teach|describe|convert|extract|proofread|build|develop|help me (?:write|calculate|understand|prepare|solve)|what(?: is| are| causes| does|'s)|show me how to|why|how (?:does|do|can|is|are|many|much)|eleza|fupisha|chambua|tafsiri|linganisha|hesabu|andika|andaa|tengeneza|tafiti|tathmini|fafanua|bainisha|ni nini|kwa nini|nini maana ya|jinsi ya|nisaidie (?:kuandika|kuhesabu|kuelewa|kuandaa))\s+\S/i.test(q))return out('chat',{original});
  return out('clarify');
 }
 const messages={
  en:{greeting:'Hello! I can help you locate saved work, understand your workflow and prepare requests for Fast Chat.',help:'Ask me to open a workspace, list saved tasks, check progress or explain the next step. Substantive questions go to Fast Chat only after your review. I never start paid processing or approve work.',clarify:'Do you want to locate saved work, get workflow guidance, or prepare a Fast Chat request? Give the exact task or conversation name when relevant.',reference:'Which information should I use? Open the exact conversation or attach the file first, then specify your request.',approval:'Use the existing workspace control to review and explicitly approve this action. No change, credit use or resource switch has been made.',invalid:'Enter a valid request within supported text limits.',handoff:'Review this transfer to Fast Chat. Nothing has been sent. The normal Send control and its limits still apply.',blocked:'Open the intended Fast Chat conversation, finish current work and clear any unrelated unsent draft before trying again. Nothing was sent.',stale:'Workspace or attachment changed. Ask again to review a fresh transfer. Nothing was sent.',duplicate:'This transfer was already prepared or submitted. Review the Fast Chat composer or saved conversation; no automatic repeat.',cancel:'Cancelled. Nothing was sent.',staged:'Draft prepared in Fast Chat. Review it and press Send yourself.',refused:'Fast Chat cannot use the selected context or file. Keep your original work and choose a supported source or workflow.',continue:'Continue in Fast Chat',cancelLabel:'Cancel',next:'Next step',noAI:'Local guidance · no AI request',newChat:'New conversation',currentChat:'Current conversation',selectedFile:'Selected attachment',noFile:'No attachment selected',limit:'Fast Chat allowance or input limits currently block sending. You can still use local workspace assistance.'},
  sw:{greeting:'Habari! Ninaweza kukusaidia kupata kazi zilizohifadhiwa, kuelewa hatua na kuandaa ombi la Fast Chat.',help:'Niambie nifungue eneo la kazi, niorodheshe kazi, nikague maendeleo au nieleze hatua inayofuata. Maswali ya uchambuzi huenda Fast Chat baada ya ukaguzi wako. Sianzi uchakataji wa kulipia wala kuidhinisha kazi.',clarify:'Unataka kupata kazi iliyohifadhiwa, mwongozo wa hatua au kuandaa ombi la Fast Chat? Taja jina halisi la kazi au mazungumzo inapofaa.',reference:'Unataka nitumie taarifa zipi? Fungua mazungumzo husika au ambatisha faili kwanza, kisha eleza ombi lako.',approval:'Tumia kidhibiti husika kukagua na kuidhinisha mwenyewe. Hakuna mabadiliko, matumizi ya mikopo au ubadilishaji wa rasilimali uliofanyika.',invalid:'Andika ombi halali ndani ya kikomo cha maandishi.',handoff:'Kagua uhamisho huu kwenda Fast Chat. Hakuna ombi lililotumwa. Kitufe cha Kutuma na mipaka yake bado hutumika.',blocked:'Fungua mazungumzo husika ya Fast Chat, maliza kazi ya sasa na ondoa rasimu nyingine kabla ya kujaribu tena. Hakuna ombi lililotumwa.',stale:'Eneo la kazi au faili imebadilika. Uliza tena kukagua uhamisho mpya. Hakuna ombi lililotumwa.',duplicate:'Uhamisho huu tayari umeandaliwa au kutumwa. Kagua Fast Chat au mazungumzo yaliyohifadhiwa; hakuna kurudia kiotomatiki.',cancel:'Imeghairiwa. Hakuna ombi lililotumwa.',staged:'Rasimu imeandaliwa kwenye Fast Chat. Ikague na ubonyeze Tuma mwenyewe.',refused:'Fast Chat haiwezi kutumia muktadha au faili iliyochaguliwa. Hifadhi kazi yako na uchague chanzo au hatua inayokubalika.',continue:'Endelea kwenye Fast Chat',cancelLabel:'Ghairi',next:'Hatua inayofuata',noAI:'Mwongozo wa ndani · hakuna ombi la AI',newChat:'Mazungumzo mapya',currentChat:'Mazungumzo ya sasa',selectedFile:'Faili iliyochaguliwa',noFile:'Hakuna faili iliyochaguliwa',limit:'Kikomo cha Fast Chat kinazuia kutuma kwa sasa. Bado unaweza kupata msaada wa eneo la kazi.'}
 };
 function say(language,id){return messages[language==='sw'?'sw':'en'][id]||messages.en[id]||'';}
 function guidance(stage,language){const i=language==='sw'?1:0;return stage==='all'?['Chat','Scope Brief','Fast Recheck','Deep Analysis','Draft','Smart Recheck','Final'].map(k=>workflow[k][i]).join('\n\n'):workflow[stage]?.[i]||say(language,'clarify');}

 // Only the adapter's owner-scoped current context is trusted. No transcripts
 // or file bytes in the ledger; file selection is an existing composer reference.
 const binding=c=>JSON.stringify([c.owner,c.chatId,c.selection,c.task,c.history,c.attachment,c.draft,c.view,c.limitVersion,c.destinationLabel]);
 const contextOK=c=>c&&typeof c.owner==='string'&&c.owner&&typeof c.chatId==='string'&&c.chatId&&c.allowed===true;
 function createHandoffs({read,stage,uuid,now=Date.now,max=64,ttl=120000}){
  const records=new Map();let serial=0,observedOwner=null;
  const status=(code,record=null)=>({ok:code==='staged'||code==='offered',code,record:record&&{id:record.id,language:record.language,state:record.state,request:record.request,attachment:record.context.attachment,view:record.context.view,destinationLabel:record.context.destinationLabel,chatId:record.context.chatId,expires:record.expires}});
  function observe(){const c=read();const owner=c?.owner||null;if(owner!==observedOwner){records.clear();observedOwner=owner;serial++;}return c;}
  function offer(request,language){
   const c=observe();if(!contextOK(c))return status('blocked');
   if(typeof request!=='string'||!request.trim()||bytes(request)>16000||Array.from(request).length>4000)return status('refused');
   if(c.draft&&c.draft!==request)return status('blocked');
   const fingerprint=binding(c);
   for(const r of records.values()){
    if(r.request!==request||(r.targetChat||r.context.chatId)!==c.chatId||JSON.stringify(r.context.attachment)!==JSON.stringify(c.attachment))continue;
    if(['staging','staged','submitted','uncertain'].includes(r.state))return status('duplicate',r);
    if(r.state==='offered'&&r.fingerprint===fingerprint&&r.expires>now())return status('offered',r);
   }
   for(const [id,r] of records)if(['offered','cancelled','stale','refused'].includes(r.state)&&r.expires<=now())records.delete(id);
   // Do not evict submitted/uncertain duplicate receipts to make room.
   if(records.size>=max)return status('blocked');
   const r={id:uuid(),request,language,context:structuredClone(c),fingerprint,expires:now()+ttl,state:'offered',serial};records.set(r.id,r);return status('offered',r);
  }
  function cancel(id){observe();const r=records.get(id);if(!r||!['offered','staging'].includes(r.state))return status('stale');r.state='cancelled';return status('cancel',r);}
  async function confirm(id,approved){
   const c=observe(),r=records.get(id);if(!r||approved!==true)return status('stale');
   if(r.state!=='offered')return status('duplicate',r);
   if(r.expires<=now()||!contextOK(c)||binding(c)!==r.fingerprint){r.state='stale';return status('stale',r);}
   r.state='staging';const current=()=>{const live=observe();return r.serial===serial&&records.get(id)===r&&r.state==='staging'&&r.expires>now()&&contextOK(live)&&binding(live)===r.fingerprint;};
   try{
    // The adapter rechecks immediately before synchronous composer mutation.
    const result=await stage({id:r.id,request:r.request,context:structuredClone(r.context),current});
    if(r.serial!==serial||records.get(id)!==r)return status('stale');
    if(result?.ok===true&&result.chatId&&result.owner===r.context.owner){r.state='staged';r.targetChat=result.chatId;r.sendBinding=result.sendBinding;return status('staged',r);}
    r.state=result?.uncertain?'uncertain':'stale';return status(result?.uncertain?'duplicate':result?.code==='refused'?'refused':'stale',r);
   }catch{if(records.get(id)===r)r.state='uncertain';return status('duplicate',r);}
  }
  function claim({id,owner,chatId,request,sendBinding}){
   observe();const r=records.get(id);if(!r||r.context.owner!==owner||r.targetChat!==chatId||r.request!==request||r.sendBinding!==sendBinding)return {ok:false,code:'stale'};
   if(r.state!=='staged')return {ok:false,code:'duplicate'};r.state='submitted';return {ok:true,requestId:r.id};
  }
  function reset(){records.clear();observedOwner=null;serial++;}
  return {offer,confirm,cancel,claim,reset};
 }
 return Object.freeze({VERSION,bytes,classify,say,guidance,createHandoffs});
});
