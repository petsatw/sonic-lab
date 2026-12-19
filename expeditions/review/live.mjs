// Feed the same modules that the audio thread loads. This exercises the message boundary,
// numerical output and agreement with reference audio, without measuring browser scheduling.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const models=[
  ['tar','processor','study'],
  ['rime','processor',null],
  ['pearl','worklet',{op:'study'}]
]
const results=[]
for(const [dir,moduleName,msg] of models) {
  let Processor
  globalThis.AudioWorkletProcessor=class {constructor(){this.port={postMessage:()=>{}}}}
  globalThis.registerProcessor=(_,proc)=>{Processor=proc}
  await import('../'+dir+'/'+moduleName+'.mjs')
  for(const rate of [44100,48000,96000]){
    globalThis.sampleRate=rate
    const run=new Processor({processorOptions:{playStudy:true,dive:.4}})
    if(msg)run.port.onmessage({data:msg})
    const l=new Float32Array(128),r=l.slice(),block=[[l,r]]
    const count=rate*16, pcm=new Float32Array(count*2)
    let peak=0,sq=0,dc=0,side=0,reports=0
    run.port.postMessage=()=>reports++
    const start=performance.now()
    for(let frame=0;frame<count;frame+=128){
      l.fill(0);r.fill(0);run.process([],block,{})
      for(let j=0;j<128&&frame+j<count;j++){
        peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
        const i=2*(frame+j)
        pcm[i]=l[j];pcm[i+1]=r[j]
        sq+=l[j]**2+r[j]**2;dc+=l[j]+r[j];side+=(l[j]-r[j])**2
      }
    }
    const time=performance.now()-start
    const result={dir,rate,peak,rms:Math.sqrt(sq/pcm.length),dc:dc/pcm.length,stereoDifference:Math.sqrt(side/count),reports,seconds:time/1000,hash:createHash('sha256').update(pcm).digest('hex')}
    assert(peak>0&&peak<1&&sq>0&&side>0&&reports>1,JSON.stringify(result))
    if(rate===48000&&process.argv.includes('--compare')){
      const file=fileURLToPath(new URL('../'+dir+'/study.wav',import.meta.url))
      const raw=spawnSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-'],{maxBuffer:8e6})
      assert.equal(raw.status,0)
      assert.equal(raw.stdout.length,pcm.byteLength)
      // The ice reference has a 400 ms file-end fade. Verify the raw signal too.
      const fade=dir==='rime'?.4:0
      let worst=0,err=0,dot=0,power=0,rawDot=0,refPower=0
      for(let i=0;i<pcm.length;i++){
        const x=raw.stdout.readFloatLE(i*4)
        const expected=pcm[i]*(fade?Math.min(1,(count-1-(i>>1))/(fade*rate)):1)
        const d=x-expected;worst=Math.max(worst,Math.abs(d));err+=d*d;dot+=x*expected;power+=x*x
        rawDot+=x*pcm[i];refPower+=expected*expected
      }
      Object.assign(result,{rawCorrelation:rawDot/Math.sqrt(sq*power),fileFadeSeconds:fade,worstDifference:worst,correlation:dot/Math.sqrt(refPower*power),errorRMS:Math.sqrt(err/pcm.length)})
    }
    results.push(result)
    console.log(dir,rate,peak.toFixed(3),result.rms.toFixed(4),result.seconds.toFixed(3),result.correlation?.toFixed(8)??'')
  }
}
if(process.argv.includes('--compare')){
  writeFileSync(new URL('./live.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
  assert(results.filter(r=>r.rate===48000).every(r=>r.correlation>.99999 && r.worstDifference<.00005),'Reference mismatch')
}
