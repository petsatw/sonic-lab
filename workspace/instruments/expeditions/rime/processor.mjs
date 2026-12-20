import {Rift, N} from './ice.mjs'
import {study} from './study.mjs'

class Shelf extends AudioWorkletProcessor {
  constructor({processorOptions:{playStudy,dive,through=0}}) {
    super()
    this.ice=new Rift(sampleRate)
    this.ice.dive=dive
    this.ice.through(through,true)
    this.studying=playStudy
    this.frame=0
    this.travel=0
    this.dir=1
    this.queue=[]
    this.port.onmessage=({data})=>this.queue.push(data)
    this.stress=new Float32Array(N)
  }
  process(_,[[l,r]]) {
    const a=this.ice
    if(this.studying) {
      study(a,this.frame)
      if(this.frame*128>=16*sampleRate) this.studying=false
    }
    while(this.queue.length) {
      const e=this.queue.shift()
      if(e.type==='through'){a.through(e.amount);continue}
      this.studying=false
      if(e.type==='water') a.dive=e.dive
      if(e.type==='break') a.break(e.x)
      if(e.type==='finger'){
        this.travel=e.drift
        a.touch(e.x,e.y,e.down)
        if(a.hit) break
      }
    }
    if(this.travel) {
      const x=a.x+this.dir*(.032+.047*(.5+.5*Math.sin(a.t*1.1)))*l.length/sampleRate
      if(x<.01||x>.99)this.dir*=-1
      a.touch(x,a.y)
    }
    a.render(l,r)
    if(this.frame++%Math.max(1,Math.round(sampleRate/128/30))===0) {
      for(let i=0;i<N;i++)this.stress[i]=Math.min(1,a.stress[i]/a.strength(i))
      this.port.postMessage({x:a.x,y:a.y,down:a.down,load:a.load,scar:a.scar,tide:a.tide,dive:a.dive,
        weight:a.weight,flash:a.flash,stress:this.stress,study:this.studying,time:a.t})
    }
    return true
  }
}
registerProcessor('shelf',Shelf)
