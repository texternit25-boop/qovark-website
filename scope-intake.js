// Shared by the workspace and the API. Only user turns can confirm readiness.
(function(root){
  const outputs = /\b(report|memo|proposal|presentation|slides?|plan|design|analysis|summary|table|pdf|docx?|pptx?|spreadsheet|essay|brief|budget|schedule|outline|letter|email|dashboard|checklist|comparison|diagram|model|chart|code)\b/i;
  const actions = /\b(build|write|create|compare|design|evaluate|analyse|analyze|calculate|review|explain|summari[sz]e|research|prepare|develop|draft|plan|assess|investigate|estimate|need|want|help me|find|produce|identify|improve|solve|determine|objective|goal)\b/i;
  const questions = {
    Education:'What should the learner understand or be able to do?',
    Business:'What decision should the work support, and for whom?',
    Engineering:'What should the design or analysis achieve?',
    'Work & Operations':'Which process or outcome are you trying to improve?',
    Other:'What would you like to accomplish with this task?'
  };
  function inspect(turns){
    const files = new Set(), notes = [];
    let complete=false,waiting=false,asked=false;
    for(const turn of turns){
      if(turn.sender!=='user'){
        asked=/finished|(?:everything|all).*?(?:suppl|provid|shar|attach)|supporting information|ready to (?:proceed|create|move on)|umemaliza/i.test(turn.text);
        continue;
      }
      const count=files.size;
      const text=String(turn.text||'')
        .replace(/\[file attached: ([^\]\n]+)\]|📎[ \t]*([^\n]+)|\[image attached\]/gi,(_,a,b)=>{
          files.add((a||b||'Attached image').trim());return '';
        }).trim();
      if(turn.imageName) files.add(turn.imageName);
      if(count!==files.size || /📎|\[(?:file|image) attached/i.test(turn.text)||turn.imageName) complete=false;
      if(!text || /^(?:please (?:analyse the attached image|inspect the attached file(?: and explain its contents)?)|hi|hello|hey|thanks|thank you)[.!\s]*$/i.test(text)) continue;
      const normalized=text.toLowerCase().replace(/[’‘]/g,"'").trim();
      const pending=/\b(?:not yet|not (?:quite |all )?(?:ready|done|finished|complete)|haven't|have not|not all|not everything|not the last|isn't all|isn't everything|don't proceed|do not proceed|still (?:need|have|want)|one more|another file|more to (?:come|add|send)|wait|hold on|bado|sijamaliza|todavía no|pas encore)\b/i;
      const finished=/\b(?:that(?:'s| is) (?:all|everything)|(?:i(?:'ve| have) )?finished (?:adding|providing|sending|sharing|uploading)|that(?:'s| is) it|nothing (?:more|else)(?: to (?:add|send|share))?|no (?:more|other|further) (?:files|documents|information|details|materials)|(?:shared|given|attached|provided|sent|uploaded|supplied) (?:you )?(?:everything|all\b)|(?:all|everything).{0,38}(?:provided|uploaded|sent|attached|supplied|shared)|you have everything|(?:i'm|i am|we're|we are) (?:all )?(?:done|finished|ready|set)|go ahead|ready to (?:proceed|create)|nimemaliza|hiyo ni yote|nimekupa kila kitu|hakuna kingine|ya terminé|eso es todo|c'est tout|j'ai terminé)\b/i;
      const answer=/^(?:yes|yep|yeah|correct|absolutely|sure|ndiyo|ndio|sí|oui|ja)(?:[,.! ]+(?:please|thanks|that is correct))?[.! ]*$/i;
      const explicit=/^(?:done|finished|ready|all set|proceed)[.!\s]*$/i;
      if((pending.test(normalized)&&!/(?:nothing|no) more to (?:add|send)/i.test(normalized)) ||
         /^(?:no|nope|not now|hapana)\W*$/.test(normalized) ||
         /\b(?:don't|do not|can't|cannot|not|never)\b.{0,26}(?:go ahead|proceed|create|everything|all set)/.test(normalized)){
        waiting=true;complete=false;asked=false;continue;
      }
      if(!normalized.endsWith('?') && (finished.test(normalized)||explicit.test(normalized)||(asked&&answer.test(normalized)))){
        waiting=false;complete=true;asked=false;
        const prefix=text.split(/[.!;]\s+|,\s+(?=that|i've|go ahead|nothing)/i)[0];
        if(actions.test(prefix)&&!finished.test(prefix)) notes.push(prefix);
        continue;
      }
      asked=false;complete=false;
      notes.push(text);
    }
    // Do not offer a draft for a format alone ("write a report") or a greeting.
    const subject=t=>t.toLowerCase()
      .replace(/\b(i|we|a|an|the|to|please|can|could|you|my|me|for|about|help|with|some|this|that|it|on|in|as|how|do|would|like|make|want|need|give|create|prepare|write|produce|draft|detailed|short|long|professional|brief|report|proposal|essay|pdf|memo|presentation|project|output|format|file|attached|document|work|task)\b/g,' ')
      .replace(/[^\p{L}\p{N}]+/gu,'').length>=3;
    const meaningful=notes.filter(t=>! /^(?:expected output|deliverable|output|format)\s*[:–-]/i.test(t));
    const goal=meaningful.find(t=>t.length>=10 && (subject(t)||files.size) &&
      (actions.test(t)||outputs.test(t)||t.endsWith('?')||/[^\u0000-\u007F]{6}/.test(t))) ||
      (meaningful.length>1 && outputs.test(meaningful[0]) && subject(meaningful[1]) ?
        meaningful.slice(0,2).join(' ') : '');
    return {goal,notes,files:[...files],complete,waiting};
  }

  const intake={inspect,questions};
  if(typeof module!=='undefined'&&module.exports)module.exports=intake;
  else root.taskIntake=intake;
})(globalThis);
