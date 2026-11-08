import { describe, expect, it } from 'vitest';
import { agoraInstante, compararInstantes, criarInstante, dataLocalDe, diaDaSemana, diaNoMes, diferencaDias, ehDataLocalValida, ehMesValido, epochMs, fimDoDiaLocal, hojeLocal, horaLocalDe, inicioDaSemana, inicioDoDiaLocal, listarMeses, mesDe, mesesEntre, somarDias, somarMeses, somarMesesChave, ultimoDiaDoMes } from '../src/domain/dates';

describe('calendário civil', () => {
  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-01', '0000-01-01', '2026-04-31', 'abc'])('data inválida %s', s => expect(ehDataLocalValida(s)).toBe(false));
  it('valida datas e meses', () => {
    expect(ehDataLocalValida('2028-02-29')).toBe(true);
    expect(ehDataLocalValida('0099-02-28')).toBe(true);
    expect(ehMesValido('2026-11')).toBe(true);
    expect(ehMesValido('2026-00')).toBe(false);
  });
  it.each([29, 30, 31])('limita dia %s em fevereiro e abril', dia => {
    expect(diaNoMes('2028-02', dia)).toBe('2028-02-29');
    expect(diaNoMes('2027-02', dia)).toBe('2027-02-28');
    expect(diaNoMes('2026-04', dia)).toBe(`2026-04-${Math.min(dia, 30)}`);
    expect(somarMeses(`2028-01-${dia}`, 1)).toBe('2028-02-29');
    expect(somarMeses(`2027-01-${dia}`, 1)).toBe('2027-02-28');
    expect(somarMeses(`2026-03-${dia}`, 1)).toBe(`2026-04-${Math.min(dia, 30)}`);
  });
  it('opera dias, meses e semanas sem depender do fuso do computador', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(somarMeses('2028-03-31', -1)).toBe('2028-02-29');
    expect(ultimoDiaDoMes('2028-02')).toBe(29);
    expect(somarDias('2028-02-28', 2)).toBe('2028-03-01');
    expect(diferencaDias('2028-02-28', '2028-03-01')).toBe(2);
    expect(diferencaDias('2028-03-01', '2028-02-28')).toBe(-2);
    expect(diaDaSemana('2026-11-01')).toBe(0);
    expect(inicioDaSemana('2026-11-03')).toBe('2026-11-01');
    expect(mesDe('2026-11-03')).toBe('2026-11');
    expect(somarMesesChave('2026-01', -1)).toBe('2025-12');
    expect(mesesEntre('2026-11', '2027-02')).toBe(3);
  });
  it('lista meses inclusivos', () => {
    expect(listarMeses('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(listarMeses('2026-11', '2026-11')).toEqual(['2026-11']);
    expect(listarMeses('2026-12', '2026-11')).toEqual([]);
  });
});
describe('instantes com offset via Intl', () => {
  it('usa o dia local de São Paulo', () => {
    expect(hojeLocal(new Date('2026-11-04T01:30:00Z'))).toBe('2026-11-03');
    expect(agoraInstante(new Date('2026-11-04T01:30:00Z'))).toBe('2026-11-03T22:30:00-03:00');
    expect(criarInstante('2026-11-03', '14:30')).toBe('2026-11-03T14:30:00-03:00');
    expect(inicioDoDiaLocal('2026-11-03')).toBe('2026-11-03T00:00:00-03:00');
    expect(fimDoDiaLocal('2026-11-03')).toBe('2026-11-03T23:59:59.999-03:00');
    expect(dataLocalDe('2026-11-04T01:30:00Z')).toBe('2026-11-03');
    expect(horaLocalDe('2026-11-04T01:30:00Z')).toBe('22:30');
  });
  it('calcula offsets distintos e DST por Intl', () => {
    expect(inicioDoDiaLocal('2018-11-04')).toBe('2018-11-04T01:00:00-02:00');
    expect(fimDoDiaLocal('2018-11-03')).toBe('2018-11-03T23:59:59.999-03:00');
    expect(criarInstante('2026-11-03', '14:30', 'Asia/Kolkata')).toBe('2026-11-03T14:30:00+05:30');
    expect(criarInstante('2026-07-03', '14:30', 'America/New_York')).toBe('2026-07-03T14:30:00-04:00');
    expect(() => criarInstante('2026-03-08', '02:30', 'America/New_York')).toThrow(RangeError);
    expect(criarInstante('2026-11-01', '01:30', 'America/New_York')).toBe('2026-11-01T01:30:00-04:00');
    expect(epochMs(fimDoDiaLocal('2026-03-08', 'America/New_York')) - epochMs(inicioDoDiaLocal('2026-03-08', 'America/New_York'))).toBe(23 * 3600000 - 1);
  });
  it('compara instantes absolutos e rejeita entradas inválidas', () => {
    expect(compararInstantes('2026-11-03T14:30:00-03:00', '2026-11-03T17:30:00Z')).toBe(0);
    expect(() => epochMs('2026-11-03T14:30:00')).toThrow(RangeError);
    expect(() => epochMs('2026-02-30T14:30:00Z')).toThrow(RangeError);
    expect(() => criarInstante('2026-11-03', '24:00')).toThrow(RangeError);
    expect(() => somarDias('2026-02-30', 1)).toThrow(RangeError);
  });
});
