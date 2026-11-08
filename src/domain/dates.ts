import type { Instant, LocalDate, MonthKey } from './types';

export const FUSO_PADRAO = 'America/Sao_Paulo';
const DIA_MS = 86400000;
const pad = (n: number, tamanho = 2): string => String(n).padStart(tamanho, '0');
function civilUtc(ano: number, mes: number, dia: number): Date {
  const d = new Date(0);
  d.setUTCFullYear(ano, mes - 1, dia);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}
function formatarData(d: Date): LocalDate {
  const ano = d.getUTCFullYear();
  if (ano < 1 || ano > 9999) throw new RangeError('Ano fora do intervalo 0001..9999.');
  return `${pad(ano, 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export function ehMesValido(s: string): boolean { return /^\d{4}-(0[1-9]|1[0-2])$/.test(s) && Number(s.slice(0, 4)) >= 1; }
export function ehDataLocalValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !ehMesValido(s.slice(0, 7))) return false;
  const [ano, mes, dia] = s.split('-').map(Number);
  return dia >= 1 && dia <= civilUtc(ano, mes + 1, 0).getUTCDate();
}
function dataUtc(data: LocalDate): Date {
  if (!ehDataLocalValida(data)) throw new RangeError('Data local inválida; use YYYY-MM-DD.');
  const [ano, mes, dia] = data.split('-').map(Number);
  return civilUtc(ano, mes, dia);
}
function exigirMes(mes: MonthKey): void { if (!ehMesValido(mes)) throw new RangeError('Mês inválido; use YYYY-MM.'); }
function inteiro(n: number): void { if (!Number.isSafeInteger(n)) throw new RangeError('Informe um inteiro seguro.'); }
function partes(d: Date, fuso: string): Record<string, string> {
  if (!Number.isFinite(d.getTime())) throw new RangeError('Instante inválido.');
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map(p => [p.type, p.value]));
}
function offsetMs(d: Date, fuso: string): number {
  const p = partes(d, fuso);
  const civil = civilUtc(Number(p.year), Number(p.month), Number(p.day));
  civil.setUTCHours(Number(p.hour), Number(p.minute), Number(p.second), 0);
  return civil.getTime() - Math.floor(d.getTime() / 1000) * 1000;
}
function formatarInstante(d: Date, fuso: string, milissegundos = false): Instant {
  const p = partes(d, fuso);
  const offset = offsetMs(d, fuso) / 60000;
  if (!Number.isInteger(offset)) throw new RangeError('Offset histórico com segundos não suportado.');
  const abs = Math.abs(offset);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${milissegundos ? `.${pad(d.getUTCMilliseconds(), 3)}` : ''}${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
export function hojeLocal(agora = new Date(), fuso = FUSO_PADRAO): LocalDate {
  const p = partes(agora, fuso);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}`;
}
export function agoraInstante(agora = new Date(), fuso = FUSO_PADRAO): Instant { return formatarInstante(agora, fuso); }
export function epochMs(instante: Instant): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(instante)
    || !ehDataLocalValida(instante.slice(0, 10)) || !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d/.test(instante.slice(11))) throw new RangeError('Instante inválido; informe ISO-8601 com offset explícito.');
  const ms = Date.parse(instante);
  if (!Number.isFinite(ms)) throw new RangeError('Instante inválido.');
  return ms;
}
export function dataLocalDe(instante: Instant, fuso = FUSO_PADRAO): LocalDate { return hojeLocal(new Date(epochMs(instante)), fuso); }
export function horaLocalDe(instante: Instant, fuso = FUSO_PADRAO): string {
  const p = partes(new Date(epochMs(instante)), fuso);
  return `${p.hour}:${p.minute}`;
}
/** Horários inexistentes são rejeitados. Em sobreposição por DST, escolhe
 * a primeira ocorrência cronológica. Offsets são sempre obtidos via Intl. */
