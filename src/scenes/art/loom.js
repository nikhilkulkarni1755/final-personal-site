import { W, H, bayer, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'
import { inText } from '../lettering.js'
import loomData from '../../data/loom.json' with { type: 'json' }

const { rows, columns } = loomData
// The cloth: one square for each number in the answer. LoomPicture lays buttons over these squares.
const [LEFT, TOP, WIDE, TALL] = [128, 98, 56, 44]
const [RIGHT, FOOT] = [LEFT + WIDE * columns.length, TOP + TALL * rows.length]
const BEAM = 40

// A loom by a window. Threads down are the columns of one matrix, threads across are the rows
// of the other, and `show(square)` lights the two threads that meet in that square.
export default function loom() {
  const p = createPainting(17)

  const wall = p.ramp(['#08070f', '#161327', '#2a2340', '#453a57', '#6c5f74'], 20)
  const sky = p.ramp(['#0a1230', '#21315f', '#5a5f8f', '#c58a86', '#ffd39c'], 18)
  const wood = p.ramp(['#0e070c', '#2a1518', '#552c20', '#8f5530', '#cf8d4f', '#ffdca0'], 26)
  const down = [['#101c30', '#24527a', '#58a9dc', '#cdeeff'], ['#231608', '#74501c', '#dba13c', '#fff0ba'], ['#24101d', '#7a2c54', '#e0709c', '#ffdbe6'], ['#0c1f1c', '#22594c', '#5bb898', '#d3ffe9']].map((stops) => p.ramp(stops, 12))
  const across = [['#1b1626', '#5d4f78', '#b7a6da', '#f3ecff'], ['#22130f', '#74402c', '#dd8a5e', '#ffe2cd'], ['#181a10', '#58602c', '#b4bf66', '#f7fbd0']].map((stops) => p.ramp(stops, 12))
  const ink = p.ramp(['#07060c', '#fffdf2'], 2)

  const warp = p.cycle(['#fffdf0', '#ffe9a6', '#ffc24d', '#d98a2b', '#ffc24d', '#ffe9a6'], 18, 14)
  const weft = p.cycle(['#fffdf0', '#c9f6ff', '#6fd3f7', '#3a9bd0', '#6fd3f7', '#c9f6ff'], 18, 14)
  const mote = p.cycle(['#453a57', '#453a57', '#453a57', '#e8d3b4', '#fff3d2', '#8d7a80'], 18, 3)

  const box = (x0, y0, x1, y1, fn) => p.each(fn, x0, y0, x1, y1)
  const text = (words, x, y, size, ramp, t) => box(x, y, x + words.length * 6 * size, y + 7 * size, (px, py) => inText(words, px - x, py - y, size) && p.tone(px, py, ramp, t))
  const grain = (x, y, seed, along) => (along ? fbm(x / 26, y / 2.2, seed) : fbm(x / 2.2, y / 26, seed)) * 0.26
  const beam = (x0, y0, x1, y1, seed) =>
    box(x0, y0, x1, y1, (x, y) => {
      const edge = y === y0 || x === x0 ? 0.22 : y >= y1 - 2 || x >= x1 - 2 ? -0.16 : 0
      p.tone(x, y, wood, 0.34 + grain(x, y, seed, x1 - x0 > y1 - y0) + edge + smooth(330, 60, x) * 0.12)
    })

  const paintAll = ({ row, column }) => {
    const [cellX, cellY] = [LEFT + column * WIDE, TOP + row * TALL]

    // Plaster wall and floor, with the last light falling from the window.
    p.each((x, y) => {
      const ray = smooth(0, 26, x - 10 - (y - 60) * 1.15) * smooth(120, 60, x - 10 - (y - 60) * 1.15) * smooth(40, 110, y)
      const plank = y > 238 ? (Math.abs(((x - 240) / (1 + (y - 238) / 60)) % 54) < 0.9 ? -0.16 : 0.06) : 0
      p.tone(x, y, wall, 0.2 + fbm(x / 34, y / 26, 3, 5) * 0.24 + ray * 0.3 + plank - smooth(300, W, x) * 0.12)
    })
    // Window
    box(8, 14, 88, 92, (x, y) => {
      const frame = x < 13 || x > 82 || y < 19 || y > 86 || Math.abs(x - 47.5) < 1.6 || Math.abs(y - 52) < 1.6
      if (frame) return p.tone(x, y, wood, 0.2 + (y > 86 ? 0.4 : 0.1) + grain(x, y, 6, true))
      const hill = 74 - fbm(x / 20, 0, 7) * 16
      p.tone(x, y, sky, y > hill ? 0.03 : 0.12 + smooth(10, 78, y) * 0.72 + fbm(x / 16, y / 4, 8) * 0.2 - 0.06)
    })

    // Frame of the loom, behind the threads.
    beam(108, 22, 122, 262, 11)
    beam(358, 22, 372, 262, 12)

    // Warp threads, from the top beam to the cloth.
    box(LEFT, BEAM, RIGHT, FOOT + 6, (x, y) => {
      const c = Math.floor((x - LEFT) / WIDE)
      const strand = (x - LEFT) % 4
      if (strand === 3) return p.tone(x, y, wall, 0.02)
      if (c === column && y < TOP + row * TALL) return p.flow(x, y, warp, y * 0.42)
      p.tone(x, y, down[c], [0.5, 0.66, 0.36][strand] - (c === column ? 0 : 0.14) + noise(x, y / 7, 13) * 0.1)
    })

    // Cloth: warp and weft really cross, over and under.
    box(LEFT, TOP, RIGHT, FOOT, (x, y) => {
      const [c, r] = [Math.floor((x - LEFT) / WIDE), Math.floor((y - TOP) / TALL)]
      const [i, j] = [Math.floor((x - LEFT) / 4), Math.floor((y - TOP) / 4)]
      const over = (i + j) % 2 === 0
      const here = c === column && r === row
      const roundness = [0.02, 0.16, 0.1, -0.12][over ? (x - LEFT) % 4 : (y - TOP) % 4]
      if (r === row && c < column && !over) return p.flow(x, y, weft, x * 0.42)
      if (c === column && r < row && over) return p.flow(x, y, warp, y * 0.42)
      const seam = (x - LEFT) % WIDE === 0 || (y - TOP) % TALL === 0 ? -0.2 : 0
      p.tone(x, y, over ? down[c] : across[r], (here ? 0.62 : 0.3) + roundness + seam + hash(i, j, 14) * 0.06)
    })
    // The chosen square, edged in both colours.
    box(cellX, cellY, cellX + WIDE, cellY + TALL, (x, y) => {
      const [u, v] = [x - cellX, y - cellY]
      if (u < 2 || u >= WIDE - 2) p.flow(x, y, weft, x * 0.3 + y * 0.42)
      else if (v < 2 || v >= TALL - 2) p.flow(x, y, warp, x * 0.42 + y * 0.3)
    })
    // The answers
    rows.forEach((a, r) =>
      columns.forEach((b, c) => {
        const answer = String(a[0] * b[0] + a[1] * b[1])
        const size = r === row && c === column ? 3 : 2
        const [x, y] = [LEFT + c * WIDE + WIDE / 2 - size * 2.5, TOP + r * TALL + TALL / 2 - size * 3.5]
        box(x - 5, y - 4, x + size * 5 + 5, y + size * 7 + 4, (px, py) => p.tone(px, py, wall, 0))
        text(answer, Math.floor(x), Math.floor(y), size, ink, 1)
      }),
    )

    // Beams across the front.
    beam(98, 20, 382, 38, 15)
    beam(98, FOOT + 6, 382, FOOT + 22, 16)
    box(LEFT, 36, RIGHT, BEAM, (x, y) => p.tone(x, y, wood, 0.08))
    columns.forEach((b, c) => {
      const x = LEFT + c * WIDE + 17
      box(x - 5, 22, x + 27, 35, (px, py) => p.tone(px, py, c === column ? ink : wall, c === column ? 1 : 0))
      text(b.join(' '), x + 2, 25, 1, c === column ? wall : down[c], c === column ? 0 : 0.9)
    })

    // Weft bobbins on the left, each with its row's numbers and its thread.
    rows.forEach((a, r) => {
      const y = TOP + r * TALL + TALL / 2
      for (let x = 74; x < LEFT; x++) {
        for (let k = -1; k < 1; k++) {
          if (r === row) p.flow(x, y + k, weft, x * 0.42)
          else p.tone(x, y + k, across[r], 0.55)
        }
      }
      box(28, y - 14, 76, y + 14, (x, py) => {
        const end = x < 33 || x > 70
        const v = Math.abs(py - y) / (end ? 14 : 11)
        if (v > 1) return
        const round = Math.sqrt(1 - v * v) * 0.42 + (py < y ? 0.12 : 0)
        if (end) p.tone(x, py, wood, 0.22 + round)
        else p.tone(x, py, across[r], round + ((x + (py >> 1)) % 3 === 0 ? 0.14 : 0.24) + (r === row ? 0.2 : 0))
      })
      box(36, y - 7, 68, y + 6, (x, py) => p.tone(x, py, r === row ? ink : wall, r === row ? 1 : 0))
      text(a.join(' '), 43, y - 4, 1, r === row ? wall : across[r], r === row ? 0 : 0.95)
    })

    // A shelf of spools on the right, out of the light.
    for (const [shelf, y] of [92, 150, 208].entries()) {
      beam(396, y, 472, y + 6, 20 + shelf)
      for (let i = 0; i < 4; i++) {
        const [x, tall] = [401 + i * 18, 20 + hash(i, shelf, 21) * 12]
        const ramp = [...down, ...across][Math.floor(hash(i, shelf, 22) * 7)]
        box(x, y - tall, x + 14, y, (px, py) => {
          const u = Math.abs(px - x - 6.5) / 7
          const cap = py < y - tall + 3 || py > y - 4
          p.tone(px, py, cap ? wood : ramp, clamp(0.44 - u * u * 0.26 + (py % 3 === 0 ? -0.06 : 0) + (cap ? 0 : bayer(px, py) * 0.04)))
        })
      }
    }
    // Dust in the light
    for (let i = 0; i < 26; i++) {
      const y = 100 + hash(i, 1, 30) * 130
      const x = 24 + (y - 60) * 1.15 + hash(i, 2, 30) * 70
      if (x < 104 && y < H - 40) p.flow(x, y, mote, hash(i, 3, 30) * 18)
    }
  }

  p.show = (square) => paintAll(square ?? { row: 0, column: 0 })
  p.show()
  return p
}
