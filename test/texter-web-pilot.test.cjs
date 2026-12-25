'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('public web evidence is a separate opt-in card, never an automatic upload or model request',()=>{
 assert.match(src,/class="tx-web-pilot" hidden/);
 assert.match(src,/if\(!uid\|\|api.available===false\|\|api.allowed\?\.\(\)===false\)\{clearWeb\(\);return;\}/);
 assert.match(src,/if\(!validWeb\(n,uid\)\|\|!box.checked\|\|webBusy\)return/);
 assert.match(src,/submitWeb\(\{fixture:'earth-moon',confirmPublicSearch:true,confirmPublicExtract:true\}/);
 assert.match(src,/No private workspace data is sent/);
 assert.match(src,/\!s\?\.available\&\&\!s\?\.state/);
 assert.match(src,/link.target='_blank';link.rel='noopener noreferrer'/);
});
test('owner status results are cleared when account changes or PIN is locked',()=>{
 assert.match(src,/if\(webOwner\&\&\(webOwner!==api.uid\(\)\|\|api.allowed\?\.\(\)===false\)\)clearWeb\(\)/);
 assert.match(src,/webEpoch===n\&\&webOwner===uid\&\&api.uid\(\)===uid/);
 assert.match(src,/reset\(\)\{close\(\);clearWeb\(\)/);
});

test('separate cited-source option shows public link and never triggers search or Extract',()=>{
 assert.match(src,/const citedHref=publicSourceUrl\(s.citedUrl\)/);
 assert.match(src,/submitWeb\(\{fixture:'earth-moon',confirmPublicSource:true\}/);
 assert.match(src,/No search or extraction service needed/);
 assert.match(src,/s.searchAvailable===false/);
 assert.match(src,/Original page opened through an approved redirect/);
 assert.match(src,/Matches the same explicit relationship in different wording/);
});
