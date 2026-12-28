const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const x=require('../workspace-input-limits'),MiB=1024*1024;
const html=fs.readFileSync(path.join(__dirname,'../qovark-workspace.html'),'utf8');
test('normal and beta text boundaries preserve Unicode and byte budgets',()=>{
 assert.equal(x.chatTextIssue('a'.repeat(4000)),'');assert(x.chatTextIssue('a'.repeat(4001)));
 assert.equal(x.chatTextIssue('é'.repeat(500),true),'');assert(x.chatTextIssue('é'.repeat(501),true));
});
test('normal and beta files and Deep Analysis use exact byte ceilings',()=>{
 assert.equal(x.chatFileIssue({name:'a.pdf',type:'application/pdf',size:10*MiB}),'');
 assert(x.chatFileIssue({name:'a.pdf',type:'application/pdf',size:10*MiB+1}));
 assert(x.chatFileIssue({name:'a.png',type:'image/png',size:5*MiB+1}));
 assert.equal(x.chatFileIssue({name:'a.csv',type:'text/csv',size:4096},true),'');
 assert(x.chatFileIssue({name:'a.csv',type:'text/csv',size:4097},true));
 assert(x.betaTextIssue(new Uint8Array([255,254])));
 assert.equal(x.deepFileIssue([20,20,10].map(n=>({size:n*MiB}))),'');
 assert(x.deepFileIssue([20,20,11].map(n=>({size:n*MiB}))));
 assert(x.deepFileIssue(Array.from({length:6},()=>({size:1}))));
});
test('the real send entry checks preparation before acquiring locks, and selection checks before reading',()=>{
 const send=html.slice(html.indexOf('  async function sendMessage()'),html.indexOf('  userInput.addEventListener("input"',html.indexOf('  async function sendMessage()')));
 assert(send.indexOf('if(paintFastChatIntake())return;')<send.indexOf('activeFastChatSendLock = sendToken'));
 const stage=html.slice(html.indexOf('  async function stageFastChatFile('),html.indexOf('  globalFileInput?.addEventListener'));
 assert(stage.indexOf('limits.chatFileIssue(file,fastChatMetered())')<stage.indexOf('await fastChatFilePolicy()'));
 assert.match(stage,/if\(!prep.current\(\)\)return/);
 assert.match(stage,/await file.arrayBuffer\(\)/);
 assert.match(html,/actionBtn\.disabled=Boolean\(issue\)/);
 assert.match(html,/qovarkBetaUsage\?\.subscribe\(\(\)=>\{paintFastChatIntake\(\);syncFastChatHistoryActions\(\);\}\)/);
});
test('quiet composer keeps explicit validation and preparation while showing no character counter',()=>{
  const body=html.slice(html.indexOf('  function paintFastChatIntake()'),html.indexOf('  function updateActionButton()'));
  assert.doesNotMatch(html,/fastChatInputCount/);
  assert.match(body,/row\.hidden=!label/);
  assert.match(body,/Ready to send/);
  assert.match(body,/chatTextIssue/);
  assert.match(body,/actionBtn\.disabled=Boolean\(issue\)/);
  assert.doesNotMatch(body,/toLocaleString|One document up to/);
  const uploads=fs.readFileSync(path.join(__dirname,'../workspace-controls.js'),'utf8');
  assert.doesNotMatch(uploads,/Up to 5 files/);
  assert.match(uploads,/Preparing files…/);
  assert.match(uploads,/Ready to send/);
  assert.match(uploads,/state\("invalid",issue\)/);
});
test('replay is available only for latest eligible turn, not past messages or busy or missing file requests',()=>{
  const vm=require('node:vm');
  const source=html.slice(html.indexOf('  function fastChatRetryAllowed('),html.indexOf('  function syncFastChatHistoryActions('));
  const ctx={isTyping:false,activeFastChatSendLock:null,qovarkBetaUsage:{isMetered:()=>false},chatHistory:[{sender:'user',id:'u1',text:'one'},{sender:'ai',id:'a1',text:'reply'},{sender:'user',id:'u2',text:'two'},{sender:'ai',id:'a2',text:'reply'}]};
  vm.createContext(ctx);vm.runInContext(source,ctx);
  assert.equal(ctx.fastChatRetryAllowed('user','u1'),false);
  assert.equal(ctx.fastChatRetryAllowed('user','u2'),false);
  assert.equal(ctx.fastChatRetryAllowed('ai','a1'),false);
  assert.equal(ctx.fastChatRetryAllowed('ai','a2'),true);
  ctx.chatHistory.push({sender:'user',id:'u3',text:'pending'});
  assert.equal(ctx.fastChatRetryAllowed('user','u3'),true);
  assert.equal(ctx.fastChatRetryAllowed('ai','a2'),false);
  ctx.isTyping=true;assert.equal(ctx.fastChatRetryAllowed('user','u3'),false);
  ctx.isTyping=false;ctx.chatHistory.at(-1).text='📎 lost.csv';assert.equal(ctx.fastChatRetryAllowed('user','u3'),false);
  assert.match(html,/if\(!fastChatRetryAllowed\('user',messageId\)\)return/);
  assert.match(html,/if\(!fastChatRetryAllowed\("ai",message.dataset.messageId\)\)return/);
});
test('only user action bars collapse; AI response actions remain visible',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../workspace-input-limits.css'),'utf8');
  assert.match(css,/\.user-message > \.user-action-bar\{display:none!important\}/);
  assert.match(css,/\.user-message\.qv-message-actions-open > \.user-action-bar/);
  assert.match(css,/\.ai-message > \.ai-action-bar\{display:flex!important\}/);
  assert.doesNotMatch(css,/\.ai-message > \.ai-action-bar\{display:none/);
  assert.match(html,/target\.closest\("#chatArea \.user-message"\)/);
  assert.match(html,/toggleFastChatMessageActions\(message\)/);
  assert.match(html,/event.key==="Enter"\|\|event.key===" "/);
  assert.match(html,/event.key==="Escape"/);
});

