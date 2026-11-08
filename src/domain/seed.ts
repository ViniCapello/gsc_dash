import { criarBancoVazio } from './types';
import type { Categoria, ModeloTarefa, GscDatabase, LocalDate, Instant, Lancamento, Divida, Meta, Tarefa, Evento } from './types';
import { criarInstante, somarDias, somarMeses, mesDe, somarMesesChave, diaNoMes, listarMeses } from './dates';
import { reaisParaCentavos as c } from './money';

// Defaults are editable. Their epoch is fixed; database copies receive the supplied audit instant.
const epoca = '2000-01-01T00:00:00-03:00';
const registro = (id: string, em = epoca) => ({ id, criadoEm: em, atualizadoEm: em });
export const CATEGORIAS_PADRAO: Categoria[] = [
  ['salario', 'Salário', 'receita_fixa'], ['renda_variavel', 'Renda variável', 'receita_variavel'],
  ['outras_receitas', 'Outras receitas', 'receita_variavel'], ['moradia', 'Moradia', 'essencial'],
  ['alimentacao', 'Alimentação', 'essencial'], ['transporte', 'Transporte', 'essencial'],
  ['saude', 'Saúde', 'essencial'], ['educacao', 'Educação', 'essencial'], ['lazer', 'Lazer', 'discricionario'],
  ['assinaturas', 'Assinaturas', 'discricionario'], ['vestuario', 'Vestuário', 'discricionario'],
  ['impostos_taxas', 'Impostos e taxas', 'essencial'], ['seguros', 'Seguros', 'essencial'],
  ['custos_financeiros', 'Custos financeiros', 'custo_financeiro'], ['sazonais', 'IPVA, IPTU e presentes', 'sazonal'],
  ['outros', 'Outros', 'discricionario'],
].map(([slug, nome, grupo]) => ({ ...registro(`cat_${slug}`), nome, grupo: grupo as Categoria['grupo'], ativa: true }));
export const MODELOS_TAREFA_PADRAO: ModeloTarefa[] = [
  { id: 'mod_inicio_atendimento', nome: 'Início do atendimento', tipos: ['solicitar_documentos', 'preparar_plano', 'retornar_contato'] },
  { id: 'mod_revisao_mensal', nome: 'Revisão mensal', tipos: ['revisar_orcamento', 'revisar_carteira', 'retornar_contato'] },
  { id: 'mod_acompanhamento_dividas', nome: 'Acompanhamento de dívidas', tipos: ['acompanhar_renegociacao', 'revisar_orcamento', 'retornar_contato'] },
].map(m => ({ ...registro(m.id), nome: m.nome, descricao: 'Modelo demonstrativo editável', itens: m.tipos.map((tipo, i) => ({ titulo: `${m.nome}: ${i + 1}`, tipo: tipo as Tarefa['tipo'], prazoDias: i + 1, prioridade: 'media', descricao: null })) }));

