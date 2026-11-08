// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarBancoDemonstracao, NOMES_COLECOES, SCHEMA_VERSION, validarIntegridade } from '../src/domain'
import { carregar, CHAVE_DADOS } from '../src/store/persistencia'

const agora = new Date('2026-11-01T13:00:00Z')
const banco = () => criarBancoDemonstracao({ hoje: '2026-11-01', agora: '2026-11-01T10:00:00-03:00' })
const prefixo = 'gsc-dashboard:copia-incompativel:'
let armazenamento: Storage

beforeEach(() => {
  const dados = new Map<string, string>()
  armazenamento = {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => { dados.set(chave, valor) },
    removeItem: (chave) => { dados.delete(chave) },
    key: (indice) => [...dados.keys()][indice] ?? null,
    get length() { return dados.size },
    clear: () => { dados.clear() },
  }
  vi.stubGlobal('localStorage', armazenamento)
})
afterEach(() => { vi.unstubAllGlobals() })

function versao1() {
  const atual = banco()
  return { ...atual, schemaVersion: 1, contratosFee: [], comissoes: [], movimentosImovel: atual.movimentosImovel.map(({ periodoReferencia: _periodo, ...movimento }) => movimento) }
}

function conferirCopia(original: string) {
  const copias = Array.from({ length: armazenamento.length }, (_, i) => armazenamento.key(i)!).filter(c => c.startsWith(prefixo))
  expect(copias).toEqual([`${prefixo}${agora.getTime()}`])
  expect(armazenamento.getItem(copias[0])).toBe(original)
}

describe('carga dos dados salvos', () => {
  it('migra v1 preservando todas as coleções e guarda o JSON original', () => {
    const antigo = versao1()
    const original = JSON.stringify(antigo)
    armazenamento.setItem(CHAVE_DADOS, original)
    const resultado = carregar(agora)
    expect(resultado).toMatchObject({ origem: 'salvo', aviso: null, db: { schemaVersion: SCHEMA_VERSION } })
    expect(resultado.db.movimentosImovel.length).toBeGreaterThan(0)
    expect(resultado.db.movimentosImovel.every(m => m.periodoReferencia === null)).toBe(true)
    for (const colecao of NOMES_COLECOES) {
      expect(resultado.db[colecao]).toHaveLength(antigo[colecao].length)
      expect(resultado.db[colecao].map(r => r.id)).toEqual(antigo[colecao].map(r => r.id))
    }
    expect(resultado.db).toEqual({ ...antigo, schemaVersion: SCHEMA_VERSION, movimentosImovel: antigo.movimentosImovel.map(m => ({ ...m, periodoReferencia: null })) })
    conferirCopia(original)
    expect(JSON.parse(armazenamento.getItem(CHAVE_DADOS)!)).toEqual(resultado.db)
  })

  it('migra v1 mesmo com referência quebrada, sem substituir pela demonstração', () => {
    const antigo = versao1()
    antigo.alocacoesMeta[0].origem = { tipo: 'ativo', ativoId: 'ativo_ficticio_inexistente' }
    const original = JSON.stringify(antigo)
    armazenamento.setItem(CHAVE_DADOS, original)
    const resultado = carregar(agora)
    expect(resultado.origem).toBe('salvo')
    expect(resultado.aviso).toBeNull()
    expect(resultado.db.schemaVersion).toBe(SCHEMA_VERSION)
    expect(resultado.db.alocacoesMeta).toEqual(antigo.alocacoesMeta)
    expect(validarIntegridade(resultado.db).length).toBeGreaterThan(0)
    conferirCopia(original)
    expect(JSON.parse(armazenamento.getItem(CHAVE_DADOS)!)).toEqual(resultado.db)
  })

  it('guarda versão 99 e carrega demonstração com aviso', () => {
    const original = JSON.stringify({ ...banco(), schemaVersion: 99 })
    armazenamento.setItem(CHAVE_DADOS, original)
    const resultado = carregar(agora)
    expect(resultado.origem).toBe('demonstracao')
    expect(resultado.aviso).toEqual(expect.any(String))
    expect(resultado.aviso!.length).toBeGreaterThan(0)
    expect(resultado.db.schemaVersion).toBe(SCHEMA_VERSION)
    conferirCopia(original)
    expect(JSON.parse(armazenamento.getItem(CHAVE_DADOS)!)).toEqual(resultado.db)
  })

  it('devolve a versão atual como está sem criar cópia', () => {
    const db = banco()
    db.clientes[0].nome = 'Cliente Fictício Personalizado'
    const original = JSON.stringify(db)
    armazenamento.setItem(CHAVE_DADOS, original)
    expect(carregar(agora)).toEqual({ db, origem: 'salvo', aviso: null })
    expect(armazenamento.length).toBe(1)
    expect(armazenamento.key(0)).toBe(CHAVE_DADOS)
    expect(armazenamento.getItem(CHAVE_DADOS)).toBe(original)
  })
})

it('migra v2 personalizado sem recarregar demonstração', () => {
 const { contratosFee: _f, comissoes: _c, ...resto } = banco();
 const antigo = { ...resto, schemaVersion: 2 }; antigo.clientes[0]!.nome = 'Cliente Fictício Personalizado';
 const original = JSON.stringify(antigo); armazenamento.setItem(CHAVE_DADOS, original);
 expect(carregar(agora)).toEqual({ origem: 'salvo', aviso: null, db: { ...antigo, schemaVersion: 3, contratosFee: [], comissoes: [] } });
 conferirCopia(original);
});