export function criarInstante(data: LocalDate, hora: string, fuso = FUSO_PADRAO): Instant {
  const civil = dataUtc(data);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new RangeError('Hora inválida; use HH:mm.');
  const [h, m] = hora.split(':').map(Number);
  civil.setUTCHours(h, m);
  const alvo = civil.getTime();
  const offsets = new Set([-2, -1, 0, 1, 2].map(d => offsetMs(new Date(alvo + d * DIA_MS), fuso)));
  const candidatos = [...offsets].map(offset => alvo - offset).filter(ms => {
    const d = new Date(ms);
    const p = partes(d, fuso);
    return hojeLocal(d, fuso) === data && `${p.hour}:${p.minute}` === hora;
  }).sort((a, b) => a - b);
  if (!candidatos.length) throw new RangeError('Horário local inexistente neste fuso.');
  return formatarInstante(new Date(candidatos[0]), fuso);
}
/** Primeiro instante do dia civil, inclusive quando DST elimina a meia-noite.
 * Um dia civil inteiramente suprimido pelo fuso é rejeitado. */
export function inicioDoDiaLocal(data: LocalDate, fuso = FUSO_PADRAO): Instant {
  const alvo = dataUtc(data).getTime();
  let inicio = alvo - 2 * DIA_MS;
  let fim = alvo + 2 * DIA_MS;
  while (inicio < fim) {
    const meio = Math.floor((inicio + fim) / 2);
    if (hojeLocal(new Date(meio), fuso) < data) inicio = meio + 1;
    else fim = meio;
  }
  if (hojeLocal(new Date(inicio), fuso) !== data) throw new RangeError('Dia local inexistente neste fuso.');
  return formatarInstante(new Date(inicio), fuso);
}
/** Último milissegundo anterior ao início do próximo dia civil. */
export function fimDoDiaLocal(data: LocalDate, fuso = FUSO_PADRAO): Instant {
  return formatarInstante(new Date(epochMs(inicioDoDiaLocal(somarDias(data, 1), fuso)) - 1), fuso, true);
}
export function compararInstantes(a: Instant, b: Instant): number { return Math.sign(epochMs(a) - epochMs(b)); }
export function somarDias(data: LocalDate, n: number): LocalDate {
  inteiro(n);
  const d = dataUtc(data);
  d.setUTCDate(d.getUTCDate() + n);
  return formatarData(d);
}
export function diferencaDias(a: LocalDate, b: LocalDate): number { return (dataUtc(b).getTime() - dataUtc(a).getTime()) / DIA_MS; }
export function ultimoDiaDoMes(mes: MonthKey): number {
  exigirMes(mes);
  return civilUtc(Number(mes.slice(0, 4)), Number(mes.slice(5)) + 1, 0).getUTCDate();
}
export function diaNoMes(mes: MonthKey, dia: number): LocalDate {
  inteiro(dia);
  return `${mes}-${pad(Math.max(1, Math.min(dia, ultimoDiaDoMes(mes))))}`;
}
export function mesDe(data: LocalDate): MonthKey { dataUtc(data); return data.slice(0, 7); }
export function somarMesesChave(mes: MonthKey, n: number): MonthKey {
  exigirMes(mes); inteiro(n);
  const d = dataUtc(`${mes}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return formatarData(d).slice(0, 7);
}
export function somarMeses(data: LocalDate, n: number): LocalDate { return diaNoMes(somarMesesChave(mesDe(data), n), Number(data.slice(8))); }
export function mesesEntre(a: MonthKey, b: MonthKey): number {
  exigirMes(a); exigirMes(b);
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
}
export function listarMeses(inicio: MonthKey, fim: MonthKey): MonthKey[] {
  const quantidade = mesesEntre(inicio, fim);
  return Array.from({ length: Math.max(0, quantidade + 1) }, (_, i) => somarMesesChave(inicio, i));
}
export function diaDaSemana(data: LocalDate): number { return dataUtc(data).getUTCDay(); }
export function inicioDaSemana(data: LocalDate): LocalDate { return somarDias(data, -diaDaSemana(data)); }
