import { expect, it } from 'vitest';
import { indicador, periodoDoMes, periodoDosMeses } from '../src/domain';
it('períodos são inclusivos e respeitam fevereiro bissexto', () => { expect(periodoDoMes('2024-02')).toEqual({ inicio: '2024-02-01', fim: '2024-02-29' }); expect(periodoDosMeses('2026-11', '2027-01').fim).toBe('2027-01-31'); expect(() => periodoDosMeses('2027-01', '2026-11')).toThrow(); });
it('indicadores preservam desconhecidos e nomeiam componentes ausentes', () => { expect(indicador([null], ['Saldo'])).toEqual({ status: 'nao_disponivel', valor: null, avisos: ['Saldo: não informado.'] }); expect(indicador([100, null], ['Caixa', 'Dívida'])).toMatchObject({ status: 'parcial', valor: 100, avisos: ['Dívida: não informado.'] }); });
