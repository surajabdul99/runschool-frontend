import { useEffect, useRef, useState, type ReactNode } from 'react'

export function LandingParallax({
  src,
  overlayClass,
}: {
  src: string
  overlayClass: string
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)
  const reduceMotion = usePrefersReducedMotion()

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || reduceMotion) return

    const update = () => {
      const rect = frame.getBoundingClientRect()
      const next = rect.top * -0.35
      const limit = rect.height * 0.35
      setShift(Math.max(-limit, Math.min(limit, next)))
    }

    update()
    window.addEventListener('scroll', update, { passive: true, capture: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [reduceMotion])

  return (
    <div ref={frameRef} className="absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-x-0 top-[-20%] h-[140%] bg-cover bg-center will-change-transform"
        style={{
          backgroundImage: `url(${src})`,
          transform: reduceMotion ? undefined : `translate3d(0, ${shift}px, 0)`,
        }}
      />
      <div className={`absolute inset-0 ${overlayClass}`} />
    </div>
  )
}

export function LandingReveal({
  children,
  className = '',
  delay = 0,
  variant = 'up',
}: {
  children: ReactNode
  className?: string
  delay?: number
  variant?: 'up' | 'fade' | 'bounce'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduceMotion = usePrefersReducedMotion()
  const [visible, setVisible] = useState(reduceMotion)

  useEffect(() => {
    const node = ref.current
    if (!node || reduceMotion) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setVisible(true)
        observer.disconnect()
      },
      { threshold: 0.08, rootMargin: '0px 0px -8% 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [reduceMotion])

  return (
    <div
      ref={ref}
      className={`landing-reveal landing-reveal-${variant} ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms`, animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

export function LandingCount({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduceMotion = usePrefersReducedMotion()
  const parsed = /^(\d+)(.*)$/.exec(value)
  const target = parsed ? Number(parsed[1]) : 0
  const suffix = parsed?.[2] ?? ''
  const canCount = Boolean(parsed)
  const [shown, setShown] = useState(reduceMotion ? target : 0)

  useEffect(() => {
    const node = ref.current
    if (!node || reduceMotion || !canCount) {
      setShown(target)
      return
    }
    let frame = 0
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        const started = performance.now()
        const tick = (now: number) => {
          const progress = Math.min((now - started) / 1400, 1)
          setShown(Math.round(target * progress))
          if (progress < 1) frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      },
      { threshold: 0.4 },
    )
    observer.observe(node)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [canCount, reduceMotion, target])

  return (
    <span ref={ref}>
      {shown}
      {suffix}
    </span>
  )
}

function usePrefersReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduceMotion(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return reduceMotion
}

