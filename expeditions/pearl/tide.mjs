// One clock, in samples. All distances are fractions of the membrane radius.
const TAU = 2*Math.PI
const R = .034, D = 2*R, LIP = 1-R, HZ = 240, DT=1/HZ, N=12
const brass = [66,132.16,196.1,98.2,147.04,220,110.1,164.8,246.9,123.46,184.9,87.9]
// [frequency, decay to -60 dB, strength, nodal diameters, radial order]
const bronze = [
  [88,5,.26,0,0],[132.24,4,.41,1,0],[175.76,6,.26,2,0],
  [220.8,3.8,.23,0,1],[267.5,4,.24,3,0],[329.64,5,.22,1,1],
  [394,3,.18,4,0],[445.9,3.1,.15,2,1],[530.7,2,.18,0,2],
  [617.2,2,.11,3,1],[704.5,2.3,.16,1,2],[813.4,1.4,.11,4,1],
  [969,1.2,.123,5,1],[1106,1.1,.082,2,2],[1264,.71,.1,1,3],
  [1511,.65,.08,4,2],[1786,.38,.084,6,1],[2113,.34,.07,3,3],
  [2413,.31,.063,5,2],[2783,.24,.05,7,1],[3264,.24,.042,6,2],
  [3800,.19,.034,0,5],[4425,.14,.03,2,5],[5142,.09,.03,7,3]
]
const porcelain = [[1093,.024,.17],[1862,.037,.28],[2723,.05,.25],[4051,.032,.26],[6895,.023,.21],[8946,.014,.11]]
class Modes {
  constructor(sr,def){
    this.sr=sr; this.n=def.length
    for (const k of ['u','v','c','s','g','f','l','r']) this[k]=new Float64Array(this.n)
    def.forEach(([f,t,g],i)=>{
      this.f[i]=TAU*f/sr
      this.g[i]=g
      const d=Math.exp(-6.908/(t*sr))
      this.c[i]=Math.cos(this.f[i])*d; this.s[i]=Math.sin(this.f[i])*d
      this.pan(i,0)
    })
  }
  pan(i,x){this.l[i]=Math.sqrt(1-x); this.r[i]=Math.sqrt(1+x)}
  ring(){
    let l=0,r=0
    const {n,u,v,c,s,g}=this
    for(let i=0;i<n;i++){
      const a=u[i],b=v[i],y=b*g[i]
      u[i]=a*c[i]-b*s[i]
      v[i]=b*c[i]+a*s[i]
      l+=y*this.l[i]; r+=y*this.r[i]
    }
    this.left=l; this.right=r
  }
}
// The tiny porcelain shell rings briefly. Sum its impulse into a rolling buffer.
// Varying thickness and impact angle change the partials from bead to bead.
class Shells {
  constructor(sr){
    this.at=0
    this.len=Math.ceil(sr*.013)
    this.left=new Float32Array(this.len); this.right=this.left.slice()
    this.taps=Array.from({length:57},(_,n)=>{
      const h=new Float32Array(this.len)
      for(let i=0;i<porcelain.length;i++){
        const [f,t,g]=porcelain[i]
        const hz=f*(1+.26*Math.cos(2.24*n)+.135*Math.sin(1.573*i+7.74*n))
        const tau=t*sr*(.115+.055*Math.sin(n*21+i))
        for(let j=0;j<h.length;j++)h[j]+=g*Math.sin(TAU*j*hz/sr)*Math.exp(-6.908*j/tau)
      }
      return h
    })
  }
  hit(index,x,amp){
    const tap=this.taps[index%57]
    const l=amp*(1-.68*x),r=amp*(1+.68*x)
    let p=this.at
    for(let j=0;j<this.len;j++){
      this.left[p]+=l*tap[j]
      this.right[p]+=r*tap[j]
      if(++p===this.len)p=0
    }
  }
  ring(){
    this.a=this.left[this.at];this.b=this.right[this.at]
    this.left[this.at]=this.right[this.at]=0
    if(++this.at===this.len)this.at=0
  }
}
class Hinge {
  constructor(i,sr){
    this.a=(i+.5)*TAU/N
    this.x=Math.cos(this.a); this.y=Math.sin(this.a)
    this.load=this.q=this.w=this.press=this.charge=this.lift=0
    this.rate=3.9+.94*Math.sin(i*11.3)
    const f=brass[i]
    this.canon=new Float32Array(108+17*(i%5))
    this.index=0
    this.m=new Modes(sr,[[f,10,.43],[f*2.013,7,.215],[f*3.82,4,.088],[f*6.29,3,.048],[f*9.16,2,.032]])
  }
  step(take) {
    const m=this.m
    let e=this.charge
    if(take==='canon'){
      e=this.canon[this.index]
      this.canon[this.index]=this.charge
      this.index=(this.index+1)%this.canon.length
      take='still'
    }
    this.w+=DT*(5.8*(this.load-this.press)-this.q*this.rate**2-1.4*this.w)+e*.083
    this.press+=.009*(this.load-this.press)
    this.q+=this.w*DT
    this.charge=this.load=0
    const angle=take==='still'?0:Math.tanh(this.q)
    const vel=take==='still'?0:Math.tanh(.25*this.w)
    this.lift+=.026*(Math.min(1,Math.abs(vel)*1.4)-this.lift)
    const z=(.54+.39*angle+.1*vel+.38*this.lift)
    for(let i=0;i<m.n;i++){
      m.u[i]+=e*.97
      const a=m.f[i]*(1+.008*vel+.004*angle)
      const d=Math.hypot(m.c[i],m.s[i])
      m.c[i]=Math.cos(a)*d; m.s[i]=Math.sin(a)*d
      m.pan(i,.58*this.x+.2*angle*this.y)
      m.l[i]*=z; m.r[i]*=z
    }
  }
}
// A nearly lossless diffusion chamber with a low-pass on each return.
// Householder reflection preserves magnitude before absorption.
class Chamber {
  constructor(sr){
    this.mem=[47,59,67,79,89,103,113,131].map(d=>new Float32Array(Math.round(sr*d/1000)))
    this.pos=new Int32Array(8); this.lp=new Float64Array(8)
    this.a=1-Math.exp(-TAU*2600/sr)
  }
  ring(l,r){
    const {mem,pos,lp}=this
    let p=0
    for(let i=0;i<8;i++){
      lp[i]+=this.a*(mem[i][pos[i]]-lp[i])
      p+=lp[i]
    }
    p*=.25
    for(let i=0;i<8;i++){
      mem[i][pos[i]]=.858*(p-lp[i])+((i&1)?l:r)*(i<4?.31:-.31)
      if (++pos[i]===mem[i].length)pos[i]=0
    }
    this.left=lp[0]+lp[5]-lp[2]-lp[7]
    this.right=lp[1]-lp[3]+lp[4]-lp[6]
  }
}
// A broad yielding head spreads its force out in time. A small hard face
// contacts more of the short-wavelength flexural modes of the same plate.
// [contact ms, impulse, edge coupling, head frequency, ring ms, head level, recoil]
const heads=[
  [6.8,2.30,.18,174,17,.12,.71],
  [2.9,1.89,.39,318,26,.26,.96],
  [.92,1.47,.66,1130,14,.42,.84],
  [.23,1.21,1,3660,82,.23,1]
]
// Split partials around the upper bronze modes bloom and beat after impact.
const crown=bronze.map(([f,t,g],i)=>[
  f*(1.005+.0015*Math.cos(i*5))+.46, Math.max(2.1,t*2.1), g*(i<3?.34:i<10?.57:.78)
])
class Hammer {
  constructor(sr){
    this.sr=sr
    this.decay=1-6/sr
    this.crown=new Modes(sr,crown)
    for(let i=0;i<crown.length;i++)this.crown.pan(i,-.56*Math.sin(2.35*i))
    this.drives=Array.from({length:8},()=>({
      left:0,metal:new Float64Array(bronze.length),bloom:new Float64Array(bronze.length)
    }))
    this.index=0
    this.active=0
    this.level=0
  }
  hit(model,x,y,kind,force){
    const [ms,gain,edge,hz,ring,click,recoil]=heads[kind]
    const radius=Math.hypot(x,y),theta=Math.atan2(y,x)
    const sr=this.sr,voice=this.drives[this.index++%this.drives.length]
    const strength=force**1.25
    const mass=model.pearl.length
    const impulse=gain*strength*(1+.35*radius)/Math.sqrt(1+.24*this.level+.002*mass)
    this.level+=strength*strength
    const duration=Math.max(4,Math.round(ms*.001*sr*(1.32-.46*force)))
    voice.width=duration
    voice.left=Math.ceil(sr*ring*.001)+duration
    voice.age=0
    voice.head=click*strength
    voice.omega=TAU*hz/sr
    voice.loss=6.9/(ring*.001*sr)
    voice.pan=x*.55
    this.active=Math.max(this.active,voice.left)
    for(let i=0;i<bronze.length;i++){
      const [f,,,n,j]=bronze[i]
      const a=n*theta+.86*i
      const radial=Math.cos((j+.36)*Math.PI*radius)
      const shape=(n?Math.min(1,2*radius):1)*radial
      const gainAtPoint=impulse*(1+edge*(.34+radius)*i*.062)/(1+(1-edge)*(f/1950)**2)
      voice.metal[i]=gainAtPoint*shape*Math.cos(a)
      voice.bloom[i]=gainAtPoint*(n?shape*Math.sin(a):radial)*(.55+edge*.6)
    }
    for(const gate of model.gates){
      const alignment=Math.max(0,x*gate.x+y*gate.y)
      gate.charge+=impulse*(.014+.21*alignment**6)
    }
    // The leading wave travels outward. Convert its short local impulse to
    // a bounded vertical kick, leaving planar position and tilt untouched.
    for(let i=0;i<mass;i++){
      const b=model.pearl[i]
      if(b.z>.0001)continue
      const d=Math.hypot(x-b.x,y-b.y),r=Math.hypot(b.x,b.y)
      const angle=Math.atan2(b.y,b.x)
      let flex=0
      for(let k=0;k<7;k++){
        const [,,,n,j]=bronze[k]
        flex+=voice.metal[k]*Math.cos(n*angle+.86*k)*Math.cos((j+.36)*Math.PI*r)*(n?Math.min(1,r*2):1)
      }
      const scatter=.71+.27*Math.cos(i*17.8+b.y*54)
      const v=recoil*scatter*(force**.86*(.4+.55*Math.exp(-1.8*d))+.1*Math.min(2,Math.abs(flex)))
      if(v>.065){
        b.kick=Math.max(b.kick||0,Math.min(.94,v))
        b.delay=1+Math.round(6*d+ms*.14)
        b.rattle=.83/Math.sqrt(1+.20*mass)
      }
    }
  }
  drive(plate){
    let l=0,r=0
    this.level*=this.decay
    if(this.active>0){
      this.active--
      for(const v of this.drives){
        if(!v.left)continue
        v.left--
        const j=v.age++,w=v.width
        if(j<w){
          const impulse=(1-Math.cos(TAU*j/w))/w
          for(let i=0;i<plate.n;i++){
            plate.u[i]+=impulse*v.metal[i]
            this.crown.u[i]+=impulse*v.bloom[i]
          }
        }
        const a=v.omega*j
        const noise=Math.sin(1.61*a)+.45*Math.sin(2.26*a)
        const head=v.head*Math.exp(-j*v.loss)*(Math.sin(a)+.44*noise)
        l+=head*(1-v.pan);r+=head*(1+v.pan)
      }
    }
    this.crown.ring()
    this.l=l+this.crown.left;this.r=r+this.crown.right
  }
}

