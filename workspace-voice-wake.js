/* Foreground, opt-in, on-device TEXTER wake recognition. No cloud recognition fallback,
   recording storage, background-tab microphone, or automatic model dispatch. */
(function(root){
 'use strict';
 const cmdPrefix=/^(?:hey\s+)?texter\b[\s,.:!?-]*(.*)$/i;
 const normalize=value=>String(value||'').trim().replace(/\s+/g,' ');
 function mountVoiceWake({toggle,status,indicator,eligible,blocked,voice,language=()=> 'en-US',Recognition=root.SpeechRecognition||root.webkitSpeechRecognition,doc=root.document}){
  if(!toggle||!status)return null;
  let enabled=false,owner=null,r=null,generation=0,stage='idle',deadline=0,restart=0,starts=0,windowStart=0,setup=false,commandBusy=false;
  const identity=()=>eligible?.()||null;
  const safe=()=>enabled&&owner===identity()&&!!owner&&!doc.hidden&&!blocked?.()&&!commandBusy;
  function paint(text,state='off'){
   status.textContent=text;toggle.checked=enabled;toggle.disabled=setup;
   indicator?.(state);
  }
  function stop(reset=true){
   const old=r;r=null;++generation;if(old){try{old.abort()}catch{}}
   clearTimeout(restart);restart=0;
   if(reset){stage='idle';deadline=0;}
  }
  function disable(message='Off. Microphone not listening.'){
   enabled=false;owner=null;stop();paint(message);
  }
  function pause(){if(!enabled)return;stop();paint('Paused while workspace is busy or not visible.','paused');}
  function runCommand(text){
   const uid=owner;if(!safe())return;
   const command=normalize(text).slice(0,350);
   if(!command){stage='wake';deadline=Date.now()+10000;paint('Listening for a command…','command');return;}
   stage='idle';deadline=0;commandBusy=true;stop();
   paint('Handling local voice command…','command');
   Promise.resolve().then(()=>uid===identity()&&!doc.hidden&&enabled?voice(command,uid,()=>enabled&&owner===uid&&identity()===uid&&!doc.hidden):false)
    .catch(()=>false).finally(()=>{commandBusy=false;if(enabled&&uid===identity()){paint('Ready to listen after the response.','paused');schedule(450);}else disable();});
  }
  function schedule(ms=700){
   if(!enabled||restart)return;
   restart=setTimeout(()=>{restart=0;sync()},ms);
  }
  function sync(){
   if(!enabled)return;
   if(owner!==identity()){disable('Off. Sign in and enable again.');return;}
   if(!safe()){if(r||stage!=='idle')pause();return;}
   if(r||restart)return;
   const now=Date.now();if(now-windowStart>60000){windowStart=now;starts=0;}
   if(++starts>12){disable('Voice wake paused by the browser. Enable again to resume.');return;}
   if(stage==='wake'&&deadline<now){stage='idle';deadline=0;}
   const gen=++generation,session=new Recognition();r=session;
   try{session.processLocally=true;if(session.processLocally!==true)throw Error('Local recognition unsupported');
    session.lang=language();session.continuous=true;session.interimResults=false;session.maxAlternatives=1;
   }catch{disable('On-device wake recognition is unavailable. Use the microphone button.');return;}
   session.onstart=()=>{if(r===session&&generation===gen&&safe())paint(stage==='wake'?'Listening for a command…':'Listening locally for “TEXTER”.',stage==='wake'?'command':'armed');};
   session.onresult=event=>{
    if(r!==session||generation!==gen||!safe())return;
    for(let i=event.resultIndex||0;i<event.results.length;i++){
     const item=event.results[i];if(item.isFinal!==true)continue;
     const text=normalize(item[0]?.transcript);if(!text)continue;
     if(stage==='wake'&&Date.now()<=deadline){runCommand(text.replace(cmdPrefix,'$1'));return;}
     stage='idle';deadline=0;
     const hit=text.match(cmdPrefix);if(!hit)continue;
     if(hit[1].trim()){runCommand(hit[1]);return;}
     stage='wake';deadline=Date.now()+10000;paint('Listening for a command…','command');return;
    }
   };
   session.onerror=event=>{
    if(r!==session||generation!==gen)return;
    if(['aborted','no-speech'].includes(event.error))return;
    disable('Voice wake unavailable ('+String(event.error||'microphone')+'). Use the microphone button.');
   };
   session.onend=()=>{if(r!==session||generation!==gen)return;r=null;if(enabled){paint('Voice wake reconnecting…','paused');schedule();}};
   try{session.start()}catch{disable('Browser could not start the local microphone. Use the microphone button.');}
  }
  async function activate(){
   if(setup||enabled)return;
   const uid=identity();if(!uid){disable('Sign in with an administrator account to enable voice wake.');return;}
   if(!Recognition||typeof Recognition.available!=='function'||!('processLocally' in Recognition.prototype)){
    disable('On-device voice wake is not supported in this browser. Use the microphone button.');return;
   }
   setup=true;const ticket=++generation;paint('Checking on-device voice availability…','off');
   try{
    const options={langs:[language()],processLocally:true};
    let availability=await Recognition.available(options);
    if(ticket!==generation||uid!==identity())return;
    if(availability==='downloadable'){
     paint('Preparing the on-device voice language pack…','off');
     if(typeof Recognition.install!=='function'||!await Recognition.install(options))throw Error('pack');
     availability=await Recognition.available(options);
    }
    if(ticket!==generation||uid!==identity())return;
    if(availability!=='available')throw Error('unavailable');
    enabled=true;owner=uid;starts=0;windowStart=Date.now();paint('Enabled for this page. Close settings to start listening.','paused');schedule(100);
   }catch{if(ticket===generation)disable('Local voice recognition is unavailable. Use the microphone button.');}
   finally{setup=false;toggle.disabled=false;}
  }
  toggle.checked=false;paint('Off. Enable to listen locally while QOVARK is visible.');
  toggle.addEventListener('change',()=>{if(toggle.checked)activate();else disable();});
  const timer=setInterval(()=>{
   if(!enabled)return;
   if(stage==='wake'&&Date.now()>deadline){stage='idle';deadline=0;if(r)paint('Listening locally for “TEXTER”.','armed');}
   sync();
  },350);
  const visibility=()=>{if(doc.hidden&&enabled)pause();else if(enabled)sync();};
  doc.addEventListener('visibilitychange',visibility);
  const end=()=>disable('Off. Microphone not listening.');
  root.addEventListener('pagehide',end);
  return {pause,stop:()=>disable(),enabled:()=>enabled,refresh:sync,destroy(){disable();clearInterval(timer);doc.removeEventListener('visibilitychange',visibility);root.removeEventListener('pagehide',end);}};
 }
 root.mountQovarkVoiceWake=mountVoiceWake;
 if(typeof module!=='undefined'&&module.exports)module.exports={mountVoiceWake,cmdPrefix};
})(typeof window!=='undefined'?window:globalThis);
