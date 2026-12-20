const fs=require('fs'), assert=require('node:assert/strict'),vm=require('vm');
const html=require('./build.cjs')['Plasma.html'],js=html.split('<script>')[1].split('</script>')[0];
const nodes={},noop=()=>{},gradient={addColorStop:noop},graphics=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||noop})
class Option{constructor(text,value){this.text=text;this.value=value}}
function handle(str){
 for(const el of str.matchAll(/<\w+[^>]* id="([^"]+)"[^>]*>/g)){
   const e=nodes[el[1]]=new El();e.id=el[1];e.hidden=el[0].includes(' hidden');
   for(const a of el[0].matchAll(/(max|min|value|type)="([^"]+)"/g))e[a[1]]=a[2];
 }
}
class El{
 constructor(){Object.assign(this,{dataset:{},style:{setProperty:noop},classList:{toggle:noop},children:[],clientWidth:750,clientHeight:230,min:0,max:100,nextElementSibling:{tagName:'OUTPUT'},form:{}})}
 set innerHTML(s){handle(s)}
 add(e){this.children.push(e)}
 get selectedOptions(){return this.children.filter(x=>x.value==this.value)}
 append(e){this.add(e)}
 replaceChildren(){this.children=[]}
 querySelector(k){return k==='.selected'?null:new El()}
 getContext(){return graphics}
 setAttribute(k,v){this[k]=v} select(){}focus(){}showModal(){this.open=true}close(){this.open=false}
 click(){if(!this.disabled)this.onclick?.()}
}
handle(html.split('<script>')[0])
const document={documentElement:new El(),getElementById:id=>{assert(nodes[id],id);return nodes[id]},createElement:()=>new El(),addEventListener:noop,querySelectorAll:()=>[]}
let time=0;const timers=new Map(),run=()=>{for(let [k,f] of timers){timers.delete(k);f()}};
let db,plays=0;
class AudioContext{
 state='running'; currentTime=0;
 createGain(){return {gain:{cancelScheduledValues:noop,setValueAtTime:noop,linearRampToValueAtTime:noop,setTargetAtTime:noop},connect:noop}}
 createBufferSource(){return {connect:noop,start:()=>{plays++},stop:noop}}
 createBuffer(){return {copyToChannel:noop}}
}
const replies=[];
class Worker{postMessage(msg){replies.push(()=>this.onmessage({data:{L:[1],R:[1],bars:[1]}}))}}
const ctx=vm.createContext({console,Worker,Blob,URL,document,devicePixelRatio:1,window:{addEventListener:noop,AudioContext},localStorage:{getItem:()=>db,setItem:(k,v)=>db=v},matchMedia:()=>({matches:false}),Option,requestAnimationFrame:noop,clearTimeout:k=>timers.delete(k),setTimeout:f=>{timers.set(++time,f);return time}});
const exec=s=>vm.runInContext(s,ctx);
exec(js);
assert.equal(nodes.list.children.length,20);assert.equal(nodes.name.textContent,'Still Current');
nodes.play.click();nodes.next.click();nodes.next.click();assert.equal(nodes.name.textContent,'Amber Tide');
replies.shift()();assert.equal(plays,0);replies.shift()();assert.equal(plays,1)
nodes.donor1.value=11;nodes.donor1.onchange();assert.equal(nodes.mix1.value,50);
nodes.mix1.value=30;nodes.mix1.oninput();nodes.mix1.onchange();nodes.depth1.value=65;nodes.depth1.oninput();nodes.depth1.onchange();run();
assert.equal(exec('p.amount[1]'),30);assert.equal(exec('p.depth[1]'),65);replies.shift()();
nodes.undo.click();assert.equal(nodes.depth1.value,100);
nodes.ab.click();assert.equal(nodes.name.textContent,'Plasma 25');nodes.ab.click();assert.equal(nodes.name.textContent,'Amber Tide');assert.equal(nodes.mix1.value,30);
nodes.like.click();assert.equal(JSON.parse(db).liked[0],3);
assert(nodes.saveOptions.hidden);
nodes.save.click();assert(!nodes.saveOptions.hidden);assert(nodes.saveChanges.disabled);assert(!nodes.modal.open);
nodes.saveAs.click();assert(nodes.saveOptions.hidden);assert(nodes.modal.open);nodes.mixName.value='Test mix';nodes.mixName.form.onsubmit({preventDefault:noop});assert.equal(JSON.parse(db).saved[0].patch.amount[1],30);
nodes.reset.click();assert.equal(nodes.mix1.value,0);nodes.list.children[0].children[0].click();assert.equal(nodes.mix1.value,30);
const fileKey=JSON.parse(db).saved[0].key;
nodes.odd.value=42;nodes.odd.oninput();nodes.odd.onchange();
nodes.save.click();assert.equal(nodes.saveTarget.textContent,'Test mix');assert(!nodes.saveChanges.disabled);
nodes.saveChanges.click();assert(nodes.saveOptions.hidden);assert(!nodes.modal.open);
assert.equal(JSON.parse(db).saved.length,1);assert.equal(JSON.parse(db).saved[0].key,fileKey);
assert.equal(JSON.parse(db).saved[0].patch.odd,42);assert(nodes.saveChanges.disabled);
nodes.filters.onclick({target:{dataset:{tab:'Picks'}}});assert.equal(nodes.list.children.length,5);
nodes.play.click();assert.equal(exec('playing'),false);
console.log('Passed app state and events with mock elements, audio and worker scheduling');

