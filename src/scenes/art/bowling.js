import { W, H, bayer, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'
import { COMBINATIONS, DECK_END, PINS, RESULT, ROUND, ballAt, barAt, createDeck, isSplit, pinAt } from '../pinfall.js'

// Camera: a point on the floor at depth z is drawn at `scale(z)` pixels per inch.
const [MID, HORIZON, EYE, HEADPIN] = [240, 80, 34, 240]
const scale = (z) => 600 / (HEADPIN + z)
const floorY = (s) => HORIZON + EYE * s
const PITCH = 66
const LANES = [-1, 0, 1]
const [LANE, WALL, RAIL] = [20.75, 30, 31.5]
const FRONT = scale(-5)
const BACK = scale(DECK_END)
const CURTAIN = scale(DECK_END + 26)

// The masking unit: one screen per lane above the pins.
const [SCREEN_W, SCREEN_H, SCREEN_Y, MASK_Y, MASK_END] = [148, 42, 62, 55, 112]
const screenX = (lane) => MID + lane * PITCH * 2.5 - SCREEN_W / 2

// 5x7 lettering, one base-32 digit per row.
const GLYPHS = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhe', H: 'hhhvhhh', I: 'e44444e',
  K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', R: 'uhhukih', S: 'fgge11u', T: 'v444444',
  U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh168gv', 3: 'eh161he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '!': '4444404',
}
const inText = (text, x, y, size) => {
  const col = Math.floor(x / size)
  const row = Math.floor(y / size)
  const glyph = GLYPHS[text[Math.floor(col / 6)]]
  return Boolean(glyph && row >= 0 && row < 7 && col % 6 < 5 && parseInt(glyph[row], 32) & (16 >> (col % 6)))
}

// Three adverts of three colours each. Each returns the colour number at u, v.
const ADS = [
  {
    colours: ['#c4163f', '#fff3da', '#ffc22e'],
    glow: '#ff5a6e',
    paint(u, v) {
      if (inText('FIZZ', u - 9, v - 5, 3)) return 1
      if (inText('CHERRY COLA', u - 9, v - 31, 1)) return 2
      const [x, y] = [u - 116, v - 22]
      const half = 10 + y * -0.12
      if (Math.abs(x - 3 - y * -0.2) < 1.2 && y < -8 && y > -20) return 1
      if (y > -11 && y < 17 && Math.abs(x) < half) {
        if (y < -8 || Math.abs(x) > half - 1.5) return 1
        return Math.hypot(x, y - 4) < 5.5 ? 1 : Math.abs(y - 4) < 1.5 ? 1 : 2
      }
      return hash(u >> 1, v >> 1, 71) > 0.965 && u > 86 ? 2 : 0
    },
  },
  {
    colours: ['#08626b', '#ffd65c', '#e8452c'],
    glow: '#1fe0b0',
    paint(u, v) {
      if (inText('PIZZA', u - 54, v - 6, 3)) return 1
      if (inText('HOT BY THE SLICE', u - 50, v - 32, 1)) return 1
      const [x, y] = [u - 26, v - 5]
      const half = 18 - y * 0.56
      if (y >= 0 && y < 32 && Math.abs(x) < half) {
        if (y < 5) return 2
        if ([[-7, 10], [6, 12], [-1, 20]].some(([a, b]) => Math.hypot(x - a, y - b) < 3.4)) return 2
        return 1
      }
      return 0
    },
  },
  {
    colours: ['#24106b', '#ff4fb4', '#66ecff'],
    glow: '#a45cff',
    paint(u, v) {
      if (inText('ROCK N', u - 8, v - 5, 2)) return 1
      if (inText('BOWL', u - 84, v - 5, 2)) return 2
      if (inText('FRIDAYS TILL 2', u - 8, v - 27, 1)) return 2
      // Equaliser along the bottom.
      const bar = Math.floor(u / 6)
      if (u > 96 && u % 6 > 1 && v > 38 - hash(bar, 0, 72) * 16 && v < 40) return v < 30 ? 2 : 1
      return hash(u, v, 73) > 0.992 ? 2 : 0
    },
  },
]

