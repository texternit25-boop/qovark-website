'use strict';const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{ADDRESS,emailLinks}=require('../contact');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('contact page offers browser compose, email app and manual fallback without sending',()=>{
 const h=read('contact.html');assert.match(h,/value="contact@qovark\.com" readonly/);
 assert.match(h,/id="qvCopyContact"/);assert.match(h,/id="qvContactGmail"/);assert.match(h,/id="qvContactOutlook"/);assert.match(h,/id="qvContactMail"/);
 const e=emailLinks('account-deletion');assert.equal(new URL(e.gmail).searchParams.get('to'),ADDRESS);assert.equal(new URL(e.gmail).searchParams.get('su'),'QOVARK account deletion request');assert.match(e.mail,/^mailto:contact@qovark\.com\?subject=/);
 assert.equal(new URL(emailLinks('mailto:attacker@example.invalid').gmail).searchParams.get('to'),ADDRESS);
 assert.equal(new URL(emailLinks('__proto__').outlook).searchParams.get('subject'),'QOVARK support');
 assert.match(read('index.html'),/href="\/contact\.html">Contact &amp; feedback/);
 assert.match(read('qovark-workspace.html'),/href="\.\/contact\.html" target="_blank" rel="noopener">contact@qovark\.com/);
});
