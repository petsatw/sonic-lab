'use strict';
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {spawn}=require('node:child_process');
const port=Number(process.env.PORT||8791), host='127.0.0.1', base='http://'+host+':'+port;
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wav:'audio/wav',wasm:'application/wasm',md:'text/plain; charset=utf-8',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',mp3:'audio/mpeg'};
const notes=path.join(__dirname,'.private','listening.jsonl');
async function request(req,res){
  const send=(code,data='')=>{res.writeHead(code);res.end(data)};
  if(![host+':'+port,'localhost:'+port].includes(req.headers.host))return send(403);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
  const route=decodeURIComponent(new URL(req.url,base).pathname);
  if(route==='/health')return send(200,'expeditions-v1');
  if(route==='/api/listening'){
    res.setHeader('Content-Type','application/json');
    if(req.method==='GET')return send(200,JSON.stringify(fs.existsSync(notes)?fs.readFileSync(notes,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]));
    if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return send(403);
    let body='';
    req.setEncoding('utf8');
    for await(const part of req){body+=part;if(body.length>8000)return send(413)}
    let row;try{row=JSON.parse(body)}catch{return send(400)}
    if(!row||!['pearl','rime','tar'].includes(row.key)||!['A','B','both','neither'].includes(row.vote)||![0,1].includes(row.first)||typeof row.comment!=='string'||row.comment.length>1600||typeof row.blind!=='boolean')return send(400);
    const {key,vote,first,blind,comment}=row;
    const saved={key,vote,first,blind,comment,choice:vote.length===1?(['original','new'][vote==='A'?first:1-first]):vote,at:new Date().toISOString()};
    fs.mkdirSync(path.dirname(notes),{recursive:true,mode:0o700});
    fs.appendFileSync(notes,JSON.stringify(saved)+'\n',{mode:0o600});
    return send(201,JSON.stringify(saved));
  }
  if(!['GET','HEAD'].includes(req.method))return send(405);
  if(route.split('/').some(x=>x.startsWith('.')||x==='node_modules')||route.includes('\0'))return send(404);
  let file=path.join(__dirname,route);
  if(!fs.existsSync(file))return send(404);
  if(fs.statSync(file).isDirectory()){
    if(!route.endsWith('/')){res.setHeader('Location',route+'/');return send(301)}
    file=path.join(file,'index.html');
  }
  const type=types[path.extname(file).slice(1)];
  if(!type||!fs.existsSync(file)||!fs.realpathSync(file).startsWith(__dirname+path.sep)||!fs.statSync(file).isFile())return send(404);
  const size=fs.statSync(file).size;
  res.setHeader('Content-Type',type);res.setHeader('Accept-Ranges','bytes');
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  const start=range?Number(range[1]):0, end=range&&range[2]?Math.min(Number(range[2]),size-1):size-1;
  if(start>end)return send(416);
  if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  res.setHeader('Content-Length',end-start+1);res.writeHead(range?206:200);
  if(req.method==='HEAD')return res.end();
  fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
}
const server=http.createServer((req,res)=>request(req,res).catch(e=>{console.error(e);if(!res.headersSent)res.writeHead(500);res.end()}));
const open=()=>{if(process.argv.includes('--open')&&process.platform==='darwin')spawn('open',[base+'/'],{stdio:'ignore'}).unref()};
server.on('error',async e=>{
  if(e.code==='EADDRINUSE'){
    try{if(await (await fetch(base+'/health')).text()==='expeditions-v1'){console.log('Already running at '+base);open();return}}catch{}
  }
  console.error(e);process.exitCode=1;
});
server.listen(port,host,()=>{console.log('Expeditions at '+base+'/');open()});