export class Tide {
  constructor(sr=48000,take='swing'){
    this.sr=sr; this.take=take
    this.frame=this.ticks=0
    this.seed=37610032
    this.plate=new Modes(sr,bronze)
    this.white=new Shells(sr)
    this.gates=Array.from({length:N},(_,i)=>new Hinge(i,sr))
    this.room=new Chamber(sr)
    this.pearl=[]
    this.head=new Int32Array(32*32)
    this.tx=this.ty=this.x=this.y=0
    this.tap=this.flow=this.stream=0
    this.atX=-.16; this.atY=-.2; this.height=.38
    this.bassL=this.bassR=0
    this.hp=1-Math.exp(-TAU*23/sr)
    this.events=0; this.fuzz=10283
    this.slots=Array.from({length:Math.ceil(sr/HZ)+1},()=>[])
    this.free=[];this.cursor=0
    for(let i=0;i<bronze.length;i++) this.plate.pan(i,.53*Math.sin(2.35*i))

  }
  rand(){
    let n=this.seed|0
    n^=n<<13; n^=n>>>17; n^=n<<5
    this.seed=n
    return (n>>>0)/4294967296
  }
  drop(x=this.atX,y=this.atY,height=this.height){
    // One shallow layer in an inlet cup. Leave enough open skin to travel.
    if(this.pearl.length>=Math.floor(.28/(R*R)))return
    const a=this.rand()*TAU,v=.13*this.rand()
    const s=Math.max(1,Math.hypot(x,y)/.94)
    this.pearl.push({x:x/s,y:y/s,z:height,vx:v*Math.sin(a),vy:v*Math.cos(a),vz:0,flash:0,next:-1,path:0,track:0,contacts:0})
  }
  hit(x,y,kind=0,force=.65){
    if(!heads[kind]||!Number.isFinite(x+y+force)||force<=0)return
    const norm=Math.max(1,Math.hypot(x,y))
    this.hammer??=new Hammer(this.sr)
    this.hammer.hit(this,x/norm,y/norm,kind,Math.min(force,1))
  }
  contact(b,energy,kind) {
    if(kind){
      ++this.events
      b.flash=Math.min(1,energy*1.7)
    }
    this.fuzz=Math.imul(1664525,this.fuzz)+1013904223|0
    const k=(this.cursor+((this.fuzz>>>0)/4294967296*this.sr/HZ|0))%this.slots.length
    const ev=this.free.pop()||{}
    ev.hash=this.fuzz>>>0
    ev.x=b.x;ev.y=b.y;ev.energy=energy;ev.kind=kind
    this.slots[k].push(ev)
  }
  strike({x,y,energy,kind,hash}) {
    const roll=kind===0,lip=kind===2,clash=kind===3
    const level=energy/Math.sqrt(1+.32*this.tap)
    const theta=Math.atan2(y,x), r=Math.sqrt(x*x+y*y)
    this.tap+=energy*energy
    const plate=this.plate
    for(let i=0;i<plate.n;i++){
      const n=bronze[i][3], j=bronze[i][4]
      const shape=Math.cos(n*theta+.86*i)*Math.cos((j+.36)*Math.PI*r)*(n?Math.min(1,2*r):1)
      const top=roll?1/(1+.0009*i*i):1
      plate.u[i]+=level*shape*top*(clash?.16:lip?.41:1)
    }
    if(roll&&energy>.008)this.white.hit(hash,x,level*.56)
    if(!roll){
      this.white.hit(hash,x,level*(clash?1.27:lip?.72:.96))
    }
    if(this.take==='bare')return
    for(const g of this.gates){
      const d=Math.max(0,x*g.x+y*g.y)
      const weight=d**6+.017*(1-r)
      g.charge+=weight*level*(lip?1.25:.46)
    }
  }
  tick(){
    const beads=this.pearl
    this.tap*=.962
    this.x+=.046*(this.tx-this.x); this.y+=.046*(this.ty-this.y)
    this.stream+=this.flow*DT
    while(this.stream>=1){
      this.stream--
      this.drop(this.atX+.42*(this.rand()-.5),this.atY+.42*(this.rand()-.5),this.height*(.6+.55*this.rand()))
    }
    const head=this.head
    head.fill(-1)
    for(let i=0;i<beads.length;i++){
      const b=beads[i]
      b.flash*=.955; b.contacts=0
      if(b.kick&&--b.delay<=0){
        b.vz=b.kick;b.kick=0
        b.z=b.vz*DT*.5
        b.flash=Math.max(b.flash,b.vz)
      }
      const air=b.z>0
      if(air){
        b.vz-=7*DT
        b.z+=DT*b.vz
        if(b.z<=0){
          this.contact(b,Math.min(1.18,-b.vz*.39)*(b.rattle??1),1)
          b.vz=b.vz<-.34?-b.vz*.55:0
          b.z=b.vz*DT*.25
          if(!b.vz)b.rattle=undefined
        }
      }else{
        const r2=b.x*b.x+b.y*b.y
        const k=.128+.052*r2**4
        b.vx+=7*DT*(this.x*.41-k*b.x)
        b.vy+=7*DT*(this.y*.41-k*b.y)
        const v=Math.sqrt(b.vx*b.vx+b.vy*b.vy)
        const loss=.157*DT
        const damp=v>loss?(1-loss/v)*.9988:0
        b.vx*=damp; b.vy*=damp
        b.path+=v*DT
        if(b.path>=b.track && v>.094){
          b.path-=b.track
          b.track=.009*(.78+.44*this.rand())
          this.contact(b,.029*v*(this.rand()-.46),0)
        }
      }
      b.x+=DT*b.vx; b.y+=DT*b.vy
      const cell=Math.floor((b.x+1.06)/D)+32*Math.floor((b.y+1.06)/D)
      if(this.take!=="ghost")for(let j=cell-32;j<=cell+32;j+=32)for(let k=j-1;k<=j+1;k++){
        for(let p=head[k];p>=0;p=beads[p].next){
          const c=beads[p],dx=b.x-c.x,dy=b.y-c.y
          const r2=dx*dx+dy*dy
          if(r2>=D*D||Math.abs(b.z-c.z)>.05||r2<1e-14)continue
          const r=Math.sqrt(r2),nx=dx/r,ny=dy/r
          b.contacts++; c.contacts++
          const overlap=(D-r)*.47
          b.x+=overlap*nx; b.y+=overlap*ny; c.x-=overlap*nx; c.y-=overlap*ny
          const dot=(b.vx-c.vx)*nx+(b.vy-c.vy)*ny
          if(dot<0){
            const j=(dot<-.06?.81:.5)*dot
            b.vx-=j*nx; b.vy-=j*ny; c.vx+=j*nx; c.vy+=j*ny
            if(dot<-.18)this.contact(b,-dot*.23,3)
          }
        }
      }
      b.next=head[cell];head[cell]=i
    }
    for(const b of beads){
      const r2=b.x*b.x+b.y*b.y
      if(r2>LIP*LIP){
        const r=Math.sqrt(r2),nx=b.x/r,ny=b.y/r
        b.contacts+=2
        b.x=nx*LIP;b.y=ny*LIP
        const dot=nx*b.vx+ny*b.vy
        if(dot>0){
          const j=dot*(dot>.08?1.59:1)
          b.vx-=j*nx; b.vy-=j*ny
          if(dot>.128)this.contact(b,dot*.36,2)
        }
      }
      // Friction in a loaded contact network dissipates sub-impact motion.
      if(b.contacts>=3&&b.vx*b.vx+b.vy*b.vy<.0144){b.vx*=.38;b.vy*=.38}
      for(const g of this.gates){
        const d=Math.max(0,g.x*b.x+g.y*b.y)
        const d2=d*d
        if(!b.z)g.load+=d2*d2*d2
      }
    }
    for(const g of this.gates)g.step(this.take)
  }
  render(l,r) {
    const {plate,white,gates,room,sr}=this
    for(let i=0;i<l.length;i++){
      if(this.frame*HZ>=sr*this.ticks){
        if(this.score)this.score(this,this.ticks/HZ)
        this.tick()
        this.ticks++
      }
      this.frame++
      const bucket=this.slots[this.cursor]
      while(bucket.length){
        const ev=bucket.pop()
        this.strike(ev)
        this.free.push(ev)
      }
      if(++this.cursor===this.slots.length)this.cursor=0
      if(this.hammer)this.hammer.drive(plate)
      plate.ring();white.ring()
      let a=plate.left+white.a,b=plate.right+white.b
      if(this.hammer){a+=this.hammer.l;b+=this.hammer.r}
      for(const g of gates){
        g.m.ring()
        a+=g.m.left;b+=g.m.right
      }
      if(this.take!=='dry'){
        room.ring(a,b)
        a+=.46*room.left;b+=.46*room.right
      }
      this.bassL+=this.hp*(a-this.bassL);this.bassR+=this.hp*(b-this.bassR)
      l[i]=.83*Math.tanh(.27*(a-this.bassL))
      r[i]=.83*Math.tanh(.27*(b-this.bassR))
    }
  }
}
