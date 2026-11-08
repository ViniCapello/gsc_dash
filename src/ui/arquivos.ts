/** Baixa um texto como arquivo. CSV ganha BOM UTF-8 para abrir corretamente no Excel. */
export function baixarArquivo(nome: string, conteudo: string, tipo = 'text/csv;charset=utf-8'): void {
  const prefixo = tipo.startsWith('text/csv') ? '﻿' : ''
  const blob = new Blob([`${prefixo}${conteudo}`], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Lê um arquivo escolhido pelo usuário como texto UTF-8. */
export function lerArquivoTexto(arquivo: File): Promise<string> {
  return arquivo.text()
}