// Run the compiled UI against the server's actual request handler using a disposable project.
const path=require('node:path'),os=require('node:os');
const {handler,studioURL,resultsFormat}=require('./serve.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'plasma-'));
const file=path.join(tmp,'feedback','test.json');
let offline=false,copied;
const contents=()=>JSON.parse(fs.readFileSync(file,'utf8'));
async function request(url,{method='GET',body}={}){
  if(offline)throw Error('offline');
  const req={url,method,headers:{host:new URL(studioURL).host,origin:studioURL,'content-type':'application/json'},
    setEncoding:noop,async *[Symbol.asyncIterator](){yield body}};
  const res={writeHead(status){this.status=status},end(b){this.body=b}};
  await handler(file)(req,res);
  return {ok:res.status===200,status:res.status,json:async()=>JSON.parse(res.body),body:res.body};
}
const post=op=>request('/api/results',{method:'POST',body:JSON.stringify(op)});
const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]??null},removeItem(k){delete this[k]}};
const clipboard={writeText:async s=>{copied=JSON.parse(s)}};
function load(){
  const tab=vm.createContext({...ctx,window:{...ctx.window,location:{origin:studioURL,hash:''}},localStorage:storage,
    navigator:{clipboard},fetch:request,AbortSignal});
  const evaluate=s=>vm.runInContext(s,tab);
  evaluate(js);
  return evaluate;
}
const settled=()=>new Promise(r=>setImmediate(r));
async function test(){
  assert.equal((await request('/')).body,html);
  assert.equal((await request('/feedback/Plasma.json')).status,404);
  const patch={id:17,source:[17,20,20,20],amount:[0,50,37,50],depth:[100,71,100,126],odd:23,speed:2};
  const sample={format:resultsFormat,liked:[1,20,17],top:[1,20],saved:[{key:'mix-one',name:'Sample',patch}]};
  const imp={type:'import',id:'import-0001',data:sample};
  await post(imp);
  const initial=contents();
  await post(imp);assert.deepEqual(initial,contents());
  await post({...imp,id:'import-0002',data:{...sample,saved:[{...sample.saved[0],key:'mix-two'}]}});
  assert.equal(contents().saved.length,1);
  const t=load();await settled();
  assert.equal(nodes.sync.textContent,'Saved to project');
  assert.equal(t('store.saved[0].name'),'Sample');
  assert.equal(t('store.top.length'),2);
  t("tab='Liked';library()");
  assert.equal(nodes.list.children.length,3);
  nodes.list.children[0].children[1].click();
  nodes.list.children[2].children[1].click();
  await settled();
  assert.deepEqual(contents().top,[20,17]);
  t("tab='Saved';library()");nodes.list.children[0].children[0].click();
  assert.deepEqual(JSON.parse(t('code(p)')),patch);
  assert.equal(nodes.speed.value,2);
  assert(nodes.saveChanges.disabled);
  nodes.speed.value=3;nodes.speed.oninput();nodes.speed.onchange();
  nodes.save.click();assert(!nodes.saveOptions.hidden);assert.equal(nodes.saveTarget.textContent,'Sample');
  nodes.saveChanges.click();assert(!nodes.modal.open);assert(nodes.saveOptions.hidden);
  await settled();
  assert.equal(contents().saved.length,1);
  assert.equal(contents().saved[0].key,'mix-one');assert.equal(contents().saved[0].name,'Sample');
  assert.equal(contents().saved[0].patch.speed,3);assert.equal(t('savedId'),'mix-one');
  assert.equal(t('dirty()'),false);assert.equal(t('playing'),true);
  nodes.undo.click();assert.equal(nodes.speed.value,2);assert.equal(t('dirty()'),true);
  nodes.save.click();nodes.saveAs.click();assert(nodes.modal.open);
  nodes.mixName.value='Another';nodes.mixName.form.onsubmit({preventDefault:noop});
  await settled();assert.equal(contents().saved.length,2);
  const another=contents().saved[0];
  assert.notEqual(another.key,'mix-one');assert.equal(contents().saved[1].patch.speed,3);
  assert.deepEqual(another.patch,patch);
  nodes.list.children[1].children[0].click();assert.equal(nodes.speed.value,3);
  nodes.speed.value=2;nodes.speed.oninput();nodes.speed.onchange();
  offline=true;nodes.save.click();nodes.saveChanges.click();await settled();
  assert.match(nodes.sync.textContent,/Pending/);assert.equal(contents().saved[1].patch.speed,3);
  offline=false;await t('syncProject()');
  assert.deepEqual(contents().saved[0],another);assert.deepEqual(contents().saved[1].patch,patch);
  assert.equal(contents().saved[1].key,'mix-one');
  assert.equal(t('savedId'),'mix-one');assert.equal(t('queue.size'),0);
  nodes.list.children[0].children[1].click();nodes.remove.click();await settled();
  assert.equal(contents().saved.length,1);
  offline=true;t('like(11)');await settled();
  assert.match(nodes.sync.textContent,/Pending/);assert(!contents().liked.includes(11));
  offline=false;const again=load();await settled();
  assert.deepEqual(contents().liked,[1,20,17,11]);
  await again("$('copyResults').onclick()");
  assert.deepEqual(copied.topNames,['Dying Sun','Salt Flats']);assert.deepEqual(copied.saved[0].patch,patch);
  assert.equal(again('queue.size'),0);
  const last=contents();
  assert.throws(()=>again('change({type:"update",key:"mix-missing",patch:p})'));
  assert.throws(()=>again('change({type:"update",key:"mix-one",patch:{...p,odd:123}})'));
  assert.throws(()=>again('change({type:"like",study:99,on:true})'));assert.deepEqual(contents(),last);
  console.log('Passed in-place saves, separate copies, HTTP handler, retry after reload, stars, saves, removals, transfer, duplicate suppression and clipboard checks');
}
test().finally(()=>fs.rmSync(tmp,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});
