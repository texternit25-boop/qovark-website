'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createHandoffs}=require('../texter-workspace-intent'),limits=require('../workspace-input-limits');
const html=fs.readFileSync(path.join(__dirname,'../qovark-workspace.html'),'utf8');
const start=html.indexOf('  async function sendMessage() {'),end=html.indexOf('  userInput.addEventListener("input"',start);
assert(start>=0&&end>start);
const source=html.slice(start,end);
async function harness({blocked=false,fail=false}={}){
 const owner='fixture-owner',chatId='chat_'+'a'.repeat(32),request='Compare  sales\nwith expenses for 2026.',file={name:'sales.csv',type:'text/csv',size:20};
 let c={owner,chatId,selection:1,task:{id:'t1',revision:1,stage:'chat'},history:'0:hash',attachment:{revision:1,label:file.name,size:file.size,kind:'file'},draft:'',view:'chat',limitVersion:'standard',allowed:true};
 const binding=()=>JSON.stringify([c.owner,c.chatId,c.selection,c.task,c.history,c.attachment,c.limitVersion]);
 const ledger=createHandoffs({read:()=>structuredClone(c),uuid:()=>('fixture-routed-0000001'),stage:async({request,current})=>{if(!current())return{ok:false};c.draft=request;return{ok:true,owner,chatId,sendBinding:binding()}}});
 const offer=ledger.offer(request,'en');assert((await ledger.confirm(offer.record.id,true)).ok);
 let calls=[],toasts=[],quotaOpened=0,errorShown=0,release;
 const ctx=vm.createContext({
  auth:{currentUser:{uid:owner}},activeFastChatId:chatId,activeFastChatSendToken:0,activeFastChatSendLock:null,
  activeTexterDraft:{id:offer.record.id,request,owner,chatId,sendBinding:binding(),attempted:false},texterHandoffs:ledger,
  readTexterFastChatContext:()=>structuredClone(c),texterSendBinding:binding,taskSidebar:{refreshAssistantChatBinding:async()=>true},
  isTyping:false,editingUserMessageId:null,chatHistory:[],pendingAttachment:null,pendingFastChatFile:file,preparedChatPolicy:null,
  userInput:{value:request,style:{}},actionBtn:{disabled:false},window:{QovarkInputLimits:limits,QovarkFeedback:{setConnectionState(){}}},
  qovarkIsOnline:()=>true,paintFastChatIntake:()=>'',qovarkBetaUsage:{blocked:()=>blocked,isMetered:()=>false,open:()=>quotaOpened++},fastChatMetered:()=>false,
  showToast:s=>toasts.push(s),createQovarkClientRequestId:()=>{throw Error('routed send must use retained id')},
  syncFastChatHistoryActions(){},isSpeaking:false,speechStartPending:false,updateActionButton(){},stopSpeechPlayback(){},
  chatImageCache:new Map(),clearAttachment(){ctx.pendingFastChatFile=null;},addMessage(text,sender){ctx.chatHistory.push({text,sender,id:'saved-user'});},
  shouldStreamFastChat:()=>false,shouldRecommendDeepAnalysis:()=>false,showConnectionError:()=>errorShown++,
  async getAIResponse(message,image,id,delta,attached,stream,routed){calls.push({message,image,id,attached,stream,routed});return new Promise(resolve=>release=()=>resolve(fail?null:'Fictional result'));},
  addMessageWithTyping:async()=>({}),refreshCurrentFastChatFromSupabase:async()=>{},qovarkFastChatRenderPending:false,qovarkPendingSharedChatId:null,
  setTimeout,clearTimeout,feedbackMessage:()=> 'Fixture failed'
 });
 vm.runInContext(source+'\nglobalThis.send=sendMessage;',ctx);
 return {ctx,request,file,offer,calls,toasts,quota:()=>quotaOpened,error:()=>errorShown,finish:()=>release(),mutate:p=>Object.assign(c,p)};
}
test('actual native sendMessage holds lock, uses original prompt and selected file with stable ID; double-tap never dispatches twice',async()=>{
 const h=await harness(),p=h.ctx.send();await h.ctx.send();await new Promise(setImmediate);assert.equal(h.calls.length,1);await h.ctx.send();assert.equal(h.calls.length,1);
 assert.deepEqual(h.calls[0],{message:h.request,image:null,id:h.offer.record.id,attached:h.file,stream:false,routed:true});
 h.finish();await p;assert.equal(h.ctx.activeFastChatSendLock,null);
 h.ctx.userInput.value=h.request;await h.ctx.send();assert.equal(h.calls.length,1);assert.match(h.toasts.at(-1),/already sent|already submitted|no longer current/);
});
test('actual native Send enforces quota before handoff claim or user history, and stale context never dispatches',async()=>{
 const blocked=await harness({blocked:true});await blocked.ctx.send();assert.equal(blocked.quota(),1);assert.equal(blocked.calls.length,0);assert.equal(blocked.ctx.chatHistory.length,0);assert.equal(blocked.ctx.activeTexterDraft.attempted,false);
 const stale=await harness();stale.ctx.taskSidebar.refreshAssistantChatBinding=async()=>{stale.mutate({task:{id:'t1',revision:2,stage:'scope'}});return true;};await stale.ctx.send();assert.equal(stale.calls.length,0);assert.match(stale.toasts.at(-1),/context changed/);
});
test('ambiguous failed response is not automatically retried; same handoff cannot claim new dispatch',async()=>{
 const h=await harness({fail:true}),p=h.ctx.send();await new Promise(setImmediate);h.finish();await p;assert.equal(h.error(),1);assert.equal(h.calls.length,1);
 h.ctx.userInput.value=h.request;await h.ctx.send();assert.equal(h.calls.length,1);
 assert.match(html,/!routedHandoff && !meteredBeta && useStreaming && providerBusy/);assert.match(html,/const canUseStaticBackup = !routedHandoff/);
});
