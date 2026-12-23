import gsap from 'gsap'
import { createRandom } from './lib/random'
import { SLOT_GAP, SLOT_W } from './layout'

/**
 * GSAP choreography for the OTP result states. Times are seconds from the moment
 * the server answers:
 *
 * SUCCESS                                  FAILURE
 * 0.00–0.60 slots light up green in turn   0.00–0.55 row shakes, slots flush red
 * 0.40–0.65 shield turns green, lock out   0.00–0.55 shield turns red, X draws, wobble
 * 0.62–1.34 checkmark draws itself         0.05–0.90 red shockwave + red card glow
 * 1.22–1.77 shield pops                    1.40–1.90 digits drop out right→left
 * 1.38–2.20 ripples, glow, particles       1.90–2.30 shield resets to the lock
 * 2.20–3.60 slots fold into "verified"     2.20      retry state, caret back in slot 1
 */

type Q = (selector: string) => Element[]

export const PARTICLE_COUNT = 30

export interface ParticleSpec {
  angle: number
  distance: number
  size: number
  delay: number
  duration: number
  spin: number
  kind: 'dot' | 'spark' | 'ring'
  color: string
}

export function makeParticles(seed = 7): ParticleSpec[] {
  const rnd = createRandom(seed)
  const palette = ['#22C55E', '#4ADE80', '#86EFAC', '#16A34A', '#BBF7D0', '#34D399']
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const base = (i / PARTICLE_COUNT) * Math.PI * 2
    const kind = i % 5 === 0 ? 'spark' : i % 7 === 3 ? 'ring' : 'dot'
    return {
      angle: base + rnd.range(-0.18, 0.18),
      distance: rnd.range(105, 205),
      size: kind === 'spark' ? rnd.range(13, 18) : kind === 'ring' ? rnd.range(9, 12) : rnd.range(5, 10),
      delay: rnd.range(0, 0.12),
      duration: rnd.range(0.95, 1.35),
      spin: rnd.range(-160, 160),
      kind,
      color: rnd.pick(palette),
    }
  })
}

interface Hooks {
  particles: boolean
  reduce: boolean
  specs: ParticleSpec[]
}

const parts = (q: Q) => ({
  card: q('[data-part="card"]')[0] ?? null,
  row: q('[data-part="row"]')[0],
  slots: q('[data-part="slot"]'),
  shieldPop: q('[data-part="shield-pop"]')[0],
  skinIdle: q('[data-part="skin-idle"]')[0],
  skinOk: q('[data-part="skin-ok"]')[0],
  skinErr: q('[data-part="skin-err"]')[0],
  sheen: q('[data-part="sheen"]')[0],
  lock: q('[data-part="glyph-lock"]')[0],
  check: q('[data-part="glyph-check"]')[0],
  crossA: q('[data-part="cross-a"]')[0],
  crossB: q('[data-part="cross-b"]')[0],
  rings: q('[data-part="ring"]'),
  halo: q('[data-part="halo"]')[0],
  particles: q('[data-part="particle"]'),
  shocks: q('[data-part="row-shock"]'),
})

/** Light sweep across the shield + gentle breathing while the code is being checked. */
export function verifyingTimeline(q: Q, reduce: boolean) {
  const p = parts(q)
  const tl = gsap.timeline({ repeat: -1 })
  if (reduce) return tl
  tl.fromTo(p.sheen, { x: -20, opacity: 0.9 }, { x: 190, duration: 0.85, ease: 'power2.inOut' }, 0)
  tl.to(p.shieldPop, { keyframes: { scale: [1, 1.035, 1], easeEach: 'sine.inOut' }, duration: 0.85 }, 0)
  return tl
}

