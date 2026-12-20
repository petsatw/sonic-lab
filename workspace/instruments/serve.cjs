'use strict'
const fs=require('node:fs'),path=require('node:path')
const {groups,ids,catalog,core}=require('./library.cjs')
const familyIds=Object.fromEntries(groups.map((group,i)=>[group,ids[i]]))
const drone=path.join(__dirname,'../runs/plasma-v1/Under-the-Salt.wav')
function sendDrone(req,res){
  if(!fs.existsSync(drone)){res.writeHead(404);res.end();return}
  const size=fs.statSync(drone).size,range=req.headers.range;
  const match=range&&/^bytes=(\d+)-(\d*)$/.exec(range);
  const start=match?Number(match[1]):0,end=match&&match[2]?Math.min(Number(match[2]),size-1):size-1;
  if(range&&(!match||start>end)){
    res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;
  }
  res.writeHead(range?206:200,{'Accept-Ranges':'bytes','Content-Type':'audio/wav','Content-Length':end-start+1,
    ...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(drone,{start,end});
  res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
}
function valid(data,family='vessels'){
  const ids=familyIds[family],flat=family!=='vessels';
  const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
  const patch=p=>ids.includes(p.id)&&Array.isArray(p.c)&&p.c.length===4&&p.c.every(unit)
    &&(family!=='tension'||p.pitch===1)&&(!flat||[0,1,2].includes(p.m)&&unit(p.position)&&unit(p.depth))
    &&unit(p.wet)&&unit(p.force)&&unit(p.speed)&&[0,1,2,3].includes(p.m)&&Number.isFinite(p.pitch)&&p.pitch>=.5&&p.pitch<=2;
  return data.format===family+'.results.1'&&Number.isSafeInteger(data.revision)&&Array.isArray(data.mixes)&&Array.isArray(data.reviews)
    &&data.mixes.every(x=>typeof x.key==='string'&&typeof x.name==='string'&&x.name.length<=64&&patch(x.patch))
    &&data.reviews.every(x=>[0,1,2,3].includes(x.rating)&&patch(x.patch)&&typeof x.comment==='string'&&x.comment.length<=2000);
}
function read(dest,family='vessels'){
  if(!fs.existsSync(dest))return {format:family+'.results.1',revision:0,mixes:[],reviews:[]};
  const data=JSON.parse(fs.readFileSync(dest,'utf8'));
  if(!valid(data,family))throw Error('Check results file');
  return data;
}
function handler(port,root=path.join(__dirname,'../runs/instruments')){
  const host='127.0.0.1:'+port,origin='http://'+host
  const routes=new Map(groups.map(key=>['/api/'+(key==='vessels'?'results':key),
    [key,path.join(root,key,key[0].toUpperCase()+key.slice(1)+'.json')]]))
  return async(req,res)=>{
    function reply(status,x){
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(x))
    }
    try{
      if(req.headers.host!==host)return reply(403,'Local only')
      if(req.method==='GET'&&['/models.mjs','/library.mjs'].includes(req.url)){
        res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'})
        return res.end(req.url==='/models.mjs'?core+'\nexport {voices,defaults}':fs.readFileSync(path.join(__dirname,'player/library.mjs')))
      }
      if(req.method==='GET'&&req.url==='/catalog.json')return reply(200,catalog)
      if(req.url==='/under-the-salt.wav'&&['GET','HEAD'].includes(req.method))return sendDrone(req,res);
      if(!routes.has(req.url))return reply(404,'Missing');
      const [family,dest]=routes.get(req.url);
      if(req.method==='GET')return reply(200,read(dest,family));
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,'Local workshop only');
      let body='';req.setEncoding('utf8');
      for await(const chunk of req){body+=chunk;if(body.length>4000000)return reply(413,'Too large')}
      const data=JSON.parse(body),previous=read(dest,family);
      if(!valid(data,family))return reply(400,'Invalid review');
      if(data.revision!==previous.revision)return reply(409,'Another tab saved changes');
      if(previous.reviews.some((r,i)=>JSON.stringify(r)!==JSON.stringify(data.reviews[i]))||previous.mixes.some(x=>!data.mixes.some(y=>y.key===x.key)))return reply(409,'Keep previous records');
      data.revision++;
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      const tmp=dest+'.'+process.pid+'.tmp';
      fs.writeFileSync(tmp,JSON.stringify(data,null,2)+'\n',{mode:0o600,flush:true});
      fs.renameSync(tmp,dest);return reply(200,data);
    }catch(e){return reply(400,'Could not read or save results')}
  };
}
module.exports={handler,valid,read}
