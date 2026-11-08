import {it,expect} from 'vitest';
import {criarBancoDemonstracao,exportarBackup,lerBackup,validarIntegridade,impactoRestauracao,NOMES_COLECOES,migrarBanco} from '../src/domain';
const agora='2026-11-01T12:00:00-03:00',seed=()=>criarBancoDemonstracao({hoje:'2026-11-01',agora});
it('backup preserva todos os dados e referências',()=>{const db=seed();expect(validarIntegridade(db)).toEqual([]);const r=lerBackup(exportarBackup(db,agora));expect(r.ok).toBe(true);if(r.ok){expect(r.db).toEqual(db);expect(r.versaoOrigem).toBe(3);expect(r.avisos).toEqual([]);}expect(migrarBanco(db,3)).toEqual(db);expect(migrarBanco(db,3)).not.toBe(db);});
it('recusa JSON inválido',()=>{expect(lerBackup('{')).toMatchObject({ok:false,erros:[expect.stringContaining('JSON')]});});
for(const [nome,modificar] of Object.entries({
 formato:(x:any):void=>{x.formato='outro';},colecao:(x:any):void=>{delete x.dados.clientes;},duplicado:(x:any):void=>{x.dados.clientes.push(x.dados.clientes[0]);},versao:(x:any):void=>{x.schemaVersion=99;x.dados.schemaVersion=99;},campo:(x:any):void=>{x.dados.clientes[0].nome=123;},aninhado:(x:any):void=>{x.dados.clientes[0].historicoStatus[0].autorId=42;},referencia:(x:any):void=>{x.dados.clientes[0].responsavelId='ausente';},
}))it(`recusa ${nome} inválido`,()=>{const x=JSON.parse(exportarBackup(seed(),agora));modificar(x);const r=lerBackup(JSON.stringify(x));expect(r.ok).toBe(false);if(!r.ok)expect(r.erros.join()).not.toBe('');});
it('impacto mostra contagens de todas as coleções',()=>{const db=seed(),novo=structuredClone(db);novo.lancamentos=[];const impacto=impactoRestauracao(db,novo);expect(impacto).toHaveLength(NOMES_COLECOES.length);expect(impacto.find(x=>x.colecao==='lancamentos')).toEqual({colecao:'lancamentos',atual:db.lancamentos.length,novo:0});});

it('migra backup v1 sem modificar outros dados nem o original', () => {
 const atual = seed();
 const v1 = { ...atual, schemaVersion: 1, contratosFee: [], comissoes: [], movimentosImovel: atual.movimentosImovel.map(({ periodoReferencia: _periodo, ...movimento }) => movimento) };
 const original = structuredClone(v1);
 const esperado = { ...v1, schemaVersion: 3, movimentosImovel: v1.movimentosImovel.map(m => ({ ...m, periodoReferencia: null })) };
 // O exportador apenas serializa: simula um banco produzido pelo esquema anterior.
 const texto = exportarBackup(v1 as unknown as typeof atual, agora);
 expect(lerBackup(texto)).toEqual({ ok: true, db: esperado, versaoOrigem: 1, avisos: ['Banco migrado para o esquema atual'] });
 const migrado = migrarBanco(v1, 1);
 expect(migrado).toEqual(esperado);
 expect(validarIntegridade(migrado)).toEqual([]);
 expect(lerBackup(exportarBackup(migrado, agora))).toMatchObject({ ok: true, db: esperado, avisos: [] });
 expect(v1).toEqual(original);
});
it('migração preserva período já informado', () => {
 const db = seed(); db.schemaVersion = 1; db.contratosFee = []; db.comissoes = [];
 expect(migrarBanco(db, 1)).toEqual({ ...db, schemaVersion: 3 });
});
for (const periodo of ['semestral', '', 12, undefined]) it(`recusa período inválido: ${periodo}`, () => {
 const envelope = JSON.parse(exportarBackup(seed(), agora));
 envelope.dados.movimentosImovel[0].periodoReferencia = periodo;
 expect(lerBackup(JSON.stringify(envelope))).toMatchObject({ ok: false, erros: [expect.stringContaining('periodoReferencia')] });
});
for (const periodoReferencia of ['mensal', 'anual', 'avulso', null] as const) it(`aceita período: ${periodoReferencia}`, () => {
 const db = seed(); db.movimentosImovel[0].periodoReferencia = periodoReferencia;
 expect(lerBackup(exportarBackup(db, agora))).toMatchObject({ ok: true, db });
});
