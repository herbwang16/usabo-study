// Reads PDFs that are stored only in this browser. Nothing here is ever uploaded.
export const BOOKS = { Campbell: ['Campbell Biology', 1493], Griffiths: ['Genetics (Griffiths)', 819], Raven: ['Plant Biology (Raven)', 919], Costanzo: ['Costanzo Physiology', 496] }
export const title = name => BOOKS[name]?.[0] || name
export const lastPage = name => +localStorage.getItem('page:' + name) || 0

const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
async function store(mode, run) {
  const open = indexedDB.open('axo-books', 1); open.onupgradeneeded = () => open.result.createObjectStore('books')
  const db = await ask(open)
  try { const t = db.transaction('books', mode), end = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) }), [r] = await Promise.all([ask(run(t.objectStore('books'))), end]); return r } finally { db.close() }
}
export const saved = () => store('readonly', s => s.getAllKeys())
export const get = name => store('readonly', s => s.get(name))
export async function remove(name) { await store('readwrite', s => s.delete(name)); localStorage.removeItem('page:' + name) }

let lib
async function load(blob, onError) {
  lib ||= import('./vendor/pdfjs/pdf.min.mjs')
  const pdf = await lib.catch(e => { lib = null; throw e }), at = p => new URL('./vendor/pdfjs/' + p, import.meta.url).href
  pdf.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs')
  // Read the file in pieces, so a 200 MB book is never all in memory.
  const range = new pdf.PDFDataRangeTransport(blob.size, null)
  let task
  range.requestDataRange = (a, b) => blob.slice(a, b).arrayBuffer().then(d => range.onDataRange(a, new Uint8Array(d)), e => { onError(e); task.destroy() })
  task = pdf.getDocument({ range, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144, cMapUrl: at('cmaps/'), standardFontDataUrl: at('standard_fonts/'), wasmUrl: at('wasm/'), iccUrl: at('iccs/') })
  return task.promise
}
// Checks the file opens, then keeps a copy. Returns its number of pages.
export async function add(name, file) {
  const doc = await new Promise((ok, no) => load(file, no).then(ok, no)), n = doc.numPages; doc.loadingTask.destroy()
  const want = BOOKS[name]?.[1]
  if (want && want !== n && !confirm(`This file has ${n} pages, but the links were made for a copy with ${want}. They may open the wrong page. Add it anyway?`)) return 0
  await navigator.storage?.persist?.().catch(() => { })
  await store('readwrite', s => s.put(file, name))
  return n
}

