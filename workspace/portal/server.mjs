// Only this process listens on TCP. Montage uses a private socket for its Python audio engine.
import http from 'node:http'
import {studio} from './commands.mjs'
import fs from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {handle as crossings} from '../crossings/server.mjs'
import {handle as conversations} from '../conversations/server.mjs'
import {handle as ghosts} from '../ghosts/server.mjs'
import {handle as transit} from '../transit/server.mjs'
import library from '../instruments/library.cjs'
import plasmaPages from '../instruments/plasma/build.cjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const port=Number(process.env.SONIC_PORT||8801),host='127.0.0.1:'+port,origin='http://'+host
const commands=studio(origin)
const sections={crossings,conversations,ghosts,transit}
const pages={
 '':'portal/index.html',
 instruments:'instruments/player/index.html',
 plasma:'instruments/plasma/Plasma.html',
 expeditions:'instruments/expeditions/index.html',
 montage:'montage/index.html',
 arrange:'arrange/index.html',
 ...Object.fromEntries(Object.keys(sections).map(k=>[k,k+'/index.html']))
}
const ui=new Map(Object.entries(pages).map(([key,path])=>[key?'/'+key+'/':'/',path]))
ui.set('/library/','instruments/player/library.html')
for(const f of ['pearl/','rime/','tar/'])ui.set('/expeditions/'+f,'instruments/expeditions/'+f+'index.html')
for(const f of ['Perform','Listen','Plasma'])ui.set('/plasma/'+f+'.html','instruments/plasma/'+f+'.html')
const optional={
 instruments:async()=> (await import('../instruments/serve.cjs')).default.handler(port),
 plasma:async()=> (await import('../instruments/plasma/serve.cjs')).default.handler(undefined,origin),
 expeditions:async()=> (await import('../instruments/expeditions/server.cjs')).default.request,
 arrange:async()=> (await import('../arrange/server.mjs')).handle
}
const reply=(res,status,text,type='text/plain; charset=utf-8')=>{
 res.writeHead(status,{'Content-Type':type,'Content-Length':Buffer.byteLength(text)});res.end(text)
}
function page(path){
 let html
 if(path==='instruments/player/index.html')html=library.html()
 else if(path.startsWith('instruments/plasma/'))html=plasmaPages[path.split('/').pop()]
 html??=fs.readFileSync(join(root,path),'utf8')
 // The original self-contained instruments remain independently usable offline.
 if(path.startsWith('instruments/')){
  html=html.replaceAll("'/api/","'./api/").replaceAll("'/under-the-salt.wav'","'./under-the-salt.wav'").replaceAll("'/audio-v1/","'./audio-v1/")
  if(path.includes('/plasma/'))html=html.replaceAll('http://127.0.0.1:8786',origin)
 }
 for(const [old,to] of [[8787,'instruments'],[8792,'arrange'],[8795,'transit'],[8796,'ghosts'],[8797,'conversations']]){
  html=html.replaceAll('href="http://127.0.0.1:'+old+'/','href="/'+to+'/')
 }
 return html.replace(/<(body\b[^>]*>|main\b[^>]*>|header\b[^>]*>)/i,tag=>{
  const nav='<sonic-nav></sonic-nav><script type="module" src="/portal/nav.mjs"></script>'
  return tag.startsWith('<body')?tag+nav:nav+tag
 })
}
const channels=6,free=[],waiting=[]
let engine,closing=false
function release(pipe){
 if(!pipe||pipe.destroyed)return
 if(waiting.length)waiting.shift()(pipe)
 else free.push(pipe)
}
function startEngine(){
 if(engine||closing)return
 const child=engine=spawn(join(root,'.venv/bin/python'),['-u','montage/server.py'],{cwd:root,
  stdio:['pipe','inherit','inherit',...Array(channels).fill('pipe')],
  env:{...process.env,SONIC_CHANNELS:String(channels),MONTAGE_HOME:root,MONTAGE_OPEN:'0',MONTAGE_PORT:String(port)}})
 child.stdio.slice(3).forEach(pipe=>{
  pipe.on('error',()=>pipe.destroy())
  pipe.chunks=pipe[Symbol.asyncIterator]()
  release(pipe)
 })
 child.on('error',e=>console.error(e.message))
 child.on('exit',()=>{
  free.length=0;engine=null
  while(waiting.length)waiting.shift()(null)
 })
}
async function montage(req,res){
 if(req.method==='HEAD')return reply(res,405,'GET required')
 if(req.method==='POST'){
  const binary=['/take','/publish'].includes(req.url)
  const type=binary?'application/octet-stream':'application/json'
  const size=Number(req.headers['content-length'])
  if(!Number.isInteger(size)||size<=0||size>(binary?188514308:33554432)||
     req.headers['content-type']?.split(';')[0]!==type)return reply(res,400,'{"error":"Invalid request size or format"}','application/json')
 }
 if(!engine)startEngine()
 const pipe=free.pop()||await new Promise(resolve=>waiting.push(resolve))
 if(!pipe)return reply(res,503,'{"error":"Montage is unavailable"}','application/json')
 const headers={host}
 for(const k of ['origin','content-length','content-type'])if(req.headers[k])headers[k]=req.headers[k]
 try{
  const next=async()=>{
   const chunk=await pipe.chunks.next()
   if(chunk.done)throw Error('Montage disconnected')
   return chunk.value
  }
  pipe.write(JSON.stringify({method:req.method,path:req.url,headers})+'\n')
  for await(const chunk of req)if(!pipe.write(chunk))await once(pipe,'drain')
  let data=await next()
  while(!data.includes(10))data=Buffer.concat([data,await next()])
  const end=data.indexOf(10)
  const [status,type,size,peak]=JSON.parse(data.subarray(0,end))
  if(peak!=null)res.setHeader('X-Peak',String(peak))
  res.writeHead(status,{'Content-Type':type,'Content-Length':size})
  let sent=0
  data=data.subarray(end+1)
  // Drain even cancelled playback so the next request starts on a frame boundary.
  while(sent<size){
   if(!data.length)data=await next()
   sent+=data.length
   if(sent>size)throw Error('Invalid engine response')
   if(!res.destroyed&&!res.write(data))await new Promise(resolve=>{
    const done=()=>{res.off('drain',done);res.off('close',done);resolve()}
    res.once('drain',done);res.once('close',done)
   })
   data=Buffer.alloc(0)
  }
  res.end()
  release(pipe)
 }catch(e){
  pipe.destroy()
  if(!closing&&engine)engine.stdin.end()
  if(!res.headersSent)reply(res,502,'{"error":"Montage disconnected. Try again."}','application/json')
  else res.destroy()
 }
}
async function handle(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 const {url,method,headers}=req
 if(headers.host!==host||headers.origin&&headers.origin!==origin||method==='POST'&&headers.origin!==origin)return reply(res,403,'Local use only')
 if(!['GET','HEAD','POST'].includes(method))return reply(res,405,'Unsupported method')
 if(method!=='POST'&&(Number(headers['content-length'])||headers['transfer-encoding']))return reply(res,400,'Invalid body')
 if(!url.startsWith('/')||url.includes('\\')||url.startsWith('//'))return reply(res,400,'Invalid path')
 const path=new URL(url,origin).pathname
 if(['/api','/api/commands','/api/editor'].includes(url))return commands(req,res)
 if(path.startsWith('/expeditions/')){
  res.setHeader('Cross-Origin-Opener-Policy','same-origin')
  res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
 }
 if(method!=='POST'){
  if(path==='/health')return reply(res,200,'Sonic Laboratory portal v1')
  if(['/portal/nav.mjs','/portal/home.mjs','/portal/home.css'].includes(path))return reply(res,200,fs.readFileSync(join(root,path)),path.endsWith('mjs')?'text/javascript':'text/css')
  if(ui.has(path))return reply(res,200,page(ui.get(path)),'text/html; charset=utf-8')
  if(ui.has(path+'/')||path.endsWith('/index.html')&&ui.has(path.slice(0,-10))){
   res.writeHead(302,{Location:ui.has(path+'/')?path+'/':path.slice(0,-10)});return res.end()
  }
 }
 const section=path.split('/')[1]
 if(!Object.hasOwn(pages,section)||!section)return reply(res,404,'Not found')
 req.url=url.slice(section.length+1)
 if(!req.url.startsWith('/')||req.url.startsWith('//'))return reply(res,400,'Invalid path')
 if(section==='montage')return montage(req,res)
 if(!Object.hasOwn(sections,section))sections[section]=await optional[section]()
 return sections[section](req,res,port)
}
const server=http.createServer((req,res)=>handle(req,res).catch(e=>{
 console.error(e.message)
 if(res.headersSent)return res.destroy()
 reply(res,503,'This workspace is unavailable. <a href="/">Return home</a>','text/html')
}))
server.on('error',e=>{console.error(e.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>{
 console.log('Sonic Laboratory · '+origin+'/')
 startEngine()
})
function stop(){
 closing=true
 server.close()
 server.closeAllConnections()
 engine?.stdin.end()
}
process.on('SIGINT',stop)
process.on('SIGTERM',stop)
