import type { MouseEvent, PointerEvent } from 'react'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Ripple from the touch point. Magic UI's RippleButton technique, as one DOM node instead of React state. */
export function ripple(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget, r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2
  const dot = document.createElement('span')
  dot.className = 'ripple'
  Object.assign(dot.style, { width: `${size}px`, height: `${size}px`, left: `${e.clientX - r.left - size / 2}px`, top: `${e.clientY - r.top - size / 2}px` })
  dot.onanimationend = () => dot.remove()
  el.append(dot)
}

/** Gold sparks from the tap point (keyboard: the button's centre). React Bits' ClickSpark, in CSS instead of canvas. */
export function sparkAt(e: MouseEvent<HTMLElement>) {
  if (reducedMotion()) return
  const r = e.currentTarget.getBoundingClientRect()
  const burst = document.createElement('span')
  burst.className = 'spark'
  burst.ariaHidden = 'true'
  Object.assign(burst.style, { left: `${e.detail ? e.clientX : r.left + r.width / 2}px`, top: `${e.detail ? e.clientY : r.top + r.height / 2}px` })
  burst.innerHTML = Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg"></i>`).join('')
  burst.onanimationend = (ev) => ev.target === burst.lastChild && burst.remove()
  document.body.append(burst)
}
