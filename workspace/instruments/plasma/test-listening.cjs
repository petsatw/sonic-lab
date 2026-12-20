const fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os'),path=require('node:path');
const {Writable}=require('node:stream');
const {once}=require('node:events');
const {handler,studioURL}=require('./serve.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'plasma-listen-'));
const serve=handler(path.join(tmp,'Plasma.json'));
const html=fs.readFileSync('Listen.html','utf8'),js=html.split('<script>')[1].split('</script>')[0];
new Function(js);
const tracks=new Function(js.split('const $=')[0]+'\nreturn tracks')();
async function request(url,body,range){
 const req={url,headers:{host:new URL(studioURL).host,range,origin:studioURL,'content-type':'application/json'},
 method:body?'POST':'GET',setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify(body)}};
 const data=[];const res=new Writable({write(chunk,e,next){data.push(chunk);next()}});
 res.writeHead=(status,headers)=>{res.status=status;res.headers=headers};
 const done=once(res,'finish');await serve(req,res);await done;
 return {status:res.status,headers:res.headers,body:Buffer.concat(data)};
}
(async()=>{
 assert.equal((await request('/Listen.html')).body.toString(),html);
 for(const [i,t] of tracks.entries()){
  const url='/audio-v1/'+(i===2?'':'auditions/')+t[0]+'.wav';
  const r=await request(url,null,'bytes=0-43');
  assert.equal(r.status,206);assert.equal(r.body.length,44);assert.equal(r.body.toString('ascii',0,4),'RIFF');
  assert.equal(r.body.readUInt32LE(24),48000);
  const end=r.body.readUInt32LE(4)+7;
  const tail=await request(url,null,'bytes='+(end-31)+'-');
  assert.equal(tail.body.length,32);
  const note=await request('/api/listening',{track:t[0],seconds:2.32,note:'Test note'});
  assert.equal(note.status,201);
 }
 assert.equal(fs.readdirSync(path.join(tmp,'listening')).length,tracks.length);
 console.log(tracks.length,'audio tracks, seek ranges and attached notes verified');
})().finally(()=>fs.rmSync(tmp,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});
