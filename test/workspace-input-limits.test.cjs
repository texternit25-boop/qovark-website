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
 assert.match(html,/qovarkBetaUsage\?\.subscribe\(\(\)=>paintFastChatIntake\(\)\)/);
});
