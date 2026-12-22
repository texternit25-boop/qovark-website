(function(root){
  'use strict';
  const robot='<span class="tx-robot tx-robot--live" aria-hidden="true"><span class="tx-robot-stage"><span class="tx-robot-layer tx-robot-torso"></span><span class="tx-robot-layer tx-robot-arm-left"></span><span class="tx-robot-layer tx-robot-arm-right"></span><span class="tx-robot-layer tx-robot-head"><span class="tx-robot-blink"></span></span></span></span>';
  root.mountWorkspaceCopilot=function(api){
    const dialog=document.createElement('dialog');
    dialog.className='tc-panel';dialog.setAttribute('aria-labelledby','tc-title');
    dialog.innerHTML=`<header><div><small>TEXTER · WORKSPACE COPILOT</small><h2 id="tc-title">Your workspace assistant</h2></div><button type="button" class="tc-close" aria-label="Close TEXTER">×</button></header>
      <section class="tc-intro">${robot}<div><strong>Hi, I’m TEXTER.</strong><p>Ask about your projects, task progress or your next step.</p><span class="tc-state" role="status">Checking availability…</span></div></section>
      <section class="tc-content"><div class="tc-summary" hidden></div><div class="tc-feed" role="log" aria-live="polite"></div></section>
      <footer><p class="tc-note">Read-only pilot · questions are independent and session-only. Uses existing Fast Chat allowance; no task, report or file changes.</p>
      <div class="tc-options"><label><input type="checkbox" class="tc-voice" checked> Speak replies</label><button type="button" class="tc-stop" hidden>Stop speaking</button></div>
      <form><button type="button" class="tc-mic" aria-label="Dictate question"><i class="fa-solid fa-microphone"></i></button><textarea rows="1" maxlength="350" aria-label="Ask TEXTER" placeholder="Ask about your workspace…" required></textarea><button type="submit" class="tc-send">Send</button></form></footer>`;
    document.body.append(dialog);
    const get=s=>dialog.querySelector(s),state=get('.tc-state'),summary=get('.tc-summary'),feed=get('.tc-feed'),input=get('textarea'),send=get('.tc-send'),mic=get('.tc-mic');
    const Speech=root.SpeechRecognition||root.webkitSpeechRecognition;
    let owner=null,epoch=0,enabled=false,busy=false,controller=null,recognition=null;
    const valid=(uid,e)=>dialog.open&&uid===api.uid()&&owner===uid&&e===epoch;
    function status(text){state.textContent=text;}
    function controls(){input.disabled=send.disabled=!enabled||busy;mic.disabled=!enabled||busy||!Speech;}
    function append(role,text){const item=document.createElement('article');item.className='tc-message tc-'+role;item.textContent=text;feed.append(item);item.scrollIntoView({block:'nearest'});}
    function render(snapshot){
      summary.replaceChildren();summary.hidden=false;
      const tasks=Array.isArray(snapshot?.tasks)?snapshot.tasks:[],projects=Array.isArray(snapshot?.projects)?snapshot.projects:[];
      const heading=document.createElement('strong');heading.textContent='Workspace at a glance';summary.append(heading);
      const counters=document.createElement('p');counters.textContent=projects.length+' projects · '+tasks.length+(snapshot?.limited?'+':'')+' tasks · '+tasks.filter(t=>t.completed).length+' completed';summary.append(counters);
      const list=document.createElement('ul');
      for(const t of tasks.slice(0,8)){const row=document.createElement('li');row.textContent=t.name+' · '+(t.completed?'Completed':t.stage)+' · '+t.project;list.append(row);}
      summary.append(list);
    }
    function clear(){
      ++epoch;controller?.abort();controller=null;try{recognition?.abort();}catch{}recognition=null;mic.setAttribute('aria-pressed','false');api.stop();owner=null;enabled=busy=false;
      feed.replaceChildren();summary.replaceChildren();summary.hidden=true;input.value='';get('.tc-stop').hidden=true;controls();
    }
    async function open(){
      if(dialog.open)return;
      clear();owner=api.uid();dialog.showModal();const uid=owner,e=epoch;
      if(!uid){status('Sign in and unlock your workspace first.');return;}
      status('Checking private pilot…');controller=new AbortController();
      try{
        const result=await api.request('/api/workspace/copilot',{signal:controller.signal});
        if(!valid(uid,e))return;
        enabled=result?.enabled===true;
        if(enabled){render(result.workspace);status('Ready · private Qwen pilot');input.focus();}
        else status('AI voice is not enabled for this account yet.');
      }catch{if(valid(uid,e)) status('Copilot is unavailable. No AI request was made.');}
      finally{if(valid(uid,e)){controller=null;controls();}}
    }
    function close(){if(dialog.open)dialog.close();clear();api.trigger?.focus();}
    get('.tc-close').onclick=close;
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(owner!==null)clear();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    api.observeIdentity(()=>{if(dialog.open&&owner!==api.uid())close();});
    const check=setInterval(()=>{if(dialog.open&&owner!==api.uid())close();},500);
    get('.tc-stop').onclick=()=>{api.stop();get('.tc-stop').hidden=true;status('Ready');};
    mic.onclick=()=>{
      if(!Speech||busy||!enabled)return;
      if(recognition){recognition.stop();return;}
      const uid=owner,e=epoch,r=new Speech();recognition=r;
      api.stop();r.lang=api.language?.()||navigator.language||'en';r.interimResults=false;r.maxAlternatives=1;
      r.onstart=()=>{if(valid(uid,e)){status('Listening…');mic.setAttribute('aria-pressed','true');}};
      r.onresult=event=>{if(valid(uid,e)){input.value=event.results[0][0].transcript.slice(0,350);input.focus();}};
      r.onerror=()=>{if(valid(uid,e))status('Microphone unavailable; type your question instead.');};
      r.onend=()=>{if(recognition===r)recognition=null;if(valid(uid,e)){mic.setAttribute('aria-pressed','false');if(state.textContent==='Listening…')status('Review your question, then send.');}};
      try{r.start();}catch{recognition=null;status('Microphone unavailable; type instead.');}
    };
    get('form').onsubmit=async e=>{
      e.preventDefault();const question=input.value.trim(),uid=owner,version=epoch;
      if(!enabled||busy||!question||!valid(uid,version))return;
      try{recognition?.abort();}catch{}recognition=null;mic.setAttribute('aria-pressed','false');api.stop();get('.tc-stop').hidden=true;
      busy=true;controls();append('user',question);input.value='';status('Thinking…');
      controller=new AbortController();
      try{
        const result=await api.request('/api/workspace/copilot',{method:'POST',body:JSON.stringify({question}),signal:controller.signal});
        if(!valid(uid,version))return;
        if(typeof result?.answer!=='string'||!result.answer.trim())throw Error('Empty reply');
        append('assistant',result.answer);status('Ready · Qwen');
        if(get('.tc-voice').checked){api.speak(result.answer);get('.tc-stop').hidden=false;}
      }catch{if(valid(uid,version)){status('Answer unavailable. No automatic retry.');input.value=question;}}
      finally{if(valid(uid,version)){busy=false;controller=null;controls();}}
    };
    const resize=()=>{const v=root.visualViewport;if(v){dialog.style.maxHeight=Math.max(140,v.height- (innerWidth>600?24:0))+'px';dialog.style.top=v.offsetTop+'px';dialog.style.bottom=Math.max(0,innerHeight-v.height-v.offsetTop)+'px';}};
    root.visualViewport?.addEventListener('resize',resize);
    root.visualViewport?.addEventListener('scroll',resize);
    resize();controls();
    return {open,close,destroy(){close();clearInterval(check);root.visualViewport?.removeEventListener('resize',resize);root.visualViewport?.removeEventListener('scroll',resize);dialog.remove();}};
  };
})(window);
