import { describe, expect, it } from 'vitest'
import { criarBancoDemonstracao, desfazerPagamentoFatura, excluirComDependencias, pagarFatura } from '../src/domain'
import { desfazerPagamentoDaFatura, excluirRegistro } from '../src/store/acoes'

const agora = '2026-11-01T10:00:00-03:00'
const ctx = { agora: '2026-11-02T10:00:00-03:00', autorId: 'responsavel_ficticio' }
const banco = () => criarBancoDemonstracao({ hoje: '2026-11-01', agora })
const bancoComFaturaAberta = () => {
  const db = banco()
  return desfazerPagamentoFatura(db, db.faturas[0].id, { agora }).db
}

describe('ações de exclusão do estado', () => {
  it('excluirRegistro aplica as dependências e a data do contexto sem alterar a entrada', () => {
    const db = banco()
    const alvo = { colecao: 'ativos' as const, id: db.ativos[0].id }
    db.lancamentos[0].ativoId = alvo.id
    const antes = structuredClone(db)
    const resultado = excluirRegistro(db, alvo, ctx)
    expect(resultado).toEqual(excluirComDependencias(db, alvo, ctx.agora))
    expect(resultado).not.toBe(db)
    expect(resultado.lancamentos[0]).toMatchObject({ ativoId: null, atualizadoEm: ctx.agora })
    expect(resultado.ativos.some(c => c.id === alvo.id)).toBe(false)
    expect(db).toEqual(antes)
  })

  it('excluirRegistro bloqueado preserva a identidade do banco com fatura paga', () => {
    const db = bancoComFaturaAberta()
    const fatura = db.faturas.find(f => f.status === 'aberta')!
    const pago = pagarFatura(db, fatura.id, { data: '2026-11-01', agora })
    expect(pago.criados.length).toBeGreaterThan(0)
    const alvo = { colecao: 'lancamentos' as const, id: pago.criados[0].id }
    expect(excluirRegistro(pago.db, alvo, ctx)).toBe(pago.db)
    expect(excluirRegistro(pago.db, alvo, ctx)).toBe(excluirComDependencias(pago.db, alvo, ctx.agora))
  })

  it('desfaz o pagamento, reabre a fatura e remove somente seus lançamentos', () => {
    const db = bancoComFaturaAberta()
    const fatura = db.faturas.find(f => f.status === 'aberta')!
    const pago = pagarFatura(db, fatura.id, { data: '2026-11-01', agora })
    expect(pago.criados.length).toBeGreaterThan(0)
    expect(pago.db.faturas.find(f => f.id === fatura.id)?.status).toBe('paga')
    const antes = structuredClone(pago.db)
    const resultado = desfazerPagamentoDaFatura(pago.db, fatura.id, ctx)
    expect(resultado.faturas.find(f => f.id === fatura.id)).toMatchObject({ status: 'aberta', valorPago: null, pagaEm: null, atualizadoEm: ctx.agora })
    expect(resultado.lancamentos.some(l => l.faturaId === fatura.id)).toBe(false)
    expect(resultado.lancamentos).toEqual(pago.db.lancamentos.filter(l => l.faturaId !== fatura.id))
    expect(pago.db).toEqual(antes)
  })

  it('desfazer uma fatura já aberta devolve o mesmo banco', () => {
    const db = bancoComFaturaAberta()
    const fatura = db.faturas.find(f => f.status === 'aberta')!
    expect(desfazerPagamentoDaFatura(db, fatura.id, ctx)).toBe(db)
  })
})
