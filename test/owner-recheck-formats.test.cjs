const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('multi-format selections depend on the backend capability, prior pilot remains TXT/CSV',()=>{
 assert.match(js,/pilotFormats=c\.multiFileFormats===true/);
 assert.match(js,/betaFormats=betaAI&&pilotFormats/);
 assert.match(js,/document\.accept=betaFormats\?\('\.txt,\.docx,\.pdf,\.xlsx'\+\(betaOcr\?',\.png,\.jpg,\.jpeg':''\)\):beta\?'\.txt'/);
 assert.match(js,/sources\.accept=betaFormats\?\('\.csv,\.txt,\.docx,\.pdf,\.xlsx'\+\(betaOcr\?',\.png,\.jpg,\.jpeg':''\)\):beta\?'\.csv'/);
 assert.match(js,/f\.size>256\*1024/);
 assert.match(js,/RECHECK_SEARCHABLE_PDF_REQUIRED/);
 assert.match(js,/RECHECK_FIXTURE_REQUIRED/);
});
test('native file locations are displayed, original line citations remain as fallback',()=>{
 assert.match(js,/f\.claim\.location\|\|/);
 assert.match(js,/ref\.location\|\|/);
 assert.match(js,/\+ref\.name\+/);
});
 test('OCR is negotiated only for the existing owner pilot and unreadable scans preserve credit',()=>{
 assert.match(js,/pilotOcr=pilotFormats&&c\.localOcr===true/);
 assert.match(js,/betaOcr=betaFormats&&pilotOcr/);
 assert.match(js,/RECHECK_OCR_UNREADABLE:[^,]+No credit reserved/);
 assert.match(js,/pilotFormats=false;pilotOcr=false/);
});
