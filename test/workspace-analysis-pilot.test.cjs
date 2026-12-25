const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const source=fs.readFileSync(require.resolve('../task-analysis.js'),'utf8');
function setup(processing,response){
 let uid='owner',posts=[],opened=[],fail=false;
 const node=()=>({hidden:false,disabled:false,required:false,checked:false,textContent:'',children:[],
  classList:{remove(){}},append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},
  get lastElementChild(){return this.children.at(-1)},remove(){},focus(){}});
 const page=node(),pane=node(),form=node(),submit=node(),confirmation=node(),status=node(),dl=node(),list=node(),back=node(),legend=node(),label=node();
 const input=node();input.parentElement=node();input.files=[];
 const credit=node();form.elements={files:input,credit};form.reset=()=>{credit.checked=false};
 confirmation.querySelector=(selector)=>selector==='legend'?legend:label;
 form.querySelector=s=>s==='[type=submit]'?submit:s==='fieldset'?confirmation:status;
 pane.querySelector=s=>s==='form'?form:s==='[data-back]'?back:s==='dl'?dl:list;
 class Data{constructor(){this.items=new Map()}delete(k){this.items.delete(k)}set(k,v){this.items.set(k,v)}get(k){return this.items.get(k)}}
 const window={mountWorkspaceUpload:()=>()=>{},dispatchEvent(){}};
 vm.runInNewContext(source,{window,document:{getElementById:()=>page,createElement:s=>s==='div'?pane:node()},
  crypto:{randomUUID},FormData:Data,Event:class{}});
 const api={processing,uid:()=>uid,back(){},open:cb=>cb(),pages:(t,a)=>opened.push(a),
   async request(url,opts){if(!opts)return {...response,files:['dummy.csv']};
     posts.push(opts.body);if(fail)throw Error('network unavailable');return{analysis:{document_id:'doc'}};}};
 const app=window.mountTaskAnalysis(api);
 return {app,submit,status,input,credit,confirmation,legend,label,posts,opened,
   setUid:u=>uid=u,setFail:v=>fail=v,form,
   open:()=>app.open({id:'task',category:'Other',scope_brief:{objective:'Check',files:''}}),
   click:()=>form.onsubmit({preventDefault(){}})};
}
test('public production task shows locked disabled action and never posts without owner authorization',async()=>{
 const c=setup(false,{processingAllowed:false,creditMode:null,creditUnits:1});
 await c.open();assert.equal(c.submit.hidden,false);assert.equal(c.submit.disabled,true);assert.match(c.status.textContent,/unavailable/);await c.click();assert.equal(c.posts.length,0);
});
test('owner-only pilot uses the real credit label, requires confirmation and keeps retries idempotent',async()=>{
 const c=setup(false,{processingAllowed:true,creditMode:'pilot',creditUnits:1});
 await c.open();assert.equal(c.submit.hidden,false);assert.equal(c.input.hidden,false);assert.equal(c.input.parentElement.hidden,true);
 assert.equal(c.legend.textContent,'Confirm limited test credit');
 await c.click();assert.equal(c.confirmation.hidden,false);assert.equal(c.posts.length,0);
 await c.click();assert.equal(c.posts.length,0);
 c.credit.checked=true;c.setFail(true);await c.click();
 assert.equal(c.posts.length,1);const request=c.posts[0].get('requestId');
 c.setFail(false);await c.click();assert.equal(c.posts.length,2);
 assert.equal(c.posts[1].get('requestId'),request);assert.equal(c.opened[0].document_id,'doc');
});
test('test preview still uses simulated credits, and switched owner cannot submit',async()=>{
 const c=setup(true,{processingAllowed:true,creditMode:'simulated',creditUnits:1});
 await c.open();assert.match(c.legend.textContent,/simulated/);
 await c.click();c.credit.checked=true;c.setUid('different');await c.click();assert.equal(c.posts.length,0);
});
