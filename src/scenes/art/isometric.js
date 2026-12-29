import { W, H, bayer, clamp, createPainting, fbm, hash } from '../engine.js'

// World units are pixels: x runs down-right, y down-left, z up.
const [CX, TOP] = [240, 52]
const RISE = 26

export default function isometric() {
  const p = createPainting(31)
  const { rand } = p
  const depth = new Float32Array(W * H).fill(-1e9)

  const sky = p.ramp(['#1f6f78', '#2f8f8c', '#58b0a0'], 12)
  const stone = p.ramp(['#4a4a63', '#6d6d84', '#9a98a6', '#c9c4c0', '#efe8d8'], 16)
  const road = p.ramp(['#33344a', '#474860', '#5b5c74'], 8)
  const brick = p.ramp(['#5c2636', '#9a3f3e', '#cf6a4c', '#f0a070'], 14)
  const cream = p.ramp(['#7a5a55', '#c08f6c', '#ecca92', '#fff0c8'], 14)
  const mint = p.ramp(['#285163', '#3f8a8a', '#7cc7a8', '#d0f0c4'], 14)
  const plum = p.ramp(['#3a2a55', '#6a4684', '#a670ac', '#e2a6cc'], 14)
  const leaf = p.ramp(['#1f4a45', '#2f7a4c', '#6fb04e', '#c4dc6a'], 14)
  const glass = p.ramp(['#22384f', '#3b6c8c', '#7fc0d4', '#e4fbff'], 12)
  const gold = p.ramp(['#8a4a2c', '#e09a34', '#ffe07a'], 8)
  const train = p.ramp(['#7a1f38', '#d8344a', '#ff7a62'], 10)

  // Flat, undithered tone: crisp planes are what make the style.
  const flat = (ramp, t) => ramp.lo + Math.round(clamp(t) * (ramp.n - 1))
  const project = (x, y, z) => [CX + x - y, TOP + (x + y) / 2 - z]
  const buffers = { pixels: p.pixels, depth }
  const plot = (sx, sy, d, colour, to = buffers) => {
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return
    const i = (sy | 0) * W + (sx | 0)
    if (d < to.depth[i]) return
    to.depth[i] = d
    to.pixels[i] = colour
  }

  // Boxes are collected first, so each lit surface can look for the sun through all of them.
  const boxes = []
  const box = (x, y, z, w, d, h, paint) => boxes.push({ x0: x, y0: y, z0: z, x1: x + w, y1: y + d, z1: z + h, paint })
  const SUN = [-0.62, 0.34, 0.8]
  const shaded = (x, y, z, self) =>
    boxes.some((b) => {
      if (b === self) return false
      let [near, far] = [0.4, 400]
      for (const [o, d, lo, hi] of [[x, SUN[0], b.x0, b.x1], [y, SUN[1], b.y0, b.y1], [z, SUN[2], b.z0, b.z1]]) {
        const [a, c] = [(lo - o) / d, (hi - o) / d]
        near = Math.max(near, Math.min(a, c))
        far = Math.min(far, Math.max(a, c))
      }
      return near < far
    })
  // Light per face: roof, left (y) wall in the sun, right (x) wall turned away.
  const LIGHT = { top: 0.86, left: 0.62, right: 0.32 }
  const render = (b) => {
    const [sx0, sx1] = [CX + b.x0 - b.y1, CX + b.x1 - b.y0]
    p.each((sx, sy) => {
      const a = sx + 0.5 - CX
      const v = sy + 0.5 - TOP
      const sum = 2 * (v + b.z1)
      const [tx, ty] = [(sum + a) / 2, (sum - a) / 2]
      let hit
      if (tx >= b.x0 && tx < b.x1 && ty >= b.y0 && ty < b.y1) hit = ['top', tx, ty, b.z1]
      else {
        const [ry, lx] = [b.x1 - a, b.y1 + a]
        const [rz, lz] = [(b.x1 + ry) / 2 - v, (lx + b.y1) / 2 - v]
        if (ry >= b.y0 && ry < b.y1 && rz >= b.z0 && rz < b.z1) hit = ['right', b.x1, ry, rz]
        else if (lx >= b.x0 && lx < b.x1 && lz >= b.z0 && lz < b.z1) hit = ['left', lx, b.y1, lz]
      }
      if (!hit) return
      const [face, x, y, z] = hit
      const painted = b.paint(face, x - b.x0, y - b.y0, z - b.z0, b)
      if (!painted) return
      const dark = face !== 'right' && shaded(x, y, z, b)
      plot(sx, sy, x + y + z, flat(painted[0], LIGHT[face] + (painted[1] ?? 0) - (dark ? 0.27 : 0)))
    }, sx0, TOP + (b.x0 + b.y0) / 2 - b.z1, sx1 + 1, TOP + (b.x1 + b.y1) / 2 - b.z0 + 1)
  }
  const plain = (ramp, extra = 0) => (face) => [ramp, extra]

  // Backdrop, then the slab the block stands on, cut like a slice of cake.
  p.each((x, y) => p.tone(x, y, sky, 0.75 - y / H * 0.6 + (Math.hypot(x - CX, (y - 164) * 1.7) < 212 ? -0.16 : 0)))
  box(0, 0, -16, 200, 200, 16, (face, x, y, z) => {
    if (face !== 'top') return z < 5 ? [brick, -0.12 + (Math.floor(x + y) % 9 === 0 ? -0.08 : 0)] : z < 12 ? [road, 0.1 + (hash(Math.floor(x + y) >> 2, z >> 1, 3) > 0.8 ? 0.2 : 0)] : [stone, 0.1]
    const [across, down] = [Math.abs(x - 100), Math.abs(y - 100)]
    const street = across < 9 || down < 9
    if (!street) return [stone, (x % 8 < 1 || y % 8 < 1 ? -0.1 : 0) + (Math.min(across, down) < 11 ? 0.12 : -0.06)]
    const cross = across > 9 ? across < 18 : down > 9 ? down < 18 : false
    if (cross && Math.floor(across > 9 ? y : x) % 4 < 2) return [stone, 0.1]
    if (!cross && (across < 0.8 ? y : down < 0.8 ? x : 5) % 10 < 5 && (across > 18 || down > 18)) return [gold, 0]
    return [road, -0.3]
  })

  const windows = (ramp, { step = 7, floor = 9, trim = stone, shop } = {}) => (face, x, y, z, b) => {
    const [w, d, h] = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0]
    if (face === 'top') return Math.min(x, y, w - x, d - y) < 2 ? [ramp, 0.12] : [stone, -0.12]
    const [u, long] = face === 'left' ? [x, w] : [y, d]
    if (h - z < 2) return [trim, 0.16]
    if (shop && z < 11) {
      if (z > 8) return [shop, Math.floor(u) % 4 < 2 ? 0.2 : -0.2]
      return u > 2 && u < long - 2 && z > 1 && Math.floor(u) % 9 ? [glass, 0.05] : [ramp, -0.2]
    }
    const [i, j] = [Math.floor((u - 2) / step), Math.floor((z - 2) / floor)]
    const [cu, cz] = [(u - 2) - i * step, (z - 2) - j * floor]
    const inside = u > 3 && u < long - 3 && cu >= 1.5 && cu < step - 1.5 && cz >= 2 && cz < floor - 2 && z < h - 4
    if (!inside) return [ramp, cz < 1 && z > 3 ? -0.06 : 0]
    if (cz < 3) return [trim, 0.2]
    const lit = hash(i + b.x0, j * 7 + b.y0, 5)
    return lit > 0.82 ? [gold, 0.15] : [glass, (cu + cz) % 5 < 1.4 ? 0.35 : lit * 0.2 - 0.12]
  }

  const tower = (x, y, z) => {
    for (const [a, b] of [[0, 0], [7, 0], [0, 7], [7, 7]]) box(x + a, y + b, z, 1, 1, 7, plain(road))
    box(x, y, z + 7, 8, 8, 9, (face, u, v, h) => [brick, Math.floor(h) % 4 === 0 ? -0.15 : 0])
    box(x + 1, y + 1, z + 16, 6, 6, 2, plain(stone))
  }
  const vent = (x, y, z) => {
    box(x, y, z, 7, 5, 4, (face, u) => [stone, face === 'left' && Math.floor(u) % 2 ? -0.25 : 0.05])
  }
  const tree = (x, y, size) => {
    box(x - 0.8, y - 0.8, 0, 1.6, 1.6, 6, plain(brick, -0.2))
    trees.push([x, y, 6 + size, size])
  }
  const trees = []

  // North block: a stepped tower. East: warehouse. West: apartments. South: a park.
  box(28, 40, 0, 46, 38, 53, windows(plum, { shop: gold }))
  box(36, 44, 53, 30, 26, 25, windows(plum))
  box(43, 50, 78, 14, 14, 10, windows(plum, { step: 5, floor: 6 }))
  box(49.4, 56.4, 88, 1.2, 1.2, 14, plain(train))
  vent(66, 47, 53)
  box(118, 36, 0, 38, 44, 40, windows(brick, { step: 8, floor: 10, shop: mint }))
  tower(124, 42, 40)
  vent(142, 62, 40)
  box(150, 38, 40, 2, 30, 13, (face, x, y, z) => (z < 4 ? (Math.floor(y) % 8 < 1 ? [road] : null) : face === 'right' ? [Math.hypot(y - 15, z - 8.5) < 3.4 ? train : gold, 0.5] : [road]))
  box(34, 118, 0, 42, 42, 46, windows(cream, { shop: train }))
  box(40, 124, 46, 18, 14, 8, windows(cream, { step: 6 }))
  tower(62, 142, 46)
  box(2, 88, 0, 14, 0.1, 0.1, plain(stone))
  // Low houses outside the loop.
  box(4, 4, 0, 18, 26, 30, windows(mint, { step: 6 }))
  box(4, 112, 0, 13, 34, 22, windows(brick, { step: 6 }))
  box(4, 150, 0, 13, 40, 30, windows(mint, { step: 6 }))
  box(112, 3, 0, 32, 13, 26, windows(cream, { step: 6 }))
  box(150, 3, 0, 42, 13, 34, windows(plum, { step: 6 }))
  box(44, 3, 0, 40, 13, 20, windows(brick, { step: 6 }))

  // Park with a pond and a bandstand.
  box(116, 116, 0, 44, 44, 1.5, (face, x, y) => {
    const pond = Math.hypot((x - 15) / 11, (y - 28) / 9)
    if (pond < 1) return [glass, pond > 0.84 ? 0.1 : Math.floor(x + y * 2) % 11 === 0 ? 0 : -0.3]
    if (Math.abs(x - y - 2) < 2.4) return [cream, 0]
    return [leaf, -0.16 + (hash(x | 0, y | 0, 8) > 0.86 ? 0.12 : 0)]
  })
  for (const [a, b] of [[0, 0], [9, 0], [0, 9], [9, 9]]) box(142 + a, 124 + b, 1, 1, 1, 9, plain(stone, 0.1))
  box(141, 123, 10, 12, 12, 2, plain(train))
  box(144, 126, 12, 6, 6, 2, plain(train))
  for (const [x, y, s] of [[121, 121, 5], [135, 119, 4.5], [156, 148, 5.5], [146, 156, 5], [135, 155, 4.5], [120, 154, 4], [190, 118, 5], [190, 132, 6], [190, 150, 5], [118, 190, 5], [134, 190, 6], [152, 190, 5], [24, 30, 3.5], [186, 24, 5], [188, 66, 5], [188, 48, 4], [24, 186, 5], [54, 188, 5], [72, 190, 4], [182, 184, 6], [168, 190, 4]]) tree(x, y, s)

  // Parked cars and a bus.
  const car = (x, y, along, ramp, long = 11) => {
    const [w, d] = along ? [long, 6] : [6, long]
    box(x, y, 1, w, d, 3, plain(ramp, 0.1))
    box(x + (along ? 2.5 : 0.5), y + (along ? 0.5 : 2.5), 4, along ? long - 5 : 5, along ? 5 : long - 5, 2.6, (face) => (face === 'top' ? [ramp, 0.1] : [glass, 0]))
  }
  car(66, 93, true, gold)
  car(140, 102, true, mint)
  car(93, 58, false, train)
  car(102, 146, false, cream)
  car(102, 20, false, plum)
  car(168, 93, true, gold, 20)
  // Street lamps.
  for (const [x, y] of [[88, 88], [111, 88], [88, 111], [111, 111]]) {
    box(x, y, 0, 1, 1, 15, plain(road))
    box(x - 1, y - 1, 15, 3, 3, 2, plain(gold, 0.2))
  }

  // Elevated line: a rounded square on trestles, walked by distance along it.
  const [HALF, BEND] = [80, 26]
  const straight = 2 * (HALF - BEND)
  const arc = (Math.PI / 2) * BEND
  const LOOP = 4 * (straight + arc)
  const track = (s) => {
    s = ((s % LOOP) + LOOP) % LOOP
    const side = Math.floor(s / (straight + arc))
    const along = s - side * (straight + arc)
    const turn = (side * Math.PI) / 2
    const bend = Math.max(0, along - straight) / BEND
    const [u, v] = along < straight ? [along - straight / 2, -HALF] : [straight / 2 + Math.sin(bend) * BEND, -HALF + BEND - Math.cos(bend) * BEND]
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    return { x: 100 + u * c - v * n, y: 100 + u * n + v * c, angle: turn + bend }
  }
  for (let s = 0; s < LOOP; s += LOOP / 26) {
    const { x, y } = track(s)
    box(x - 1.2, y - 1.2, 0, 2.4, 2.4, RISE - 3, plain(road, 0.2))
  }
  boxes.forEach(render)

  const trackPoint = (s, across, z, colour, to) => {
    const { x, y, angle } = track(s)
    const [wx, wy] = [x - Math.sin(angle) * across, y + Math.cos(angle) * across]
    const [sx, sy] = project(wx, wy, z)
    plot(sx, sy, wx + wy + z, colour, to)
  }
  for (let s = 0; s < LOOP; s += 0.4) {
    const { angle } = track(s)
    for (let a = -6; a <= 6; a += 0.4) {
      const rail = Math.abs(Math.abs(a) - 2.6) < 0.35
      const kerb = Math.abs(a) > 5.3
      trackPoint(s, a, RISE, flat(rail ? stone : kerb ? stone : road, rail ? 1 : kerb ? 0.62 : s % 4 < 1.5 ? 0.3 : 0.72))
      // Its shadow, where it lands on something flat and lit.
      if (Math.abs(a) > 5.5) for (let d = 0; d < 3.4; d += 0.5) trackPoint(s, a, RISE - d, flat(stone, a * Math.cos(angle) + a * -Math.sin(angle) > 0 ? 0.5 : 0.2))
    }
  }
  // Trees are lit spheres of leaves.
  for (const [x, y, z, r] of trees) {
    for (let i = 0; i < r * r * 60; i++) {
      const [up, turn] = [rand() * 2 - 1, rand() * Math.PI * 2]
      const ring = Math.sqrt(1 - up * up)
      const [nx, ny] = [Math.cos(turn) * ring, Math.sin(turn) * ring]
      const wobble = r * (0.86 + rand() * 0.2)
      const [wx, wy, wz] = [x + nx * wobble, y + ny * wobble, z + up * wobble * 1.15]
      plot(...project(wx, wy, wz), wx + wy + wz, flat(leaf, 0.42 + up * 0.34 - nx * 0.22 + ny * 0.06 + (rand() - 0.5) * 0.16))
    }
  }

  // The train, rebuilt from points each frame and hidden by whatever stands in front.
  const picture = p.pixels.slice()
  const still = depth.slice()
  const [CARS, LONG, GAP, SPEED] = [4, 34, 3, 34]
  p.move = (time) => {
    p.pixels.set(picture)
    depth.set(still)
    for (let c = 0; c < CARS; c++) {
      const back = time * SPEED - c * (LONG + GAP) + 60
      for (let u = 0; u <= LONG; u += 0.45) {
        const end = u < 0.45 || u > LONG - 0.45
        const { angle } = track(back + u)
        // Which flank faces the viewer, and how the sun strikes it.
        const flank = -Math.sin(angle) + Math.cos(angle) > 0 ? 1 : -1
        const sunny = Math.abs(Math.cos(angle))
        for (let h = 0; h <= 10; h += 0.45) {
          const pane = h > 4.6 && h < 8 && u % 6 > 1.4 && u > 2 && u < LONG - 2
          const door = [9, 25].some((at) => Math.abs(u - at) < 2)
          const light = 0.26 + sunny * 0.4
          const colour = h < 1 ? flat(road, 0.1) : pane ? flat(glass, light + 0.2) : h > 2.6 && h < 3.8 ? flat(cream, light + 0.3) : flat(train, light - (door ? 0.14 : 0))
          trackPoint(back + u, flank * 4, RISE + 1 + h, colour)
          if (end) for (let a = -4; a <= 4; a += 0.45) trackPoint(back + u, a, RISE + 1 + h, h > 4.6 && h < 8.4 && Math.abs(a) < 3 ? flat(glass, 0.85) : h > 1.6 && h < 3 && Math.abs(Math.abs(a) - 2.6) < 0.7 ? flat(gold, 1) : flat(train, 0.5 - sunny * 0.2))
        }
        for (let a = -4; a <= 4; a += 0.45) trackPoint(back + u, a, RISE + 11, flat(cream, Math.abs(a) < 1.6 && u % 11 > 3 && u % 11 < 8 ? 0.5 : Math.abs(a) > 3.4 ? 0.7 : 0.88))
      }
    }
  }
  return p
}
