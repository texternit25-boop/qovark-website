(function(root){
  'use strict';
  // The live release has no account-admission contract. Status is informational;
  // no response, URL parameter, local data or client control can enable signup.
  const CLOSED=Object.freeze({registrationEnabled:false,mode:'production',policyVersion:null,guardianRegistrationEnabled:false,minimumIndependentAge:18,verified:false});
  async function loadRegistrationStatus(apiBase,fetcher=root.fetch){
    try{
      const reply=await fetcher(apiBase+'/api/workspace/registration-status',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)});
      if(!reply.ok)return CLOSED;
      const data=await reply.json();
      if(data?.mode!=='production'||data.registrationEnabled!==false||data.policyVersion!==null||data.guardianRegistrationEnabled!==false||data.minimumIndependentAge!==18)return CLOSED;
      return {...CLOSED,verified:true};
    }catch{return CLOSED;}
  }
  function mountVerificationCode(group,combined,onChange){
    const digits=Array.from(group?.querySelectorAll('.qv-otp-digit')||[]);
    if(digits.length!==6||!combined)return null;
    const focus=index=>{const el=digits[Math.max(0,Math.min(index,5))];el.focus();el.select();};
    function sync(){combined.value=digits.map(el=>el.value).join('');onChange?.(combined.value);}
    function insert(raw,index){
      const cleaned=String(raw||'').replace(/[^0-9]/g,'');
      if(!cleaned){digits[index].value='';sync();return;}
      if(cleaned.length===6)index=0;
      const values=cleaned.slice(0,6-index);
      for(let i=0;i<values.length;i++)digits[index+i].value=values[i];
      sync();focus(index+values.length);
    }
    digits.forEach((el,i)=>{
      el.addEventListener('focus',()=>el.select());
      el.addEventListener('input',()=>insert(el.value,i));
      el.addEventListener('paste',event=>{event.preventDefault();insert(event.clipboardData?.getData('text')||'',i);});
      el.addEventListener('keydown',event=>{
        if(event.key==='Backspace'&&!el.value&&i>0){event.preventDefault();digits[i-1].value='';sync();focus(i-1);}
        else if(event.key==='ArrowLeft'&&i>0){event.preventDefault();focus(i-1);}
        else if(event.key==='ArrowRight'&&i<5){event.preventDefault();focus(i+1);}
      });
    });
    const clear=()=>{digits.forEach(el=>el.value='');sync();};
    return {clear,focus:()=>focus(Math.max(0,digits.findIndex(el=>!el.value)))};
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={loadRegistrationStatus,mountVerificationCode};return;}
  root.loadQovarkRegistrationStatus=loadRegistrationStatus;root.mountQovarkVerificationCode=mountVerificationCode;
})(globalThis);