export function successTimeline(q: Q, root: HTMLElement, { particles, reduce, specs }: Hooks, onVerified: () => void) {
  const p = parts(q)
  const tl = gsap.timeline()

  tl.set(root, { '--glow-c': '#22C55E' }, 0)
  tl.to(p.sheen, { opacity: 0, duration: 0.2 }, 0)

  // 0.0–0.6 — slots illuminate green one after another, each with a small lift
  tl.to(p.slots, { '--t': 1, duration: 0.34, ease: 'power2.out', stagger: 0.08 }, 0)
  if (!reduce) {
    tl.to(
      p.slots,
      { keyframes: { y: [0, -5, 0], scale: [1, 1.08, 1], easeEach: 'sine.inOut' }, duration: 0.42, stagger: 0.08 },
      0,
    )
  }

  // 0.4–0.65 — shield crossfades to green, the lock bows out
  tl.to(p.skinOk, { opacity: 1, duration: 0.45, ease: 'power2.inOut' }, 0.4)
  tl.to(p.lock, { scale: 0.3, opacity: 0, duration: 0.24, ease: 'power2.in', transformOrigin: '50% 60%' }, 0.42)

  // 0.62–1.34 — the checkmark draws itself (slow enough to read)
  tl.fromTo(
    p.check,
    { strokeDashoffset: 1 },
    { strokeDashoffset: 0, duration: 0.72, ease: 'power2.inOut', immediateRender: false },
    0.62,
  )

  // 1.22 — shield pops as the stroke lands
  if (!reduce) {
    tl.to(
      p.shieldPop,
      { keyframes: { scale: [1, 1.14, 0.97, 1], easeEach: 'sine.inOut' }, duration: 0.6 },
      1.22,
    )
  }

  // 1.3–2.2 — glow, ripples, halo and particles radiate outward
  tl.to(root, { '--glow': 1, duration: 0.35, ease: 'power2.out' }, 1.3)
  tl.to(root, { '--glow': 0.28, duration: 1.2, ease: 'power2.inOut' }, 1.7)
  if (!reduce) {
    tl.fromTo(
      p.halo,
      { scale: 0.4, opacity: 0 },
      { keyframes: { scale: [0.4, 1.5, 1.8], opacity: [0, 0.85, 0], easeEach: 'power2.out' }, duration: 1.1, immediateRender: false },
      1.32,
    )
    p.rings.forEach((ring, i) => {
      tl.fromTo(
        ring,
        { scale: 0.75, opacity: 0.8 },
        { scale: 3.6 + i * 0.5, opacity: 0, duration: 1.3, ease: 'power2.out', immediateRender: false },
        1.36 + i * 0.16,
      )
    })
  }
  if (particles && !reduce) {
    p.particles.forEach((el, i) => {
      const s = specs[i]
      if (!s) return
      const st = { p: 0 }
      const dx = Math.cos(s.angle) * s.distance
      const dy = Math.sin(s.angle) * s.distance * 0.92
      tl.to(
        st,
        {
          p: 1,
          duration: s.duration,
          ease: 'none',
          onUpdate: () => {
            const t = st.p
            const e = 1 - Math.pow(1 - t, 3)
            gsap.set(el, {
              x: dx * e,
              y: dy * e + 46 * t * t,
              scale: t < 0.12 ? t / 0.12 : 1 - Math.max(0, t - 0.55) * 1.5,
              opacity: t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4,
              rotation: s.spin * t,
            })
          },
        },
        1.4 + s.delay,
      )
    })
  }

  // 2.2 — the interface transforms into the verified state
  tl.call(onVerified, [], 2.2)
  const rowCentre = (p.slots.length * SLOT_W + (p.slots.length - 1) * SLOT_GAP) / 2
  p.slots.forEach((slot, i) => {
    const cx = i * (SLOT_W + SLOT_GAP) + SLOT_W / 2
    tl.to(
      slot,
      { x: rowCentre - cx, scale: 0.6, opacity: 0, duration: 0.5, ease: 'power3.inOut' },
      2.2 + Math.abs(i - 2.5) * 0.02,
    )
  })

  return tl
}

