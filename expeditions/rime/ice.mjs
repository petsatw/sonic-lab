import {Propagation} from './propagation.mjs'
// The worklet and offline study use this same instrument, in blocks of 128 samples.
export const N = 24
const P = 6, V = 24, M = N*P + V*4, TAU = 2*Math.PI
const zeros = n => new Float64Array(n)
const clamp = x => Math.max(0, Math.min(1,x))
const lattice = [3, 3.5, 4, 4.5, 5]
const ratios = [1, 1.009, 2.26, 3.79, 7.65,.55]
const gain = [1,.7,.46,.28,.13,.35]
const decay = [.75,.6,.56,.48,.12,1.23]
const lengths = [.0299,.0371,.0531,.0677,.0703,.0863,.0917,.1033]

export class Rift {
  constructor(sr,seed=14761,back=1) {
    this.sr=sr
    this.path=new Propagation(sr)
    this.carry=this.target=0
    this.smooth=1-Math.exp(-1/(sr*.025))
    this.rate=48000/sr
    this.seed=seed
    this.back=back
    this.x=.16
    this.y=.15
    this.dive=.5
    this.tide=.5
    this.down=false
    this.hit=false
    this.last=.16
    this.breakAt=-1
    this.wave=zeros(N)
    this.slot=0
    this.falls=0
    this.t=0
    for(const key of ['load','stress','age','limit','bend','kick','pulse','speed','pitch','buzz','rush','scar','flash','weight','jerk','flow','rumble','echo','pause']) this[key]=zeros(N)
    for(const key of ['c','s','u','v','r','level','left','right']) this[key]=zeros(M)
    for(const key of ['out','pos']) this[key]=zeros(8)
    this.lines=lengths.map(l=>zeros(Math.round(sr*l)))
    for(let i=0;i<N;i++) {
      let j=N-1-i, s=Math.floor(j/2)
      this.pitch[i]=22*lattice[s%5]*2**Math.floor(s/5)*(1+.008*(this.rand()-.5))
      this.limit[i]=.73+.33*this.rand()
      for(let m=0;m<P;m++) {
        const k=i*P+m
        this.r[k]=Math.exp(-1/(sr*decay[m]*(.73+i/N)))
        this.level[k]=gain[m]
        this.pan(k,.2+.57*i/N+.05*this.rand())
      }
    }
    this.grit=zeros(N)
    this.zap=zeros(N)
    this.edge=zeros(N)
    this.filter=zeros(360)
    this.subL=0;this.subR=0;this.hpL=0; this.hpR=0
  }
  through(amount,instant=false){
    this.target=clamp(amount)
    if(instant)this.carry=this.target
  }
  rand() {
    let a=this.seed
    a^=a<<13; a^=a>>>17; a^=a<<5
    this.seed=a
    return (a>>>0)*2.3283064365386963e-10
  }
  pan(k,x) {
    this.left[k]=Math.sqrt(1-x); this.right[k]=Math.sqrt(x)
  }
  tune(k,f) {
    const a=TAU*Math.min(.445,f/this.sr)
    this.c[k]=Math.cos(a)*this.r[k]
    this.s[k]=Math.sin(a)*this.r[k]
  }
  touch(x,y,down=true) {
    if(down&&!this.down){this.hit=true;this.last=x}
    this.x=clamp(x); this.y=clamp(y); this.down=down
  }
  break(x=this.x) {
    this.breakAt=clamp(x)
    for(let i=0;i<N;i++) {
      const d=Math.abs(i-x*(N-1))
      if(d>1 && d<14) this.wave[i]=d*.012
    }
  }
  strength(i) { return this.limit[i]*(1-.18*this.scar[i]) }
  chip(i,e) {
    this.grit[i]+=e*(.66+1.18*this.rand())
    this.zap[i]+=e*(.2+this.rand()*2.8)
    const k=N*P+this.slot*4
    this.slot=(this.slot+1)%V
    let f=(470+this.pitch[i]*3)*(1.1+this.rand()**2*2.8)
    const p=clamp(.06+.88*i/(N-1)+.22*(this.rand()-.5))
    for (let j=0;j<4;j++) {
      const z=k+j
      this.r[z]=Math.exp(-1/(this.sr*(.011+.034*this.rand())/(1+.6*j)))
      this.pan(z,p)
      this.tune(z,f)
      this.u[z]=e*(.14+this.rand()*.32)/(1+j*.6)
      this.v[z]=0
      f*=1.31+this.rand()*.68
    }
    this.flash[i]=Math.min(1,this.flash[i]+e*16)
  }
  // Strain transfer is staged. Every contact reads its previous block's kick.
  tick(dt) {
    const x=this.x*(N-1)
    const dx=Math.abs(this.x-this.last)*(N-1)
    const drag=this.down?Math.min(3,dx):0
    const y=this.y
    this.last=this.x
    this.t+=dt
    const path=this.path
    path.tick(dt)
    if(this.target>0){
      if(this.breakAt>=0){
        path.burst(this.breakAt,1,true,true,this.scar[Math.round(this.breakAt*(N-1))],this.dive)
        path.lastBreak=path.elapsed
      }else if(this.hit){
        path.burst(this.x,.12+.7*y,true,false,this.scar[Math.round(x)],this.dive)
        path.sweep=0
      }else if(this.down){
        path.sweep+=drag
        if(drag>.012||y>.29)path.grindAt(this.x,y,Math.min(1,drag*2),this.scar[Math.round(x)])
        if(path.sweep>3.7&&path.elapsed-path.last>.18){
          path.burst(this.x,.02+.19*y,false,false,this.scar[Math.round(x)],this.dive)
          path.sweep=0
        }
      }
    }
    this.tide+=(this.dive-this.tide)*Math.min(1,dt*14)
    for(let i=0;i<N;i++) {
      const z=(i-x)/(.67+1.65*y)
      const relief=this.down?Math.exp(-z*z*.6):0
      this.scar[i]*=1-.025*dt
      this.flash[i]*=1-14*dt
      const scar=this.scar[i]
      if(this.wave[i]>0) {
        this.wave[i]-=dt
        if(this.wave[i]<=0) {
          this.chip(i,.021+.015*this.rand())
          this.flow[i]+=.07
        }
      }
      if(this.echo[i]>0) {
        this.echo[i]-=dt
        if(this.echo[i]<=0) {
          this.chip(i,.025*scar)
          this.pulse[i]+=.017*scar
        }
      }
      this.rush[i]*=1-8*dt
      this.jerk[i]*=1-3*dt
      this.weight[i]*=1-.88*dt
      this.flow[i]*=1-19*dt
      this.load[i]+=(relief*y-this.load[i])*dt*(this.down?10:3)
      this.speed[i]+=relief*drag*.5
      this.speed[i]*=1-14*dt
      const q=this.load[i]
      if(this.hit && relief>.4 || this.speed[i]>.32) {
        this.speed[i]*=.13
        this.chip(i,relief*(.023+.014*y))
        this.pulse[i]+=relief*(.004+.022*y*y)
        this.rush[i]+=.06
        if(scar>.1) this.echo[i]=.021+.05*scar
      }
      // The accumulated pressure of the previous 128 water samples can
      // hurry a fracture, but only under a load that has aged in place.
      const push=this.back*this.tide*Math.min(1,this.rumble[i]*.23)
      this.rumble[i]=0
      let h=this.stress[i]
      let age=this.age[i]
      age+=(q-age)*dt*.7
      h+=(q*q*(.73+.52*age)+this.speed[i]*q*.44+1.14*push*age*q-h*(1-q)*.54)*dt
      h+=this.kick[i]
      this.kick[i]=0
      this.pause[i]-=dt
      if(this.breakAt>=0) h+=1.2*Math.exp(-.16*(i-this.breakAt*(N-1))**2)
      if(h>this.strength(i) && (this.pause[i]<=0||this.breakAt>=0)) {
        const e=.64+.36*this.rand()
        this.pulse[i]+=(this.breakAt>=0?.082:.031)*e
        this.rush[i]+=.67*e
        this.jerk[i]+=.38*e
        this.weight[i]=Math.max(this.weight[i],e*(this.breakAt>=0?1.75:1))
        this.chip(i,.037*e)
        if(this.target>0&&path.elapsed-path.lastBreak>.23){
          path.burst(i/(N-1),e*.82,false,true,scar,this.dive)
          path.lastBreak=path.elapsed
        }
        this.falls++
        this.scar[i]=Math.min(1,scar+.62)
        this.pause[i]=.33
        this.limit[i]=.69+.45*this.rand()
        if(i>0) this.flow[i-1]+=.32*e
        if(i<N-1) this.flow[i+1]+=.32*e
        h*=.12
      }
      if (this.rand() < dt*(this.rush[i]*77+relief*3+this.speed[i]*7+q*q*12+this.flow[i]*32)) {
        const e=.009+.012*this.rand()+this.rush[i]*.017
        this.chip(i,e)
        this.pulse[i]+=e*(this.rand()-.5)*.38
      }
      this.stress[i]=Math.min(h,1.23)
      this.age[i]=age
      this.bend[i]+=(q+this.weight[i]+.37*h-this.bend[i])*dt*2.8
      const b=this.bend[i]
      const pitch=this.pitch[i]*(1-.093*b+.033*h+.036*this.jerk[i])
      this.buzz[i]=.43*(.0012*q*q+.0007*b*b+.004*this.rush[i]+.00055*this.speed[i])*Math.sqrt(this.rate)
      for(let m=0;m<P;m++) {
        let ratio=ratios[m]+(m===1?.012*b:m===5?.13*this.weight[i]:0)
        if(m>0 && m<5)ratio*=1+scar*(m===1?.5:.31)
        this.tune(i*P+m,pitch*ratio)
      }
    }
    for(let i=0;i<N;i++) this.kick[i]=this.flow[i]*dt*17
    this.hit=false
    this.breakAt=-1
  }
  render(l,r) {
    this.tick(l.length/this.sr)
    const {lines,pos,out,u,v,c,s,level,left,right,tide}=this
    const scale=this.rate, spray=Math.pow(.991,scale), air=1-Math.pow(.59,scale)
    const underwater=1-Math.pow(.87,scale)
    const cut=1-Math.exp(-TAU*15/this.sr)
    const pole=1-Math.exp(-TAU*2450/this.sr)
    for(let a=0;a<l.length;a++) {
      let chipL=0,chipR=0,L=0, R=0, sum=0, wetL=0, wetR=0
      for(let j=0;j<8;j++) {
        out[j]+=(lines[j][pos[j]]-out[j])*pole
        sum+=out[j]
        if(j&1) wetR+=out[j];else wetL+=out[j]
      }
      let k=0
      for(let i=0;i<N;i++) {
        const w=out[i&7]
        this.rumble[i]+=Math.abs(w)
        const friction=(this.rand()-.5)
        const force=this.pulse[i]+1.3*this.buzz[i]*friction+this.back*tide*scale*.000024*w/(1+Math.abs(w)*9)
        const scratch=friction*this.grit[i]*1.9+this.zap[i]*1.6
        this.edge[i]+=air*(scratch-this.edge[i])
        const e=this.edge[i]
        this.zap[i]=0;this.grit[i]*=spray
        chipL+=e*left[k]; chipR+=e*right[k]
        this.pulse[i]=0
        for(let j=0;j<P;j++,k++) {
          // u and v are quadrature components of a damped mode. Feed a
          // bounded fraction of velocity back to sustain the rubbing note.
          const d=v[k]
          const amp=u[k]*u[k]+d*d
          const drive=j===2?.00049:j===3?.00047:j===5?.00018:j===0?.000085:0
          const sustain=scale*drive*(this.load[i]**2+.46*this.weight[i])/(1+amp*4900)
          const b=u[k]*(1+sustain)+force*level[k]
          u[k]=b*c[k]-d*s[k]
          v[k]=b*s[k]+d*c[k]
          L+=d*left[k]; R+=d*right[k]
        }
      }
      for(;k<M;k++) {
        const b=u[k],d=v[k]
        u[k]=b*c[k]-d*s[k]
        v[k]=b*s[k]+d*c[k]
        L+=d*left[k]; R+=d*right[k]
      }
      // Dispersion of the brittle component only. 180 first-order all-pass
      // sections in each ear leave the low tail of each snap arriving late.
      let aL=chipL, aR=chipR
      for(let j=0;j<360;j+=2) {
        const f=.895
        const l=this.filter[j]-f*aL, r=this.filter[j+1]-f*aR
        this.filter[j]=aL+f*l; this.filter[j+1]=aR+f*r
        aL=l;aR=r
      }
      L+=chipL*.52+aL*1.7
      R+=chipR*.52+aR*1.7
      // Eight damped delay lines and a Householder scattering junction.
      for(let j=0;j<8;j++) {
        const input=((j&1)?R:L)*((j&2)?.21:-.21)
        lines[j][pos[j]]=input+(.78+.12*tide)*(.25*sum-out[j])
        if(++pos[j]===lines[j].length) pos[j]=0
      }
      const dark=.8*tide*tide
      this.subL+=underwater*(L-this.subL);this.subR+=underwater*(R-this.subR)
      L+=dark*(this.subL-L);R+=dark*(this.subR-R)
      L=L*(1-.64*tide)+wetL*(.2+.67*tide)
      R=R*(1-.64*tide)+wetR*(.2+.67*tide)
      // Separate pickup. Its position in the mix cannot change the
      // fracture sequence or push the water feedback loop into saturation.
      if(this.target||this.carry||this.path.active){
        this.carry+=this.smooth*(this.target-this.carry)
        if(this.carry<1e-7&&!this.target)this.carry=0
        const p=this.path
        if(p.active)p.step()
        const mix=this.carry*(.75+.39*tide)
        L=L*(1-.24*mix)+p.left*mix
        R=R*(1-.24*mix)+p.right*mix
      }
      this.hpL+=(L-this.hpL)*cut; this.hpR+=(R-this.hpR)*cut
      l[a]=.86*Math.tanh(1.68*(L-this.hpL))
      r[a]=.86*Math.tanh(1.68*(R-this.hpR))
    }
  }
}
