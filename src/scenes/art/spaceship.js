import { W, H, bayer, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'

const profile = (points) => (u) => {
  for (let i = 1; i < points.length; i++) {
    const [a, va] = points[i - 1]
    const [b, vb] = points[i]
    if (u <= b) return va + ((vb - va) * (u - a)) / (b - a)
  }
  return 0
}

export default function spaceship() {
  const p = createPainting(5)
  const { rand } = p

  const space = p.ramp(['#04060f', '#081226', '#0f2a44', '#1b5264', '#3d8580', '#9cc0a0'], 26)
  const dust = p.ramp(['#0c0b18', '#2a1624', '#5d2a2c', '#a5512f', '#e79a55', '#ffe0a8'], 20)
  const giant = p.ramp(['#070814', '#241a35', '#5a3247', '#a65f50', '#dd9f6c', '#f6d9a4', '#fff6dd'], 30)
  const hull = p.ramp(['#070913', '#161c30', '#2e3a52', '#566a80', '#92a5ac', '#d6dcd0', '#fffdf0'], 26)
  const paint = p.ramp(['#2b0f16', '#7d2720', '#d9562a', '#ffb060'], 8)
  const lamp = p.ramp(['#ffcf6b', '#fff6cf'], 2)

  const hot = p.cycle(['#ffffff', '#d9fbff', '#8ceaff', '#ffffff', '#b2f3ff', '#62d4ff'], 18, 34)
  const mid = p.cycle(['#a8f2ff', '#4cc3f5', '#2387d8', '#7fe0ff', '#2f9ce4', '#1c66b8'], 18, 30)
  const dim = p.cycle(['#3f9fd8', '#1b569c', '#0e2f62', '#2b7dc0', '#123c78', '#0a2148'], 18, 26)
  const twinkle = p.cycle(['#ffffff', '#cfe6ff', '#7f9cc4', '#40557c', '#7f9cc4', '#cfe6ff'], 14, 3)
  const beacon = p.cycle(['#ff5a48', '#ffd0b8', '#ff5a48', '#5a1a20', '#2a1018', '#2a1018', '#2a1018', '#2a1018', '#2a1018', '#2a1018'], 10, 9)

  // Nebula: cold gas with a warm dust lane, folded by noise.
  p.each((x, y) => {
    const wx = x / 95 + fbm(x / 60, y / 60, 3) * 1.5
    const wy = y / 62 + fbm(x / 60 + 9, y / 60, 4) * 1.5
    const lane = y - 78 + (x - 240) * 0.34
    const gas = fbm(wx, wy, 6, 6)
    const band = Math.exp(-((lane / 78) ** 2))
    p.tone(x, y, space, smooth(0.32, 0.95, gas) * band * 0.92 + 0.07 + (gas - 0.5) * 0.16)
    const grit = fbm(wx * 1.5 + 4, wy * 1.5, 16, 6)
    const warm = smooth(0.5, 0.9, grit) * Math.exp(-(((lane + 8) / 46) ** 2)) * 1.3
    if (warm > 0.1 + bayer(x, y) * 0.34) p.tone(x, y, dust, warm * 0.95)
  })
  for (let i = 0; i < 700; i++) {
    const [x, y] = [Math.floor(rand() * W), Math.floor(rand() * H)]
    if (p.pixels[y * W + x] < space.lo + space.n * 0.35) p.tone(x, y, space, 0.45 + rand() ** 3 * 0.55)
  }
  for (let i = 0; i < 85; i++) p.flow(rand() * W, rand() * H, twinkle, rand() * 14)
  for (const [x, y, r] of [[62, 34, 6], [446, 58, 7], [150, 226, 5], [40, 205, 4]]) {
    for (let d = -r; d <= r; d++) {
      const t = 1 - Math.abs(d) / (r + 1)
      p.tone(x + d, y, hull, 0.35 + t * 0.65)
      p.tone(x, y + d, hull, 0.35 + t * 0.65)
    }
  }

  // Ringed gas giant, sun over the left shoulder.
  const [cx, cy, radius, tilt] = [384, 214, 84, -0.24]
  const ringAt = (x, y) => {
    const a = (x - cx) * Math.cos(tilt) + (y - cy) * Math.sin(tilt)
    const b = -(x - cx) * Math.sin(tilt) + (y - cy) * Math.cos(tilt)
    return [Math.hypot(a, b / 0.2) / radius, b]
  }
  const ringTone = (r) => (r < 1.26 || r > 2.05 || (r > 1.7 && r < 1.755) ? 0 : 0.42 + noise(r * 30, 0, 21) * 0.5)
  const ring = (front) =>
    p.each((x, y) => {
      const [r, b] = ringAt(x, y)
      const t = ringTone(r)
      if (!t || b > 0 !== front) return
      const shadow = !front && x > cx + 20 && Math.hypot((x - cx) * 0.8, y - cy) < radius * 1.5 ? 0.35 : 1
      if (t > 0.25 + bayer(x, y) * 0.5) p.tone(x, y, giant, t * 0.88 * shadow)
    })
  ring(false)
  p.each((x, y) => {
    const dx = (x - cx) / radius
    const dy = (y - cy) / radius
    const d2 = dx * dx + dy * dy
    if (d2 > 1) return
    const z = Math.sqrt(1 - d2)
    const lat = -dx * Math.sin(tilt) + dy * Math.cos(tilt)
    const lon = dx * Math.cos(tilt) + dy * Math.sin(tilt)
    const swirl = fbm(lon * 3.2 + 5, lat * 13, 23, 5)
    const bands = noise(lat * 11 + swirl * 1.5, 0, 24) * 0.55 + noise(lat * 26 + swirl * 2.4, 3, 25) * 0.28 + swirl * 0.2
    const light = clamp(-dx * 0.62 - dy * 0.6 + z * 0.42)
    const storm = Math.hypot((lon + 0.3) / 0.17, (lat + 0.42) / 0.065)
    const spot = -0.2 * smooth(1.1, 0.5, storm)
    const ringShade = 1 - 0.5 * smooth(0.1, 0.03, Math.abs(lat - 0.13 - lon * lon * 0.2))
    p.tone(x, y, giant, (light ** 0.8 * (0.52 + bands * 0.62 + spot) + 0.02) * ringShade)
  }, cx - radius, cy - radius)
  ring(true)

  // The freighter, drawn in its own tilted frame: u runs tail to nose.
  const [ox, oy, angle] = [238, 112, -0.17]
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const local = (x, y) => [(x - ox) * cos + (y - oy) * sin, -(x - ox) * sin + (y - oy) * cos]
  const top = profile([[-122, -17], [-112, -23], [-84, -23], [-78, -15], [-62, -15], [-57, -27], [28, -27], [36, -19], [70, -17], [104, -9], [128, -2], [138, 2]])
  const bottom = profile([[-122, 17], [-112, 22], [-82, 22], [-76, 13], [-60, 13], [-54, 21], [22, 23], [34, 15], [78, 17], [112, 12], [130, 7], [138, 3]])
  const nozzles = [-13, 1, 14]

  // Exhaust sits behind the hull, so paint it first.
  p.each((x, y) => {
    const [u, v] = local(x, y)
    const s = -130 - u
    if (s < 0) return
    let heat = 0
    let r = 0
    for (const n of nozzles) {
      const width = 6.2 + s * 0.045
      const off = Math.abs(v - n * (1 - s * 0.0018)) / width
      const h = (1.15 - off * off) * (1 - s / 172) + 0.16 * Math.cos(s / 6.5) * smooth(80, 0, s) * (1 - off)
      if (h > heat) [heat, r] = [h, off]
    }
    const halo = 0.42 * Math.exp(-((v / (19 + s * 0.06)) ** 2)) * (1 - s / 160)
    const wisps = (noise(s / 15, v / 2.4, 41) - 0.5) * 0.5 * smooth(8, 90, s) * Math.exp(-((v / 24) ** 2))
    heat = Math.max(heat, halo) + wisps
    const t = heat + (bayer(x, y) - 0.5) * 0.34
    if (t < 0.19) return
    p.flow(x, y, t > 0.8 ? hot : t > 0.44 ? mid : dim, s * 0.5 + r * 4.5 + noise(s / 20, v / 3, 42) * 5)
  }, 0, 60, 140, 200)

  p.each((x, y) => {
    const [u, v] = local(x, y)
    // Bridge tower, dorsal mast and fins.
    const tower = u > -48 && u < -16 && v < -26 && v > -41 + Math.max(0, u + 28) * 0.75
    const mast = (Math.abs(u + 42) < 0.9 && v < -40 && v > -58) || (Math.abs(v + 51) < 0.7 && Math.abs(u + 42) < 5)
    const fin = u > -110 && u < -84 && v < -21 && v > -21 - (-84 - u) * 0.85
    const keel = u > -40 && u < 6 && v > 20 && v < 31 - Math.abs(u + 17) * 0.16
    const cannon = u > 40 && u < 92 && Math.abs(v - 20) < (u < 58 ? 3.4 : 1.4)
    const bell = nozzles.some((n) => u > -135 && u <= -121 && Math.abs(v - n) < 6.4 - (u + 135) * 0.2)
    const inBody = u > -122 && u < 138 && v > top(u) && v < bottom(u)
    if (mast) return p.tone(x, y, hull, 0.62)
    if (bell) return p.tone(x, y, hull, 0.62 - Math.abs(v - nozzles.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) + 3) * 0.075 + (u < -133 ? 0.35 : 0))
    if (!inBody && !tower && !fin && !keel && !cannon) return

    const hi = inBody ? top(u) : tower ? -41 : fin ? -44 : keel ? 20 : 17
    const lo = inBody ? bottom(u) : tower ? -26 : fin ? -21 : keel ? 31 : 23
    const f = (v - hi) / (lo - hi)
    // Plates: rows of different length, each with its own tone and a lit seam.
    const row = Math.floor((v + 60) / 6.5)
    const span = 13 + hash(row, 1, 51) * 20
    const col = Math.floor((u + 200 + hash(row, 2, 51) * 20) / span)
    const inU = (u + 200 + hash(row, 2, 51) * 20) - col * span
    const inV = v + 60 - row * 6.5
    let t = 0.88 - f * 0.78 + (f < 0.09 ? 0.12 : 0) + (f > 0.93 ? 0.1 : 0) + (hash(col, row, 52) - 0.5) * 0.13
    if (inU < 1 || inV < 1) t -= 0.1
    else if (inU < 2 || inV < 2) t += 0.04
    if (hash(col, row, 53) > 0.86 && Math.floor(inU) % 3 === 0) t -= 0.16
    t += (fbm(u / 14, v / 4, 54) - 0.5) * 0.16
    // Recessed trench of machinery along the flank.
    const trench = inBody && u > -54 && u < 100 && Math.abs(v - 3 + u * 0.01) < 3.6
    if (trench) t = 0.12 + hash(Math.floor(u / 2.4), Math.floor(v / 1.7), 55) * 0.34
    if (inBody && u < -76 && u > -118 && Math.floor(u + 200) % 6 < 2) t -= 0.18
    if (inBody && u > -80 && u < -58) t -= 0.17
    if (u < -98) t += smooth(-98, -122, u) * 0.1
    const stripe = inBody && ((u > 8 && u < 18) || (u > 21 && u < 24) || (u > 104 && u < 112)) && !trench
    p.tone(x, y, stripe || (fin && f < 0.45) ? paint : hull, stripe || fin ? t * 0.95 + 0.06 : t)
    // Portholes and bridge glass.
    const seat = Math.floor(u / 3)
    const lit = (tower && v > -36 && v < -33.5 && u > -45) || (inBody && ((Math.abs(v + 9.5) < 0.6 && u > -52 && u < 62) || (Math.abs(v - 11.5) < 0.6 && u > -50 && u < 18) || (Math.abs(v + 3) < 0.6 && u > 76 && u < 102)))
    if (lit && Math.floor(u) % 3 && hash(seat, Math.floor(v / 3), 56) > 0.32) p.tone(x, y, lamp, rand())
  }, 90, 30, 400, 190)

  // Running lights.
  const at = (u, v) => [ox + u * cos - v * sin, oy + u * sin + v * cos]
  ;[[-42, -58, 0], [-108, -42, 5], [137, 2, 2], [-17, 31, 7], [90, 20, 4]].forEach(([u, v, phase]) => {
    const [x, y] = at(u, v)
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.flow(x + dx, y + dy, beacon, phase)
  })
  return p
}
