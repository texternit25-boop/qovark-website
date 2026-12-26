const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8');
const css=fs.readFileSync(path.join(root,'workspace-security.css'),'utf8');
const slice=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const core=slice('  function refreshSecuritySummary()','  async function requestAppResumeUnlock(');
const native=slice('  const BIOMETRIC_UNLOCK_KEY','  let pendingQovarkBiometricResolve');
const refresh=slice('  function refreshBiometricUnlockControl()','  biometricUnlockToggle?.addEventListener');
const defaultScopes=source.match(/const defaultSecurityScopes = \{[^;]+;/)[0];
const fixture=`<script>
const auth={currentUser:{uid:'fictional-account'}};
${defaultScopes}
let texterSecurityScopes={...defaultSecurityScopes,reports:true},texterProfile={has_pin:true},texterSecurityPin='fictional';
let pendingOnboardingScopes=null,savingSecurityScopes=false,pinScopeChooserFromOnboarding=false;
let calls=0,fail=false;
const hasConfiguredSecurityPin=()=>texterProfile.has_pin,securityScopesCacheKey=uid=>'scopes:'+uid;
const writeCachedProfile=()=>{},clearOrganizerStorage=()=>{},showToast=message=>window.lastToast=message;
async function pxxlRequest(path,opts){calls++;await new Promise(r=>setTimeout(r,80));if(fail)throw Error('Offline. Protection not saved.');return {profile:{has_pin:true,security_scopes:JSON.parse(opts.body).security_scopes}};}
const appLockToggle=document.getElementById('appLockToggle'),biometricUnlockToggle=document.getElementById('biometricUnlockToggle'),biometricUnlockStatus=document.getElementById('biometricUnlockStatus');
const qovarkNativeBiometricAvailable=()=>false;
localStorage.setItem('texter_app_lock_enabled','true');localStorage.setItem('texter_app_was_backgrounded','true');
${native}
${refresh}
${core}
document.getElementById('appContent').style.display='block';document.getElementById('qovarkSignInMethodsStatus').textContent='Google is connected. You can add another sign-in method below.';
document.getElementById('securityOverlay').classList.add('active');
document.getElementById('openSecurityScopesBtn').onclick=()=>openSecurityScopesModal();
refreshSecuritySummary();
window.fixture={get calls(){return calls},set fail(v){fail=v},get scopes(){return texterSecurityScopes},get pending(){return pendingOnboardingScopes},get locked(){return qovarkAppLockEnabled()},onboard(){pinScopeChooserFromOnboarding=true;openSecurityScopesModal({onboarding:true})}};
</script>`;
const html=source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'').replace('</body>',fixture+'</body>');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage();await page.route(/^https?:\/\//,r=>{
 const url=new URL(r.request().url());
 if(url.hostname!=='fictional.qovark.test')return r.abort();
 if(url.pathname.endsWith('.css')) {
  const file=path.basename(url.pathname);
  if(file==='workspace-security.css')return r.fulfill({status:200,contentType:'text/css',body:css});
  const existing=path.resolve(root,'../../texter-model-understanding-web',file);
  return fs.existsSync(existing)?r.fulfill({status:200,contentType:'text/css',body:fs.readFileSync(existing)}):r.abort();
 }
 if(url.pathname.endsWith('.png')||url.pathname.endsWith('.webp')){const file=path.resolve(root,'../../texter-model-understanding-web',path.basename(url.pathname));return fs.existsSync(file)?r.fulfill({status:200,path:file}):r.abort();}
 return r.fulfill({status:200,contentType:'text/html',body:html});
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [width,height] of [[320,570],[390,740],[768,600],[1280,800],[1420,700],[1920,940]]){
  await page.setViewportSize({width,height});await page.goto('https://fictional.qovark.test/');
  await page.waitForFunction(()=>!!window.fixture);
  assert.equal(await page.locator('#qvSecurityNativeDeviceSection').isVisible(),false);
  assert.equal(await page.evaluate(()=>fixture.locked),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('texter_app_lock_enabled')),null);
  assert.equal(await page.locator('#qvSecurityPinBadge').innerText(),'PIN configured');
  assert.equal(await page.locator('#qvSecurityScopeCount').innerText(),'1 of 7 protected');
  // Actual panel keeps both width and the last action accessible.
  const panel=page.locator('#securityOverlay .security-overlay-panel'); const box=await panel.boundingBox();
  const overlay=await page.locator('#securityOverlay').boundingBox();
  const heading=page.locator('.qv-security-heading'),headBefore=await heading.boundingBox();
  assert(box.x>=-1 && box.x+box.width<=width+1,JSON.stringify({width,box}));
  assert(Math.abs(overlay.x)<1&&Math.abs(overlay.y)<1&&Math.abs(overlay.width-width)<2&&Math.abs(overlay.height-height)<2,JSON.stringify(overlay));
  assert(Math.abs(headBefore.y)<1,'Header must begin at the top of the full-page overlay');
  const fits = await page.locator('#qovarkSignInMethodsCard').evaluate(el=>el.lastElementChild.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1);
  assert(fits,'Sign-in card content must not overflow');
  if(width===390)await page.screenshot({path:path.join(root,'security-phone-preview.png')});
  if(width===1280){await page.evaluate(()=>document.body.classList.add('dark-theme'));await page.screenshot({path:path.join(root,'security-desktop-preview.png')});}
  await page.locator('#qvPrivacySharedLinksBtn').scrollIntoViewIfNeeded();
  assert(await page.locator('#qvPrivacySharedLinksBtn').isVisible());
  const headAfter=await heading.boundingBox();assert(Math.abs(headAfter.y-headBefore.y)<1,'Header moved when body scrolled');
  const back=await page.locator('#securityBackBtn').boundingBox();assert(back.y>=0&&back.y+back.height<=headAfter.height+1);
  await page.locator('#openSecurityScopesBtn').click();
  assert(await page.locator('#securityScopesModal').isVisible());
  const modal=await page.locator('.qv-security-chooser').boundingBox();
  assert(modal.x>=-1&&modal.x+modal.width<=width+1&&modal.y>=-1&&modal.y+modal.height<=height+1,JSON.stringify({width,height,modal}));
  assert.equal(await page.locator('[data-security-scope]').count(),7);
  await page.locator('[data-security-scope=sharing]').check();
  if(width===390)await page.screenshot({path:path.join(root,'protected-areas-preview.png')});
  await page.evaluate(()=>fixture.fail=true);await page.locator('#saveSecurityScopesBtn').click();
  await page.waitForFunction(()=>document.getElementById('securityScopesStatus').textContent.includes('Offline'));
  assert.equal(await page.evaluate(()=>fixture.scopes.sharing),false);
  assert(await page.locator('#securityScopesModal').isVisible());
  
  await page.evaluate(()=>fixture.fail=false);await page.locator('#saveSecurityScopesBtn').click();
  await page.waitForFunction(()=>!document.getElementById('securityScopesModal').classList.contains('active'));
  assert.equal(await page.evaluate(()=>fixture.scopes.sharing),true);assert.equal(await page.locator('#qvSecurityScopeCount').innerText(),'2 of 7 protected');
  await page.evaluate(()=>fixture.onboard());
  await page.locator('[data-security-scope=alerts]').check();let before=await page.evaluate(()=>fixture.calls);
  await page.locator('#saveSecurityScopesBtn').click();
  assert.equal(await page.evaluate(()=>fixture.calls),before);assert.equal(await page.evaluate(()=>fixture.pending.alerts),true);assert.equal(await page.evaluate(()=>fixture.scopes.alerts),false);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: desktop/tablet/phone security panel and chooser; browser lock removed; confirmed scope save; failed save unchanged; onboarding stages locally only.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
