import { API_LATEST } from '../config'

const $$ = <T extends Element = HTMLElement>(sel: string) => Array.from(document.querySelectorAll<T>(sel))
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

/* ───────── Revelado al hacer scroll ───────── */
const reveal = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      e.target.classList.add('in')
      reveal.unobserve(e.target)
    }
  },
  { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
)
$$('[data-reveal]').forEach((el) => reveal.observe(el))

/* ───────── Scroll: barra de progreso, nav y inclinación del hero ───────── */
const nav = document.getElementById('nav')
const tilt = document.getElementById('tilt')
let ticking = false
function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    const y = window.scrollY
    const max = document.documentElement.scrollHeight - innerHeight
    document.documentElement.style.setProperty('--scroll', String(max > 0 ? y / max : 0))
    nav?.classList.toggle('scrolled', y > 12)
    if (tilt && !reduce) tilt.style.setProperty('--p', String(Math.min(1, Math.max(0, y / 520))))
    ticking = false
  })
}
addEventListener('scroll', onScroll, { passive: true })
onScroll()

/* ───────── Pasos: la escena sigue al paso visible ───────── */
const device = document.getElementById('device')
const steps = $$('.step')
if (device && steps.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        steps.forEach((s) => s.classList.toggle('active', s === e.target))
        device.dataset.scene = (e.target as HTMLElement).dataset.step ?? '1'
      }
    },
    { rootMargin: '-42% 0px -42% 0px' },
  )
  steps.forEach((s) => io.observe(s))
}

/* ───────── Maqueta de la app: se escala al ancho disponible (diseño base 1000 px) ───────── */
const mocks = $$('.ap-scale')
const fit = (el: HTMLElement) => {
  const w = el.clientWidth
  if (!w) return
  el.style.setProperty('--s', String(Math.min(w / 1000, 1.15)))
  el.dataset.ready = ''
}
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target as HTMLElement)))
  mocks.forEach((el) => ro.observe(el))
}
mocks.forEach(fit)
addEventListener('resize', () => mocks.forEach(fit), { passive: true })

/* ───────── Tema claro/oscuro: la página y la maqueta de la app van sincronizadas ───────── */
const root = document.documentElement
const isLight = () => root.dataset.theme === 'light'
function applyTheme(light: boolean, save = true) {
  root.dataset.theme = light ? 'light' : 'dark'
  $$('.ap').forEach((ap) => ap.classList.toggle('dark', !light))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f6f6fb' : '#08080f')
  if (!save) return
  try {
    localStorage.setItem('gituby:web-theme', light ? 'light' : 'dark')
  } catch {
    /* sin almacenamiento: el cambio solo dura esta visita */
  }
}
applyTheme(isLight(), false)
$$('[data-theme-toggle], [data-ap-theme]').forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(!isLight()))
})

/* ───────── Brillo que sigue al cursor en las funciones ───────── */
$$('.feature').forEach((el) => {
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${(e as PointerEvent).clientX - r.left}px`)
    el.style.setProperty('--my', `${(e as PointerEvent).clientY - r.top}px`)
  })
})

/* ───────── Contadores ───────── */
const counter = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      counter.unobserve(e.target)
      const el = e.target as HTMLElement
      const to = Number(el.dataset.count ?? 0)
      if (reduce || to === 0) {
        el.textContent = String(to)
        continue
      }
      const t0 = performance.now()
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 1400)
        el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 4))))
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }
  },
  { threshold: 0.6 },
)
$$('[data-count]').forEach((el) => counter.observe(el))

/* ───────── Descarga: busca el último release en GitHub ───────── */
interface Asset {
  name: string
  size: number
  browser_download_url: string
}
async function loadRelease() {
  try {
    const res = await fetch(API_LATEST, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) return
    const rel = (await res.json()) as { tag_name: string; assets: Asset[] }
    const find = (test: (n: string) => boolean) => rel.assets.find((a) => test(a.name.toLowerCase()))
    const deb = find((n) => n.endsWith('.deb'))
    const files: Record<string, Asset | undefined> = {
      linux: deb,
      appimage: find((n) => n.endsWith('.appimage')),
      windows: find((n) => n.endsWith('-setup.exe') || n.endsWith('.exe')),
      portable: find((n) => n.endsWith('_portable.zip')),
      mac: find((n) => n.endsWith('.dmg') && n.includes('aarch64')),
      'mac-intel': find((n) => n.endsWith('.dmg') && !n.includes('aarch64')),
    }
    /* Cada botón apunta al archivo directo; si falta alguno, se queda en la página de releases */
    $$<HTMLAnchorElement>('[data-dl]').forEach((a) => {
      const f = files[a.dataset.dl ?? '']
      if (f) a.href = f.browser_download_url
    })
    const version = rel.tag_name
    $$('[data-version]').forEach((el) => (el.textContent = version))
    $$('[data-version-btn]').forEach((el) => (el.textContent = version))
    if (deb) {
      $$('[data-filename]').forEach((el) => (el.textContent = deb.name))
      const mb = (deb.size / 1024 / 1024).toFixed(1).replace('.', ',')
      $$('[data-size]').forEach((el) => (el.textContent = `${mb} MB · gratis y de código abierto`))
    }
  } catch {
    /* Sin red o límite de la API: los botones siguen llevando a la página de releases */
  }
}
void loadRelease()

/* ───────── Copiar comando ───────── */
const copy = document.getElementById('copy')
copy?.addEventListener('click', async () => {
  const cmd = `sudo apt install ./${document.querySelector('[data-filename]')?.textContent ?? ''}`
  try {
    await navigator.clipboard.writeText(cmd)
  } catch {
    return
  }
  const label = copy.querySelector('span')
  copy.classList.add('done')
  if (label) label.textContent = '¡Copiado!'
  setTimeout(() => {
    copy.classList.remove('done')
    if (label) label.textContent = 'Copiar'
  }, 1800)
})
