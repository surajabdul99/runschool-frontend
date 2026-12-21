let scrollFrame = 0

function findScrollParent(node: HTMLElement): HTMLElement | Window {
  let current = node.parentElement
  while (current) {
    const style = getComputedStyle(current)
    const canScroll =
      /(auto|scroll)/.test(style.overflowY) && current.scrollHeight > current.clientHeight
    if (canScroll) return current
    current = current.parentElement
  }
  return window
}

function isWindowScroller(scroller: HTMLElement | Window): scroller is Window {
  return scroller === window
}

function readScrollTop(scroller: HTMLElement | Window) {
  return isWindowScroller(scroller) ? window.scrollY : scroller.scrollTop
}

function writeScrollTop(scroller: HTMLElement | Window, top: number) {
  if (isWindowScroller(scroller)) {
    window.scrollTo(0, top)
    return
  }
  scroller.scrollTop = top
}

function sectionOffset(target: HTMLElement, scroller: HTMLElement | Window) {
  const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0
  if (isWindowScroller(scroller)) return target.getBoundingClientRect().top + window.scrollY - margin
  return (
    scroller.scrollTop +
    target.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top -
    margin
  )
}

export function scrollToLandingSection(id: string) {
  const target = document.getElementById(id)
  if (!target) return false

  const scroller = findScrollParent(target)
  const start = readScrollTop(scroller)
  const end = Math.max(0, sectionOffset(target, scroller))
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  cancelAnimationFrame(scrollFrame)
  if (reduceMotion || Math.abs(end - start) < 2) {
    writeScrollTop(scroller, end)
    return true
  }

  const distance = end - start
  const duration = Math.min(900, Math.max(420, Math.abs(distance) * 0.4))
  const started = performance.now()

  const tick = (now: number) => {
    const progress = Math.min((now - started) / duration, 1)
    const eased = 1 - (1 - progress) ** 3
    writeScrollTop(scroller, start + distance * eased)
    if (progress < 1) scrollFrame = requestAnimationFrame(tick)
  }

  scrollFrame = requestAnimationFrame(tick)
  return true
}
