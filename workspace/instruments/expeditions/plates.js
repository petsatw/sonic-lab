const studies={
  pearl:['Pearl Tide','Sediment','Roll porcelain across bronze. Tip the bed until the top layer spills.'],
  rime:['Rime Rift','Sediment','Lean on the pack ice. Follow a fracture down into the water.'],
  tar:['Tar Mirror','Induction','Pull a black tide through a magnetic field. Catch the return stroke.']
};
function printPlate(canvas,key) {
  const c=canvas.getContext('2d'),w=canvas.width=1056,h=canvas.height=800;
  let seed=178;
  const rnd=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const {sin,cos,PI,exp}=Math;
  function line(points,color,weight=1,fill){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.fillStyle=fill;c.fill()}
    c.strokeStyle=color;c.lineWidth=weight;c.stroke()
  }
  function ellipse(x,y,a,b,color,l=1,fill){
    c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);
    if(fill){c.fillStyle=fill;c.fill()}
    c.lineWidth=l;c.strokeStyle=color;c.stroke()
  }
  c.fillStyle={pearl:'#984829',rime:'#1b414e',tar:'#252324'}[key];c.fillRect(0,0,w,h);
  if(key==='pearl'){
    c.save();c.translate(512,404);c.rotate(-.46);
    for(let i=0;i<126;i++){
      const a=20+i*5.1;
      ellipse(0,0,a,a*.606,i%12===0?'#ffeab8':'#e4a470',i%12===0?2.6:1.2);
    }
    for(let j=0;j<35;j++){
      let x=rnd()*900-450,y=(rnd()-.5)*Math.sqrt(1-x*x/250000)*520;
      ellipse(x+8,y+9,27,24,'#542510',2,'#542510');
      ellipse(x,y,25,25,'#fff4d9',1,'#f9dfad');
      for(let t=0;t<7;t++)line(Array.from({length:30},(_,q)=>[x+cos(q*.057-.4)*(24-t*1.8),y+sin(q*.057-.4)*(24-t*1.8)]),'#92532e',.9);
    }
    c.restore()
  }
  if(key==='rime'){
    function fracture(x,y,dx,dy,n,l){
      const points=[[x,y]];
      for(let j=0;j<n;j++){
        const t=(rnd()-.5)*1.65;
        x+=dx+dy*t;y+=dy-dx*t;points.push([x,y]);
        if(l>1&&rnd()<.17)fracture(x,y,dx*.4-dy,dy*.4+dx,Math.floor(rnd()*8)+2,l*.41)
      }
      line(points,'#dcf4ee',l);
    }
    for(let i=0;i<120;i++){
      const pts=[];const u=i/120;
      for(let j=-1;j<94;j++){
        let x=j*12+3*rnd(),y=80+u*615-x*.09+50*sin(.007*x+u*6)+9*sin(.021*x-u*11)+4*sin(x*.3)*sin(u*8);
        y+=x>315+u*303+35*cos(u*20)?-81:74;
        pts.push([x,y]);
      }
      line(pts,i%11?'#a6d1cf':'#e4f7eb',i%11?1.35:3.1)
    }
    fracture(197,-10,13,23,40,6);fracture(860,-10,-20,21,50,3);
    for(let j=0;j<330;j++){const x=280+rnd()*480;ellipse(x,(x-274)*2+(rnd()-.5)*390,rnd()*3,rnd()*4,'#d0ebe1',.5,'#ebfffb')}
  }
  if(key==='tar'){
    for(let i=0;i<154;i++){
      const u=i/154,pts=[];
      for(let x=-10;x<=1070;x+=3){
        const s=x+80*sin(u*3.1+x*.002);
        const t=exp(-(((s-556)/337)**2));
        const y=471+u*268-120*t+40*cos(s*.01+u*6)-t*(296+95*cos(s*.047))*Math.pow(.5+.5*cos(.037*s),5)*Math.pow(1-u,3.2);
        pts.push([x,y]);
      }
      line(pts,i%9?'#c2a5da':'#ffebff',i%9?1.36:2.5,'#252324')
    }
    for(let j=0;j<40;j++){
      const x=rnd()*900+85,y=46+rnd()*155,a=1+Math.pow(rnd(),4)*20;
      ellipse(x,y,a,a*1.35,'#e7d0ee',1.8);
      ellipse(x-a*.38,y-a*.4,a*.2,a*.36,'#e7d0ee',1,'#e7d0ee');
    }
  }
  const pic=c.getImageData(0,0,w,h);
  for(let i=0;i<pic.data.length;i+=4){const z=(rnd()-.5)*19;for(let j=0;j<3;j++)pic.data[i+j]+=z}
  c.putImageData(pic,0,0)
}
for(const [i,[key,[name,family,caption]]] of Object.entries(studies).entries()){
  const card=document.createElement('a');card.className='plate';card.href=key+'/';
  card.innerHTML='<div class="platehead"><span>0'+(i+1)+'</span>'+family+'</div><canvas aria-hidden="true"></canvas><h3>'+name+'<span>↗</span></h3><p>'+caption+'</p>';
  document.querySelector('#plates').append(card);printPlate(card.querySelector('canvas'),key)
}
