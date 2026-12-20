import {rate} from './edit.mjs'
export async function post(path,data){
 let r
 try{r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
 catch(e){
  if(!(e instanceof TypeError))throw e
  window.dispatchEvent(new Event('montage-offline'))
  throw Error('Montage is offline. Keep this tab open and restart the local server.')
 }
 if(!r.ok){const reason=await r.json();throw Object.assign(Error(reason.error||'Server unavailable'),{db:reason.db,status:r.status})}
 return r
}
export class Transport{
 constructor(tick,status){this.tick=tick;this.status=status;this.id=0;this.nodes=[]}
 stop(){
  this.id++
  clearInterval(this.timer)
  this.nodes.forEach(n=>n.stop());this.nodes=[]
  this.running=false
 }
 async start(project,start,end,loop=false,fromFrame=start){
  this.stop()
  if(end<=start)return
  const id=this.id
  this.ctx??=new AudioContext({sampleRate:rate})
  const ctx=this.ctx
  this.running=true
  let next=0,cursor=fromFrame,waiting=false
  const span=end-start
  const queue=async()=>{
   if(id!==this.id||waiting||cursor>=end||next>ctx.currentTime+5)return
   waiting=true
   const size=Math.min(rate*3,end-cursor),from=cursor
   try{
    const res=await post('./listen',{project,start:from,size})
    const data=new Float32Array(await res.arrayBuffer())
    if(id!==this.id)return
    const b=ctx.createBuffer(2,size,rate)
    for(let ch=0;ch<2;ch++){
     const buf=b.getChannelData(ch)
     for(let j=0;j<size;j++)buf[j]=data[j*2+ch]
    }
    const src=ctx.createBufferSource()
    src.buffer=b;src.connect(ctx.destination)
    if(!next||next<ctx.currentTime)next=ctx.currentTime+.045
    const at=next
    if(loop&&span===size){src.loop=true;next=Infinity;cursor=end}
    else {next+=size/rate;cursor+=size;if(loop&&cursor===end)cursor=start}
    src.start(at)
    this.nodes.push(Object.assign(src,{at,until:next,from,peak:Number(res.headers.get('X-Peak'))}))
    src.onended=()=>{this.nodes=this.nodes.filter(n=>n!==src)}
   }catch(err){if(id===this.id){this.stop();this.status(err.message)}}
   finally{waiting=false}
  }
  await ctx.resume()
  if(id!==this.id)return
  this.timer=setInterval(()=>{
   if(id!==this.id)return
   const t=ctx.currentTime
   const n=this.nodes.find(n=>n.at<=t&&t<n.until)
   if(n)this.tick(start+((n.from-start+Math.floor((t-n.at)*rate))%span),n.peak)
   if(!loop&&next&&t>=next&&cursor===end){this.stop();this.tick(end,0);return}
   queue()
  },30)
  queue()
 }
}

// A browser edit must never be skipped when advancing a local revision.
export function mergeAdditions(session,remote){
 const before=session.rev
 if(remote.rev<=before)return false
 const changes=(remote.studioHistory??[]).filter(h=>h.rev>=before)
 if(changes.length!==remote.rev-before||changes.some((h,i)=>h.rev!==before+i))return false
 for(const h of changes)if(h.created){
  if(!remote.projects[h.created]||session.projects[h.created])return false
 }
 for(const h of changes)if(h.created)session.projects[h.created]=remote.projects[h.created]
 session.studioHistory=remote.studioHistory
 session.rev=remote.rev
 return true
}
