// A visiting ship pulses its steering thrusters towards a space station, while a
// crew member riding the station's robotic arm reaches out to catch it.
import { W, H, bayer, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'

const SUIT = [
  '....WWWW.....', '...WWWWWW....', '...GGGWWWdd..', '..GGGGWWWddd.', '..GGGGWWWddd.', '...GGWWWwddd.',
  '....WWWWwddd.', 'WWWWWWWWwddd.', 'WWWWWWWWwddd.', '....WWWWwddd.', '....OOOOwdd..', '....WWWWww...',
  '....WWWWww...', '....WW.Www...', '....WW.Www...', '....WW.Www...', '....ww.ww....', '...WWW.WWw...',
]

export default function station() {
  const p = createPainting(11)
  const { rand, pixels } = p
  const space = p.ramp(['#04060f', '#081226', '#0f2a44', '#1b5264', '#3d8580', '#9cc0a0'], 26)
  const dust = p.ramp(['#0c0b18', '#2a1624', '#5d2a2c', '#a5512f', '#e79a55', '#ffe0a8'], 20)
  const earth = p.ramp(['#050a18', '#0a2036', '#114454', '#1f7378', '#5fb0a0', '#d8ecd0'], 24)
  const air = p.ramp(['#081226', '#12465a', '#2f9a98', '#8fdcc0', '#ffd79a', '#ff9a4a'], 20)
  const hull = p.ramp(['#070913', '#161c30', '#2e3a52', '#566a80', '#92a5ac', '#d6dcd0', '#fffdf0'], 26)
  const gold = p.ramp(['#1c0c16', '#5a2422', '#a8491f', '#e5842c', '#ffbe62', '#fff0c0'], 22)
  const haze = p.ramp(['#0c2236', '#1d4a5a', '#3a7478', '#6c9c90'], 10)
  const lamp = p.ramp(['#ffb44e', '#fff6cf'], 3)
  const twinkle = p.cycle(['#ffffff', '#cfe6ff', '#7f9cc4', '#40557c', '#7f9cc4', '#cfe6ff'], 14, 3)
  const beacon = p.cycle(['#ff5a48', '#ffd0b8', '#ff5a48', '#5a1a20', '#2a1018', '#2a1018', '#2a1018', '#2a1018', '#2a1018', '#2a1018'], 10, 5)
  const jets = [0, 1].map(() => [
    p.cycle(['#ffffff', '#e4fffb', '#b4f4ec', '#ffffff', '#cffaf2', '#8fe6de'], 12, 26),
    p.cycle(['#b4f4ec', '#5cc4c0', '#2f8f98', '#8fe6de', '#3fa4a8', '#1f6474'], 12, 22),
  ])

  // ---- Sky: teal gas, a warm dust lane, stars
  p.each((x, y) => {
    const wx = x / 95 + fbm(x / 60, y / 60, 3) * 1.5
    const wy = y / 62 + fbm(x / 60 + 9, y / 60, 4) * 1.5
    const lane = y - 62 - (x - 150) * 0.2
    const gas = fbm(wx, wy, 8, 6)
    const band = Math.exp(-((lane / 82) ** 2))
    p.tone(x, y, space, smooth(0.34, 0.95, gas) * band * 0.85 + 0.07 + (gas - 0.5) * 0.16)
    const grit = fbm(wx * 1.5 + 4, wy * 1.5, 18, 6)
    const warm = smooth(0.52, 0.9, grit) * Math.exp(-(((lane + 14) / 44) ** 2)) * 1.25
    if (warm > 0.1 + bayer(x, y) * 0.34) p.tone(x, y, dust, warm * 0.9)
  })
  for (let i = 0; i < 620; i++) {
    const [x, y] = [Math.floor(rand() * W), Math.floor(rand() * H)]
    if (pixels[y * W + x] < space.lo + space.n * 0.35) p.tone(x, y, space, 0.45 + rand() ** 3 * 0.55)
  }
  for (let i = 0; i < 55; i++) p.flow(rand() * W, rand() * 200, twinkle, rand() * 14)
  for (const [x, y, r] of [[456, 26, 7], [30, 122, 5], [196, 22, 4]]) {
    for (let d = -r; d <= r; d++) {
      const t = 0.35 + (1 - Math.abs(d) / (r + 1)) * 0.65
      p.tone(x + d, y, hull, t)
      p.tone(x, y + d, hull, t)
    }
  }

  // ---- A frame of its own for every tilted object
  const frame = (ox, oy, angle, k = 1) => {
    const [c, s] = [Math.cos(angle) * k, Math.sin(angle) * k]
    const at = ([u, v]) => [ox + u * c - v * s, oy + u * s + v * c]
    const back = (x, y) => [((x + 0.5 - ox) * c + (y + 0.5 - oy) * s) / k / k, (-(x + 0.5 - ox) * s + (y + 0.5 - oy) * c) / k / k]
    const poly = (points, ramp, tone) => p.shape(points.map(at), (x, y) => {
      const t = tone(...back(x, y), x, y)
      if (t !== null) p.tone(x, y, ramp, t)
    })
    const box = (u0, v0, u1, v1, ramp, tone) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], ramp, tone)
    return { at, back, poly, box }
  }
  const tube = (f) => 0.2 + 0.72 * Math.sin(Math.PI * clamp(0.12 + f * 0.8)) ** 1.4 // f: 0 shaded edge .. 1 sunlit edge
  const bar = (ax, ay, bx, by, w, ramp, tone) => {
    const n = Math.hypot(bx - ax, by - ay)
    const [nx, ny] = [(-(by - ay) / n) * w / 2, ((bx - ax) / n) * w / 2]
    p.shape([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], (x, y) =>
      p.tone(x, y, ramp, tone(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n, ((x + 0.5 - ax) * nx + (y + 0.5 - ay) * ny) / (w * w / 4))))
  }
  const disc = (cx, cy, r, ramp, tone) => p.each((x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
    if (d <= 1) p.tone(x, y, ramp, tone(d, (x - cx) / r, (y - cy) / r))
  }, cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2)

  // ---- Research probe, far off and sunk into the gas
  const pr = frame(88, 62, -0.42)
  pr.box(-46, -1, 40, 0.6, haze, (u) => 0.35 + (Math.floor(u + 60) % 4 < 1 ? 0.2 : 0))
  pr.box(-46, -4, -36, 4, haze, () => 0.5)
  pr.box(-2, 4, 0, 34, haze, (u, v) => (Math.floor(v) % 4 < 1 ? 0.55 : 0.3))
  pr.box(-7, -6, 9, 7, haze, (u, v) => 0.35 + (Math.floor(u + 20) % 5 < 1 ? 0.2 : 0) + v * 0.02)
  pr.poly([[-17, -10], [-12, -16], [0, -19], [12, -16], [17, -10], [9, -6], [-9, -6]], haze, (u, v) => 0.5 + u * 0.018 - (v + 12) * 0.03)
  pr.box(-0.6, -29, 0.6, -18, haze, () => 0.8)
  pr.box(-2, -31, 2, -28, haze, () => 0.95)

  // ---- Earth's edge at sunrise
  const [ex, ey, er] = [330, 1112, 900]
  const sun = 414
  p.each((x, y) => {
    const h = er - Math.hypot(x - ex, y - ey) // depth below the limb
    const near = Math.exp(-(((x - sun) / 105) ** 2))
    if (h < 0) {
      const glow = Math.exp(h / (5 + near * 9))
      const [dx, dy] = [x - sun, y - 214]
      const ray = Math.max(Math.exp(-Math.abs(dy) / 1.1 - Math.abs(dx) / 26), Math.exp(-Math.abs(dx) / 1.1 - Math.abs(dy) / 15))
      const core = Math.hypot(dx, dy)
      if (core < 7.5 || ray * 1.1 > bayer(x, y) * 0.7 + 0.3) return p.tone(x, y, gold, core < 7.5 ? 1 : 0.62 + ray * 0.38)
      const t = Math.min(glow * (0.5 + near * 0.55), 0.72) + Math.exp(-core / 9) * 0.6
      if (t > 0.07 + bayer(x, y) * 0.16) p.tone(x, y, air, t)
      return
    }
    const lat = h * (1 + h / 60)
    const cloud = fbm(x / 42 + 3, lat / 9, 31, 5)
    const land = fbm(x / 70 + 8, lat / 26, 37, 4)
    const lit = 0.1 + near * 0.3 * Math.exp(-h / 30) + Math.exp(-h / 5) * (0.4 + near * 0.6)
    const t = lit + smooth(0.5, 0.78, cloud) * (0.26 + near * 0.3) + (land > 0.52 ? 0.05 : 0)
    if (h < 2.2) return p.tone(x, y, air, 0.66 + near * 0.34)
    p.tone(x, y, earth, t)
    const town = noise(x / 13, lat / 7, 39) * noise(x / 34, lat / 16, 40)
    if (land > 0.52 && h > 7 && cloud < 0.6 && hash(x, y, 41) < smooth(0.24, 0.62, town) * 0.6) p.tone(x, y, gold, 0.55 + hash(x, y, 42) * 0.4)
  }, 0, 180)

  // ---- The station. u runs along the truss, v across it; sunlight comes from the lower right.
  const st = frame(306, 97, -0.13)
  const wing = (u0, len) => {
    for (const s of [-1, 1]) {
      for (const k of [0, 14]) {
        st.box(u0 + k, s < 0 ? -len : 7, u0 + k + 11.5, s < 0 ? -7 : len, gold, (u, v) => {
          const cv = Math.floor(Math.abs(v)) % 6
          const sheen = Math.exp(-(((u - u0 + v * 0.55 - 18) / 15) ** 2)) * 0.34
          return 0.36 + sheen + (u - u0) * 0.004 + (hash(u0 + k, Math.floor(v / 6), 61) - 0.5) * 0.07 - (cv < 1 ? 0.2 : 0) - (Math.abs(u - u0 - k - 5.7) < 0.6 ? 0.12 : 0)
        })
      }
      st.box(u0 + 12, s < 0 ? -len - 2 : 4, u0 + 13.6, s < 0 ? -4 : len + 2, hull, (u, v) => (Math.floor(Math.abs(v)) % 3 < 1 ? 0.8 : 0.45))
      st.box(u0 - 1, s * len - 1, u0 + 26.5, s * len + 1, hull, () => 0.72)
    }
  }
  wing(-128, 53)
  wing(-94, 53)
  wing(69, 53)
  wing(103, 53)
  for (const u0 of [-58, -44, 32, 46]) st.box(u0, 5, u0 + 11, 36, hull, (u, v) => 0.74 - (Math.floor(v) % 5 < 1 ? 0.24 : 0) + (u - u0) * 0.012)
  st.box(-131, -4.5, 131, 4.5, hull, (u, v) => {
    const cell = Math.abs(((u + 200) % 9) - 4.5) * 2 - 4.5
    return Math.abs(v) > 3 ? 0.76 + v * 0.02 : Math.abs(v - cell) < 1.3 || (u + 200) % 9 < 1.2 ? 0.66 : 0.17
  })
  const module = (u0, v0, u1, v1, along, base = 0) => st.box(u0, v0, u1, v1, hull, (u, v) => {
    const [f, l] = along === 'v' ? [(u - u0) / (u1 - u0), v - v0] : [(v - v0) / (v1 - v0), u - u0]
    return tube(f) + base - (Math.floor(l) % 9 < 1 ? 0.16 : 0) + (hash(Math.floor(l / 9), Math.floor(f * 3), 63) - 0.5) * 0.08
  })
  // Two visitors already docked, each of a different make.
  st.box(-31, -58, -9, -52, gold, (u) => 0.4 + (Math.floor(u + 60) % 4 < 1 ? -0.2 : 0))
  st.box(9, -58, 31, -52, gold, (u) => 0.52 + (Math.floor(u + 60) % 4 < 1 ? -0.2 : 0))
  module(-6, -62, 6, -46, 'v', -0.1)
  st.poly([[-6, -62], [6, -62], [3, -69], [-3, -69]], hull, (u) => tube((u + 6) / 12) - 0.12)
  module(-9, -47, 9, -12, 'v')
  module(-11, -13, 11, 12, 'v', 0.05)
  module(-9, 11, 9, 38, 'v')
  module(-36, 37, 36, 51, 'u')
  module(-10, 35, 10, 54, 'v', 0.06)
  st.poly([[36, 38], [44, 41], [44, 47], [36, 50]], hull, (u, v) => tube((v - 37) / 14) - 0.15)
  st.poly([[44, 39], [59, 36], [59, 52], [44, 49]], gold, (u, v) => 0.3 + tube((v - 36) / 16) * 0.55 - (Math.floor(u) % 5 < 1 ? 0.12 : 0))
  st.box(-9, -31, 9, -28.5, gold, (u) => 0.5 + u * 0.02)
  st.box(-9, 22, 9, 24.5, gold, (u) => 0.5 + u * 0.02)
  // Lit portholes, and the cupola: a window bay with two people watching.
  for (const [u, v] of [[-3, -22], [3, -22], [-3, 17], [3, 17], [-28, 43], [-22, 43], [18, 43], [24, 43], [30, 43]]) st.box(u - 1.2, v - 1.2, u + 1.2, v + 1.2, lamp, () => 0.7)
  st.poly([[-13, 53], [13, 53], [9, 68], [-9, 68]], hull, (u, v) => 0.52 + u * 0.02)
  st.poly([[-11, 55], [11, 55], [7.8, 66.5], [-7.8, 66.5]], lamp, (u, v) => 0.2 + (v - 54) * 0.05)
  for (const u of [-4.6, 4.2]) {
    st.poly([[u - 3, 66.5], [u - 2.6, 62.6], [u + 2.6, 62.6], [u + 3, 66.5]], hull, () => 0.16)
    const [x, y] = st.at([u, 60.4])
    disc(x, y, 2, hull, () => 0.16)
  }
  for (const u of [-132, 132]) p.flow(...st.at([u, 0]), beacon, u > 0 ? 3 : 8)

  // ---- The visiting ship: a round-nosed tug. u runs tail to nose.
  const sh = frame(88, 192, -0.2)
  const panel = (v0, v1) => sh.box(-24, v0, -4, v1, gold, (u, v) => 0.42 + (u + 24) * 0.012 - (Math.abs(u + 14) < 0.6 || Math.floor(Math.abs(v)) % 6 < 1 ? 0.18 : 0))
  panel(-37, -13)
  sh.poly([[-34, -12], [6, -14], [6, 14], [-34, 12]], hull, (u, v) => tube((v + 14) / 28) * 0.86 - (Math.floor(u + 60) % 10 < 1 ? 0.18 : 0) + (hash(Math.floor((u + 60) / 10), Math.floor((v + 14) / 7), 71) - 0.5) * 0.12)
  sh.poly([[6, -15], [22, -13], [34, -7], [37, 0], [34, 7], [22, 13], [6, 15]], hull, (u, v) => tube((v + 15) / 30) + 0.08 - (u > 5.5 && u < 7 ? 0.3 : 0) - Math.max(0, u - 28) * 0.012)
  sh.box(36, -4, 40, 4, hull, (u, v) => 0.5 + v * 0.05)
  sh.box(-6, -13.4, -1, 13.4, gold, (u, v) => 0.3 + tube((v + 14) / 28) * 0.5)
  sh.box(-38, -8, -34, 8, hull, (u, v) => 0.24 + (v + 8) * 0.02)
  panel(13, 37)
  for (const [u, v, r] of [[14, -3, 3.4], [24, -2, 2.6]]) {
    const [x, y] = sh.at([u, v])
    disc(x, y, r + 1.2, hull, () => 0.22)
    disc(x, y, r, lamp, (d, dx, dy) => 0.4 + dy * -0.4)
  }
  const pods = [[-36, -10], [-36, 10]] // rear pair: these push it towards the station
  for (const [u, v] of pods) sh.box(u - 3, v - 3, u + 3, v + 3, hull, () => 0.62)
  sh.box(26, 10, 31, 14, hull, () => 0.62)

  // ---- The surprise: the station's robotic arm, with someone riding it
  const [shoulder, elbow, wrist] = [st.at([-30, 52]), [226, 203], [181, 181]]
  const limb = (a, b) => bar(...a, ...b, 4.6, hull, (l, f) => 0.66 + f * 0.24 - (Math.floor(l) % 13 < 1 ? 0.3 : 0))
  limb(shoulder, elbow)
  limb(elbow, wrist)
  for (const [x, y] of [shoulder, elbow, wrist]) {
    disc(x, y, 4.4, hull, (d, dx, dy) => 0.55 + dx * 0.2 + dy * 0.2)
    disc(x, y, 2.2, gold, () => 0.68)
  }
  bar(170, 180, 183, 180, 2.4, hull, () => 0.8)
  const suit = (x0, y0, flip) => SUIT.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return
    const [ramp, t] = { W: [hull, 0.95], w: [hull, 0.68], d: [hull, 0.4], G: [gold, 0.55 + j * 0.06], O: [gold, 0.6] }[c]
    p.tone(x0 + (flip ? 12 - i : i), y0 + j, ramp, t - (i > 7 ? 0.04 : 0))
  }))
  suit(168, 161)
  // A colleague working out on the truss, on a tether.
  const [tx, ty] = st.at([58, -5])
  suit(Math.round(tx) - 8, Math.round(ty) - 24, true)
  const hook = st.at([22, -5])
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    p.tone(hook[0] + (tx - 8 - hook[0]) * t, hook[1] + (ty - 14 - hook[1]) * t - Math.sin(t * Math.PI * 2) * 5, gold, 0.72)
  }

  // ---- Thruster jets go on last, over a copy of the picture without them
  p.still = pixels.slice()
  const jet = (set, f, u0, v0, dir, reach, spread) => p.each((x, y) => {
    const [u, v] = f.back(x, y)
    const [du, dv] = [u - u0, v - v0]
    const s = du * Math.cos(dir) + dv * Math.sin(dir)
    if (s < 0 || s > reach) return
    const off = Math.abs(-du * Math.sin(dir) + dv * Math.cos(dir)) / (1.6 + s * spread)
    const heat = (1.1 - off * off) * (1 - s / reach) ** 0.8 + (noise(s / 5, off * 2 + s / 9, 81) - 0.5) * 0.3
    if (heat < 0.12 + bayer(x, y) * 0.42) return
    p.flow(x, y, heat > 0.62 ? set[0] : set[1], s * 0.42 + off * 2 + noise(s / 8, off * 3, 82) * 3)
  })
  for (const [u, v] of pods) jet(jets[0], sh, u - 3, v, Math.PI + (v < 0 ? 0.16 : -0.16), 50, 0.2)
  jet(jets[1], sh, 28.5, 14, Math.PI / 2, 24, 0.24)
  p.star = [456, 26, 7]
  p.sets = jets
  return p
}
