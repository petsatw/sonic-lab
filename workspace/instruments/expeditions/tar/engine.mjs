const TAU=Math.PI*2, sin=Math.sin, min=Math.min, max=Math.max
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const N=41

export const study=[
  [0,.29,.23],[.16,.33,.25],[.27],
  [2.74,.76,.32],[3.02,.67,.43],[3.44,.16,.48],[3.99,.81,.35],[4.26,.91,.37],[4.47],
  [5.61,.15,.28],[6.41,.33,.56],[7.6,.38,.84],[8.2,.37,.87],[9.4,.54,.96],
  [10.52,.72,.78],[11.54,.68,.62],[11.99,.63,.67],[12.41,.23,.92],[12.68,.18,.82],[12.92]
]

class Pipe {
  constructor(sr){
    this.ring=new Float64Array(2048)
    this.index=this.lp=this.dc=this.y=0
    this.period=sr/300
    this.low=1-Math.exp(-TAU*3750/sr)
    this.high=1-Math.exp(-TAU*9.5/sr)
    this.level=0
  }
  tick(input,period,gain){
    this.period+=.0005*(period-this.period)
    let r=this.index-this.period, j=Math.floor(r)
    let p=this.ring[j&2047], back=p+(r-j)*(this.ring[(j+1)&2047]-p)
    this.lp+=this.low*(back-this.lp)
    this.dc+=this.high*(this.lp-this.dc)
    let a=input-(this.lp-this.dc)*gain
    a=a/(1+.37*a*a)
    this.ring[this.index]=a
    this.index=(this.index+1)&2047
    this.y=back-a
    this.level+=.00084*(Math.abs(this.y)-this.level)
    return this.y
  }
}

// Four incommensurate paths and a loss at each reflection
class Vault {
  constructor(sr) {
    this.paths=[.1371,.0931,.1617,.1057].map(t=>new Float32Array(Math.floor(t*sr)|1))
    this.index=new Uint32Array(4)
    this.z=new Float64Array(4)
    this.loss=1-Math.exp(-TAU*2300/sr)
  }
  tick(l,r){
    let z=this.z,p=this.paths,q=this.index
    for(let i=0;i<4;i++)z[i]+=this.loss*(p[i][q[i]]-z[i])
    let t=(z[0]+z[1]+z[2]+z[3])*.5
    for(let i=0;i<4;i++){
      p[i][q[i]]=.737*(z[i]-t)+(i===0?l:i===1?r:0)
      if(++q[i]===p[i].length)q[i]=0
    }
    this.l=z[0]+z[2]
    this.r=z[1]-z[3]
  }
}

