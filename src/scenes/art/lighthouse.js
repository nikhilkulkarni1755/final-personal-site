import { W, H, bayer, clamp, createPainting, fbm, hash, noise, rng, smooth } from '../engine.js'

// Threshold map with no visible pattern: white noise, repeatedly high-passed and re-ranked.
export function blueNoise(size) {
  const rand = rng(8)
  let map = Array.from({ length: size * size }, rand)
  for (let pass = 0; pass < 6; pass++) {
    const high = map.map((v, i) => {
      let around = 0
      let weight = 0
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const w = Math.exp(-(dx * dx + dy * dy) / 3.2)
          around += w * map[((Math.floor(i / size) + dy + size) % size) * size + ((i + dx + size) % size)]
          weight += w
        }
      }
      return v - around / weight
    })
    const order = high.map((_, i) => i).sort((a, b) => high[a] - high[b])
    map = []
    order.forEach((i, rank) => (map[i] = (rank + 0.5) / order.length))
  }
  return map
}

// Every pixel is black or white. The picture is stored as light, not colour, and
// is dithered again each frame as the beam comes round.
export default function lighthouse() {
  const p = createPainting(21)
  const { rand } = p
  const { lo } = p.ramp(['#1d1c26', '#e9e5d0'], 2)
  const SIZE = 64
  const threshold = blueNoise(SIZE)

  const [LAMP_X, LAMP_Y, SHORE, FAR] = [336, 63, 158, 300]
  const ambient = new Float32Array(W * H).fill(0)
  const albedo = new Float32Array(W * H)
  // Compass angle of each pixel as seen from the lamp, and how far the beam still reaches.
  const bearing = new Float32Array(W * H)
  const reach = new Float32Array(W * H)
  const air = new Float32Array(W * H).fill(1)
  // Which object a pixel belongs to; edges between objects are inked in white.
  const part = new Uint8Array(W * H)
  let drawing = 0
  const set = (x, y, light, white, angle, strength, fog = 0) => {
    x |= 0
    y |= 0
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = y * W + x
    ;[ambient[i], albedo[i], bearing[i], reach[i], air[i], part[i]] = [light, white, angle, strength, fog, drawing]
  }
  const near = (x, y) => Math.atan2(-0.9 + (y - 120) * -0.004, (x - LAMP_X) / 60)

  // Night sky: a high moonless gradient, cloud banks that catch the beam, stars.
  p.each((x, y) => {
    const cloud = smooth(0.48, 0.78, fbm(x / 74 + y / 60, y / 17, 31, 5)) * smooth(4, 46, y) * smooth(SHORE + 4, 120, y)
    set(x, y, 0.3 * smooth(84, SHORE, y) + cloud * 0.16, cloud * 0.95, Math.atan2(260, (x - LAMP_X) * 1.3), 0.9, 1)
  }, 0, 0, W, SHORE)
  for (let i = 0; i < 150; i++) {
    const [x, y] = [rand() * W, rand() ** 1.4 * 118]
    if (ambient[(y | 0) * W + (x | 0)] < 0.05) set(x, y, 2, 1, 0, 0)
  }

  drawing = 1
  // Sea, in perspective, with swell whose faces glint when the beam crosses them.
  p.each((x, y) => {
    const depth = 5200 / (y - SHORE + 3)
    const across = ((x - LAMP_X) * depth) / 330
    const swell = Math.sin(depth / 9 + across / 34 + fbm(across / 60, depth / 30, 33) * 9)
    const chop = noise(across / (3 + depth / 60), depth / (1.4 + depth / 130), 34)
    const glint = smooth(0.42, 0.86, chop * 0.75 + swell * 0.2 + 0.1)
    set(x, y, y === SHORE ? 1 : glint > 0.62 ? 0.34 : 0, 0.12 + glint * 1.2, Math.atan2(depth - FAR, across), 1.1 * Math.exp(-Math.hypot(depth - FAR, across) / 620))
  }, 0, SHORE)

  drawing = 2
  // A brig hull-down on the left, seen as a cut-out until the light finds it.
  const [sx, sy] = [104, SHORE + 5]
  p.each((x, y) => {
    const [u, v] = [x - sx, sy - y]
    const hull = v >= 0 && v < 8 + (u / 22) ** 2 * 3 && u > -27 + v * 0.5 && u < 30 + v * 0.9
    const mast = [-13, 9].some((m) => Math.abs(u - m) < 0.8 && v > 6 && v < 56)
    const sprit = Math.abs(v - 11 - (u - 30) * 0.45) < 0.7 && u > 30 && u < 48
    const sail = [-13, 9].some((m) =>
      [[11, 25, 14], [27, 39, 11], [41, 50, 8]].some(([a, b, half]) => v > a && v < b && Math.abs(u - m - 2 - Math.sin(((v - a) / (b - a)) * Math.PI) * 2.5) < half - (v - a) * 0.12),
    )
    const jib = u > 13 && u < 42 && v > 13 + (u - 13) * 0.35 && v < 46 - (u - 13) * 1.05
    const spanker = u > -34 && u < -15 && v > 11 && v < 32 + (u + 15) * 0.45
    if (sail || jib || spanker) set(x, y, 0.3, 0.95 - (u % 7 === 0 ? 0.5 : 0) - smooth(0, 60, v) * 0.1, Math.atan2(-20, u + sx - LAMP_X), 0.95)
    else if (hull || mast || sprit) set(x, y, 0, hull && Math.floor(v) === 5 ? 1 : 0.22, Math.atan2(-20, u + sx - LAMP_X), 0.9)
  }, 50, 95, 160, SHORE + 7)

  drawing = 3
  // The headland: stepped cliffs with strata, turf on top.
  const crest = (x) => 128 + (LAMP_X - x > 0 ? ((LAMP_X - x) / 76) ** 3 * 34 : ((x - LAMP_X) / 150) ** 2 * -26) + (noise(x / 9, 0, 35) - 0.5) * 9
  const foot = (x) => 199 + (x - 300) * 0.13 + (noise(x / 13, 1, 36) - 0.5) * 16
  p.each((x, y) => {
    if (x < 246 + (noise(y / 7, 3, 37) - 0.5) * 22 || y < crest(x) || y > foot(x)) return
    const deep = y - crest(x)
    const cell = fbm(x / 11 + noise(0, y / 14, 38) * 3, y / 26, 39, 4)
    const crack = Math.abs(noise(x / 8, y / 38, 40) - 0.5) < 0.045 || Math.abs(noise(x / 40, y / 6, 41) - 0.5) < 0.035
    const turf = deep < 5 + noise(x / 5, 2, 42) * 5
    set(x, y, turf ? 0.5 : crack ? 0 : smooth(0.42, 0.75, cell) * 0.42, turf ? 0.75 : crack ? 0 : 0.2 + cell * 0.95, near(x, y), 0.9 * Math.exp(-deep / 120))
  }, 230, 90)
  // Surf along its foot, and black rocks standing in the foreground.
  p.each((x, y) => {
    const gap = y - foot(x)
    if (x > 238 && gap > -1 && gap < 5 + noise(x / 6, 4, 43) * 7 && noise(x / 3, y / 2, 44) > 0.36) set(x, y, 0.42, 0.9, near(x, y), 0.7)
  }, 236, 180)
  drawing = 4
  for (const [cx, top, wide] of [[38, 214, 62], [150, 240, 40], [420, 232, 74]]) {
    p.each((x, y) => {
      const edge = top + (Math.abs(x - cx) / wide) ** 1.5 * 56 + (fbm(x / 9, 0, cx, 4) - 0.5) * 34
      if (y < edge) return
      set(x, y, smooth(0.55, 0.75, fbm(x / 7, y / 9, 46)) * 0.3, fbm(x / 7, y / 9, 46) * 0.8, Math.atan2(-150, x - LAMP_X), 0.55)
    }, cx - wide * 1.4, 190, cx + wide * 1.4)
  }

  // Tower, gallery and lantern room, with the keeper's cottage beside it.
  drawing = 5
  const line = (x, y) => set(x, y, 0.9, 1, 0, 0)
  p.each((x, y) => {
    const v = y - 74
    const half = 8.5 + v * 0.115
    const u = (x + 0.5 - LAMP_X) / half
    if (v < 0 || y > crest(x) + 2 || Math.abs(u) > 1) return
    const band = Math.floor((v + 3) / 14) % 2 === 1
    const door = Math.abs(u) < 0.25 && y > 122
    const pane = Math.abs(u + 0.1) < 0.13 && [90, 108].some((at) => Math.abs(y - at) < 3)
    const round = 0.25 + 0.75 * Math.sqrt(1 - u * u) * (0.6 - u * 0.4)
    set(x, y, door || pane ? 0 : band ? round * 0.16 : round * 0.95, door ? 0 : 0.3, near(x, y), 0.2)
  }, 310, 70, 365, 140)
  drawing = 6
  p.each((x, y) => {
    const u = Math.abs(x + 0.5 - LAMP_X)
    const gallery = y >= 71 && y <= 74 && u < 13
    const glass = y >= 56 && y < 71 && u < 7
    const roof = y < 56 && y > 44 && u < (y - 44) * 0.75
    if (gallery) set(x, y, y === 71 ? 0.95 : 0.1, 0.4, 0, 0)
    else if (glass) set(x, y, Math.floor(u) % 5 === 4 ? 0 : 0.95, 0, 0, 0)
    else if (roof) set(x, y, x < LAMP_X - (y - 44) * 0.3 ? 0.7 : 0.05, 0.2, 0, 0)
    else if (y >= 66 && y < 71 && u < 13 && (y === 66 || Math.floor(u) % 3 === 0)) line(x, y)
    else if (y >= 38 && y <= 44 && u < 0.9) line(x, y)
  }, 318, 36, 356, 76)
  drawing = 7
  p.each((x, y) => {
    const [u, v] = [x - 386, y - 100]
    const roof = v >= 0 && v < 12 && u > -v * 0.9 && u < 38 + v * 0.5
    const wall = v >= 12 && y < crest(x) + 3 && u > -9 && u < 41
    const stack = u > 27 && u < 33 && v > -9 && v < 4
    if (stack) set(x, y, u < 29 ? 0.5 : 0.05, 0.8, near(x, y), 1)
    else if (roof) set(x, y, v % 3 === 0 ? 0 : 0.45, 0.7, near(x, y), 1)
    else if (wall) {
      const pane = [4, 25].some((at) => u >= at && u < at + 6) && v > 15 && v < 21
      set(x, y, pane ? 1.2 : 0.12 + hash(x >> 2, y >> 1, 47) * 0.2, 0.8, near(x, y), 1)
    }
  }, 370, 88, 432, 140)

  for (let i = W; i < W * (H - 1); i++) {
    if (part[i] > 2 && [i - 1, i + 1, i - W, i + W].some((j) => part[j] < part[i])) ambient[i] = 1
  }

  const TURN = 9
  p.move = (time) => {
    const turn = (time / TURN) * Math.PI * 2 + 2.6
    // Each beam as a wedge on the page: it shortens towards the horizon and
    // sweeps past the viewer as a flash.
    const beams = [turn, turn + Math.PI].map((angle) => {
      const [across, away] = [Math.cos(angle), Math.sin(angle)]
      const far = away < 0 ? Math.min(900, (FAR * 0.8) / -away) : 900
      const size = FAR / (FAR + far * away)
      const [ex, ey] = [far * across * size * 1.1, (LAMP_Y - SHORE + 14) * size - LAMP_Y + SHORE - 14]
      const long = Math.hypot(ex, ey)
      return { angle: Math.atan2(away, across), dx: ex / long, dy: ey / long, long, wide: 12 + 26 * size, flash: Math.max(0, -away) ** 60 }
    })
    const flash = Math.max(...beams.map((b) => b.flash))
    p.each((x, y) => {
      const i = y * W + x
      let light = ambient[i]
      for (const { angle, dx, dy, long, wide } of beams) {
        if (reach[i]) {
          let off = Math.abs(bearing[i] - angle) % (Math.PI * 2)
          if (off > Math.PI) off = Math.PI * 2 - off
          if (off < 0.75) light += albedo[i] * reach[i] * Math.exp(-((off / 0.26) ** 2)) * 1.25
        }
        const [px, py] = [x + 0.5 - LAMP_X, y + 0.5 - LAMP_Y]
        const along = px * dx + py * dy
        if (along > 0 && along < long) {
          const width = 3 + (wide * along) / long
          const across = Math.abs(px * dy - py * dx) / width
          if (across < 1) light += (1 - across * across) * (1 - along / long) ** 0.7 * (air[i] ? 0.85 : 0.25)
        }
      }
      const halo = Math.hypot(x - LAMP_X, y - LAMP_Y)
      light += Math.exp(-halo / 9) * 0.9 + flash * Math.exp(-halo / 45) * 1.3
      p.pixels[i] = lo + (clamp(light * 1.06 - 0.05) > (air[i] ? threshold[(y % SIZE) * SIZE + (x % SIZE)] : bayer(x, y)) ? 1 : 0)
    })
  }
  return p
}
