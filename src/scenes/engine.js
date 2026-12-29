// Palette-cycling engine. A scene is painted once into an 8-bit indexed buffer;
// after that no pixel is ever written again. All motion comes from rotating
// ranges of the 256-colour palette, and from blending between whole palettes
// painted for different hours of the day. The one exception is a scene with a
// `move(time)`, which redraws its sprites over the finished picture.

export const W = 480
export const H = 270

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mod = (a, n) => ((a % n) + n) % n

export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toRgb = (stop) => (typeof stop === 'string' ? hexToRgb(stop) : stop)
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)]

export function rng(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(x, y, seed = 0) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function noise(x, y, seed = 0) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = smooth(0, 1, x - xi)
  const v = smooth(0, 1, y - yi)
  return lerp(
    lerp(hash(xi, yi, seed), hash(xi + 1, yi, seed), u),
    lerp(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), u),
    v,
  )
}

export function fbm(x, y, seed = 0, octaves = 4) {
  let sum = 0
  let amp = 0.5
  let total = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y, seed + i) * amp
    total += amp
    amp /= 2
    x *= 2
    y *= 2
  }
  return sum / total
}

// Faceted rock: every Voronoi cell is a plane lit from the upper left.
export function rock(x, y, sx, sy, seed) {
  const gx = x / sx + (noise(x / 9, y / 9, seed + 50) - 0.5) * 0.5
  const gy = y / sy + (noise(x / 9, y / 9, seed + 51) - 0.5) * 0.5
  let near = 9
  let next = 9
  let shade = 0
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(gx) + i
      const cy = Math.floor(gy) + j
      const dx = gx - cx - hash(cx, cy, seed)
      const dy = gy - cy - hash(cx, cy, seed + 1)
      const d = dx * dx + dy * dy
      if (d < near) {
        next = near
        near = d
        shade = 0.5 + (hash(cx, cy, seed + 2) - 0.5) * 0.45 - dx * 0.32 - dy * 0.38
      } else if (d < next) next = d
    }
  }
  return shade - (1 - smooth(0, 0.12, Math.sqrt(next) - Math.sqrt(near))) * 0.35
}

