// Undertow. A hammered brass shell floats in a four-cell diving bell.
(() => {
  const tau = 2*Math.PI, root = 174.61;
  const ratio = [1,2.703,4.837,7.359,10.982,14.71,19.5,24.29,1.621,3.356];
  const amplitude = [1,.58,.36,.24,.20,.165,.13,.098,.68,.48];
  const split = [.73,1.78,3.15,6.1,5.39,10.4,7.7,14.3,1.94,3.03];
  const life = [4.65,3.61,2.32,1.76,1.2,.81,.58,.34,2.29,1.73];
  const N = 2*ratio.length;
  const arr = n => new Float64Array(n);
  function create(sr,seed) {
    let rng = (seed|0) || 9147;
    function rnd() {
      rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
      return (rng >>> 0) / 4294967296;
    }
    let waterRng=rng^0x63adcaa9;
    function bubbleRandom() {
      waterRng=(Math.imul(waterRng,1664525)+1013904223)|0;
      return (waterRng>>>0)/4294967296;
    }
    const x=arr(N), y=arr(N), cs=arr(N), sn=arr(N), grain=arr(N);
    const pan=arr(N), injection=arr(N), limit=arr(N);
    for(let i=0;i<N;i++) pan[i]=.3*Math.cos(.37+i*2.26);
    // A short, additive circular force queue preserves two contacts in a block.
    const length=Math.ceil(sr*.005), taps=arr(length*N), contact=arr(length);
    let pos=0;
    let sloshX=0, sloshY=0, water=0, wave=0, vent=0, spray=0;
    let wet=0, pitch=1, rub=0, damp=0, init=false, fizz=0, scrape=0;
    const pipes=4, len=Math.ceil(sr*.05);
    const lines=Array.from({length:pipes},()=>arr(len));
    const travel=arr(pipes), inc=arr(pipes), wall=arr(pipes);
    const tune=[.501,.749,1.121,1.331];
    let wp=0, jet=0;
    const drops=Array.from({length:10},()=>({x:0,y:0,p:0,f:0,rise:0,decay:0}));
    let cursor=0;
    function hit(v,a,r,m,s) {
      const samples=Math.max(2,Math.round(sr*[.00228,.00115,.00048,.00017][m]*(1.29-.42*v)));
      const impulse=v*(.75+.25*v)*[1.18,1.04,.95,.88][m];
      for(let i=0;i<N;i++){
        const k=i>>1, side=(i&1)*Math.PI*.5;
        const shape=k<8 ? (.14+.86*r**(1.6-.11*k)) : (1.03-.94*r*r);
        const node=Math.cos((k<8?k+2:k-7)*a+1.716*k+.25-side);
        const hardness=1+(m*.25+v*.53-.85)*Math.min(1,k/3);
        injection[i]=amplitude[k]*shape*node*impulse*hardness;
      }
      for(let j=0;j<samples;j++) {
        const p=(pos+j)%length, env=1.57*Math.sin(Math.PI*(j+.5)/samples)/samples;
        const force=env*(1+(.12+.16*m)*(rnd()-.5));
        contact[p]+=force*impulse;
        for(let i=0;i<N;i++) taps[N*p+i]+=force*injection[i];
      }
      sloshX+=v*Math.cos(a); sloshY+=v*Math.sin(a);
    }
    function process(L,R,n,s) {
      const dt=n/sr;
      const slew=init?1-Math.exp(-dt*25):1;
      const old=wet;
      wet+=(s.wet-wet)*slew;
      const mixStep=init?(wet-old)/n:0;
      let mix=init?old:wet;
      water+=(s.c[0]-water)*slew; wave+=(s.c[1]-wave)*slew;
      vent+=(s.c[2]-vent)*slew; spray+=(s.c[3]-spray)*slew;
      pitch+=(s.pitch-pitch)*(init?1-Math.exp(-dt*55):1);
      rub+=(s.rub-rub)*(1-Math.exp(-dt*21));
      damp+=(s.damp-damp)*(1-Math.exp(-dt*100));
      // Convected pressure field. A local impact excites a rotating free surface.
      const rot=dt*tau*(.24+.64*water+.23*wave);
      const loss=Math.exp(-dt*(1.19-.95*wave));
      const kick=rub*(.4+1.4*s.rate)*dt;
      const sx=sloshX*Math.cos(rot)-sloshY*Math.sin(rot)+kick*Math.cos(s.angle);
      sloshY=loss*(sloshY*Math.cos(rot)+sloshX*Math.sin(rot)+kick*Math.sin(s.angle));
      sloshX=loss*sx;
      const u=Math.tanh(sloshX)*wave*wave, w=Math.tanh(sloshY)*wave*wave;
      const load=water*wet;
      const base=root*pitch/Math.sqrt(1+1.65*load);
      const drive=rub*(.19+.96*s.rate);
      const rim=Math.min(1,Math.max(0,(s.radius-.59)/.38));
      for(let i=0;i<N;i++){
        const k=i>>1, d=(i&1)?1:-1;
        // Added water mass depends on the mode's displaced volume.
        const mass=k<8?1.65/(1+.35*k):.49;
        const wobble=wet*(.25+.75*water)*(.082*u+d*.033*w)/(1+.25*k);
        const f=(root*ratio[k]+d*split[k]*.5)*pitch*(1+wobble)/Math.sqrt(1+mass*load);
        const strain=Math.max(0,x[i]*x[i]+y[i]*y[i]-1.24);
        const attenuation=5*strain+1/life[k]+load*(.07+.061*k)+damp*(s.cloth?3.8+2.5*k:31+3*k);
        const drop=Math.exp(-attenuation/sr);
        cs[i]=drop*Math.cos(tau*f/sr); sn[i]=drop*Math.sin(tau*f/sr);
        // Pressure closes a negative-resistance loop, limited by slip.
        const contactShape=Math.cos((k<8?k+2:k-7)*s.angle+1.716*k+.25-(i&1)*Math.PI*.5);
        const focus=k===0?.14+.86*rim:k===1?1-.7*rim:k===2?.55-.3*rim:k===8?.7*(1-rim):.25;
        const friction=amplitude[k]*focus*(.25+.75*Math.abs(contactShape));
        grain[i]=friction*drive*contactShape*.026*Math.sqrt(48000/sr);
        const budget=.81*friction*drive;
        limit[i]=budget*budget+1e-12;
        injection[i]=Math.sqrt(drive)*76/sr;
      }
      for(let j=0;j<pipes;j++) {
        const tilt=j===0?u:j===1?w:j===2?-u:-w;
        const delay=sr/(2*base*tune[j])*(1.77-1.11*vent)*(1+.245*tilt);
        if(!init) travel[j]=delay;
        inc[j]=(delay-travel[j])*(1-Math.exp(-dt*30))/n;
      }
      init=true;
      const feedback=.927+.057*water;
      const fizzLoss=Math.exp(-6/sr);
      for(let j=0;j<n;j++){
        const grit=drive>1e-6 ? rnd()-.5 : 0;
        scrape+=.32*(grit-scrape);
        const texture=grit-.78*scrape;
        let body=0,wide=0,pressure=0;
        const tap=N*pos;
        for(let i=0;i<N;i++) {
          const X=x[i], Y=y[i];
          let pulse=taps[tap+i];
          taps[tap+i]=0;
          if(drive>1e-6) {
            const e=X*X+Y*Y;
            pulse+=grain[i]*texture+X*injection[i]*Math.max(0,1-e/limit[i]);
          }
          x[i]=X*cs[i]-Y*sn[i]+pulse;
          const out=y[i]=X*sn[i]+Y*cs[i];
          body+=out; wide+=out*pan[i];
          if(i<4) pressure+=Math.abs(out);
        }
        const knock=contact[pos];
        contact[pos]=0;
        if(++pos===length) pos=0;
        // Four partially interconnected closed-end columns. Each junction
        // scatters some pressure to its neighbor. Linear interpolation and
        // a convex return keep the loop passive during fast pitch gestures.
        let left=0,right=0,feed=wall[3];
        for(let k=0;k<pipes;k++){
          travel[k]+=inc[k];
          let t=wp-travel[k];
          if(t<0) t+=len;
          const index=t|0, frac=t-index, line=lines[k];
          const out=line[index]*(1-frac)+frac*line[index+1===len?0:index+1];
          const prev=wall[k];
          const delta=wall[k]=prev+.65*(out-prev);
          line[wp]=knock*11+body*.047+((.086*wave-1)*delta+.086*wave*feed)*feedback;
          feed=prev;
          left+=delta*(k===0||k===3?1:.23);
          right+=delta*(k===1||k===2?1:.23);
        }
        if(++wp===len) wp=0;
        // Ejected bubbles sound as decaying, upward-sliding monopoles.
        fizz=pressure+(fizz-pressure)*fizzLoss;
        jet+=(5+92*spray*spray)*fizz*spray/sr;
        if(jet>1 && fizz>.003){
          jet-=1;
          const b=drops[cursor];
          cursor=(cursor+1)%drops.length;
          b.x=Math.min(1,fizz)*(.23+.7*bubbleRandom())*spray; b.y=0;
          b.p=bubbleRandom()*.85;
          b.f=tau*base*(1.7+10*bubbleRandom()**2)/sr;
          b.rise=1+(.7+4.5*bubbleRandom())/sr;
          b.decay=1-(11+39*bubbleRandom())/sr;
        }
        for(let k=0;k<drops.length;k++){
          const b=drops[k];
          if(Math.abs(b.x)+Math.abs(b.y)<.00001) continue;
          const c=Math.cos(b.f)*b.decay, d=Math.sin(b.f)*b.decay;
          const re=c*b.x-d*b.y;
          b.y=d*b.x+c*b.y; b.x=re;
          b.f=Math.min(2,b.f*b.rise);
          left+=b.y*(1-b.p); right+=b.y*b.p;
        }
        mix+=mixStep;
        const metal=body+knock*1.2+texture*drive*.022;
        const gain=.239*(1-.32*mix);
        L[j]=gain*(metal+wide)+.172*mix*left;
        R[j]=gain*(metal-wide)+.172*mix*right;
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy) {
    g.save();
    g.translate(400,300);
    const [depth,wave,vent,foam]=s.c;
    const move=(.2+.8*energy)*s.wet;
    const spin=t*tau*(.24+.64*depth+.23*wave);
    function ring(r,color,width=1,a=0,b=tau) {
      g.beginPath();g.arc(0,0,r,a,b);
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    function disc(r,paint,x=0,y=0) {
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=paint;g.fill();
    }
    function shade(r,stops,x=0,y=0) {
      const grad=g.createRadialGradient(x,y,0,0,0,r);
      for(const [at,color] of stops) grad.addColorStop(at,color);
      return grad;
    }
    const burnish=g.createLinearGradient(-180,-202,165,200);
    for(const [a,b] of [[0,'#fff0c9'],[.16,'#af8049'],[.33,'#685139'],[.61,'#f0c587'],[.84,'#8d683d'],[1,'#ffecd0']])burnish.addColorStop(a,b);
    disc(289,shade(289,[[0,'#040d14'],[.9,'#040d14'],[1,'#040d1400']]));
    disc(270,shade(270,[[0,'#040d11'],[.93,'#0c1921'],[.97,'#506267'],[.98,'#253238'],[1,'#101720']]));
    ring(268,'#7b8985');ring(257,'#060b10',3);
    disc(255,shade(255,[[0,'#061018'],[.69,'#061018'],[.82,'#145760'],[.94,'#0b2935'],[.986,'#164752'],[1,'#bde9df']]));
    // Chamber partitions and variable-length air slots
    for(let k=0;k<4;k++){
      g.save();g.rotate(tau*(k+.5)/4);
      const a=.71-.51*vent;
      ring(244,'#060e18',9,-a,a);
      ring(247,'#cee3cd99',1,-a,a);
      for(const sign of [-1,1]){
        disc(4,'#9e906c',244*Math.cos(a),sign*244*Math.sin(a));
        disc(2,'#162027',244*Math.cos(a),sign*244*Math.sin(a));
      }
      for(let j=0;j<23;j++){
        const phi=-.736+j*.0668;
        ring(j%5===1?262:263,'#cddfcb88',j%5===1?7:3,phi,phi+.004);
      }
      g.rotate(tau/8);
      g.fillStyle='#0d1e27';g.fillRect(172,-7,89,14);
      g.fillStyle=burnish;g.fillRect(176,-2,84,4);
      disc(6,burnish,260,0);disc(3,'#1c292e',260,0);
      g.restore();
    }
    // The annular water line moves outward with the fill setting.
    for(let j=0;j<8;j++) {
      g.beginPath();
      for(let k=0;k<=128;k++){
        const a=tau*k/128;
        const r=189+depth*33+j*2.2+move*(13*wave*Math.sin(a-spin)
          +(1.4+.33*j)*Math.sin(5*a+2*t+.3*j)+2*Math.cos(9*a-3*t+.65*j));
        g.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      g.strokeStyle=j===7?'#9bf1e6ad':j===0?'#88ece680':'#5adac833';
      g.lineWidth=j===7?1.6:1;g.stroke();
    }
    for(let j=0;j<112*foam;j++){
      const a=2.39996*j+t*.041*move, r=183+((j*17+t*(3+j%10))%52);
      disc(.47+(j%5)*.37,'#bcffedaa',r*Math.cos(a),r*Math.sin(a));
    }
    // Hammered brass. Uneven tooling, a rolled lip and the base medallion.
    disc(183,'#031016');disc(178,burnish);
    ring(175,'#fff8e6a8',1.6);
    disc(171,shade(171,[[0,'#d3a56c'],[.19,'#ad7641'],[.28,'#d4a970'],[.42,'#8a5534'],[.57,'#483326'],[.8,'#543420'],[.985,'#2a1d1b'],[1,'#191813']],24,24));
    const reflection=g.createLinearGradient(-133,-113,131,135);
    for(const [a,b] of [[0,'#241718c0'],[.35,'#2b191600'],[.78,'#f1ad541a'],[.91,'#ffe9b175'],[1,'#d8be9100']])reflection.addColorStop(a,b);
    disc(170,reflection);
    for(let j=0;j<290;j++){
      const a=j*2.39996, r=48+120*Math.sqrt(j/290);
      const x=r*Math.cos(a), y=r*Math.sin(a);
      g.beginPath();g.ellipse(x,y,3+(j%5),6+(j%8),a,0,tau);
      g.fillStyle=j%3?'#e9b5770c':'#190d1512';g.fill();
    }
    for(let i=0;i<13;i++)ring(164-10*i,'#ffddab1b',.7);
    ring(170,'#f4c99b99');ring(152,'#f4c99b33');
    ring(49,'#56312277',2);ring(47,'#ffe9b577');ring(37,'#5a302544');
    for(let i=0;i<4;i++){
      const a=tau*i/4;
      ring(42,'#6f482dcc',2,a+.13,a+tau/4-.13);
      disc(2,'#6f482dcc',42*Math.cos(a),42*Math.sin(a));
    }
    g.globalAlpha=Math.min(1,energy)*.83;
    for(let j=0;j<4;j++){
      const a=spin*.21+tau*j/4;
      ring(177+2*Math.cos(t*14),'#fff3d5',1.8,a,a+.63);
    }
    g.restore();
  }
  register({
    id:'01',name:'Undertow',color:'#70ded1',root,
    description:'A brass bowl floats inside a diving bell where shifting ballast bends the shell and four air columns answer each strike.',
    cue:'Strike near the lip, then flood the walls and open the vents while it rings.',
    controls:[
      {name:'Ballast',value:.54,hint:'Flood the double wall to lower and stretch the partials.'},
      {name:'Swell',value:.54,hint:'Let each impact send a travelling pressure wave around the rim.'},
      {name:'Vent',value:.45,hint:'Shorten all four trapped air columns to sweep their resonances upward.'},
      {name:'Bubbles',value:.35,hint:'Release rising bubble tones in response to vibration.'}
    ],
    scenes:[
      {name:'Still pool',c:[.05,.12,.19,0]},
      {name:'Air lock',c:[.99,.44,.68,.18]},
      {name:'Whitewater',c:[.79,1,.9,1]}
    ],
    create,draw
  });
})();
