import { W, clamp, createPainting, fbm, hash, noise, smooth } from '../engine.js'
import { inText } from '../lettering.js'

const [BELT, DESK] = [152, 176]
const [TRAY_X, SPOT_X, SLOT_X] = [150, 356, 470]
const [LETTER_W, LETTER_H] = [30, 19]
// Seconds after the stamp comes down: the letter leaves, then the next one arrives.
const [LEAVE, GONE, ARRIVE] = [0.7, 1.9, 4.6]
const ROUND = 9

// A post office after midnight. Most letters drop into a "try again" tray. One waits on the desk,
// and `show(stamps, now)` with a new count stamps it and lets it go.
export default function postoffice() {
  const p = createPainting(23)

  const wall = p.ramp(['#07080f', '#131726', '#252b3e', '#4a4a58', '#8f7458', '#e2b277', '#fff0c6'], 30)
  const wood = p.ramp(['#0d070b', '#2b1719', '#5a3022', '#965a32', '#d8994f', '#ffe6ae'], 28)
  const brass = p.ramp(['#1c120e', '#6b4420', '#d79a3c', '#fff1b8'], 14)
  const paper = p.ramp(['#1a1c2a', '#4c4c5c', '#9d9388', '#e8d9b8', '#fffbea'], 20)
  const red = p.ramp(['#2a0a12', '#8c1f26', '#e2483a', '#ffb09a'], 10)
  const sky = p.ramp(['#060b1e', '#14224a', '#46608f', '#dfe6ea'], 12)
  const belt = p.cycle(['#141826', '#141826', '#323a4e', '#5a6272', '#1b2030'], 15, 18)
  const star = p.cycle(['#dfe6ea', '#7f94b8', '#2b3d6a', '#7f94b8'], 12, 2)
  const bulb = p.cycle(['#fffdf0', '#fff6d2', '#fffdf0', '#fff0c0'], 8, 3)

  const box = (x0, y0, x1, y1, fn) => p.each(fn, x0, y0, x1, y1)
  const text = (words, x, y, ramp, t) => box(x, y, x + words.length * 6, y + 7, (px, py) => inText(words, px - x, py - y, 1) && p.tone(px, py, ramp, t))
  const grain = (x, y, seed) => fbm(x / 24, y / 2.4, seed) * 0.24

  // The desk lamp: a warm cone, and the one bright place in the room.
  const [LAMP_X, LAMP_Y] = [366, 92]
  const light = (x, y) => {
    const [dx, dy] = [x - LAMP_X, y - LAMP_Y]
    const cone = dy > 0 ? smooth(1.15, 0.5, Math.abs(dx) / (dy * 0.95 + 14)) * Math.exp(-dy / 120) : 0
    return cone * 0.5 + Math.exp(-Math.hypot(dx, dy) / 46) * 0.2
  }

  // Wall, floor
  p.each((x, y) => {
    const floor = y > 226
    const plank = floor && Math.abs(((x - 240) / (1 + (y - 226) / 70)) % 50) < 0.8 ? -0.1 : 0
    const board = !floor && y > 130 && x % 20 === 0 ? -0.06 : 0
    p.tone(x, y, wall, 0.17 + fbm(x / 30, y / 24, 3, 5) * 0.14 + plank + board + (floor ? 0.03 : 0) + light(x, y) * (floor ? 0.5 : 0.75))
  })

  // Pigeonholes, some with post in them.
  const [HOLE_W, HOLE_H] = [27, 22]
  box(14, 20, 14 + HOLE_W * 9 + 3, 20 + HOLE_H * 5 + 3, (x, y) => {
    const [u, v] = [(x - 14) % HOLE_W, (y - 20) % HOLE_H]
    const [c, r] = [Math.floor((x - 14) / HOLE_W), Math.floor((y - 20) / HOLE_H)]
    const warm = smooth(80, 270, x) * 0.16
    if (u < 3 || v < 3 || c > 8 || r > 4) return p.tone(x, y, wood, 0.26 + (u === 0 || v === 0 ? 0.16 : 0) + grain(x, y, 6) + warm)
    const full = hash(c, r, 7)
    const lean = (v - HOLE_H) * (full - 0.6) * 0.4
    const slot = Math.floor((u + lean) / 3)
    if (full > 0.42 && v > 7 + hash(c, slot, 8 + r) * 6 && slot > 0 && slot < 2 + full * 6) {
      return p.tone(x, y, paper, 0.24 + hash(slot, r, 9 + c) * 0.2 + warm - ((u + lean) % 3 < 1 ? 0.16 : 0))
    }
    p.tone(x, y, wall, 0.03 + (v > HOLE_H - 3 ? 0.06 : 0) + warm * 0.3)
  })

  // Window on the night, and a clock past midnight.
  box(284, 22, 332, 78, (x, y) => {
    const frame = x < 288 || x > 327 || y < 26 || y > 73 || Math.abs(x - 307.5) < 1.5 || Math.abs(y - 48) < 1.5
    if (frame) p.tone(x, y, wood, 0.36 + (y > 73 ? 0.16 : 0) + light(x, y))
    else p.tone(x, y, sky, 0.12 + smooth(26, 74, y) * 0.26 + noise(x / 9, y / 3, 12) * 0.12)
  })
  for (const [x, y] of [[293, 32], [300, 41], [314, 30], [322, 38], [296, 56], [317, 58], [311, 66]]) p.flow(x, y, star, x * 3)
  p.each((x, y) => {
    const [dx, dy] = [x - 424.5, y - 48.5]
    const d = Math.hypot(dx, dy)
    if (d > 20) return
    if (d > 17) return p.tone(x, y, brass, 0.5 - (dx + dy) * 0.012)
    const tick = d > 13.5 && Math.abs(((Math.atan2(dy, dx) / Math.PI) * 6 + 12.5) % 1 - 0.5) < 0.08
    // Ten past twelve
    const hand = (angle, long, wide) => {
      const along = dx * Math.sin(angle) - dy * Math.cos(angle)
      return along > -2 && along < long && Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) < wide
    }
    p.tone(x, y, paper, tick || hand(0.09, 8, 1.3) || hand(1.05, 12, 0.8) ? 0.04 : 0.7 - d * 0.008)
  }, 404, 28, 446, 70)

  // The way out: a brass slot in the end wall.
  box(452, 112, W, 214, (x, y) => p.tone(x, y, wood, 0.3 + (x === 452 ? 0.2 : 0) + grain(x, y, 14) + light(x, y) * 0.5))
  box(458, 146, W, 180, (x, y) => p.tone(x, y, x > 462 && y > 151 && y < 175 ? wall : brass, x > 462 && y > 151 && y < 175 ? 0 : 0.6 + (y < 148 ? 0.3 : 0)))
  text('OUT', 459, 130, brass, 1)

  // Conveyor
  box(0, BELT, 300, BELT + 12, (x, y) => {
    if (y < BELT + 2) return p.flow(x, y, belt, x * 0.5)
    if (y > BELT + 9) return p.flow(x, y, belt, -x * 0.5)
    const roller = Math.hypot((x % 18) - 9, y - BELT - 5.5)
    p.tone(x, y, wall, roller < 4 ? 0.42 - roller * 0.05 : 0.08)
  })
  for (const leg of [18, 108, 206, 286]) box(leg, BELT + 12, leg + 5, 232, (x, y) => p.tone(x, y, wall, x === leg ? 0.34 : 0.16))

  // The tray most letters end up in, already fairly full.
  const tray = [TRAY_X - 36, 196, TRAY_X + 40, 234]
  const envelope = (x0, y0, { tilt = 0, stamped = false, lit = 0.5 } = {}) =>
    box(x0, y0 - Math.abs(tilt) * LETTER_W, x0 + LETTER_W, y0 + LETTER_H + Math.abs(tilt) * LETTER_W, (x, y) => {
      const u = x - Math.ceil(x0)
      const v = Math.round(y - y0 - tilt * (u - LETTER_W / 2))
      if (v < 0 || v >= LETTER_H) return
      const edge = u < 1 || u >= LETTER_W - 1 || v < 1 || v >= LETTER_H - 1
      const flap = Math.abs(v - (LETTER_W / 2 - Math.abs(u - LETTER_W / 2 + 0.5)) * 0.72) < 0.7
      if (stamped && Math.abs(Math.hypot(u - 22, v - 9) - 5) < 1.1) return p.tone(x, y, red, 0.7)
      if (stamped && Math.hypot(u - 22, v - 9) < 2.4) return p.tone(x, y, red, 0.6)
      p.tone(x, y, paper, lit + (edge ? -0.28 : flap ? -0.2 : 0.06) - v * 0.004)
    })
  for (let i = 0; i < 9; i++) envelope(tray[0] + 4 + hash(i, 1, 40) * 38, 206 - i * 1.6 - hash(i, 2, 40) * 5, { tilt: (hash(i, 3, 40) - 0.5) * 0.7, lit: 0.32 + i * 0.02 })
  const trayFront = () => {
    box(tray[0], 208, tray[2], tray[3], (x, y) => {
      const rim = y < 211 || x < tray[0] + 2 || x > tray[2] - 3
      p.tone(x, y, wood, 0.3 + (rim ? 0.18 : 0) + grain(x, y, 16) - (y > tray[3] - 3 ? 0.2 : 0))
    })
    text('TRY AGAIN', TRAY_X - 25, 218, paper, 0.85)
  }

  // Desk
  box(306, DESK, 450, DESK + 9, (x, y) => p.tone(x, y, wood, 0.3 + (y < DESK + 2 ? 0.26 : 0) + grain(x, y, 18) + light(x, y) * 0.75))
  box(312, DESK + 9, 444, 232, (x, y) => {
    const panel = x > 324 && x < 432 && y > DESK + 16 && y < 224
    p.tone(x, y, wood, 0.2 + (panel ? (y < DESK + 18 || x < 326 ? -0.1 : 0.05) : 0) + grain(x, y, 19) + light(x, y) * 0.25)
  })
  box(330, DESK - 4, 412, DESK, (x, y) => p.tone(x, y, wall, 0.12 + light(x, y) * 0.4))
  // Lamp: arm, shade, bulb
  for (let i = 0; i < 70; i++) box(438 - i * 0.4, DESK - i, 441 - i * 0.4, DESK - i + 1, (x, y) => p.tone(x, y, brass, 0.5))
  for (let i = 0; i < 44; i++) box(410 - i, 106 - Math.sin((i / 44) * 2.4) * 26, 412 - i, 109 - Math.sin((i / 44) * 2.4) * 26, (x, y) => p.tone(x, y, brass, 0.55))
  p.shape([[356, 82], [376, 82], [388, 98], [344, 98]], (x, y) => p.tone(x, y, brass, 0.4 + (376 - x) * 0.012 - (y > 95 ? 0.15 : 0)))
  box(357, 98, 375, 102, (x, y) => Math.abs(x - 365.5) < 9 - (y - 98) * 1.6 && p.flow(x, y, bulb, x * 0.2))
  // Ink pad
  box(322, DESK - 5, 342, DESK, (x, y) => p.tone(x, y, y < DESK - 3 ? red : brass, 0.45))

  const base = p.pixels.slice()

  const stamp = (y) => {
    box(376, y - 20, 382, y - 6, (x, py) => p.tone(x, py, wood, 0.75 - (x - 376) * 0.06))
    box(374, y - 25, 384, y - 18, (x, py) => Math.hypot(x - 378.5, (py - y + 21.5) * 1.3) < 5.4 && p.tone(x, py, wood, 0.9 - (x - 374) * 0.05))
    box(369, y - 6, 389, y, (x, py) => p.tone(x, py, py > y - 3 ? red : brass, py > y - 3 ? 0.5 : 0.7))
  }

  let stamps = 0
  let pressedAt = -Infinity
  p.show = (count, now) => {
    // One at a time: a press while the next letter is still on its way does nothing.
    if (count > stamps && now - pressedAt > ARRIVE) pressedAt = now
    stamps = count ?? 0
  }

  p.move = (time) => {
    p.pixels.set(base)
    const since = time - pressedAt

    // The endless round: along the belt, and into the tray.
    const t = time % ROUND
    const x = -LETTER_W + t * 34
    if (x < TRAY_X - 8) envelope(x, BELT - LETTER_H, { lit: 0.46 })
    else {
      const fall = t - (TRAY_X - 8 + LETTER_W) / 34
      if (fall < 0.55) envelope(TRAY_X - 8 + fall * 14, BELT - LETTER_H + fall * fall * 190, { tilt: fall * 0.9, lit: 0.46 })
    }
    trayFront()

    // The one that waits.
    const flat = DESK - LETTER_H - 2
    if (since < GONE) {
      const go = smooth(0, 1, (since - LEAVE) / (GONE - LEAVE))
      envelope(SPOT_X + go * (SLOT_X + 12 - SPOT_X), flat - Math.sin(go * Math.PI) * 6, { stamped: since > 0.2, lit: 0.84 - go * 0.2 })
      box(458, 146, 463, 180, (px, py) => p.tone(px, py, brass, 0.6 + (py < 148 ? 0.3 : 0)))
    } else {
      const come = Math.min(1, (since - GONE) / (ARRIVE - GONE))
      const from = 180
      envelope(from + (SPOT_X - from) * smooth(0, 1, come), come < 1 ? Math.min(flat, BELT - LETTER_H) + (come > 0.6 ? (flat - BELT + LETTER_H) * smooth(0.6, 1, come) : 0) : flat, { lit: 0.5 + smooth(0.4, 1, come) * 0.34 })
    }

    // The stamp hangs over it until someone presses.
    const press = since < 0.2 ? smooth(0, 0.2, since) : 1 - smooth(0.3, 0.7, since)
    stamp(144 + clamp(since < 0.7 ? press : 0) * 19)
  }
  return p
}