export function criarBancoDemonstracao({ hoje, agora }: { hoje: LocalDate; agora: Instant }): GscDatabase {
  const db = criarBancoVazio({ agora, usuarioAtualId: 'resp_01' });
  const r = (id: string) => registro(id, agora);
  const d = (n: number) => somarDias(hoje, n);
  const inst = (n: number, hora = '10:00') => criarInstante(d(n), hora);
  const M = mesDe(hoje);
  const mes = (n: number) => somarMesesChave(M, n);
  // Current-month snapshots and cash are month-to-date, even on the first day.
  const realizado = (m: string, dia = 28) => { const data = diaNoMes(m, dia); return data > hoje ? hoje : data; };
  db.categorias = CATEGORIAS_PADRAO.map(x => ({ ...x, ...r(x.id) }));
  db.modelosTarefa = MODELOS_TAREFA_PADRAO.map(x => ({ ...x, ...r(x.id), itens: x.itens.map(i => ({ ...i })) }));
  db.responsaveis = ['Vinícius', 'Ana', 'Bruno'].map((nome, i) => ({ ...r(`resp_0${i + 1}`), nome: `${nome} (demonstração)`, iniciais: nome[0], email: null, ativo: true }));
  db.familias.push({ ...r('fam_03_04'), nome: 'Família Exemplo 03 e 04', tipo: 'familia', observacoes: 'Dados fictícios' });
  for (let n = 1; n <= 6; n++) {
    const id = `cli_0${n}`;
    const status = n >= 5 ? 'potencial' : n === 4 ? 'implantacao' : 'ativo';
    db.clientes.push({ ...r(id), nome: `${n >= 5 ? 'Potencial' : 'Cliente'} Exemplo 0${n}`, nomePreferido: null,
      telefone: n === 4 ? null : `1190000000${n}`, email: null, cidade: 'São Paulo', origem: 'Demonstração', indicadoPor: null,
      responsavelId: n % 2 ? 'resp_01' : 'resp_02', status, historicoStatus: [{ em: inst(-180), de: null, para: status, autorId: 'resp_01' }],
      arquivado: false, arquivadoEm: null, interesses: n === 1 ? ['dividas'] : ['investimentos'],
      focos: [n === 1 ? 'organizacao_dividas' : n === 2 ? 'construcao_patrimonio' : 'gestao_patrimonial'], etiquetas: ['fictício'], observacoes: null,
      familiaId: n === 3 || n === 4 ? 'fam_03_04' : null, dataCadastro: d(-180), periodicidadeContatoDias: 30, metaReservaMeses: n === 2 ? 6 : null });
  }
  db.contatos.push({ ...r('cont_03_contador'), clienteId: 'cli_03', nome: 'Contador Exemplo', papel: 'Contador', telefone: null, email: null, observacoes: 'Contato comercial sem titularidade' });
  for (const n of [1, 3, 4]) db.diagnosticos.push({ ...r(`diag_0${n}`), clienteId: `cli_0${n}`, data: d(-90), composicaoFamiliar: n === 4 ? null : 'Família fictícia', dependentes: n === 4 ? null : 1, rendaLiquidaMensal: n === 4 ? null : c(n === 1 ? 4000 : 20000), variabilidadeRenda: n === 4 ? null : 'fixa', despesasEssenciaisMensais: n === 4 ? null : c(n === 1 ? 3500 : 7000), gastosAjustaveisMensais: n === 4 ? null : c(800), reservasDisponiveis: n === 4 ? null : c(n === 1 ? 200 : 50000), objetivosPrioritarios: n === 4 ? null : 'Organizar e acompanhar o plano', observacoes: null });
  function ativo(id: string, clienteId: string, tipo: GscDatabase['ativos'][number]['tipo'], valor: number, dataBase = hoje) {
    db.ativos.push({ ...r(id), tipo, descricao: id, titulares: [{ clienteId, participacaoBp: 10000 }], valor: c(valor), dataBase, fonte: 'Declaração fictícia do titular', liquidez: tipo === 'caixa' ? 'imediata (informada)' : 'não informada', elegivelReserva: tipo === 'caixa', baseConsolidacao: tipo === 'participacao_empresarial' ? 'participacao' : null, imovelIdsSubjacentes: [], observacoes: null });
  }
  ativo('atv_01_caixa', 'cli_01', 'caixa', 200); ativo('atv_03_caixa', 'cli_03', 'caixa', 50000);
  ativo('atv_03_empresa', 'cli_03', 'participacao_empresarial', 180000); ativo('atv_03_veiculo', 'cli_03', 'veiculo', 80000);
  ativo('atv_04_caixa', 'cli_04', 'caixa', 900, d(-75));
  function divida(id: string, clienteId: string, modalidade: Divida['modalidade'], saldo: number, taxa: number | null, parcela: number, imovelId: string | null = null) {
    const credor = modalidade === 'cartao_rotativo' || modalidade === 'cheque_especial' ? 'Banco Fictício A' : modalidade === 'emprestimo_pessoal' || modalidade === 'consignado' ? 'Financeira Fictícia B' : 'Banco Fictício C';
    db.dividas.push({ ...r(id), clienteId, credor, modalidade, saldoDevedor: c(saldo), principalRemanescente: null, somaParcelasFuturas: null, dataBase: hoje, taxaPercentual: taxa, periodicidadeTaxa: taxa === null ? null : 'mensal', cetAnualPercentual: null, parcela: c(parcela), diaVencimento: 10, prazoRestanteMeses: 36, diasAtraso: modalidade === 'cartao_rotativo' ? 20 : 0, encargosMensais: clienteId === 'cli_04' ? null : modalidade === 'cheque_especial' ? c(10) : 0, encargosDescricao: clienteId === 'cli_04' ? null : modalidade === 'cheque_especial' ? 'Tarifa mensal fictícia de R$ 10,00' : 'Contrato fictício sem encargos adicionais', garantia: imovelId ? 'Imóvel vinculado' : null, imovelId, obrigacaoOrigemId: imovelId === 'imv_familia_praia' ? 'obr_praia_financiamento' : null, responsabilidadeEconomicaBp: imovelId === 'imv_familia_praia' ? 5000 : null, prioridade: 1, indexada: false, observacoes: null, origem: 'demonstracao' });
  }
  divida('div_01_cartao', 'cli_01', 'cartao_rotativo', 6500, 12, 900);
  divida('div_01_pessoal', 'cli_01', 'emprestimo_pessoal', 9000, 4.5, 700);
  divida('div_01_cheque', 'cli_01', 'cheque_especial', 1800, 8, 250);
  divida('div_03_sala', 'cli_03', 'financiamento_imobiliario', 250000, 0.7, 2500, 'imv_03_sala');
  divida('div_03_praia', 'cli_03', 'financiamento_imobiliario', 200000, 0.4, 1200, 'imv_familia_praia');
  divida('div_04_praia', 'cli_04', 'financiamento_imobiliario', 200000, null, 1200, 'imv_familia_praia');
  function meta(id: string, clienteId: string, nome: string, categoria: Meta['categoria'], valor: number, meses: number, dividaId: string | null = null) {
    db.metas.push({ ...r(id), clienteId, nome, categoria, valorAlvo: c(valor), prazo: somarMeses(hoje, meses), prioridade: 1, aportePlanejadoMensal: c(clienteId === 'cli_02' ? 1500 : 100), dividaId, status: 'ativa', observacoes: categoria === 'aposentadoria' ? 'Capital definido pelo consultor; sem inferência de renda vitalícia' : null });
  }
  meta('meta_01_divida', 'cli_01', 'Sair do rotativo', 'sair_divida', 6500, 18, 'div_01_cartao');
  meta('meta_01_reserva', 'cli_01', 'Pequena reserva', 'reserva', 1000, 24);
  meta('meta_02_reserva', 'cli_02', 'Reserva de emergência', 'reserva', 30000, 18);
  meta('meta_02_apartamento', 'cli_02', 'Entrada do apartamento', 'compra_imovel', 150000, 48);
  meta('meta_03_aposentadoria', 'cli_03', 'Aposentadoria', 'aposentadoria', 3000000, 180);
  db.planosDivida.push({ ...r('pld_01'), clienteId: 'cli_01', dataInicio: d(-45), valorMensalReservado: c(1850), estrategia: 'custo', ordemManual: [], ajustesAcordados: [{ descricao: 'Rever assinaturas e lazer', tipo: 'reducao_gasto', valorMensal: c(300) }, { descricao: 'Trabalho adicional', tipo: 'aumento_renda', valorMensal: c(600) }], observacoes: 'Orçamento ainda deficitário; ajustes em negociação' });
  for (let i = 0; i < 2; i++) db.propostasRenegociacao.push({ ...r(`prn_01_${i + 1}`), dividaId: 'div_01_cartao', clienteId: 'cli_01', data: d(-10 + i), fonte: `Proposta fictícia ${i + 1} do credor`, entrada: c(i ? 1000 : 300), valorParcela: c(i ? 420 : 350), quantidadeParcelas: i ? 14 : 24, cetAnualPercentual: i ? 65 : 85, custosAdicionais: c(50), descontoInformado: i ? c(500) : null, garantiaExigida: null, status: 'em_analise', observacoes: null });
  for (const [id, clienteId, nome, aporte] of [['cen_01_cartao', 'cli_01', 'Renegociar o cartão', 0], ['cen_02_atual', 'cli_02', 'Plano atual', 1500], ['cen_02_maior', 'cli_02', 'Aporte maior', 2000]] as const) db.cenarios.push({ ...r(id), clienteId, nome, horizonteMeses: 48, premissas: { modo: 'real', retornoRealAnualPct: 0 }, rendaMensal: c(clienteId === 'cli_01' ? 4000 : 10000), despesasMensais: c(clienteId === 'cli_01' ? 4300 : 5000), pagamentoDividasMensal: c(clienteId === 'cli_01' ? 1850 : 0), aportesPorMeta: clienteId === 'cli_02' ? [{ metaId: 'meta_02_reserva', valorMensal: c(aporte) }] : [], observacoes: 'Hipótese demonstrativa, sem retorno garantido' });
  db.revisoesMensais.push({ ...r('rev_01'), clienteId: 'cli_01', mes: mes(-1), resumo: 'Déficit persiste', decisoes: 'Solicitar duas propostas', justificativas: 'Reduzir custo sem duplicar pagamentos', autorId: 'resp_01' });
  const imoveis = [ ['imv_03_casa', 'Casa de moradia', 'casa', 'moradia', 700000], ['imv_03_apto', 'Apartamento de renda', 'apartamento', 'aluguel', 450000], ['imv_03_sala', 'Sala comercial', 'comercial', 'aluguel', 600000], ['imv_familia_praia', 'Casa da praia', 'casa', 'aluguel', 1000000] ] as const;
  for (const [id, apelido, tipo, finalidade, valor] of imoveis) {
    db.imoveis.push({ ...r(id), apelido, tipo, cidade: id === 'imv_familia_praia' ? 'Santos' : 'São Paulo', finalidade, statusOcupacao: finalidade === 'moradia' ? 'ocupado_proprietario' : 'alugado', valorAquisicao: c(valor * 0.8), dataAquisicao: d(-1500), valorFiscal: null, observacoes: null });
    db.avaliacoesImovel.push({ ...r(`av_${id}`), imovelId: id, data: d(-15), valor: c(valor), fonte: 'Avaliação fictícia informada' });
    db.participacoesImovel.push({ ...r(`part_${id}_03`), imovelId: id, clienteId: 'cli_03', participacaoBp: id === 'imv_familia_praia' ? 5000 : 10000 });
  }
  db.participacoesImovel.push({ ...r('part_imv_familia_praia_04'), imovelId: 'imv_familia_praia', clienteId: 'cli_04', participacaoBp: 5000 });
  db.contratosLocacao.push({ ...r('loc_03_apto'), imovelId: 'imv_03_apto', inquilino: 'Inquilino fictício', inicio: diaNoMes(mes(-3), 1), fim: somarMeses(hoje, 12), aluguelContratado: c(2800), diaVencimento: 5, caucao: c(5600), ativo: true });
  db.vacancias.push({ ...r('vac_03_apto'), imovelId: 'imv_03_apto', inicio: diaNoMes(mes(-4), 1), fim: diaNoMes(mes(-4), 31), motivo: 'Troca de inquilino' });
  db.cartoes.push({ ...r('cart_01'), clienteId: 'cli_01', apelido: 'Cartão demonstração', emissor: 'Emissor fictício', diaFechamento: 25, diaVencimento: 1, limite: c(8000) });
  function lanc(id: string, clienteId: string, data: string, tipo: Lancamento['tipo'], valor: number, categoriaId: string | null, extra: Partial<Lancamento> = {}) {
    db.lancamentos.push({ ...r(id), clienteId, data, tipo, categoriaId, valor: c(valor), descricao: id, origem: 'demonstracao', naturezaDespesa: tipo === 'despesa' ? 'variavel' : null, dividaId: null, imovelId: null, ativoId: null, posicaoId: null, metaId: null, faturaId: null, grupoPagamentoId: null, componentePagamento: null, ...extra });
  }
  const carteiras = [
    ['02_cdb', 'cli_02', 'renda_fixa', 'CDB liquidez diária', 12000, true, 'Banco Exemplo A'],
    ['02_ipca', 'cli_02', 'tesouro_direto', 'Tesouro IPCA+', 18000, false, 'Corretora Exemplo'],
    ['02_fundo', 'cli_02', 'fundos', 'Fundo Exemplo', 8000, false, 'Gestora Exemplo'],
    ['03_cdb', 'cli_03', 'renda_fixa', 'CDB vencimento próximo', 80000, true, 'Banco Exemplo A'],
    ['03_tesouro', 'cli_03', 'tesouro_direto', 'Tesouro IPCA+', 60000, false, 'Corretora Exemplo'],
    ['03_fundo', 'cli_03', 'fundos', 'Fundo Exemplo', 50000, false, 'Gestora Exemplo'],
    ['03_acoes', 'cli_03', 'acoes', 'Ações Exemplo', 40000, false, 'Corretora Exemplo'],
    ['03_fii', 'cli_03', 'fundos_imobiliarios', 'FII Exemplo', 40000, false, 'Banco Exemplo B'],
    ['03_prev', 'cli_03', 'previdencia', 'Previdência Exemplo', 30000, false, 'Seguradora Exemplo'],
  ] as const;
  for (let offset = -5; offset <= 0; offset++) {
    const m = mes(offset), data = realizado(m);
    for (const [sufixo, clienteId, classe, nome, valor, elegivel, instituicao] of carteiras) db.posicoes.push({ ...r(`hist_${sufixo}_${m}`), posicaoId: `pos_${sufixo}`, clienteId, dataBase: data, instituicao, classe, ativo: nome, valorMercado: c(valor + (sufixo === '02_cdb' ? offset * 1500 : 0)), liquidez: elegivel ? 'diária (informada)' : 'conforme contrato informado', vencimento: sufixo === '03_cdb' ? d(45) : classe === 'tesouro_direto' ? somarMeses(hoje, 48) : null, elegivelReserva: elegivel, origem: 'demonstracao' });
    for (const n of [1, 2, 3]) {
      const cli = `cli_0${n}`;
      lanc(`lan_0${n}_${m}_salario`, cli, data, 'receita', n === 1 ? 4000 : n === 2 ? 8500 : 20000, 'cat_salario');
      if (n === 2) lanc(`lan_02_${m}_freelance`, cli, data, 'receita', 1500, 'cat_renda_variavel');
      for (const [cat, valor, fixa] of [['moradia', n === 1 ? 1800 : 2500, true], ['alimentacao', 1000, false], ['transporte', 400, false], ['saude', 300, true], ['lazer', 500, false], ['sazonais', 300, false]] as const) lanc(`lan_0${n}_${m}_${cat}`, cli, data, 'despesa', valor, `cat_${cat}`, { naturezaDespesa: fixa ? 'fixa' : 'variavel' });
    }
    lanc(`lan_02_${m}_aporte`, 'cli_02', data, 'aporte', 1500, null, { posicaoId: 'pos_02_cdb', metaId: 'meta_02_reserva' });
    for (const [id, juros, principal] of [['div_01_cartao', 780, 120], ['div_01_pessoal', 405, 295], ['div_01_cheque', 144, 106], ['div_03_sala', 1750, 750], ['div_03_praia', 800, 400]] as const) {
      const div = db.dividas.find(x => x.id === id)!;
      for (const [componente, valor] of [['juros', juros], ['principal', principal]] as const) lanc(`lan_${id}_${m}_${componente}`, div.clienteId, data, componente === 'juros' ? 'despesa' : 'amortizacao_divida', valor, componente === 'juros' ? 'cat_custos_financeiros' : null, { dividaId: id, imovelId: div.imovelId, grupoPagamentoId: `pg_${id}_${m}`, componentePagamento: componente, naturezaDespesa: componente === 'juros' ? 'fixa' : null });
    }
    const fat = `fat_01_${m}`;
    db.faturas.push({ ...r(fat), clienteId: 'cli_01', cartaoId: 'cart_01', mesReferencia: m, vencimento: diaNoMes(m, 1), status: 'paga', valorPago: c(400), pagaEm: data });
    for (const [cat, valor, parcelas] of [['vestuario', 100, 3], ['assinaturas', 300, 1]] as const) {
      db.comprasCartao.push({ ...r(`cmp_01_${m}_${cat}`), clienteId: 'cli_01', cartaoId: 'cart_01', data: diaNoMes(m, 1), descricao: 'Compra fictícia', categoriaId: `cat_${cat}`, valorTotal: c(valor * parcelas), parcelas, primeiraFatura: m, origem: 'demonstracao' });
      // Only the first installment is paid in this invoice; later invoices include the outstanding installments below.
      lanc(`lan_01_${m}_cartao_${cat}`, 'cli_01', data, 'despesa', valor, `cat_${cat}`, { origem: 'cartao', faturaId: fat });
    }
    const mov = (imovelId: string, tipo: GscDatabase['movimentosImovel'][number]['tipo'], valor: number) => db.movimentosImovel.push({ ...r(`mov_${imovelId}_${m}_${tipo}`), imovelId, data, tipo, periodoReferencia: ['aluguel_recebido', 'administracao', 'condominio', 'iptu'].includes(tipo) ? 'mensal' : 'avulso', valorTotal: c(valor), descricao: 'Movimento fictício', rateio: { modo: 'participacao' }, origem: 'demonstracao' });
    mov('imv_familia_praia', 'aluguel_recebido', 5000); mov('imv_familia_praia', 'administracao', 500); mov('imv_familia_praia', 'condominio', 300); mov('imv_familia_praia', 'manutencao', 200);
    if (offset !== -4) mov('imv_03_apto', 'aluguel_recebido', 2800);
    mov('imv_03_apto', offset === -4 ? 'condominio' : 'administracao', offset === -4 ? 600 : 280); mov('imv_03_apto', 'iptu', 120);
    if (offset === -3) mov('imv_03_apto', 'caucao_recebida', 5600);
    for (const n of [2, 3]) db.fotografias.push({ ...r(`foto_0${n}_${m}`), clienteId: `cli_0${n}`, mes: m, dataBase: data, caixa: n === 3 ? c(50000) : 0, investimentos: db.posicoes.filter(p => p.clienteId === `cli_0${n}` && p.dataBase === data).reduce((s, p) => s + p.valorMercado, 0), imoveis: n === 3 ? c(2250000) : 0, outrosBens: n === 3 ? c(260000) : 0, dividas: n === 3 ? c(450000) : 0, observacao: 'Saldos informados; não representam rentabilidade' });
  }
  // Reconcile every paid invoice with the installment schedule, including previous purchases.
  for (const f of db.faturas) {
    const anteriores = db.comprasCartao.filter(p => p.parcelas > 1 && p.primeiraFatura < f.mesReferencia && somarMesesChave(p.primeiraFatura, p.parcelas - 1) >= f.mesReferencia);
    const extra = anteriores.reduce((s, p) => s + p.valorTotal / p.parcelas, 0);
    if (extra) lanc(`lan_${f.id}_parcelas_anteriores`, 'cli_01', f.pagaEm!, 'despesa', extra / 100, 'cat_vestuario', { origem: 'cartao', faturaId: f.id });
    f.valorPago! += extra;
  }
  lanc('lan_02_transferencia', 'cli_02', d(-20), 'transferencia_interna', 10000, null);
  lanc('lan_03_resgate', 'cli_03', d(-15), 'resgate', 2000, null, { posicaoId: 'pos_03_fundo' });
  lanc('lan_01_credito', 'cli_01', diaNoMes(mes(-5), 1), 'credito_recebido', 10770, null, { dividaId: 'div_01_pessoal' });
  for (const [metaId, posicaoId, valor] of [['meta_02_reserva', 'pos_02_cdb', 12000], ['meta_02_apartamento', 'pos_02_ipca', 15000]] as const) db.alocacoesMeta.push({ ...r(`alo_${metaId}`), metaId, clienteId: 'cli_02', origem: { tipo: 'posicao', posicaoId }, valor: c(valor) });
  for (const m of listarMeses(mes(-5), mes(6))) for (const n of [1, 2]) for (const [cat, valor] of [['salario', n === 1 ? 4000 : 8500], ['renda_variavel', n === 1 ? 0 : 1500], ['moradia', n === 1 ? 1800 : 2500], ['alimentacao', 1000], ['transporte', 400], ['saude', 300], ['lazer', 500], ['sazonais', 300], ['vestuario', 100], ['assinaturas', 300]] as const) db.orcamento.push({ ...r(`orc_0${n}_${m}_${cat}`), clienteId: `cli_0${n}`, mes: m, categoriaId: `cat_${cat}`, previsto: c(valor) });
  const canais = ['whatsapp', 'telefone', 'email', 'presencial', 'online'] as const;
  for (let i = 0; i < 7; i++) {
    const clienteId = i === 3 ? 'cli_04' : i === 4 ? 'cli_05' : `cli_0${i % 3 + 1}`;
    db.interacoes.push({ ...r(`int_0${i + 1}`), clienteId, tipo: i === 6 ? 'nota_interna' : 'contato', canal: i === 6 ? null : canais[i % 5], ocorridoEm: inst(i === 0 ? -40 : i === 3 ? -45 : -7 - i), registradoEm: inst(i === 0 ? -2 : -1), assunto: i === 6 ? 'Nota interna' : 'Conversa de acompanhamento', resumo: 'Resumo fictício registrado manualmente', participantes: ['Consultor', 'Cliente fictício'], registradoPorId: 'resp_01', decisoes: null, proximoPasso: 'Revisar informações', origemRegistro: i === 0 ? 'colado' : 'digitado', vinculo: i === 0 ? { tipo: 'divida', id: 'div_01_cartao' } : i === 2 ? { tipo: 'imovel', id: 'imv_03_apto' } : null, eventoId: i === 1 ? 'evt_realizada' : null, historicoEdicoes: [] });
  }
  for (const [i, etapa] of (['novo_contato', 'reuniao', 'diagnostico', 'proposta', 'negociacao', 'ganho', 'perdido'] as const).entries()) db.oportunidades.push({ ...r(`opo_0${i + 1}`), clienteId: ['cli_06', 'cli_05', 'cli_04', 'cli_02', 'cli_01', 'cli_03', 'cli_03'][i], servico: 'Consultoria financeira fictícia', responsavelId: `resp_0${i % 3 + 1}`, etapa, abertaEm: d(-30), previsaoFechamento: i < 5 ? d(15) : null, proximoPasso: i < 5 ? 'Retomar proposta' : null, motivoPerda: etapa === 'perdido' ? 'Projeto adiado pelo potencial contratante' : null, valorProposta: i % 2 ? c(1500) : null, historicoEtapas: [{ em: inst(-20), de: null, para: etapa, autorId: 'resp_01' }] });
  const tarefas: [string, Tarefa['status'], number | null][] = [['Revisar orçamento vencido', 'pendente', -1], ['Solicitar extratos', 'aguardando_cliente', -5], ['Preparar plano hoje', 'em_andamento', 0], ['Retornar contato', 'pendente', 3], ['Conferência concluída', 'concluida', -3], ['Ação cancelada', 'cancelada', -2], ['Organizar materiais internos', 'pendente', null]];
  for (const [i, [titulo, status, dias]] of tarefas.entries()) db.tarefas.push({ ...r(`tar_0${i + 1}`), titulo, descricao: 'Ação demonstrativa', clienteId: i === 6 ? null : `cli_0${i % 4 + 1}`, responsavelId: `resp_0${i % 3 + 1}`, tipo: i === 3 ? 'retornar_contato' : 'revisar_orcamento', prazo: dias === null ? null : dias === 0 ? { tipo: 'instante', instante: inst(0, '23:59') } : { tipo: 'data', data: d(dias) }, prioridade: 'alta', status, concluidaEm: status === 'concluida' ? inst(-2) : null, canceladaEm: status === 'cancelada' ? inst(-1) : null, vinculo: i === 0 ? { tipo: 'divida', id: 'div_01_cartao' } : null, interacaoOrigemId: i === 0 ? 'int_01' : null, aplicacaoModeloId: null, historico: [{ em: inst(-10), autorId: 'resp_01', acao: 'criada', de: null, para: 'pendente' }, ...(status === 'concluida' || status === 'cancelada' ? [{ em: inst(status === 'concluida' ? -2 : -1), autorId: 'resp_01', acao: 'status' as const, de: 'pendente', para: status }] : [])] });
  const modelo = db.modelosTarefa[0];
  const tarefaIds = modelo.itens.map((item, i) => {
    const id = `tar_modelo_01_${i + 1}`;
    db.tarefas.push({ ...r(id), titulo: item.titulo, descricao: item.descricao, clienteId: 'cli_04', responsavelId: 'resp_02', tipo: item.tipo, prazo: { tipo: 'data', data: d(item.prazoDias) }, prioridade: item.prioridade, status: 'pendente', concluidaEm: null, canceladaEm: null, vinculo: null, interacaoOrigemId: null, aplicacaoModeloId: 'apl_01', historico: [{ em: agora, autorId: 'resp_01', acao: 'criada', de: null, para: 'pendente' }] });
    return id;
  });
  db.aplicacoesModelo.push({ ...r('apl_01'), modeloId: modelo.id, clienteId: 'cli_04', aplicadoEm: agora, aplicadoPorId: 'resp_01', tarefaIds });
  function evento(id: string, dias: number, hora: string, fim: string, status: Evento['status'], clienteId: string | null = 'cli_03', tipo: Evento['tipo'] = 'reuniao') {
    const e: Evento = { ...r(id), titulo: id, tipo, clienteId, responsavelId: 'resp_01', participantes: [{ tipo: 'responsavel', id: 'resp_01' }, ...(clienteId ? [{ tipo: 'cliente' as const, id: clienteId }] : [])], inicio: inst(dias, hora), fim: inst(dias, fim), local: 'Escritório demonstrativo', link: null, assunto: 'Acompanhamento', observacoes: null, status, bloqueiaAgenda: status === 'agendada' || status === 'realizada', serieId: null, ocorrenciaChave: null, excecaoSerie: false, interacaoId: null, historico: [{ em: inst(-10), autorId: 'resp_01', acao: 'criado', de: null, para: null }] };
    db.eventos.push(e); return e;
  }
  evento('evt_proxima', 2, '09:00', '10:00', 'agendada', 'cli_01');
  evento('evt_sobreposta_a', 5, '14:00', '15:00', 'agendada');
  evento('evt_sobreposta_b', 5, '14:30', '15:30', 'agendada', 'cli_02');
  const reagendada = evento('evt_reagendada', 20, '11:00', '12:00', 'agendada');
  reagendada.historico.push({ em: inst(-1), autorId: 'resp_01', acao: 'reagendado', de: inst(10, '11:00'), para: reagendada.inicio });
  evento('evt_realizada', -8, '09:00', '10:00', 'realizada', 'cli_02').interacaoId = 'int_02';
  evento('evt_cancelada', 8, '09:00', '10:00', 'cancelada');
  evento('evt_nao_realizada', -3, '09:00', '10:00', 'nao_realizada');
  evento('evt_interno', 4, '09:00', '10:00', 'agendada', null, 'compromisso_interno');
  evento('evt_bloqueio', 6, '09:00', '10:00', 'agendada', null, 'bloqueio');
  // Títulos e assuntos fictícios dos compromissos demonstrativos.
  Object.assign(db.eventos.find(e => e.id === 'evt_proxima')!, { titulo: 'Acompanhamento do plano de dívidas', assunto: 'Revisar propostas de renegociação e próximos pagamentos.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_sobreposta_a')!, { titulo: 'Revisão do patrimônio familiar', assunto: 'Revisar a distribuição dos investimentos do Cliente Exemplo 03.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_sobreposta_b')!, { titulo: 'Planejamento de novos aportes', assunto: 'Avaliar aportes para construção de patrimônio do Cliente Exemplo 02.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_reagendada')!, { titulo: 'Revisão patrimonial reagendada', assunto: 'Retomar a revisão dos investimentos do Cliente Exemplo 03 na nova data.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_realizada')!, { titulo: 'Revisão da carteira de investimentos', assunto: 'Revisão realizada da carteira do Cliente Exemplo 02.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_cancelada')!, { titulo: 'Revisão de investimentos cancelada', assunto: 'Revisão do Cliente Exemplo 03 cancelada; aguardar nova definição de data.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_nao_realizada')!, { titulo: 'Acompanhamento patrimonial não realizado', assunto: 'Encontro do Cliente Exemplo 03 não realizado; combinar novo contato.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_interno')!, { titulo: 'Alinhamento da equipe de consultoria', assunto: 'Organizar as revisões e os próximos atendimentos da equipe.' });
  Object.assign(db.eventos.find(e => e.id === 'evt_bloqueio')!, { titulo: 'Horário reservado para planejamento', assunto: 'Reserva interna para preparar os planos de atendimento.' });

  const serieId = 'serie_03_revisao';
  db.series.push({ ...r(serieId), titulo: 'Revisão mensal', tipo: 'reuniao', clienteId: 'cli_03', responsavelId: 'resp_01', diaDoMes: 31, horaInicio: '10:00', duracaoMinutos: 60, mesInicio: mes(-2), mesFim: mes(3), local: null, link: null, assunto: 'Revisão patrimonial', status: 'ativa', serieAnteriorId: null });
  // Any six consecutive months contain at least one month shorter than 31 days.
  for (const m of listarMeses(mes(-2), mes(3))) {
    const data = diaNoMes(m, 31);
    const e = evento(`${serieId}--${m}`, 1, '10:00', '11:00', data < hoje ? 'realizada' : 'agendada');
    e.titulo = 'Revisão mensal'; e.inicio = criarInstante(data, '10:00'); e.fim = criarInstante(data, '11:00'); e.serieId = serieId; e.ocorrenciaChave = m;
  }
  // Receita da própria consultoria: somente fees e comissões fictícias.
  for (let i = 0; i < 4; i++) db.contratosFee.push({ ...r(`fee_0${i + 1}`), clienteId: `cli_0${i + 1}`, valorMensal: c([450, 750, 1500, 1000][i]!), inicio: somarMeses(hoje, [-17, -12, -8, -2][i]!), fim: null, diaVencimento: 10, observacoes: 'Fee mensal fictício' });
  db.contratosFee.push({ ...r('fee_encerrado'), clienteId: 'cli_04', valorMensal: c(650), inicio: somarMeses(hoje, -16), fim: somarMeses(hoje, -4), diaVencimento: null, observacoes: 'Contrato anterior encerrado' });
  const produtosComissao = [
    { produto: 'credito', parceiro: 'Banco Fictício A', descricao: 'Crédito com garantia de imóvel' },
    { produto: 'consorcio', parceiro: 'Administradora Fictícia', descricao: 'Consórcio imobiliário' },
    { produto: 'seguro', parceiro: 'Seguradora Fictícia', descricao: 'Seguro de vida' },
    { produto: 'cambio', parceiro: 'Corretora de Câmbio Fictícia', descricao: 'Câmbio para viagem/remessa' },
  ] as const;
  for (let i = 0; i < 20; i++) db.comissoes.push({ ...r(`comissao_${i + 1}`), clienteId: i === 0 ? null : `cli_0${i % 4 + 1}`, ...produtosComissao[i % 4]!, valor: c(180 + i * 65), data: i >= 17 ? d((i - 16) * 10) : realizado(mes(-Math.floor(i * 12 / 17)), 15), status: i >= 17 ? 'prevista' : i === 16 ? 'cancelada' : 'recebida', observacoes: 'Valor da comissão da GSC; não representa o volume da operação' });
  return db;
}

