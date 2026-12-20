(() => {
  'use strict'
  const TAU = Math.PI * 2, root = 123.5, wires = 8, clamp = x => Math.max(0, Math.min(1, x))
  const steps = [1, 1.25, 1.5, 1.75, 2, 2.4, 2.72, 3]
  const angleOf = i => TAU * (i + .5) / wires
  const tension = (i, tune, spread) =>
    (.5 * 2 ** ((tune - .5) * 2)) * steps[i] ** spread * (1 + .0017 * Math.sin(i * 87))
  const near = (i, a) => clamp((Math.cos(angleOf(i) - a) - .81) / .19) ** 2
  const ratios = [1, 2.72, 4.965, 7.61, 10.819, 14.563, 18.836, 23.71, 29.114, 4.24]
  const gains = [1, .58, .38, .3, .26, .18, .135, .091, .071, .21]
  const tint = [6.2, 3, 1.3, .43]
  const modes = ratios.length * 2
  const origin = k => k * 1.03 + .8
  const order = k => k === 9 ? 1 : k + 2
  function shape(k, r) {
    return k === 9 ? 1.8 * (1 - .89 * r) : (.64 + .36 * r) *
      (.31 + .69 * Math.abs(Math.cos((1 - r) * (.67 + .32 * k) * Math.PI)))
  }
  function create(sr, seed) {
    const vector = () => new Float64Array(modes)
    const x = vector(), y = vector(), re = vector(), im = vector(), bow = vector()
    const gain = vector(), losses = vector(), left = vector(), right = vector(), contact = vector()
    const lines = Array.from({length:wires}, () => new Float32Array(4096))
    const delays = vector(), delta = vector(), tail = vector(), dispersion = vector(), coupling = vector()
    const pan = vector(), pinch = vector(), pick = vector(), catchWire = vector()
    const p = Array.from({length:wires}, () => vector())
    const c = new Float64Array(4)
    let random = seed | 0, first = true, pos = 0, pitch, wet, force = 0, pressure = 0
    let transient = 0, hardness = 0, noise = 0, fiber = 0, oldX = 0, oldY = 0
    let bridge = 0, dcL = 0, dcR = 0, scrape = 0
    const dcPole = 1 - Math.exp(-TAU * 14 / sr)
    const noiseSample = () => {
      random = (Math.imul(random, 1664525) + 1013904223) | 0
      return random / 2147483648
    }
    for (let i = 0; i < wires; ++i) pan[i] = .75 * Math.cos(angleOf(i))
    for (let j = 0; j < modes; ++j) {
      const k = j >> 1, ph = origin(k) + (j % 2) * Math.PI / 2
      left[j] = Math.cos(ph - .19 * order(k)) + .18 * Math.sin(ph)
      right[j] = Math.cos(ph + .19 * order(k)) + .18 * Math.sin(ph)
      for (let i = 0; i < wires; ++i) p[i][j] = Math.cos(ph + angleOf(i) * order(k))
    }
    function hit(v, a, r, m, s) {
      const energy = (.65 + v * .35) * v
      hardness = .14 + .25 * m
      transient += energy * (.1 + .14 * m)
      for (let j = 0; j < modes; ++j) {
        const k = j >> 1, contactTime = tint[m] * ratios[k] / 13
        const angle = order(k) * a + origin(k) + (j % 2) * Math.PI / 2
        const drive = shape(k, r) * Math.cos(angle)
        y[j] += energy * drive * gains[k] / (1 + contactTime ** 2) *
          (1 + .032 * noiseSample()) * (1.22 - .08 * m)
      }
      for (let i = 0; i < wires; ++i) pick[i] += energy * (.18 + r * near(i, a)) * (.6 + .15 * m)
    }
    function process(L, R, n, s) {
      const smooth = -Math.expm1(-n / (.019 * sr))
      if (first) { c.set(s.c); pitch = s.pitch; wet = s.wet }
      for (let j = 0; j < 4; ++j) c[j] += smooth * (s.c[j] - c[j])
      pitch += smooth * (s.pitch - pitch)
      wet += smooth * (s.wet - wet)
      pressure += smooth * (s.rub - pressure)
      force += smooth * (s.damp - force)
      const tune = c[0], link = c[1], spread = c[2], rosin = c[3]
      const speed = .14 + .86 * s.rate, bowing = pressure * Math.sqrt(speed)
      const radius = s.radius
      const rim = clamp((radius - .65) / .32)
      const dec = Math.exp(-1 / ((.0032 - hardness * .0022) * sr))
      const loss = force * (s.cloth ? 13 : 42)
      for (let j = 0; j < modes; ++j) {
        const k = j >> 1
        const f = root * ratios[k] * (1 + (j % 2 - .5) * (.003 + .00077 * k)) * pitch
        const omega = TAU * f / sr
        const ph = order(k) * s.angle + origin(k) + (j % 2) * Math.PI / 2
        const dry = .39 + .125 * k + .068 * k * k + (k === 9 ? 2 : 0)
        const attenuation = Math.exp(-(dry + (1 + k * (s.cloth ? .75 : .09)) * loss + wet * link * .5) / sr)
        re[j] = Math.cos(omega) * attenuation
        im[j] = Math.sin(omega) * attenuation
        losses[j] = clamp((sr * .45 - f) / 2200)
        contact[j] = Math.cos(ph)
        const focus = k === 0 ? .28 + .72 * rim :
          k === 1 ? .31 + .69 * (1 - rim) : k === 2 ? .34 * speed : .025
        gain[j] = bowing * focus * gains[k]
        bow[j] = gain[j] * (.3 + .7 * Math.abs(contact[j]))
      }
      for (let i = 0; i < wires; ++i) {
        const length = Math.min(4094, sr / (root * pitch * tension(i, tune, spread)) - 1.469 - (1 / (.64 + .25 * rosin) - 1))
        if (first) delays[i] = length
        delta[i] = (length - delays[i]) / n
        const local = near(i, s.angle)
        const focus = pressure * local * (.38 + .62 * rim)
        const lossRate = .64 + (1 - rosin) * 2.2 + force * (s.cloth ? 6 : 25)
        coupling[i] = Math.exp(-lossRate * length / sr)
        pinch[i] = focus * (.12 + .88 * rosin)
        // The wire catches under the moving tool, then slips free.
        if (catchWire[i] < .1 && focus > .22) {
          pick[i] += (.06 + .37 * rosin) * bowing
          catchWire[i] = 1
        } else if (focus < .055) catchWire[i] = 0
      }
      first = false
      for (let frame = 0; frame < n; ++frame) {
        const grit = noiseSample()
        noise += hardness * (grit - noise)
        fiber += (.04 + speed * .29) * (grit - fiber)
        const tap = noise * transient
        transient *= dec
        scrape += (fiber - scrape) * .011
        const hair = (fiber - scrape) * bowing
        let l = 0, r = 0, fundamental = 0, overtone = 0
        for (let j = 0; j < modes; ++j) {
          const u = x[j], v = y[j]
          // Negative friction saturates independently in each flexural pair.
          const target = bow[j] * .84
          const friction = target > 1e-5 ?
            (53 * bow[j] / sr) * (1 - 1.62 * (u*u + v*v) / (target*target + u*u + v*v)) : 0
          const drive = bow[j] * fiber * .006 * contact[j]
          const a = u * re[j] - v * im[j]
          x[j] = a
          y[j] = u * im[j] + v * re[j] + friction * v + drive +
            (j < 4 ? bridge * wet * link * .00023 * left[j] : 0)
          const radiated = a * losses[j]
          l += left[j] * radiated
          r += right[j] * radiated
          if (j === 0) fundamental = radiated
          if (j === 2) overtone = radiated
        }
        const strain = (fundamental - oldX) * 8 + (overtone - oldY) * 3
        oldX = fundamental
        oldY = overtone
        let wl = 0, wr = 0, sum = 0
        for (let i = 0; i < wires; ++i) {
          const line = lines[i], sample = pos + 4096 - delays[i], idx = sample | 0
          const old = line[idx & 4095]
          const delayed = old + (sample - idx) * (line[(idx+1) & 4095] - old)
          delays[i] += delta[i]
          // A passive one-pole loss followed by a dispersive bridge.
          tail[i] += (.64 + .25 * rosin) * (delayed - tail[i])
          const returning = dispersion[i] - .19 * tail[i]
          dispersion[i] = tail[i] + .19 * returning
          const fromBowl = (p[i][0] * x[0] + p[i][1] * x[1]) * .006 +
            (p[i][2] * x[2] + p[i][3] * x[3]) * .004 + strain * .013
          const slip = pinch[i] * (fiber - scrape) * .014
          const kick = pick[i] * (.39 * noise + .63)
          pick[i] *= dec
          const outgoing = (returning - .085 * bridge) * coupling[i] +
            fromBowl * (.24 + 1.6 * link) + kick + slip +
            pinch[i] * (.12 * returning / (1 + returning*returning*13))
          line[pos] = outgoing / (1 + .019 * outgoing * outgoing)
          sum += returning
          wl += returning * (1 - pan[i])
          wr += returning * (1 + pan[i])
        }
        bridge = sum * .125
        pos = (pos + 1) & 4095
        const body = 1 - wet * link * .72
        const resonance = wet * (.35 + link * .79)
        const contactNoise = tap * .5 + hair * .06
        const outL = body * l + contactNoise + resonance * wl
        const outR = body * r + contactNoise + resonance * wr
        dcL += dcPole * (outL - dcL)
        dcR += dcPole * (outR - dcR)
        L[frame] = .35 * (outL - dcL)
        R[frame] = .35 * (outR - dcR)
      }
    }
    return {hit, process}
  }
  register({
    id:'05', name:'Night Loom', color:'#dda0ff', root,
    description:'Eight stretched wires suspend a bronze bowl, carrying each strike to a different part of a resonant frame.',
    cue:'Slowly circle the outer lip with high rosin, then pull the tension down as the wires answer.',
    controls:[
      {name:'Tension', value:.5, hint:'Raise or lower the whole wire choir. Move while ringing to bend its pitch.'},
      {name:'Bridge', value:.72, hint:'Transfer energy from the bronze into the wires and back.'},
      {name:'Fan', value:1, hint:'Separate a cluster of eight near unisons into a low, open chord.'},
      {name:'Rosin', value:.59, hint:'Increase friction and sustain where the moving bow touches each wire.'}
    ],
    scenes:[
      {name:'Velvet unison', c:[.493,.5,.027,.23]},
      {name:'Eight open strings', c:[.5,.86,1,.72]},
      {name:'High wire', c:[.864,1,.742,.98]}
    ],
    create, draw
  })

  function draw(g, s, t, energy) {
    const [tune, link, spread, rosin] = s.c
    const vibration = Math.min(1, energy)
    g.save()
    g.translate(400,300)
    const circle = (r, fill, stroke, width = 1, x = 0, y = 0) => {
      g.beginPath()
      g.arc(x,y,r,0,TAU)
      if (fill) { g.fillStyle = fill; g.fill() }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke() }
    }
    const octagon = (r, fill, stroke, width) => {
      g.beginPath()
      for (let i = 0; i < 8; ++i) {
        const a = angleOf(i)
        g.lineTo(1.24 * r * Math.cos(a), r * Math.sin(a))
      }
      g.closePath()
      if (fill) { g.fillStyle = fill; g.fill() }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke() }
    }
    const grad = (a, colors) => {
      colors.forEach((c,i) => a.addColorStop(i / (colors.length-1), c))
      return a
    }
    const gold = grad(g.createLinearGradient(-177,-177,177,177),
      ['#653f38','#fff4c4','#976448','#f9d38a','#72473e','#f5c490','#8e5b38'])
    const walnut = grad(g.createLinearGradient(0,-280,0,280),
      ['#67424e','#3c2632','#1a1523','#332430','#624140'])
    const inner = grad(g.createRadialGradient(0,0,165,0,0,326),
      ['#0c0a11','#191422','#23162d','#0a0916'])
    octagon(302, '#0d0c12', '#1f1820', 13)
    octagon(300, walnut, gold, 2)
    for (let i = 0; i < 11; ++i) octagon(264 + i * 3.1, null, i===1 ? '#d5aa7255' : '#130d2344', 1)
    octagon(262, inner, '#c39983', 2)
    octagon(255, null, '#533647', 2)
    // Tension gauge and winding posts follow the same pitch map as the delay lines.
    for (let i = 0; i < 8; ++i) {
      g.save()
      const a = angleOf(i)
      const reach = 280 / Math.hypot(Math.cos(a)/1.24,Math.sin(a))
      const contact = s.rub * near(i, s.angle)
      const scale = tension(i, tune, spread)
      const active = s.wet * (contact + vibration * link)
      const sag = (1 - tune) * 12
      const phase = t * (7 + 6 * scale) + 3.1 * i
      g.rotate(a)
      const peg = reach - 12
      const seat = 180 + 16 * link
      g.fillStyle = '#090a14'
      g.fillRect(170,-13,37,26)
      g.strokeStyle = '#aa7754'
      g.lineWidth = 1
      g.strokeRect(170,-13,37,26)
      for (let j = -1; j <= 1; ++j) {
        const y = j * (2.1 + spread * (2.7 + i * .36))
        g.beginPath()
        g.moveTo(171, j*4)
        g.lineTo(seat, y)
        g.quadraticCurveTo((seat+peg)*.5, y + sag + active * 14 * Math.sin(phase+j*.7), peg, y*.39)
        g.strokeStyle = j===0 ? '#f5dabc' : '#a481b0'
        g.lineWidth = j===0 ? 2 : .95
        g.stroke()
        if (active > .01) {
          g.strokeStyle = 'rgba(227,166,255,'+Math.min(.48,.36*active)+')'
          g.lineWidth = 4 + active*3
          g.stroke()
        }
      }
      g.fillStyle = '#b77950'
      g.fillRect(seat-3,-12,6,24)
      g.fillStyle = '#f5d8a3'
      g.fillRect(seat-2,-12,2,24)
      circle(3+rosin*3,'#d49efb','#f7d8fb',1,seat,0)
      circle(16,'#171323','#be8b64',1.4,peg,0)
      circle(11,'#714e50','#dbb085',2,peg,0)
      g.translate(peg,0)
      g.rotate(scale*2.8)
      g.fillStyle = '#f0cca6'
      g.fillRect(-8,-3,16,6)
      g.fillStyle = '#593841'
      g.fillRect(-7,-1,14,2)
      g.restore()
    }
    const copper = grad(g.createRadialGradient(-12,-25,5,0,0,178),
      ['#3a252d','#5f3938','#996249','#643c36','#35212c','#171122','#935d48','#331c26'])
    circle(180,'#211218','#06060e',4)
    circle(176,copper,gold,7)
    for (let j = 0; j < 72; ++j) {
      circle(65 + 1.5 * j, null, j % 5 === 0 ? '#ffd79018' : '#180d1818', .7)
    }
    // Hammer marks and eight pierced petals around the central seal.
    for (let i = 0; i < 8; ++i) {
      g.save()
      g.rotate(angleOf(i))
      for (let k = 0; k < 13; ++k) {
        const a = (k - 6)*.056
        circle(1.5, '#edbd8680', null,1,157*Math.cos(a),157*Math.sin(a))
      }
      g.beginPath()
      g.moveTo(41,0)
      g.bezierCurveTo(90,-31,96,-27,139,0)
      g.bezierCurveTo(96,27,90,31,41,0)
      g.closePath()
      g.fillStyle = '#200e2538'
      g.fill()
      g.strokeStyle = '#eabf836b'
      g.lineWidth = 1.2
      g.stroke()
      circle(4,'#2e1928','#c7946f',1,122,0)
      g.restore()
    }
    circle(42,'#281824',gold,2)
    circle(35,'#432b38','#d5a476',1)
    for (let i=0;i<3;++i) {
      g.beginPath()
      for (let j=0;j<=120;++j) {
        const a = TAU*j/120
        const r = 19 + 10*Math.cos(4*a+i*.51+vibration*Math.sin(t*3))
        g.lineTo(r*Math.cos(a),r*Math.sin(a))
      }
      g.strokeStyle = i === 1 ? '#f6bfff' : '#eac48e91'
      g.lineWidth = 1.2
      g.stroke()
    }
    circle(8,'#271824',gold,2)
    circle(167,null,'#fbc89383',1)
    circle(178,null,'#ffe8bd',1.5)
    g.restore()
  }
})()