test('assistant verification note keeps its original wording and shares the action footer',()=>{
  const build=html.slice(html.indexOf('  function buildAIActionBar('),html.indexOf('  const aiMessageMeta'));
  assert.match(build,/addQovarkAIPrinciple\(bar\)/);
  assert.doesNotMatch(html,/addQovarkAIPrinciple\((msgDiv|message|d)\)/);
  assert.match(html,/note\.textContent = "QOVARK supports your workflow\. Verification matters\."/);
  const css=fs.readFileSync(path.join(__dirname,'../workspace-input-limits.css'),'utf8');
  assert.match(css,/\.ai-action-bar > \.qovark-ai-principle\{[^}]*border:0!important/);
  assert.match(css,/\.ai-action-bar > \.qovark-ai-principle\{[^}]*flex:0 0 auto/);
  assert.match(build,/buttons\.className = "qv-response-actions"/);
  assert.match(css,/\.ai-action-bar\{[^}]*flex-direction:column!important/);
  assert.match(css,/\.ai-action-bar > \.qovark-ai-principle\{[^}]*margin:0!important/);
  assert.match(html,/target\.prepend\(createQovarkAIPrinciple\(\)\)/);
});

test('assistant is open, user bubble preserved, and action icons have no individual boxes',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../workspace-input-limits.css'),'utf8');
  assert.match(css,/\.message\.ai-message:not\(\.error-message\)\{[^}]*background:transparent!important;[^}]*border:0!important/);
  assert.doesNotMatch(css,/\.message\.user-message[^{]*\{[^}]*background:transparent!important/);
  assert.match(css,/:is\(\.user-action-bar,\.ai-action-bar\) button\{[^}]*background:transparent!important;[^}]*border:0!important/);
  assert.match(css,/\.message\.ai-message:not\(\.error-message\)\{[^}]*width:fit-content!important/);
  assert.match(css,/:has\(\.ai-table-region,\.ai-code-wrap,\.fast-export-card\)\{[^}]*width:100%!important/);
  assert.match(css,/\.message\.ai-message > \.ai-action-bar\{width:100%/);
});

test('feedback shows a toast on confirmed success and leaves no permanent status below the message',()=>{
  const vote=html.slice(html.indexOf('    } else if (button.dataset.aiAction === "like"'),html.indexOf('    } else if (button.dataset.aiAction === "retry"'));
  assert.match(vote,/await submitQovarkRating[\s\S]*?showToast\("Thank you for your feedback\."\)/);
  assert.doesNotMatch(vote,/message\.appendChild\(status\)|status\.textContent/);
  const panel=html.slice(html.indexOf('  function buildQovarkAIReasonPanel('),html.indexOf('  function buildAIActionBar('));
  assert.match(panel,/await submitQovarkRating[\s\S]*?panel\.remove\(\)[\s\S]*?showToast\("Thank you for your feedback\."\)/);
  const report=html.slice(html.indexOf('  function createQovarkReportRating('),html.indexOf('  function buildQovarkAIReasonPanel('));
  assert.match(report,/await submitQovarkRating[\s\S]*?showToast\("Thank you for your feedback\."\)/);
  assert.doesNotMatch(report,/status\.textContent|reasonStatus\.textContent/);
});
