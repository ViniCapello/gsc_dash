import type { Cents, GscDatabase, Id, MonthKey, StatusCalculo } from '../types';
import { aplicarBp } from '../money';
import { soma } from './comum';
import { previsaoDosGrupos } from './fluxo';
import { resumoDividas } from './dividas';
import { posicoesAtuais } from './patrimonio';
import { validarAlocacoes } from './metas';
export interface MargemMensal { status: StatusCalculo; rendaRecorrente: Cents | null; gastosVida: Cents | null; servicoDividas: Cents | null; margem: Cents | null; deficit: Cents | null; capacidadeDestinacao: Cents; fontes: string[]; avisos: string[] }
export function margemMensal(db: GscDatabase, clienteId: Id, mes: MonthKey): MargemMensal {
  const dividas = resumoDividas(db, [clienteId], mes).servicoMensal;
  const rendaRecorrente = previsaoDosGrupos(db, clienteId, mes, ['receita_fixa', 'receita_variavel']), gastosVida = previsaoDosGrupos(db, clienteId, mes, ['essencial', 'discricionario', 'sazonal']);
  const completas = dividas.status === 'ok', servicoDividas = dividas.valor;
  const margem = rendaRecorrente !== null && gastosVida !== null && completas && servicoDividas !== null ? rendaRecorrente - gastosVida - servicoDividas : null;
  const status: StatusCalculo = rendaRecorrente !== null && gastosVida !== null && completas ? 'ok' : rendaRecorrente !== null || gastosVida !== null || servicoDividas !== null ? 'parcial' : 'nao_disponivel';
  return { status, rendaRecorrente, gastosVida, servicoDividas, margem, deficit: margem === null ? null : Math.max(0, -margem), capacidadeDestinacao: margem === null ? 0 : Math.max(0, margem), fontes: [`Orçamento previsto de ${mes}: receitas fixas e variáveis; gastos essenciais, discricionários e sazonais.`, 'Parcelas obrigatórias de Divida.parcela; custos financeiros do orçamento excluídos para não repetir compromissos.'], avisos: [...(rendaRecorrente === null ? ['Receitas previstas não informadas.'] : []), ...(gastosVida === null ? ['Gastos de vida previstos não informados.'] : []), ...dividas.avisos] };
}
export function distribuirMargem(margem: Cents, destinacoes: { id: Id; valorPlanejado: Cents }[]) {
  if (!Number.isSafeInteger(margem) || destinacoes.some(d => !Number.isSafeInteger(d.valorPlanejado) || d.valorPlanejado < 0)) throw new RangeError('Destinações inválidas.');
  let sobra = Math.max(0, margem); const alocado = destinacoes.map(d => { const valor = Math.min(sobra, d.valorPlanejado); sobra -= valor; return { id: d.id, valor }; });
  return { alocado, sobra, falta: soma(destinacoes.map(d => d.valorPlanejado)) - soma(alocado.map(a => a.valor)) };
}
export function coberturaReserva(db: GscDatabase, clienteId: Id, mes: MonthKey): { status: StatusCalculo; recursosAlocados: Cents; despesasEssenciaisMensais: Cents | null; meses: number | null; metaMeses: number | null; referencia: string; avisos: string[] } {
  const metas = new Set(db.metas.filter(m => m.clienteId === clienteId && m.categoria === 'reserva').map(m => m.id)), ps = posicoesAtuais(db, [clienteId]);
  const alocacoes = db.alocacoesMeta.filter(a => a.clienteId === clienteId && metas.has(a.metaId)); let recursosAlocados = 0; const avisos: string[] = [], usados = new Map<string, number>();
  for (const a of alocacoes) {
    const origem = a.origem, id = origem.tipo === 'ativo' ? origem.ativoId : origem.posicaoId, chave = `${origem.tipo}:${id}`;
    const ativo = origem.tipo === 'ativo' ? db.ativos.find(x => x.id === id) : null, posicao = origem.tipo === 'posicao' ? ps.find(p => p.posicaoId === id) : null;
    if (!(ativo?.elegivelReserva || posicao?.elegivelReserva)) { avisos.push(`Origem ${id} sem elegibilidade informada para reserva.`); continue; }
    const saldo = ativo ? ativo.valor === null ? null : aplicarBp(ativo.valor, soma(ativo.titulares.filter(t => t.clienteId === clienteId).map(t => t.participacaoBp))) : posicao?.valorMercado ?? null;
    if (saldo === null) { avisos.push(`Saldo da origem ${id} não informado.`); continue; }
    const valor = Math.min(a.valor, Math.max(0, saldo - (usados.get(chave) ?? 0))); recursosAlocados += valor; usados.set(chave, (usados.get(chave) ?? 0) + valor);
  }
  avisos.push(...validarAlocacoes(db, clienteId).filter(a => a.excesso > 0).map(a => `Origem ${a.origemChave} comprometida acima do saldo disponível.`));
  const despesasEssenciaisMensais = previsaoDosGrupos(db, clienteId, mes, ['essencial']);
  if (despesasEssenciaisMensais === null) avisos.push('Despesas essenciais previstas não informadas.');
  const status: StatusCalculo = despesasEssenciaisMensais === null ? 'nao_disponivel' : despesasEssenciaisMensais <= 0 ? 'nao_calculavel' : avisos.length ? 'parcial' : 'ok';
  return { status, recursosAlocados, despesasEssenciaisMensais, meses: despesasEssenciaisMensais !== null && despesasEssenciaisMensais > 0 ? recursosAlocados / despesasEssenciaisMensais : null, metaMeses: db.clientes.find(c => c.id === clienteId)?.metaReservaMeses ?? null, referencia: `Despesas essenciais previstas de ${mes}; somente alocações elegíveis à reserva, limitadas ao saldo informado.`, avisos };
}
