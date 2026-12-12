// Ficha histórica anclada en la franja superior. HTML/CSS sin framework.
// Uso: const card = createCard(document.body); card.show({ title, years, lines }); card.hide()

export interface CardData {
  title: string
  years: string
  /** Máximo 2 líneas; se recorta el resto. */
  lines: string[]
}

export function createCard(parent: HTMLElement) {
  const el = document.createElement('aside')
  el.className = 'tcx-card'
  el.setAttribute('role', 'status')
  el.setAttribute('aria-live', 'polite')
  el.hidden = true
  el.innerHTML =
    '<h1 class="tcx-card__title"></h1><p class="tcx-card__years"></p><p class="tcx-card__text"></p>'
  parent.appendChild(el)
  const q = (s: string) => el.querySelector(s) as HTMLElement

  return {
    el,
    show(d: CardData) {
      q('.tcx-card__title').textContent = d.title
      q('.tcx-card__years').textContent = d.years
      q('.tcx-card__text').textContent = d.lines.slice(0, 2).join(' ')
      el.hidden = false
    },
    hide() {
      el.hidden = true
    },
  }
}
