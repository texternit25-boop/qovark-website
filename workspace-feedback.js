/* QOVARK customer-facing error feedback. Keep provider responses and stack traces private.
   This module is shared by the website and the Android workspace. */
(function(root){
 'use strict';
 const plainFallback='This action could not be completed. Please try again.';
 const offlineText='You’re offline. Reconnect to use cloud features.';
 const connectionText='QOVARK could not reach its online service. Check your connection and try again.';
 const codeMap=Object.freeze({
  'auth/invalid-credential':'The email or password is incorrect. Check both and try again.',
  'auth/invalid-login-credentials':'The email or password is incorrect. Check both and try again.',
  'auth/wrong-password':'The email or password is incorrect. Check both and try again.',
  'auth/user-not-found':'The email or password is incorrect. Check both and try again.',
  'auth/invalid-email':'Enter a valid email address.',
  'auth/missing-password':'Enter your password.',
  'auth/weak-password':'Choose a stronger password that meets the stated requirements.',
  'auth/email-already-in-use':'This email cannot be used to create another account. Try signing in or contact QOVARK support.',
  'auth/user-disabled':'This sign-in is unavailable. Contact QOVARK support.',
  'auth/too-many-requests':'Too many sign-in attempts. Wait a while before trying again.',
  'auth/network-request-failed':connectionText,
  'auth/popup-closed-by-user':'Google sign-in was cancelled. You can try again when ready.',
  'auth/cancelled-popup-request':'Google sign-in was cancelled. Choose your account again when ready.',
  'auth/popup-blocked':'Your browser blocked the Google sign-in window. Allow the sign-in popup or use email and password.',
  'auth/unauthorized-domain':'Google sign-in is unavailable here. Use email sign-in if available or contact QOVARK support.',
  'auth/operation-not-allowed':'This sign-in method is currently unavailable. Try your original sign-in method.',
  'auth/operation-not-supported-in-this-environment':'This device or browser cannot open that sign-in method. Try email or use another browser.',
  'auth/account-exists-with-different-credential':'Use the original sign-in method first, then connect Google in Privacy & Security. No accounts were merged.',
  'auth/credential-already-in-use':'That sign-in method belongs to another account. No accounts were merged.',
  'auth/requires-recent-login':'For security, sign in again to the same account before making this change.',
  'auth/user-token-expired':'Your session expired. Sign in again to continue.',
  'auth/invalid-user-token':'Your session expired. Sign in again to continue.',
  'auth/invalid-verification-code':'That verification code is incorrect. Check the digits and try again.',
  'auth/code-expired':'The verification code expired. Request a new one.',
  'auth/multi-factor-auth-required':'Complete your additional sign-in verification to continue.',
  'auth/internal-error':'The sign-in service is temporarily unavailable. Please try again shortly.',
  'AUTH_REQUIRED':'Sign in to your QOVARK account to continue.',
  'AUTH_SERVICE_UNAVAILABLE':'Account security is temporarily unavailable. Please try again later.',
  'REGISTRATION_CLOSED':'New account registration is closed. Existing accounts can sign in using their original method.',
  'QOVARK_ACCOUNT_LINK_REQUIRED':'Use your original sign-in method. No accounts were merged. Contact QOVARK support if you need account recovery.',
  'EMAIL_VERIFICATION_REQUIRED':'Verify your email address before continuing.',
  'EMAIL_NOT_VERIFIED':'Your email is not verified yet. Complete email verification to continue.',
  'EMAIL_INVALID':'Enter a valid email address.',
  'EMAIL_VERIFICATION_UNAVAILABLE':'Email verification is temporarily unavailable. Please try again later.',
  'EMAIL_VERIFICATION_STORAGE_UNAVAILABLE':'Email verification is temporarily unavailable. Please try again later.',
  'EMAIL_VERIFICATION_STATUS_FAILED':'Your account verification could not be checked. Sign in again and retry.',
  'EMAIL_CODE_STORE_FAILED':'A verification code could not be prepared. Please try again later.',
  'EMAIL_DELIVERY_FAILED':'The verification email could not be delivered. Check the address or request a new code later.',
  'EMAIL_CODE_REQUEST_FAILED':'The verification email could not be requested. Please try again later.',
  'EMAIL_CODE_INPUT_INVALID':'Enter the email address and all six digits from the verification email.',
  'EMAIL_CODE_EXPIRED':'That code is invalid or has expired. Request a new one.',
  'EMAIL_CODE_ATTEMPTS_EXCEEDED':'Too many incorrect codes. Wait before requesting a new one.',
  'EMAIL_CODE_VERIFY_FAILED':'The code could not be verified right now. Please try again.',
  'EMAIL_CODE_COMPLETION_INPUT_INVALID':'Sign in and complete email verification again.',
  'EMAIL_VERIFICATION_TICKET_INVALID':'The verification session expired. Request and verify a new code.',
  'EMAIL_CODE_COMPLETION_FAILED':'Email verification was not completed. Please sign in and try again.',
  'PIN_REQUIRED':'Enter your Security PIN to continue.',
  'PIN_NOT_SET':'Create a Security PIN to protect this area.',
  'PIN_INVALID':'Incorrect Security PIN. Check the digits and try again.',
  'PIN_LOCKED':'Too many incorrect Security PIN attempts. Wait until the lockout ends.',
  'daily_limit':'Your daily reply allowance has been reached. Check Usage & credits for the reset time.',
  'weekly_limit':'Your weekly analysis allowance has been reached. Check Usage & credits for the reset time.',
  'shared_capacity':'Shared processing capacity is busy. Try again later.',
  'model_capacity':'Processing capacity is temporarily busy. Try again later.',
  'BETA_CREDITS_REQUIRED':'You do not have an available report credit. Check Usage & credits.',
  'BETA_PROCESSING_NOT_ENABLED':'New AI responses are not available for this account. Your saved work is still available.',
  'DEEP_ANALYSIS_PILOT_BLOCKED':'Deep Analysis is not available for this account yet.',
  'FEATURE_QUOTA_EXCEEDED':'Your current allowance has been reached. Check Usage & credits.',
  'PLAN_OR_CREDIT_REQUIRED':'This action requires an available allowance or credit. Check Usage & credits.',
  'USAGE_REQUEST_CONFLICT':'This request is already being handled or has changed. Refresh before retrying.',
  'TASK_ALREADY_ACCEPTED':'This task has already been submitted. Check its saved progress.',
  'ANALYSIS_TASK_UNAVAILABLE':'This task is not available. Open your Tasks list to check its status.',
  'PROGRESS_STREAM_UNAVAILABLE':'Live progress is temporarily unavailable. Open the saved task to check its status.',
  'CHAT_HISTORY_SAVE_FAILED':'Your conversation was not confirmed saved online. Your device copy remains available; check the connection before retrying.',
  'FAST_CHAT_FILE_TOO_LARGE':'This file is too large for Fast Chat. Use a smaller file or Deep Analysis.',
  'FAST_CHAT_PDF_PAGE_LIMIT':'This PDF has too many pages for Fast Chat. Choose fewer pages or use Deep Analysis.',
  'FAST_CHAT_FILE_NO_TEXT':'No readable text was found in this file. Try another file or a clearer document.',
  'CHAT_MULTIPLE_ATTACHMENT_TYPES':'Use one supported attachment type at a time.',
  'CHAT_INPUT_EMPTY':'Enter a message or attach a supported file.',
  'SOURCE_INVENTORY_INVALID':'Some source information is missing or invalid. Check your attached files and scope.',
  'EXPORT_FORMAT_UNAVAILABLE':'This export format is temporarily unavailable. Try another supported format.',
  'PDF_FONT_UNAVAILABLE':'PDF export is temporarily unavailable. Try another format.',
  'DOCX_PACKAGE_INVALID':'The Word file could not be verified. Retry export; your saved report remains available.',
  'XLSX_PACKAGE_INVALID':'The spreadsheet could not be verified. Retry export; your saved report remains available.',
  'PPTX_PACKAGE_INVALID':'The presentation could not be verified. Retry export; your saved report remains available.',
  'PDF_PACKAGE_INVALID':'The PDF could not be verified. Retry export; your saved report remains available.',
  'OWNER_ACCESS_REQUIRED':'You do not have access to this area.',
  'LEGACY_REVIEW_RETIRED':'This older service is no longer available.',
  'RATE_LIMITED':'QOVARK is busy. Wait briefly before retrying.',
  'PROVIDER_BUSY':'Processing is temporarily busy. Try again shortly.',
  'STREAM_FAILED':'The response stopped before it was complete. Try again when the connection is stable.',
  'GEMINI_TRUNCATED_RESPONSE':'The analysis could not produce a complete report. Review the task scope and try again.',
  'EMPTY_MODEL_RESPONSE':'No complete response was received. Please try again.',
  'GROQ_EMPTY_STREAM':'No complete response was received. Please try again.',
  'DEEP_ANALYSIS_RESPONSE_BLOCKED':'A complete report could not be produced from this request. Review the scope.',
  'QOVARK_RESPONSE_INVALID':'The service returned an incomplete response. Your change could not be confirmed. Please try again.',
  'QOVARK_OFFLINE':offlineText,'QOVARK_NETWORK':connectionText
 });
 const networkPattern=/\b(?:failed to fetch|networkerror|network request failed|network-request-failed|load failed|internet disconnected|connection (?:lost|reset|refused)|no internet|you(?:’|'| a)re offline|timed out connecting)\b/i;
 const technical=/(?:\b(?:TypeError|ReferenceError|SyntaxError|InternalServerError|FirebaseError|PostgrestError|SQLSTATE|stack trace|traceback|unexpected token|unexpected end of JSON|JSON\.parse|invalid JSON|node_modules|ECONN[A-Z]+|ETIMEDOUT|ENOTFOUND|JWT|service[_ -]?role|SUPABASE_SERVICE|API[_ -]?KEY|Bearer\s+|authorization header|column .+ does not exist|relation .+ does not exist|request failed \(\d+|server returned\s+[45]\d\d)\b|\/api\/|https?:\/\/|(?:auth|storage|firestore)\/[a-z-]+|[A-Za-z]:\\(?:Users|Windows)\\|(?:sk-|gsk_|AIza)[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{20,}\.|<[^>]+>|\b(?:at\s+\S+\s*\([^)]*:\d+:\d+\)|provider response|internal server configuration|database setup|not configured on the server|Gemini|Groq|OpenAI|Pxxl|Supabase)\b)/i;
 const genericPattern=/^(?:something went wrong(?:[.!]\s*please try again[.!]?)?|error|request failed|unknown error|an unexpected error(?: occurred)?)[.!]?$/i;
 function isOffline(){try{if(root.TexterAndroid&&typeof root.TexterAndroid.isNetworkOnline==='function'){const n=root.TexterAndroid.isNetworkOnline();if(typeof n==='boolean')return !n;}}catch{}return root.navigator?.onLine===false}
 function rawOf(value){return typeof value==='string'?value:String(value?.message||'')}
 function safeText(value,fallback=plainFallback){
  let text=rawOf(value).trim().replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ');
  if(!text||genericPattern.test(text)||technical.test(text))return fallback;
  return text.slice(0,420);
 }
 function boundedSeconds(value){const n=Number(value);return Number.isFinite(n)&&n>=1&&n<=86400?Math.ceil(n):null}
 function contextFor(path=''){
  const p=String(path);
  if(p.includes('/auth/email-code'))return 'verification';
  if(p.includes('/security')||p.includes('/pin'))return 'pin';
  if(p.includes('/auth')||p.includes('/user/profile'))return 'account';
  if(p.includes('/chat'))return 'chat';
  if(p.includes('/analysis')||p.includes('/reports')||p.includes('/documents'))return 'report';
  if(p.includes('/files')||p.includes('/folders'))return 'files';
  if(p.includes('/tasks')||p.includes('/projects'))return 'workspace';
  return 'general';
 }
 function offlineFor(context){return ({auth:'You’re offline. Reconnect to sign in.',verification:'You’re offline. Reconnect to verify or request a code.',account:'You’re offline. Reconnect to update your account.',pin:'You’re offline. Reconnect to verify or update your Security PIN.',chat:'You’re offline. Reconnect before requesting a reply.'})[context]||offlineText;}
 function networkFor(context){return ({auth:'The sign-in service could not be reached. Check your connection and try again.',verification:'The email verification service could not be reached. Reconnect and try again.'})[context]||connectionText;}
 function describe(error,opts={}){
  const raw=rawOf(error),code=String(error?.code||''),status=Number(error?.status||0),context=opts.context||'general',payload=error?.payload||{};
  const fallback=opts.fallback||({auth:'Sign-in could not be completed. Try again or use your original sign-in method.',verification:'Verification could not be completed. Retry or request a new code.',account:'Your account information could not be updated. Try again shortly.',pin:'The Security PIN action could not be completed. Try again.',chat:'Your reply could not be completed. Please try again.',report:'The report action could not be completed. Check your task and try again.',files:'The file action could not be completed. Please try again.'})[context]||plainFallback;
  if(code==='EMAIL_CODE_RATE_LIMITED'){
   const seconds=boundedSeconds(payload.retryAfterSeconds||payload.retry_after_seconds)||boundedSeconds(raw.match(/wait (\d+) seconds/i)?.[1]);
   return seconds?'Please wait '+seconds+' seconds before requesting another code.':'Please wait before requesting another verification code.';
  }
  if(code==='EMAIL_CODE_INVALID'){
   const remaining=Number(raw.match(/(\d+) attempts remain/i)?.[1]);
   return Number.isInteger(remaining)&&remaining>=1&&remaining<=5?'That code is incorrect. '+remaining+' attempt'+(remaining===1?'':'s')+' remain.':'That code is incorrect. Check the six digits and try again.';
  }
  if(code==='PIN_LOCKED'){
   const seconds=boundedSeconds(payload.retry_after||payload.retryAfterSeconds);
   return seconds?'Security PIN is locked. Try again in about '+Math.ceil(seconds/60)+' minute'+(seconds<=60?'':'s')+'.':codeMap.PIN_LOCKED;
  }
  if(code==='auth/network-request-failed'||code==='QOVARK_NETWORK'||code==='QOVARK_OFFLINE'||networkPattern.test(raw)||opts.network===true){
   return (opts.offline??isOffline())?offlineFor(context):networkFor(context);
  }
  if(Object.prototype.hasOwnProperty.call(codeMap,code))return codeMap[code];
  if((opts.offline??isOffline())&&(status>=500||genericPattern.test(raw)||!raw.trim()))return offlineFor(context);
  if(error?.name==='AbortError')return 'The request was interrupted. Please try again when ready.';
  if(status===401)return codeMap.AUTH_REQUIRED;
  if(status===403)return context==='auth'||context==='account'?'This account cannot access that action. Sign in using your original method or contact QOVARK support.':'This action is not available to your account.';
  if(status===404)return 'This item is no longer available. Refresh your workspace and try again.';
  if(status===409)return 'The saved information has changed. Refresh before trying again.';
  if(status===413)return 'This file or request is too large. Try a smaller attachment.';
  if(status===415)return 'This file format is not supported. Try a supported file type.';
  if(status===422||status===400)return context==='auth'||context==='verification'?'Check the information you entered and try again.':'Check the selected information and try again.';
  if(status===429)return 'Too many requests. Wait a little before trying again.';
  if(status===503||status===502||status===504)return context==='auth'?'The sign-in service is temporarily unavailable. Please try again shortly.':context==='verification'?'Email verification is temporarily unavailable. Please try again shortly.':context==='account'?'Account services are temporarily unavailable. Please try again shortly.':'QOVARK’s online service is temporarily unavailable. Try again shortly.';
  if(status>=500)return 'The online service could not complete this action. Please try again later.';
  // No raw provider/server response flows through this path. Local, authored
  // action messages remain useful, except when they contain technical details.
  if(opts.remote===true||code.startsWith('auth/'))return fallback;
  if(/Google sign-in was cancel(?:l)?ed/i.test(raw))return codeMap['auth/popup-closed-by-user'];
  if(/Google sign-in took too long/i.test(raw))return 'Google sign-in took too long. Try again when ready.';
  return safeText(raw,fallback);
 }
 function asError(error,opts={}){
  const clean=new Error(describe(error,opts));clean.code=error?.code||(opts.network?(opts.offline??isOffline()?'QOVARK_OFFLINE':'QOVARK_NETWORK'):undefined);clean.status=error?.status;clean.payload=error?.payload;return clean;
 }
 // One shared state across early boot and the authenticated workspace.
 let networkState=null;const recentNotices=new Map();
 function setConnectionState(state,doc=root.document){
  if(!doc)return;
  const el=doc.getElementById('qovarkConnectionStatus');if(!el)return;
  if(networkState===state&&el.hidden===(state==='online'))return;
  networkState=state;
  const text=state==='offline'?'Offline · cloud actions unavailable':state==='loading'?'Connecting to QOVARK…':state==='unavailable'?'Online features unavailable · reload to retry':'';
  if(el.textContent!==text)el.textContent=text;
  el.hidden=!text;
 }
 function notice(value,opts={}){
  const offline=opts.offline??isOffline(),raw=rawOf(value);
  const text=typeof value==='object'&&value!==null?describe(value,{...opts,offline}):safeText(raw,opts.fallback||plainFallback);
  if(offline&&(networkPattern.test(raw)||networkPattern.test(text)||genericPattern.test(raw)||text===plainFallback||/connecting|restoring|services to finish loading|check your connection|could not (?:refresh|sync|connect|load your account|load your security profile|check account verification)/i.test(text))){
   setConnectionState('offline',opts.doc);return null;
  }
  const now=opts.now??Date.now();
  const previous=recentNotices.get(text);if(previous!==undefined&&now-previous<6000)return null;
  recentNotices.set(text,now);if(recentNotices.size>40)recentNotices.delete(recentNotices.keys().next().value);return text;
 }
 function inline(node,error,opts={}){if(!node)return;node.textContent=describe(error,opts);node.classList.add('visible');node.setAttribute('role','alert');node.setAttribute('aria-live','polite');}
 const api=Object.freeze({describe,safeText,isOffline,contextFor,asError,notice,setConnectionState,inline,offlineText});
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 root.QovarkFeedback=api;
 root.addEventListener?.('offline',()=>setConnectionState('offline'));root.addEventListener?.('online',()=>setConnectionState(isOffline()?'offline':'online'));
 if(root.document?.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>{if(isOffline())setConnectionState('offline')},{once:true});
 else if(isOffline())setConnectionState('offline');
})(typeof globalThis!=='undefined'?globalThis:window);

