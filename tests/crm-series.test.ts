import { expect, it } from 'vitest'
import { gerarOcorrencias, alterarSerieAPartirDe, cancelarSerieAPartirDe } from '../src/crm'
import { banco, ctx, serie } from './crm-fixtures'

it('gerarOcorrencias e idempotente e conserva o dia 31 apos meses curtos', () => {
  const s = serie(); const ocorrencias = gerarOcorrencias(s, [], ctx)
  expect(ocorrencias.map(e => e.inicio.slice(0, 10))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31'])
  expect(gerarOcorrencias(s, ocorrencias, ctx)).toEqual([])
  const bissexto = serie({ mesInicio: '2028-01', mesFim: '2028-03' })
  expect(gerarOcorrencias(bissexto, [], ctx).map(e => e.inicio.slice(0, 10))).toEqual(['2028-01-31', '2028-02-29', '2028-03-31'])
})

it('alterar serie encerra a antiga no mes anterior e move agendadas com mesmo id e historico', () => {
  const db = banco(); const s = serie(); db.series = [s]; db.eventos = gerarOcorrencias(s, [], ctx)
  db.eventos[0] = { ...db.eventos[0], status: 'realizada' }
  const antes = structuredClone(db)
  const resultado = alterarSerieAPartirDe(db, s.id, '2027-03', { horaInicio: '11:00' }, ctx, 's2')
  expect(resultado.series.find(s => s.id === 's1')?.mesFim).toBe('2027-02')
  expect(resultado.series.find(s => s.id === 's2')).toMatchObject({ mesInicio: '2027-03', serieAnteriorId: 's1' })
  expect(resultado.eventos[0]).toEqual(db.eventos[0])
  expect(resultado.eventos.map(e => e.id)).toEqual(db.eventos.map(e => e.id))
  for (const e of resultado.eventos.filter(e => e.ocorrenciaChave! >= '2027-03')) {
    expect(e.serieId).toBe('s2')
    expect(e.inicio).toContain('T11:00:00')
    expect(e.historico.at(-1)).toMatchObject({ acao: 'reagendado', em: ctx.agora, autorId: ctx.autorId })
  }
  expect(new Set(resultado.eventos.map(e => `${e.serieId}/${e.ocorrenciaChave}`)).size).toBe(resultado.eventos.length)
  expect(db).toEqual(antes)
})

it('nao duplica o mes de uma ocorrencia realizada na parte dividida', () => {
  const db = banco(); const s = serie(); db.series = [s]; db.eventos = gerarOcorrencias(s, [], ctx)
  db.eventos[2] = { ...db.eventos[2], status: 'realizada' }
  const realizada = structuredClone(db.eventos[2])
  const resultado = alterarSerieAPartirDe(db, s.id, '2027-03', { horaInicio: '11:00' }, ctx, 's2')
  expect(resultado.eventos.find(e => e.id === realizada.id)).toEqual(realizada)
  expect(resultado.eventos.filter(e => e.ocorrenciaChave === '2027-03')).toHaveLength(1)
})

it('cancelar serie cancela somente agendadas a partir do mes escolhido e preserva realizadas', () => {
  const db = banco(); const s = serie(); db.series = [s]; db.eventos = gerarOcorrencias(s, [], ctx)
  db.eventos[3] = { ...db.eventos[3], status: 'realizada' }
  const realizada = structuredClone(db.eventos[3])
  const resultado = cancelarSerieAPartirDe(db, s.id, '2027-03', ctx)
  expect(resultado.eventos.map(e => e.status)).toEqual(['agendada', 'agendada', 'cancelada', 'realizada', 'cancelada'])
  expect(resultado.eventos[3]).toEqual(realizada)
  expect(resultado.series[0].mesFim).toBe('2027-02')
  expect(resultado.eventos[2].historico.at(-1)).toMatchObject({ acao: 'status', de: 'agendada', para: 'cancelada' })
})
