import { W, H, clamp, createPainting, fbm, lerp, noise, smooth } from '../engine.js'

export default function forest() {
  const p = createPainting(23)
  const { rand, pixels } = p

  const air = p.ramp(['#050d1c', '#0b2036', '#144152', '#2b7470', '#6fae86', '#d2d99a', '#fff3c4'], 30)
  const bark = p.ramp(['#05060f', '#141427', '#2c2740', '#54415a', '#94705f', '#e0b777'], 16)
  const leaf = p.ramp(['#040c17', '#08212b', '#0f3f3d', '#236648', '#5c9a4c', '#c3d169'], 20)
  const cap = p.ramp(['#2a1030', '#8c2f45', '#e0644a', '#ffd9a0'], 6)

  // Last light, low between the trees.
  const glow = (x, y) => {
    const d = Math.hypot((x - 262) / 1.35, (y - 128) * 1.05)
    return 0.2 + 0.72 * Math.exp(-((d / 74) ** 2)) + 0.22 * Math.exp(-((d / 170) ** 2))
  }
  const ground = (x) => 186 + Math.sin(x / 60) * 5 + noise(x / 22, 0, 5) * 8

  p.each((x, y) => p.tone(x, y, air, glow(x, y) + (fbm(x / 40, y / 14, 2) - 0.5) * 0.12))

  // Lift what is already painted towards the haze.
  const veil = (x, y, amount, target) => {
    const now = (pixels[y * W + x] - air.lo) / (air.n - 1)
    p.tone(x, y, air, lerp(now, target, clamp(amount)))
  }

  // Receding ranks of trunks, each a step darker than the haze behind it.
  for (let rank = 0; rank < 4; rank++) {
    const fade = [0.8, 0.62, 0.45, 0.28][rank]
    const tone = (x, y) => glow(x, y) * fade
    const count = [30, 20, 13, 8][rank]
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.15 + rand() * 0.7) / count) * W
      const half = [1.6, 2.6, 4.4, 7][rank] * (0.8 + rand() * 0.5)
      if (rank > 1 && Math.abs(cx - 262) < 34) continue
      const lean = (rand() - 0.5) * 14
      const foot = ground(cx) - 8 + rank * 5
      for (let y = 0; y < foot; y++) {
        const w = half * (1 + 0.9 * smooth(foot - 20 - rank * 3, foot, y) ** 2)
        const mid = cx + lean * (1 - y / foot) + Math.sin(y / 34 + i) * 1.3
        for (let d = -w; d <= w; d++) {
          const facing = Math.sign(262 - cx) * (d / w)
          p.tone(mid + d, y, air, tone(mid, y) + (facing > 0.55 ? 0.09 : 0) + (noise((mid + d) / 1.6, y / 9, 9) - 0.5) * 0.07 * rank)
        }
      }
      for (let b = 0; b < 3 + rank; b++) {
        const y = 14 + rand() * 80
        const way = rand() < 0.5 ? -1 : 1
        p.limb(cx + lean * (1 - y / foot), y, way > 0 ? -0.5 : Math.PI + 0.5, 14 + rank * 9 + rand() * 14, half * 0.6, air, tone)
      }
    }
    // Haze pooling at the feet of each rank.
    p.each((x, y) => {
      veil(x, y, smooth(130, 188, y) * (1.05 - rank * 0.24) * fbm(x / 46 + rank * 7, y / 9, 12), glow(x, y) * (0.94 - rank * 0.1))
    }, 0, 130, W, 200)
    for (let i = 0; i < 26; i++) {
      const x = rand() * W
      p.foliage(x, rand() * (34 - rank * 4) - 6 + Math.abs(x - 262) * 0.05, 14 + rand() * 16, 7 + rand() * 7, air, {
        base: glow(x, 34) * fade * 0.6, gain: 0.3 * fade, side: Math.sign(262 - x) * -0.2,
      })
    }
  }

  // Shafts of light falling through the canopy.
  p.each((x, y) => {
    const across = x + (y - 20) * 0.5
    const beam = smooth(0.55, 0.8, noise(across / 15, 0, 17)) * smooth(190, 60, y) * Math.exp(-(((x - 236) / 74) ** 2))
    veil(x, y, beam * 0.42, glow(x, y) * 0.8 + 0.24)
  }, 120, 20, 390, 190)

  // Mossy floor with a path of light towards the glade.
  p.each((x, y) => {
    const top = ground(x)
    if (y < top) return
    const near = (y - top) / 90
    const lump = fbm(x / 13, y / 5, 31) - fbm(x / 13, y / 5 + 0.35, 31)
    p.tone(x, y, leaf, 0.62 * Math.exp(-(((x - 262) / (70 + near * 90)) ** 2)) * (1 - near * 0.7) + 0.14 + lump * 1.0 + (rand() - 0.5) * 0.07)
  }, 0, 175)
  const fern = (x, y, size, tone) => {
    for (let f = 0; f < 7; f++) {
      const angle = -Math.PI * (0.1 + (f / 6) * 0.8)
      for (let i = 0; i < size; i++) {
        const t = i / size
        const fx = x + Math.cos(angle) * i
        const fy = y + Math.sin(angle) * i * 0.8 + t * t * size * 0.55
        const blade = Math.sin(t * Math.PI) * size * 0.17 + 0.6
        for (let d = 0; d < blade; d++) {
          p.tone(fx - Math.cos(angle) * d * 0.5, fy + d, leaf, tone - 0.05)
          if (i % 2) p.tone(fx, fy - d, leaf, tone + 0.14)
        }
      }
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = rand() * W
    fern(x, ground(x) + rand() * 9, 7 + rand() * 7, 0.12 + 0.36 * Math.exp(-(((x - 262) / 90) ** 2)))
  }

  // A still pool, mirroring everything above it a shade darker.
  const pool = (x, y) => Math.hypot((x - 272) / 118, (y - 236) / 25) + (noise(x / 12, y / 5, 44) - 0.5) * 0.24
  const shoreAt = 214
  const before = pixels.slice()
  p.each((x, y) => {
    const d = pool(x, y)
    if (d > 1) return
    if (d > 0.95) return p.tone(x, y, leaf, y < 236 ? 0.1 : 0.5)
    p.reflect(x, y, shoreAt, before, [air, bark, leaf])
  }, 130, 205, 420, H)

  // Great foreground trees with roots, rim-lit from the glade.
  const giant = (cx, half, side, flare) => {
    for (let y = 0; y < H; y++) {
      const w = half * (1 + 0.12 * Math.sin(y / 23 + cx)) + flare * smooth(165, 262, y) ** 2.2 + 10 * smooth(46, 0, y)
      for (let d = -w; d <= w; d++) {
        const u = d / w
        const ridge = 1 - Math.abs(noise(u * 7 + Math.sin(y / 30) * 0.5, y / 34, 61) * 2 - 1)
        const fine = noise(u * 22, y / 9, 62)
        const rim = smooth(0.5, 1, u * side) * (0.35 + 0.4 * Math.exp(-(((y - 128) / 74) ** 2)))
        p.tone(cx + d, y, bark, 0.08 + ridge * 0.26 * (0.55 + 0.45 * u * side) + (fine - 0.5) * 0.18 + rim * (0.5 + ridge * 0.7))
        if (u * side < 0.4 && noise((cx + d) / 9, y / 13, 63) > 0.66 && rand() < 0.8) p.tone(cx + d, y, leaf, 0.12 + fine * 0.3)
      }
    }
  }
  giant(58, 27, 1, 44)
  giant(440, 21, -1, 38)
  for (const [x, y, a, len, w] of [[78, 66, -0.35, 74, 9], [82, 38, -0.12, 96, 7], [424, 56, Math.PI + 0.35, 68, 8], [34, 74, Math.PI + 0.4, 40, 8], [456, 82, -0.4, 34, 7]]) {
    p.limb(x, y, a, len, w, bark, () => 0.12 + rand() * 0.12)
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * W
    const edge = Math.abs(x - 262) / 240
    p.foliage(x, rand() * (8 + edge * 38) - 7, 12 + rand() * 14, 6 + rand() * 7, leaf, { base: 0.02, gain: 0.3 + (1 - edge) * 0.35, side: Math.sign(262 - x) * -0.4 })
  }
  for (let i = 0; i < 30; i++) {
    const left = i % 2
    fern(left ? rand() * 150 : W - rand() * 130, 256 + rand() * 18, 16 + rand() * 13, 0.08 + rand() * 0.17)
  }
  // Toadstools between the roots.
  for (const [x, y, r] of [[112, 238, 6], [122, 243, 4], [103, 245, 3], [398, 244, 5], [388, 249, 3]]) {
    for (let k = 0; k < r * 1.5; k++) for (let d = -1; d <= 1; d++) p.tone(x + d, y + k, cap, 0.8 - (d + 1) * 0.2)
    for (let k = 0; k < r; k++) {
      const w = Math.sqrt(1 - ((r - k) / r) ** 2) * r * 1.5
      for (let d = -w; d <= w; d++) p.tone(x + d, y - r + k + 1, cap, noise((x + d) / 1.7, (y + k) / 1.7, 71) > 0.74 ? 1 : 0.62 - (k / r) * 0.35 + (x < 262 ? d : -d) / w * 0.15)
    }
  }

  // Fireflies: each wanders a short path, lit for part of every cycle.
  const slots = 16
  const core = new Map()
  const halo = new Map()
  for (let i = 0; i < 96; i++) {
    let x = 96 + rand() * 306
    let y = 84 + rand() * 122
    let angle = rand() * Math.PI * 2
    const turn = (rand() - 0.5) * 0.24
    const start = rand() * slots
    const steps = 20 + rand() * 14
    for (let s = 0; s < steps; s++) {
      const phase = start + s / 2
      const mark = (mx, my) => {
        if (glow(mx, my) > 0.74 && my < 186) return
        core.set(`${mx | 0},${my | 0}`, { x: mx | 0, y: my | 0, phase })
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          halo.set(`${(mx | 0) + dx},${(my | 0) + dy}`, { x: (mx | 0) + dx, y: (my | 0) + dy, phase })
        }
      }
      mark(x, y)
      const ry = shoreAt + (shoreAt - y) / 2.5
      if (pool(x, ry) < 0.9) mark(x, ry)
      angle += turn + (rand() - 0.5) * 0.3
      x += Math.cos(angle)
      y += Math.sin(angle) * 0.8
    }
  }
  core.forEach((_, key) => halo.delete(key))
  const rest = Array(slots - 4).fill(0)
  p.sparks([...halo.values()], { groups: 6, rate: 4.5, colour: '#d8e05a', pulse: [...rest, 0.1, 0.34, 0.5, 0.2], tolerance: 24 })
  p.sparks([...core.values()], { groups: 5, rate: 4.5, colour: '#fffbc0', pulse: [...rest, 0.3, 1, 1, 0.5], tolerance: 42 })
  return p
}
