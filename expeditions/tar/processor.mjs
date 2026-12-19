import { Mirror } from './engine.mjs'

class Induction extends AudioWorkletProcessor {
  constructor(){
    super()
    this.m=new Mirror(sampleRate)
    this.next=0
    this.playing=false
    this.active=false
    this.port.onmessage=({data})=>{
      if(typeof data==='number'){
        this.m.shift=data
        return
      }
      this.active=true
      if(data==='study'){
        this.m=new Mirror(sampleRate)
        this.next=0
        this.m.play()
        this.playing=true
      }else{
        if(this.m.script)this.m.event()
        this.m.script=null
        this.playing=false
        this.m.event(...data)
      }
    }
  }
  process(_,outputs){
    if(!this.active)return true
    const m=this.m
    m.block(...outputs[0])
    if(m.n>=this.next){
      this.next=m.n+sampleRate/60
      if(m.n>=16*sampleRate)this.playing=false
      const {x,y,h,points,on,charge,energy,flutter,cx,drops,a,b}=m
      this.port.postMessage({x,y,h,points,on,charge,energy,flutter,cx,
        drops:drops.map(({x,dx,size,t,life})=>[x,dx,size,t/life,t]),
        pipes:[a.level,b.level],elapsed:this.playing?m.n/sampleRate:0})
      if(on||this.playing||energy>0||drops.length)this.rest=m.n
      if(m.n-(this.rest||0)>sampleRate*4&&a.level+b.level<1e-5)this.active=false
    }
    return true
  }
}
registerProcessor('induction',Induction)
