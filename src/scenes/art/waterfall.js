import { bayer, clamp, createPainting, fbm, noise, rock, smooth } from '../engine.js'

export default function waterfall() {
  const p = createPainting(11)
  const { rand } = p

  const sky = p.ramp(['#2a62b0', '#4f93d2', '#94c8e4', '#f3e2c2'], 18)
  const cloud = p.ramp(['#8fa3cc', '#c9c9de', '#ffe9cf', '#fffdf2'], 8)
  const far = p.ramp(['#4d6da6', '#7d9cc6', '#b9c9da'], 8)
  const stone = p.ramp(['#1b1430', '#3a2748', '#6b4656', '#a8745a', '#dba56c', '#fbdf9f'], 26)
  const wall = p.ramp(['#33355f', '#575a82', '#8b7f94', '#c4a796', '#efd6ad'], 18)
  const leaf = p.ramp(['#071a22', '#0c3530', '#1c5a35', '#4a8a34', '#97b93c', '#e6e36a'], 26)
  const dark = p.ramp(['#050812', '#0a1622', '#12302c', '#2b5636'], 10)

  const fallLit = p.cycle(['#ffffff', '#eafaff', '#b9e4f4', '#ffffff', '#d6f1fa', '#8fcbe8', '#f4fdff', '#c4e9f6'], 24, 21)
  const fallMid = p.cycle(['#e8f8ff', '#9fd4ec', '#6fb2da', '#c9ecf8', '#7dbde0', '#4f93c8', '#b4e0f2', '#6aaed8'], 24, 19)
  const fallDim = p.cycle(['#8cc4e4', '#4a86bd', '#346aa6', '#6aa8d2', '#3a72ae', '#2a5590', '#5c9aca', '#33659f'], 24, 17)
  const mist = p.cycle(['#ffffff', '#e2f3fa', '#c3e2f0', '#eef9fd', '#cfe9f4', '#b3d6e8'], 12, 5)
  const poolLit = p.cycle(['#d9f3f6', '#7cc3d6', '#4fa3c4', '#64b3cc', '#3f8fb6', '#a2dbe4', '#4a9cbf', '#3a85ae'], 20, 8)
  const poolMid = p.cycle(['#5fb0b8', '#2f7f95', '#256f8a', '#3b8f9f', '#1f6480', '#2c7890'], 20, 7)
  const poolDim = p.cycle(['#2c7470', '#144a55', '#103f4c', '#1d5a60', '#0d3644', '#154c56'], 16, 6)

  // Sky, clouds and a far range.
  p.each((x, y) => {
    p.tone(x, y, sky, y / 125 + Math.abs(x - 240) * -0.0004)
    const c = fbm(x / 52, y / 24, 3, 5) - Math.abs(y - 48) * 0.0035
    if (c > 0.47) {
      const above = fbm(x / 52 - 0.08, y / 24 - 0.16, 3, 5)
      p.tone(x, y, cloud, 0.45 + (c - above) * 5 + (c - 0.47) * 1.4)
    }
  }, 0, 0, 480, 140)
  p.each((x, y) => {
    const top = 86 - 34 * Math.exp(-(((x - 285) / 34) ** 2)) - 20 * Math.exp(-(((x - 205) / 40) ** 2)) + fbm(x / 12, 0, 7) * 14
    if (y > top) {
      const slope = fbm(x / 9 + y / 14, y / 22, 8) - fbm(x / 9 + y / 14 + 0.25, y / 22, 8)
      p.tone(x, y, far, 0.42 + slope * 2.2 + (y - top) * 0.008)
    }
  }, 120, 30, 370, 140)

  // The back wall the river falls over.
  const lip = (x) => 92 + Math.abs(x - 244) * 0.05 + noise(x / 7, 0, 21) * 5
  p.each((x, y) => {
    if (y < lip(x)) return
    const shade = rock(x, y, 19, 34, 31) * 0.65 + rock(x, y, 7, 11, 32) * 0.35
    p.tone(x, y, wall, shade * 0.95 - Math.abs(x - 215) * 0.0012 + 0.04)
  }, 130, 80, 360, 214)
  for (let x = 140; x < 352; x += 5) {
    if (x > 214 && x < 274) continue
    p.foliage(x + rand() * 4, lip(x) - 2 - rand() * 4, 7 + rand() * 5, 5 + rand() * 4, leaf, { base: 0.22, gain: 0.7 })
    if (rand() < 0.35) p.pine(x, lip(x) + 1, 14 + rand() * 16, leaf, { base: 0.16, gain: 0.55 })
  }

  // The fall itself: phase rises with the square root of the drop, so each
  // streak stretches and speeds up on its way down.
  const base = 206
  p.each((x, y) => {
    const drop = y - lip(x) + 3
    if (drop < 0) return
    const spread = drop * 0.05
    const left = 219 - spread - noise(y / 9, 1, 41) * 5
    const right = 269 + spread + noise(y / 11, 2, 42) * 6
    if (x < left || x > right) return
    const u = (x - left) / (right - left)
    const strand = noise(u * 17, y / 160, 43) * 38 + noise(u * 46, y / 90, 44) * 16
    const body = 0.72 - Math.abs(u - 0.4) * 1.25 + (noise(u * 13, y / 70, 45) - 0.5) * 1.1 + smooth(60, 118, drop) * 0.35
    const v = body + (bayer(x, y) - 0.5) * 0.3
    p.flow(x, y, v > 0.55 ? fallLit : v > 0.2 ? fallMid : fallDim, strand + 13 * Math.sqrt(drop + 8))
  }, 195, 84, 300, base + 2)

  // Side cliffs, nearer and warmer; the right one is in shadow.
  const leftEdge = (y) => 128 + smooth(20, 200, y) * 44 + (noise(y / 26, 0, 51) - 0.5) * 30 + (noise(y / 6, 0, 52) - 0.5) * 6
  const rightEdge = (y) => 356 - smooth(20, 200, y) * 42 + (noise(y / 26, 0, 53) - 0.5) * 30 + (noise(y / 6, 0, 54) - 0.5) * 6
  const leftTop = (x) => 34 + smooth(20, 170, x) * 34 + noise(x / 11, 0, 55) * 12
  const rightTop = (x) => 74 - smooth(320, 440, x) * 46 + noise(x / 11, 0, 56) * 12
  p.each((x, y) => {
    const onLeft = x < leftEdge(y) && y > leftTop(x)
    const onRight = x > rightEdge(y) && y > rightTop(x)
    if (!onLeft && !onRight) return
    const shade = rock(x, y, 30, 46, 61) * 0.55 + rock(x, y, 10, 15, 62) * 0.32 + fbm(x / 4, y / 4, 63) * 0.13
    const edge = onLeft ? smooth(34, 0, leftEdge(y) - x) * 0.2 : smooth(26, 0, x - rightEdge(y)) * 0.02 - 0.17
    p.tone(x, y, stone, shade * 1.02 + edge - smooth(150, 235, y) * 0.2)
  }, 0, 20, 480, 236)

  // Greenery along the ledges and cliff tops.
  const bush = (x, y, r, lit) => p.foliage(x, y, r, r * 0.7, leaf, { base: 0.06 + lit * 0.08, gain: 0.45 + lit * 0.4 })
  for (let x = -5; x < 175; x += 7) bush(x, leftTop(x) - 1 + rand() * 6, 10 + rand() * 8, 0.9)
  for (let x = 325; x < 490; x += 7) bush(x, rightTop(x) + rand() * 6, 10 + rand() * 8, 0.45)
  for (let i = 0; i < 46; i++) {
    const onLeft = i % 2
    const y = 80 + rand() * 118
    const x = onLeft ? rand() * (leftEdge(y) - 8) : rightEdge(y) + 8 + rand() * 140
    const r = 5 + rand() * 9
    bush(x, y, r, onLeft ? 0.75 : 0.25)
    for (let v = 0; v < r; v++) {
      const vx = x + (rand() - 0.5) * r * 1.6
      const len = 5 + rand() * 20
      for (let k = 0; k < len; k++) {
        if (rand() < 0.75) p.tone(vx + Math.sin(k / 4) * 1.2, y + k, leaf, (onLeft ? 0.5 : 0.24) - (k / len) * 0.25 + rand() * 0.18)
      }
    }
  }
  for (const [x, h] of [[18, 46], [44, 58], [70, 42], [98, 50], [124, 34], [148, 30]]) p.pine(x, leftTop(x) + 5, h, leaf, { base: 0.08, gain: 0.72 })
  for (const [x, h] of [[352, 30], [378, 44], [404, 54], [431, 48], [462, 60]]) p.pine(x, rightTop(x) + 6, h, leaf, { base: 0.04, gain: 0.5 })

  // Pool: rings spread out from the foot of the fall, broken into dashes.
  p.each((x, y) => {
    const shore = base + smooth(40, 200, Math.abs(x - 244)) * (14 + noise(x / 9, 0, 71) * 5)
    if (y < shore) return
    const dx = (x - 244) / 3.4
    const ring = Math.hypot(dx, (y - base) * 0.95)
    const chop = noise(x / 15, y / 2.2, 72) * 22 + noise(x / 6, y / 1.4, 73) * 9
    const light = 0.98 - Math.abs(x - 238) / 165 - (y - base) * 0.004 + (noise(x / 26, y / 3, 74) - 0.5) * 0.6
    const v = light + (bayer(x, y) - 0.5) * 0.3
    p.flow(x, y, v > 0.6 ? poolLit : v > 0.22 ? poolMid : poolDim, ring * 1.5 + chop)
  }, 0, base - 2, 480, 270)

  // Boulders at the foot, then spray rolling over them.
  const boulder = (cx, cy, rx, ry, tone, ramp = stone) =>
    p.each((x, y) => {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      if (dx * dx + dy * dy + (noise(x / 5, y / 5, 81) - 0.5) * 0.5 > 1 || y > cy + ry * 0.55) return
      p.tone(x, y, ramp, tone - dx * 0.16 - dy * 0.32 + (rock(x, y, rx * 0.6, ry * 0.7, 82) - 0.5) * 0.7)
    }, cx - rx * 1.2, cy - ry * 1.2, cx + rx * 1.2 + 1, cy + ry)
  boulder(196, 208, 19, 13, 0.5)
  boulder(178, 214, 15, 9, 0.42)
  boulder(298, 209, 21, 14, 0.36)
  boulder(322, 215, 15, 9, 0.28)
  boulder(147, 224, 22, 11, 0.42)
  boulder(352, 226, 25, 12, 0.26)
  boulder(281, 226, 9, 5, 0.42)
  p.each((x, y) => {
    const d = Math.hypot((x - 244) / 46, (y - base + 2) / (y < base ? 26 : 9))
    if (1.05 - d + (noise(x / 8, y / 6, 91) - 0.5) * 0.9 > 0.3 + bayer(x, y) * 0.62 + smooth(30, 50, Math.abs(x - 244)) * 0.9) p.flow(x, y, mist, d * 9 + noise(x / 7, y / 5, 92) * 10)
  }, 185, 170, 305, 222)

  // Dark foreground frame.
  boulder(38, 262, 62, 26, 0.1)
  boulder(98, 272, 34, 16, 0.16)
  boulder(446, 262, 58, 30, 0.06)
  boulder(388, 274, 32, 15, 0.12)
  const fern = (x, y, len, lean, tone) => {
    for (let i = 0; i < len; i++) {
      const t = i / len
      const fx = x + lean * t * len
      const fy = y - Math.sin(t * 2.3) * len * 0.62
      const w = (1 - t) * len * 0.2 + 1
      for (let d = 0; d < w; d++) {
        p.tone(fx + d * 0.4, fy + d, leaf, tone - d * 0.02 + t * 0.12)
        if (i % 2) p.tone(fx + d * 0.4, fy - d * 0.7, leaf, tone + 0.14 + t * 0.12)
      }
    }
  }
  for (let i = 0; i < 34; i++) {
    const side = i % 2
    fern(side ? rand() * 84 : 480 - rand() * 78, 252 + rand() * 24, 18 + rand() * 24, (rand() - 0.5) * 2, 0.1 + rand() * 0.24)
  }
  // Overhanging bough, top right.
  for (let t = 0; t < 1; t += 0.002) {
    const x = 484 - t * 118
    const y = 6 + Math.sin(t * 2.6) * 20
    for (let w = 0; w < 5 * (1 - t) + 1; w++) p.tone(x, y + w, dark, 0.3 - w * 0.06)
  }
  for (let i = 0; i < 44; i++) {
    const t = rand()
    p.foliage(484 - t * 124, 4 + Math.sin(t * 2.6) * 20 + (rand() - 0.6) * 22, 8 + rand() * 8, 5 + rand() * 4, dark, { base: 0.1, gain: 1 })
  }
  return p
}
