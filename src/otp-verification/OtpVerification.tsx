import './otp.css'
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react'
import gsap from 'gsap'
import { ArrowRight, CircleAlert, ShieldCheck, X } from './otp-verification-icons'
import { spring } from './lib/tokens'
import { alpha } from './lib/color'
import { resetOtpService, verifyOtp } from './lib/otp'
import { Shield } from './Shield'
import { failureTimeline, makeParticles, resetParts, successTimeline, verifyingTimeline } from './choreography'
import { BUTTON_H, CONTENT_W, SLOT_COUNT, SLOT_H, SLOT_W, slotX } from './layout'

export interface OtpHandle {
  focus(): void
  typeDigit(digit: string): void
  backspace(): void
  submit(): void
  reset(): void
}

export interface OtpVerificationProps {
  ref?: Ref<OtpHandle>
  theme?: 'light' | 'dark'
  accent?: string
  particles?: boolean
  autoFocus?: boolean
}

type Stage = 'entry' | 'verifying' | 'success' | 'verified' | 'failure' | 'retry'

const GREEN = '#22C55E'
const RED = '#EF4444'

const COPY: Record<Stage, { title: string; sub: string }> = {
  entry: { title: 'Verification code', sub: 'Enter the 6-digit code sent to your device.' },
  verifying: { title: 'Verification code', sub: 'Enter the 6-digit code sent to your device.' },
  success: { title: 'Verification code', sub: 'Enter the 6-digit code sent to your device.' },
  verified: { title: 'Identity verified', sub: 'This device is now trusted. You’re all set.' },
  failure: { title: 'Incorrect code', sub: 'Double-check the code and try again.' },
  retry: { title: 'Incorrect code', sub: 'Enter the code again or request a new one.' },
}

