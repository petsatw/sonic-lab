import {names,colors,kinds,scenes} from './score.mjs'
export const $=id=>document.getElementById(id)
export const fmt=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const sceneOf=t=>scenes.findLastIndex(s=>t>=s[0])
export function timeline(s,peaks,select,seek,toggle){
 let span=600,left=0,drag=null,w,h,lh,top
 const cv=$('timeline'),c=cv.getContext('2d')
 const x=t=>(t-left)/span*w
 const labels=names.map((name,j)=>{
   const el=document.createElement('div')
   el.className='lane';el.style.setProperty('--color',colors[j])
   el.innerHTML='<button class="name">'+name+'</button><button title="Mute '+name+'">M</button><button title="Solo '+name+'">S</button>'
   el.children[0].onclick=()=>select(j,s.a,s.b)
   el.children[1].onclick=()=>toggle('mute',j)
   el.children[2].onclick=()=>toggle('solo',j)
   $('labels').append(el);return el
 })
 function line(x,y,X,Y,ink){c.strokeStyle=ink;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
 function draw(){
   const d=Math.min(2,devicePixelRatio||1)
   w=cv.clientWidth;h=cv.clientHeight;top=labels[0].previousElementSibling.offsetHeight;lh=(h-top)/6
   cv.width=w*d;cv.height=h*d;c.scale(d,d)
   $('pan').disabled=span===600;$('pan').max=600-span;$('pan').value=left
   $('zoom').textContent=fmt(span)+' view'
   $('minus').disabled=span===600;$('plus').disabled=span<=10
   const m=s.mix
   c.font='11px Menlo,monospace';c.textBaseline='middle'
   const step=[1,2,5,10,15,30,60,120,180,300].find(n=>n*w/span>=58)||600
   for(let t=0;t<=600;t+=step){
     line(x(t)+.5,0,x(t)+.5,h,'#33414a9e')
     c.fillStyle='#a1b0ba';c.fillText(fmt(t),x(t)+5,14)
   }
   scenes.forEach(([a,name],i)=>{
     const X=x(a),Y=x(scenes[i+1]?.[0]||600)
     if(Y<0||X>w)return
     c.fillStyle=i===2||i===4?'#483338':'#233139'
     c.fillRect(X+1,29,Y-X-2,32)
     c.fillStyle=i===2||i===4?'#e3b49a':'#bccfce'
     c.font='12px system-ui'
     const room=Y-Math.max(0,X)
     if(room>24)c.fillText(room>c.measureText(name).width+16?name:'0'+(i+1),Math.max(0,X)+8,45)
     line(X,61,X,h,'#46545d88')
   })
   c.fillStyle='#d1fff604';c.fillRect(x(s.a),top,x(s.b)-x(s.a),h-top)
   for(let j=0;j<6;j++){
     const el=labels[j],y=top+j*lh,col=colors[j],mid=y+lh/2
     el.classList.toggle('focus',j===s.j)
     for(let i=1;i<=2;i++)el.children[i].setAttribute('aria-pressed',m[i===1?'mute':'solo'].includes(j))
     const silent=m.mute.includes(j)||m.solo.length&&!m.solo.includes(j)
     if(s.j===j){c.fillStyle=col+'0c';c.fillRect(0,y,w,lh)}
     c.globalAlpha=silent?.23:1
     const edits=m.edits.filter(e=>e.track===j)
     const data=peaks[j?s.v+kinds[j]:'salt']
     line(0,mid,w,mid,col+'26')
     const vals=[]
     for(let a=0;a<w;a++){
       const time=left+a*span/w
       let src=data,db=m.levels[j],offset=0
       for(const e of edits)if(e.a<=time&&time<e.b){
         if(e.take){src=e.peaks;offset=e.a;db=m.levels[j]}
         if(e.from!=null){src=peaks[e.from+kinds[j]];offset=0;db=m.levels[j]}
         db+=e.db||0
       }
       let peak=0
       for(let z=Math.floor((time-offset)*10);z<Math.ceil((time-offset+span/w)*10);z++)peak=Math.max(peak,src?.[z]||0)
       vals.push(Math.min(.405,peak*[.0018,.0021,.0039,.0044,.0044,.0043][j]*10**(db/46))*lh)
     }
     const grad=c.createLinearGradient(0,y,0,y+lh)
     grad.addColorStop(0,col+'44');grad.addColorStop(.5,col+'e4');grad.addColorStop(1,col+'55')
     c.fillStyle=grad;c.beginPath()
     vals.forEach((p,i)=>c.lineTo(i,mid-p))
     for(let i=vals.length-1;i>=0;i--)c.lineTo(i,mid+vals[i])
     c.closePath();c.fill()
     for(const e of edits){
       c.fillStyle=col+'24';c.fillRect(x(e.a),y+2,x(e.b)-x(e.a),lh-4)
       c.fillStyle=col;c.fillRect(x(e.a),y+2,x(e.b)-x(e.a),2)
     }
     c.globalAlpha=1
     line(0,y+lh-.5,w,y+lh-.5,'#303c45')
     if(j===s.j){
       c.fillStyle=col+'20';c.fillRect(x(s.a),y+1,x(s.b)-x(s.a),lh-2)
       c.strokeStyle=col;c.strokeRect(x(s.a)+.5,y+1,x(s.b)-x(s.a)-1,lh-2)
     }
   }
   for(const n of m.notes){c.fillStyle='#f7c588';c.fillRect(x(n.a),top+lh*n.track+2,6,7)}
   cursor(s.time)
 }
 function cursor(t){
   $('line').style.left=((t-left)/span*100)+'%'
   if(s.playing&&(t>left+span||t<left)&&t<600&&!drag&&span<600){
     left=clamp(Math.floor(t-span*.1),0,600-span);draw()
   }
 }
 const at=e=>clamp(Math.round(left+(e.clientX-cv.getBoundingClientRect().left)*span/w),0,600)
 cv.onpointerdown=e=>{
   if(e.button!==0)return
   const t=Math.min(599,at(e)),j=Math.floor((e.clientY-cv.getBoundingClientRect().top-top)/lh)
   if(j<0){
     if(e.clientY-cv.getBoundingClientRect().top>28){const i=sceneOf(t);select(s.j,scenes[i][0],scenes[i+1]?.[0]||600);seek(s.a)}
     else seek(t)
     return
   }
   drag={t,j:Math.min(5,j),x:e.clientX};cv.setPointerCapture(e.pointerId)
 }
 cv.onpointermove=e=>{
   if(!drag)return
   const b=at(e)
   if(b!==drag.t&&Math.abs(e.clientX-drag.x)>3){
     s.j=drag.j;s.a=Math.min(drag.t,b);s.b=Math.max(drag.t,b);drag.moved=true;draw()
   }
 }
 cv.onpointercancel=cv.onpointerup=()=>{
   if(!drag)return
   const {j,t,moved}=drag;drag=null
   if(moved)select(j,s.a,s.b)
   else{select(j,s.a,s.b);seek(t)}
 }
 function zoom(z){
   span=clamp(z,10,600)
   const middle=s.time>=s.a&&s.time<s.b?s.time:(s.a+s.b)/2
   left=clamp(Math.floor(middle-span*.5),0,600-span);draw()
 }
 $('fit').onclick=()=>zoom(600);$('plus').onclick=()=>zoom(Math.ceil(span/2));$('minus').onclick=()=>zoom(span*2)
 $('pan').oninput=e=>{left=+e.target.value;draw()}
 new ResizeObserver(draw).observe(cv)
 return {draw,cursor}
}
