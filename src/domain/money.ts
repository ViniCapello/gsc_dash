/** Aritmética inteira exata em centavos. Frações são arredondadas HALF AWAY
 * FROM ZERO uma única vez ao final de cada resultado monetário. Produtos
 * inteiros usam bigint para evitar perda intermediária de precisão. */
import type { Bp, Cents } from './types';

export type ResultadoParse<T> = { ok: true; valor: T } | { ok: false; erro: string };

function inteiroSeguro(n: number): number {
  if (!Number.isSafeInteger(n)) throw new RangeError('Valor fora do intervalo inteiro seguro.');
  return n === 0 ? 0 : n;
}
function fracao(n: number): [bigint, bigint] {
  if (!Number.isFinite(n)) throw new RangeError('Informe um número finito.');
  const [mantissa, expoente = '0'] = n.toString().toLowerCase().split('e');
  const casas = mantissa.includes('.') ? mantissa.length - mantissa.indexOf('.') - 1 : 0;
  const escala = casas - Number(expoente);
  const valor = BigInt(mantissa.replace('.', ''));
  return escala >= 0 ? [valor, 10n ** BigInt(escala)] : [valor * 10n ** BigInt(-escala), 1n];
}
function dividirArredondando(n: bigint, d: bigint): number {
  const sinal = n < 0n ? -1n : 1n;
  const abs = n * sinal;
  return inteiroSeguro(Number(sinal * (abs / d + (2n * (abs % d) >= d ? 1n : 0n))));
}
function escalar(n: number, fator: number): number {
  const [numerador, denominador] = fracao(n);
  return dividirArredondando(numerador * BigInt(fator), denominador);
}
export function arredondarCentavos(x: number): Cents { return escalar(x, 1); }
export function reaisParaCentavos(reais: number): Cents { return escalar(reais, 100); }
export function centavosParaReais(c: Cents): number { return inteiroSeguro(c) / 100; }

function parseCentavos(texto: string): ResultadoParse<Cents> {
  const negativo = texto.startsWith('-');
  const [inteiros, decimais = ''] = texto.replace(/^-/, '').split(',');
  const valor = BigInt(inteiros) * 100n + BigInt(decimais.padEnd(2, '0'));
  try { return { ok: true, valor: inteiroSeguro(Number(negativo ? -valor : valor)) }; }
  catch { return { ok: false, erro: 'Valor fora do intervalo seguro de centavos.' }; }
}
export function parseValorCsv(texto: string): ResultadoParse<Cents> {
  const s = texto.trim();
  if (!/^-?\d+(?:,\d{1,2})?$/.test(s)) return { ok: false, erro: 'Use valor com vírgula decimal, até duas casas e sem separador de milhar (ex.: 1234,56).' };
  return parseCentavos(s);
}
/** Ponto é exclusivamente separador de milhar com grupos de três dígitos.
 * Assim 1.234 significa 1234 reais; ponto decimal não é aceito. */
export function parseValorDigitado(texto: string): ResultadoParse<Cents> {
  const s = texto.trim().replace(/^R\$\s*/, '');
  if (!/^-?(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s)) return { ok: false, erro: 'Informe um valor brasileiro válido (ex.: R$ 1.234,56). Ponto separa milhares e vírgula separa centavos.' };
  return parseCentavos(s.replace(/\./g, ''));
}
export function parsePercentualBR(texto: string): ResultadoParse<number> {
  const s = texto.trim();
  if (!/^-?\d+(?:,\d+)?$/.test(s)) return { ok: false, erro: 'Informe o percentual com vírgula decimal e sem símbolo %.' };
  const valor = Number(s.replace(',', '.'));
  return Number.isFinite(valor) ? { ok: true, valor } : { ok: false, erro: 'Percentual fora do intervalo numérico.' };
}
export function percentualParaBp(pct: number): Bp { return escalar(pct, 100); }
export function bpParaPercentual(bp: Bp): number { return inteiroSeguro(bp) / 100; }
export function aplicarBp(valor: Cents, bp: Bp): Cents {
  return dividirArredondando(BigInt(inteiroSeguro(valor)) * BigInt(inteiroSeguro(bp)), 10000n);
}
export function somarConhecidos(valores: readonly (Cents | null)[]): { total: Cents; desconhecidos: number } {
  let total = 0n;
  let desconhecidos = 0;
  for (const valor of valores) {
    if (valor === null) desconhecidos++;
    else total += BigInt(inteiroSeguro(valor));
  }
  return { total: inteiroSeguro(Number(total)), desconhecidos };
}
