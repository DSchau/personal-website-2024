/**
 * Marks which ends of the nav's link row have more links scrolled out of
 * view, so navigation.module.css can shade that edge. Without this script
 * the row still scrolls, just without the hint.
 */
const scroller = document.querySelector<HTMLElement>('[data-nav-scroller]')
const list = scroller?.querySelector('ul')

if (scroller && list) {
  // sub-pixel widths leave a pixel or so of "scroll" even when it all fits
  const SLACK = 2
  let frame = 0

  const update = () => {
    frame = 0
    const max = list.scrollWidth - list.clientWidth
    const x = Math.abs(list.scrollLeft)
    scroller.toggleAttribute('data-more-start', max > SLACK && x > SLACK)
    scroller.toggleAttribute('data-more-end', max > SLACK && x < max - SLACK)
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(update)
  }

  list.addEventListener('scroll', schedule, { passive: true })
  new ResizeObserver(schedule).observe(list)
  // the web font changes the labels' widths once it loads
  document.fonts?.ready.then(schedule)
  update()
}
