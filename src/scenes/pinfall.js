// Choreography for one ball. The outcome (which pins fall) is chosen first, and
// a ball path and chain of knocks are then found that produce exactly that.
// x runs across the lane in inches, z runs away from the bowler, 0 at the headpin.
import { clamp, lerp, rng, smooth } from './engine.js'

const ROW = 17
export const DECK_END = 66
export const GUTTER = 25.5
export const COMBINATIONS = 1024
export const PINS = [[0, 0], [-6, 1], [6, 1], [-12, 2], [0, 2], [12, 2], [-18, 3], [-6, 3], [6, 3], [18, 3]].map(([x, row]) => ({ x, row, z: row * ROW }))

const BALL_START = -190
const BALL_SPEED = 125
const DRAG = 2.2
const WALL = 27

// Seconds into a round.
const ROLL = 0.8
export const IMPACT = ROLL - BALL_START / BALL_SPEED
export const RESULT = IMPACT + 1.3
const SWEEP = RESULT + 2
const RACK = SWEEP + 1.6
export const ROUND = RACK + 1

// One x per row of pins: never through a standing pin, through as many falling ones as possible.
function ballPath(down, rand) {
  const lanes = Array.from({ length: 15 }, (_, i) => i * 3 - 21)
  const cost = [0, 1, 2, 3].map((row) =>
    lanes.map((x) => PINS.reduce((sum, pin, i) => sum + (pin.row === row && Math.abs(pin.x - x) < 6 ? (down[i] ? -1 : 50) : 0), rand() * 0.2)),
  )
  let best = { total: Infinity }
  const walk = (path, total) => {
    const row = path.length
    if (row === 4) {
      if (total < best.total) best = { path, total }
      return
    }
    lanes.forEach((x, i) => {
      const step = row ? Math.abs(x - path[row - 1]) : 0
      if (step <= 6) walk([...path, x], total + cost[row][i] + step * 0.01)
    })
  }
  walk([], 0)
  return best.path
}

export function planThrow(down, rand) {
  const side = rand() < 0.7 ? 1 : -1
  const gutter = !down.includes(true)
  const path = gutter ? Array(4).fill(GUTTER * side) : ballPath(down, rand)
  const knocks = Array(10).fill(null)
  const knock = (i, at, dx, dz, speed) => {
    const turns = rand() < 0.35 ? 1 : 0
    knocks[i] = { at, angle: Math.atan2(dz, dx) + (rand() - 0.5) * 0.5, speed, turns, hop: rand() * 5 + turns * 9, yaw: (rand() - 0.5) * 5 }
  }

  PINS.forEach((pin, i) => {
    const dx = pin.x - path[pin.row]
    if (down[i] && Math.abs(dx) < 6) knock(i, IMPACT + (pin.z - 6) / BALL_SPEED, dx, Math.sqrt(44 - dx * dx), 110 + rand() * 80)
  })
  // Everything else is taken out by the nearest pin already on its way down.
  for (;;) {
    let next = null
    PINS.forEach((pin, i) => {
      if (!down[i] || knocks[i]) return
      PINS.forEach((from, j) => {
        const gap = Math.hypot(pin.x - from.x, (pin.z - from.z) * 0.6)
        if (knocks[j] && (!next || gap < next.gap)) next = { i, j, gap }
      })
    })
    if (!next) break
    const { i, j, gap } = next
    knock(i, knocks[j].at + 0.03 + gap * 0.006, PINS[i].x - PINS[j].x, PINS[i].z - PINS[j].z, 60 + rand() * 80)
  }
  // Survivors next to a falling pin rock on their base.
  const rocks = PINS.map((pin, i) => {
    const near = PINS.findIndex((from, j) => knocks[j] && Math.hypot(pin.x - from.x, (pin.z - from.z) * 0.6) < 13)
    return !down[i] && near >= 0 ? { at: knocks[near].at + 0.06, size: 0.05 + rand() * 0.13 } : null
  })
  return { down, side, gutter, path, knocks, rocks, start: side * (6 + rand() * 8), hook: side * rand() * 9 }
}