// toPrinted and toPdf convert between the page number printed in the book and the page of the file.
export async function open(name, page, { toPrinted = n => n, toPdf = n => n } = {}) {
  const d = document.createElement('dialog'); d.className = 'reader'; d.setAttribute('aria-label', title(name))
  d.innerHTML = `<header><b class="grow"></b><button class="x" data-r="close" aria-label="Close book"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="page" tabindex="0"><p class="loading">Opening…</p></div>
    <footer><button class="btn" data-r="prev" aria-label="Previous page">‹</button><button class="btn" data-r="out" aria-label="Zoom out">−</button><label>Page <input inputmode="numeric" aria-label="Page number"></label><button class="btn" data-r="in" aria-label="Zoom in">+</button><button class="btn" data-r="next" aria-label="Next page">›</button></footer>`
  const box = d.querySelector('.page'), input = d.querySelector('input'); d.querySelector('b').textContent = title(name)
  let doc, n = 1, zoom = 1, job = 0, task, shut = false
  const say = t => { const p = document.createElement('p'); p.className = 'loading'; p.textContent = t; box.replaceChildren(p) }
  const fail = e => { console.warn(e); if (!shut) say("This book couldn't be opened. Remove it under Books, then add it again.") }
  const base = () => Math.min(box.clientWidth, 900)
  async function draw() {
    const mine = ++job; task?.cancel()
    try {
      const pg = await doc.getPage(n); if (mine !== job) return
      const one = pg.getViewport({ scale: 1 }), css = base() * zoom
      // iPhones refuse canvases over about 16 million pixels.
      const scale = Math.min(css / one.width * (devicePixelRatio || 1), Math.sqrt(12e6 / (one.width * one.height))), viewport = pg.getViewport({ scale })
      const c = document.createElement('canvas'); c.width = viewport.width; c.height = viewport.height; c.style.width = css + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Page ' + input.value)
      task = pg.render({ canvas: c, viewport }); await task.promise; if (mine !== job) return void (c.width = 0)
      const old = box.querySelector('canvas'); box.replaceChildren(c); if (old) old.width = 0
      pg.cleanup()
    } catch (e) { if (mine === job && e?.name !== 'RenderingCancelledException') fail(e) }
  }
  async function go(to) {
    n = Math.max(1, Math.min(doc.numPages, Math.round(to) || n)); const p = toPrinted(n); input.value = p > 0 ? p : ''
    localStorage.setItem('page:' + name, n); await draw(); box.scrollTop = 0
  }
  // Keeps the point at x, y of the box in place.
  function setZoom(z, x = box.clientWidth / 2, y = box.clientHeight / 2) {
    z = Math.max(1, Math.min(5, z)); const c = box.querySelector('canvas'); if (!c) return
    const k = z / zoom, l = (box.scrollLeft + x) * k - x, t = (box.scrollTop + y) * k - y; zoom = z; c.style.width = base() * z + 'px'; box.scrollLeft = l; box.scrollTop = t
  }
  d.onclick = e => { const r = doc || e.target.closest('[data-r=close]') ? e.target.closest('[data-r]')?.dataset.r : null
    if (r === 'close') d.close(); else if (r === 'prev') go(n - 1); else if (r === 'next') go(n + 1); else if (r) { setZoom(zoom * (r === 'in' ? 1.4 : 1 / 1.4)); draw() } }
  input.onfocus = () => input.select(); input.onchange = () => { if (doc) go(toPdf(+input.value)); input.blur() }
  d.onkeydown = e => { if (e.key === 'Enter' && e.target === input) input.blur(); if (e.target === input || !doc) return; if (e.key === 'ArrowLeft' && zoom === 1) go(n - 1); if (e.key === 'ArrowRight' && zoom === 1) go(n + 1) }
  let pinch, swipe
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
  box.addEventListener('touchstart', e => { const t = e.touches; if (t.length === 2) { pinch = { gap: gap(t), zoom }; swipe = null } else if (t.length === 1) swipe = { x: t[0].clientX, y: t[0].clientY } }, { passive: true })
  box.addEventListener('touchmove', e => { const t = e.touches; if (!pinch || t.length !== 2) return; e.preventDefault(); const r = box.getBoundingClientRect(); setZoom(pinch.zoom * gap(t) / pinch.gap, (t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top) }, { passive: false })
  box.addEventListener('touchend', e => {
    if (pinch) { if (!e.touches.length) { pinch = null; draw() } return }
    const t = e.changedTouches[0], x = swipe ? t.clientX - swipe.x : 0; if (doc && zoom === 1 && Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(t.clientY - swipe.y)) go(n + (x < 0 ? 1 : -1)); swipe = null
  })
  box.addEventListener('gesturestart', e => e.preventDefault())
  let wide = 0; const watch = new ResizeObserver(() => { if (doc && wide && wide !== box.clientWidth) draw(); wide = box.clientWidth })
  d.onclose = () => { shut = true; job++; watch.disconnect(); const c = box.querySelector('canvas'); if (c) c.width = 0; doc?.loadingTask.destroy(); d.remove() }
  document.body.append(d); d.showModal(); box.focus(); watch.observe(box)
  try { const blob = await get(name); if (!blob) throw new Error('missing'); doc = await load(blob, fail); if (shut) return doc.loadingTask.destroy(); await go(page || lastPage(name) || 1) } catch (e) { fail(e) }
}
