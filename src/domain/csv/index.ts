import type { GscDatabase, Id, Instant, LocalDate, NomeColecao } from '../types';
import { parseValorCsv, parsePercentualBR, percentualParaBp } from '../money';
import { ehDataLocalValida, dataLocalDe } from '../dates';
import { lerCsv, escaparCsv } from './parser';
export { lerCsv } from './parser';
export type TipoImportacao = 'clientes' | 'lancamentos' | 'posicoes' | 'imoveis' | 'participacoes' | 'dividas';
export const CABECALHOS: Record<TipoImportacao, string[]> = Object.fromEntries(Object.entries({
  clientes: 'cliente_id;nome;telefone;email;cidade;status_relacionamento;origem;responsavel_id;etiquetas',
  lancamentos: 'id;cliente_id;data;tipo;categoria;valor;descricao',
  posicoes: 'posicao_id;cliente_id;data_base;instituicao;classe;ativo;valor_mercado;liquidez;vencimento',
  imoveis: 'imovel_id;apelido;tipo;cidade;finalidade;valor_estimado;data_avaliacao;fonte_avaliacao;status_ocupacao',
  participacoes: 'imovel_id;cliente_id;participacao_percentual',
  dividas: 'divida_id;cliente_id;credor;modalidade;saldo_devedor;data_base;taxa_mensal_percentual;cet_anual_percentual;parcela;vencimento;imovel_id',
}).map(([k,v]) => [k,v.split(';')])) as Record<TipoImportacao,string[]>;
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const enums = {
  status_relacionamento: 'potencial|implantacao|ativo|inativo',
  tipo: 'receita|despesa|aporte|resgate|transferencia_interna|credito_recebido|amortizacao_divida|compra_bem|venda_bem',
  classe: 'renda_fixa|tesouro_direto|fundos|acoes|fundos_imobiliarios|previdencia|poupanca|cripto|outros',
  tipo_imovel: 'casa|apartamento|terreno|comercial|rural|outro',
  finalidade: 'moradia|aluguel|uso_proprio_adicional|construcao|venda_planejada',
  status_ocupacao: 'ocupado_proprietario|alugado|vago|em_obra|outro',
  modalidade: 'cartao_rotativo|cheque_especial|emprestimo_pessoal|consignado|financiamento_imobiliario|financiamento_veiculo|renegociacao|outros',
};
export const VALORES_ACEITOS = Object.fromEntries(Object.entries(CABECALHOS).map(([tipo,cols]) => [tipo,cols.map(coluna => ({ coluna, valores: coluna === 'tipo' && tipo === 'imoveis' ? enums.tipo_imovel : coluna in enums ? enums[coluna as keyof typeof enums] + (coluna === 'status_relacionamento' ? '|em_implantacao (equivale a implantacao)' : ' (chaves ou rótulos em português)') : /data|vencimento/.test(coluna) ? (tipo === 'dividas' && coluna === 'vencimento' ? 'Dia 1–31 ou AAAA-MM-DD; opcional' : 'AAAA-MM-DD; data real') : /valor|saldo|parcela$/.test(coluna) ? 'Reais com vírgula decimal, sem milhares; não negativo' : /percentual/.test(coluna) ? 'Percentual com vírgula decimal, sem %; participação de 0 a 100' : coluna === 'telefone' ? 'Texto preservado, inclusive zeros e símbolos' : coluna === 'etiquetas' ? 'Separadas por vírgula ou |' : 'Texto; identificadores referenciam registros existentes quando aplicável' }))])) as Record<TipoImportacao,{coluna:string;valores:string}[]>;
export type StatusLinha = 'novo' | 'atualizar' | 'identico' | 'rejeitado';
export interface LinhaPrevia { numero: number; status: StatusLinha; chave: string | null; resumo: string; mensagens: string[] }
type Registro = { id: string; [key: string]: unknown };
type Operacao = { colecao: NomeColecao; registro: Registro };
export interface Previa { tipo: TipoImportacao; errosArquivo: string[]; linhas: LinhaPrevia[]; contagem: Record<StatusLinha,number>; readonly payload: { numero: number; operacoes: Operacao[] }[] }
type Contexto = { agora: Instant; autorId: Id };
// Two independent 32-bit hashes of canonical row content; no clock or random input.
function hash(s: string): string { let a = 2166136261, b = 5381; for (const c of s) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b,33) ^ c.charCodeAt(0); } return (a>>>0).toString(16).padStart(8,'0') + (b>>>0).toString(16).padStart(8,'0'); }
const registros = (db: GscDatabase, c: NomeColecao) => db[c] as unknown as Registro[];
function igual(a: Registro, b: Registro): boolean { return Object.keys(b).filter(k => !['criadoEm','atualizadoEm','origem','historicoStatus'].includes(k)).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k])); }
export function previaImportacao(db: GscDatabase, tipo: TipoImportacao, texto: string, ctx: Contexto): Previa {
  const csv = lerCsv(texto), p: Previa = { tipo, errosArquivo: [...csv.erros], linhas: [], contagem: { novo:0, atualizar:0, identico:0, rejeitado:0 }, payload: [] };
  if (csv.cabecalho.length !== CABECALHOS[tipo].length || csv.cabecalho.some((c,i) => c.trim().toLowerCase() !== CABECALHOS[tipo][i])) p.errosArquivo.push(`Cabeçalho inválido. Esperado: ${CABECALHOS[tipo].join(';')}`);
  if (p.errosArquivo.length) return p;
  const trabalho = structuredClone(db);
  for (const linha of csv.linhas) {
    const mensagens: string[] = [], ops: Operacao[] = []; let chave: string | null = null;
    const r = Object.fromEntries(CABECALHOS[tipo].map((k,i) => [k, linha.campos[i]?.trim() ?? '']));
    const fail = (m: string): never => { throw new Error(m); };
    const req = (k: string) => r[k] || fail(`${k} obrigatório`);
    const id = (k: string) => { const v = r[k] || `csv_${tipo}_${hash(JSON.stringify(linha.campos))}`; if (!/^[\p{L}\p{N}_:./-]+$/u.test(v)) fail(`identificador inválido "${v}"`); return v; };
    const ref = (k: string,c: NomeColecao) => { const v = req(k); if (!registros(trabalho,c).some(x=>x.id===v)) fail(`${k} desconhecido "${v}"`); return v; };
    const data = (k: string) => { const v=req(k); if (!ehDataLocalValida(v)) fail(`data inválida "${v}"`); return v; };
    const dinheiro = (k: string, positivo = false) => { const v=parseValorCsv(req(k)); if (!v.ok) return fail(`${k}: ${v.erro}`); if(v.valor < 0 || (positivo && v.valor===0)) fail(`${k} deve ser ${positivo?'maior que zero':'não negativo'}`); return v.valor; };
    const pct = (k: string) => { const v=parsePercentualBR(req(k)); if(!v.ok) return fail(`${k}: ${v.erro}`); if(v.valor<0) fail(`${k} não pode ser negativo`); return v.valor; };
    const en = (k: string, grupo: keyof typeof enums) => { let v=norm(req(k)).replace(/ /g,'_'); if(v==='em_implantacao') v='implantacao'; const aliases: Record<string,string> = { fundos_de_investimento:'fundos', fundos_de_investimentos:'fundos', previdencia_privada:'previdencia', imovel_comercial:'comercial', uso_proprio:'uso_proprio_adicional', ocupacao_pelo_proprietario:'ocupado_proprietario', financiamento_de_veiculo:'financiamento_veiculo', financiamento_de_veiculos:'financiamento_veiculo', emprestimo_consignado:'consignado', fii:'fundos_imobiliarios', fiis:'fundos_imobiliarios', criptomoedas:'cripto', ocupado_pelo_proprietario:'ocupado_proprietario', em_construcao:'em_obra' }; v=aliases[v]??v; if(!enums[grupo].split('|').includes(v)) fail(`${k} inválido "${r[k]}"; aceitos: ${enums[grupo]}`); return v; };
    const put = (colecao: NomeColecao, key: string, dados: object) => { const antigo=registros(trabalho,colecao).find(x=>x.id===key); const registro={...antigo,id:key,criadoEm:ctx.agora,atualizadoEm:ctx.agora,...dados} as Registro; ops.push({colecao,registro}); };
    try {
      if(linha.campos.length!==csv.cabecalho.length) fail('quantidade de colunas inválida');
      if(tipo==='clientes') {
        chave=id('cliente_id'); const antigo=trabalho.clientes.find(x=>x.id===chave), status=en('status_relacionamento','status_relacionamento');
        const telefone=linha.campos[2] || null, email=r.email||null;
        const duplicado=trabalho.clientes.some(x=> x.id!==chave && ((telefone && x.telefone && x.telefone.replace(/\D/g,'')===telefone.replace(/\D/g,'')) || (email && x.email && norm(x.email)===norm(email))));
        if(duplicado) mensagens.push(`Linha ${linha.numero}: possível duplicata por telefone ou e-mail; cadastros não serão mesclados`);
        put('clientes',chave,{ nomePreferido:null, indicadoPor:null, arquivado:false,arquivadoEm:null,interesses:[],focos:[],observacoes:null,familiaId:null,dataCadastro:dataLocalDe(ctx.agora),periodicidadeContatoDias:null,metaReservaMeses:null,...antigo,nome:req('nome'),telefone,email,cidade:r.cidade||null,status,responsavelId:ref('responsavel_id','responsaveis'),etiquetas:r.etiquetas.split(/[,|]/).map(x=>x.trim()).filter(Boolean),origem:'importacao_csv', historicoStatus: antigo?.status===status ? antigo.historicoStatus : [...(antigo?.historicoStatus??[]),{em:ctx.agora,de:antigo?.status??null,para:status,autorId:ctx.autorId}] });
      } else if(tipo==='lancamentos') {
        chave=id('id'); let categoriaId: string|null=null;
        if(r.categoria) { categoriaId=trabalho.categorias.find(c=>c.id===r.categoria||norm(c.nome)===norm(r.categoria))?.id??null; if(!categoriaId) fail(`categoria desconhecida "${r.categoria}"; válidas: ${trabalho.categorias.map(c=>c.nome).join(', ')}`); }
        const antigo=trabalho.lancamentos.find(x=>x.id===chave);
        put('lancamentos',chave,{naturezaDespesa:null,dividaId:null,imovelId:null,ativoId:null,posicaoId:null,metaId:null,faturaId:null,grupoPagamentoId:null,componentePagamento:null,...antigo,clienteId:ref('cliente_id','clientes'),data:data('data'),tipo:en('tipo','tipo'),categoriaId,valor:dinheiro('valor',true),descricao:linha.campos[6],origem:'importacao_csv'});
      } else if(tipo==='posicoes') {
        const posicaoId=id('posicao_id'), dataBase=data('data_base'); chave=`${posicaoId}/${dataBase}`;
        const antigo=trabalho.posicoes.find(x=>x.posicaoId===posicaoId&&x.dataBase===dataBase);
        put('posicoes',antigo?.id??`csv_pos_${hash(chave)}`,{elegivelReserva:false,...antigo,posicaoId,dataBase,clienteId:ref('cliente_id','clientes'),instituicao:req('instituicao'),classe:en('classe','classe'),ativo:req('ativo'),valorMercado:dinheiro('valor_mercado'),liquidez:linha.campos[7]||null,vencimento:r.vencimento?data('vencimento'):null,origem:'importacao_csv'});
      } else if(tipo==='imoveis') {
        chave=id('imovel_id'); const antigo=trabalho.imoveis.find(x=>x.id===chave);
        put('imoveis',chave,{valorAquisicao:null,dataAquisicao:null,valorFiscal:null,observacoes:null,...antigo,apelido:req('apelido'),tipo:en('tipo','tipo_imovel'),cidade:r.cidade||null,finalidade:en('finalidade','finalidade'),statusOcupacao:en('status_ocupacao','status_ocupacao')});
        const dt=data('data_avaliacao'), av=trabalho.avaliacoesImovel.find(x=>x.imovelId===chave&&x.data===dt);
        put('avaliacoesImovel',av?.id??`csv_av_${hash(chave+dt)}`,{imovelId:chave,data:dt,valor:dinheiro('valor_estimado'),fonte:req('fonte_avaliacao')});
      } else if(tipo==='participacoes') {
        const imovelId=ref('imovel_id','imoveis'),clienteId=ref('cliente_id','clientes'), percentual=pct('participacao_percentual'); if(percentual>100) fail('participação deve estar entre 0 e 100%');
        chave=`${imovelId}/${clienteId}`; const antigo=trabalho.participacoesImovel.find(x=>x.imovelId===imovelId&&x.clienteId===clienteId);
        put('participacoesImovel',antigo?.id??`csv_part_${hash(chave)}`,{imovelId,clienteId,participacaoBp:percentualParaBp(percentual)});
      } else {
        chave=id('divida_id'); const antigo=trabalho.dividas.find(x=>x.id===chave);
        let diaVencimento: number|null=null; if(r.vencimento) { diaVencimento=/^\d{1,2}$/.test(r.vencimento)?Number(r.vencimento):Number(data('vencimento').slice(-2)); if(diaVencimento<1||diaVencimento>31) fail('vencimento deve ser dia 1–31 ou data válida'); }
        put('dividas',chave,{principalRemanescente:null,somaParcelasFuturas:null,prazoRestanteMeses:null,diasAtraso:null,encargosMensais:null,encargosDescricao:null,garantia:null,obrigacaoOrigemId:null,responsabilidadeEconomicaBp:null,prioridade:null,indexada:false,observacoes:null,...antigo,clienteId:ref('cliente_id','clientes'),credor:req('credor'),modalidade:en('modalidade','modalidade'),saldoDevedor:dinheiro('saldo_devedor'),dataBase:data('data_base'),taxaPercentual:r.taxa_mensal_percentual?pct('taxa_mensal_percentual'):null,periodicidadeTaxa:r.taxa_mensal_percentual?'mensal':null,cetAnualPercentual:r.cet_anual_percentual?pct('cet_anual_percentual'):null,parcela:r.parcela?dinheiro('parcela'):null,diaVencimento,imovelId:r.imovel_id?ref('imovel_id','imoveis'):null,origem:'importacao_csv'});
      }
      const status: StatusLinha=ops.every(o=>{const a=registros(trabalho,o.colecao).find(x=>x.id===o.registro.id);return a&&igual(a,o.registro);})?'identico':ops.some(o=>registros(trabalho,o.colecao).some(x=>x.id===o.registro.id))?'atualizar':'novo';
      p.linhas.push({numero:linha.numero,status,chave,resumo:linha.campos.join(' · '),mensagens}); p.payload.push({numero:linha.numero,operacoes:ops});
      for(const o of ops) { const arr=registros(trabalho,o.colecao), i=arr.findIndex(x=>x.id===o.registro.id); if(i<0) arr.push(o.registro); else arr[i]=o.registro; }
    } catch(e) { p.linhas.push({numero:linha.numero,status:'rejeitado',chave,resumo:linha.campos.join(' · '),mensagens:[`Linha ${linha.numero}: ${(e as Error).message}`]}); }
  }
  // Conflicting repeated keys have no unambiguous final intent; reject every occurrence.
  const grupos = new Map<string, typeof p.payload>();
  for (const item of p.payload) { const key=p.linhas.find(l=>l.numero===item.numero)!.chave!; grupos.set(key,[...(grupos.get(key)??[]),item]); }
  for (const grupo of grupos.values()) if(grupo.length>1 && grupo.some(item=>JSON.stringify(item.operacoes)!==JSON.stringify(grupo[0].operacoes))) {
    for (const item of grupo) { const l=p.linhas.find(l=>l.numero===item.numero)!; l.status='rejeitado'; l.mensagens.push('Linha '+l.numero+': chave repetida com valores divergentes no arquivo'); }
  }
  // Validate final property totals as a batch, allowing ownership transfers within a file.
  if(tipo==='participacoes') for(const im of trabalho.imoveis) if(trabalho.participacoesImovel.filter(x=>x.imovelId===im.id).reduce((s,x)=>s+x.participacaoBp,0)>10000) {
    for(const item of p.payload.filter(x=>x.operacoes.some(o=>o.registro.imovelId===im.id))) { const l=p.linhas.find(x=>x.numero===item.numero)!; l.status='rejeitado'; l.mensagens.push(`Linha ${l.numero}: soma das participações do imóvel ${im.id} excede 100%`); }
  }
  for(const l of p.linhas) p.contagem[l.status]++;
  return p;
}
export function aplicarPrevia(db: GscDatabase, previa: Previa, ctx: Contexto): {db:GscDatabase;aplicadas:number} {
  if(previa.errosArquivo.length) return {db,aplicadas:0};
  const novo=structuredClone(db); let aplicadas=0;
  for(const item of previa.payload) {
    const linha=previa.linhas.find(x=>x.numero===item.numero); if(!linha||!['novo','atualizar'].includes(linha.status)) continue;
    let mudou=false;
    for(const o of item.operacoes) { const arr=registros(novo,o.colecao), i=arr.findIndex(x=>x.id===o.registro.id); if(i>=0&&igual(arr[i],o.registro)) continue; const registro=structuredClone(o.registro); registro.criadoEm=ctx.agora; registro.atualizadoEm=ctx.agora; if(i<0) arr.push(registro); else arr[i]=registro; mudou=true; }
    if(mudou) aplicadas++;
  }
  if(aplicadas) novo.atualizadoEm=ctx.agora;
  return {db:aplicadas?novo:db,aplicadas};
}
export function csvExemplo(tipo: TipoImportacao): string {
 const rows: Record<TipoImportacao,string>={
 clientes:'cli_csv_exemplo;Pessoa Fictícia;0011+999;ficticio@example.invalid;São Paulo;em_implantacao;Exemplo;resp_01;exemplo|fictício',
 lancamentos:';cli_02;2026-10-01;despesa;cat_moradia;1234,56;"Exemplo fictício; manutenção"',
 posicoes:'pos_csv_exemplo;cli_02;2026-10-01;Banco Fictício;Renda fixa;CDB fictício;1234,56;D+1;',
 imoveis:'imv_csv_exemplo;Casa fictícia;casa;São Paulo;moradia;250000,50;2026-10-01;Avaliação fictícia;ocupado_proprietario',
 participacoes:'imv_familia_praia;cli_03;50,00',
 dividas:'div_csv_exemplo;cli_02;Credor fictício;emprestimo_pessoal;1234,56;2026-10-01;; ;100,00;2026-11-10;',
 }; return CABECALHOS[tipo].join(';')+'\r\n'+rows[tipo]+'\r\n';
}
export function exportarLancamentosCsv(db:GscDatabase,clienteIds:Id[],periodo:{inicio:LocalDate;fim:LocalDate}):string {
 // Somente Lancamento: cotas derivadas dos movimentos de imóveis não são lançamentos.
 const linhas=db.lancamentos.filter(l=>clienteIds.includes(l.clienteId)&&l.data>=periodo.inicio&&l.data<=periodo.fim).map(l=>[l.id,l.clienteId,l.data,l.tipo,l.categoriaId??'',`${Math.trunc(l.valor/100)},${String(l.valor%100).padStart(2,'0')}`,l.descricao].map(escaparCsv).join(';'));
 return [CABECALHOS.lancamentos.join(';'),...linhas].join('\r\n')+'\r\n';
}
