import type { Cents, LocalDate, MonthKey, StatusCalculo } from '../types';
import { diaNoMes, ultimoDiaDoMes } from '../dates';
export interface Periodo { inicio: LocalDate; fim: LocalDate }
export interface Indicador { status: StatusCalculo; valor: Cents | null; avisos: string[] }
export function periodoDoMes(mes: MonthKey): Periodo { return { inicio: diaNoMes(mes, 1), fim: diaNoMes(mes, ultimoDiaDoMes(mes)) }; }
export function periodoDosMeses(de: MonthKey, ate: MonthKey): Periodo { if (de > ate) throw new RangeError('Período invertido.'); return { inicio: periodoDoMes(de).inicio, fim: periodoDoMes(ate).fim }; }
export const noPeriodo = (data: LocalDate, p: Periodo): boolean => data >= p.inicio && data <= p.fim;
export const soma = (valores: readonly number[]): number => valores.reduce((a, b) => a + b, 0);
export function indicador(valores: (number | null)[], nomes: string[]): Indicador {
  const ausentes = valores.flatMap((v, i) => v === null ? [nomes[i]] : []);
  return { status: ausentes.length ? (ausentes.length === valores.length ? 'nao_disponivel' : 'parcial') : 'ok', valor: valores.length && ausentes.length === valores.length ? null : soma(valores.filter((v): v is number => v !== null)), avisos: ausentes.map(n => `${n}: não informado.`) };
}
