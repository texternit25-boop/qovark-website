const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'..'), html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8'),css=fs.readFileSync(path.join(root,'workspace-welcome-viewport.css'),'utf8');
const body=html.slice(html.indexOf('  function welcomeGuideActive(){'),html.indexOf('  const scrollToBottomBtn',html.indexOf('  function welcomeGuideActive(){')));
function harness({user=null,guide=true,existing=false,pinRequired=false,profile=true}={}){
 let count=Number(existing),nav=0,clicks=[],pin,authPrompt=0;
 const app={hasAttribute:()=>guide,setAttribute:()=>guide=true,removeAttribute:()=>guide=false};
 const ctx={auth:{currentUser:user},chatContainer:{querySelector:()=>count?{remove:()=>count=0}:null,prepend:()=>count++,scrollTop:99,addEventListener(){}},
  document:{getElementById:id=>id==='appContent'?app:id==='qovarkGuestWelcomeTemplate'?{content:{cloneNode:()=>({})}}:id==='dwBackBtn'?{click:()=>nav++}:null,querySelector:selector=>({click:()=>clicks.push(selector)})},
  requireSignedIn:()=>{if(!ctx.auth.currentUser?.emailVerified){authPrompt++;return false;}return true;},organizerLocked:()=>false,texterProfile:profile?{}:null,texterSecurityScopes:{deepWork:pinRequired},texterSecurityPin:null,requestPinAccess:opts=>pin=opts.onSuccess,showToast(){},updateScrollBottomButton(){},closeAllOverlays(){},setQovarkSettingsReturnPending(){},setSettingsPanelOpen(){},setHistoryOpen(){},taskSidebar:{openWelcomeList:mode=>{clicks.push(mode);return true;},exitContext(){}}};
 vm.createContext(ctx);vm.runInContext(body,ctx);return {ctx,count:()=>count,nav:()=>nav,guide:()=>guide,clicks,authPrompt:()=>authPrompt,pin:()=>pin};
}
test('the welcome is present on a fresh guest or authenticated entry, with no duplicates; leaving it reveals the chat',()=>{
 for(const user of [null,{uid:'known',emailVerified:true}]){
   const h=harness({user});h.ctx.restoreGuestWelcome();h.ctx.restoreGuestWelcome();assert.equal(h.count(),1);h.ctx.leaveWelcomeGuide();assert.equal(h.guide(),false);assert.equal(h.count(),0);h.ctx.restoreGuestWelcome();assert.equal(h.count(),0);
 }
});
test('logout returns to the guide; a signed-in identity cannot use the guest logout transition',()=>{
 const h=harness({guide:false});h.ctx.returnToGuestFastChat(true);assert.equal(h.count(),1);assert.equal(h.nav(),1);assert.equal(h.ctx.chatContainer.scrollTop,0);
 const signed=harness({user:{uid:'known'},guide:false});signed.ctx.returnToGuestFastChat(true);assert.equal(signed.count(),0);assert.equal(signed.nav(),0);
});
test('guide cards route to guarded existing workspace lists, never to a mutation or guest data',()=>{
 const guest=harness();guest.ctx.openWelcomeDestination('tasks');assert.equal(guest.authPrompt(),1);assert.equal(guest.clicks.length,0);
 const user={uid:'known',emailVerified:true}, signed=harness({user});for(const mode of ['conversations','tasks','projects'])signed.ctx.openWelcomeDestination(mode);
 assert.deepEqual(signed.clicks,['conversations','tasks','projects']);
 signed.ctx.openWelcomeDestination('unknown');assert.equal(signed.clicks.length,3);
 const p=harness({user,pinRequired:true});p.ctx.openWelcomeDestination('projects');assert.equal(p.clicks.length,0);p.pin()();assert.equal(p.clicks.length,1);p.ctx.auth.currentUser={uid:'different'};p.pin()();assert.equal(p.clicks.length,1);
});
test('initial and auth lifecycle retain guide, explicit conversation selection reveals composer, and static brand stays intact',()=>{
 assert.match(html,/<div class="app" id="appContent" data-qv-guide>/);
 assert.match(html,/<template id="qovarkGuestWelcomeTemplate">[\s\S]*?id="welcomeCard"[\s\S]*?<\/template>/);
 for(const mode of ['conversations','tasks','projects'])assert.equal((html.match(new RegExp('data-welcome-destination="'+mode+'"','g'))||[]).length,2);
 assert.match(html,/function renderChatMessagesIntoMainFeed\(\) \{\s*chatContainer\.replaceChildren\(\);\s*restoreGuestWelcome\(\)/);
 assert.match(html,/clearAccountScopedWorkspace\(\{ identityChanged \}\);\s*showWelcomeGuide\(\);\s*activateFastChatIdentity/);
 assert.match(html,/leaveWelcomeGuide\(\);\s*renderChatMessagesIntoMainFeed\(\);\s*saveLocalFastChatFor\(uid\)/);
 assert.match(html,/leaveWelcomeGuide\(\);\s*chatHistory = \[\]; latestAIText = ""; chatContainer\.replaceChildren\(\)/);
 assert.match(css,/\[data-qv-guide\] > #inputArea,[\s\S]*?display:none!important/);
 assert.match(css,/\.s-ring\{[^}]*animation:none!important/);
 assert.match(css,/\.s-ring::before\{[^}]*border-radius:50%/);
 assert.match(css,/\[data-qv-welcome-visible\] \.bottom-nav\{height:calc\(62px/);
});
