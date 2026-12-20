import {out,files,hash} from './sources.mjs'
import {folder,ident,raw} from './storage.mjs'
import fs from 'node:fs'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile),port=Number(process.env.PORT||8792)
const host='127.0.0.1:'+port
const project=JSON.parse(fs.readFileSync(out+'/wave.json')).id
const site=['index.html','app.mjs','style.css','transport.mjs','mixer.mjs','perform.mjs','timeline.mjs','harmony.mjs','interpret.mjs']
const assets=['engine.mjs','voices.mjs','score.mjs','wave.json',...files]
const types={mjs:'text/javascript',html:'text/html',css:'text/css',json:'application/json',wav:'audio/wav'}
function check(x){if(!x)throw Error('Invalid request')}
const num=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h
const index=(x,h=5)=>Number.isInteger(x)&&num(x,0,h)
function range({a,b}){check(index(a,599)&&index(b,600)&&b>a)}
function valid({v,m}){
 check(index(v,2)&&m.levels.length===6&&m.levels.every(x=>num(x,-60,12)))
 for(const list of [m.solo,m.mute])check(list.every(x=>index(x)))
 check(m.dynamics.length<=12&&m.edits.length<=500&&m.notes.length<=500)
 for(const d of m.dynamics){
   if(d.a!=null)range(d)
   check(index(d.key)&&index(d.target)&&num(d.hz,30,12000)&&num(d.q,.1,12)&&num(d.threshold,-100,0)&&num(d.depth,0,24)&&num(d.attack,1,5000)&&num(d.release,10,10000))
 }
 for(const e of m.edits){
   range(e);check(index(e.track)&&num(e.db??0,-90,12)&&num(e.fade??.12,.005,30))
   if(e.from!=null)check(index(e.from,2)&&e.track>0)
   if(e.take)check(ident.test(e.take)&&fs.existsSync(folder+'/'+e.take+'.json'))
 }
 for(const n of m.notes){range(n);check(index(n.track)&&typeof n.text==='string'&&n.text.length<=4000)}
}
function save(path,data){
 const tmp=path+'.'+randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(data));fs.renameSync(tmp,path)
}
async function read(req,limit){
 const buffers=[];let n=0
 for await(const chunk of req){n+=chunk.length;check(n<=limit);buffers.push(chunk)}
 return Buffer.concat(buffers)
}
let busy=false
export async function handle(req,res,localPort=port){
 const reply=(body,type='application/json',status=200)=>{
   res.writeHead(status,{'Content-Type':type});res.end(Buffer.isBuffer(body)?body:JSON.stringify(body))
 }
 try{
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   const local=req.headers.host
   check(local==='127.0.0.1:'+localPort||local==='localhost:'+localPort)
   const url=new URL(req.url,'http://'+local),f=url.pathname.slice(1)||'index.html',q=url.searchParams
   const path=folder+'/'+project+'.session',current=()=>fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{rev:0}
   if(req.method==='GET'){
     if(f==='session')return reply(current())
     if(['Stillwater.wav','Undertow.wav','First-light.wav'].includes(f)){
       const p=out+'/'+f,n=fs.statSync(p).size,r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
       const a=r?Number(r[1]):0,b=r?.[2]?Math.min(n-1,+r[2]):n-1
       if(a>b)return reply('Invalid range','text/plain',416)
       res.setHeader('Content-Type','audio/wav');res.setHeader('Accept-Ranges','bytes')
       res.setHeader('Content-Length',b-a+1)
       if(r){res.statusCode=206;res.setHeader('Content-Range','bytes '+a+'-'+b+'/'+n)}
       fs.createReadStream(p,{start:a,end:b}).pipe(res);return
     }
     if(f==='health')return reply({project})
     if(f==='chunk'){
       const a=+q.get('t');check(index(a,599)&&a%10===0)
       return reply(raw(q.get('key'),a,a+10),'application/octet-stream')
     }
     if(f.startsWith('take/')&&ident.test(f.slice(5)))return reply(fs.readFileSync(folder+'/'+f.slice(5)+'.json'))
     if(site.includes(f)||assets.includes(f)){
       return reply(fs.readFileSync((site.includes(f)?'':out+'/')+f),types[f.split('.').at(-1)])
     }
     return reply('Missing','text/plain',404)
   }
   check(req.method==='POST'&&req.headers.origin==='http://'+local)
   const id=randomUUID()
   if(f==='take'){
     const data=await read(req,50e6),header=data.readUInt32LE(0)
     check(header<=2e6)
     const meta=JSON.parse(data.subarray(4,4+header)),samples=data.subarray(header+4)
     range(meta);check(index(meta.v,2)&&index(meta.track)&&meta.track>=2&&Array.isArray(meta.events))
     check(meta.b-meta.a<=120&&samples.length===(meta.b-meta.a)*48000*8)
     for(let i=0;i<samples.length;i+=4)check(num(samples.readFloatLE(i),-8,8))
     fs.writeFileSync(folder+'/'+id+'.raw',samples,{flag:'wx'})
     save(folder+'/'+id+'.json',{...meta,id,project,hash:hash(samples)})
     return reply({id})
   }
   const data=JSON.parse(await read(req,6e6))
   check(data.project===project)
   if(f==='session'){
     const cur=current()
     if(cur.rev!==data.rev)return reply('Newer session in another tab','text/plain',409)
     check(index(data.v,2)&&data.hist.length===3)
     data.hist.forEach((h,v)=>{
       check(h.list.length<=65&&index(h.pos,h.list.length-1))
       h.list.forEach(e=>{check(typeof e.label==='string');valid({v,m:e.m})})
     })
     if(cur.rev)save(folder+'/'+project+'-'+cur.rev+'.snapshot',cur)
     data.rev++
     save(path,data)
     return reply({rev:data.rev})
   }
   if(f==='bounce'){
     valid(data);range(data)
     if(busy)return reply('An export is running','text/plain',409)
     busy=true
     const dest=folder+'/'+id
     try{
       save(dest+'.mix',data)
       await run(process.execPath,['export.mjs',id])
       await run('ffmpeg',['-v','error','-f','f32le','-ar','48000','-ac','2','-i',dest+'.pcm','-c:a','pcm_s24le',dest+'.wav'])
       res.setHeader('Content-Disposition','attachment; filename="Under-the-Salt-'+data.v+'-'+data.a+'-'+data.b+'.wav"')
       res.setHeader('Content-Type','audio/wav')
       fs.createReadStream(dest+'.wav').pipe(res)
       return
     }finally{busy=false;fs.rmSync(dest+'.pcm',{force:true})}
   }
   reply('Missing','text/plain',404)
 }catch(err){console.error(err.message);if(!res.headersSent)reply('Request failed','text/plain',400)}
}
if(import.meta.main)http.createServer(handle).listen(port,'127.0.0.1',()=>console.log('Soundings at http://'+host))
