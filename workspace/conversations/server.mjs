import fs from 'node:fs'
import http from 'node:http'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
const dirPath=fileURLToPath(new URL('.',import.meta.url))
const root=dirPath+'../runs/conversations/',port=8797,notes=root+'listening.jsonl'
const send=(res,status,data='')=>{res.writeHead(status);res.end(data)}
export async function handle(req,res,portOverride=port){
 const host=req.headers.host
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 if(!['127.0.0.1:'+portOverride,'localhost:'+portOverride].includes(host))return send(res,403)
 const key=req.url.slice(1)
 try{
   if(key==='notes'){
     res.setHeader('Content-Type','application/json')
     if(req.method==='GET')return send(res,200,JSON.stringify(fs.existsSync(notes)?fs.readFileSync(notes,'utf8').split('\n').filter(Boolean).map(JSON.parse):[]))
     if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(res,403)
     let data='';req.setEncoding('utf8')
     for await(const b of req){data+=b;if(data.length>12000)return send(res,413)}
     const {piece,at,levels,note,star}=JSON.parse(data)
     if(typeof piece!=='string'||!/^0[1-8]$/.test(piece)||!Number.isFinite(at)||at<0||at>=480||typeof note!=='string'||note.length>3000||(!note.trim()&&!star)||!Array.isArray(levels)||levels.length!==6||levels.some(n=>!Number.isFinite(n)||n<0||n>180))return send(res,400)
     const record={id:randomUUID(),created:new Date().toISOString(),at,piece,levels,note,star:!!star}
     fs.appendFileSync(notes,JSON.stringify(record)+'\n')
     return send(res,200,JSON.stringify(record))
   }
   if(!['GET','HEAD'].includes(req.method))return send(res,405)
   const asset=key||'index.html'
   const path=['index.html','style.css','player.mjs'].includes(asset)?dirPath+asset:
      /^0[1-6]-(?:orbit|silk)\.raw$/.test(asset)?dirPath+'../runs/ghosts/'+asset:
      /^(?:Conversations\.zip|0[1-8](?:-(?:high|low|names|color)\.raw|\.(?:json|wav|m4a)))$/.test(asset)?root+asset:null
   if(!path||!fs.existsSync(path))return send(res,404)
   const n=fs.statSync(path).size,r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
   const start=r?Number(r[1]):0,end=r?.[2]?Math.min(n-1,Number(r[2])):n-1
   if(start>end)return send(res,416)
   res.setHeader('Content-Type',{'html':'text/html; charset=utf-8','css':'text/css','mjs':'text/javascript','raw':'application/octet-stream','wav':'audio/wav','m4a':'audio/mp4','zip':'application/zip','json':'application/json'}[asset.split('.').at(-1)])
   res.setHeader('Content-Length',end-start+1);res.setHeader('Accept-Ranges','bytes')
   if(r){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+n)}
   if(req.method==='HEAD')return res.end()
   const stream=fs.createReadStream(path,{start,end})
   res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res)
 }catch{send(res,400)}
}
if(import.meta.main)http.createServer(handle).listen(port,'127.0.0.1',()=>console.log('Conversations at http://127.0.0.1:'+port))
