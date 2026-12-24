(function(root){
 'use strict';
 const ADDRESS='contact@qovark.com';
 const subjects=Object.freeze({'account-support':'QOVARK account support','account-deletion':'QOVARK account deletion request','privacy':'QOVARK privacy request','feedback':'QOVARK feedback'});
 function emailLinks(topic){
  const subject=encodeURIComponent(Object.prototype.hasOwnProperty.call(subjects,topic)?subjects[topic]:'QOVARK support');
  const to=encodeURIComponent(ADDRESS);
  return {gmail:'https://mail.google.com/mail/?view=cm&fs=1&to='+to+'&su='+subject,outlook:'https://outlook.live.com/mail/0/deeplink/compose?to='+to+'&subject='+subject,mail:'mailto:'+ADDRESS+'?subject='+subject};
 }
 if(typeof module!=='undefined'&&module.exports){module.exports={ADDRESS,emailLinks};return;}
 const links=emailLinks(new URLSearchParams(root.location.search).get('topic'));
 for(const [id,url] of [['qvContactGmail',links.gmail],['qvContactOutlook',links.outlook],['qvContactMail',links.mail]])document.getElementById(id)?.setAttribute('href',url);
 const copy=document.getElementById('qvCopyContact'),address=document.getElementById('qvContactAddress'),status=document.getElementById('qvContactStatus');
 if(copy&&address&&status)copy.onclick=async()=>{
   try{if(!root.navigator.clipboard?.writeText)throw Error('Clipboard not available');await root.navigator.clipboard.writeText(ADDRESS);status.textContent='Address copied. Paste it into a new email.';}
   catch{address.focus();address.select();address.setSelectionRange?.(0,ADDRESS.length);status.textContent='Address selected. Copy it manually and paste into your email.';}
 };
})(globalThis);
