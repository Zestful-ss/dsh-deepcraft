/**
 * The plumbing behind-media surfaces share: keeping one element the body's
 * last child, and turning the browser's image load events into a promise.
 */

/**
 * Keep `element` the body's last child. The surfaces behind the shell (the
 * wallpaper's tone, the dynamic wallpaper) sit at z-index -1 among the body's
 * children, where document order alone decides which one a later sibling
 * covers, so a sync that finds the element no longer last re-appends it. The
 * guard keeps a pass that changes nothing from moving the node through the
 * tree: every re-append is a mutation pair the shared observer counts (D40).
 */
export function placeLastOnBody(element: HTMLElement): void {
  if (element.parentNode !== document.body || element.nextSibling !== null) document.body.appendChild(element)
}

/**
 * Build one decorative layer: a hidden container carrying the layer's own
 * attribute mark, with one span per name — each span takes the prefix as its
 * base class and the name as its modifier. The surfaces that paint themselves
 * (the dynamic wallpaper's bands, the sunlight's dapples) differ only in these
 * three values, so the shape is written once.
 */
export function buildLayer(layerAttr: string, classPrefix: string, names: readonly string[]): HTMLElement {
  const node = document.createElement('div')
  node.setAttribute(layerAttr, '')
  node.setAttribute('aria-hidden', 'true')
  node.setAttribute('data-dsh-deepcraft-quiet', '')
  for (const name of names) {
    const part = document.createElement('span')
    part.className = `${classPrefix} ${classPrefix}-${name}`
    node.appendChild(part)
  }
  return node
}

/**
 * One image's pixels as a promise: resolved once the load event reports them,
 * rejected when the file cannot decode. The load event is used rather than
 * `decode()` because that waits on the page's own rendering, which a window
 * in the background never runs (the same reason custom-brand.ts measures
 * through it). Wired on the element the promise settles exactly once: a late
 * error can no longer take a success the element already reported back.
 */
export function decodeImage(url: string, error: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(error))
    image.src = url
  })
}
