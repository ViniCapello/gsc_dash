import { describe, expect, it } from 'vitest';
import { aplicarBp, arredondarCentavos, bpParaPercentual, centavosParaReais, parsePercentualBR, parseValorCsv, parseValorDigitado, percentualParaBp, reaisParaCentavos, somarConhecidos } from '../src/domain/money';

describe('valores brasileiros', () => {
  it.each([['1234,56', 123456], ['  -50,1  ', -5010], ['0', 0], ['1234', 123400], ['0,01', 1]])('CSV %s', (s, valor) => {
    expect(parseValorCsv(s)).toEqual({ ok: true, valor });
  });
  it.each(['1.234,56', '1234.56', '1,234', 'abc', '', '1,', '+1', 'R$ 1', '9007199254740992'])('rejeita CSV %s', s => {
    const resultado = parseValorCsv(s);
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.erro.length).toBeGreaterThan(10);
  });
  it.each([['R$ 1.234,56', 123456], ['1234,56', 123456], ['1234', 123400], ['-50', -5000], [' 1.234 ', 123400], ['R$ -1.234,56', -123456]])('digitado %s', (s, valor) => {
    expect(parseValorDigitado(s)).toEqual({ ok: true, valor });
  });
  it.each(['1.23', '12.34,56', '1,234', '1 234', '--50', '', 'R$ abc', '1,2,3'])('rejeita digitado %s', s => {
    expect(parseValorDigitado(s).ok).toBe(false);
  });
  it('percentuais não são frações', () => {
    expect(parsePercentualBR('33,33')).toEqual({ ok: true, valor: 33.33 });
    expect(parsePercentualBR('50')).toEqual({ ok: true, valor: 50 });
    expect(parsePercentualBR('33.33').ok).toBe(false);
    expect(parsePercentualBR('50%').ok).toBe(false);
    expect(percentualParaBp(33.335)).toBe(3334);
    expect(bpParaPercentual(3333)).toBe(33.33);
  });
});
describe('centavos exatos', () => {
  it.each([[1, 5000, 1], [-1, 5000, -1], [3, 5000, 2], [-3, 5000, -2], [1, 4999, 0], [10000, 3333, 3333]])('aplicarBp(%s, %s)', (valor, bp, esperado) => {
    // Meio centavo afasta-se do zero, inclusive para valores negativos.
    expect(aplicarBp(valor, bp)).toBe(esperado);
  });
  it('não perde precisão em produtos inteiros intermediários', () => {
    expect(aplicarBp(Number.MAX_SAFE_INTEGER, 10000)).toBe(Number.MAX_SAFE_INTEGER);
    expect(somarConhecidos([Number.MAX_SAFE_INTEGER, 1, -1])).toEqual({ total: Number.MAX_SAFE_INTEGER, desconhecidos: 0 });
  });
  it('converte e arredonda uma vez', () => {
    expect(reaisParaCentavos(1.005)).toBe(101);
    expect(reaisParaCentavos(-1.005)).toBe(-101);
    expect(centavosParaReais(123456)).toBe(1234.56);
    expect(arredondarCentavos(-0.5)).toBe(-1);
    expect(Object.is(arredondarCentavos(-0.1), -0)).toBe(false);
  });
  it('preserva quantidade desconhecida', () => {
    expect(somarConhecidos([100, null, -20, null, 0])).toEqual({ total: 80, desconhecidos: 2 });
    expect(somarConhecidos([])).toEqual({ total: 0, desconhecidos: 0 });
    expect(somarConhecidos([null])).toEqual({ total: 0, desconhecidos: 1 });
  });
  it('rejeita números inválidos e resultados inseguros', () => {
    expect(() => arredondarCentavos(Infinity)).toThrow(RangeError);
    expect(() => aplicarBp(0.5, 5000)).toThrow(RangeError);
    expect(() => reaisParaCentavos(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
  });
});
