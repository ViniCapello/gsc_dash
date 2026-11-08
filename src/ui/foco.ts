/** Elementos que participam da navegação sequencial, na ordem do navegador. */
export function elementosFocaveis(raiz: HTMLElement): HTMLElement[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>(
    'a[href], area[href], button, input, select, textarea, [tabindex], [contenteditable="true"], summary, audio[controls], video[controls]',
  )).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled, input[type="hidden"]') &&
    !el.closest('[inert], [hidden]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
    .sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity))
}

/** Pode ser chamado após os erros do formulário terem sido renderizados. */
export function focarPrimeiroErro(form: HTMLFormElement): void {
  const candidatos = form.querySelectorAll<HTMLElement>(
    '[aria-invalid="true"], input:invalid, select:invalid, textarea:invalid, .campo-invalido input, .campo-invalido select, .campo-invalido textarea',
  )
  for (const el of candidatos) {
    if (!el.matches(':disabled, input[type="hidden"]') && !el.closest('[inert], [hidden]') && el.getClientRects().length > 0) {
      el.focus()
      if (document.activeElement === el) return
    }
  }
}