export class Mirror {
  constructor(sr=48000, options={}) {
    this.sr=sr
    this.options=options
    this.seed=options.seed||612
    this.a=new Pipe(sr)
    this.b=new Pipe(sr)
    this.room=new Vault(sr)
    this.n=0
    this.step=Math.round(sr/400)
    this.dt=this.step/sr
    this.h=new Float64Array(N)
    this.v=new Float64Array(N)
    this.points=new Float64Array(N)
    this.drops=[]
    this.depth=new Float64Array(N).fill(1)
    this.flux=new Float64Array(N-1)
    this.head=new Float64Array(N)
    this.pull=new Float64Array(N)
    this.load=this.bore=1
    this.bias=0
    this.shift=0
    this.x=this.tx=this.cx=.5
    this.on=false
    this.y=this.ty=this.vx=this.vy=this.mass=this.spin=this.force=0
    this.phi=this.tilt=this.hiss=this.foam=this.speed=this.pulse=this.flutter=0
    this.body=this.charge=this.cut=0
    this.gap=this.shed=this.pour=this.energy=this.hold=0
    this.wave=this.blown=this.wind=this.res=this.jet=this.grain=this.lag=0
    this.dcl=this.dcr=0
    this.script=null
  }
  rand(){
    this.seed=Math.imul(1664525,this.seed)+1013904223|0
    return this.seed/2147483648
  }
  play(script=study){
    this.start=this.n
    this.script=script
    this.i=-1
  }
  event(x,y){
    if(x===undefined||x===null){
      this.on=false
      this.ty=0
      return
    }
    this.tx=clamp(x)
    this.ty=clamp(y)
    if(!this.on){
      this.on=true
      this.x=this.tx
      this.vx=0
      this.fling(this.x,.63+.28*this.ty+.058*this.charge,0)
      this.pulse=min(this.pulse+.23,.72)
      this.hold=0
    }
  }
  fling(x,size,dx){
    x=clamp(x)
    let f=(478-410*size)*(1.15-.25*x+.1*this.rand())
    let weight=this.depth[Math.round(x*(N-1))]
    f*=Math.pow(weight+.03,-.24)
    let life=.13+.53*size*size
    this.drops.push({x,size,dx,f:f*TAU/this.sr,life,t:0,p:0,
      a:dx?(.062*size+.027):(.143*size+.028),decay:Math.exp(-4/(this.sr*life)),
      glide:Math.exp(-5/(this.sr*life)),z:1})
    this.gap=.046
    let j=Math.round(x*(N-1))
    this.v[j]-=9*size
  }
  field(){
    const dt=this.dt
    if(this.script){
      let t=(this.n-1-this.start)/this.sr, a=this.script
      while(this.i+1<a.length&&a[this.i+1][0]<=t){
        let e=a[++this.i]; this.event(e[1],e[2])
      }
      let u=a[this.i],w=a[this.i+1]
      if(w&&u&&w.length>1&&u.length>1){
        let k=(t-u[0])/(w[0]-u[0]); k=k*k*(3-2*k)
        this.event(u[1]+k*(w[1]-u[1]),u[2]+k*(w[2]-u[2]))
      }
      if(!w)this.script=null
    }
    this.gap-=dt
    if(this.on)this.hold+=dt
    this.vx+=dt*(1010*(this.tx-this.x)-49*this.vx)
    this.vy+=dt*(600*(this.ty-this.y)-36*this.vy)
    this.x+=dt*this.vx; this.y+=dt*this.vy
    let x=this.x,y=this.y,shear=Math.abs(this.vx),pull=Math.abs(this.vy)
    let force=clamp(.17*y+shear*(.38+.43*y)+.12*pull,0,1.65)
    this.force+=dt*(force-this.force)*(force>this.force?13:3)
    // The column retains momentum on a larger time scale than the local surface.
    this.spin+=dt*((this.on?x-this.cx:.5-this.cx)*(this.on?83:36)-this.spin*(this.on?5.9:2.7))
    this.cx+=dt*this.spin
    this.charge+=dt*4.5*(clamp((y-.46)*2.2)-this.charge)
    this.flutter+=dt*(4.7+4.7*this.charge)
    this.shed+=dt*max(0,shear-.62)*(6+8*y)
    if(this.shed>=1&&this.gap<=0){
      this.fling(x,clamp(.45+.24*this.rand()-.07*shear,.12,.7),.21*this.vx)
      this.shed%=1
    }
    if(shear<.32)this.shed*=.976
    let h=this.h,v=this.v,p=this.points
    // Conservative upwind flux. Closed ends and a brake on filling a full cell.
    const depth=this.depth,q=this.flux,head=this.head,t=this.pull
    let weight=0,area=0,moment=0
    for(let j=0;j<N;j++){
      let d=(j/(N-1)-x)*9
      t[j]=1/(1+d*d)
      head[j]=2.75*depth[j]-9*y*t[j]
      moment+=(depth[j]-1)*(j/(N-1)-.5)
      weight+=depth[j]*t[j]*t[j]
      area+=t[j]*t[j]
    }
    for(let j=0;j<N-1;j++){
      let drive=(head[j]-head[j+1])*2+16.5*this.vx*(t[j]+t[j+1])
      q[j]+=dt*8.1*(clamp(drive,-109,109)-q[j])
      let a=q[j]>0?j:j+1,b=2*j+1-a
      let moved=dt*Math.abs(q[j])*min(1,depth[a])*clamp(3.4-depth[b])
      depth[a]-=moved
      depth[b]+=moved
    }
    this.load+=dt*8*(weight/area-this.load)
    this.bias+=dt*5*(clamp(moment*1.35,-.68,.68)-this.bias)
    this.bore+=dt*6*(Math.pow(2,-this.shift/12)-this.bore)
    let rms=0,tilt=0,rough=0
    for(let j=0;j<N;j++){
      let s=j/(N-1),d=(s-x)*8,b=(s-this.cx)*4
      let local=1/((1+d*d)*(1+d*d))
      let broad=1/(1+b*b)
      let crest=clamp((y*local+.38*this.charge*broad-.58+.16*(depth[j]-1))*1.65)
      p[j]+=dt*(crest-p[j])*(crest>p[j]?8:3)
      let tooth=(j%2?1:.03)*p[j]*(1+.16*sin(TAU*this.flutter+j*2))
      let goal=y*(.54*local+.47*broad-.12)+.12*this.spin*b*broad+.16*(depth[j]-1)
      let lap=h[max(0,j-1)]+h[min(j+1,N-1)]-2*h[j]
      v[j]+=dt*(11000*lap+352*(goal-h[j])+120*tooth-4.9*v[j])
      rms+=v[j]*v[j]
      tilt+=h[j]*(s-.5)
      rough+=tooth
    }
    for(let j=0;j<N;j++)h[j]+=dt*v[j]
    this.tilt=tilt/N
    this.rough=rough*.38
    this.mass=Math.sqrt(rms/N)
    this.energy=clamp(.78*this.force+.087*this.mass+.11*Math.abs(this.spin)+.26*y,0,1.35)
    if(!this.on&&this.energy<.0004)this.energy=0
    this.pulse*=.951
    this.pour+=dt*(.086+.047*this.spin+.14*this.charge)*clamp(this.energy*14)
    this.wave=sin(TAU*this.pour)
    let push=clamp(1.55*x-.27+.89*this.bias)
    this.wind=this.charge*(.63+.075*(this.load-1)+.14*this.wave+.12*sin(TAU*this.pour*1.37)+.1*this.rough)
    this.res=this.wind*(1.2-push)
    this.jet=this.wind*(.2+push)
    this.grain+=dt*9*(clamp(.072*this.mass+.55*this.force+.18*this.rough)-this.grain)
    this.lag+=dt*(tilt/N-this.lag)*2.1
    this.blown+=dt*2*(this.wind-this.blown)
    for(let i=this.drops.length-1;i>=0;i--){
      let d=this.drops[i]
      if(!d.landed&&d.t>d.life*.84){
        d.landed=true
        let k=Math.round(clamp(d.x+d.dx*d.t)*(N-1))
        this.v[k]-=6*d.size
      }
      if(d.t>d.life*2)this.drops.splice(i,1)
    }
    this.freq=44*(1-.08*y*(this.load-1)-.126*clamp(this.force)-.066*this.spin+.025*this.charge+.012*this.rough+.014*this.wave)
    this.bright=clamp(.085+.43*y+.33*this.force+.12*this.rough)
    this.pa=this.bore*this.sr/(2*173*(1+.062*this.bias+.28*this.tilt+.37*this.lag+.023*(this.load-1)+.011*this.rough+.009*this.wave))-.9
    this.pb=this.bore*this.sr/(2*326*(1-.058*this.bias-.32*this.tilt-.21*this.lag-.041*(this.load-1)-.011*this.rough))-.9
  }
  block(left,right) {
    let sr=this.sr,a=this.a,b=this.b,room=this.room
    for(let i=0;i<left.length;i++){
      if(this.n++%this.step===0)this.field()
      let e=this.energy
      this.body+=.0015*(e+this.pulse-this.body)
      this.speed+=.001*(this.freq*TAU/sr-this.speed)
      this.phi+=this.body>1e-6?this.speed:0
      if(this.phi>=TAU)this.phi-=TAU
      let p=this.phi
      this.cut+=.001*(this.bright-this.cut)
      let u=this.cut
      let base=sin(p)
      let g=sin(2*p+.75*base)+.6*sin(3*p+.4*base)
      let core=this.body*(.195*base+.086*g+.054*u*sin(4*p+(1+u*2)*base))
      core*=1-.43*this.charge
      let dl=0,dr=0
      for(let j=0;j<this.drops.length;j++){
        let d=this.drops[j]
        d.t+=1/sr; d.z*=d.glide; d.a*=d.decay
        d.p+=d.f*(1.54-(d.dx?.52:.91)*d.z)
        let drop=d.a*min(1,d.t*310)*(sin(d.p+.44*d.z*sin(2*d.p))+.22*d.z*sin(2.02*d.p))
        dl+=drop*(1.24-.65*d.x)
        dr+=drop*(.59+.65*d.x)
      }
      let noise=this.rand()
      this.hiss+=.21*(noise-this.hiss)
      this.foam+=.023*(noise-this.foam)
      let air=(this.hiss-this.foam)*(.018*this.blown+.016*this.grain)
      let mist=(this.hiss-this.foam)
      let reed=(.009*this.body+.015*this.blown)*sin(3*p+(1+3*u)*base)
      let aa=a.tick(reed+mist*(.016*this.res+.004*this.body)+.082*dl+.011*b.y,this.pa,.945+.078*this.res)
      let bb=b.tick(.47*reed-mist*(.015*this.jet+.006*this.body)+.074*dr-.015*aa,this.pb,.961+.049*this.jet)
      let mix=this.options.dry?0:.58
      let l=core+dl+mix*(aa+.35*bb)+air
      let r=core+dr+mix*(bb+.35*aa)+air
      room.tick(.78*l+mix*.78*aa,.78*r+mix*.82*bb)
      if(!this.options.close){
        l+=.33*room.l
        r+=.33*room.r
      }
      this.dcl+=.0017*(l-this.dcl)
      this.dcr+=.0017*(r-this.dcr)
      left[i]=.87*Math.tanh(1.29*(l-this.dcl))
      right[i]=.87*Math.tanh(1.29*(r-this.dcr))
    }
  }
}
