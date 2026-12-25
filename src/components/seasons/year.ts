/** the year a New Year's layer celebrates: next year in December, this year in January */
export function fillYear(root: ParentNode, date = new Date()) {
  const year = String(date.getMonth() === 11 ? date.getFullYear() + 1 : date.getFullYear())
  for (const place of root.querySelectorAll<SVGGElement>('[data-year-place]')) {
    place.querySelector(`[data-digit="${year[Number(place.dataset.yearPlace)]}"]`)?.removeAttribute('display')
  }
}
