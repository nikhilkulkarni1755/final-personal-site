import { W, H, bayer, createPainting, fbm, hash, hexToRgb, lerp, mix, noise, smooth } from '../engine.js'

// Lower Manhattan and the Brooklyn Bridge, looking west from Brooklyn. Every
// list below has one entry per hour; the page blends between them.
const HOURS = [0, 5, 6.5, 9, 13, 17.5, 19.3, 21]
const SKY = [
  ['#03050f', '#070c20', '#0d1632', '#18223f', '#2f3048'],
  ['#0a1030', '#152350', '#2f3f72', '#6b5f86', '#c08f8c'],
  ['#2f5190', '#6388b8', '#a9b3c8', '#f0c3a6', '#ffdf9e'],
  ['#2b6cb8', '#4f93d4', '#86bbe4', '#b9d9ec', '#e2eef0'],
  ['#2567b8', '#468fd8', '#7cb9e8', '#b0d8f0', '#dcecf2'],
  ['#2f5a9c', '#7088b4', '#d3a68c', '#ffb45a', '#ffe08a'],
  ['#141a48', '#3a2f6c', '#8a3f74', '#e0605a', '#ffa04e'],
  ['#04071a', '#0a1130', '#141d44', '#262c52', '#453a58'],
]
const CLOUD = [
  ['#080c1e', '#121a34', '#20294a'],
  ['#1c2248', '#4a4270', '#c88a90'],
  ['#8088b0', '#e8a898', '#fff0c8'],
  ['#8fb0d0', '#d8e6f0', '#ffffff'],
  ['#8cb0d4', '#dceaf4', '#ffffff'],
  ['#80709a', '#f09868', '#fff0b0'],
  ['#2c2450', '#a03c68', '#ff9058'],
  ['#0a0e24', '#181d3c', '#2c2f54'],
]
// Sunlight as it falls on walls facing east (towards us) and south.
const EAST = [[0.17, 0.2, 0.37], [0.26, 0.28, 0.48], [1.08, 0.8, 0.6], [1.05, 1, 0.92], [0.76, 0.81, 0.9], [0.44, 0.41, 0.56], [0.24, 0.19, 0.38], [0.19, 0.2, 0.39]]
const SOUTH = [[0.1, 0.12, 0.24], [0.2, 0.22, 0.4], [0.6, 0.5, 0.6], [0.8, 0.8, 0.88], [1.1, 1.06, 0.98], [1.15, 0.8, 0.5], [0.5, 0.27, 0.36], [0.12, 0.13, 0.27]]
const DEEP = ['#050a18', '#0e1a38', '#2c4a66', '#1f4f72', '#1d5478', '#2c4460', '#1d1c40', '#070d20']
const SHEEN = ['#1a2644', '#4a527c', '#f0bc98', '#8dc0d8', '#9cd0e4', '#f0a868', '#c8607a', '#262f52']
const SWELL = [0, 0.3, 0.1, 0.65, 0.2, 0, 0.45, 0.1]

