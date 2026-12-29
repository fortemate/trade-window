// Perspective-projected, articulated interceptor. +z toward the pilot, +y down.
const arena = (() => {
  'use strict'
  const surface = document.querySelector('canvas'),
    ctx = surface.getContext('2d')
  const { sin, cos, PI, pow, abs, min, max } = Math,
    TAU = 2 * PI
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ice = '#68fffb',
    gold = '#ffad25',
    red = '#ff4150',
    ink = '#06132b'
  let w,
    h,
    pix,
    tall,
    clock = 0,
    origin,
    bursts = []
  function size() {
    w = innerWidth
    h = innerHeight
    tall = w <= h
    pix = min(devicePixelRatio || 1, 2, 2900 / w)
    surface.width = Math.round(w * pix)
    surface.height = Math.round(h * pix)
    ctx.setTransform(pix, 0, 0, pix, 0, 0)
  }
  size()
  window.addEventListener('resize', size)
  function stroke(a, b, color, width = 1) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(...a)
    ctx.lineTo(...b)
    ctx.stroke()
  }
  function poly(p, c, edge, width = 1) {
    ctx.beginPath()
    ctx.moveTo(...p[0])
    for (let i = 1; i < p.length; i++) ctx.lineTo(...p[i])
    ctx.closePath()
    ctx.fillStyle = c
    ctx.fill()
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function ring(x, y, r, c, width = 2, s = 0, e = TAU) {
    ctx.beginPath()
    ctx.arc(x, y, r, s, e)
    ctx.strokeStyle = c
    ctx.lineWidth = width
    ctx.stroke()
  }
  function disc(x, y, r, c) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  function glow(x, y, r, color, strength = 1, wide = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(wide, 1)
    ctx.globalAlpha *= strength
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(0.36, color + '65')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(-r, -r, r * 2, r * 2)
    ctx.restore()
  }
  const stars = Array.from({ length: 84 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
  ])
  function air(t, hero) {
    if (reduced) return
    for (const [u, v, a, b] of stars) {
      const x = w * ((u + t * (0.004 + a * 0.012)) % 1),
        y = h * ((v + 1 - ((t * (b * 0.007 + 0.005)) % 1)) % 1)
      ctx.globalAlpha = (hero ? 0.24 : 0.13) * (0.6 + 0.4 * sin(2 * t + u * 30)) + 0.07
      if (y < h * 0.58) disc(x, y, 0.4 + b * 1.35, '#f3fcff')
      else stroke([x, y], [x + a * 7, y - a * 3], '#ffe7a4', 0.5 + 1.6 * b)
    }
    ctx.globalAlpha = 1
  }
  // Armor halves, wing hinges, radiator housings, fan blades and optics.
  function interceptor(x, y, scale, yaw, pitch, roll, extension, hot, hero) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.rotate(roll)
    ctx.lineJoin = 'round'
    const lamp = hot ? '#ff8b18' : ice,
      shadow = '#0b1937',
      metal = '#263c61',
      blue = '#5383ab',
      white = '#eaf4fb'
    const cy = cos(yaw),
      sy = sin(yaw),
      cp = cos(pitch),
      sp = sin(pitch)
    function P(x, y, z = 0) {
      const u = x * cy + z * sy,
        zz = z * cy - x * sy,
        v = y * cp - zz * sp,
        f = 770 / (770 - zz * cp - y * sp)
      return [u * f, v * f]
    }
    function polygon(points, c, e, width = 1.6) {
      poly(
        points.map((v) => P(...v)),
        c,
        e,
        width,
      )
    }
    const sides = yaw > 0 ? [1, -1] : [-1, 1]
    for (const s of sides) {
      const pts = (arr) => arr.map(([a, b, z]) => P(a * s, b, z))
      const patch = (arr, c, e = null, l = 1.5) => poly(pts(arr), c, e, l)
      const lane = (arr, c, l) => stroke(...pts(arr), c, l)
      const bx = 125 + extension * 9
      const engine = P(s * bx, 43, -35)
      // Directed plasma exhaust and heat bloom.
      const plume = (hero ? 75 : 52) * (1 + 0.08 * cos(clock * 43 + s * 12))
      const thrust = ctx.createLinearGradient(0, engine[1], 0, engine[1] + plume)
      thrust.addColorStop(0, '#e3ffff')
      thrust.addColorStop(0.18, lamp)
      thrust.addColorStop(0.52, lamp + '69')
      thrust.addColorStop(1, lamp + '00')
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      patch(
        [
          [bx - 16, 38, -33],
          [bx + 16, 38, -33],
          [bx + 10, plume * 0.75 + 56, -72],
          [bx - 2, plume + 54, -82],
          [bx - 11, 74, -60],
        ],
        thrust,
      )
      ctx.restore()
      patch(
        [
          [31, -27, -14],
          [95, -49, -39],
          [151, -39, -60],
          [169, -2, -60],
          [140, 42, -42],
          [67, 34, -8],
          [40, 53, -5],
        ],
        shadow,
        ink,
        4,
      )
      patch(
        [
          [42, 5, -11],
          [115, -6, -2],
          [98, 22, -11],
          [46, 27, -4],
        ],
        metal,
      )
      patch(
        [
          [51, -19, 0],
          [111, -22, -9],
          [94, -10, -9],
          [47, -6, 9],
        ],
        blue,
      )
      // Swept stab fin with a segmented amber identification stripe.
      const lift = extension * 28
      patch(
        [
          [70, -37, -20],
          [173, -79 - lift, -76],
          [241, -114 - lift, -106],
          [219, -57 - lift, -77],
          [158, -14, -44],
          [104, -5, 0],
        ],
        metal,
        ink,
        4,
      )
      patch(
        [
          [73, -39, -9],
          [166, -91 - lift, -82],
          [246, -121 - lift, -114],
          [199, -73 - lift, -74],
          [123, -35, 0],
        ],
        white,
        ink,
        2.4,
      )
      patch(
        [
          [199, -73 - lift, -74],
          [246, -121 - lift, -114],
          [220, -64 - lift, -70],
          [161, -30, -24],
          [121, -29, 2],
          [123, -35, 0],
        ],
        s === 1 ? '#96aec5' : '#8295b4',
        ink,
      )
      patch(
        [
          [180, -96 - lift, -90],
          [221, -112 - lift, -105],
          [176, -61 - lift, -57],
          [140, -45 - lift, -26],
        ],
        '#fe8232',
      )
      patch(
        [
          [167, -91 - lift, -82],
          [175, -94 - lift, -86],
          [135, -44 - lift, -21],
          [127, -41 - lift, -14],
        ],
        ink,
      )
      lane(
        [
          [221, -110 - lift, -105],
          [243, -119 - lift, -114],
        ],
        '#fffcd0',
        3,
      )
      patch(
        [
          [161, -21, -52],
          [216, -43 - lift, -80],
          [189, -12, -55],
          [145, 10, -21],
        ],
        '#334569',
        ink,
        3,
      )
      lane(
        [
          [170, -13, -37],
          [198, -28 - lift * 0.5, -45],
        ],
        lamp,
        3,
      )
      // Lower pincer.
      patch(
        [
          [60, 16, -14],
          [121, 21, -18],
          [150, 54, -8],
          [116, 72, 8],
          [66, 108 + lift * 0.28, 32],
          [86, 49, 21],
        ],
        '#10213e',
        ink,
        4,
      )
      patch(
        [
          [88, 44, 23],
          [124, 41, 20],
          [104, 73, 30],
          [66, 108 + lift * 0.28, 32],
        ],
        '#adc7dc',
        ink,
        2,
      )
      patch(
        [
          [95, 65, 23],
          [101, 68, 31],
          [73, 100 + lift * 0.28, 36],
        ],
        white,
      )
      patch(
        [
          [73, 40, 25],
          [86, 46, 26],
          [77, 65, 34],
          [58, 74, 40],
        ],
        s === 1 ? '#ffe9c9' : '#8fa5c0',
        ink,
        2,
      )
      patch(
        [
          [102, 13, 28],
          [145, 9, 23],
          [bx + 17, 42, -18],
          [bx - 17, 42, -18],
        ],
        shadow,
        ink,
        3,
      )
      patch(
        [
          [bx - 18, 42, -18],
          [bx + 18, 42, -18],
          [bx + 14, 48, -15],
          [bx - 15, 48, -15],
        ],
        lamp,
      )
      glow(...engine, 35, lamp, 0.52, 1.3)
      // Twin armoured nacelles.
      patch(
        [
          [68, -25, 0],
          [109, -53, 7],
          [155, -38, 0],
          [170, 5, 8],
          [143, 38, 28],
          [95, 37, 35],
          [74, 17, 25],
        ],
        shadow,
        ink,
        4,
      )
      patch(
        [
          [77, -25, 11],
          [108, -51, 9],
          [153, -37, 2],
          [164, -8, 11],
          [140, -18, 27],
          [111, -26, 38],
        ],
        s > 0 ? '#ffe6c8' : '#f1f8ff',
        ink,
      )
      patch(
        [
          [111, -26, 38],
          [140, -18, 27],
          [164, -8, 11],
          [155, 17, 17],
          [136, 31, 34],
          [118, 22, 44],
        ],
        s > 0 ? '#b57f72' : '#6291b5',
        ink,
      )
      patch(
        [
          [133, -18, 28],
          [160, -9, 16],
          [149, 9, 21],
          [128, 13, 35],
        ],
        metal,
        ink,
      )
      for (let j = 0; j < 3; j++)
        lane(
          [
            [133 + j * 7, -12 + j * 2, 36],
            [129 + j * 7, 6 - j, 40],
          ],
          ink,
          4,
        )
      patch(
        [
          [73, -22, 14],
          [110, -26, 38],
          [121, 20, 45],
          [100, 39, 33],
          [74, 20, 25],
        ],
        '#0a1429',
        ink,
        2.5,
      )
      patch(
        [
          [77, -20, 22],
          [106, -22, 39],
          [112, -10, 43],
          [85, -11, 32],
        ],
        blue,
      )
      for (let j = 0; j < 3; j++)
        lane(
          [
            [93 + j * 7, -2, 43],
            [89 + j * 7, 12, 44],
          ],
          lamp,
          3.8,
        )
      lane(
        [
          [100, 32, 35],
          [115, 20, 42],
        ],
        '#ed6c27',
        4,
      )
      lane(
        [
          [115, -44, 16],
          [133, -39, 18],
        ],
        '#ffffff',
        2,
      )
      const e = P(s * 155, -33, 10)
      disc(...e, 2.4, '#ffb32f')
      glow(...e, 8, '#ff6c29', 0.7, 2)
    }
    // Main hull and segmented lens, rendered in depth order.
    polygon(
      [
        [-82, -31, 10],
        [-54, -65, 5],
        [0, -78, 0],
        [55, -64, 5],
        [83, -30, 10],
        [74, 27, 19],
        [38, 72, 9],
        [0, 86, -7],
        [-41, 71, 8],
        [-75, 25, 20],
      ],
      metal,
      ink,
      5,
    )
    for (const s of sides) {
      const side = (points, c, edge) =>
        polygon(
          points.map(([a, b, z]) => [a * s, b, z]),
          c,
          edge,
        )
      side(
        [
          [0, -77, 0],
          [52, -64, 9],
          [81, -31, 19],
          [43, -32, 58],
          [0, -44, 65],
        ],
        s > 0 ? '#ffd4ac' : '#f4fcff',
        ink,
      )
      side(
        [
          [0, -71, 10],
          [21, -67, 16],
          [36, -46, 50],
          [0, -52, 55],
        ],
        s === 1 ? '#f56722' : '#ffb134',
      )
      side(
        [
          [81, -31, 19],
          [74, 18, 24],
          [49, 47, 38],
          [53, 3, 68],
          [42, -31, 58],
        ],
        s > 0 ? '#b77568' : '#7198bb',
        ink,
      )
      side(
        [
          [0, 79, 6],
          [41, 61, 24],
          [62, 29, 39],
          [31, 40, 62],
          [0, 51, 67],
        ],
        '#162747',
        ink,
      )
      side(
        [
          [0, 75, 18],
          [25, 65, 31],
          [18, 57, 51],
          [0, 59, 48],
        ],
        s > 0 ? '#92abc9' : '#eaf6ff',
      )
      side(
        [
          [58, 16, 56],
          [68, 9, 41],
          [63, 26, 47],
          [42, 44, 51],
        ],
        lamp,
      )
    }
    function band(r, z, n = 12, rot = PI / 12) {
      return Array.from({ length: n }, (_, i) => [
        r * cos((i * TAU) / n + rot),
        r * sin((i * TAU) / n + rot),
        z,
      ])
    }
    polygon(band(58, 62), shadow, ink, 3)
    polygon(band(53, 66), blue, ink, 2)
    polygon(band(48, 70), ink, metal)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6 + 0.04
      polygon(
        [
          [50, a],
          [50, a + 0.38],
          [43, a + 0.29],
          [43, a + 0.08],
        ].map(([r, v]) => [r * cos(v), r * sin(v), 75]),
        i % 3 === 0 || hot ? lamp : '#445572',
      )
    }
    polygon(band(38, 77, 32), hot ? '#8f271d' : '#074571', ink, 2)
    polygon(band(28, 80, 32), '#010a23', lamp, 2)
    const eye = P(0, 0, 84),
      pulse = 1 + 0.09 * sin(clock * 4)
    glow(...eye, hot ? 107 : 53, lamp, hot ? 0.97 : 0.56)
    glow(...eye, 9, lamp, 0.5, 8)
    disc(...eye, (hot ? 23 : 14) * pulse, lamp)
    disc(...eye, hot ? 15 : 7, '#fffce7')
    if (hot) glow(...eye, 14, '#ff7817', 0.85, 13)
    disc(...P(-10, -13, 82), 4, '#ffffffaa')
    ctx.restore()
    return [
      x + scale * (eye[0] * cos(roll) - eye[1] * sin(roll)),
      y + scale * (eye[1] * cos(roll) + eye[0] * sin(roll)),
    ]
  }
  function spray(x, y, c, count, speed) {
    if (reduced) return
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU,
        r = (0.17 + Math.random()) * speed
      bursts.push({
        x,
        y,
        vx: r * cos(a),
        vy: r * sin(a),
        born: clock,
        life: 0.22 + Math.random() * 0.7,
        color: i % 4 ? c : '#fffccc',
        k: 1 + 3 * Math.random(),
      })
    }
  }
  function flecks() {
    bursts = bursts.filter((p) => clock - p.born < p.life)
    for (const p of bursts) {
      const t = clock - p.born,
        age = t / p.life,
        d = t * (1.2 - 0.46 * age),
        x = p.x + d * p.vx,
        y = p.y + d * p.vy + t * t * 180
      ctx.globalAlpha = 1 - age * age
      stroke(
        [x, y],
        [x - 0.027 * p.vx * (1 - age), y - 0.027 * p.vy * (1 - age)],
        p.color,
        p.k * (1 - age) + 0.55,
      )
    }
    ctx.globalAlpha = 1
  }
  function ray(x, y, x2, y2, c, alpha, width) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    stroke([x, y], [x2, y2], c + '3d', width * 4)
    stroke([x, y], [x2, y2], c, width * 1.8)
    stroke([x, y], [x2, y2], '#fffde1', width * 0.65)
    ctx.restore()
  }
  function reticle(x, y, r, clr, left, fire) {
    const a = clock * 0.35
    ring(x, y, r, '#02091e5c', fire ? 9 : 2)
    ring(x, y, r, clr + '40', 2)
    if (fire) ring(x, y, r, clr, 6, -PI / 2, -PI / 2 + TAU * left)
    for (let j = 0; j < 4; j++) {
      const theta = (j * PI) / 2 + a
      ring(x, y, r * 1.07, clr, 2.5, theta - 0.135, theta + 0.135)
      const side = (j * PI) / 2
      stroke(
        [x + cos(side) * r * 0.96, y + sin(side) * r * 0.96],
        [x + cos(side) * r * 1.13, y + sin(side) * r * 1.13],
        clr,
        2.4,
      )
    }
  }
  // The escort travels below the target, opposite the attacker's approach.
  function escort(x, y, s, dir, t, down) {
    if (down && t > 0.49) return
    const fall = down && !reduced ? t * t : 0
    ctx.save()
    ctx.translate(x, y + fall * h * 0.7)
    ctx.scale(s * dir, s)
    ctx.rotate(0.1 + fall * 4)
    ctx.globalAlpha = down ? max(0, 1 - t * 2.15) : 0.94
    const flame = down ? '#ff8141' : ice
    const trail = ctx.createLinearGradient(-150, 0, -18, 0)
    trail.addColorStop(0, flame + '00')
    trail.addColorStop(1, flame + 'cf')
    for (let i of [1, -1]) {
      poly(
        [
          [-200, 2 + i * 11],
          [-20, i * 11 - 4],
          [-20, i * 11 + 4],
        ],
        trail,
      )
      poly(
        [
          [20, 0],
          [-34, -26 * i],
          [-26, -9 * i],
          [-38, -5 * i],
          [0, 0],
        ],
        '#67e9f9',
        ink,
        2,
      )
      glow(-25, i * 9, 8, flame, 0.7, 3)
    }
    poly(
      [
        [40, 0],
        [4, -10],
        [-24, -6],
        [-24, 9],
        [7, 10],
      ],
      '#c5f7ff',
      ink,
      2.4,
    )
    poly(
      [
        [21, 0],
        [4, -6],
        [-7, -1],
        [7, 2],
      ],
      ink,
    )
    stroke([-25, -6], [-25, 7], flame, 5)
    ctx.restore()
    if (down) {
      const progress = min(1, t / 0.42)
      glow(x, y, 68 * s, '#ffb03d', 1 - progress)
      ring(x, y, (12 + 54 * progress) * s, gold + alphaHex(1 - progress), 3)
      if (!reduced)
        for (let i = 0; i < 16; i++) {
          const dx = cos(i * 2.32) * s,
            dy = sin(i * 2.32) * s,
            L = progress * (43 + 33 * (i % 3))
          stroke(
            [x + dx * L, y + dy * L],
            [x + dx * (L + 15), y + dy * (L + 15)],
            gold + alphaHex(1 - progress),
            2.5 * s,
          )
        }
    }
  }
  function paint(now, phase, age, ep, finish, paused) {
    if (paused) return
    clock = now * 0.001
    const t = reduced ? 0 : clock,
      unit = min(h, w),
      a = age / 1000
    ctx.clearRect(0, 0, w, h)
    air(t, phase === 'home')
    if (phase === 'home') {
      const x = tall ? 0.466 * w : w * 0.693,
        y = (tall ? 0.3 : 0.47) * h
      const z = tall ? min(w / 601, h / 1240) : min(w / 1000, h / 577)
      interceptor(
        x,
        y + z * 8 * sin(t * 1.62),
        z,
        -0.32 + sin(t * 0.72) * 0.11,
        -0.16 + sin(t * 1.4) * 0.042,
        -0.19 + 0.055 * sin(t * 1.07),
        0.45 + 0.16 * cos(t * 1.5),
        false,
        true,
      )
      return
    }
    if (!ep || phase === 'end') return
    const fire = phase === 'fire',
      done = phase === 'feedback',
      hit = done && finish.status === 'hit'
    const d = phase === 'wait' && !reduced ? pow(max(0, 1 - a / 0.72), 3) : 0
    const x = w * 0.5 + d * cos(ep.theta) * w * 0.73,
      y = h * 0.438 + d * sin(ep.theta) * h * 0.7
    const z = min(w / 625, h / 685) * (1 - 0.68 * d) * (1 + 0.09 * (ep.gap - 0.37))
    const r = min(h * 0.19, w * 0.32)
    const cyan = fire ? '#ffa431' : ice
    const ky = reduced ? 0 : z * 4 * sin(t * 2.7),
      recoil = reduced ? 0 : fire ? 10 * z * Math.exp(-a * 14) : 0
    const burstY = y + ky,
      side = cos(ep.theta) > 0 ? 1 : -1
    const ax = w * (0.5 - side * (tall ? 0.326 : 0.312)),
      ay = h * (tall ? 0.608 : 0.576) + sin(t * 2.6) * 3
    const remain = fire ? max(0, 1 - age / ep.ms) : 1
    if (!done) {
      escort(ax, ay, min(w / 850, h / 800), side, a, fire)
      glow(x, y, r * 1.6, fire ? '#ff550c' : '#0365dc', fire ? 0.54 : 0.17)
      if (!d) reticle(x, y, r, cyan, remain, fire)
    }
    const lean = d * sin(ep.theta) * 0.76
    let eye = [x, y]
    if (!hit || a < 0.125) {
      const fade = done && !hit && !reduced ? min(1, a * 2) : 0
      ctx.globalAlpha = 1 - fade * 0.7
      eye = interceptor(
        x + fade * w * 0.16,
        burstY - recoil - fade * h * 0.13,
        z * (1 - fade * 0.6),
        0.065 * sin(t * 1.7) + d * 0.4,
        0.04 * cos(t * 2),
        lean + 0.04 * sin(t * 1.7) + fade * 0.51,
        fire ? 1 : 0.2,
        fire,
        false,
      )
      ctx.globalAlpha = 1
    }
    if (fire) {
      const [ex, ey] = eye
      if (!reduced) {
        const power = 1 - min(1, a / 0.3)
        glow(ex, ey, r * (0.83 + power), gold, 0.4 + power * 0.4)
        ring(ex, ey, r * (1.15 - power), gold + alphaHex(power), 4 + power * 7)
        ray(ex, ey, ax, ay, '#ff5025', power, 8 * z)
      }
    }
    if (done) {
      const c = hit ? (finish.elapsed <= 250 ? gold : ice) : red
      if (!origin) {
        origin = [x, burstY]
        if (hit) spray(...origin, c, 110, unit * 0.97)
        else spray(w * 0.5, h, c, 42, unit * 0.7)
      }
      const [ex, ey] = origin
      if (hit && !reduced) {
        const p = min(1, a / 0.72)
        for (const v of [0.08, 0.92]) ray(w * v, h * 1.04, ex, ey, ice, max(0, 1 - a / 0.23), 8 * z)
        glow(ex, ey, r * 2, c, (1 - p) ** 3)
        ring(
          ex,
          ey,
          r * (0.08 + 1.63 * (1 - (1 - p) ** 3)),
          c + alphaHex(1 - p),
          2 + 7 * (1 - p) ** 3,
        )
      }
      if (!hit) {
        const glass = ctx.createLinearGradient(0, 0, 0, h)
        glass.addColorStop(0, '#fa351500')
        glass.addColorStop(1, '#ff3e2855')
        ctx.fillStyle = glass
        ctx.fillRect(0, 0, w, h)
      }
      flecks()
      if (a > 0.095 || reduced)
        medal(ex, ey, min(r * 0.68, w * 0.165), c, hit, finish.elapsed <= 250, a)
    } else {
      origin = undefined
      bursts.length = 0
    }
  }
  function alphaHex(t) {
    return Math.round(255 * min(1, max(0, t)))
      .toString(16)
      .padStart(2, '0')
  }
  function medal(x, y, r, c, hit, elite, a) {
    ctx.save()
    ctx.translate(x, y)
    const z = (r / 100) * (reduced ? 1 : 1 + 0.45 * Math.exp(-a * 11) * sin((a - 0.09) * 21))
    ctx.scale(z, z)
    glow(0, 0, 134, c, 0.46)
    ring(0, 0, 97, c, 2)
    const hex = Array.from({ length: 6 }, (_, i) => [
      83 * sin((i * PI) / 3),
      83 * cos((i * PI) / 3),
    ])
    poly(hex, '#061331eb', c, 6)
    if (hit) {
      if (elite)
        for (const s of [1, -1]) {
          ctx.scale(s, 1)
          poly(
            [
              [82, -28],
              [155, -56],
              [122, -5],
              [82, 9],
            ],
            c,
          )
          poly(
            [
              [82, 21],
              [119, 8],
              [99, 35],
              [82, 41],
            ],
            c,
          )
          ctx.scale(s, 1)
        }
      poly(
        [
          [-40, 7],
          [1, -56],
          [31, -56],
          [7, -13],
          [42, -13],
          [-23, 58],
          [-9, 7],
        ],
        c,
      )
    } else for (let s of [-1, 1]) stroke([-27, s * 27], [27, -s * 27], c, 15)
    ctx.restore()
  }
  return { paint }
})()
