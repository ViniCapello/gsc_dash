import type { Cents, GscDatabase, Id, LocalDate, PremissasRetorno } from '../types';
import { aplicarBp, arredondarCentavos } from '../money';
import { mesesEntre } from '../dates';
import { soma } from './comum';
import { posicoesAtuais } from './patrimonio';
function taxa(pct: number) { if (!Number.isFinite(pct) || pct <= -100) throw new RangeError('Taxa deve ser finita e superior a -100%.'); }
function prazo(n: number, zero = true) { if (!Number.isSafeInteger(n) || n < (zero ? 0 : 1)) throw new RangeError('Prazo deve ser inteiro positivo.'); }
function parametros(V: number, A: number, n: number, i: number) { prazo(n); if (![V, A].every(Number.isSafeInteger) || !Number.isFinite(i) || i <= -1) throw new RangeError('Parâmetros de projeção inválidos.'); }
export function taxaAnualParaMensal(anualPct: number): number { taxa(anualPct); return Math.expm1(Math.log1p(anualPct / 100) / 12); }
export function retornoRealAnual(nominalPct: number, inflacaoPct: number): number { taxa(nominalPct); taxa(inflacaoPct); return (1 + nominalPct / 100) / (1 + inflacaoPct / 100) - 1; }
export function taxaMensalDasPremissas(p: PremissasRetorno): number { return p.modo === 'real' ? taxaAnualParaMensal(p.retornoRealAnualPct) : taxaAnualParaMensal(retornoRealAnual(p.retornoNominalLiquidoAnualPct, p.inflacaoAnualPct) * 100); }
function fatores(n: number, i: number) { const crescimento = Math.exp(n * Math.log1p(i)); return { crescimento, serie: i === 0 ? n : Math.expm1(n * Math.log1p(i)) / i }; }
export function saldoProjetado(V: Cents, A: Cents, n: number, i: number): Cents { parametros(V, A, n, i); const f = fatores(n, i); return arredondarCentavos(V * f.crescimento + A * f.serie); }
export function aporteNecessario(M: Cents, V: Cents, n: number, i: number): Cents { parametros(M, V, n, i); prazo(n, false); const f = fatores(n, i); return arredondarCentavos(Math.max(0, (M - V * f.crescimento) / f.serie)); }
export function mesesParaMeta(M: Cents, V: Cents, A: Cents, i: number, maxMeses = 1200): number | null { parametros(V, A, maxMeses, i); if (!Number.isSafeInteger(M)) throw new RangeError('Alvo inválido.'); if (V >= M) return 0; for (let n = 1; n <= maxMeses; n++) { const f = fatores(n, i), saldo = V * f.crescimento + A * f.serie; if (saldo >= M - 1e-7) return n; if (!Number.isFinite(saldo)) return saldo > 0 ? n : null; } return null; }
export function serieProjecao(V: Cents, A: Cents, n: number, i: number): { mes: number; saldo: Cents }[] { parametros(V, A, n, i); return Array.from({ length: n + 1 }, (_, mes) => ({ mes, saldo: saldoProjetado(V, A, mes, i) })); }
export interface ProgressoMeta { metaId: Id; reservado: Cents; progresso: number | null; excedente: Cents; distancia: Cents | null; mesesRestantes: number | null; aporteNecessario: Cents | null; aportePlanejado: Cents | null; diferencaAporte: Cents | null; situacao: 'ok' | 'prazo_encerrado' | 'sem_alvo' | 'concluida' | 'dados_insuficientes'; avisos: string[]; premissas: string[] }
export function progressoMeta(db: GscDatabase, metaId: Id, hoje: LocalDate, premissas: PremissasRetorno = { modo: 'real', retornoRealAnualPct: 0 }): ProgressoMeta {
  const m = db.metas.find(m => m.id === metaId), reservado = soma(db.alocacoesMeta.filter(a => a.metaId === metaId).map(a => a.valor));
  const r: ProgressoMeta = { metaId, reservado, progresso: null, excedente: 0, distancia: null, mesesRestantes: null, aporteNecessario: null, aportePlanejado: m?.aportePlanejadoMensal ?? null, diferencaAporte: null, situacao: 'dados_insuficientes', avisos: [], premissas: ['Valores em reais de hoje; aportes constantes no fim de cada mês.', 'Prazo em meses pela diferença entre os meses civis; nenhum aporte imediato é presumido.', premissas.modo === 'real' ? `Retorno real anual: ${premissas.retornoRealAnualPct}%.` : `Retorno nominal líquido anual: ${premissas.retornoNominalLiquidoAnualPct}%; inflação anual: ${premissas.inflacaoAnualPct}%; retorno real pela razão dos fatores.`] };
  if (!m) { r.avisos.push('Meta não encontrada.'); return r; }
  if (m.valorAlvo === null || m.valorAlvo <= 0) { r.situacao = 'sem_alvo'; r.avisos.push('Valor-alvo ausente ou não positivo; progresso não calculável.'); return r; }
  r.progresso = reservado / m.valorAlvo; r.excedente = Math.max(0, reservado - m.valorAlvo); r.distancia = Math.max(0, m.valorAlvo - reservado);
  r.mesesRestantes = m.prazo === null ? null : Math.max(0, mesesEntre(hoje.slice(0, 7), m.prazo.slice(0, 7)));
  if (reservado >= m.valorAlvo || m.status === 'concluida') { r.situacao = 'concluida'; r.aporteNecessario = 0; }
  else if (m.prazo !== null && (m.prazo <= hoje || r.mesesRestantes === 0)) { r.situacao = 'prazo_encerrado'; r.avisos.push('Não há meses completos para aportes até o prazo.'); }
  else if (r.mesesRestantes === null) r.avisos.push('Prazo não informado.');
  else { r.situacao = 'ok'; r.aporteNecessario = aporteNecessario(m.valorAlvo, reservado, r.mesesRestantes, taxaMensalDasPremissas(premissas)); }
  r.diferencaAporte = r.aporteNecessario !== null && r.aportePlanejado !== null ? r.aportePlanejado - r.aporteNecessario : null;
  if (r.aportePlanejado === null) r.avisos.push('Aporte planejado não informado.');
  r.avisos.push(...validarAlocacoes(db, m.clienteId).filter(a => a.excesso > 0).map(a => `Alocações excedem ${a.descricao} em ${a.excesso} centavos.`));
  return r;
}
export function validarAlocacoes(db: GscDatabase, clienteId: Id): { origemChave: string; descricao: string; disponivel: Cents | null; alocado: Cents; excesso: Cents }[] {
  const grupos = new Map<string, { descricao: string; disponivel: number | null; alocado: number }>();
  for (const a of db.alocacoesMeta.filter(a => a.clienteId === clienteId)) {
    const origem = a.origem, id = origem.tipo === 'ativo' ? origem.ativoId : origem.posicaoId, chave = `${origem.tipo}:${id}`;
    if (!grupos.has(chave)) {
      const ativo = origem.tipo === 'ativo' ? db.ativos.find(x => x.id === id) : null, posicao = origem.tipo === 'posicao' ? posicoesAtuais(db, [clienteId]).find(p => p.posicaoId === id) : null;
      const disponivel = ativo ? ativo.valor === null ? null : aplicarBp(ativo.valor, soma(ativo.titulares.filter(t => t.clienteId === clienteId).map(t => t.participacaoBp))) : posicao?.valorMercado ?? null;
      grupos.set(chave, { descricao: ativo?.descricao ?? posicao?.ativo ?? id, disponivel, alocado: 0 });
    }
    grupos.get(chave)!.alocado += a.valor;
  }
  return [...grupos].map(([origemChave, g]) => ({ origemChave, ...g, excesso: g.disponivel === null ? 0 : Math.max(0, g.alocado - g.disponivel) }));
}
export function necessidadeTotalAportes(db: GscDatabase, clienteId: Id, hoje: LocalDate, premissas?: PremissasRetorno) { const porMeta = db.metas.filter(m => m.clienteId === clienteId && m.status === 'ativa' && m.categoria !== 'sair_divida').map(m => ({ metaId: m.id, valor: progressoMeta(db, m.id, hoje, premissas).aporteNecessario })); return { total: soma(porMeta.map(m => m.valor ?? 0)), porMeta }; }
