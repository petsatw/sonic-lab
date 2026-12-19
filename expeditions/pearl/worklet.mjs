import {Tide} from './tide.mjs'
import {study} from './study.mjs'
class Basin extends AudioWorkletProcessor {
  constructor(){
    super()
    this.sim=new Tide(sampleRate)
    this.next=0
    this.port.onmessage=({data})=>{
      const m=this.sim
      if(data.op==='study'){
        this.sim=new Tide(sampleRate)
        this.sim.score=study
        this.next=0
        return
      }
      if(data.op==="stop"){this.dead=true;return}
      if(m.score)m.flow=0
      m.score=null
      switch(data.op){
        case 'hit':
          m.hit(data.x,data.y,data.kind,data.force)
          break
        case 'tap':
          if(data.x!==undefined){m.atX=data.x;m.atY=data.y}
          m.drop(m.atX,m.atY,data.height)
          break
        case 'tilt':
          m.tx=data.x;m.ty=data.y
          break
        case 'inlet':
          m.atX=data.x;m.atY=data.y
          break
        case 'pour':
          if(!m.flow)m.stream=0
          m.flow=data.flow
          m.height=data.height
          break
        case 'empty':
          m.flow=0
          m.pearl.length=0
          break
      }
    }
  }
  process(_,out){
    if(this.dead)return false
    const m=this.sim
    m.render(out[0][0],out[0][1])
    if(m.score&&m.frame>=16*sampleRate)m.score=null
    if(m.frame>=this.next){
      this.next=m.frame+sampleRate/44
      const state=new Float32Array(8+12*2+4*m.pearl.length)
      state.set([m.x,m.y,m.atX,m.atY,m.flow,m.score?m.frame/sampleRate:-1,m.tx,m.ty])
      let i=8
      for(const g of m.gates){
        state[i++]=Math.tanh(g.q)
        state[i++]=Math.min(1,Math.abs(g.m.u[0])+Math.abs(g.m.v[0]))
      }
      for(const b of m.pearl){
        state[i++]=b.x; state[i++]=b.y; state[i++]=b.z; state[i++]=b.flash
      }
      this.port.postMessage(state,[state.buffer])
    }
    return true
  }
}
registerProcessor('basin',Basin)