export function failureTimeline(
  q: Q,
  root: HTMLElement,
  { reduce }: Hooks,
  cb: { onFailure: () => void; onClearOne: () => void; onRetry: () => void },
) {
  const p = parts(q)
  const tl = gsap.timeline()

  tl.set(root, { '--glow-c': '#EF4444' }, 0)
  tl.to(p.sheen, { opacity: 0, duration: 0.15 }, 0)
  tl.call(cb.onFailure, [], 0.05)

  // 0.0 — slots flush red, row shakes horizontally (damped)
  tl.to(p.slots, { '--e': 1, duration: 0.2, ease: 'power2.out', stagger: 0.025 }, 0)
  if (!reduce) {
    tl.to(p.row, { keyframes: { x: [0, -15, 13, -10, 7, -4, 1.5, 0], easeEach: 'sine.inOut' }, duration: 0.6 }, 0)
  }

  // 0.0 — shield turns red, lock out, X draws stroke by stroke, shield wobbles
  tl.to(p.skinErr, { opacity: 1, duration: 0.25, ease: 'power2.out' }, 0)
  tl.to(p.lock, { scale: 0.3, opacity: 0, duration: 0.18, ease: 'power2.in', transformOrigin: '50% 60%' }, 0)
  tl.fromTo(p.crossA, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.24, ease: 'power2.out', immediateRender: false }, 0.14)
  tl.fromTo(p.crossB, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.24, ease: 'power2.out', immediateRender: false }, 0.3)
  if (!reduce) {
    tl.to(
      p.shieldPop,
      { keyframes: { rotation: [0, -9, 8, -5, 3, 0], easeEach: 'sine.inOut' }, duration: 0.62, transformOrigin: '50% 70%' },
      0.06,
    )
    // red shockwave out of the row + red glow
    p.shocks.forEach((s, i) => {
      tl.fromTo(
        s,
        { scaleX: 1, scaleY: 1, opacity: 0.85 },
        { scaleX: 1.16 + i * 0.06, scaleY: 1.9 + i * 0.5, opacity: 0, duration: 0.8, ease: 'power2.out', immediateRender: false },
        0.05 + i * 0.14,
      )
    })
  }
  tl.to(root, { '--glow': 0.9, duration: 0.2, ease: 'power2.out' }, 0.02)
  tl.to(root, { '--glow': 0, duration: 1.1, ease: 'power2.inOut' }, 0.3)

  // 1.4 — digits drop out right → left while the red drains away
  for (let k = 0; k < 6; k++) tl.call(cb.onClearOne, [], 1.4 + k * 0.07)
  tl.to([...p.slots].reverse(), { '--e': 0, duration: 0.4, ease: 'power2.inOut', stagger: 0.07 }, 1.42)

  // 1.9 — shield returns to the lock
  tl.to(p.skinErr, { opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 1.9)
  tl.to([p.crossA, p.crossB], { strokeDashoffset: 1, duration: 0.25, ease: 'power2.in' }, 1.9)
  tl.to(p.lock, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(2)' }, 2.08)
  tl.call(cb.onRetry, [], 2.2)
  return tl
}

/** Return every GSAP-owned property to its resting value. */
export function resetParts(q: Q, root: HTMLElement) {
  const p = parts(q)
  gsap.killTweensOf([root, p.row, ...p.slots, p.shieldPop, p.sheen, p.halo, ...p.rings, ...p.particles, ...p.shocks])
  gsap.set(root, { '--glow': 0, '--glow-c': '#22C55E' })
  gsap.set(p.row, { x: 0 })
  gsap.set(p.slots, { '--t': 0, '--e': 0, x: 0, y: 0, scale: 1, opacity: 1 })
  gsap.set(p.shieldPop, { scale: 1, rotation: 0 })
  gsap.set(p.skinIdle, { opacity: 1 })
  gsap.set([p.skinOk, p.skinErr], { opacity: 0 })
  gsap.set(p.sheen, { opacity: 0, x: 0 })
  gsap.set(p.lock, { scale: 1, opacity: 1 })
  gsap.set([p.check, p.crossA, p.crossB], { strokeDashoffset: 1 })
  gsap.set([p.halo, ...p.rings, ...p.particles, ...p.shocks], { opacity: 0 })
}
