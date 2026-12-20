const path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'../../runs/plasma-v1');
const catalog=()=>JSON.parse(fs.readFileSync(path.join(root,'auditions/auditions.json'),'utf8'));
function track(key){
 if(key==='Under-the-Salt')return {file:key+'.wav',id:JSON.parse(fs.readFileSync(path.join(root,'long-audit.json'),'utf8')).files['runs/plasma-v1/Under-the-Salt.wav']};
 const {takes,reel}=catalog();
 if(key==='Six-gestures')return {file:'auditions/'+key+'.wav',id:reel.map(([name])=>takes[name].id)};
 if(!Object.hasOwn(takes,key))throw Error('Unknown study');
 return {file:'auditions/'+key+'.wav',id:takes[key].id};
}
function send(req,res){
 const name=req.url.slice('/audio-v1/'.length);
 const item=track(path.basename(name,'.wav'));
 if(name!==item.file)throw Error('Unknown clip');
 const file=path.join(root,item.file),size=fs.statSync(file).size;
 let start=0,end=size-1;
 const headers={'Content-Type':'audio/wav','Accept-Ranges':'bytes'};
 if(req.headers.range){
  const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  if(match){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}
  if(!match||start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
  headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 }
 res.writeHead(req.headers.range?206:200,{...headers,'Content-Length':end-start+1});
 const stream=fs.createReadStream(file,{start,end});
 stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
}
function save(data,folder){
 const {track:key,seconds,note}=data;
 if(!Number.isFinite(seconds)||seconds<0||seconds>600||typeof note!=='string'||!note.trim()||note.length>1000)throw Error('Invalid note');
 const content={...track(key),track:key,seconds,note,created:new Date().toISOString()};
 fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,randomUUID()+'.json'),JSON.stringify(content,null,2)+'\n',{flag:'wx',mode:0o600});
}
module.exports={send,save};