const pinRadius = (h) => {
  const shape = [[0, 1.05], [2, 1.75], [4.5, 2.4], [7, 2], [9.5, 1.05], [10.6, 0.95], [12, 1.15], [13.6, 1.3], [14.6, 0.95], [15, 0.4]]
  const i = Math.max(1, shape.findIndex(([at]) => at >= h))
  const [[a, ra], [b, rb]] = [shape[i - 1], shape[i]]
  return ra + ((rb - ra) * (h - a)) / (b - a)
}

export default function bowling(seed = Date.now()) {
  const p = createPainting(11)
  const { rand } = p

  const room = p.ramp(['#05040f', '#0f0b26', '#231547', '#43246b', '#7a3f8f'], 18)
  const wood = p.ramp(['#120a1c', '#3a1a2a', '#7a3b2c', '#b86d3a', '#e6a85e', '#ffe6b0'], 22)
  const chalk = p.ramp(['#2b2145', '#6a5f93', '#b3aed0', '#eeeaf5', '#ffffff'], 10)
  const red = p.ramp(['#5d1030', '#e0263f', '#ff7a6a'], 3)
  const marble = p.ramp(['#050f26', '#0b2f66', '#1272b0', '#3ccbe0', '#e8ffff'], 11)
  const metal = p.ramp(['#0d0d1c', '#33344f', '#71748f', '#c9ccda'], 8)

  const led = p.cycle(['#ffffff', '#ff7be0', '#e0269c', '#5a1468', '#1c0f4a', '#1c0f4a', '#d6ffff', '#4fe6ff', '#1580d8', '#1b2f86', '#1c0f4a', '#1c0f4a'], 16, 9)
  const haze = p.cycle(['#b0508e', '#8a2f78', '#561c58', '#2a1240', '#180d30', '#180d30', '#4a8fb0', '#2b7aa6', '#184a80', '#161f50', '#180d30', '#180d30'], 16, 9)
  const sign = p.cycle(['#fff4c8', '#ffd76a', '#ffb347', '#ff9a3a', '#ffb347', '#ffd76a'], 12, 7)
  const signGlow = p.cycle(['#7a4a3c', '#6a3a3e', '#552c42', '#4a2544', '#552c42', '#6a3a3e'], 12, 7)
  // A failing tube: mostly lit, with irregular stutters.
  const buzz = p.cycle([1, 1, 0.95, 1, 0.15, 0.9, 0.1, 0.1, 0.75, 1, 1, 0.3, 1, 1].map((t) => [38 + 217 * t, 22 + 88 * t, 66 + 130 * t]), 14, 8)
  const bulbs = p.cycle(['#fffbe0', '#ffd873', '#8a4a2c', '#3a1c2c', '#3a1c2c', '#8a4a2c'], 6, 8)
  const flash = p.cycle(['#ffffff', '#ffe45c', '#ff8a3a', '#ffe45c'], 4, 7)

  // The three adverts share the same pixels. Each combination of colours gets its
  // own three-slot cycle, so one turn of the palette swaps the advert on every
  // screen; `slot` picks which advert a screen starts on.
  const swaps = new Map()
  const swap = (x, y, colours, slot) => {
    const key = colours.join()
    if (!swaps.has(key)) swaps.set(key, p.cycle([colours[0], colours[2], colours[1]], 3, 0.2, 0.93))
    p.flow(x, y, swaps.get(key), slot)
  }
  const slotOf = (lane) => (3 - lane) % 3
  const shine = [0.12, 0.3, 0.5, 0.72].map((t) => {
    const base = p.palette[wood.lo + Math.round(t * (wood.n - 1))]
    return ADS.map(({ glow }) => [1, 3, 5].map((i, c) => base[c] * 0.45 + parseInt(glow.slice(i, i + 2), 16) * (0.12 + t * 0.6)))
  })

  // Lane, gutters and capping, pits and side walls, all found by casting a ray per pixel.
  const pinLight = (s) => 1 - smooth(FRONT, FRONT * 1.35, s)
  p.each((x, y) => {
    const dx = x + 0.5 - MID
    const ground = (y + 0.5 - HORIZON) / EYE
    // The nearest surface is the one with the largest scale.
    let hit = { s: Math.max(ground, CURTAIN), kind: ground > BACK ? 'floor' : 'curtain' }
    for (const lane of LANES) {
      if (Math.abs(dx / FRONT - lane * PITCH) > WALL) continue
      for (const side of [-1, 1]) {
        const s = dx / (lane * PITCH + side * WALL)
        if (s > hit.s && s < FRONT) hit = { s, kind: 'wall' }
      }
    }
    const lane = clamp(Math.round(dx / Math.max(ground, FRONT) / PITCH), -1, 1)
    if (ground < FRONT && Math.abs(dx / FRONT - lane * PITCH) > WALL) {
      // Pillar between two pits.
      const across = (Math.abs(dx / FRONT - lane * PITCH) - WALL) / 3
      return p.tone(x, y, metal, 0.42 - across * 0.3 + (y < MASK_END + 2 ? -0.2 : 0))
    }
    if (hit.kind === 'wall') {
      const deep = (hit.s - CURTAIN) / (FRONT - CURTAIN)
      const up = EYE - (y - HORIZON) / hit.s
      return p.tone(x, y, room, 0.28 + deep * 0.42 - up * 0.012 + (Math.abs(up - 9) < 0.5 ? 0.18 : 0))
    }
    if (hit.kind === 'curtain') {
      const fold = Math.sin((dx / CURTAIN) * 1.1 + Math.sin(y / 9)) * 0.09
      return p.tone(x, y, room, 0.2 + fold - smooth(130, 147, y) * 0.16 - smooth(122, 112, y) * 0.12)
    }
    const s = ground
    const z = 600 / s
    const at = dx / s - lane * PITCH
    const off = Math.abs(at)
    if (off < LANE) {
      const board = Math.floor((at + LANE) / 1.064)
      const seam = s > 3.4 && (at + LANE) % 1.064 < 0.9 / s ? -0.09 : 0
      const grain = (hash(board, lane, 61) - 0.5) * 0.12 + (fbm(at * 2.2, z / 26, 62) - 0.5) * 0.14
      let t = 0.42 + grain + seam + pinLight(s) * 0.34 - smooth(4, 5.8, s) * 0.16 - (off / LANE) ** 4 * 0.12
      // Arrows and guide dots.
      const arrow = Math.round(at / 5) * 5
      const tip = 160 - Math.abs(arrow) * 0.7
      if (Math.abs(arrow) <= 15 && z < tip && z > tip - 9 && Math.abs(at - arrow) < (tip - z) * 0.14) t = 0.1
      const dot = Math.round(at / 3) * 3
      if (Math.abs(dot) > 4 && Math.abs(dot) < 18 && Math.hypot((at - dot) * 1.6, (z - 118) / 1.7) < 0.9) t = 0.12
      // The screens mirrored in the oil.
      const polish = smooth(190, 226, y) * smooth(LANE, LANE * 0.45, off) * (0.6 + noise(at * 1.5, y / 40, 63) * 0.5) * 0.85
      if (polish > bayer(x + 2, y + 1)) return swap(x, y, shine[Math.floor(clamp(t * 4 + bayer(x, y) - 0.5, 0, 3))], slotOf(lane))
      return p.tone(x, y, wood, t)
    }
    const phase = -z * 0.28
    const near = Math.exp(-Math.abs(off - RAIL) / 4)
    if (off < WALL) {
      const bowl = (off - (LANE + WALL) / 2) / 4.6
      if (near * 1.3 + (1 - Math.abs(bowl)) * 0.12 > bayer(x, y) + 0.08) return p.flow(x, y, haze, -phase)
      return p.tone(x, y, metal, 0.1 + bowl * Math.sign(at) * 0.1 + smooth(0.8, 1, Math.abs(bowl)) * 0.4)
    }
    if (near > bayer(x, y) + 0.1) return p.flow(x, y, haze, -phase)
    p.tone(x, y, metal, 0.22 + (Math.abs(off - PITCH / 2) < 0.6 ? 0.2 : 0))
  }, 0, MASK_END)

  // Glowing bumper rails on posts, pulses running towards the pins.
  for (const lane of LANES) {
    for (const side of [-1, 1]) {
      const place = (s, up) => [MID + (lane * PITCH + side * RAIL) * s, floorY(s) - up * s]
      for (let z = 0; z < 170; z += 14) {
        const s = scale(-z - 5)
        const [x, y] = place(s, 5)
        p.each((i, j) => p.tone(i, j, metal, 0.75 - (i - x + s / 2) * 0.12), x - s * 0.4, y, x + s * 0.4, y + 5 * s)
      }
      for (let y = FRONT * (EYE - 5) + HORIZON; y < H + 14; y += 0.25) {
        const s = (y - HORIZON) / (EYE - 5)
        const [x] = place(s, 5)
        const r = s * 0.62
        for (let d = -r; d <= r; d += 0.5) p.flow(x + d, y, led, (600 / s) * 0.28 + (Math.abs(d) > r * 0.62 ? 1.2 : 0))
      }
    }
  }

  // Ceiling with converging light tubes, then the beam that carries the sign.
  p.each((x, y) => {
    const s = (HORIZON - y - 0.5) / 21
    const across = (x + 0.5 - MID) / s
    const tube = Math.abs(across - Math.round(across / 33) * 33)
    const z = 600 / s
    if (y < 26 && tube < 0.7) return p.flow(x, y, led, z * 0.28 + 5)
    if (y < 26 && Math.exp(-tube / 3.2) > bayer(x, y) + 0.12) return p.flow(x, y, haze, z * 0.28 + 5)
    if (y < 26) return p.tone(x, y, room, 0.12 + (Math.floor(z / 13) + Math.floor(across / 11)) % 2 * 0.07 + (across % 11 === 0 ? 0.1 : 0))
    p.tone(x, y, room, 0.3 - smooth(26, 55, y) * 0.16 + (y < 28 ? 0.25 : 0) + (noise(x / 40, y / 9, 64) - 0.5) * 0.08)
  }, 0, 0, W, MASK_Y)

  // Neon sign: a wave of light runs through it, and one letter is on its way out.
  const title = 'COSMIC LANES'
  const signX = MID - title.length * 6 + 1
  const broken = 9
  const lit = (x, y) => inText(title, x - signX, y - 34, 2)
  p.each((x, y) => {
    const letter = Math.floor((x - signX) / 12)
    if (lit(x, y)) return p.flow(x, y, letter === broken ? buzz : sign, letter === broken ? 0 : x * 0.07)
    if (letter === broken) return
    let gap = 9
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (lit(x + i, y + j)) gap = Math.min(gap, Math.hypot(i, j))
    if (1.15 - gap / 4.6 > bayer(x, y)) p.flow(x, y, signGlow, x * 0.07)
  }, signX - 6, 28, signX + title.length * 12 + 4, MASK_Y)
  // Neon comets either side of it.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 118; i++) {
      const x = MID + side * (92 + i)
      const y = 41 + Math.sin(i / 11) * 6
      for (let d = 0; d < 2; d++) p.flow(x, y + d, led, i * -0.22)
    }
  }

  // Masking unit: a dark fascia, chasing bulbs, and the screens.
  p.each((x, y) => p.tone(x, y, room, 0.22 + (y < MASK_Y + 1 || y > MASK_END - 2 ? 0.35 : 0)), 0, MASK_Y, W, MASK_END)
  for (const lane of LANES) {
    const x0 = screenX(lane)
    p.each((x, y) => {
      const [u, v] = [x - x0, y - SCREEN_Y]
      if (u >= 0 && v >= 0 && u < SCREEN_W && v < SCREEN_H) return swap(x, y, ADS.map((ad) => ad.colours[ad.paint(u, v)]), slotOf(lane))
      if (u < -1 || v < -1 || u > SCREEN_W || v > SCREEN_H) return
      p.tone(x, y, metal, 0.5)
    }, x0 - 1, SCREEN_Y - 1, x0 + SCREEN_W + 1, SCREEN_Y + SCREEN_H + 1)
    const [w, h] = [SCREEN_W + 6, SCREEN_H + 6]
    for (let i = 0; i < 2 * (w + h); i += 4) {
      const [x, y] = i < w ? [i, 0] : i < w + h ? [w, i - w] : i < 2 * w + h ? [2 * w + h - i, h] : [0, 2 * (w + h) - i]
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.flow(x0 - 4 + x + a, SCREEN_Y - 4 + y + b, bulbs, i / 4)
    }
  }

  // --- Sprites, redrawn every frame ---

  const onLane = (x, y, lane = 0) => Math.abs((x + 0.5 - MID) / ((y + 0.5 - HORIZON) / EYE) - lane * PITCH) < LANE
  const boxed = (y, top, bottom) => y >= top && y < bottom
  const deckEdge = floorY(BACK)

  // A pin is a row of discs along its axis. `mirror` draws its reflection in the lane.
  const drawPin = ({ x, y, z, lean, angle }, lane, mirror) => {
    const s = scale(z)
    const axis = [Math.sin(lean) * Math.cos(angle), Math.cos(lean), -Math.sin(lean) * Math.sin(angle)]
    const middle = y + 2.2 + 3.6 * Math.abs(axis[1])
    const flip = mirror ? -1 : 1
    const [cx, cy] = [MID + (lane * PITCH + x) * s, floorY(s) - middle * s * flip]
    const [ax, ay] = [axis[0] * s, -axis[1] * s * flip]
    const long = Math.hypot(ax, ay) || 1
    const [nx, ny] = [-ay / long, ax / long]
    const bottom = z > DECK_END ? deckEdge : H
    for (let i = 0; i <= 38; i++) {
      // Start from the end that points away from the viewer.
      const h = (axis[2] < 0 ? i : 38 - i) * (15 / 38)
      const r = pinRadius(h) * s
      const [px, py] = [cx + ax * (h - 5.8), cy + ay * (h - 5.8)]
      const band = (h > 9.4 && h < 10.2) || (h > 11 && h < 11.8)
      p.each((X, Y) => {
        const [i, j] = [X + 0.5 - px, Y + 0.5 - py]
        if (i * i + j * j > r * r || !boxed(Y, MASK_END, bottom)) return
        if (mirror) {
          if (onLane(X, Y, lane) && 0.62 - (Y - floorY(s)) / 60 > bayer(X, Y)) p.tone(X, Y, wood, band ? 0.5 : 0.93)
          return
        }
        // Light falls from the upper left, whichever way the pin lies.
        const q = ((i * nx + j * ny) / r) * (nx + ny * 0.6 < 0 ? -1 : 1)
        const t = 0.98 - smooth(-0.1, 1, q) * 0.62 - smooth(-0.6, -1, q) * 0.22 - (z > DECK_END ? 0.3 : 0)
        p.tone(X, Y, band ? red : chalk, t)
      }, px - r, py - r, px + r + 1, py + r + 1)
    }
  }

  const drawBall = ({ x, y, z, roll }, mirror) => {
    const s = scale(z)
    const r = 4.25 * s
    const [cx, cy] = [MID + x * s, floorY(s) - (mirror ? -y : y) * s]
    const [cos, sin] = [Math.cos(roll), Math.sin(roll)]
    p.each((X, Y) => {
      const [nx, ny] = [(X + 0.5 - cx) / r, (Y + 0.5 - cy) / r]
      const d = nx * nx + ny * ny
      if (d > 1 || (z > DECK_END && Y >= deckEdge)) return
      if (mirror) {
        if (onLane(X, Y) && 0.75 - (Y - floorY(s)) / 70 > bayer(X, Y)) p.tone(X, Y, marble, 0.22 + (1 - d) * 0.2)
        return
      }
      const nz = Math.sqrt(1 - d)
      // Swirls and finger holes turn with the ball.
      const [ty, tz] = [ny * cos + nz * sin, nz * cos - ny * sin]
      const swirl = Math.sin(nx * 4 + ty * 3 + Math.sin(tz * 4 + nx * 2) * 2)
      const hole = [[-0.16, 0.2], [0.16, 0.2], [0, -0.2]].some(([a, b]) => tz > 0 && Math.hypot(nx - a, ty - b) < 0.1)
      const light = clamp(-nx * 0.4 - ny * 0.6 + nz * 0.6)
      const spark = Math.hypot(nx + 0.36, ny + 0.48) < 0.15 ? 0.6 : 0
      p.tone(X, Y, marble, hole ? 0.02 : 0.1 + light * (0.52 + swirl * 0.2) + spark)
      if (Math.abs(nx) > 0.72 && d > 0.8 && ny > -0.3) p.flow(X, Y, led, (HEADPIN + z) * 0.28)
    }, cx - r, cy - r, cx + r + 1, cy + r + 1)
  }

  const drawBar = ({ z, lift }) => {
    const s = scale(z)
    p.each((X, Y) => {
      const up = (floorY(s) - Y) / s - lift
      const at = (X + 0.5 - MID) / s
      if (up < 0 || !boxed(Y, MASK_END, z > DECK_END ? deckEdge : H)) return
      if (Math.abs(up - 3.8) < 1.1) return p.tone(X, Y, red, Math.abs(at % 6) < 3 ? 0.55 : 0.05)
      p.tone(X, Y, metal, 0.35 + up * 0.08)
    }, MID - 29 * s, floorY(s) - (lift + 8) * s, MID + 29 * s, floorY(s) - lift * s + 1)
  }

  // The verdict takes over the middle screen once the pins settle.
  const drawResult = ({ down, seen }) => {
    const count = down.filter(Boolean).length
    const x0 = screenX(0)
    const text = count === 10 ? 'STRIKE!' : count === 0 ? 'GUTTER' : isSplit(down) ? 'SPLIT' : `${count} ${count === 1 ? 'PIN' : 'PINS'}`
    const size = count === 10 ? 3 : 2
    const small = `COMBO ${seen} OF ${COMBINATIONS}`
    const middle = count === 10 ? SCREEN_W / 2 : 56
    const start = (string, scaled) => Math.round(middle - (string.length * 6 - 1) * scaled * 0.5)
    p.each((x, y) => {
      const [u, v] = [x - x0, y - SCREEN_Y]
      if (inText(text, u - start(text, size), v - (count === 10 ? 6 : 9), size)) return p.flow(x, y, flash, count === 10 ? u * 0.06 : 0)
      if (count !== 10 && inText(small, u - start(small, 1), v - 30, 1)) return p.tone(x, y, chalk, 0.75)
      if (count === 10 && inText(small, u - start(small, 1), v - 32, 1)) return p.tone(x, y, chalk, 1)
      p.tone(x, y, room, 0.1)
      if (count === 10) {
        // Sunburst turned by the rail lights' own colours.
        const spoke = (Math.atan2(v - 21, u - 74) / Math.PI) * 24
        const clear = v > 4 && v < 41 && Math.abs(u - 74) < 66
        if (!clear || bayer(x, y) < 0.3) p.flow(x, y, clear ? haze : led, spoke + 48)
      }
    }, x0, SCREEN_Y, x0 + SCREEN_W, SCREEN_Y + SCREEN_H)
    if (count === 10) return
    PINS.forEach((pin, i) => {
      const [cx, cy] = [x0 + 124 + pin.x * 0.85, SCREEN_Y + 34 - pin.row * 8.5]
      p.each((x, y) => {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 3.2) p.tone(x, y, down[i] ? room : chalk, down[i] ? 0.55 : 1)
      }, cx - 4, cy - 4, cx + 5, cy + 5)
    })
  }

  // Neighbouring lanes stand ready and never move, so they belong to the picture.
  const farToNear = [...PINS].reverse()
  for (const lane of [-1, 1]) {
    for (const mirror of [true, false]) for (const { x, z } of farToNear) drawPin({ x, y: 0, z, lean: 0, angle: 0 }, lane, mirror)
  }

  const picture = p.pixels.slice()
  const deal = createDeck(seed)
  let began
  let round = -1
  let current
  p.move = (time) => {
    began ??= time
    while (round < Math.floor((time - began) / ROUND)) {
      current = deal()
      round++
    }
    const t = time - began - round * ROUND
    p.pixels.set(picture)
    const pins = PINS.map((_, i) => pinAt(current, i, t)).sort((a, b) => b.z - a.z)
    const ball = ballAt(current, t)
    const bar = barAt(t)
    pins.forEach((pin) => pin.z < DECK_END && drawPin(pin, 0, true))
    if (ball && ball.z < DECK_END) drawBall(ball, true)
    const sprites = pins.map((pin) => ({ z: pin.z, draw: () => drawPin(pin, 0) }))
    if (ball) sprites.push({ z: ball.z, draw: () => drawBall(ball) })
    if (bar) sprites.push({ z: bar.z, draw: () => drawBar(bar) })
    sprites.sort((a, b) => b.z - a.z).forEach(({ draw }) => draw())
    if (t > RESULT) drawResult(current)
  }
  return p
}
