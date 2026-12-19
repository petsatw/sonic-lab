// Dispersive plate arrivals for the submerged pickup. A flexural branch with
// group delay proportional to 1/sqrt(f) gives f(t) = K / (t + t0)^2.
// Integrate that trajectory analytically. All times below are in seconds.
const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))
const paths=36

export class Propagation {
  constructor(sr) {
    this.sr=sr
    this.dt=1/sr
    this.bright=1-Math.exp(-tau*7600/sr)
    this.warm=1-Math.exp(-tau*1000/sr)
    this.dark=1-Math.exp(-tau*128/sr)
    this.seed=941931
    this.voices=Array.from({length:paths},()=>({age:1,end:0}))
    this.elapsed=this.weight=this.left=this.right=0
    this.last=-1
    this.lastBreak=-1
    this.sweep=0
    this.next=-1
    this.active=false
    this.line=new Float32Array(Math.ceil(sr*.29))
    this.head=this.echoL=this.echoR=this.remaining=0
    this.taps=[.038,.081,.118,.204,.276].map(t=>Math.round(t*sr))
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  emit(x,delay,g,distance,weight,shards){
    // Replace an exhausted path first. Under heavy loading steal the
    // quietest remaining arrival, keeping the pool independent of density.
    let cost=Infinity, v
    for(const w of this.voices){
      if(w.age>=w.end){v=w;break}
      const residual=w.g*Math.min(1,1-w.age/w.end)**2
      if(residual<cost){cost=residual;v=w}
    }
    if(cost!==Infinity&&v.age<v.end&&cost>g)return
    this.active=true
    v.age=-delay
    v.g=g
    v.l=Math.sqrt(1-x)
    v.r=Math.sqrt(x)
    v.ratio=1/distance
    v.end=distance*.49
    const start=(1300-580*weight)*(.7+1.05*this.random())
    v.offset=Math.sqrt(8.4/start)
    v.rate=Math.min(.38*this.sr*distance/start,(1.13-.47*weight)*(.65+.53*this.random()))
    v.phase=tau*this.random()
    v.polarity=this.random()<.5?-1:1
    v.air=shards
    v.low=v.fast=v.thud=v.pressure=v.drift=v.bend=0
    v.scale=1/(.007+.022*weight)
    v.balance=.15+.26*this.random()
    v.damp=1/(.044+this.random()*.14)
    v.scatter=9+this.random()*21
    v.body=weight
    v.bodyHz=tau*(48+this.random()*75-30*weight)
    v.seed=this.random()*17
  }
  burst(x,energy,force,split,scar,water){
    const now=this.elapsed
    const gap=now-this.last
    if(!force&&gap<.065)return
    this.last=now
    const mass=clamp(.69*x+.31*energy)
    const distance=(.42+.44*water+.19*x)*(.68+.66*this.random())
    const gain=(.048+.31*energy)*(force?1:.28)/(1+this.weight*1.7)
    // Fine, clean bending at the light edge. The front tears and loses
    // coherence under load, in damaged ice and in sympathetic breaks.
    const tear=clamp(.035+.16*energy+.25*scar+(force?0:.28)+this.random()**3*.86)
    this.weight+=energy*.55
    const direction=x>.5?-1:1
    // Sharp break, deep pressure front and dispersed path. The close
    // report is much shorter than the spreading bend along the sheet.
    const pressure=.19+.67*energy
    this.emit(x,0,gain*(.13+.24*energy),.36+.24*mass,mass,1)
    this.emit(x,.002+.012*distance,gain*1.05,distance,mass,tear)
    this.emit(clamp(x+direction*.12),distance*(.086+.084*this.random()),gain*pressure*(.55+.38*mass),distance*1.28,mass,1)
    this.emit(clamp(x+direction*.23),.021+.059*distance,gain*(.28+.27*energy),distance*1.34,mass,.52)
    const count=(split?6:2)+Math.floor(3*scar+energy*3)
    for(let j=0;j<count;j++){
      const u=(j+this.random())/count
      const d=.24+this.random()*.98
      this.emit(clamp(x+direction*u*.63+(this.random()-.5)*.3),
        (.046+.64*u*u)*distance,gain*(.46+.48*energy)*(.13+.71*this.random())*(1-.49*u),d,mass,.72+.28*this.random())
    }
  }
  grindAt(x,load,drag,scar) {
    if(this.elapsed<this.next)return
    this.next=this.elapsed+(.022+.21*this.random()**2)/(.35+load+drag)
    const intensity=Math.min(1,.15+.37*load+.8*drag)
    const g=(.011+.052*this.random()**2)*intensity
    const count=1+Math.floor(this.random()*6)
    for(let j=0;j<count;j++){
      this.emit(clamp(x+.13*(this.random()-.5)),j*(.005+.01*this.random()),g/(1+j*.18),
        .09+.16*this.random(),x*.63+.37*scar,.88+.12*this.random())
    }
  }
  step(){
    let l=0,r=0
    this.active=false
    for(const v of this.voices){
      if(v.age>=v.end)continue
      this.active=true
      const time=v.age
      v.age+=this.dt
      if(time<0)continue
      const t=time*v.ratio
      const z=1/(t+v.offset)
      const angle=8.4*tau*v.rate*(1/v.offset-z)
      const envelope=Math.min(1,t*62)*(1-t/.49)**2
      const noise=this.random()*2-1
      v.fast+=this.bright*(noise-v.fast)
      v.low+=this.warm*(v.fast-v.low)
      v.thud+=this.dark*(v.low-v.thud)
      v.pressure+=this.dark*.38*(v.thud-v.pressure)
      v.bend+=this.dark*.46*(v.fast-v.bend)
      v.drift+=this.dark*(v.bend-v.drift)
      const attack=Math.max(0,1-time*v.scale)
      const snap=1.14*v.air*attack*attack*(v.fast-v.low+.38*v.low)
      const debris=(.52+v.air)*(v.low*.51+v.thud*1.83+v.pressure*4.1)*(1-t/.49)**3
      const tear=v.air*(v.fast-v.low)*Math.max(0,1-t*8)**2*(.22+2.1*Math.abs(v.low))
      const wavering=angle+v.scatter*v.drift
      const bend=Math.sin(wavering+v.phase)+v.balance*Math.sin(1.068*angle+v.seed+v.drift*6)
      const body=Math.sin(v.bodyHz*time/(1+t*2.6))*Math.max(0,1-t*v.damp)**2
      const sample=v.g*(v.polarity*(snap+tear+(.16+.84*v.air)*(debris+(.17+.46*v.body)*body))
        +envelope*((1-v.air)*bend*(.78+1.32*v.low)+.86*v.thud))
      l+=v.l*sample
      r+=v.r*sample
    }
    // Broken reflections from the underside, crossed into the other ear.
    // Finite delays keep this separate from the pressure feedback.
    const line=this.line, n=line.length, h=this.head, d=this.taps
    line[h]=l+r
    this.head=(h+1)%n
    const far=line[(h+n-d[4])%n]*.09
    this.echoL+=this.warm*(.32*line[(h+n-d[0])%n]-.16*line[(h+n-d[2])%n]+far-this.echoL)
    this.echoR+=this.warm*(.28*line[(h+n-d[1])%n]+.17*line[(h+n-d[3])%n]-far-this.echoR)
    this.left=l+this.echoL
    this.right=r+this.echoR
    if(this.active)this.remaining=n
    else this.active=--this.remaining>0
  }
  tick(dt){
    this.weight*=Math.exp(-dt*5)
    this.elapsed+=dt
  }
}
