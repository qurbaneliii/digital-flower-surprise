import './styles.css'
import { createFallback } from './fallback'
import { createWebGL } from './webgl'
import { duration, ease } from './timeline'

const stage = document.querySelector<HTMLElement>('#stage')!
let canvas = stage.querySelector('canvas')!
const button = stage.querySelector('button')!
const announcement = document.querySelector<HTMLElement>('#announcement')!
const preference = matchMedia('(prefers-reduced-motion: reduce)')
let mode: 'webgl' | 'canvas' = 'webgl'

function useFallback() {
  const replacement = canvas.cloneNode(false) as HTMLCanvasElement
  canvas.replaceWith(replacement)
  canvas = replacement
  mode = 'canvas'
  return createFallback(canvas)
}

let artwork: ReturnType<typeof createFallback> | NonNullable<ReturnType<typeof createWebGL>>
try { artwork = createWebGL(canvas) ?? useFallback() }
catch { artwork = useFallback() }

let state: 'gift-idle' | 'gift-opening' | 'flower-reveal' | 'flower-idle' = 'gift-idle'
let time = 0
let reveal = 0
let previous = 0
let frameId = 0
let hover = 0
let hovered = false

function setState(next: typeof state) {
  if (stage.dataset.state === next) return
  state = next
  stage.dataset.state = next
  if (next === 'flower-idle') announcement.textContent = 'Üç çəhrayı zanbaq açıldı.'
}

function draw(delta = 0) {
  artwork.frame(time, reveal, hover, preference.matches, delta)
}

function resize() {
  const bounds = stage.getBoundingClientRect()
  const size = artwork.size(bounds.width, bounds.height)
  button.style.width = `${Math.max(44, size.width)}px`
  button.style.height = `${Math.max(44, size.height)}px`
  draw()
}

function tick(now: number) {
  const elapsed = previous ? (now - previous) / 1000 : 0
  const delta = Math.min(.18, elapsed)
  previous = now
  time += delta
  hover += ((hovered && !preference.matches ? 1 : 0) - hover) * ease(0, .13, delta)
  const revealing = state === 'gift-opening' || state === 'flower-reveal'
  if (revealing) {
    reveal = Math.min(duration, reveal + elapsed * (preference.matches ? 4.5 : 1))
    if (reveal >= duration) setState('flower-idle')
    else if (reveal >= 1.54) setState('flower-reveal')
  }
  if (revealing || !preference.matches) draw(delta)
  frameId = requestAnimationFrame(tick)
}

button.addEventListener('pointerenter', event => { hovered = event.pointerType === 'mouse' })
button.addEventListener('pointerleave', () => { hovered = false })
button.addEventListener('click', () => {
  if (state !== 'gift-idle') return
  setState('gift-opening')
  hovered = false
  button.hidden = true
})
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault()
  artwork.dispose()
  artwork = useFallback()
  stage.dataset.renderer = mode
  resize()
}, { once: true })

preference.addEventListener('change', resize)
const observer = new ResizeObserver(resize)
observer.observe(stage)
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frameId)
  previous = 0
  if (!document.hidden) frameId = requestAnimationFrame(tick)
})
window.addEventListener('pagehide', event => {
  if (event.persisted) return
  observer.disconnect()
  preference.removeEventListener('change', resize)
  cancelAnimationFrame(frameId)
  artwork.dispose()
})
stage.dataset.renderer = mode
setState('gift-idle')
resize()
button.hidden = false
frameId = requestAnimationFrame(tick)
