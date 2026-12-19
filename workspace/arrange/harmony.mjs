import {scores,colors} from './score.mjs'
import {fmt,$,clamp} from './timeline.mjs'
// Draw the nominal pitch targets, with the actual stereo sum's mid spectrum
// beneath. The plotted lines intentionally leave out glissando overshoot.
export function harmony(root,s,notes,seek){
 root.innerHTML='<div class="row"><span class="tag">Score · 90 seconds</span><span style="color:#b6a6de">▬ Harmonic veil</span><span style="color:#eab490">▬ Kamancha</span><span style="color:#83dce2">· Glass Orrery</span><span class="spacer"></span><span id="chord" class="number"></span></div><canvas id="pitch" aria-label="Scored targets in hertz. Click to seek"></canvas><p>Thin lines show sustained pitches. The bow moves through them. Dots mark bowl strikes. These are original score targets before edits, expression and overlapping fades.</p><div class="row card"><span class="tag">Live spectrum · mono sum</span><span id="freq">Play to inspect the mix</span></div><canvas id="fft" aria-label="Live spectrum from 20 Hz to 8 kHz"></canvas><p>Move across the spectrum to read the frequency and level. Use Dynamics for a targeted cut.</p>'
 const cv=$('pitch'),fft=$('fft')
 function setup(el,h){
   const w=el.clientWidth,d=Math.min(2,devicePixelRatio)
   if(el.width!==Math.floor(w*d)||el.height!==Math.floor(h*d)){el.width=w*d;el.height=h*d}
   const c=el.getContext('2d')
   c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
   c.font='11px Menlo,monospace';c.textBaseline='middle'
   return c
 }
 let a=0,hz=0,last=0,buf
 cv.onclick=e=>seek(Math.round(a+clamp((e.clientX-cv.getBoundingClientRect().left-48)/(cv.clientWidth-52),0,1)*90))
 fft.onpointermove=e=>{hz=20*400**clamp((e.clientX-fft.getBoundingClientRect().left)/fft.clientWidth,0,1)}
 fft.onpointerleave=()=>hz=0
 return (analyzer)=>{
   if(!cv.isConnected||performance.now()-last<65)return
   last=performance.now()
   const c=setup(cv,210),w=cv.clientWidth
   a=clamp(Math.floor(s.time/15)*15-30,0,510)
   const X=t=>48+(w-52)*(t-a)/90,Y=f=>183-63*Math.log2(f/88)
   c.fillStyle='#99a9b3'
   for(let i=0;i<90;i+=15)c.fillText(fmt(a+i),X(a+i),200)
   for(const h of [88,132,176,264,352,528]){
     c.fillStyle='#33414a';c.fillRect(43,Y(h),w-43,1)
     c.fillStyle='#9eacb6';c.fillText(h,4,Y(h))
   }
   c.save();c.beginPath();c.rect(44,0,w-44,190);c.clip()
   c.fillStyle=colors[1];c.globalAlpha=.78
   notes[s.v].forEach(([t,_,p],i)=>{
     for(const f of p)c.fillRect(X(t),Y(f)-1,X(notes[s.v][i+1]?.[0]||600)-X(t),2)
   })
   for(const p of scores[s.v].glass)for(const [t,e] of p.events)if(e.hit){
     c.beginPath();c.arc(X(p.start+t),Y(180.45),4,0,Math.PI*2);c.fillStyle=colors[2];c.fill()
   }
   c.lineWidth=3;c.strokeStyle=colors[3];c.globalAlpha=1
   for(const p of scores[s.v].bow)if(p.start<a+90&&p.start+p.len>a){
     c.beginPath()
     for(const [t,e] of p.events)if(e.rub>.002)c.lineTo(X(p.start+t),Y(176*e.pitch))
     c.stroke()
   }
   c.fillStyle='#fffbd7';c.fillRect(X(s.time),0,1,190);c.restore()
   const g=setup(fft,108),fx=f=>w*Math.log(f/20)/Math.log(400)
   if(analyzer&&s.playing){
     buf??=new Float32Array(analyzer.frequencyBinCount)
     analyzer.getFloatFrequencyData(buf)
     g.fillStyle='#73c3b880';g.beginPath();g.moveTo(0,88)
     for(let i=1;i<buf.length;i++){
       const x=fx(i*48000/analyzer.fftSize)
       if(x>w)break
       g.lineTo(x,clamp(-buf[i]-12,0,88))
     }
     g.lineTo(w,88);g.fill()
   }
   for(const f of [22,44,88,176,352,704,1408,2816,5632]){
     g.fillStyle='#526571';g.fillRect(fx(f),0,1,88);g.fillStyle='#a5b7c3';g.fillText(f,fx(f),98)
   }
   if(hz){
     g.fillStyle='#fff4d2';g.fillRect(fx(hz),0,1,88)
     const db=buf?.[Math.round(hz*analyzer?.fftSize/48000)]
     $('freq').textContent=hz.toFixed(1)+' Hz'+(Number.isFinite(db)&&s.playing?' · '+db.toFixed(1)+' dBFS':'')
   }else $('freq').textContent=s.playing?'Hover for frequency':'Play to inspect the mix'
 }
}
