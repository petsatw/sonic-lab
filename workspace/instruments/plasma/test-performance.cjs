const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {handler,studioURL}=require('./serve.cjs');
const {performanceScore}=require('./src/performance-data.js');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'plasma-take-'));
const serve=handler(path.join(tmp,'Plasma.json'));
async function fetch(url,{method='GET',body}={}){
 const req={url,method,headers:{host:new URL(studioURL).host,origin:studioURL,'content-type':'application/json'},
  setEncoding(){},async *[Symbol.asyncIterator](){yield body}};
 const res={writeHead(status){this.status=status},end(b){this.text=b}};
 await serve(req,res);
 return {ok:res.status>=200&&res.status<300,status:res.status,json:async()=>JSON.parse(res.text),text:res.text};
}
const noop=()=>{};
const graphics=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
class Element{
 constructor(){this.classList={toggle:noop};this.items=[];this.clientWidth=640;this.clientHeight=220}
 getContext(){return graphics}
 append(b){this.items.push(b)}
 replaceChildren(){this.items=[]}
 getBoundingClientRect(){return {left:0,top:0}}
 setPointerCapture(){}
}
let onWorker;
class Worker{postMessage(e){onWorker={voice:e,receive:this.onmessage}}terminate(){}}
class AudioBuffer{constructor(o){this.duration=o.length/o.sampleRate;this.data=[]}copyToChannel(a,i){this.data[i]=a}getChannelData(i){return this.data[i]}}
class AudioContext{currentTime=0;resume(){return Promise.resolve()}createGain(){return {gain:{cancelScheduledValues:noop,setValueAtTime:noop,linearRampToValueAtTime:noop},connect:noop}}createBufferSource(){return {start:noop,stop:noop,connect:noop}}}
async function test(){
 const html=(await fetch('/Perform.html')).text;
 assert.equal(html,require('./build.cjs')['Perform.html']);
 const nodes=Object.fromEntries([...html.split('<script>')[0].matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 const context=vm.createContext({window:{addEventListener:noop},document:{getElementById:id=>nodes[id],
   createElement:()=>new Element(),addEventListener:noop},location:{origin:studioURL},URL,Blob,AudioContext,AudioBuffer,
   requestAnimationFrame:noop,devicePixelRatio:2,Worker,fetch,console});
 const evaluate=s=>vm.runInContext(s,context);
 evaluate(html.split('<script>')[1].split('</script>')[0]);
 await new Promise(r=>setImmediate(r));
 assert.equal(nodes.examples.items.length,8);
 assert.equal(nodes.controls.items.length,11);
 assert.equal(nodes.title.textContent,'Salt Embers 3');
 assert.equal(evaluate('playing'),false);
 const synth=new Function(evaluate('renderSource')+';return synth')();
 for(const item of evaluate('examples')){
   const s=performanceScore({...item,note:''});
   assert.equal(s.events[0].instrument,'plasma@1');
 }
 nodes.examples.items[2].onclick();
 assert.equal(evaluate('playing'),true);
 nodes.controls.items[3].onclick();
 nodes.graph.onpointerdown({clientX:336,clientY:110,pointerId:1});
 nodes.graph.onpointermove({clientX:339,clientY:90});
 nodes.graph.onpointerup();
 assert.equal(evaluate('points().length'),6);
 nodes.undo.onclick();assert.equal(evaluate('points().length'),5);
 nodes.duration.value='14';nodes.duration.onchange();
 nodes.root.value='27.5';nodes.root.onchange();
 nodes.controls.items[0].onclick();nodes.pos.value='0';nodes.value.value='.8';nodes.value.onchange();
 nodes.note.value='Keep the first opening';nodes.note.oninput();
 const rendered=synth(onWorker.voice);onWorker.receive({data:rendered});
 assert.equal(evaluate('clip.duration'),14);
 assert.equal(evaluate('playing'),true);
 await nodes.save.onclick();
 assert.equal(nodes.status.textContent,'Saved to project');
 const scores=await (await fetch('/api/performances')).json();
 assert.equal(scores.length,1);assert.equal(scores[0].experiment.note,nodes.note.value);
 nodes.savedList.items[0].onclick();nodes.controls.items[0].onclick();assert.equal(nodes.root.value,27.5);assert.equal(nodes.value.value,.8);
 assert.deepEqual(JSON.parse(evaluate('JSON.stringify(performanceScore(take))')),scores[0]);
 const lib=path.resolve('../..');
 const proc=spawnSync(path.join(lib,'.venv/bin/python'),['-c',
   'import sys,json;from studio.core import Studio;from studio.audio import read;s=Studio(sys.argv[1]);r=s.run(json.load(sys.stdin));sys.stdout.buffer.write(read(s.artifact(r["id"]))[1].tobytes())',
   path.join(tmp,'studio')],{input:JSON.stringify(scores[0]),cwd:lib,maxBuffer:1e7});
 assert.equal(proc.status,0,proc.stderr.toString());
 const data=new Float32Array(proc.stdout.buffer,proc.stdout.byteOffset,proc.stdout.length/4);
 assert.equal(data.length,14*48000*2);
 let error=0;for(let i=0;i<data.length;i++)error=Math.max(error,Math.abs(data[i]-rendered[i%2][i>>1]));
 assert.equal(error,0);
 console.log('Performance editor, save, recall and studio transfer passed. Maximum difference:',error);
}
test().finally(()=>fs.rmSync(tmp,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});
