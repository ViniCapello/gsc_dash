import { describe, it, expect } from 'vitest';
import { criarBancoDemonstracao, criarBancoVazio, CABECALHOS, csvExemplo, lerCsv, previaImportacao, aplicarPrevia, exportarLancamentosCsv } from '../src/domain';
import type { TipoImportacao } from '../src/domain';
const ctx={agora:'2026-11-01T12:00:00-03:00',autorId:'resp_01'};
const seed=()=>criarBancoDemonstracao({hoje:'2026-11-01',agora:ctx.agora});
const csv=(t:TipoImportacao,row:string)=>CABECALHOS[t].join(';')+'\n'+row;
const preview=(t:TipoImportacao,row:string)=>previaImportacao(seed(),t,csv(t,row),ctx);
describe('CSV: parser e validação',()=>{
 it('preserva BOM, CRLF, separador, aspas escapadas e quebras em campos',()=>{
  expect(lerCsv('\uFEFFa;b\r\n"x;y";"uma ""citação""\r\nem duas linhas"\r\nz;w')).toEqual({cabecalho:['a','b'],linhas:[{numero:2,campos:['x;y','uma "citação"\r\nem duas linhas']},{numero:4,campos:['z','w']}],erros:[]});
 });
 it('recusa aspas malformadas e cabeçalho errado sem importar',()=>{
  expect(lerCsv('a\n"ab').erros.length).toBeGreaterThan(0);
  const p=previaImportacao(seed(),'clientes','nome;cliente_id\nx;y',ctx);expect(p.errosArquivo.length).toBeGreaterThan(0);expect(aplicarPrevia(seed(),p,ctx).aplicadas).toBe(0);
  expect(previaImportacao(seed(),'lancamentos',csvExemplo('lancamentos').replace('id;cliente_id',' ID ; CLIENTE_ID '),ctx).errosArquivo).toEqual([]);
 });
 for(const [campo,valor] of [['data','2026-02-30'],['valor','1.234,56'],['valor','1234.56'],['valor','0'],['tipo','erro'],['cliente_id','cli_999'],['categoria','ausente']])it(`rejeita ${campo}=${valor}`,()=>{
  const row=['','cli_02','2026-10-01','receita','cat_salario','1234,56','fictício'];row[CABECALHOS.lancamentos.indexOf(campo)]=valor;
  const p=preview('lancamentos',row.join(';'));expect(p.contagem.rejeitado).toBe(1);expect(p.linhas[0].mensagens[0]).toContain('Linha 2:');
 });
 it('valida responsável, status e preserva telefone como texto',()=>{
  expect(preview('clientes','x;Nome;001+2;;;ativo;;inexistente;').contagem.rejeitado).toBe(1);
  expect(preview('clientes','x;Nome;001+2;;;erro;;resp_01;').contagem.rejeitado).toBe(1);
  const p=preview('clientes','x;Nome;001+2;;;em_implantacao;;resp_01;a|b,c');const db=aplicarPrevia(seed(),p,ctx).db;
  expect(db.clientes.find(x=>x.id==='x')).toMatchObject({telefone:'001+2',status:'implantacao',etiquetas:['a','b','c'],origem:'importacao_csv'});
 });
 it('avisa duplicatas por contato, sem mesclar pessoas',()=>{
  const p=preview('clientes','x;Um;00123;;;ativo;;resp_01;\ny;Dois;00123;;;ativo;;resp_01;');expect(p.contagem.novo).toBe(2);expect(p.linhas[1].mensagens.join()).toContain('duplicata');
 });
 for(const tipo of Object.keys(CABECALHOS) as TipoImportacao[])it(`exemplo ${tipo} aplica e reimporta sem mudanças`,()=>{
  const db=seed(),p=previaImportacao(db,tipo,csvExemplo(tipo),ctx);expect(p.errosArquivo).toEqual([]);expect(p.contagem.rejeitado).toBe(0);
  const a=aplicarPrevia(db,p,ctx);expect(a.aplicadas).toBe(p.contagem.novo+p.contagem.atualizar);
  expect(aplicarPrevia(a.db,p,{...ctx,agora:'2026-11-02T12:00:00-03:00'})).toEqual({db:a.db,aplicadas:0});
  const p2=previaImportacao(a.db,tipo,csvExemplo(tipo),ctx);expect(p2.contagem.novo+p2.contagem.atualizar+p2.contagem.rejeitado).toBe(0);
 });
 it('posição com mesma chave e valor diferente é atualização',()=>{
  const db=aplicarPrevia(seed(),previaImportacao(seed(),'posicoes',csvExemplo('posicoes'),ctx),ctx).db;
  const p=previaImportacao(db,'posicoes',csvExemplo('posicoes').replace('1234,56','2345,67'),ctx);expect(p.contagem.atualizar).toBe(1);
  const a=aplicarPrevia(db,p,ctx);expect(a.db.posicoes.length).toBe(db.posicoes.length);expect(a.db.posicoes.at(-1)?.valorMercado).toBe(234567);
 });
 it('rejeita participações superiores a 100% e aceita transferência em lote',()=>{
  expect(preview('participacoes','imv_familia_praia;cli_02;1').contagem.rejeitado).toBe(1);
  expect(preview('participacoes','imv_familia_praia;cli_03;70\nimv_familia_praia;cli_04;30').contagem.rejeitado).toBe(0);
  expect(preview('participacoes','imv_familia_praia;cli_03;100,01').contagem.rejeitado).toBe(1);
 });
 it('valida enums de imóveis, classe e modalidade e referências',()=>{
  for(const [t,from,to] of [['imoveis',';casa;',';castelo;'],['posicoes','Renda fixa','erro'],['dividas','emprestimo_pessoal','erro'],['dividas','cli_02','ausente'],['participacoes','imv_familia_praia','ausente']] as const){expect(previaImportacao(seed(),t,csvExemplo(t).replace(from,to),ctx).contagem.rejeitado).toBe(1);}
 });
 it('taxas ausentes e encargos continuam desconhecidos; vencimento aceita dia ou data',()=>{
  for(const venc of ['10','2026-11-10']){
   const text=csvExemplo('dividas').replace('2026-11-10',venc);const db=aplicarPrevia(seed(),previaImportacao(seed(),'dividas',text,ctx),ctx).db;
   expect(db.dividas.at(-1)).toMatchObject({taxaPercentual:null,periodicidadeTaxa:null,cetAnualPercentual:null,encargosMensais:null,diaVencimento:10});
  }
  expect(previaImportacao(seed(),'dividas',csvExemplo('dividas').replace('2026-11-10','32'),ctx).contagem.rejeitado).toBe(1);
 });
 it('exporta e reimporta os campos do formato, sem linhas imobiliárias derivadas',()=>{
  const original=seed(), texto=exportarLancamentosCsv(original,['cli_02'],{inicio:'2026-01-01',fim:'2026-12-31'});
  const vazio=criarBancoVazio({agora:ctx.agora,usuarioAtualId:'resp_01'});vazio.clientes=original.clientes;vazio.categorias=original.categorias;vazio.responsaveis=original.responsaveis;
  const p=previaImportacao(vazio,'lancamentos',texto,ctx);expect(p.contagem.rejeitado).toBe(0);const db=aplicarPrevia(vazio,p,ctx).db;
  const campos=(x:typeof db.lancamentos[number])=>[x.id,x.clienteId,x.data,x.tipo,x.categoriaId,x.valor,x.descricao];
  expect(db.lancamentos.map(campos)).toEqual(original.lancamentos.filter(x=>x.clienteId==='cli_02').map(campos));
  expect(previaImportacao(original,'lancamentos',texto,ctx).contagem.atualizar).toBe(0);
 });
});

it('chaves divergentes no arquivo são rejeitadas e linhas válidas continuam aplicáveis',()=>{
 const texto=csv('lancamentos','repetido;cli_02;2026-10-01;receita;cat_salario;10,00;um\nrepetido;cli_02;2026-10-01;receita;cat_salario;20,00;dois\nvalido;cli_02;2026-10-01;receita;cat_salario;30,00;três');
 const p=previaImportacao(seed(),'lancamentos',texto,ctx);expect(p.contagem.rejeitado).toBe(2);const a=aplicarPrevia(seed(),p,ctx);expect(a.aplicadas).toBe(1);expect(aplicarPrevia(a.db,p,ctx).aplicadas).toBe(0);
});
it('atualização de dívida mantém os encargos anteriormente informados',()=>{
 const db=seed(),d=db.dividas.find(x=>x.id==='div_01_cheque')!;
 const texto=csv('dividas',`${d.id};cli_01;Credor fictício;cheque_especial;1800,00;2026-11-01;8;;250,00;10;`);
 const a=aplicarPrevia(db,previaImportacao(db,'dividas',texto,ctx),ctx);expect(a.db.dividas.find(x=>x.id===d.id)?.encargosMensais).toBe(d.encargosMensais);
});
