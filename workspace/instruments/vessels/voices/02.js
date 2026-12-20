(() => {
  'use strict';
  const tau = Math.PI * 2, root = 151.8;
  // Nine pairs of standing waves plus a breathing mode of the floor.
  const ratios = [1, 2.715, 5.23, 8.394, 12.27, 16.91, 22.06, 28.43, 35.16, 1.578];
  const mass = [1,.74,.54,.43,.31,.26,.22,.161,.123,.59];
  const splits = [.56,1.73,2.49,5.2,8.86,13.1,19.4,24.9,33.8,0];
  const decay = [.345,.49,.83,1.21,2.12,2.84,3.74,5.23,8.71,1.73];
  const paths = [.647, .783, .918, 1];
  const spin = x => 94 * (2*x - 1) ** 3;
  const soft = x => x / Math.sqrt(1 + x*x);

  function create(sr,seed) {
    let prng = (seed | 0) || 481;
    function noise() {
      prng ^= prng << 13; prng ^= prng >>> 17; prng ^= prng << 5;
      return prng / 2147483648;
    }
    const modes = 19;
    const vector = () => new Float64Array(modes);
    const x = vector(), y = vector(), cos = vector(), sin = vector();
    const hz = vector(), axis = vector(), left = vector(), right = vector();
    const contact = vector(), bow = vector(), response = vector();
    for (let j = 0; j < modes; ++j) {
      const i = j >> 1;
      hz[j] = root * ratios[i] + (j%2 ? .5 : -.5) * splits[i];
      axis[j] = i * .95 + j%2 * tau/4;
      const side = .69 * Math.cos(i * 2.28 + .72) * (j%2 ? -1 : 1);
      left[j] = Math.sqrt(1 - side);
      right[j] = Math.sqrt(1 + side);
    }
    function shape(j,a) {
      return j === 18 ? 1 : Math.cos(((j >> 1)+2) * a - axis[j]);
    }
    let tap = 0, tapDecay = 0, tapBody = 0, tapPole = 0;
    function hit(v,a,r,m,s) {
      const cut = [323,724,1640,7100][m]*(.58+.65*v);
      for (let j = 0; j < modes; ++j) {
        const i = j >> 1;
        const h = hz[j] * s.pitch / cut;
        const weight = j === 18 ? .08 + 1 - r : .18 + .82 * r ** (.68+.23*i);
        const force = v * (.66+.34*v) * weight * mass[i] * shape(j,a);
        x[j] += force / Math.sqrt(1+h*h*h*h);
      }
      tap += v * [.072,.098,.133,.184][m];
      tapDecay = Math.exp(-[155,221,320,438][m]/sr);
      tapPole = 1-Math.exp(-tau*cut/sr);
    }

    // Each pickup stores two components, one quarter cycle apart. The rotor
    // turns both together so each circuit adds one *signed* frequency shift.
    let length = 1;
    while (length < sr * .35) length *= 2;
    const mask = length - 1;
    const rx = Array.from({length:4}, () => new Float64Array(length));
    const ry = Array.from({length:4}, () => new Float64Array(length));
    const fx = new Float64Array(4), fy = new Float64Array(4);
    const px = new Float64Array(4), py = new Float64Array(4);
    let pos = 0, rotorX = 1, rotorY = 0, span, pitch, speed, field, memory, wet;
    let rub = 0, grain = 0, lpL = 0, lpR = 0, last = 0, mute = 1;
    const grainPole = 1-Math.exp(-tau*1580/sr), hp = 1-Math.exp(-tau*34/sr);
    function process(L,R,n,s) {
      const glide = 1-Math.exp(-n/(.024*sr));
      const [fieldTo, speedTo, distance, memTo] = s.c;
      const spanTo = (.005 + .318 * distance**2) * sr;
      if (span === undefined) {
        span = spanTo; pitch = s.pitch; speed = speedTo;
        field = fieldTo; memory = memTo; wet = s.wet;
      }
      const slide = (spanTo-span) * (1-Math.exp(-n/(.39*sr))) / n;
      pitch += (s.pitch-pitch)*glide;
      speed += (speedTo-speed)*glide;
      const dField = (fieldTo-field) * glide / n;
      const dWet = (s.wet-wet) * glide / n;
      const dRub = (s.rub-rub) * glide / n;
      memory += (memTo-memory)*glide;
      const step = tau*spin(speed)/sr;
      const rotCos = Math.cos(step), rotSin = Math.sin(step);
      const trim = 1/Math.sqrt(rotorX*rotorX+rotorY*rotorY);
      rotorX *= trim; rotorY *= trim;
      const rim = Math.min(1, Math.max(0, (s.radius-.59)/.38));
      const force = (46+13*s.rate)*(1-s.damp)/sr, seedNoise = .077+.096*s.rate;
      const level = .275+.31*s.rate;
      const absorb = s.damp*(s.cloth ? 4.1 : 39);
      const clamp = Math.exp(-absorb/sr);
      for (let j = 0; j < modes; ++j) {
        const i = j >> 1;
        const f = hz[j]*pitch;
        const omega = tau * f / sr;
        const loss = decay[i] + absorb*(1 + i*(s.cloth ? .86 : .22));
        const radius = Math.exp(-loss/sr);
        cos[j] = Math.cos(omega)*radius; sin[j] = Math.sin(omega)*radius;
        response[j] = Math.min(1, Math.max(0, (.46-f/sr)*15));
        const profile = i === 0 ? .24+.76*rim
          : i === 1 ? 1.02-.74*rim
          : i === 2 ? .19+.42*s.rate : mass[i]*.51;
        contact[j] = shape(j,s.angle)*profile*response[j];
      }
      // Orthogonal four-way scattering. Losses model winding resistance.
      const gain = .13 + .852 * memory, injection = .58*Math.sqrt(1-gain*gain);
      const rolloff = 1 - Math.exp(-tau*(2850+5100*memory)/sr);
      const fade = 1-Math.exp(-1/(.022*sr));
      for (let k = 0; k < n; ++k) {
        span += slide; field += dField; wet += dWet; rub += dRub;
        grain += grainPole*(noise()-grain);
        tapBody += tapPole*(noise()-tapBody);
        tap *= tapDecay;
        // The moving contact feeds velocity back around the slip point.
        // A cubic-like rolloff recaptures the shell at high energy.
        const v = last / (level*(.22+.78*rub));
        const slip = Math.sqrt(Math.max(0,rub)) * force * (last*(1-v*v)/(1+v*v) + seedNoise*grain)
          + Math.max(0,dRub)*.74*grain*(1-s.damp);
        // Fast bristle releases against the raised lip excite the smaller modes.
        const rasp = force*rub*(.32+2.4*Math.abs(last))*grain;
        let uL=0, uR=0, vL=0, vR=0;
        last = 0;
        for (let j=0; j<modes; ++j) {
          bow[j] += .014*(contact[j]-bow[j]);
          const a = x[j] + bow[j]*(j >= 2 ? slip+rasp : slip);
          const b = y[j];
          x[j] = a*cos[j]-b*sin[j];
          y[j] = a*sin[j]+b*cos[j];
          last += bow[j]*x[j];
          const u = response[j]*x[j], z = response[j]*y[j];
          uL += left[j]*u; uR += right[j]*u;
          vL += left[j]*z; vR += right[j]*z;
        }
        const nextX = rotCos*rotorX-rotSin*rotorY;
        rotorY = rotSin*rotorX+rotCos*rotorY;
        rotorX = nextX;
        let sumX=0, sumY=0;
        for (let p=0; p<4; ++p) {
          const delay = span*paths[p], i = delay|0, f = delay-i;
          const now = (pos-i)&mask, prior = (now-1)&mask;
          const a = rx[p][now]*(1-f)+rx[p][prior]*f;
          const b = ry[p][now]*(1-f)+ry[p][prior]*f;
          fx[p] += rolloff*(a-fx[p]); fy[p] += rolloff*(b-fy[p]);
          px[p] = fx[p]*rotorX-fy[p]*rotorY;
          py[p] = fx[p]*rotorY+fy[p]*rotorX;
          sumX += px[p]; sumY += py[p];
        }
        const mix = wet*field;
        mute = s.damp > 0 ? mute*clamp : mute+(1-mute)*fade;
        const drive = (.5+1.5*mix)*injection;
        for (let p=0; p<4; ++p) {
          const scale = p<2 ? drive : -drive;
          const a = (p%2 ? uR : uL)*scale + gain*(px[p]-.5*sumX)*mute;
          const b = (p%2 ? vR : vL)*scale + gain*(py[p]-.5*sumY)*mute;
          const sat = 1/Math.sqrt(1+.12*mix*(a*a+b*b));
          rx[p][pos] = a*sat; ry[p][pos] = b*sat;
        }
        pos = (pos+1)&mask;
        const zL = py[0]-.6*py[2] + .47*px[3];
        const zR = py[1]-.6*py[3] - .47*px[2];
        const clean = 1-.79*mix;
        const outL = clean*vL+mix*mute*zL+tap*tapBody;
        const outR = clean*vR+mix*mute*zR+tap*tapBody;
        lpL += hp*(outL-lpL); lpR += hp*(outR-lpR);
        L[k] = .68*soft(.35*(outL-lpL));
        R[k] = .68*soft(.35*(outR-lpR));
      }
    }
    return {hit,process};
  }
  register({
    id:'02', name:'Flux Engine', color:'#71ebd3', root,
    description:'Four pickups send the bronze shell through a rotating magnetic field, shifting each returning echo another step in pitch.',
    cue:'Strike the rim with wood, then slide Rotor across its midpoint to turn a falling spiral upward.',
    controls:[
      {name:'Current',value:.73,hint:'Transfer vibration from bare bronze to the magnetic pickups.'},
      {name:'Rotor',value:.76,hint:'Each return falls to the left of center and rises to the right. Center holds pitch.'},
      {name:'Rail',value:.59,hint:'Extend the four propagation paths. Move while ringing to bend the echoes.'},
      {name:'Memory',value:.73,hint:'Preserve circulating energy for a longer staircase of pitches.'}
    ],
    scenes:[
      {name:'Iron rain',c:[.93,.12,.88,.83]},
      {name:'Gilded unison',c:[.66,.56,.09,.61]},
      {name:'Helix',c:[.9,.86,.43,.88]}
    ],
    create,draw
  });
  function draw(g,s,t,energy) {
    const [field,speed,rail,memory] = s.c;
    const current = field*s.wet;
    const active = current*(.2+.8*energy);
    const turn = t * spin(speed)*.046;
    const dark = '#161c20', nickel = '#88a19c', gold = '#eebc83';
    g.save();
    g.translate(400,300);
    function radial(radius,colors) {
      const fill = g.createRadialGradient(0,0,0,0,0,radius);
      for(const [p,c] of colors) fill.addColorStop(p,c);
      return fill;
    }
    function line(x0,y0,x1,y1,color,width=1) {
      g.strokeStyle = color; g.lineWidth = width;
      g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke();
    }
    function arc(r,color,width=1,a=0,b=tau) {
      g.beginPath(); g.arc(0,0,r,a,b);
      g.lineWidth=width; g.strokeStyle=color; g.stroke();
    }
    function disc(x,y,r,color) {
      g.fillStyle=color;
      g.beginPath(); g.arc(x,y,r,0,tau); g.fill();
    }
    function metal(x,y,colors) {
      const grad = g.createLinearGradient(-x,-y,x,y);
      colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
      return grad;
    }
    const steel = metal(157,117,['#52625d','#c9d2bf','#57584f','#6e8e89','#2e3a39','#96978a']);
    const copper = metal(140,140,['#7f402c','#f4b874','#a86445','#522b23','#ffe2a4','#926341']);
    disc(0,0,299,radial(299,[[0,'#10151b'],[.63,'#05090e'],[.89,'#182529'],[1,'#10151b00']]));
    arc(263, '#344241', 1);
    arc(255, '#334f4c', 3);
    arc(201, steel, 2);
    for(let j=0;j<4;++j) {
      g.save();
      g.rotate((j+.5)*tau/4);
      const distance=215+rail*36*paths[j];
      // Moving coil sockets and two cable runs per return.
      for (const sign of [-1,1]) {
        g.beginPath();
        g.moveTo(distance+20,sign*15);
        g.bezierCurveTo(342,sign*12,331,sign*98,306,sign*93);
        g.bezierCurveTo(283,sign*84,287,sign*46,246,sign*51);
        for(const [width,c] of [[8,'#071113'],[4,sign===1?'#834933':'#547673'],[1,sign===1?gold:nickel]]) {
          g.lineWidth=width; g.strokeStyle=c; g.stroke();
        }
        for(const dx of [-4,4]) {
          disc(306+dx,sign*93,6,dark);
          disc(306+dx,sign*93,3,steel);
        }
        line(196,sign*37,293,sign*37,'#071216',9);
        line(196,sign*37,293,sign*37,nickel,2);
      }
      g.translate(distance,0);
      const casing = metal(0,41,['#172022','#5a6867','#283237','#152022','#61716e']);
      g.fillStyle=casing; g.fillRect(-27,-40,71,80);
      for(const x of [-21,38]) {
        for(const y of [-33,33]) {
          disc(x,y,4,dark); disc(x,y,2.5,nickel);
          line(x-2,y-1,x+2,y+1,'#333d39');
        }
      }
      const wire = metal(0,25,['#663425','#bb6849','#e9ad7c','#8b4328','#502920']);
      for(let k=0;k<15;++k) line(-19+k*4,-25,-17+k*4,25,wire,3.3);
      g.fillStyle=casing; g.fillRect(-33,-25,11,50);
      g.fillStyle='#0b1618'; g.fillRect(-25,-4,67,8);
      for(let k=0;k<9;k++) {
        g.fillStyle = k<=active*9 ? '#79ffdd':'#2f5e55';
        g.fillRect(-21+k*7,-2,4,4);
      }
      g.restore();
    }
    // The rotor's sign, position and illuminated length map to the pitch step
    // and the amount of stored energy. Rotation is slowed for legibility.
    for (let p=0;p<4;++p) {
      const az = turn+p*tau/4;
      arc(189,'#48685e',7,az,az+1.47);
      arc(189,'#102328',5,az,az+1.47);
      arc(189,'rgba(120,255,221,'+(.16+.8*active)+')',3,az,az+.14+memory*1.27);
      g.save(); g.rotate(az);
      disc(189,0,6,dark); disc(189,0,4,'#78dcc4');
      g.restore();
    }
    g.save();
    g.scale(1+.003*energy*Math.cos(29*t),1-.003*energy*Math.cos(29*t));
    const bowl = radial(178,[[0,'#57382c'],[.25,'#ad7149'],[.27,'#f5bc79'],[.29,'#6a4537'],
      [.33,'#2e3835'],[.42,'#363f38'],[.69,'#996042'],[.87,'#4b2c26'],[.943,'#211917'],
      [.95,'#cd804f'],[.984,'#f4c781'],[1,'#5c3c25']]);
    disc(0,0,178,bowl);
    g.globalAlpha=.37; disc(0,0,169,metal(122,109,['#ecb872','#ae7857','#131f20','#492e24','#e1a96b']));
    g.globalAlpha=1;
    // Turning marks and the inset bronze diaphragm.
    for(let i=0;i<58;++i) arc(52+i*1.94,i%3 ? '#edb58323':'#230e1433',.7);
    arc(173,copper,6);
    arc(176,gold,.9);
    arc(167,'#c8a670',1);
    arc(148,copper,2); arc(142,'#f3bf7952',1);
    arc(50,gold,1); arc(47,copper,3);
    for(let k=0;k<48;k++) {
      g.rotate(tau/48);
      line(151,0,k%3 ? 155 : 161,0,k%3 ? '#916046':gold,k%3 ? 1:1.7);
      if(k%3===0) {
        g.beginPath();
        g.moveTo(54,0); g.quadraticCurveTo(94,-14,132,0); g.quadraticCurveTo(94,14,54,0);
        g.strokeStyle='#fad59d34'; g.lineWidth=1; g.stroke();
        disc(136,0,1.3,'#ffdeac98');
      }
    }
    disc(0,0,37,'#172725');
    arc(36,steel,2); arc(27,copper,3);
    for(let j=0;j<4;j++) {
      const a=turn+j*tau/4;
      arc(20,'#69dfc4',1+active*5,a,a+.24+memory*1.03);
    }
    disc(0,0,11,radial(11,[[0,'#c2fff1'],[.32,'#71c5ae'],[1,'#30544c']]));
    g.globalAlpha=active;
    disc(0,0,142,radial(142,[[0,'#a4ffdfa0'],[.4,'#58ebc452'],[1,'#61e9c500']]));
    g.restore();
    g.restore();
  }
})();
