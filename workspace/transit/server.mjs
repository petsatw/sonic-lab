import http from 'node:http'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
const dirPath=fileURLToPath(new URL('.',import.meta.url))
const dir=dirPath+'../runs/periapsis-riff/',port=8795
const files=['Silk-Trace','Silk-Resolve','Swallowtail-Trace','Swallowtail-Resolve','Periapsis','Trace','Resolve','Guide','Long-Transit-Trace','Long-Transit-Resolve'].map(s=>s+'.wav')
const log=dir+'listening.jsonl'
export async function handle(req,res,portOverride=port){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 const host=req.headers.host
 const fail=code=>{res.writeHead(code);res.end()}
 if(!['127.0.0.1:'+portOverride,'localhost:'+portOverride].includes(host))return fail(403)
 const file=req.url.slice(1)
 try{
   if(file==='listening'){
     res.setHeader('Content-Type','application/json')
     if(req.method==='GET')return res.end(JSON.stringify(fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]))
     if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return fail(403)
     let body='';req.setEncoding('utf8')
     for await(const b of req){body+=b;if(body.length>8000)return fail(413)}
     const {mode,at,note,drone,melody,phrase,silk=0}=JSON.parse(body)
     if(!['Trace','Resolve','Guide'].includes(mode)||![at,drone,melody,phrase,silk].every(Number.isFinite)||silk<0||silk>180||at<0||at>64||typeof note!=='string'||!note.trim()||note.length>3000)return fail(400)
     const row={id:randomUUID(),mode,at,note,drone,melody,phrase,silk,created:new Date().toISOString()}
     fs.appendFileSync(log,JSON.stringify(row)+'\n')
     return res.end(JSON.stringify(row))
   }
   if(!['GET','HEAD'].includes(req.method))return fail(405)
   const path=file===''?dirPath+'index.html':file==='desk.mjs'?dirPath+file:(files.includes(file)||file==='line.json'||file==='plucks.json')?dir+file:null
   if(!path)return fail(404)
   const n=fs.statSync(path).size,r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
   const a=r?Number(r[1]):0,b=r?.[2]?Math.min(n-1,Number(r[2])):n-1
   if(a>b)return fail(416)
   res.setHeader('Content-Type',{'mjs':'text/javascript','html':'text/html','wav':'audio/wav','json':'application/json'}[path.split('.').at(-1)])
   res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',b-a+1)
   if(r){res.statusCode=206;res.setHeader('Content-Range','bytes '+a+'-'+b+'/'+n)}
   if(req.method==='HEAD')return res.end()
   fs.createReadStream(path,{start:a,end:b}).pipe(res)
 }catch{fail(400)}
}
if(import.meta.main)http.createServer(handle).listen(port,'127.0.0.1',()=>console.log('Long Transit at http://127.0.0.1:'+port))
