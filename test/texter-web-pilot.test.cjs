'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('legacy web evidence is a read-only history, not an independent search control',()=>{
 assert.match(src,/class="tx-web-pilot" hidden/);
 assert.match(src,/if\(!uid\|\|api.available===false\|\|api.allowed\?\.\(\)===false\)\{clearWeb\(\);return;\}/);
 assert.match(src,/webPanel.hidden=!s\?\.state/);
 assert.doesNotMatch(src,/submitWeb\(\{fixture:'earth-moon'/);
 assert.doesNotMatch(src,/api.request\(webPath,\{method:'POST'/);
 assert.match(src,/link.target='_blank';link.rel='noopener noreferrer'/);
});
test('owner status results are cleared when account changes or PIN is locked',()=>{
 assert.match(src,/if\(webOwner\&\&\(webOwner!==api.uid\(\)\|\|api.allowed\?\.\(\)===false\)\)clearWeb\(\)/);
 assert.match(src,/webEpoch===n\&\&webOwner===uid\&\&api.uid\(\)===uid/);
 assert.match(src,/reset\(\)\{close\(\);clearWeb\(\)/);
});

test('previous public source receipts preserve trusted source links and retrieval provenance',()=>{
 assert.match(src,/publicSourceUrl\(raw\)/);
 assert.match(src,/Original page opened through an approved redirect/);
 assert.match(src,/Matches the same explicit relationship in different wording/);
 assert.match(src,/if\(s.result\)\{\s*webResult\(webPanel,s\)/);
});
test('web review advances only on server state or a saved receipt; progress poll never repeats POST',()=>{
 assert.match(src,/phase=p.phase/);
 assert.match(src,/fresh\?\.state==='running'\)paintWeb\(fresh,n,uid\)/);
 assert.match(src,/const fresh=await api.request\(webPath\)/);
 assert.match(src,/version===webPollVersion/);
 assert.match(src,/\+\+webEpoch;stopWebPolling\(\)/);
 assert.match(src,/if\(quantity\(r.extractions\)\)/);
 assert.match(src,/Pages examined/);
 assert.match(src,/No matching source statement was established. This does not mean the claim is false/);
 assert.match(src,/open original source/i);
});
