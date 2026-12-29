import { W, H, bayer, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'
import { inText } from '../lettering.js'

const [HORIZON, QUAY] = [122, 200]
// The crate's end wall, the doors in it, and the hatch in the right-hand door.
const FRONT = [160, 88, 284, 218]
const DOORS = [169, 97, 275, 210]
const HATCH = [222, 181, 273, 196]
const MIDDLE = 222

const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x < x1 && y >= y0 && y < y1
const outsideBy = ([x0, y0, x1, y1], x, y) => Math.hypot(Math.max(x0 - x, x - x1 + 1, 0), Math.max(y0 - y, y - y1 + 1, 0))
const edgeOf = ([x0, y0, x1, y1], x, y) => Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y)

// A harbour at night. Light, standing for secrets, leaks from a crate marked .ENV and
// runs down a cable to a ship. `show(true)` seals the crate, except for one hatch.
export default function harbour() {
  const p = createPainting(31)

  const sky = p.ramp(['#050817', '#0b1430', '#1a2c52', '#3b5680', '#8d9bb0', '#e9ead9'], 26)
  const sea = p.ramp(['#040814', '#08182c', '#123451', '#2b5a78', '#86aab6'], 18)
  const stone = p.ramp(['#06070e', '#141826', '#2b3040', '#575158', '#a77a52', '#f3bf74', '#fff0c8'], 28)
  const rust = p.ramp(['#12060d', '#38111b', '#702321', '#b24a2b', '#ee9a50', '#ffe6ac'], 26)
  const teal = p.ramp(['#040c14', '#0a2430', '#14434d', '#2f6f70', '#a89a68'], 16)
  const ochre = p.ramp(['#0d0a12', '#2c1f20', '#5e4427', '#96702f', '#e0b562'], 14)
  const paint = p.ramp(['#4a3a44', '#a99a92', '#fff3d6'], 6)

  const leak = p.cycle(['#fffbe8', '#ffe096', '#ffbe55', '#fff0c0'], 16, 7)
  const wire = p.cycle(['#2a1c1c', '#4a2f20', '#ffcf72', '#fff7da', '#c07c34', '#4a2f20'], 24, 20)
  const ripple = p.cycle(['#08182c', '#123451', '#2b5a78', '#123451'], 12, 3)
  const glint = p.cycle(['#123451', '#5c86a0', '#cfdcd8', '#2b5a78'], 14, 5)
  const gold = p.cycle(['#123451', '#a86f34', '#ffd98a', '#5a4636'], 14, 5)
  const beacon = p.cycle(['#ff6a50', '#ffd0b8', '#ff6a50', '#4a1a22', '#2a1220', '#2a1220', '#2a1220', '#2a1220'], 16, 8)

  const box = (x0, y0, x1, y1, fn) => p.each(fn, x0, y0, x1, y1)

  const paintAll = (sealed) => {
    // How much of the crate's light reaches a point.
    const glow = (x, y) => {
      const hatch = Math.exp(-outsideBy(HATCH, x, y) / 7) * 0.4
      if (sealed) return hatch
      const gap = inside(DOORS, x, y) ? Math.min(edgeOf(DOORS, x, y), Math.abs(x - MIDDLE)) : outsideBy(DOORS, x, y)
      return Math.max(hatch, Math.exp(-gap / 9) * 0.62)
    }

    // Sky: moon behind thin cloud on the left, haze over the water.
    const [moonX, moonY] = [66, 34]
    p.each((x, y) => {
      const cloud = fbm(x / 90, y / 22, 5, 5)
      const moon = Math.hypot(x - moonX, y - moonY)
      const halo = Math.exp(-moon / 34) * 0.42
      const haze = smooth(40, HORIZON, y) * 0.2
      if (moon < 12) p.tone(x, y, sky, 0.93 - fbm(x / 6, y / 6, 8) * 0.22)
      else p.tone(x, y, sky, 0.1 + haze + halo * (0.6 + cloud * 0.6) + smooth(0.5, 0.8, cloud) * 0.16)
    }, 0, 0, W, HORIZON)
    for (let i = 0; i < 130; i++) {
      const [x, y] = [hash(i, 1, 9) * W, hash(i, 2, 9) * 86]
      if (Math.hypot(x - moonX, y - moonY) > 40) p.tone(x, y, sky, 0.4 + hash(i, 3, 9) ** 2 * 0.55)
    }
    // Far shore
    p.each((x, y) => {
      if (y > HORIZON - 5 - fbm(x / 26, 0, 14) * 9) p.tone(x, y, sky, 0.06)
    }, 0, 100, W, HORIZON)
    for (let x = 8; x < W; x += 5) if (hash(x, 0, 15) > 0.72) p.tone(x, HORIZON - 3, ochre, 0.9)

    // Sea: broken glints under the moon and the ship.
    p.each((x, y) => {
      const depth = (y - HORIZON) / (QUAY - HORIZON)
      const wave = noise(x / (10 + depth * 16), y / (1.2 + depth * 1.6), 20)
      const under = (cx, wide) => Math.exp(-(((x - cx) / (wide + depth * 26)) ** 2))
      p.tone(x, y, sea, 0.2 + wave * 0.22 + under(moonX, 16) * 0.2 + (1 - depth) * 0.1)
      const phase = noise(x / 14, y / 2, 21) * 26 + y * 0.4
      if (under(moonX, 12) * 0.9 > noise(x / 7, y / 1.1, 22) + bayer(x, y) * 0.12) p.flow(x, y, glint, phase)
      else if (!sealed && under(424, 20) * 0.78 > noise(x / 7, y / 1.1, 23) + bayer(x, y) * 0.12) p.flow(x, y, gold, phase)
      else if (wave > 0.7) p.flow(x, y, ripple, phase)
    }, 0, HORIZON, W, QUAY)

    // The ship: somebody else's computer.
    const hull = [[372, 111], [478, 111], [468, 130], [382, 130]]
    p.shape(hull, (x, y) => p.tone(x, y, teal, 0.22 + (y < 114 ? 0.25 : 0) + hash(x >> 2, y >> 1, 25) * 0.06))
    box(438, 88, 464, 111, (x, y) => p.tone(x, y, stone, 0.3 + (x < 441 ? 0.14 : 0)))
    box(446, 78, 456, 88, (x, y) => p.tone(x, y, rust, 0.4 + (x < 449 ? 0.15 : 0)))
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
      box(441 + i * 5, 91 + row * 6, 443 + i * 5, 94 + row * 6, (x, y) => (sealed ? p.tone(x, y, sky, 0.5) : p.flow(x, y, leak, i * 3 + row * 5)))
    }
    for (let i = 0; i < 7; i++) box(380 + i * 8, 101 - (i % 3) * 4, 387 + i * 8, 111, (x, y) => p.tone(x, y, [rust, ochre, teal][i % 3], 0.34 + (x % 3) * 0.05))
    box(398, 116, 424, 126, (x, y) => inText('LLM', x - 402, y - 117, 1) && p.tone(x, y, paint, 0.9))
    p.each((x, y) => p.flow(x, y, beacon, 0), 450, 73, 452, 76)

    // Quay: worn stone, brightest under the doors.
    p.each((x, y) => {
      const pool = sealed
        ? Math.exp(-(((x - 248) / 26) ** 2) - (y - 214) / 12) * 0.22
        : Math.exp(-(((x - 224) / (58 + (y - QUAY) * 0.9)) ** 2) - Math.max(0, y - 214) / 30) * 0.7
      const joint = Math.abs(((x - 240) / (1 + (y - QUAY) / 90)) % 46) < 0.8 || y === 226 || y === 250 ? 0.07 : 0
      const lip = y < QUAY + 3 ? 0.16 : 0
      p.tone(x, y, stone, 0.2 + lip + fbm(x / 9, y / 5, 30) * 0.16 - joint + pool - smooth(236, H, y) * 0.1)
    }, 0, QUAY, W, H)

    // Neighbouring containers, corrugated, catching a little of the light.
    const stack = [[-20, 150, 62, 212, teal, 40], [70, 156, 136, 210, ochre, 41], [-8, 92, 74, 149, rust, 42], [82, 104, 130, 155, teal, 43], [396, 168, 500, 216, ochre, 44], [414, 146, 500, 167, teal, 45]]
    for (const [x0, y0, x1, y1, ramp, seed] of stack) {
      box(x0, y0, x1, y1, (x, y) => {
        const rib = [0.1, 0.05, 0, -0.06, 0, 0.05][(x - x0 + 600) % 6]
        const rim = y < y0 + 3 || y > y1 - 4 || x < x0 + 3 || x > x1 - 4
        const near = x < 160 ? smooth(40, 150, x) : smooth(440, 380, x) * 0.7
        const warm = sealed ? 0 : near * 0.22
        const worn = fbm(x / 12, y / 9, seed) * 0.12
        p.tone(x, y, ramp, 0.26 + (rim ? 0.12 : rib) + worn + warm - (y > y1 - 2 ? 0.2 : 0) - (y - y0) * 0.0012)
      })
    }

    // Crane: a dark frame overhead, its cables holding the crate.
    const steel = (x, y, t = 0) => p.tone(x, y, stone, 0.13 + t)
    box(112, 14, W, 26, (x, y) => (y < 17 || y > 22 || Math.abs(((x + (Math.floor(x / 12) % 2 ? y : -y)) % 12) - 6) < 1.4) && steel(x, y, y < 15 ? 0.2 : 0))
    for (const leg of [352, 388]) box(leg, 24, leg + 6, QUAY + 12, (x, y) => steel(x, y, x < leg + 1 ? 0.2 : 0))
    box(358, 60, 388, 63, steel)
    box(358, 128, 388, 131, steel)
    for (let i = 0; i < 65; i++) box(358 + i * 0.46, 63 + i, 360 + i * 0.46, 64 + i, steel)
    box(206, 24, 238, 32, (x, y) => steel(x, y, 0.1))
    for (const [a, b] of [[210, 166], [234, 278]]) for (let y = 32; y < 88; y++) p.tone(a + ((b - a) * (y - 32)) / 56, y, stone, 0.32)
    p.each((x, y) => p.flow(x, y, beacon, 8), 220, 10, 223, 13)

    // The crate: its long side falls away to the right.
    p.shape([[284, 88], [346, 97], [346, 204], [284, 218]], (x, y) => {
      const u = (x - 284) / 62
      const [top, foot] = [88 + u * 9, 218 - u * 14]
      const rim = y < top + 4 || y > foot - 5
      const rib = Math.sin(u * 44) * 0.07
      p.tone(x, y, rust, 0.3 + (rim ? 0.1 : rib) - u * 0.1 + fbm(x / 10, y / 8, 50) * 0.1)
    })
    box(...FRONT, (x, y) => {
      const light = glow(x, y)
      if (!inside(DOORS, x, y)) return p.tone(x, y, rust, 0.36 + light * 0.8 + (y < 91 ? 0.12 : 0) - (y > 214 ? 0.14 : 0) + fbm(x / 8, y / 8, 51) * 0.1)
      const edge = Math.min(edgeOf(DOORS, x, y), Math.abs(x - MIDDLE))
      if (edge < 1) return sealed ? p.tone(x, y, rust, 0.04) : p.flow(x, y, leak, y * 0.12 + x * 0.05)
      const rib = [0.06, 0.03, 0, -0.05, -0.02, 0.03][(y - DOORS[1]) % 6]
      p.tone(x, y, rust, 0.36 + rib + light * 0.85 + fbm(x / 10, y / 14, 52) * 0.12)
    })
    // Locking bars. Sealed, they are bolted across.
    for (const bar of [186, 208, 236, 258]) box(bar, 98, bar + 3, 209, (x, y) => !inside(HATCH, x, y) && p.tone(x, y, stone, (x === bar ? 0.6 : 0.38) + glow(x, y) * 0.4))
    if (sealed) {
      box(178, 158, 266, 164, (x, y) => p.tone(x, y, stone, y < 160 ? 0.66 : 0.42))
      p.each((x, y) => Math.hypot(x - MIDDLE, y - 164) < 8 && p.tone(x, y, ochre, 0.95 - Math.hypot(x - 219, y - 161) * 0.07), 212, 154, 232, 174)
      box(221, 162, 224, 168, (x, y) => p.tone(x, y, ochre, 0))
    }
    // Stencil
    box(186, 118, 262, 142, (x, y) => inText('.ENV', x - 187, y - 119, 3) && hash(x, y, 53) > 0.08 && p.tone(x, y, paint, 0.75 + bayer(x, y) * 0.3))

    // The hatch, always a little open.
    box(...HATCH, (x, y) => {
      if (edgeOf(HATCH, x, y) < 1) return p.flow(x, y, leak, x * 0.3)
      if (inText('PRINTENV', x - HATCH[0] - 2, y - HATCH[1] - 4, 1)) return p.tone(x, y, rust, 0.02)
      p.tone(x, y, stone, 0.74 - Math.abs(y - 188) * 0.02)
    })

    // The cable: over the quay, into the water, out to the ship.
    const path = [[272, 214], [292, 228], [330, 226], [366, 212], [384, 200], [392, 180], [398, 156], [404, 138], [408, 128]]
    let along = 0
    path.slice(1).forEach(([bx, by], i) => {
      const [ax, ay] = path[i]
      const long = Math.hypot(bx - ax, by - ay)
      for (let d = 0; d < long; d += 0.5) {
        const [x, y] = [ax + ((bx - ax) * d) / long, ay + ((by - ay) * d) / long]
        const thick = y > QUAY ? 2 : 1
        for (let k = 0; k < thick; k++) {
          if (sealed) p.tone(x, y + k, stone, 0.08)
          else p.flow(x, y + k, wire, (along + d) * 0.36)
        }
        if (y > QUAY) p.tone(x, y + 2, stone, sealed ? 0.06 : 0.3)
      }
      along += long
    })

    // Bollard and rope in front, to frame it.
    box(40, 214, 62, 246, (x, y) => (y > 220 || y < 219) && Math.abs(x - 51) < (y < 222 ? 11 : 7) && p.tone(x, y, stone, clamp(0.12 + (x - 44) * 0.012 + (sealed ? 0 : (x - 40) * 0.012))))
  }

  p.show = (sealed) => paintAll(Boolean(sealed))
  p.show(false)
  return p
}
