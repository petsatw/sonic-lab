const PI=Math.PI,TAU=2*PI
const R=339,C=480
const offscreen=(w,h)=>{
  const d=document.createElement('canvas')
  d.width=w; d.height=h
  return d.getContext('2d')
}
function circle(c,x,y,r,fill,stroke,width=1){
  c.beginPath();c.arc(x,y,r,0,TAU)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function gradient(g,...colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function bronze(){
  const d=offscreen(2*C,2*C),data=d.createImageData(2*C,2*C)
  let seed=57
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const grooves=Array.from({length:1000},()=>24*(rand()-.5))
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){
    const r=Math.sqrt(x*x+y*y),u=r/R
    if(u>1)continue
    const i=((y+C)*2*C+x+C)*4,a=Math.atan2(y,x)
    const swirl=Math.sin(.038*x+Math.sin(y*.037))+Math.cos(.052*y)+.45*Math.sin(.15*x+.24*y)
    const ox=.22*swirl+u**4
    const glint=(.5+.5*Math.sin(2*a+.5))**4+(.5+.5*Math.cos(3*a+1.2))**6*.51
    const light=23*glint*Math.min(1,u*4)-.07*(x+y)+10*Math.cos(a*5-.17)
    const shade=27*Math.cos(u*PI*.9)-67*u**28
    const brush=grooves[Math.floor(r*1.5+swirl*.3)+1]+(rand()-.5)*15
    const b=light+shade+brush
    data.data[i]=124+b-33*ox
    data.data[i+1]=84+b*.89-6*ox
    data.data[i+2]=52+b*.7+8*ox
    data.data[i+3]=255
  }
  d.putImageData(data,0,0)
  d.translate(C,C)
  for(const r of [64,124,201,277,315,325]){
    circle(d,0,0,r,null,'#220e0561',1.1)
    circle(d,0,0,r+1.5,null,'#ffedc938',1)
  }
  for(let i=0;i<72;i++){
    d.rotate(TAU/72)
    d.fillStyle=i%6?'#ddbd884d':'#f9cf87af'; d.fillRect(-.75,315,1.5,i%6?4:10)
  }
  circle(d,0,0,5,'#3a2418','#ffdfae94',1.6)
  circle(d,0,0,R,null,'#281c14',9)
  const rim=gradient(d.createLinearGradient(-235,-235,235,235),'#ffdfa4','#916538','#f0cc8c','#846037','#563b2a','#c49253')
  circle(d,0,0,R+3,null,rim,8)
  circle(d,0,0,R+9,null,'#ccb3898a',1)
  return d.canvas
}
function pearl(){
  const d=offscreen(110,110)
  const g=d.createRadialGradient(38,34,4,53,53,50)
  gradient(g,'#ffffff','#fffef2','#f6e6ce','#d1cfce','#90908c','#ead8ac')
  circle(d,55,55,49,g,'#fcf6c2',2)
  circle(d,36,29,8,'#fff')
  circle(d,67,85,4,'#f7bb9eaf')
  return d.canvas
}
function sector(c,inner,outer,a,fill,stroke){
  c.beginPath()
  c.arc(0,0,outer,-a,a)
  c.arc(0,0,inner,a,-a,true)
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke()}
}
function shutter(c,i,q,e){
  c.save()
  const a=TAU*(i+.5)/12
  c.rotate(a)
  const width=PI/12-.017
  sector(c,360,427,width,'#0a1010','#62503b')
  const reach=362+43*Math.abs(q)
  const s=.54+.46*Math.cos(a+2.3-2.6*q)
  const g=gradient(c.createLinearGradient(reach,-65,425,65),'#634c30','#af8953','#816235','#cba269','#65452a')
  c.globalAlpha=.34+.5*s+e*.16
  sector(c,reach,424,width-.002,g,'#f2cb90')
  c.globalAlpha=.08+.26*e
  sector(c,reach,424,width-.002,q>0?'#ffd795':'#f9d392')
  c.globalAlpha=1
  sector(c,reach+2,reach+5,width-.002,'#f2d09299')
  for(let z=reach+7;z<419;z+=5)sector(c,z,z+.9,width-.016,'#392b1e5c')
  for(const t of [-.19,.19]){
    c.save();c.rotate(t)
    circle(c,424,0,7,'#1a1e18','#ac8654')
    circle(c,424,0,3.2,'#ebc880')
    c.restore()
  }
  if(e>.01)circle(c,445,0,3.5+2*e,'rgba(174,236,222,'+e+')')
  c.restore()
}
const colors=[
  ['#fff6de','#deceae','#7e684f'],
  ['#9da5a6','#343b40','#080b0e'],
  ['#ffd69b','#c48645','#68321a'],
  ['#ffffff','#abb9c6','#39424c','#d1e7f4']
]
function mallet(c,aim){
  c.save()
  const hit=aim.hit,t=hit?(performance.now()-hit.start)/1000:1
  if(t<.53){
    c.save()
    circle(c,0,0,R-3)
    c.clip()
    for(let i=0;i<3;i++){
      const u=(t-i*.055)/.53
      if(u<0)continue
      c.globalAlpha=(1-u)**2*(.35+.65*hit.force)
      circle(c,R*hit.x,R*hit.y,12+510*u,null,'#ffe6b5',3-i*.55)
    }
    c.restore()
  }
  c.translate(aim.x*R,aim.y*R)
  const radius=[25,20,17,14][aim.kind]
  const offset=16*Math.min(1,t/.12)
  const side=aim.x>.74?-1:1
  circle(c,0,0,5,'#fff9e3','#3d2e1f',2)
  circle(c,0,0,radius+8,null,'#fff2d1cb',2)
  c.translate(side*offset,-offset)
  c.rotate(side*.76)
  c.shadowColor='#170e0a88';c.shadowBlur=9;c.shadowOffsetY=6
  c.fillStyle=gradient(c.createLinearGradient(-5,0,5,0),'#754727','#fad593','#94592e')
  c.fillRect(-5,-100,10,96)
  c.fillStyle='#9d865c';c.fillRect(-6,-radius-12,12,12)
  const g=gradient(c.createRadialGradient(-radius*.35,-radius*.49,0,0,0,radius),...colors[aim.kind])
  circle(c,0,0,radius,g,'#fff2dc96',1.5)
  c.restore()
}
export function dial(canvas){
  const c=canvas.getContext('2d'),skin=bronze(),bead=pearl()
  function paint(state,preview,aim){
    const p=window.devicePixelRatio||1
    const w=Math.min(1700,Math.max(320,Math.round(canvas.clientWidth*p)))
    if(canvas.width!==w||canvas.height!==w)canvas.width=canvas.height=w
    c.setTransform(w/960,0,0,w/960,w/2,w/2)
    c.clearRect(-C,-C,C*2,C*2)
    const [tx,ty,px,py]=state
    const tilt=Math.hypot(tx,ty)
    circle(c,0,0,434,'#0d1616','#a992625c',1.5)
    circle(c,0,0,353,null,'#8d6b4590')
    for(let i=0;i<120;i++){
      c.rotate(TAU/120)
      c.fillStyle=i%10?'#85958b8a':'#d8c995c5'
      c.fillRect(-.8,442,1.6,i%10?5:13)
    }
    for(let i=0;i<12;i++)shutter(c,i,state[8+i*2],state[9+i*2])
    if(tilt>.01){
      const a=Math.atan2(ty,tx)
      c.save();c.rotate(a)
      c.beginPath();c.arc(0,0,460,-tilt,tilt);c.strokeStyle='#a4d7c9';c.lineWidth=3;c.stroke()
      c.fillStyle='#d0f5e9';c.beginPath();c.moveTo(444,0);c.lineTo(470,-10);c.lineTo(470,10);c.fill()
      c.restore()
    }
    c.drawImage(skin,-C,-C)
    if(tilt>.01){
      const g=gradient(c.createLinearGradient(-R*tx/tilt,-R*ty/tilt,R*tx/tilt,R*ty/tilt),'#ffd89d4f','#00000000','#061e2080')
      c.globalAlpha=Math.min(1,tilt);circle(c,0,0,R-4,g);c.globalAlpha=1
    }
    if(!aim){
    c.save();c.translate(R*px,R*py)
    c.setLineDash([5,6])
    circle(c,0,0,24,null,'#fff8d9bf',2)
    c.setLineDash([])
    if(preview){
      circle(c,0,0,12,'#2413045e')
      c.drawImage(bead,-23,-44,35,35)
      c.font='500 21px -apple-system, sans-serif'
      c.fillStyle='#fff7dc';c.fillText('Tap to drop',40,7)
    }
    c.restore()
    }
    for(let i=32;i<state.length;i+=4){
      const x=R*state[i],y=R*state[i+1],z=state[i+2],e=state[i+3]
      const g=c.createRadialGradient(x+3,y+5,0,x+3,y+5,18+z*10)
      gradient(g,'#150c06e6','#2514079c','#180e0700')
      circle(c,x+3,y+5,18+z*10,g)
      if(e>.025){
        c.globalAlpha=e
        circle(c,x,y,13+(1-e)*33,null,'#ffe9b872',2)
        c.globalAlpha=1
      }
    }
    for(let i=32;i<state.length;i+=4){
      const z=state[i+2],lift=z+(aim ? .63*Math.sqrt(z) : 0),x=R*state[i]-lift*11,y=R*state[i+1]-lift*61
      const r=13.1*(1+z*.33)
      c.drawImage(bead,x-r,y-r,2*r,2*r)
    }
    if(aim)mallet(c,aim)
  }
  return paint
}

export function preview(canvas){
  const state=new Float32Array(32+4*7)
  state.set([.12,.22,-.23,-.11,0,-1])
  state.set([-.5,.18,0,0, .25,.41,0,0, -.36,.36,0,0, .38,.42,0,0,
             -.21,-.45,0,0, .19,.5,0,0, .55,-.14,0,0],32)
  dial(canvas)(state,false)
}
