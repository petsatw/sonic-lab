import {N} from './ice.mjs'

// A triangulated relief. Only the ridge moves, driven by the sound thread.
export function floes(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false})
  let seed=6
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=(N-1)*3
  const sides=[-1,1].map(dir=>{
    const rows=[]
    for(let j=0;j<=6;j++) {
      let row=[]
      for(let i=-2;i<=n+2;i++) {
        const x=(i+(rand()-.5)*(j?.96:.37))/n
        const spine=.47+.072*Math.sin(x*5.4-.2)-.04*Math.sin(x*11.9)+.016*Math.cos(i*1.1)
        const y=spine+dir*((j===0?0:[0,.023,.063,.127,.234,.404,.7][j])+
          (.026+Math.abs(.025*Math.sin(x*7.2)))+rand()*(j<3?.028:.022*j))
        const z=(1.05+Math.cos(x*14)+Math.sin(i*.44+j*.81)*.39+rand()*.86)/(1+j*.48)
        row.push({x,y,z,dir,j,i:Math.max(0,Math.min(N-1,Math.round(i/3))),t:rand()})
      }
      rows.push(row)
    }
    return rows
  })
  let w,h
  function resize() {
    const d=Math.min(2,window.devicePixelRatio)
    w=canvas.clientWidth;h=canvas.clientHeight
    canvas.width=w*d;canvas.height=h*d
    ctx.setTransform(d,0,0,d,0,0)
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  const poly=(a,b,c,d)=>{
    ctx.beginPath();ctx.moveTo(a.X,a.Y);ctx.lineTo(b.X,b.Y);ctx.lineTo(c.X,c.Y)
    if(d)ctx.lineTo(d.X,d.Y)
    ctx.closePath()
  }
  const fill=color=>{
    ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=.7;ctx.stroke();ctx.fill()
  }
  const line=(a,b,color,size)=>{
    ctx.beginPath();ctx.moveTo(a.X,a.Y);ctx.lineTo(b.X,b.Y)
    ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke()
  }
  function face(a,b,c,tide) {
    poly(a,b,c)
    const d=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y)
    const slope=((b.z-a.z)*(c.x-a.x)-(c.z-a.z)*(b.x-a.x))/d
    const light=42+10*Math.cos(a.x*4)+Math.atan(.11*slope)*6+5*a.t
       +a.z*8-(a.dir>0?10:0)-tide*19+(a.j===0?10:0)
    fill('hsl('+(194+a.j*2+tide*4)+' '+(25+tide*20)+'% '+light+'%)')
  }
  const chunks=Array.from({length:146},()=>[Math.floor(rand()*n)+2,rand(),rand(),rand()])
  return function draw({x,y,down,tide=.4,load=[],stress=[],flash=[],scar=[],weight=[]}) {
    ctx.fillStyle='#061a29';ctx.fillRect(0,0,w,h)
    for(const rows of sides) {
      for(const row of rows) for(const a of row){
        const force=(load[a.i]||0), crack=(weight[a.i]||0), wear=scar[a.i]||0
        a.X=a.x*w+(.9*crack+a.t*wear)*a.dir*6/(1+a.j*a.j)
        a.Y=h*(a.y+a.dir*((crack*.043+wear*.049)*(1+a.t)-force*.039)/(1+a.j*a.j))
      }
      for(let j=5;j>=0;j--) for(let i=1;i<rows[0].length;i++) {
        const a=rows[j][i-1],b=rows[j][i],c=rows[j+1][i],d=rows[j+1][i-1]
        if(a.t<.5){face(a,b,c,tide);face(a,c,d,tide)}
        else{face(a,b,d,tide);face(b,c,d,tide)}
        if(i%9===0||a.t>.91) line(a,d,'#08233855',.9)
        if(j===0) {
          const shadow=o=>({X:o.X,Y:o.Y-o.dir*(5+o.t*9)})
          poly(a,b,shadow(b),shadow(a));fill('hsl(188 51% '+(24+21*a.t)+'%)')
          line(a,b,'#c3f7ffea',1.6)
        }
      }
      for(let i=2;i<=n+2;i+=3) {
        const a=rows[0][i],q=a.i,t=stress[q]||0,s=scar[q]||0,f=flash[q]||0
        let prev=a
        const length=Math.max(t*4.8,s*6,f*4)
        for(let j=1;j<=6;j++){
          const next=rows[j][i+(a.t>.5?-1:1)*(j%3)]
          line(prev,next,'#0e344e6b',1.4)
          if(j<length+1) {
            line(prev,next,s>.08?'#041629':'#ffe0aa',1+4*s)
            if(t>.12||f>.2)line(prev,next,f>.2?'#eeffff':'#ffbd77',1+t)
          }
          prev=next
        }
        if(f>.03||t>.05) {
          const r=20+f*46+t*20
          const glow=ctx.createRadialGradient(a.X,a.Y,0,a.X,a.Y,r)
          glow.addColorStop(0,'rgba('+(f>.15?'208,252,255,':'255,159,80,')+Math.min(1,.9*f+.9*t)+')')
          glow.addColorStop(1,'#8beaff00')
          ctx.fillStyle=glow;ctx.fillRect(a.X-r,a.Y-r,2*r,2*r)
        }
      }
    }
    for(const [i,k,r,j] of chunks) {
      const a=sides[0][0][i],b=sides[1][0][i],size=Math.min(w*.017,13)*r*r+1
      const X=a.X+j*10,Y=a.Y*(1-k)+b.Y*k
      poly({X:X-size,Y},{X:X+.5*size,Y:Y-.56*size},{X:X+size,Y:Y+.74*size},{X,Y:Y+.45*size})
      fill(j<.37?'#4c99aa':'#badce1')
    }
    const shade=ctx.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#08141d84');shade.addColorStop(.43,'#08141d00');shade.addColorStop(.58,'#08141d00');shade.addColorStop(1,'#08141d88')
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
    // The two thin lines meet at the finger, the arc measures proximity to failure.
    const X=x*w,Y=y*h,a=stress[Math.round(x*(N-1))]||0
    line({X,Y:0},{X,Y:h},'#f3fcff77',1)
    line({X:0,Y},{X,Y},'#f3fcff77',1)
    ctx.beginPath();ctx.arc(X,Y,14,0,2*Math.PI)
    ctx.fillStyle=down?'#ffbf82b0':'#07142177';ctx.fill()
    ctx.lineWidth=1.75;ctx.strokeStyle='#fafcff';ctx.stroke()
    ctx.beginPath();ctx.arc(X,Y,19,-1.57,-1.57+Math.PI*2*a)
    ctx.strokeStyle='#ffb36e';ctx.lineWidth=4;ctx.stroke()
    ctx.beginPath();ctx.arc(X,Y,3,0,2*Math.PI);ctx.fillStyle='#fff';ctx.fill()
  }
}
