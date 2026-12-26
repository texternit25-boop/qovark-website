const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('landing page uses local video, authentic pilot context and no legacy illustrative workspace',()=>{
 const html=read('index.html');
 assert.match(html,/<video[^>]*controls[^>]*playsinline[^>]*preload="none"[^>]*poster=/);
 assert.match(html,/workflow-walkthrough\.mp4/);
 assert.match(html,/Recorded inside QOVARK with sample inventory data/);
 assert.match(html,/The analysis was completed before recording/);
 assert.doesNotMatch(html,/class="qv-product-window"|class="qv-record-window"|expert.review/i);
 assert.doesNotMatch(html,/<video[^>]*\bautoplay\b/);
 assert.match(html,/id="pilot-note"/);
 assert.match(html,/availability|Availability/);
 assert.match(html,/44 SEC/);
 assert.match(html,/earlier, separate QOVARK pilot/);
 assert.match(html,/80 units in total/);
 for(const file of ['workflow-poster.webp','chat.webp','scope.webp','draft.webp','final.webp','recheck.webp','workflow-walkthrough.mp4']){
  assert.ok(fs.statSync(path.join(__dirname,'../assets/showcase',file)).size>0,file);
 }
});
test('gallery has five images, accessible controls, and opt-in slideshow respecting reduced motion',()=>{
 const html=read('index.html'),js=read('landing-showcase.js'),css=read('landing-showcase.css');
 assert.equal((html.match(/data-gallery-slide role=/g)||[]).length,5);
 assert.equal((html.match(/data-gallery-index=/g)||[]).length,5);
 assert.match(html,/aria-roledescription="carousel"/);
 assert.match(html,/aria-label="Previous screenshot"/);
 assert.match(html,/aria-label="Next screenshot"/);
 assert.match(js,/prefers-reduced-motion: reduce/);
 assert.match(js,/visibilitychange/);
 assert.match(js,/play\.addEventListener\('click'/);
 assert.match(css,/\.qv-gallery-slide\[hidden\]/);
 assert.match(css,/@media\(max-width:480px\)/);
});

test('Smart Recheck includes a separate real recording with transparent source details and opt-in playback',()=>{
 const html=read('index.html'),css=read('landing-showcase.css');
 assert.equal((html.match(/<video\b/g)||[]).length,2);
 assert.match(html,/id="recheck-demo"/);
 assert.match(html,/37 SEC · SAMPLE DATA/);
 assert.match(html,/recheck-walkthrough\.mp4/);
 assert.match(html,/recheck-poster\.webp/);
 assert.match(html,/original document findings remain unchanged/);
 assert.match(html,/two pages read, one matching passage and one search used/);
 assert.match(html,/workflow-walkthrough\.mp4/);
 assert.doesNotMatch(html,/<video[^>]*\bautoplay\b/);
 assert.equal((html.match(/<video[^>]*preload="none"/g)||[]).length,2);
 assert.match(css,/\.qv-recheck-layout/);
 for (const file of ['recheck-walkthrough.mp4','recheck-poster.webp']) assert.ok(fs.statSync(path.join(__dirname,'../assets/showcase',file)).size>0,file);
});

test('recording players provide optional accessible play buttons and native fallback',()=>{
 const html=read('index.html'),js=read('landing-showcase.js');
 assert.equal((html.match(/class="qv-demo-play"/g)||[]).length,2);
 assert.match(html,/aria-label="Play task walkthrough" hidden/);
 assert.match(html,/aria-label="Play Smart Recheck walkthrough" hidden/);
 assert.match(js,/await video\.play\(\)/);
 assert.match(js,/video\.controls = true/);
});
