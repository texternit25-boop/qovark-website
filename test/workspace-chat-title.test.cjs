const {test}=require('node:test'),assert=require('node:assert/strict');
const q=require('../workspace-chat-title.js');
const c=message=>({sender_role:'client',message});const user=text=>({sender:'user',text});const assistant=message=>({sender_role:'ai',message});
test('real backend sender role, legacy roles, and greeting-only turns',()=>{
 assert.equal(q.derive([c('Hey 😂'),assistant('How can I help?'),c('Good morning! Can you explain photosynthesis?')]),'Photosynthesis overview');
 assert.equal(q.derive([{sender_role:'user',message:'  Inventory\nreport [image attached] '}]),'Inventory report');
 assert.equal(q.derive([assistant('Never use an assistant answer as the title'),c('hi!'),user('okay')]),null);
 assert.equal(q.derive([user('help me'),user('Could you compare Gemini and Qwen for Fast Chat?')]),'Compare Gemini and Qwen for Fast Chat');
});
test('intent-focused, bounded titles preserve topic and avoid cutting words',()=>{
 assert.equal(q.derive([c('How do I restore the Android keyboard workflow?')]),'How to restore the Android keyboard workflow');
 assert.equal(q.derive([c('Please write a report on inventory discrepancies.')]),'Report: inventory discrepancies');
 assert.equal(q.derive([c('What is molecular biology?')]),'Molecular biology overview');
 const long=q.derive([c('Please compare the effectiveness of different document analysis approaches across many industries and report generation workflows')]);
 assert(Array.from(long).length<=60);assert(long.split(/\s+/).length<=8);assert(!/\b(?:the|for|of|and|in|to)$/i.test(long));
 assert.equal(q.derive([c('你好，如何学习数学')]),'你好，如何学习数学');
 assert.equal(q.derive([c('Tafadhali nieleze jinsi ya kuhesabu')]),'Nieleze jinsi ya kuhesabu');
});
test('attachment and link placeholders improve once the user states a topic',()=>{
 assert.equal(q.derive([c('Please inspect the attached file [file attached: PRIVATE-REPORT.docx]')]),'Document review');
 assert.equal(q.derive([user('📎 private_data.csv')]),'Document review');
 assert.equal(q.derive([c('[image attached]')]),'Image discussion');
 assert.equal(q.derive([c('https://example.com/long/path?secret=abc')]),'Link discussion');
 assert.equal(q.derive([c('[file attached: PRIVATE-REPORT.docx]'),assistant('What would you like to know?'),c('Summarize inventory discrepancies')]),'Summary: inventory discrepancies');
 assert.equal(q.isProvisional('Hey 😂'),true);assert.equal(q.isProvisional('Document review'),true);assert.equal(q.isProvisional('Sales inventory'),false);
 assert.equal(q.cleanSaved('My established title'),'My established title');
});
test('only explicit user content contributes; no copied secret values, raw code, URLs or filenames',()=>{
 const title=q.derive([c('Can you debug this error?\n\n```js\nconst key="abcdef0123456789abcdef0123456789";\n```')]);
 assert.equal(title,'Debug this error');
 assert.doesNotMatch(q.derive([c('Review contact email person@example.com')]),/person@example/);
 assert.doesNotMatch(q.derive([c('Review this link https://example.org/private?key=secret')]),/https:|secret/);
 assert.doesNotMatch(q.derive([c('Check attached data [file attached: payroll_december.xlsx]')]),/payroll/);
});
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../qovark-workspace.html'),'utf8');
test('history merges preserve meaningful saved titles and prefer older meaningful pages over greetings',()=>{
 const ctx={window:{QovarkChatTitle:q}};vm.createContext(ctx);
 vm.runInContext(html.slice(html.indexOf('  function deriveChatTitle('),html.indexOf('  function persistFastChat()')),ctx);
 assert.equal(ctx.deriveChatTitle([user('hi'),user('Please explain photosynthesis')]),'Photosynthesis overview');
 assert.equal(ctx.qovarkChooseHistoryTitle({title:'Useful topic'},{title:'New conversation'}).title,'Useful topic');
 assert.equal(ctx.qovarkChooseHistoryTitle({title:'Later topic'},{title:'Earlier actual topic'}).title,'Earlier actual topic');
 assert.equal(ctx.qovarkChooseHistoryTitle({title:'Saved title',titleUpdatedAt:'2026-01-01'},{title:'Other candidate'}).title,'Saved title');
 assert.equal(ctx.qovarkChooseHistoryTitle({title:'Document review',titleUpdatedAt:'2026-01-01'},{title:'Inventory review'}).title,'Inventory review');
 assert.doesNotMatch(html,/qovarkHistoryTitleRefreshTimer|waitingForTitles/);
});
