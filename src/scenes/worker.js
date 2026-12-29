// Paints one scene and plays it, away from the page's own thread so scrolling stays smooth.
import { W, H, paletteAt } from './engine.js'

const scenes = import.meta.glob('./art/*.js', { import: 'default' })
const FRAME = 1000 / 30

let paused
let painting
let state = 'null'
let clock = 2 // the moment the still pictures show
let shown = false

// Pictures the reader can change have a `show`
const change = (next) => {
  if (!painting?.show || JSON.stringify(next) === state) return
  state = JSON.stringify(next)
  painting.show(next, clock)
  if (paused) clock += 5 // skip to the result
  shown = false
}

onmessage = async ({ data }) => {
  paused = data.paused
  if (!data.canvas) return change(data.state)
  painting = (await scenes[`./art/${data.scene}.js`]())()
  const ctx = data.canvas.getContext('2d')
  const image = ctx.createImageData(W, H)
  const out = new Uint32Array(image.data.buffer)
  const table = new Uint32Array(256)
  let last = 0

  const draw = (now) => {
    requestAnimationFrame(draw)
    if ((paused && shown) || now - last < FRAME - 2) return
    clock += Math.min(0.1, (now - last) / 1000)
    last = now
    const date = new Date()
    painting.move?.(clock)
    paletteAt(painting, clock, true, table, date.getHours() + date.getMinutes() / 60)
    for (let i = 0; i < out.length; i++) out[i] = table[painting.pixels[i]]
    ctx.putImageData(image, 0, 0)
    if (!shown) postMessage('ready')
    shown = true
  }
  change(data.state)
  requestAnimationFrame(draw)
}
