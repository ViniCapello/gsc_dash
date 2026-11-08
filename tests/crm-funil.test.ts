import { expect, it } from 'vitest';
import { honorariosPorEtapa } from '../src/crm/funil';
import type { Oportunidade } from '../src/domain';
import { registro } from './calc-fixtures';

function oportunidade(id: string, etapa: Oportunidade['etapa'], valorProposta: number | null): Oportunidade {
  return { ...registro(id), clienteId: 'c', servico: 'Consultoria fictícia', responsavelId: 'r', etapa, abertaEm: '2026-11-01', previsaoFechamento: null, proximoPasso: null, motivoPerda: null, valorProposta, historicoEtapas: [] };
}

it('funil conta oportunidades por etapa e soma somente propostas com valor informado', () => {
  const oportunidades = [
    oportunidade('a', 'proposta', 12001), oportunidade('b', 'proposta', 8000),
    oportunidade('c', 'proposta', null), oportunidade('d', 'proposta', 0),
    oportunidade('e', 'ganho', 30000), oportunidade('f', 'novo_contato', null),
    oportunidade('g', 'novo_contato', null),
  ];
  const antes = structuredClone(oportunidades);
  expect(honorariosPorEtapa(oportunidades)).toEqual(new Map([
    ['proposta', { quantidade: 4, honorarios: 20001, semValor: 1 }],
    ['ganho', { quantidade: 1, honorarios: 30000, semValor: 0 }],
    ['novo_contato', { quantidade: 2, honorarios: 0, semValor: 2 }],
  ]));
  expect(oportunidades).toEqual(antes);
});

it('funil vazio não inventa etapas', () => {
  expect(honorariosPorEtapa([])).toEqual(new Map());
});
