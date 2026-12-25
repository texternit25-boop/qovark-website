const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../texter.js'),'utf8');
test('multi-format selections depend on the backend capability, prior pilot remains TXT/CSV',()=>{
 assert.match(js,/pilotFormats=c\.multiFileFormats===true/);
 assert.match(js,/betaFormats=betaAI&&pilotFormats/);
 assert.match(js,/document\.accept=betaFormats\?'\.txt,\.docx,\.pdf,\.xlsx':beta\?'\.txt'/);
 assert.match(js,/sources\.accept=betaFormats\?'\.csv,\.txt,\.docx,\.pdf,\.xlsx':beta\?'\.csv'/);
 assert.match(js,/f\.size>256\*1024/);
 assert.match(js,/RECHECK_SEARCHABLE_PDF_REQUIRED/);
 assert.match(js,/RECHECK_FIXTURE_REQUIRED/);
});
test('native file locations are displayed, original line citations remain as fallback',()=>{
 assert.match(js,/f\.claim\.location\|\|/);
 assert.match(js,/ref\.location\|\|/);
 assert.match(js,/\+ref\.name\+/);
});