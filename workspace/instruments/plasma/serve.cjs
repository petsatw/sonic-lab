'use strict';
const fs=require('node:fs'),path=require('node:path');
const pages=require('./build.cjs');
const listening=require('./listening.cjs');
const {randomUUID}=require('node:crypto');
const {performanceScore}=require('./src/performance-data.js');
const source=['voices','results'].map(name=>fs.readFileSync(path.join(__dirname,'src',name+'.js'),'utf8')).join('\n');
const {applyChoice,describe,readChoices,checked,studioURL,resultsFormat}=new Function(source+'\nreturn {applyChoice,describe,readChoices,checked,studioURL,resultsFormat}')();
const results=path.join(__dirname,'../../runs/instruments/plasma','Plasma.json');

function read(file){
  if(!fs.existsSync(file))return {liked:[],saved:[],receipts:[]};
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  checked(data.format===resultsFormat&&Array.isArray(data.receipts));
  return {...readChoices(data),receipts:data.receipts};
}
function record(file,op){
  checked(typeof op.id==='string'&&/^[a-z0-9-]{8,76}$/i.test(op.id));
  const state=read(file);
  if(state.receipts.includes(op.id))return readChoices(state);
  const next=applyChoice(state,op);
  const out={...describe(next),updated:new Date().toISOString(),receipts:[...state.receipts,op.id]};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(out,null,2)+'\n',{mode:0o600,flush:true});
  fs.renameSync(tmp,file);
  return next;
}
function handler(file=results,origin=studioURL){
  const url=new URL(origin);
  return async (req,res)=>{
    function reply(status,data,type='application/json'){
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
      res.end(typeof data==='string'?data:JSON.stringify(data));
    }
    if(req.headers.host!==url.host)return reply(403,{error:'Local requests only'});
    try{
      if(req.method==='GET'&&['/','/Plasma.html'].includes(req.url))
        return reply(200,pages['Plasma.html'],'text/html; charset=utf-8');
      if(req.method==='GET'&&req.url.startsWith('/audio-v1/'))return listening.send(req,res);
      if(req.method==='GET'&&req.url==='/Listen.html')
        return reply(200,fs.readFileSync(path.join(__dirname,'Listen.html'),'utf8'),'text/html; charset=utf-8');
      if(req.method==='GET'&&req.url==='/Perform.html')
        return reply(200,pages['Perform.html'],'text/html; charset=utf-8');
      const performances=path.join(path.dirname(file),'performances');
      if(req.url==='/api/performances'&&req.method==='GET'){
        const files=fs.existsSync(performances)?fs.readdirSync(performances).filter(n=>n.endsWith('.json')).sort():[];
        return reply(200,files.map(n=>JSON.parse(fs.readFileSync(path.join(performances,n),'utf8'))));
      }
      if(!['/api/results','/api/performances'].includes(req.url)&&!(req.method==='POST'&&req.url==='/api/listening'))return reply(404,{error:'Not found'});
      if(req.method==='GET')return reply(200,{format:resultsFormat,...readChoices(read(file))});
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')
        return reply(403,{error:'Use the local workshop'});
      let text='';
      req.setEncoding('utf8');
      for await (const chunk of req){
        text+=chunk;
        if(text.length>1048576)return reply(413,{error:'Results too large'});
      }
      if(req.url==='/api/listening'){
        listening.save(JSON.parse(text),path.join(path.dirname(file),'listening'));
        return reply(201,{saved:true});
      }
      if(req.url==='/api/performances'){
        const score=performanceScore(JSON.parse(text));
        const id=Date.now()+'-'+randomUUID();
        fs.mkdirSync(performances,{recursive:true});
        const dest=path.join(performances,id+'.json');
        fs.writeFileSync(dest+'.tmp',JSON.stringify(score,null,2)+'\n',{flag:'wx',mode:0o600,flush:true});
        fs.renameSync(dest+'.tmp',dest);
        return reply(201,{id});
      }
      return reply(200,{format:resultsFormat,...record(file,JSON.parse(text))});
    }catch(err){
      console.error('Plasma results unchanged.',err.message);
      reply(400,{error:'Could not save this change. Existing file kept.'});
    }
  };
}
module.exports={handler,resultsFormat,studioURL};