export default function newyork() {
  const p = createPainting(1883, HOURS)
  const { rand, pixels, palettes } = p

  const lit = (stops, light, haze) =>
    HOURS.map((_, h) => stops.map((s) => mix(hexToRgb(s).map((v, k) => Math.min(255, v * light[h][k])), hexToRgb(SKY[h][3]), haze)))
  const lamps = (off, on) => HOURS.map((_, h) => on.map(([colour, ...level], i) => mix(lit([off[i % off.length]], EAST, 0.05)[h][0], hexToRgb(colour), level[h])))
  const wave = (glow, level, gain = 1) =>
    HOURS.map((_, h) => SWELL.map((s) => mix(mix(hexToRgb(DEEP[h]), hexToRgb(SHEEN[h]), s * gain), hexToRgb(glow[h % glow.length]), Math.min(1, s * 1.5) * level[h])))

  const sky = p.ramp(SKY, 28)
  const cloud = p.ramp(CLOUD, 8)
  const STONE = ['#33291f', '#7c6650', '#bfa786', '#f0e0c0']
  const GLASS = ['#1c3044', '#44708e', '#86b0c4', '#dcecf0']
  const walls = {
    stone: [p.ramp(lit(STONE, SOUTH, 0.05), 7), p.ramp(lit(STONE, EAST, 0.05), 7)],
    glass: [p.ramp(lit(GLASS, SOUTH, 0.06), 7), p.ramp(lit(GLASS, EAST, 0.06), 7)],
    far: [p.ramp(lit(STONE, SOUTH, 0.5), 5), p.ramp(lit(STONE, EAST, 0.5), 5)],
  }
  const bridge = p.ramp(lit(['#1c1614', '#5e4a3c', '#a08468', '#dcc4a0'], EAST, 0.02), 9)
  const wood = p.ramp(lit(['#0c0a0c', '#2c2420', '#5c4a3c', '#9c866c'], EAST, 0), 6)
  const trees = p.ramp(lit(['#0c1c14', '#2c4c24', '#6c8c3c'], EAST, 0.04), 4)

  // Windows come in groups, and each group keeps its own hours.
  const windows = p.ramp(lamps(['#34424e'], [
    ['#ffd88a', 0, 0, 0, 0, 0, 0.2, 1, 1],
    ['#ffc060', 0, 0.2, 0, 0, 0, 0, 0.9, 1],
    ['#fff0c8', 1, 1, 0.3, 0, 0, 0, 0.6, 1],
    ['#ffd070', 0.9, 0.5, 0, 0, 0, 0.35, 1, 1],
    ['#cfe4ff', 0, 0.9, 0.4, 0, 0, 0, 0, 0.85],
    ['#ffb24e', 0, 0, 1, 0.25, 0, 0, 0.8, 0.4],
    ['#ffdc9c', 0.85, 0.9, 0, 0, 0, 0, 0, 0.9],
    ['#ffe6b0', 0, 0, 0, 0, 0, 0, 0.25, 0],
  ]), 8)
  const farWindows = p.ramp(lamps(['#5c6a78'], [
    ['#d8a868', 0.35, 0.2, 0, 0, 0, 0, 0.6, 0.8],
    ['#c8b490', 0.6, 0.6, 0, 0, 0, 0, 0.2, 0.6],
    ['#e0a058', 0, 0, 0.3, 0, 0, 0, 0.7, 0.5],
  ]).map((list, h) => list.map((c) => mix(c, hexToRgb(SKY[h][3]), 0.3))), 3)
  // Floodlit crowns, the bridge's necklace, and ferry portholes.
  const crowns = p.ramp(lamps(['#a4b0ba', '#5fa588', '#cdb88c'], [
    ['#ffffff', 0.2, 0.1, 0, 0, 0, 0, 0.8, 1],
    ['#7ce0b0', 0.8, 0.3, 0, 0, 0, 0, 0.5, 1],
    ['#fff2c0', 1, 1, 0.1, 0, 0, 0, 0.9, 1],
  ]), 3)

  const river = p.cycle(wave(['#000000'], Array(8).fill(0)), 14, 4)
  const calm = p.cycle(wave(['#000000'], Array(8).fill(0), 0.42), 14, 3)
  const NIGHT = [0.85, 0.6, 0.05, 0, 0, 0.1, 0.8, 1]
  const amber = p.cycle(wave(['#ffbe62'], NIGHT), 14, 4)
  const silver = p.cycle(wave(['#a8ccff'], NIGHT.map((v) => v * 0.85)), 14, 4.5)
  const sunPath = p.cycle(wave(['#c8d4f0', '#ffd0a0', '#ffd0a0', '#ffffff', '#ffffff', '#ffc874', '#ff7c4c', '#c8d4f0'], [0.1, 0, 0, 0.1, 0.2, 1, 0.95, 0.1]), 14, 5)
  const cars = (colour) => p.cycle(HOURS.map((_, h) => [0, 0, 1, 0, 0, 0, 0.8, 0, 1, 0, 0, 0].map((on) => mix(lit(['#4a4440'], EAST, 0)[h][0], hexToRgb(NIGHT[h] > 0.3 ? colour : '#c8c4bc'), on * Math.max(0.35, NIGHT[h])))), 12, 5)
  const headlights = cars('#fff4d0')
  const tails = cars('#ff4434')
  const beacon = p.cycle(['#ff5040', '#ff5040', '#4a2028', '#3a1a24', '#3a1a24', '#3a1a24', '#3a1a24', '#4a2028'], 8, 6)

  // Sky, brightest where the sun goes down behind the bridge.
  const sunX = 316
  p.each((x, y) => p.tone(x, y, sky, (y / 186) ** 1.15 * 0.9 + 0.2 * Math.exp(-(((x - sunX) / 120) ** 2) - ((y - 160) / 80) ** 2)), 0, 0, W, 190)

  // Sun, moon and stars are copies of the sky's own colours that only differ at
  // their hour, so by day or night the rest of them simply is not there.
  const lift = (lo, n, colour, level) => {
    const range = p.ramp(palettes.map((colours, h) => colours.slice(sky.lo + lo, sky.lo + lo + n).map((c) => mix(c, hexToRgb(colour[h % colour.length]), level[h]))), n)
    return (x, y) => {
      const k = pixels[y * W + x] - sky.lo - lo
      if (k >= 0 && k < n) p.flow(x, y, range, k)
    }
  }
  const star = lift(0, 15, ['#e8f0ff'], [0.85, 0.3, 0, 0, 0, 0, 0.12, 0.75])
  for (let i = 0; i < 190; i++) star(Math.floor(rand() * W), Math.floor(rand() ** 1.4 * 120))
  const moon = lift(1, 6, ['#fff6dc'], [1, 0.7, 0.1, 0, 0, 0, 0.35, 0.95])
  p.each((x, y) => Math.hypot(x - 60, y - 36) < 8.5 && Math.hypot(x - 56, y - 33.5) > 7 && moon(x, y), 50, 25, 70, 46)
  const sunAt = (y) => Math.floor(((y / 186) ** 1.15 * 0.9 + 0.2) * 27) - 3
  const sun = lift(sunAt(134), 8, ['#fff8d0', '#fff8d0', '#fff8d0', '#fff8d0', '#fff8d0', '#fffbd8', '#ff7a48', '#ff7a48'], [0, 0, 0, 0, 0, 1, 1, 0])
  p.each((x, y) => Math.hypot(x - sunX, y - 134) < 11.5 && sun(x, y), sunX - 12, 120, sunX + 13, 148)

  p.each((x, y) => {
    const c = fbm(x / 70, y / 13, 8, 5) - Math.abs(y - 74) * 0.0022
    const edge = c - 0.535 + (bayer(x, y) - 0.5) * 0.03
    if (edge < 0) return
    const under = c - fbm(x / 70, y / 13 + 0.22, 8, 5)
    p.tone(x, y, cloud, 0.42 + edge * 2.2 + under * 2.6)
  }, 0, 8, W, 140)

  // One block of a tower: south wall on the left, east wall on the right.
  const block = (x0, w, top, bottom, kind, { south = 0.3, tone = 0.62, grid = 'grid', seed = x0 * 7 + top, panes = windows } = {}) => {
    const [southWall, eastWall] = walls[kind]
    p.each((x, y) => {
      const onSouth = x - x0 < w * south
      const cx = x - x0
      const fy = y - top
      const face = onSouth ? southWall : eastWall
      let t = tone + 0.12 - (fy / (bottom - top)) * 0.16 + (hash(seed, 3) - 0.5) * 0.12
      if (kind === 'glass') t += (noise(x / 9, y / 26 + seed, 5) - 0.5) * 0.4
      if (fy < 1 || cx < 1) t += 0.18
      const pane = { grid: cx % 2 === 1 && fy % 3 > 0, ribs: cx % 3 === 1 && fy % 5 > 0, bands: fy % 3 === 1, slab: cx % 2 === 1 && fy % 4 !== 0 }[grid]
      if (!pane || fy < 3 || cx >= w - 1) return p.tone(x, y, face, t)
      const office = hash(Math.floor(cx / (grid === 'bands' ? 4 : 2)), Math.floor(fy / 3), seed)
      if (kind === 'glass' && hash(cx, Math.floor(fy / 3), seed + 1) > 0.55) return p.tone(x, y, face, t - 0.12)
      p.flow(x, y, panes, office * panes.n)
    }, x0, top, x0 + w, bottom)
  }
  const spire = (x, top, bottom, half, range, k) => {
    for (let y = top; y < bottom; y++) {
      const w = half * ((y - top) / (bottom - top))
      for (let d = -w; d <= w; d++) k === undefined ? p.tone(x + d, y, d < -w * 0.2 ? range[0] : range[1], 0.72) : p.flow(x + d, y, range, k)
    }
  }
  const shore = 186

  // Midtown, small and hazy beyond the bridge.
  for (let x = 262; x < W; x += 5 + Math.floor(rand() * 6)) block(x, 7 + Math.floor(rand() * 8), 176 - Math.floor(rand() ** 2 * 34), shore, 'far', { panes: farWindows, tone: 0.45 + rand() * 0.2 })
  block(339, 12, 138, shore, 'far', { panes: farWindows, grid: 'ribs' })
  block(341, 8, 124, 138, 'far', { panes: farWindows, grid: 'ribs' })
  block(343, 4, 118, 124, 'far', { panes: crowns, grid: 'bands' })
  spire(345, 104, 118, 0.9, walls.far)
  block(362, 8, 138, shore, 'far', { panes: farWindows })
  spire(366, 118, 138, 3.4, crowns, 0)
  block(449, 5, 108, shore, 'far', { panes: farWindows })
  block(464, 9, 126, shore, 'far', { panes: farWindows })

  // Downtown, back to front.
  for (let x = -4; x < 262; x += 9 + Math.floor(rand() * 6)) {
    const top = 150 - rand() * 40 * Math.exp(-(((x - 120) / 110) ** 2)) + smooth(190, 262, x) * 18
    block(x, 11 + Math.floor(rand() * 8), Math.floor(top), shore, rand() < 0.5 ? 'stone' : 'glass', { tone: 0.42, grid: rand() < 0.5 ? 'grid' : 'bands' })
  }
  block(20, 20, 112, shore, 'glass', { grid: 'bands' })
  block(4, 18, 126, shore, 'stone', { grid: 'slab' })
  // 70 Pine: stepped, with a lantern on top.
  block(47, 19, 118, shore, 'stone', { grid: 'ribs' })
  block(50, 13, 96, 118, 'stone', { grid: 'ribs' })
  block(53, 7, 84, 96, 'stone', { grid: 'ribs' })
  spire(56, 66, 84, 2.6, crowns, 2)
  // 40 Wall Street, under its green pyramid.
  block(72, 17, 106, shore, 'stone', {})
  block(75, 11, 94, 106, 'stone', {})
  spire(80, 68, 94, 5.5, crowns, 1)
  block(92, 24, 98, shore, 'stone', { grid: 'slab', tone: 0.5 })
  block(178, 19, 82, shore, 'glass', { grid: 'bands' })
  block(182, 13, 74, 82, 'glass', { grid: 'bands' })
  block(120, 17, 92, shore, 'glass', { grid: 'bands' })
  // One World Trade: long triangles folding from a square base to a square top.
  p.each((x, y) => {
    const t = (y - 46) / (shore - 46)
    const half = lerp(9.5, 13.5, t)
    const dx = x - 156
    if (Math.abs(dx) > half) return
    const front = Math.abs(dx) < lerp(0.4, 12.5, t)
    const wall = walls.glass[dx < 0 && !front ? 0 : 1]
    const tone = (front ? 0.62 : dx < 0 ? 0.8 : 0.44) + (noise(x / 8, y / 30, 71) - 0.5) * 0.3 - t * 0.1
    const office = hash(dx >> 1, y >> 1, 72)
    if (y > 52 && y % 2 && office > 0.52) p.flow(x, y, windows, hash(dx >> 1, y >> 1, 73) * 8)
    else p.tone(x, y, wall, tone + (y < 48 ? 0.3 : 0))
  }, 140, 46, 172, shore)
  p.each((x, y) => p.flow(x, y, crowns, 0), 155, 20, 157, 46)
  p.each((x, y) => p.flow(x, y, crowns, 0), 152, 44, 160, 46)
  // Woolworth, and Gehry's rippling tower beside the bridge.
  block(203, 15, 128, shore, 'stone', { grid: 'ribs' })
  block(206, 9, 106, 128, 'stone', { grid: 'ribs' })
  spire(210, 90, 106, 4, crowns, 1)
  p.each((x, y) => {
    const ripple = Math.sin(x * 1.1 + noise(x / 3, y / 13, 75) * 7)
    if (x % 2 && y % 3 && hash(x, y / 3 | 0, 76) > 0.35) p.flow(x, y, windows, hash(x, y / 3 | 0, 77) * 8)
    else p.tone(x, y, walls.glass[x < 230 ? 0 : 1], 0.74 + ripple * 0.17)
  }, 225, 88, 241, shore)
  // Waterfront blocks, trees and the elevated drive.
  for (let x = -3; x < 268; x += 12 + Math.floor(rand() * 10)) block(x, 13 + Math.floor(rand() * 14), 158 + Math.floor(rand() * 14), shore, rand() < 0.7 ? 'stone' : 'glass', { tone: 0.68, grid: rand() < 0.6 ? 'grid' : 'slab' })
  for (let i = 0; i < 90; i++) p.foliage(rand() * W, shore - 2 - rand() * 2, 3 + rand() * 4, 2 + rand() * 2, trees, { base: 0.15 })
  p.each((x, y) => p.tone(x, y, bridge, 0.2), 0, shore - 1, W, shore + 1)
  p.each((x, y) => p.tone(x, y, bridge, y === shore - 5 ? 0.62 : x % 9 < 2 || y < shore - 2 ? 0.34 : 0.05), 0, shore - 5, 258, shore + 1)
  for (let x = 0; x < 258; x++) p.flow(x, shore - 6, headlights, x * 0.6)

  // The bridge. The far tower is Manhattan's, the near one Brooklyn's.
  const deck = (x) => 173 - (Math.max(0, x - 226) / 254) ** 1.25 * 25
  const cable = (x) => {
    if (x < 270) return lerp(172, 130, (x - 230) / 40) + 7 * Math.sin(((x - 230) / 40) * Math.PI)
    if (x > 398) return 62 + (x - 398) * 1.02 - ((x - 398) / 82) ** 2 * 18
    const t = (x - 270) / 128
    return lerp(130, 62, t) + 208 * t * (1 - t) * (1 - t * 0.22)
  }
  const roadway = () => {
    for (let x = 226; x < W; x++) {
      const y = deck(x)
      const thick = 2.5 + ((x - 226) / 254) * 6
      for (let d = 0; d < thick; d++) p.tone(x, y + d, bridge, d < 1 ? 0.7 : (x + Math.floor(d)) % 5 < 2 ? 0.42 : 0.2)
      p.flow(x, y - 1, tails, x * 0.42)
      if (x > 330) p.flow(x, y - 2, headlights, -x * 0.38)
    }
  }
  const onTower = (x) => Math.abs(x - 398) < 25 || Math.abs(x - 270) < 10
  const web = (far) => {
    const off = far ? 5 : 0
    for (let x = 231; x < W; x++) {
      const y = cable(x - off) + off * 0.4
      if (y > deck(x) || (!far && onTower(x))) continue
      if (!far && x % (x < 300 ? 5 : 8) === 0) for (let v = y; v < deck(x) - 1; v++) (v | 0) % 2 && p.tone(x, v, bridge, far ? 0.4 : 0.56)
      for (let v = y; v < Math.max(y + 1, Math.min(deck(x), cable(x + 1 - off) + off * 0.4)); v++) p.tone(x, v, bridge, far ? 0.45 : 0.72)
    }
  }
  const stays = (tx, ty, reach, count) => {
    for (let i = 1; i <= count; i++) for (const way of [-1, 1]) {
      const ex = tx + way * reach * (i / count)
      const ey = deck(ex)
      const len = Math.hypot(ex - tx, ey - ty)
      for (let s = 0; s < len; s += 2) p.tone(lerp(tx, ex, s / len), lerp(ty, ey, s / len), bridge, 0.5)
    }
  }
  const tower = (cx, w, top, bottom, archTop) => {
    const road = deck(cx)
    p.each((x, y) => {
      const u = (x - cx) / (w / 2)
      const flare = y > road ? 1.1 : y < top + (road - top) * 0.07 ? 1.08 : 1 - (y < archTop - 3 ? 0 : 0.03)
      if (Math.abs(u) > flare) return
      // Two pointed arches between three buttresses.
      const au = (Math.abs(u) - 0.44) / 0.27
      const point = archTop + Math.max(0, Math.abs(au) ** 1.7) * w * 0.32
      if (Math.abs(au) < 1 && y > point && y < road) return
      const course = Math.floor(y / 3)
      const joint = w > 30 && (y % 3 === 0 || (x + (course % 2) * 3) % 7 === 0)
      const reveal = au > -1.25 && au < -0.98 && y > archTop + w * 0.3 && y < road ? 0.2 : 0
      const buttress = Math.abs(au) >= 1 ? 0.08 : 0
      p.tone(x, y, bridge, 0.56 + buttress - u * 0.1 + reveal + (hash(x >> 2, course, 81) - 0.5) * 0.16 - (joint ? 0.12 : 0) + (y < top + 2 ? 0.2 : 0) - smooth(road, bottom, y) * 0.2)
    }, cx - w * 0.6, top, cx + w * 0.6 + 1, bottom)
  }
  web(true)
  stays(270, 131, 26, 3)
  tower(270, 18, 128, 191, 141)
  stays(398, 64, 62, 6)
  tower(398, 48, 60, 210, 90)
  roadway()
  web(false)
  for (let x = 232; x < W; x += x < 300 ? 5 : 7) if (cable(x) < deck(x) - 2 && !onTower(x)) {
    p.flow(x, cable(x) - 1, crowns, 2)
    if (x > 330) p.flow(x + 1, cable(x) - 1, crowns, 2)
  }

  // East River: each light on the far bank drops a shivering streak.
  const isPier = (x, y) => (Math.abs(x - 398) < 27 && y < 210) || (Math.abs(x - 270) < 10 && y < 191)
  p.each((x, y) => {
    if (isPier(x, y)) return
    const depth = y - shore
    const near = depth / (H - shore)
    const phase = noise(x / (5 + near * 26), y / (0.9 + near * 1.6), 91) * 26 + depth * 0.5
    const jitter = (bayer(x, y) - 0.5) * 0.34
    const spread = 9 + depth * 0.42
    const sunny = Math.exp(-(((x - sunX) / spread) ** 2)) * (0.75 + 0.5 * noise(x / 11, y / 1.6, 92))
    if (sunny + jitter * 0.8 > 0.42) return p.flow(x, y, sunPath, phase)
    const streak = noise(x / 3.4, 0, 93) * 1.15 - near * 0.62 + (noise(x / 10, y / 2.2, 94) - 0.5) * 0.7 - smooth(258, 300, x) * 0.24
    if (streak + jitter > 0.5) return p.flow(x, y, noise(x / 8, 3, 95) > 0.6 || Math.abs(x - 156) < 12 ? silver : amber, phase)
    p.flow(x, y, noise(x / 60, y / 6, 96) + jitter > 0.5 ? river : calm, phase)
  }, 0, shore + 1)
  // Bridge pier and tower reflections stay dark.
  p.each((x, y) => {
    const sway = (noise(y / 2, 1, 97) - 0.5) * 9
    if (Math.abs(x - 398 + sway) < 26 - (y - 210) * 0.1 && bayer(x, y) > (y - 210) / 75) p.flow(x, y, calm, noise(x / 18, y / 2, 91) * 26)
  }, 360, 210, 440, H)

  // A ferry heading downriver, its wake cycling away behind it.
  const [fx, fy] = [118, 207]
  p.each((x, y) => {
    const dx = x - fx
    const dy = y - fy
    const t = dx / 40
    if (dy === 1 && dx > 2 && dx < 46) return p.flow(x, y, river, -dx * 0.5)
    if (dx > 36 && dx < 118 && Math.abs(dy - 0.5) < 0.8 + (dx - 36) * 0.055 && bayer(x, y) > (dx - 36) / 92) return p.flow(x, y, sunPath, dx * 0.4 - Math.abs(dy) * 2)
    if (dx < 0 || dx > 40) return
    const hull = dy <= 0 && dy > -5 + (t > 0.8 ? 1 : 0) && dx > -dy * 0.9
    const cabin = dy <= -4 && dy > -9 && dx > 7 && dx < 35
    const upper = dy <= -9 && dy > -12 && dx > 10 && dx < 24
    if (cabin && (dy === -6 || dy === -7) && dx % 3) return p.flow(x, y, crowns, 2)
    if (upper && dy === -10 && dx < 15) return p.flow(x, y, crowns, 2)
    if (hull || cabin || upper) p.tone(x, y, hull && dy > -3 ? walls.glass[1] : walls.stone[1], hull && dy > -3 ? 0.3 : 0.95 - (dy === -4 ? 0.25 : 0))
  }, fx - 2, fy - 14, fx + 120, fy + 7)

  // Old pier pilings in the near water.
  const posts = []
  for (let i = 0; i < 120; i++) {
    const y = 226 + rand() * 50
    const left = rand() < 0.68
    posts.push([left ? rand() * (120 + (y - 226) * 2.4) : 480 - rand() * (y - 214) * 1.9, y])
  }
  for (const [x, y] of posts.sort((a, b) => a[1] - b[1])) {
    const size = (y - 200) / 34
    const tall = size * (4 + rand() * 6)
    const w = Math.max(1, Math.round(size * 1.6))
    for (let d = 0; d < w; d++) {
      for (let k = 0; k < tall; k++) p.tone(x + d, y - k, wood, k > tall - 1.5 ? 0.95 : 0.52 - (d / w) * 0.3 - (1 - k / tall) * 0.25 + (hash(d + x | 0, k, 98) - 0.5) * 0.14)
      for (let k = 1; k < tall * 0.8; k++) if (bayer(x + d, y + k) > k / tall) p.flow(x + d + (noise(k / 1.5, x, 99) - 0.5) * 3, y + k, calm, noise((x + d) / 14, (y + k) / 2, 91) * 26)
    }
  }

  for (const [x, y] of [[155, 19], [156, 19], [345, 103], [451, 107], [56, 65], [187, 73], [397, 59], [398, 59]]) p.flow(x, y, beacon, x)
  return p
}
