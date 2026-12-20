class VesselProcessor extends AudioWorkletProcessor{
  constructor(){
    super();
    const rack=this.rack=new Rack(sampleRate);
    this.ticks=0;this.record=null;this.count=0;this.peak=0;
    this.port.onmessage=({data:d})=>{
      if(d.type==='select')rack.select(d.id,d.s);
      if(d.type==='gesture'){
        if(this.record)this.record.events.push([this.count/sampleRate,d.p]);
        rack.live.apply(d.p);
      }
      if(d.type==='preview'&&rack.playing&&rack.band.length===1){
        const p=rack.band[0];
        Object.assign(p.events[0][1],d.patch);
        p.apply(d.patch);
      }
      if(d.type==='record'){
        rack.select(d.id,d.s);
        this.record={id:d.id,events:[[0,d.s]]};this.count=0;
        this.max=Math.round((d.score?d.score.duration:300)*sampleRate);
        if(d.score)rack.load(d.score,false);else rack.stop();
      }
      if(d.type==='end')this.finish();
      if(d.type==='play')rack.load(d.score,d.loop);
      if(d.type==='loop')rack.loop=d.loop;
      if(d.type==='stop')rack.stop();
    };
  }
  finish(){
    if(!this.record)return;
    this.port.postMessage({track:this.record,duration:Math.max(.25,Math.min(this.count,this.max)/sampleRate)});
    this.record=null;this.rack.stop();
  }
  process(_,outputs){
    const [l,r]=outputs[0],rack=this.rack;
    rack.process(l,r);
    for(let i=0;i<l.length;i++)this.peak=Math.max(this.peak,Math.abs(l[i]),Math.abs(r[i]));
    if(this.record){this.count+=l.length;if(this.count>=this.max)this.finish()}
    if(++this.ticks%10===0){
      this.port.postMessage({peak:this.peak,time:(this.record?this.count:rack.frame)/sampleRate,playing:rack.playing,state:rack.band[0]?.s});
      this.peak=0;
    }
    return true;
  }
}
registerProcessor('vessels',VesselProcessor);
