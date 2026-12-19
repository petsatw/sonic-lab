'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),os=require('node:os');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const root=path.dirname(__dirname);
async function check(){
  // Exercise persistence on an isolated copy. Never write example votes to a listener's book.
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'expeditions-check-'));
  for(const f of ['server.cjs','index.html','plates.js'])fs.copyFileSync(path.join(root,f),path.join(dir,f));
  let server;
  try{
    const port=16500+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
    const start=async()=>{
      server=spawn(process.execPath,['server.cjs'],{cwd:dir,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
      await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server failed')})])
    };
    const halt=async()=>{const exit=once(server,'exit');server.kill();await exit;server=null};
    await start();
    const get=file=>fetch(base+file),vote={key:'tar',vote:'A',first:1,comment:'α β\nnew\n💕',blind:true};
    const post=(body,origin=base)=>fetch(base+'/api/listening',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)});
    assert.equal((await get('/')).status,200);
    assert.equal((await post(vote,'https://example.org')).status,403);
    assert.equal((await post({...vote,vote:'X'})).status,400);
    assert.equal((await post(vote)).status,201);
    assert.equal((await get('/.private/listening.jsonl')).status,404);
    await halt();await start();
    const [read]=await(await get('/api/listening')).json();
    assert.equal(read.choice,'new');assert.equal(read.comment,vote.comment);
    assert.equal((await post({...vote,first:0})).status,201);
    assert.equal((await(await get('/api/listening')).json())[1].choice,'original');
    await halt();console.log('Saved after restart, correct blind labels, protected origin and private path');
  }finally{if(server)server.kill();fs.rmSync(dir,{recursive:true,force:true})}
  if(process.argv.includes('--site')){
    const base=process.env.SITE||'http://127.0.0.1:8791';
    for(const k of ['pearl','rime','tar']){
      const results=JSON.parse(fs.readFileSync(path.join(__dirname,k+'.json')));
      assert(Math.abs(results[0].after.lufs-results[1].after.lufs)<.31);
      for(const rel of ['/'+k+'/','/'+k+'/study.wav', '/review/'+k+'0.wav','/review/'+k+'1.wav']){
        const res=await fetch(base+rel);assert.equal(res.status,200,rel);
        if(rel.endsWith('.wav')){
          const wav=Buffer.from(await res.arrayBuffer());assert.equal(wav.toString('ascii',0,4),'RIFF');assert(wav.length>=3072000)
        }
      }
      console.log(k,'OK');
    }
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
