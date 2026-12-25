'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {citedLinks}=require('../texter.js');
const fs=require('fs');
test('links retain HTTPS destination, remove sentence punctuation, deduplicate and limit',()=>{
 const links=citedLinks('See https://www.example.org/report?year=2026. Also https://www.example.org/report?year=2026.');
 assert.deepEqual(links,[{href:'https://www.example.org/report?year=2026',host:'www.example.org'}]);
 assert.equal(citedLinks([1,2,3,4,5].map(i=>'https://www.example.org/'+i).join(' ')).length,4);
});
test('untrusted links cannot navigate using an executable scheme or embedded credentials',()=>{
 assert.deepEqual(citedLinks('javascript:alert(1) http://example.org https://secret@example.org https://127.0.0.1 https://db.internal https://example.org:8443 https://localhost'),[]);
});
test('website separates cited links from source proof and does not claim web retrieval',()=>{
 const src=fs.readFileSync(require.resolve('../texter.js'),'utf8');
 assert.match(src,/Links cited in supplied text · not retrieved or verified/);
 assert.match(src,/a\.target='_blank';a\.rel='noopener noreferrer'/);
 assert.match(src,/Web evidence needed · not searched/);
 assert.match(src,/Public web review is restricted/);
 assert.match(src,/setWebModeStatus\('Restricted'\)/);
 assert.doesNotMatch(src,/Simulating evidence research/);
});
