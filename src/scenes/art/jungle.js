import { W, H, clamp, createPainting, fbm, hash, lerp, noise, smooth } from '../engine.js'

export default function jungle() {
  const p = createPainting(404)
  const { rand, pixels } = p

  const air = p.ramp(['#06141a', '#0e2c30', '#1f4c4a', '#437468', '#7fa38c', '#b9cdb0', '#e3ead2'], 24)
  const leaf = p.ramp(['#03100f', '#08281f', '#104a2c', '#257536', '#5ca63c', '#a9d455', '#ecf8b0'], 22)
  const bark = p.ramp(['#0a0b0f', '#231f22', '#4a3f3a', '#7d6d5c', '#b3a78c'], 11)
  const coat = p.ramp(['#1a0d08', '#5a3214', '#a8662a', '#dc9c48', '#f6d28c', '#fff2d4'], 13)
  const red = p.ramp(['#3a0812', '#a01820', '#ec3a2a', '#ff8a5c'], 7)
  const blue = p.ramp(['#081a4a', '#1a58b4', '#54b4ec'], 5)
  const gold = p.ramp(['#8a3c0c', '#f08a18', '#ffd23c', '#fff4a4'], 6)
  const ink = p.ramp(['#05060a', '#20242e', '#5c6470', '#f4f2e8'], 6)
  const blink = p.cycle([...Array(17).fill('#ffc53a'), '#5a3214'], 18, 4.5)

  const glow = (x, y) => 0.36 + 0.6 * Math.exp(-(((x - 258) / 120) ** 2) - ((y - 84) / 74) ** 2)
  p.each((x, y) => p.tone(x, y, air, glow(x, y) + (fbm(x / 34, y / 12, 2) - 0.5) * 0.14))

  // A palm: ringed trunk and a crown of drooping fronds.
  const frond = (x, y, angle, len, droop, ramp, tone, gloss = 0.16) => {
    for (let i = 0; i < len; i++) {
      const t = i / len
      angle += droop / len
      x += Math.cos(angle)
      y += Math.sin(angle)
      p.tone(x, y, ramp, tone + gloss)
      const reach = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * len * 0.3
      for (const side of [-1, 1]) {
        const way = angle + side * 1.05
        for (let d = 1; d < reach; d++) p.tone(x + Math.cos(way) * d, y + Math.sin(way) * d + (d * d) / (reach * 5), ramp, tone + (side * Math.cos(angle) < 0 ? gloss * 0.7 : -0.03) - (i % 3 ? 0 : 0.07) - (d / reach) * 0.05)
      }
    }
  }
  const palm = (x, foot, top, lean, size, ramp, tone) => {
    for (let y = foot; y > top; y--) {
      const t = (foot - y) / (foot - top)
      for (let d = -size * 0.06; d <= size * 0.06; d++) p.tone(x + lean * t * t + d, y, ramp, tone + (d < 0 ? 0.05 : -0.02) - (y % 4 ? 0 : 0.05))
    }
    for (let i = 0; i < 9; i++) {
      const angle = -Math.PI * (0.02 + (i / 8) * 0.96)
      frond(x + lean, top, angle, size * (0.8 + rand() * 0.35), Math.cos(angle) * 1.7, ramp, tone + rand() * 0.05, 0.07)
    }
  }
  // Ranks of jungle dissolving into the rain.
  for (let rank = 0; rank < 4; rank++) {
    const fade = [0.84, 0.68, 0.5, 0.32][rank]
    for (let i = 0; i < 12 - rank * 2; i++) {
      const x = rand() * W
      if (rank > 1 && Math.abs(x - 258) < 60) continue
      const half = [2, 3, 4, 6][rank]
      const lean = (rand() - 0.5) * 16
      for (let y = 0; y < 200; y++) {
        for (let d = -half; d <= half; d++) p.tone(x + lean * (y / 200) + d, y, air, glow(x, y) * fade + (d < -half * 0.4 ? 0.05 : 0) + (noise(x + d, y / 7, 9) - 0.5) * 0.06)
      }
    }
    for (let i = 0; i < 7 - rank; i++) {
      const x = ((i + rand()) / (7 - rank)) * W
      if (rank > 1 && Math.abs(x - 258) < 70) continue
      palm(x, 196, 66 + rank * 6 + rand() * 50, (rand() - 0.5) * 34, 30 + rank * 9, air, glow(x, 100) * fade)
    }
    for (let i = 0; i < 34; i++) {
      const x = rand() * W
      const wall = smooth(20, 190, Math.abs(x - 258))
      p.foliage(x, rand() < 0.4 ? rand() * 26 * (0.4 + wall) : 186 - rand() * (20 + wall * 70), 12 + rand() * 15, 7 + rand() * 8, air, { base: glow(x, 110) * fade * 0.62, gain: 0.36 * fade, side: Math.sign(258 - x) * -0.2 })
    }
    p.each((x, y) => {
      const now = (pixels[y * W + x] - air.lo) / (air.n - 1)
      p.tone(x, y, air, lerp(now, glow(x, y), smooth(120, 196, y) * (0.72 - rank * 0.19) * fbm(x / 50 + rank * 5, y / 11, 12)))
    }, 0, 110, W, 202)
  }

  // Banks close in on a flooded stream.
  const shore = 197
  const bank = (x) => shore + 1 + smooth(66, 215, Math.abs(x - 262)) * 44 + (noise(x / 13, 0, 21) - 0.5) * 9
  for (let i = 0; i < 40; i++) {
    const x = rand() * W
    if (Math.abs(x - 262) > 66) p.foliage(x, 196 - rand() * 28, 12 + rand() * 12, 8 + rand() * 8, leaf, { base: 0.08, gain: 0.5 })
  }
  const before = pixels.slice()
  p.each((x, y) => {
    if (y < bank(x)) {
      const lump = fbm(x / 9, y / 4, 31) - fbm(x / 9, y / 4 + 0.4, 31)
      p.tone(x, y, leaf, 0.24 + lump * 1.1 + 0.2 * Math.exp(-(((x - 262) / 110) ** 2)))
    } else p.reflect(x, y, shore, before, [air, leaf])
  }, 0, shore - 3)
  for (let i = 0; i < 60; i++) {
    const x = rand() * W
    if (Math.abs(x - 262) > 50) p.foliage(x, bank(x) - 4 - rand() * 14, 7 + rand() * 8, 5 + rand() * 5, leaf, { base: 0.05, gain: 0.55 })
  }

  // Rounded, lit form built from tapered limbs: [x1, y1, r1, x2, y2, r2].
  const body = (parts, ramp, { base = 0.55, mark = () => 0, from = 0, to = 1 } = {}) => {
    for (const [x1, y1, r1, x2 = x1, y2 = y1 + 0.01, r2 = r1] of parts) {
      const r = Math.max(r1, r2) + 1
      const span = (x2 - x1) ** 2 + (y2 - y1) ** 2
      p.each((x, y) => {
        const t = clamp(((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / span)
        const width = lerp(r1, r2, t)
        const nx = (x - lerp(x1, x2, t)) / width
        const ny = (y - lerp(y1, y2, t)) / width
        const d = Math.hypot(nx, ny)
        if (d > 1 || t < from || t > to) return
        p.tone(x, y, ramp, base - ny * 0.26 - nx * 0.08 - smooth(0.72, 1, d) * (ny > -0.2 ? 0.2 : 0.02) + mark(x, y, ny, t))
      }, Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r + 1, Math.max(y1, y2) + r + 1)
    }
  }
  const dots = (range, list) => list.forEach(([x, y, k]) => p.flow(x, y, range, k))
  const mossy = (x1, y1, r1, x2, y2, r2) => {
    body([[x1, y1, r1, x2, y2, r2]], bark, { base: 0.4, mark: (x, y) => (noise(x / 9, y / 1.5, 41) - 0.5) * 0.4 })
    for (let i = 0; i < Math.hypot(x2 - x1, y2 - y1) * 0.5; i++) {
      const t = rand()
      const r = lerp(r1, r2, t)
      p.foliage(lerp(x1, x2, t), lerp(y1, y2, t) - r * 0.75, 3 + rand() * 4, 1.5 + rand() * 1.8, leaf, { base: 0.18, gain: 0.6 })
      if (rand() < 0.3) for (let k = 0; k < 4 + rand() * 9; k++) p.tone(lerp(x1, x2, t), lerp(y1, y2, t) + r * 0.6 + k, leaf, 0.34 - k * 0.015)
    }
  }

  // A great buttressed tree on the left, and lianas.
  p.each((x, y) => {
    const half = 25 + 5 * Math.sin(y / 40) + 62 * smooth(120, 262, y) ** 2.4
    const u = (x - 42) / half
    if (Math.abs(u) > 1) return
    const fin = 1 - Math.abs(noise(u * 4 + 3, y / 90, 61) * 2 - 1)
    p.tone(x, y, bark, 0.1 + fin * 0.42 + smooth(0.55, 1, u) * 0.24 + (noise(x / 2, y / 8, 62) - 0.5) * 0.14)
    if (noise(x / 8, y / 14, 63) > 0.6 && rand() < 0.85) p.tone(x, y, leaf, 0.18 + fin * 0.24 + smooth(0.4, 1, u) * 0.16)
  }, 0, 0, 140)
  const tan = () => 0.2 + rand() * 0.14
  p.limb(60, 128, -0.16, 122, 8, bark, tan)
  p.limb(486, 96, Math.PI + 0.12, 148, 9, bark, tan)
  for (const [x, sag, top, low, end] of [[118, 24, 0, 96, 176], [186, 10, 0, 60, 204], [372, -26, 0, 90, 318], [430, 6, 0, 150, 440]]) {
    for (let t = 0; t < 1; t += 0.003) {
      const lx = lerp(x, end, t) + sag * Math.sin(t * 9) * 0.12
      const ly = top + low * 4 * t * (1 - t) * 0.9
      p.tone(lx, ly, bark, 0.42)
      p.tone(lx + 1, ly, bark, 0.16)
      if (rand() < 0.12) p.foliage(lx, ly + 2, 2 + rand() * 3, 2 + rand() * 2, leaf, { base: 0.12, gain: 0.5 })
    }
  }

  // The jaguar, sheltering along a fallen trunk.
  mossy(150, 218, 13, 356, 204, 9)
  const rosette = (size) => (x, y, ny) => {
    const gx = x / size
    const gy = y / (size * 0.8)
    let best = 9
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(gx) + i
      const cy = Math.floor(gy) + j
      best = Math.min(best, Math.hypot(gx - cx - 0.25 - hash(cx, cy, 71) * 0.5, gy - cy - 0.25 - hash(cx, cy, 72) * 0.5))
    }
    const ring = size > 5 ? best > 0.24 && best < 0.45 && hash(x, y, 73) > 0.16 : best < 0.33
    return ring ? -0.5 : size > 5 && best < 0.24 ? -0.08 : ny > 0.5 ? 0.14 : 0
  }
  const pelt = { base: 0.56, mark: rosette(6.5) }
  const spots = { base: 0.58, mark: rosette(3.6) }
  body([[196, 196, 4, 178, 206, 3.4], [178, 206, 3.4, 172, 224, 3], [172, 224, 3, 180, 236, 2.8]], coat, { base: 0.54, mark: (x, y, ny, t) => (Math.floor(y / 3.4) % 2 ? -0.4 : 0) })
  body([[252, 188, 6, 262, 201, 4.5]], coat, { base: 0.4, mark: rosette(3.6) })
  body([[206, 190, 14], [208, 188, 13, 252, 184, 13], [252, 184, 13.5]], coat, pelt)
  body([[205, 198, 7.5, 222, 203, 5], [222, 203, 4.6, 231, 204, 4]], coat, spots)
  body([[248, 190, 7.5, 246, 206, 5], [246, 206, 5, 249, 222, 4], [250, 224, 4.6]], coat, spots)
  body([[256, 180, 11, 270, 170, 10]], coat, pelt)
  body([[266, 155, 4.2], [286, 155, 4.2]], coat, { base: 0.4 })
  body([[266, 156, 2], [286, 156, 2]], ink, { base: 0.2 })
  body([[276, 166, 12.5]], coat, { base: 0.62, mark: (x, y, ny) => (ny < -0.25 && hash(x >> 1, y >> 1, 74) > 0.66 ? -0.42 : 0) })
  body([[269, 173, 5.6], [283, 173, 5.6], [276, 177, 4.6]], coat, { base: 0.86 })
  body([[276, 164, 3.4, 276, 169, 3]], coat, { base: 0.66 })
  for (let d = -3; d <= 3; d++) p.tone(276 + d, 170, red, 0.42 - Math.abs(d) * 0.06)
  for (let d = -2; d <= 2; d++) p.tone(276 + d, 171, red, 0.24)
  dots(ink, [[276, 172, 0], [276, 173, 0], [275, 174, 0], [277, 174, 0], [274, 175, 0], [278, 175, 0], [273, 175, 0], [279, 175, 0], [272, 174, 0], [280, 174, 0]])
  for (const x of [268, 281]) {
    for (let d = -1; d < 5; d++) dots(ink, [[x + d, 162, 0], [x + d, 166, d > 0 && d < 3 ? 0 : 1]])
    for (let d = 0; d < 4; d++) for (let k = 163; k < 166; k++) p.flow(x + d, k, blink, 0)
    dots(ink, [[x - 1, 163, 0], [x - 1, 164, 0], [x + 4, 163, 0], [x + 4, 164, 0], [x + 1, 163, 0], [x + 2, 163, 0], [x + 1, 164, 0], [x + 2, 164, 0]])
  }
  for (const [x, y] of [[267, 173], [270, 175], [282, 175], [285, 173], [268, 176], [284, 176]]) p.tone(x, y, coat, 0.2)

  // Two macaws on the right-hand branch: one scarlet, one blue-and-gold.
  const macaw = (x, y, way, chest, wing) => {
    const at = (list) => list.map(([a, b, r, c, d, s]) => (c === undefined ? [x + a * way, y + b, r] : [x + a * way, y + b, r, x + c * way, y + d, s]))
    body(at([[8, 26, 3.4, 16, 62, 1.2]]), chest, { base: 0.45 })
    body(at([[9, 28, 2.4, 15, 54, 1]]), blue, { base: 0.5 })
    body(at([[1, 3, 6, 5, 20, 7]]), chest, { base: 0.62 })
    body(at([[0, -3, 6.4]]), chest, { base: 0.66 })
    body(at([[7, 8, 5, 11, 34, 1.8]]), wing[0], { base: 0.56, mark: (px, py) => (py % 4 === 0 ? -0.14 : 0) })
    body(at([[7, 8, 5, 11, 34, 1.8]]), wing[1], { base: 0.56, from: 0.3, mark: (px, py) => (py % 4 === 0 ? -0.14 : 0) })
    body(at([[7, 8, 5, 11, 34, 1.8]]), blue, { base: 0.55, from: 0.52, mark: (px) => (px % 3 === 0 ? -0.2 : 0) })
    body(at([[-3, -3, 3.4]]), ink, { base: 1.15 })
    body(at([[-6, -4, 3.2, -8, 1, 1.4]]), ink, { base: chest === red ? 1 : 0.25 })
    body(at([[-5, 1, 1.8]]), ink, { base: 0.1 })
    dots(ink, [[x - 2 * way, y - 4, 0], [x - 3 * way, y - 4, 0]])
    for (const a of [2, 5]) for (let k = 0; k < 3; k++) p.tone(x + a * way, y + 27 + k, ink, 0.5)
  }
  mossy(478, 104, 7, 352, 90, 4)
  macaw(396, 66, 1, red, [red, gold])
  macaw(436, 71, -1, gold, [blue, blue])

  // A toucan on the left-hand branch.
  mossy(66, 126, 6, 178, 104, 3.5)
  body([[131, 104, 4, 120, 128, 3]], ink, { base: 0.26 })
  body([[133, 97, 8, 142, 86, 7.5]], ink, { base: 0.26 })
  body([[146, 77, 7]], ink, { base: 0.28 })
  body([[148, 83, 5.4]], gold, { base: 0.8 })
  body([[149, 89, 2.6]], red, { base: 0.6 })
  body([[152, 75, 4.4, 168, 77, 3.4], [168, 77, 3.4, 174, 82, 1.7]], gold, { base: 0.56, mark: (x, y, ny) => (ny > 0.35 ? -0.24 : 0) })
  body([[171, 79, 3, 175, 83, 1.5]], ink, { base: 0.2 })
  body([[147, 75, 2.6]], blue, { base: 0.8 })
  dots(ink, [[147, 75, 0], [148, 75, 0], [147, 76, 0], [148, 76, 0], [147, 74, 5]])
  for (const x of [136, 140]) for (let k = 0; k < 3; k++) p.tone(x, 105 + k, blue, 0.6)

  // Broad wet leaves, each blade ribbed and glossy along the midrib.
  const blade = (x, y, angle, len, width, droop, tone) => {
    for (let i = 0; i < len; i += 0.6) {
      const t = i / len
      const a = angle + droop * t * t
      const cx = x + Math.cos(angle + droop * t * t * 0.5) * i
      const cy = y + Math.sin(angle + droop * t * t * 0.5) * i
      const half = Math.sin(Math.min(1, t * 0.94 + 0.06) ** 0.75 * Math.PI) * width
      for (let d = -half; d <= half; d += 0.6) {
        const vein = Math.floor(i * 0.5 + Math.abs(d) * 0.42) % 4 === 0
        const up = d * Math.cos(a) < 0
        const sheen = up ? 0.2 * Math.exp(-(((Math.abs(d) / width - 0.4) / 0.2) ** 2)) : 0
        p.tone(cx - Math.sin(a) * d, cy + Math.cos(a) * d, leaf, tone + (Math.abs(d) < 0.7 ? 0.24 : up ? 0.1 : -0.04) + sheen - (vein ? 0.08 : 0) - (Math.abs(d) > half - 0.8 ? 0.07 : 0))
      }
    }
  }
  const plant = (x, y, size, count, tone) => {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.1 + ((i * 0.618) % 1) * 0.8)
      blade(x, y, angle, size * (0.8 + rand() * 0.4), size * 0.17, Math.cos(angle) * 1.9, tone + rand() * 0.14)
    }
  }
  plant(122, 236, 34, 6, 0.24)
  plant(396, 232, 36, 7, 0.24)
  plant(18, 262, 62, 8, 0.12)
  plant(92, 282, 50, 7, 0.17)
  plant(472, 262, 64, 8, 0.1)
  for (let i = 0; i < 9; i++) frond(484, -6, Math.PI * (0.55 + i * 0.055), 74 + rand() * 26, 0.7, leaf, 0.08 + rand() * 0.08)
  for (let i = 0; i < 8; i++) frond(-6, -8, Math.PI * (0.06 + i * 0.05), 72 + rand() * 30, 0.8, leaf, 0.08 + rand() * 0.08)
  for (let i = 0; i < 46; i++) {
    const x = rand() * W
    p.foliage(x, rand() * (3 + smooth(60, 240, Math.abs(x - 258)) * 24) - 5, 11 + rand() * 12, 5 + rand() * 6, leaf, { base: 0.02, gain: 0.42 })
  }
  // Heliconias: a little red low in the frame.
  for (const [x, y, way] of [[104, 226, 1], [88, 240, -1], [418, 222, -1]]) {
    for (let k = 0; k < 30; k++) p.tone(x + Math.sin(k / 12) * 3 * way, y + k - 6, leaf, 0.42)
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? 1 : -1
      body([[x + Math.sin(k / 3) * way, y - k * 4, 2.4, x + side * (9 - k), y - 5 - k * 4.4, 0.8]], red, { base: 0.62 })
      p.tone(x + side * (9 - k), y - 5 - k * 4.4, gold, 0.7)
    }
  }

  // A red-eyed tree frog on the nearest leaf.
  blade(330, 278, -0.42, 112, 17, 0.75, 0.3)
  body([[377, 247, 3, 368, 253, 2.2], [402, 245, 4, 412, 243, 2.6], [412, 243, 2.4, 406, 252, 1.8]], leaf, { base: 0.68 })
  body([[384, 249, 3, 402, 247, 4]], blue, { base: 0.6 })
  body([[383, 242, 6.5, 401, 242, 6.4]], leaf, { base: 0.76 })
  body([[381, 246, 3.6, 390, 248, 3]], ink, { base: 1 })
  body([[378, 237, 4], [388, 235, 3.8]], red, { base: 0.66 })
  for (const [x, y] of [[377, 235], [388, 233]]) dots(ink, [[x, y, 0], [x, y + 1, 0], [x, y + 2, 0], [x, y + 3, 0], [x - 2, y - 1, 5]])
  for (const [x, y] of [[366, 254], [369, 255], [364, 252], [404, 253], [407, 254], [402, 251]]) dots(gold, [[x, y, 2], [x + 1, y, 1]])

  // Rain falls behind the animals: their colours would skew the matching.
  const slots = 16
  const rain = new Map()
  const add = (x, y, phase) => rain.set(`${x | 0},${y | 0}`, { x: x | 0, y: y | 0, phase })
  for (let i = 0; i < 760; i++) {
    const x = rand() * (W + 40)
    const y = rand() * H * 1.1 - 40
    const start = rand() * slots
    const len = 36 + rand() * 46
    const pace = 7 + rand() * 2
    for (let s = 0; s < len; s++) add(x - s * 0.2, y + s, start + s / pace)
  }
  p.sparks([...rain.values()].filter(({ x, y }) => pixels[y * W + x] < coat.lo), { groups: 6, rate: 26, colour: '#eaf6ee', pulse: [...Array(slots - 4).fill(0), 0.25, 0.6, 0.72, 0.4], tolerance: 30 })
  const rings = new Map()
  for (let i = 0; i < 90; i++) {
    const x = 90 + rand() * 330
    const y = 204 + rand() * 66
    if (y < bank(x) + 3) continue
    const start = rand() * 12
    const size = 5 + (y - 200) * 0.16
    p.each((px, py) => {
      const r = Math.hypot(px - x, (py - y) * 2.7)
      const under = pixels[py * W + px]
      if (r < size && ((under >= air.lo && under < air.lo + air.n) || under < leaf.lo + leaf.n * 0.45)) rings.set(`${px},${py}`, { x: px, y: py, phase: start + r * 0.9 })
    }, x - size, y - size / 2, x + size + 1, y + size / 2 + 1)
  }
  p.sparks([...rings.values()], { groups: 3, rate: 9, colour: '#f2fbf0', pulse: [...Array(9).fill(0), 0.15, 0.55, 0.2], tolerance: 26 })
  return p
}
