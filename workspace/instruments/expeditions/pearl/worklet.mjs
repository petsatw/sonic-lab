import {Tide} from './tide.mjs'
import {study} from './study.mjs'
class Basin extends AudioWorkletProcessor {
  constructor(){
    super()
    this.sim=new Tide(sampleRate)
    this.next=0
    this.port.onmessage=({data})=>{
      const m=this.sim
      if(data.op==='prepare')return
      if(data.op==='record'){
        this.capture={pending:[],start:data.start,left:data.frames,used:0,block:new Float32Array(8192)}
        return
      }
      if(data.op==='end'){
        if(this.capture)this.flush(true)
        return
      }
      if(data.op==='stop'){this.dead=true;return}
      if(this.capture&&currentFrame<this.capture.start){
        this.capture.pending.push(data)
        return
      }
      if(this.capture)this.port.postMessage({op:'event',frame:currentFrame-this.capture.start,gesture:data})
      if(data.op==='study'){
        this.sim=new Tide(sampleRate)
        this.sim.score=study
        this.next=0
        return
      }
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
  flush(done){
    const {block,used}=this.capture
    this.port.postMessage({op:'audio',block,used,done},[block.buffer])
    if(done)this.capture=null
    else{this.capture.block=new Float32Array(8192);this.capture.used=0}
  }
  process(_,out){
    if(this.dead)return false
    const take=this.capture
    if(take&&take.pending.length&&currentFrame>=take.start){
      for(const data of take.pending)this.port.onmessage({data})
      take.pending.length=0
    }
    const m=this.sim
    m.render(out[0][0],out[0][1])
    if(this.capture){
      const c=this.capture,[l,r]=out[0]
      for(let i=Math.max(0,c.start-currentFrame);i<l.length;i++){
        c.block[c.used++]=l[i]
        c.block[c.used++]=r[i]
        if(!--c.left){this.flush(true);break}
        if(c.used===c.block.length)this.flush(false)
      }
    }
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
