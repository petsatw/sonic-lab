// Surface and suspended resonators, viewed from just above the oil.
const {sin,cos,PI,min,max,abs,pow}=Math
export function apparatus(el,m,aim){
  const W=el.clientWidth,H=el.clientHeight,dpr=min(2,window.devicePixelRatio||1)
  if(el.width!==Math.round(W*dpr)||el.height!==Math.round(H*dpr)){
    el.width=Math.round(W*dpr)
    el.height=Math.round(H*dpr)
  }
  const c=el.getContext('2d',{alpha:false})
  c.setTransform(dpr,0,0,dpr,0,0)
  const scale=min(W/970,H/460),L=.11*W,S=.78*W,B=H*.69
  function paint(g,colors){
    colors.forEach((v,i)=>Array.isArray(v)?g.addColorStop(...v):g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function linear(x,y,a,b,...colors){return paint(c.createLinearGradient(x,y,a,b),colors)}
  function oval(x,y,a,b,col){
    c.beginPath();c.ellipse(x,y,a,b,0,0,2*PI);c.fillStyle=col;c.fill()
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function line(x,y,a,b,col,w=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  function gleam(x,y,r,from,to){
    let g=c.createRadialGradient(x,y,0,x,y,r)
    paint(g,[from,to]);rect(x-r,y-r,2*r,2*r,g)
  }
  let power=m.charge||0,energy=m.energy||0
  let h=m.h||Array(41).fill(0),spikes=m.points||h
  let gradient=linear(0,0,0,H,'#150f10',[.3,'#4e2820'],[.63,'#ec8644'],[.72,'#8a4226'],[.84,'#321913'],'#140f10')
  rect(0,0,W,H,gradient)
  c.save();c.translate(W*(.45+.1*(m.cx||.5)),H*.62);c.scale(W,H*.79)
  gleam(0,0,.65,'#ffcc7a','#ff994000')
  c.restore()
  rect(0,0,W,H,linear(0,0,W,0,'#100c0dea','#1c0c1020','#50211800','#1c0c1010','#100c0dea'))
  // Fine distance marks across the field
  for(let j=0;j<=60;j++){
    let x=L+S*j/60,y=H*.135
    line(x,y,x,y+(j%10===0?12:j%5===0?7:3),'#ffc08089')
    if(j%10===0){
      line(x,y+22,x,H*.57,'#ffcd911c')
      line(x,H*.82,x,H*.83,'#ffcd91aa')
    }
  }
  for(let j=0;j<6;j++){
    let y=H*(.22+j*.075)
    line(.128*W,y,.128*W+(j%2?4:9),y,'#ffd19e90')
    line(.872*W,y,.872*W-(j%2?4:9),y,'#ffd19e90')
  }
  const brass=['#1e1210','#855240','#271810','#754023','#fcc07e','#8e4823','#391b10','#120c0c','#844329','#fab675']
  const steel=['#362018','#da9261','#614133','#261a18','#171216','#110b0d','#543125','#ce7c45','#40261c']
  function pipe(right){
    c.save();if(right){c.translate(W,0);c.scale(-1,1)}
    const x=L+S*.18,w=min(.043*W,.10*H),y=H*.325
    let level=min(1,(m.pipes?.[right]||0)*8)
    gleam(x,y,w*2.9,'rgba(255,176,98,'+(.22+level*.65)+')','#ffb36200')
    rect(x-w*.38,0,.76*w,y,linear(x-w*.38,0,x+w*.38,0,...steel))
    rect(x-w*.45,y*.46,.9*w,w*.18,linear(x-w*.45,0,x+w*.45,0,...brass))
    for(let i=0;i<4;i++)line(x-w*.42,y*.52+i*2,x+w*.42,y*.52+i*2,'#1c1111aa')
    line(x,y*.03,x,y*.42,'rgba(255,193,103,'+(.15+level*.4)+')',w*.15)
    line(x,y*.42,x,y*(.42-.39*level),'#ffe3a3',w*.08)
    c.beginPath();c.moveTo(x-w*.36,y-w)
    c.quadraticCurveTo(x-w*.35,y-w*.32,x-w*.87,y)
    c.lineTo(x+w*.87,y);c.quadraticCurveTo(x+w*.35,y-w*.32,x+w*.36,y-w)
    c.fillStyle=linear(x-w*.87,0,x+w*.87,0,...steel);c.fill()
    oval(x,y,.89*w,.244*w,linear(x-w,0,x+w,0,...brass))
    oval(x,y+.5,.82*w,.184*w,'#130e0c')
    oval(x,y,w*.55,w*.09,'rgba(255,197,119,'+level+')')
    for(let j=0;j<4;j++)oval(x,y+H*(.024+j*.019),w*(.24+.24*j),1.3,'rgba(255,232,166,'+level*(1-j*.21)+')')
    c.restore()
  }
  pipe(0);pipe(1)
  function shoe(right){
    c.save();if(right){c.translate(W,0);c.scale(-1,1)}
    let d=H*.142
    rect(0,B-d,L,d*2,linear(0,B-d,0,B+d,...steel))
    for(let i=0;i<12;i++){
      let x=L*i*.067
      rect(x,B-d-3,L*.059,2*d+6,linear(0,B-d,0,B+d,...steel))
      line(x,B-d-3,x,B+d+2,'#120e0e',max(1,L*.012))
    }
    rect(L*.82,B-d*1.06,L*.19,d*2.12,linear(0,B-d,0,B+d,...brass))
    oval(L,B,L*.13,d*1.06,linear(0,B-d,0,B+d,...steel))
    oval(L,B,L*.111,d,'#170d0b')
    oval(L,B,L*.082,d*.89,linear(0,B-d,0,B+d,'#190f0d','#ce7943','#341813','#f8b970','#110b0b'))
    oval(L,B,L*.073,d*.825,'#100b0b')
    c.restore()
  }
  shoe(0);shoe(1)
  // Subdivide a ridge cell. A narrow peak is superimposed only on magnetized cells.
  const A=[],D=[],facet=[],count=Math.ceil(S/1.6)
  for(let i=0;i<=count;i++){
    let u=i/count,j=u*40,k=min(39,Math.floor(j)),f=j-k
    let idx=Math.round(j),tooth=idx%2?1:.03
    let needle=tooth*spikes[idx]*(1+.16*sin(2*PI*(m.flutter||0)+idx*2))*pow(1-abs(j-idx)*2,3)
    let swell=h[k]+(h[k+1]-h[k])*f
    let bulge=.041+.011*cos(u*PI*2)+.004*cos(u*PI*6)+.011*energy
    let arch=pow(sin(PI*u),.42)
    let height=arch*(.33*swell+.245*needle)
    A.push(B-H*(bulge+max(-.023,height)))
    D.push(B+H*(bulge*.78+.051*abs(swell)*arch))
    facet.push(cos(u*PI*4+swell*5)*.033+sin(u*PI*7-needle*4)*.018)
  }
  function strip(start,end,fill,warp=0){
    c.beginPath()
    for(let i=0;i<=count;i++){
      let t=start+warp*facet[i]
      c.lineTo(L+i*S/count,A[i]+t*(D[i]-A[i]))
    }
    for(let i=count;i>=0;i--){
      let t=end+warp*facet[i]
      c.lineTo(L+i*S/count,A[i]+t*(D[i]-A[i]))
    }
    c.fillStyle=fill;c.fill()
  }
  const across=(...colors)=>linear(L,0,L+S,0,...colors)
  oval(W*.5,B+.056*H,S*.51,H*.039,'#180c0bab')
  strip(0,1,'#0d090c')
  strip(.006,.064,across('#281416','#fa9c5c','#b56436','#fff1c6','#95512f','#ffd998','#291513'))
  strip(.033,.11,across('#1f1314','#824735','#e58243','#683628','#ffdba2','#75391f','#1b1010'))
  strip(.07,.38,across('#29161a','#4f3030','#130e13','#312529','#180e10','#573327','#0b090c'))
  strip(.134,.218,across('#27191c','#f0bf91','#211718','#a07d62','#231a1a','#f4b379','#39241b'),.85)
  strip(.168,.188,across('#593520','#fff0ca','#512c21','#faebdd','#321919','#ffefd3','#613522'),.85)
  strip(.286,.414,across('#1b1314','#150f11','#25191c','#0b0910','#1b1011'),1.4)
  strip(.36,.82,'#0a080b',1.1)
  strip(.78,.96,across('#120d10','#281817','#392019','#150f11','#110b0d','#422119','#120d10'),.33)
  strip(.90,.922,across('#221315','#d07243','#180f11','#8b553a','#180f11','#b87042','#170e0d'),.76)
  strip(.978,1,across('#1c1010','#ff9653','#724027','#fe9b5a','#4a281d','#fda75b','#180d0b'))
  function bead(x,y,r){
    let g=c.createRadialGradient(x-r*.34,y-r*.56,r*.045,x,y,r)
    paint(g,['#fff0cf',[.14,'#bc8155'],[.34,'#28191a'],[.76,'#0f0b0d'],'#6d3f29'])
    oval(x,y,r,r,g)
  }
  for(let [x,dx,size,t,time] of m.drops||[]){
    if(t>.84)continue
    let u=min(1,max(0,x+dx*time)),alt=sin(t/.84*PI)
    let radius=(5+13*size)*max(.68,scale)
    bead(L+u*S,A[Math.round(u*count)]-alt*H*(.19+.093*abs(dx))+radius*.56,radius)
  }
  if(m.on||aim){
    let x=L+S*(m.on?m.x:aim[0]),y=H*(.895-.77*(m.on?m.y:aim[1]))
    let top=A[max(0,min(count,Math.round((x-L)/S*count)))]
    c.setLineDash([2,4])
    line(x,top,x,y,'#ffdea6a0')
    c.setLineDash([])
    c.beginPath();c.arc(x,y,m.on?14:10,0,2*PI)
    c.strokeStyle=m.on?'#fff3c8':'#ffe1bc99';c.stroke()
    oval(x,y,2.2,2.2,'#fff7e0')
  }
}