export function createPainting(seed, hours = [0]) {
  const pixels = new Uint8Array(W * H)
  const palettes = hours.map(() => [])
  const [palette] = palettes
  const cycles = []
  const rand = rng(seed)

  // Colours are given once, or as one list per hour.
  const allocate = (stops, n, spread) => {
    const lo = palette.length
    const timed = Array.isArray(stops[0]) && typeof stops[0][0] !== 'number'
    palettes.forEach((colours, hour) => {
      const rgb = (timed ? stops[hour] : stops).map(toRgb)
      colours.push(...Array.from({ length: n }, (_, i) => spread(rgb, i)))
    })
    if (palette.length > 256) throw new Error(`Palette overflow: ${palette.length} colours`)
    return { lo, n }
  }

  const p = {
    pixels,
    hours,
    palettes,
    palette,
    cycles,
    rand,

    // Static colours, blended from hex stops.
    ramp(stops, n) {
      return allocate(stops, n, (rgb, i) => {
        const t = (i / (n - 1)) * (rgb.length - 1)
        const k = Math.min(Math.floor(t), rgb.length - 2)
        return mix(rgb[k], rgb[k + 1], t - k)
      })
    },

    // Rotating colours: a closed loop of stops, moving `rate` slots a second.
    // With `hold`, each slot rests for that share of its turn before moving on.
    cycle(stops, n, rate, hold) {
      const range = allocate(stops, n, (rgb, i) => {
        const t = (i / n) * rgb.length
        const k = Math.floor(t)
        return mix(rgb[k], rgb[(k + 1) % rgb.length], t - k)
      })
      cycles.push({ ...range, rate, hold })
      return range
    },

    // Static pixel: tone 0..1 along a ramp, ordered-dithered between neighbours.
    tone(x, y, ramp, t) {
      x |= 0
      y |= 0
      if (x < 0 || y < 0 || x >= W || y >= H) return
      pixels[y * W + x] = ramp.lo + Math.floor(clamp(clamp(t) * (ramp.n - 1) + bayer(x, y), 0, ramp.n - 1))
    },

    // Animated pixel: highlights travel towards increasing phase.
    flow(x, y, range, phase) {
      x |= 0
      y |= 0
      if (x < 0 || y < 0 || x >= W || y >= H) return
      pixels[y * W + x] = range.lo + Math.floor(mod(phase, range.n))
    },

    each(fn, x0 = 0, y0 = 0, x1 = W, y1 = H) {
      for (let y = Math.max(0, y0 | 0); y < Math.min(H, y1); y++) {
        for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1); x++) fn(x, y)
      }
    },

    // Fills an outline: `fn(x, y)` runs for every pixel inside the polygon.
    shape(points, fn) {
      const ys = points.map(([, y]) => y)
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.max(...ys)); y++) {
        const cuts = []
        points.forEach(([ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length]
          if (ay <= y + 0.5 !== by <= y + 0.5) cuts.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax))
        })
        cuts.sort((a, b) => a - b)
        for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.round(cuts[k])); x < Math.min(W, cuts[k + 1]); x++) fn(x, y)
      }
    },

    // Lights that travel over a finished picture. A cycling slot must vanish when
    // it is off, so the colours under the points are clustered into `groups`,
    // and each group gets a cycle whose resting colour matches what it covers.
    // Points that match no group are skipped: the light passes behind something.
    sparks(points, { groups, rate, colour, pulse, tolerance }) {
      const under = points.filter(({ x, y }) => x >= 0 && y >= 0 && x < W && y < H)
      const colourAt = ({ x, y }) => palette[pixels[(y | 0) * W + (x | 0)]]
      const covered = under.map(colourAt)
      const sorted = [...covered].sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])
      let centres = Array.from({ length: groups }, (_, i) => sorted[Math.floor(((i + 0.5) / groups) * sorted.length)])
      const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
      const nearest = (c) => {
        const d = centres.map((m) => gap(m, c))
        return d.indexOf(Math.min(...d))
      }
      for (let pass = 0; pass < 8; pass++) {
        const members = centres.map(() => [])
        covered.forEach((c) => members[nearest(c)].push(c))
        centres = members.map((m, i) => (m.length ? [0, 1, 2].map((k) => m.reduce((sum, c) => sum + c[k], 0) / m.length) : centres[i]))
      }
      const glow = hexToRgb(colour)
      const ranges = centres.map((c) => p.cycle(pulse.map((t) => mix(c, glow, t)), pulse.length, rate))
      under.forEach(({ x, y, phase }, i) => {
        const group = nearest(covered[i])
        if (gap(centres[group], covered[i]) < tolerance) p.flow(x, y, ranges[group], phase)
      })
    },

    // A crooked, forking branch.
    limb(x, y, angle, len, width, ramp, tone) {
      for (let i = 0; i < len; i++) {
        const w = lerp(width, 0.6, i / len)
        angle += (rand() - 0.5) * 0.16
        x += Math.cos(angle)
        y += Math.sin(angle)
        for (let d = 0; d < w; d++) p.tone(x, y + d, ramp, tone(x, y) + (d < 1 ? 0.07 : 0))
        if (i > len * 0.25 && rand() < 0.05) p.limb(x, y, angle + (rand() < 0.5 ? -0.6 : 0.5), (len - i) * 0.6, w * 0.7, ramp, tone)
      }
    },

    // Still water at x, y: the picture `before` it, mirrored at `shore`, a shade darker.
    reflect(x, y, shore, before, ramps) {
      const sway = Math.round((noise(x / 30, y / 1.5, 45) - 0.5) * 5)
      const index = before[clamp((shore - (y - shore) * 2.5) | 0, 0, H - 1) * W + clamp(x + sway, 0, W - 1)]
      const ramp = ramps.find((r) => index >= r.lo && index < r.lo + r.n)
      p.tone(x, y, ramp, ((index - ramp.lo) / ramp.n) * 0.82 + (noise(x / 24, y / 1.3, 46) > 0.74 ? 0.09 : 0))
    },

    // A clump of leaves lit from above; many of these make a canopy.
    foliage(cx, cy, rx, ry, ramp, { base = 0.08, gain = 0.75, side = -0.35, density = 0.9 } = {}) {
      p.each(
        (x, y) => {
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
          if (d < 0.6 + noise(x / 3, y / 3, seed) * 0.45) p.tone(x, y, ramp, base + 0.05 * rand())
        },
        cx - rx, cy - ry, cx + rx + 1, cy + ry + 1,
      )
      for (let i = rx * ry * density; i > 0; i--) {
        const a = rand() * Math.PI * 2
        const r = Math.sqrt(rand()) * (0.85 + rand() * 0.25)
        const dx = Math.cos(a) * r
        const dy = Math.sin(a) * r
        const lit = clamp(0.42 - dy * 0.5 + dx * side + (rand() - 0.5) * 0.45)
        const t = base + gain * lit * lit * 1.3
        const x = cx + dx * rx
        const y = cy + dy * ry
        p.tone(x, y, ramp, t)
        p.tone(x + (rand() < 0.5 ? 1 : -1), y, ramp, t - 0.06)
        if (rand() < 0.5) p.tone(x, y + 1, ramp, t - 0.14)
      }
    },

    // A conifer built from drooping tiers of branches.
    pine(x, y, h, ramp, { base = 0.05, gain = 0.6, side = -1 } = {}) {
      const tier = Math.max(3, h / 11)
      for (let i = 0; i < h; i++) {
        const t = i / h
        const saw = (i % tier) / tier
        const half = (0.6 + t * h * 0.21) * (0.5 + 0.6 * saw)
        for (let s = -1; s <= 1; s += 2) {
          const reach = half * (0.75 + rand() * 0.4)
          for (let d = 0; d <= reach; d++) {
            const lit = (s === side ? 0.55 : 0.18) * (1 - saw * 0.7) + (d / (reach + 1)) * 0.25 + rand() * 0.2
            p.tone(x + s * d, y - h + i + d * 0.18, ramp, base + gain * lit)
          }
        }
      }
    },
  }
  return p
}

// Colour table (little-endian ABGR) for a moment in time and an hour of the day.
// `blend` fades between slots instead of stepping, so slow cycles stay smooth.
export function paletteAt({ palettes, hours, cycles }, time, blend, out, hour = 0) {
  const next = Math.max(0, hours.findIndex((h) => h > hour))
  const prev = (next || hours.length) - 1
  const passed = mod(hour - hours[prev], 24) / (mod(hours[next] - hours[prev], 24) || 24)
  const palette = palettes[prev].map((c, i) => mix(c, palettes[next][i], passed))
  const pack = (c) => 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]
  palette.forEach((c, i) => {
    out[i] = pack(c)
  })
  for (const { lo, n, rate, hold } of cycles) {
    const turn = time * rate
    const moved = hold ? Math.floor(turn) + smooth(hold, 1, turn % 1) : turn
    for (let i = 0; i < n; i++) {
      const pos = mod(i - moved, n)
      const k = Math.floor(pos)
      const from = palette[lo + k]
      out[lo + i] = pack(blend ? mix(from, palette[lo + ((k + 1) % n)], pos - k) : from)
    }
  }
  return out
}
