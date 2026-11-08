import { expect, expectTypeOf, it } from 'vitest';
import { criarBancoVazio, NOMES_COLECOES, SCHEMA_VERSION } from '../src/domain/types';
import type { GscDatabase, NomeColecao } from '../src/domain/types';
import { novoId } from '../src/domain/ids';

it('cria banco completo com coleções vazias e configuração contratada', () => {
  const agora = '2026-11-03T14:30:00-03:00';
  const banco = criarBancoVazio({ agora, usuarioAtualId: 'consultor_1' });
  expectTypeOf(banco).toEqualTypeOf<GscDatabase>();
  expectTypeOf<Exclude<NomeColecao, typeof NOMES_COLECOES[number]>>().toEqualTypeOf<never>();
  expect(banco.schemaVersion).toBe(SCHEMA_VERSION);
  expect(banco.ambiente).toBe('demonstracao');
  expect(banco.atualizadoEm).toBe(agora);
  expect(banco.config).toEqual({ fuso: 'America/Sao_Paulo', usuarioAtualId: 'consultor_1', periodicidadePadraoDias: 30, diasDadoAntigo: 45 });
  expect(Object.keys(banco).filter(k => Array.isArray(banco[k as keyof GscDatabase]))).toEqual([...NOMES_COLECOES]);
  expect(new Set(NOMES_COLECOES).size).toBe(NOMES_COLECOES.length);
  const outro = criarBancoVazio({ agora, usuarioAtualId: 'consultor_2' });
  for (const nome of NOMES_COLECOES) {
    expect(banco[nome]).toEqual([]);
    expect(banco[nome]).not.toBe(outro[nome]);
  }
});
it('gera identificadores com prefixo e UUID', () => {
  expect(novoId('cliente')).toMatch(/^cliente_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(novoId('cliente')).not.toBe(novoId('cliente'));
});