const swap = {
  initial: { opacity: 0, y: 10, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  // exits never wait for the entry delay
  exit: { opacity: 0, y: -10, filter: 'blur(6px)', transition: { duration: 0.22, delay: 0 } },
  transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
}

export function OtpVerification({
  ref,
  theme = 'light',
  accent = '#3D7BFF',
  particles = true,
  autoFocus = false,
}: OtpVerificationProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [btnScope, animateBtn] = useAnimate<HTMLDivElement>()

  const [code, setCode] = useState('')
  const [stage, setStage] = useState<Stage>('entry')
  const [focused, setFocused] = useState(false)
  const [attemptsLeft, setAttemptsLeft] = useState(3)
  const [resendIn, setResendIn] = useState(30)

  const reduce = useReducedMotion() ?? false
  const specs = useMemo(() => makeParticles(7), [])

  // Live mirrors for the imperative handle (always the latest values).
  const codeRef = useRef(code)
  const stageRef = useRef(stage)
  codeRef.current = code
  stageRef.current = stage
  const runRef = useRef(0)
  const resultTl = useRef<gsap.core.Timeline | null>(null)
  const verifyTl = useRef<gsap.core.Timeline | null>(null)
  const enterDelay = useRef<number[]>(Array(SLOT_COUNT).fill(0))

  const q = (sel: string) => (rootRef.current ? Array.from(rootRef.current.querySelectorAll(sel)) : [])

  // Idle float of the shield — keeps the card alive in every state.
  useLayoutEffect(() => {
    if (reduce) return
    const ctx = gsap.context(() => {
      gsap.to('[data-part="shield-float"]', { y: -4, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: -1 })
    }, rootRef)
    return () => ctx.revert()
  }, [reduce])

  useEffect(() => {
    if (resendIn <= 0) return
    const id = window.setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [resendIn])

  useEffect(() => {
    resetOtpService()
    if (autoFocus) focusInput()
    return () => {
      resultTl.current?.kill()
      verifyTl.current?.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const editable = stage === 'entry' || stage === 'retry'

  function focusInput() {
    setFocused(true)
    inputRef.current?.focus({ preventScroll: true })
  }

  function applyCode(next: string) {
    const prev = codeRef.current
    const clean = next.replace(/\D/g, '').slice(0, SLOT_COUNT)
    // A pasted / autofilled code enters with a quick stagger instead of all at once.
    const batch = clean.length - prev.length > 1
    for (let i = prev.length; i < clean.length; i++) enterDelay.current[i] = batch ? (i - prev.length) * 0.06 : 0
    codeRef.current = clean
    setCode(clean)
    if (clean.length === SLOT_COUNT && prev.length < SLOT_COUNT && btnScope.current) {
      animateBtn(btnScope.current, { scale: [1, 1.035, 1] }, { duration: 0.42, ease: 'easeInOut' })
    }
  }

  async function submit() {
    const current = codeRef.current
    if (current.length < SLOT_COUNT || !(stageRef.current === 'entry' || stageRef.current === 'retry')) return
    const run = ++runRef.current
    if (btnScope.current) animateBtn(btnScope.current, { scale: [1, 0.94, 1] }, { duration: 0.3, ease: 'easeOut' })
    stageRef.current = 'verifying'
    setStage('verifying')
    inputRef.current?.blur()
    setFocused(false)
    resultTl.current?.kill()
    resetParts(q, rootRef.current!)
    verifyTl.current = verifyingTimeline(q, reduce)

    const res = await verifyOtp(current)
    if (run !== runRef.current || !rootRef.current) return
    verifyTl.current?.kill()
    const root = rootRef.current
    const hooks = { particles, reduce, specs }
    if (res.ok) {
      setStage('success')
      resultTl.current = successTimeline(q, root, hooks, () => setStage('verified'))
    } else {
      setAttemptsLeft(res.attemptsLeft)
      resultTl.current = failureTimeline(q, root, hooks, {
        onFailure: () => setStage('failure'),
        onClearOne: () => applyCode(codeRef.current.slice(0, -1)),
        onRetry: () => {
          setStage('retry')
          focusInput()
        },
      })
    }
  }

  function reset() {
    runRef.current++
    resultTl.current?.kill()
    verifyTl.current?.kill()
    if (rootRef.current) resetParts(q, rootRef.current)
    resetOtpService()
    codeRef.current = ''
    setCode('')
    setStage('entry')
    setAttemptsLeft(3)
    setResendIn(30)
  }

  useImperativeHandle(ref, () => ({
    focus: focusInput,
    typeDigit: (d) => {
      if (stageRef.current === 'entry' || stageRef.current === 'retry') applyCode(codeRef.current + d)
    },
    backspace: () => applyCode(codeRef.current.slice(0, -1)),
    submit: () => void submit(),
    reset,
  }))

  const active = Math.min(code.length, SLOT_COUNT - 1)
  const showRing = focused && editable && code.length < SLOT_COUNT
  const compact = stage === 'verifying' || stage === 'success' || stage === 'failure'
  const ready = code.length === SLOT_COUNT
  const btnColor = stage === 'success' || stage === 'verified' ? GREEN : stage === 'failure' ? RED : accent
  const shadowColor = stage === 'success' || stage === 'verified' ? GREEN : stage === 'failure' ? RED : accent

  const status: 'resend' | 'checking' | 'error' | 'verified' =
    stage === 'verified'
      ? 'verified'
      : stage === 'failure' || stage === 'retry'
        ? 'error'
        : stage === 'verifying' || stage === 'success'
          ? 'checking'
          : 'resend'

  const copy = COPY[stage]

  return (
    <div
      ref={rootRef}
      className="sl-otp"
      data-theme={theme}
      data-stage={stage}
      style={{ '--accent': accent } as CSSProperties}
      role="group"
      aria-labelledby="sl-otp-title"
    >
      {/* ---------- emblem ---------- */}
      <div className="relative mx-auto" style={{ width: 96, height: 112 }}>
        <motion.div
          aria-hidden
          className="absolute left-1/2 rounded-[50%]"
          style={{ bottom: -2, width: 70, height: 14, marginLeft: -35, filter: 'blur(9px)' }}
          animate={{ backgroundColor: alpha(shadowColor.startsWith('#') ? shadowColor : accent, 0.55) }}
          transition={{ duration: 0.5, delay: stage === 'success' ? 0.4 : 0 }}
        />
        {/* effects radiate from the shield centre */}
        <div aria-hidden className="pointer-events-none absolute" style={{ left: 48, top: 56, width: 0, height: 0 }}>
          <div
            data-part="halo"
            className="absolute rounded-full"
            style={{
              left: -80,
              top: -80,
              width: 160,
              height: 160,
              opacity: 0,
              background: 'radial-gradient(circle, rgba(34,197,94,0.55) 0%, rgba(34,197,94,0.18) 40%, rgba(34,197,94,0) 70%)',
            }}
          />
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              data-part="ring"
              className="absolute rounded-full"
              style={{
                left: -46,
                top: -46,
                width: 92,
                height: 92,
                opacity: 0,
                border: `${2.5 - i * 0.5}px solid ${GREEN}`,
                boxShadow: `0 0 18px ${alpha(GREEN, 0.35)}, inset 0 0 12px ${alpha(GREEN, 0.25)}`,
              }}
            />
          ))}
          {specs.map((s, i) => (
            <Particle key={i} kind={s.kind} size={s.size} color={s.color} />
          ))}
        </div>
        <div data-part="shield-float" className="relative">
          <div data-part="shield-pop" style={{ transformOrigin: '50% 55%' }}>
            <Shield accent={accent} />
          </div>
        </div>
      </div>

      {/* ---------- copy ---------- */}
      <div className="mt-5 text-center">
        <div className="relative h-[30px]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h2 key={copy.title} id="sl-otp-title" className="sl-otp__title absolute inset-x-0" {...swap}>
              {copy.title}
            </motion.h2>
          </AnimatePresence>
        </div>
        <div className="relative mt-1.5 h-[20px]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p
              key={copy.sub}
              className="sl-otp__sub absolute inset-x-0"
              {...swap}
              transition={{ ...swap.transition, delay: 0.05 }}
            >
              {copy.sub}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {/* ---------- slots ---------- */}
      <div className="relative mx-auto mt-7" style={{ width: CONTENT_W, height: SLOT_H }}>
        {[0, 1].map((i) => (
          <div
            key={i}
            data-part="row-shock"
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[20px]"
            style={{ opacity: 0, border: `2px solid ${RED}`, boxShadow: `0 0 24px ${alpha(RED, 0.35)}` }}
          />
        ))}

        <div data-part="row" className="absolute inset-0" onPointerDown={() => editable && focusInput()}>
          {Array.from({ length: SLOT_COUNT }, (_, i) => (
            <div
              key={i}
              data-part="slot"
              className="sl-otp__slot absolute top-0"
              style={{ left: slotX(i) }}
            >
              <motion.div
                className="absolute inset-0"
                animate={code[i] ? { scale: [0.9, 1.05, 1] } : { scale: 1 }}
                transition={{ duration: 0.34, times: [0, 0.45, 1], ease: 'easeOut' }}
              >
                <AnimatePresence initial={false}>
                  {code[i] && (
                    <motion.span
                      key={`${i}-${code[i]}`}
                      className="sl-otp__digit absolute inset-0 flex items-center justify-center"
                      initial={{ y: 22, opacity: 0, scale: 0.5, filter: 'blur(6px)' }}
                      animate={{ y: 0, opacity: 1, scale: 1, filter: 'blur(0px)' }}
                      exit={{ y: 18, opacity: 0, scale: 0.7, rotate: i % 2 ? 8 : -8, filter: 'blur(4px)' }}
                      transition={{ ...spring.bouncy, delay: enterDelay.current[i] ?? 0 }}
                    >
                      {code[i]}
                    </motion.span>
                  )}
                </AnimatePresence>
                {showRing && i === code.length && <Caret accent={accent} />}
              </motion.div>
            </div>
          ))}

          {/* sliding focus ring (one element that travels between slots) */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 rounded-[16px]"
            style={{ width: SLOT_W, height: SLOT_H }}
            initial={false}
            animate={{
              x: slotX(active),
              opacity: showRing ? 1 : 0,
              scale: showRing ? 1 : 0.92,
              boxShadow: `0 0 0 2px ${accent}, 0 0 0 6px ${alpha(accent, 0.16)}, 0 8px 20px -6px ${alpha(accent, 0.45)}`,
            }}
            transition={{ x: spring.snappy, opacity: { duration: 0.2 }, scale: spring.snappy }}
          />

          <input
            ref={inputRef}
            className="sl-otp__input"
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={SLOT_COUNT}
            disabled={!editable}
            aria-label="6-digit verification code"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => applyCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
            }}
          />
        </div>

        <AnimatePresence>
          {stage === 'verified' && (
            <motion.div
              className="sl-otp__pill"
              initial={{ clipPath: 'inset(0% 50% 0% 50% round 18px)', opacity: 0 }}
              animate={{ clipPath: 'inset(0% 0% 0% 0% round 18px)', opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1], delay: 0.16 }}
            >
              <motion.span
                className="flex size-7 items-center justify-center rounded-full text-white"
                style={{ background: GREEN, boxShadow: `0 4px 10px ${alpha(GREEN, 0.45)}` }}
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ ...spring.bouncy, delay: 0.45 }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                  <motion.path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    stroke="currentColor"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45, delay: 0.62, ease: [0.65, 0, 0.35, 1] }}
                  />
                </svg>
              </motion.span>
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                Code accepted
              </motion.span>
              <motion.span
                className="font-mono text-[14px] font-medium opacity-60"
                style={{ letterSpacing: '0.08em' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                transition={{ duration: 0.4, delay: 0.7 }}
              >
                {code.slice(0, 3)} {code.slice(3)}
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- status line ---------- */}
      <div className="relative mt-4 h-[20px] text-center text-[13.5px]" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {status === 'resend' && (
            <motion.div key="resend" className="absolute inset-x-0" style={{ color: 'var(--ink-3)' }} {...swap}>
              Didn’t get a code?{' '}
              <button
                type="button"
                className="sl-otp__link"
                disabled={resendIn > 0}
                onClick={() => setResendIn(30)}
              >
                {resendIn > 0 ? `Resend in 0:${String(resendIn).padStart(2, '0')}` : 'Resend code'}
              </button>
            </motion.div>
          )}
          {status === 'checking' && (
            <motion.div key="checking" className="absolute inset-x-0" style={{ color: 'var(--ink-3)' }} {...swap}>
              Checking your code securely…
            </motion.div>
          )}
          {status === 'error' && (
            <motion.div
              key="error"
              className="absolute inset-x-0 flex items-center justify-center gap-1.5 font-medium"
              style={{ color: 'var(--err-ink)' }}
              {...swap}
              transition={{ ...swap.transition, delay: 0.5 }}
            >
              <CircleAlert size={15} strokeWidth={2.4} />
              That code didn’t match · {attemptsLeft} {attemptsLeft === 1 ? 'attempt' : 'attempts'} left
            </motion.div>
          )}
          {status === 'verified' && (
            <motion.div
              key="verified"
              className="absolute inset-x-0 flex items-center justify-center gap-1.5"
              style={{ color: 'var(--ink-2)' }}
              {...swap}
              transition={{ ...swap.transition, delay: 0.5 }}
            >
              <ShieldCheck size={15} strokeWidth={2.2} style={{ color: GREEN }} />
              Protected by two-step verification
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- action ---------- */}
      <div className="mt-6 flex justify-center" style={{ height: BUTTON_H }}>
        <div ref={btnScope} className="flex justify-center">
          <motion.button
            type="button"
            className="sl-otp__btn flex items-center justify-center"
            aria-label={stage === 'verified' ? 'Continue' : 'Verify identity'}
            aria-busy={stage === 'verifying'}
            disabled={!(ready && editable) && stage !== 'verified'}
            onClick={() => (stage === 'verified' ? reset() : void submit())}
            initial={false}
            animate={{
              width: compact ? BUTTON_H : CONTENT_W,
              backgroundColor: btnColor,
              opacity: compact || stage === 'verified' || ready ? 1 : 0.42,
              boxShadow: `0 1px 2px rgba(0,0,0,0.18), 0 10px 24px -8px ${alpha(btnColor, ready || compact || stage === 'verified' ? 0.7 : 0)}`,
            }}
            transition={{
              width: spring.morph,
              backgroundColor: { duration: 0.35 },
              opacity: { duration: 0.25 },
              boxShadow: { duration: 0.35 },
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {(stage === 'entry' || stage === 'retry') && (
                <motion.span key="verify" className="relative whitespace-nowrap" {...fade}>
                  Verify identity
                </motion.span>
              )}
              {(stage === 'verifying' || stage === 'success') && (
                <motion.span key="spin" className="relative flex" {...fade}>
                  <Spinner done={stage === 'success'} />
                </motion.span>
              )}
              {stage === 'failure' && (
                <motion.span
                  key="fail"
                  className="relative flex"
                  initial={{ opacity: 0, scale: 0.4, rotate: -90 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={spring.bouncy}
                >
                  <X size={22} strokeWidth={3} />
                </motion.span>
              )}
              {stage === 'verified' && (
                <motion.span
                  key="continue"
                  className="relative flex items-center gap-2 whitespace-nowrap"
                  initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, transition: { duration: 0.12, delay: 0 } }}
                  transition={{ duration: 0.4, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
                >
                  Continue
                  <motion.span
                    className="flex"
                    initial={{ x: -6 }}
                    animate={{ x: [-6, 2, 0] }}
                    transition={{ duration: 0.6, delay: 0.5, ease: 'easeOut' }}
                  >
                    <ArrowRight size={18} strokeWidth={2.6} />
                  </motion.span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </div>
  )
}

const fade = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6, transition: { duration: 0.12 } },
  transition: { duration: 0.2 },
}

function Caret({ accent }: { accent: string }) {
  return (
    <motion.span
      aria-hidden
      className="absolute left-1/2 top-1/2 rounded-full"
      style={{ width: 2.5, height: 26, marginLeft: -1.25, marginTop: -13, background: accent }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [1, 1, 0, 0, 1] }}
      transition={{ duration: 1.05, times: [0, 0.45, 0.55, 0.92, 1], repeat: Infinity, ease: 'easeInOut' }}
    />
  )
}

function Spinner({ done }: { done: boolean }) {
  return (
    <motion.svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      animate={done ? { rotate: 360 } : { rotate: [0, 360] }}
      transition={done ? { duration: 0.4, ease: 'easeOut' } : { duration: 0.8, ease: 'linear', repeat: Infinity }}
    >
      <circle cx="13" cy="13" r="10" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="3" />
      <motion.circle
        cx="13"
        cy="13"
        r="10"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0.28 }}
        animate={{ pathLength: done ? 1 : 0.28 }}
        transition={{ duration: 0.42, ease: [0.65, 0, 0.35, 1] }}
      />
    </motion.svg>
  )
}

function Particle({ kind, size, color }: { kind: 'dot' | 'spark' | 'ring'; size: number; color: string }) {
  const base: CSSProperties = {
    position: 'absolute',
    left: -size / 2,
    top: -size / 2,
    width: size,
    height: size,
    opacity: 0,
  }
  if (kind === 'spark') {
    return (
      <svg data-part="particle" style={base} viewBox="0 0 20 20">
        <path d="M10 0C10.8 6 14 9.2 20 10 14 10.8 10.8 14 10 20 9.2 14 6 10.8 0 10 6 9.2 9.2 6 10 0Z" fill={color} />
      </svg>
    )
  }
  if (kind === 'ring') {
    return <span data-part="particle" style={{ ...base, borderRadius: '50%', border: `2px solid ${color}` }} />
  }
  return (
    <span
      data-part="particle"
      style={{
        ...base,
        borderRadius: '50%',
        background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${color} 45%, ${color} 100%)`,
        boxShadow: `0 0 8px ${alpha(color.startsWith('#') ? color : GREEN, 0.6)}`,
      }}
    />
  )
}
