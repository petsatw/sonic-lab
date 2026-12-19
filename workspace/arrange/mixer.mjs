import {sr,block,kinds,gains} from './score.mjs'
export const baseMix=()=>({levels:kinds.map(()=>0),mute:[],solo:[],dynamics:[
 {target:1,key:3,hz:320,q:.87,threshold:-49,depth:4,attack:180,release:1800,on:true},
 {target:4,key:1,hz:174,q:.77,threshold:-35,depth:5,attack:85,release:930,on:true},
 {target:5,key:5,hz:1450,q:.59,threshold:-49,depth:3,attack:12,release:560,on:true}
],edits:[],notes:[]})
export const amp=x=>10**(x/20)
export function layer(e){return e.take?'take/'+e.take:e.from!=null?e.from+kinds[e.track]:null}
export function sources(v,m,a,b){
 const result=new Set(kinds.map(k=>k==='salt'?k:v+k))
 for(const e of m.edits)if(layer(e)&&e.a<b&&e.b>a)result.add(layer(e))
 return [...result]
}
class Band {
 constructor(){this.left=[0,0];this.right=[0,0];this.env=0;this.reduction=0}
 configure(d){
   this.d=d
   const w=2*Math.PI*d.hz/sr,alpha=Math.sin(w)/(2*d.q)
   this.b=alpha/(1+alpha);this.c=2*Math.cos(w)/(1+alpha);this.a=(alpha-1)/(1+alpha)
   this.rise=1-Math.exp(-1000*block/sr/d.attack)
   this.fall=1-Math.exp(-1000*block/sr/d.release)
 }
 filter(x,s){
   const y=this.b*x+s[0]
   s[0]=this.c*y+s[1];s[1]=this.a*y-this.b*x
   return y
 }
 run(buf,power,time){
   const d=this.d, sig=power[d.key]
   this.env+=(sig-this.env)*(sig>this.env?this.rise:this.fall)
   const over=10*Math.log10(1e-16+this.env)-d.threshold
   const enabled=d.on&&(d.a==null||time>=d.a&&time<d.b)
   const db=enabled?Math.min(d.depth,.72*Math.max(0,over)):0
   const v=buf[d.target]
   let g=amp(-this.reduction)-1
   const inc=(amp(-db)-1-g)/block
   this.reduction=db
   for(let i=0;i<block*2;i+=2){
     g+=inc
     v[i]+=g*this.filter(v[i],this.left)
     v[i+1]+=g*this.filter(v[i+1],this.right)
   }
 }
}
export class Mixer{
 constructor(v,m){
   this.v=v;this.buf=kinds.map(()=>new Float32Array(block*2))
   this.power=kinds.map(()=>0);this.bands=[];this.set(m);this.level=this.goal.slice()
 }
 set(m){
   this.m=m
   this.goal=kinds.map((k,i)=>m.mute.includes(i)||m.solo.length&&!m.solo.includes(i)?0:amp(m.levels[i]))
   this.bands=m.dynamics.map((d,i)=>{const f=this.bands[i]||new Band();f.configure(d);return f})
   this.keys=kinds.map(k=>k==='salt'?k:this.v+k)
   this.edits=m.edits.map(e=>({...e,src:layer(e),gain:amp(e.db||0)}))
 }
 run(data,offset,frame,l,r,live){
   const t=frame/sr
   for(let j=0;j<6;j++){
     const dst=this.buf[j],src=data[this.keys[j]],gain=gains[kinds[j]]
     for(let i=0;i<block*2;i++)dst[i]=src[offset+i]*gain
   }
   for(const e of this.edits){
     if(t<e.a||t>=e.b)continue
     const dst=this.buf[e.track],src=data[e.src],gain=gains[kinds[e.track]]
     const fade=Math.min(e.fade??.12,(e.b-e.a)/3),entry=e.take?.018:fade
     for(let i=0;i<block*2;i+=2){
       const u=t+i/(2*sr),w=Math.min(1,(u-e.a)/entry,(e.b-u)/fade)
       for(let n=i;n<=i+1;n++)dst[n]+=w*((src?src[offset+n]*gain:dst[n])*e.gain-dst[n])
     }
   }
   if(live){
     const {k,a,b,L,R}=live,dst=this.buf[k]
     for(let i=0;i<block;i++){
       const u=(frame+i)/sr,w=Math.max(0,Math.min(1,(u-a)/.018,(b-u)/.18))
       dst[i*2]+=w*(L[i]*gains[kinds[k]]-dst[i*2])
       dst[i*2+1]+=w*(R[i]*gains[kinds[k]]-dst[i*2+1])
     }
   }
   for(let j=0;j<6;j++){
     const v=this.buf[j]
     let p=0
     for(let i=0;i<v.length;i++)p+=v[i]*v[i]
     this.power[j]=p/v.length
   }
   for(const band of this.bands)band.run(this.buf,this.power,t)
   l.fill(0);r.fill(0)
   for(let j=0;j<6;j++){
     const x=this.buf[j],inc=(this.goal[j]-this.level[j])/block
     for(let i=0;i<block;i++){this.level[j]+=inc;l[i]+=x[2*i]*this.level[j];r[i]+=x[2*i+1]*this.level[j]}
   }
   for(let i=0;i<block;i++){l[i]=guard(l[i]);r[i]=guard(r[i])}
 }
}
const guard=x=>Math.abs(x)<.8?x:Math.sign(x)*(.8+.17*Math.tanh((Math.abs(x)-.8)/.17))
