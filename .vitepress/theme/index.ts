// https://vitepress.dev/guide/custom-theme
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import '@fontsource-variable/noto-sans/wght.css'
import '@fontsource-variable/noto-sans-sc/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './vendor/material-you-css/material-you.css'
import './style.css'
import './md3.css'
import NoteIndex from './NoteIndex.vue'
import Layout from './Layout.vue'

const rippleSelector = [
  '.VPButton',
  '.VPNavBarMenuLink',
  '.VPNavMenuLink',
  '.VPNavBar .VPFlyout .button',
  '.VPNavBar .VPMenu .VPMenuLink .link',
  '.VPNavScreenMenuGroup .button',
  '.VPNavScreen .VPMenuLink .link',
  '.VPSidebar .VPSidebarItem .link',
  '.VPFeature',
  '.note-index-card',
  '.VPDocFooter .pager-link',
  '.VPDocAsideOutline .outline-link',
  '.VPLocalNav .menu',
  '.VPLocalNavOutlineDropdown > button',
  '.VPLocalNavOutlineDropdown .top-link',
  '.VPLocalNavOutlineDropdown .outline-link',
  '.VPSwitch',
  'button.copy'
].join(',')

function installRipple() {
  if (typeof window === 'undefined') return
  if (document.documentElement.dataset.mdRipple === 'on') return
  document.documentElement.dataset.mdRipple = 'on'

  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const target = event.target as Element | null
      const host = target?.closest<HTMLElement>(rippleSelector)
      if (!host) return
      if (host.hasAttribute('disabled')) return
      if (host.getAttribute('aria-disabled') === 'true') return

      const rect = host.getBoundingClientRect()
      if (!rect.width || !rect.height) return

      const diameter = Math.max(rect.width, rect.height) * 2
      const wave = document.createElement('span')
      wave.className = 'md-ripple-wave'
      wave.style.width = `${diameter}px`
      wave.style.height = `${diameter}px`
      wave.style.left = `${event.clientX - rect.left - diameter / 2}px`
      wave.style.top = `${event.clientY - rect.top - diameter / 2}px`

      host.appendChild(wave)
      wave.addEventListener('animationend', () => wave.remove(), { once: true })
      window.setTimeout(() => wave.remove(), 700)
    },
    { passive: true }
  )
}

function installAppearanceSync() {
  if (typeof window === 'undefined') return
  if (document.documentElement.dataset.mdAppearanceSync === 'on') return
  document.documentElement.dataset.mdAppearanceSync = 'on'

  const sync = () => {
    const checked = String(
      document.documentElement.classList.contains('dark')
    )

    document
      .querySelectorAll<HTMLElement>('.VPSwitchAppearance')
      .forEach((el) => {
        if (el.getAttribute('aria-checked') !== checked) {
          el.setAttribute('aria-checked', checked)
        }
      })
  }

  let scheduled = false
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    window.requestAnimationFrame(() => {
      scheduled = false
      sync()
    })
  }

  // VitePress renders aria-checked=false during SSR. Starting in dark mode can
  // leave the attribute stale after hydration, so follow the actual theme
  // class and keep the switch state (including screen readers) in sync.
  new MutationObserver(schedule).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
    childList: true,
    subtree: true
  })

  schedule()
}

function syncLocalOutlineActive(menu: HTMLElement) {
  const links = Array.from(
    menu.querySelectorAll<HTMLAnchorElement>('a.outline-link')
  )
  if (!links.length) return

  const entries = links
    .map((link) => {
      const hash = link.getAttribute('href') ?? ''
      if (!hash.startsWith('#')) return null
      let id: string
      try {
        id = decodeURIComponent(hash.slice(1))
      } catch {
        id = hash.slice(1)
      }
      const el = document.getElementById(id)
      if (!el) return null
      const top = el.getBoundingClientRect().top
      const scrollMarginTop =
        Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      return { link, hash, top, scrollMarginTop }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => a.top - b.top)

  let activeLink: HTMLAnchorElement | null = null

  if (entries.length) {
    const isBottom =
      window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 2

    if (isBottom) {
      activeLink = entries.at(-1)?.link ?? null
    } else if (window.scrollY < 1) {
      if (location.hash) {
        let currentHash = location.hash
        try {
          currentHash = decodeURIComponent(location.hash)
        } catch {
          // Keep raw hash if malformed.
        }
        activeLink =
          entries.find((e) => {
            try {
              return decodeURIComponent(e.hash) === currentHash
            } catch {
              return e.hash === currentHash
            }
          })?.link ?? null
      }
    } else {
      for (const entry of entries) {
        if (entry.top > entry.scrollMarginTop + 4) break
        activeLink = entry.link
      }
    }
  }

  for (const link of links) {
    link.classList.toggle('active', link === activeLink)
  }

  if (activeLink) {
    window.requestAnimationFrame(() => {
      activeLink.scrollIntoView({ block: 'nearest' })
    })
  }
}

function installLocalOutlineActive() {
  if (typeof window === 'undefined') return
  if (document.documentElement.dataset.mdLocalOutline === 'on') return
  document.documentElement.dataset.mdLocalOutline = 'on'

  const findMenu = (node: Node): HTMLElement | null => {
    if (!(node instanceof HTMLElement)) return null
    if (node.matches('.VPLocalNavOutlineDropdown .items')) return node
    return node.querySelector<HTMLElement>('.VPLocalNavOutlineDropdown .items')
  }

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        const menu = findMenu(node)
        if (menu) {
          syncLocalOutlineActive(menu)
          return
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
}

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('NoteIndex', NoteIndex)
    installRipple()
    installAppearanceSync()
    installLocalOutlineActive()
  }
} satisfies Theme
