// Only the basin output is captured. Backing audio shares the same clock,
// but goes straight to the speakers so it never gets printed on the track.
export function recordingPanel(root,dialog,session){
  const {frames,rate,backing,save}=session
  const context=new AudioContext({sampleRate:rate,latencyHint:'interactive'})
  const $=id=>root.getElementById(id)
  const bar=document.createElement('div')
  bar.id='recording'
  bar.innerHTML=`<button id="record" class="primary">● Record</button><output id="clock"></output>
    <button id="listen">Listen</button><button id="band" aria-pressed="true">With tracks</button>
    <button id="keep" class="primary">Keep take</button>`
  const header=root.querySelector('header')
  header.insertBefore(bar,header.lastElementChild)
  const info=document.createElement('p')
  info.id='recordInfo';info.role='status';header.append(info)
  const say=text=>info.textContent=text
  const clock=n=>$('clock').textContent=(n/rate).toFixed(1)+' / '+(frames/rate).toFixed(1)+' s'
  let app,busy=false,pass,take,band=true,bed,playing,previous,disposed=false
  const buffer=data=>{
    const b=context.createBuffer(2,data.length/2,rate)
    for(let i=0;i<2;i++){
      const channel=b.getChannelData(i)
      for(let j=0;j<channel.length;j++)channel[j]=data[j*2+i]
    }
    return b
  }
  function play(audio,at){
    if(!audio)return
    const src=context.createBufferSource()
    src.buffer=audio;src.connect(context.destination);src.start(at)
    return src
  }
  function quiet(){
    if(playing){playing.onended=null;playing.stop();playing=null}
    bed?.stop();bed=null
  }
  function refresh(){
    $('record').textContent=pass?'■ Finish':take?'● Retake':'● Record'
    $('record').classList.toggle('active',!!pass)
    $('listen').textContent=playing?'■ Stop':'Listen'
    $('band').textContent=band?'With tracks':'Solo'
    $('band').setAttribute('aria-pressed',String(band))
    $('record').disabled=busy
    $('listen').disabled=$('keep').disabled=busy||!!pass||!take
    $('band').disabled=busy||!!pass||!!playing
    $('study').disabled=busy||!!pass
    $('stop').disabled=busy
    dialog.toggleAttribute('data-unsaved',!!pass||!!take)
  }
  async function prepare(fn){
    if(busy)return
    busy=true;quiet();refresh();say('Getting ready…')
    try{
      await context.resume()
      if(band&&previous===undefined){
        const data=await backing()
        previous=data?buffer(data):null
      }
      if(!disposed)await fn()
    }catch(e){say(e.message)}
    finally{app.release();busy=false;refresh()}
  }
  function finish(){
    if(!pass)return
    app.cancelGestures()
    app.send({op:'end'})
    quiet()
  }
  $('record').onclick=()=>{
    if(pass)return finish()
    app.arm()
    prepare(async()=>{
      await app.send({op:'prepare'})
      if(disposed)return
      if(!app.ready())throw Error('Audio unavailable. Try again.')
      // Schedule the backing and the first live gesture on one render boundary.
      const start=Math.ceil((context.currentTime+.025)*rate/128)*128
      pass={samples:new Float32Array(frames*2),offset:0,events:[]}
      app.send({op:'record',start,frames})
      if(band)bed=play(previous,start/rate)
      clock(0);say('Recording · Finish when you’re ready or play to the end.')
    })
  }
  $('band').onclick=()=>{band=!band;refresh()}
  $('listen').onclick=()=>{
    if(playing){quiet();refresh();say('Stopped');return}
    prepare(()=>{
      app.stop()
      const audio=buffer(take.samples),at=context.currentTime+.05
      playing=play(audio,at)
      if(band)bed=play(previous,at)
      playing.onended=()=>{quiet();refresh();say('Keep this take or try again.')}
      say('Playing your take')
    })
  }
  $('keep').textContent=session.replacing?'Replace passage':'Keep take'
  $('keep').onclick=async()=>{
    quiet();busy=true;refresh();say('Saving stereo performance…')
    try{await save(take);take=null;dialog.close()}
    catch(e){say(e.message)}
    finally{busy=false;refresh()}
  }
  clock(0);refresh()
  say('Play freely. Record captures the basin, including any pearls already in motion.')
  return {
    context,connect(player){app=player},
    canClose(){return !busy&&(!(pass||take)||confirm('Leave without keeping this performance?'))},
    dispose(){disposed=true;pass=null;quiet();context.close()},
    onStop(){
      if(pass){finish();return true}
      quiet();refresh()
    },
    onAudio(message){
      if(!pass)return
      if(message.op==='error'){pass=null;quiet();refresh();say('Recording interrupted. Try again.');return}
      if(message.op==='event'){
        if(message.frame>=0&&message.frame<frames)pass.events.push({frame:message.frame,...message.gesture})
        return
      }
      pass.samples.set(message.block.subarray(0,message.used),pass.offset)
      pass.offset+=message.used
      clock(pass.offset/2)
      if(!message.done)return
      quiet()
      if(pass.samples.some(v=>Math.abs(v)>1e-8)){
        take={samples:pass.samples.subarray(0,pass.offset),events:pass.events}
        say('Listen before keeping. Retake replaces this pass when you play again.')
      }else say('No sound captured. Play the gong or drop a pearl while recording.')
      pass=null;refresh()
    }
  }
}
