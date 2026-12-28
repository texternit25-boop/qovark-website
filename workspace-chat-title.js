/* Shared deterministic chat titles: no network, model, credits, or document reads. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QovarkChatTitle=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const EMPTY='New conversation';
  const GENERIC=/^(?:new (?:chat|conversation)|conversation|chat|general conversation|untitled|document review|document discussion|image discussion|attachment discussion|link discussion)$/i;
  const VAGUE=/^(?:hi|hey|hello|hiya|good morning|good afternoon|good evening|good night|morning|how are you|what(?:'s| is) up|what(?:'s| is) going on|yo|sup|greetings|thank(?:s| you)|okay|ok|fine|yes|no|sure|done|ready|help|help me|continue|move on|go on|proceed|next|tell me more|i have (?:a question|an idea)|i need help|can you help(?: me)?|what next|what(?:'s| is) next|habari|mambo|shikamoo|asante|sawa|ndiyo|hapana|endelea|nisaidie)[\s.!?,…]*$/iu;
  const TRAILING=/^(?:a|an|the|and|or|but|of|to|for|in|on|with|at|by|from|my|your|this|that|these|those|about|is|are|ya|wa|na|kwa|katika)$/iu;
  const marker=/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu;
  const pictograph=/[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
  const maxChars=60,maxWords=8;
  const role=row=>String(row?.sender_role??row?.sender??row?.role??'').toLowerCase();
  const text=row=>String(row?.message??row?.text??row?.content??'');
  const user=row=>['client','user','human'].includes(role(row));
  const isProvisional=title=>{const value=tidy(title);return !value||GENERIC.test(value)||VAGUE.test(value);};
  function tidy(value){
    return String(value||'').replace(marker,'').replace(pictograph,' ').replace(/\s+/gu,' ').trim();
  }
  function limitTitle(value){
    let title=tidy(value).replace(/^[#>*_~"'`\s.,!?;:–—-]+|[#*_~"'`\s.,!?;:–—-]+$/gu,'').trim();
    if(!title)return '';
    const words=title.split(/\s+/u).filter(Boolean);
    const selected=[];
    for(const w of words.slice(0,maxWords)){
      const next=selected.concat(w).join(' ');
      if(Array.from(next).length>maxChars)break;
      selected.push(w);
    }
    while(selected.length>1&&TRAILING.test(selected.at(-1)))selected.pop();
    if(!selected.length){
      // Preserve identifiers or unsegmented scripts without cutting UTF-16 surrogate pairs.
      const points=Array.from(words[0]||'');
      if(points.length>maxChars)return '';
      selected.push(words[0]);
    }
    title=selected.join(' ').replace(/[.,!?;:–—-]+$/u,'');
    if(!title||!/[\p{L}\p{N}]/u.test(title))return '';
    const first=Array.from(title)[0];return first.toLocaleUpperCase('en')+title.slice(first.length);
  }
  function candidate(value){
    const original=String(value??'').slice(0,12000);
    const image=/\[image attached\]/i.test(original);
    const file=/\[file attached\s*:|(?:^|\n)\s*📎/iu.test(original);
    const hasLink=/https?:\/\//i.test(original);
    // Only the user's typed request can describe the conversation. Attachment names, pasted code and
    // direct URL values are excluded from titles; do not leak them into a compact history label.
    let clean=original.replace(/\[image attached\]/gi,'').replace(/\[file attached\s*:[^\]\r\n]*\]/gi,'').replace(/(?:^|\n)\s*📎[^\r\n]*/gu,'')
      .replace(/```[\s\S]*?(?:```|$)/g,' ').replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/gi,'$1')
      .replace(/https?:\/\/[^\s<>]+/gi,' ').replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/gi,'email address')
      .replace(/\b[A-Za-z0-9_-]{28,}\b/g,'reference').replace(marker,'').replace(pictograph,' ');
    const parts=clean.split(/(?:\r?\n){2,}|(?<=[!?])\s+|\.(?=\s+(?:[A-Z]|please\b|can\b|could\b|would\b|now\b))/u).slice(0,10);
    for(let raw of parts){
      raw=tidy(raw).replace(/^[#>*_~\s-]+/u,'').trim();
      if(!raw||VAGUE.test(raw))continue;
      let t=raw;
      // Peel conversational framing repeatedly, while keeping the actual requested action.
      for(let n=0;n<6;n++){
        const before=t;
        t=t.replace(/^(?:hi|hey|hello|hiya|greetings|good morning|good afternoon|good evening|good night|habari|mambo|shikamoo|okay|ok|fine|listen|well|now|also)(?:\s+there)?(?:[,!.…:\-]+|\s+)\s*/iu,'')
          .replace(/^(?:please|kindly|just|tafadhali|naomba|nisaidie)\s+/iu,'')
          .replace(/^(?:(?:can|could|would|will) you|i (?:want|need|would like) (?:you to|to)|help me(?: to)?|i am (?:trying|looking) to)\s+/iu,'')
          .replace(/^(?:tell me|show me|let me know)\s+(?:about\s+)?/iu,'')
          .trim();
        if(t===before)break;
      }
      t=t.replace(/\bif necessary\b/giu,'').replace(/\s+(?:please|for me|thanks|thank you)\s*$/iu,'').trim();
      if(!t||VAGUE.test(t))continue;
      if(/^(?:this|that|it|here|there|check this|look at this|what about this|review this|analy[sz]e this|summari[sz]e this|read this|see this|what is this|what's in this (?:image|file)|inspect (?:the )?attached file|check (?:the )?attached (?:file|document)|review (?:the )?attached (?:file|document)|analy[sz]e (?:the )?attached (?:file|document))[\s.!?,]*$/iu.test(t))continue;
      // A few transparent, language-specific rephrasings make titles read as labels, not questions.
      t=t.replace(/^how (?:do|can|should|could) (?:i|we)\s+/iu,'How to ')
        .replace(/^what (?:is|are)\s+(.+)/iu,(_,subject)=>subject.replace(/\s*[?!.]+$/u,'')+' overview')
        .replace(/^(?:explain|describe|teach me about|help me understand)\s+(?:what (?:is|are)\s+|about\s+)?(.+)/iu,(_,subject)=>subject.replace(/\s*[?!.]+$/u,'')+' overview')
        .replace(/^(?:summari[sz]e|give me a summary of)\s+(.+)/iu,'Summary: $1')
        .replace(/^(?:create|write|prepare|make|generate)\s+(?:a|an|the)?\s*report\s+(?:on|about|for)\s+(.+)/iu,'Report: $1')
        .replace(/^the difference between\s+(.+)/iu,'Compare $1');
      const title=limitTitle(t);
      if(title&&!VAGUE.test(title)&&!GENERIC.test(title))return {title,provisional:false};
    }
    if(file)return {title:'Document review',provisional:true};
    if(image)return {title:'Image discussion',provisional:true};
    if(hasLink)return {title:'Link discussion',provisional:true};
    return null;
  }
  function derive(messages){
    let provisional=null,seen=0;
    for(const row of Array.isArray(messages)?messages:[]){
      if(!user(row))continue;
      if(seen++>=32)break;
      const item=candidate(text(row));
      if(item&&!item.provisional)return item.title;
      if(item&&!provisional)provisional=item.title;
    }
    return provisional;
  }
  function cleanSaved(value){
    // Existing titles are kept verbatim when sensible and valid; only remove invisible/unsafe
    // formatting and enforce the database-compatible length without changing conversation data.
    if(typeof value!=='string')return '';
    const t=value.replace(marker,'').replace(/\r?\n/g,' ').replace(/\s+/gu,' ').replace(/^[#>*_~\s]+|[#*_~\s]+$/g,'').trim();
    return t&&Array.from(t).length<=64&&/[\p{L}\p{N}]/u.test(t)?t:'';
  }
  return Object.freeze({derive,candidate,isProvisional,cleanSaved,EMPTY});
});