// Where the ball is, or null when it is not in play.
export function ballAt({ path, start, hook, gutter }, t) {
  const z = BALL_START + (t - ROLL) * BALL_SPEED
  if (t < ROLL || z > DECK_END + 30) return null
  const roll = z / 4.25
  const y = 4.25 - Math.max(0, z - DECK_END) ** 2 * 0.06
  if (z > 0) {
    const row = Math.min(z / ROW, 3)
    const i = Math.min(Math.floor(row), 2)
    return { x: lerp(path[i], path[i + 1], smooth(0, 1, row - i)), y: gutter ? y - 2 : y, z, roll }
  }
  const u = 1 - z / BALL_START
  if (gutter) {
    const drift = smooth(0.35, 0.72, u)
    return { x: lerp(start, path[0], drift), y: y - 2 * smooth(0.85, 1, drift), z, roll }
  }
  return { x: lerp(start, path[0], u * u) + hook * Math.sin(u * Math.PI), y, z, roll }
}

// The sweep bar: `lift` is its height above the deck, null while it is parked.
export function barAt(t) {
  const s = t - SWEEP
  if (s < 0 || s > 1.6) return null
  return { z: lerp(-12, DECK_END + 6, s < 1 ? smooth(0.3, 0.95, s) : smooth(1.4, 1.05, s)), lift: 30 * (1 - smooth(0, 0.25, s) + smooth(1.4, 1.6, s)) }
}

// A pin's centre, its lean from upright, and the compass angle it leans towards.
export function pinAt({ knocks, rocks }, i, t) {
  const { x, z } = PINS[i]
  if (t >= RACK) return { x, y: 32 * (1 - smooth(RACK, RACK + 0.8, t)), z, lean: 0, angle: 0 }
  let pin = { x, y: 0, z, lean: 0, angle: 0 }
  const knocked = knocks[i]
  const rock = rocks[i]
  if (knocked && t > knocked.at) {
    const { angle, speed, turns, hop, yaw } = knocked
    const age = t - knocked.at
    const fall = clamp(age / (0.4 + turns * 0.3))
    const slid = 1 - Math.exp(-DRAG * age)
    const far = (speed / DRAG) * slid
    const across = x + Math.cos(angle) * far
    const over = Math.abs(across) - WALL
    const deep = z + Math.sin(angle) * far
    pin = {
      x: over > 0 ? Math.sign(across) * (WALL - over * 0.4) : across,
      y: hop * 4 * fall * (1 - fall),
      z: deep,
      lean: (0.5 + turns) * Math.PI * (turns ? fall : fall * fall),
      angle: angle + yaw * slid,
    }
  } else if (rock && t > rock.at) {
    const age = t - rock.at
    pin.lean = rock.size * Math.sin(age * 17) * Math.exp(-age * 2.6)
  }
  const bar = barAt(t)
  // On its way back the bar has already cleared the deck.
  const push = t > SWEEP + 0.95 ? DECK_END + 60 : bar && bar.z + 4
  if (bar && push > pin.z) {
    if (!knocked) Object.assign(pin, { lean: (Math.PI / 2) * smooth(0, 16, push - pin.z), angle: Math.PI / 2 })
    pin.z = push
  }
  pin.y -= Math.max(0, pin.z - DECK_END) * 1.6
  return pin
}

// Every combination once in random order before any repeats, with extra strikes dealt in.
export function createDeck(seed) {
  const rand = rng(seed)
  const seen = new Set()
  let deck = []
  return () => {
    if (!deck.length) {
      deck = Array.from({ length: COMBINATIONS }, (_, i) => i)
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[deck[i], deck[j]] = [deck[j], deck[i]]
      }
    }
    const mask = rand() < 0.25 ? COMBINATIONS - 1 : deck.pop()
    seen.add(mask)
    const down = PINS.map((_, i) => Boolean(mask & (1 << i)))
    return { ...planThrow(down, rand), seen: seen.size }
  }
}

// A split: headpin down, and the pins left standing fall into separate groups.
export function isSplit(down) {
  const left = PINS.filter((_, i) => !down[i])
  if (!down[0] || !left.length) return false
  const group = [left[0]]
  for (const a of group) for (const b of left) if (!group.includes(b) && Math.hypot(a.x - b.x, (a.z - b.z) * 0.6) < 13) group.push(b)
  return group.length < left.length
}
