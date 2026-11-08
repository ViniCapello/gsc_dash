/** Valores monetários inteiros em centavos; null em campos opcionais significa desconhecido. */
export type Cents = number;
/** Pontos-base inteiros: 10000 = 100%. Taxas de juros usam percentual simples. */
export type Bp = number;
/** Data civil YYYY-MM-DD no fuso America/Sao_Paulo. */
export type LocalDate = string;
export type MonthKey = string;
/** ISO-8601 com offset explícito. */
export type Instant = string;
export type Id = string;
export interface Registro { id: Id; criadoEm: Instant; atualizadoEm: Instant }
/** Consultor fictício, não um usuário autenticado. */
export interface Responsavel extends Registro { nome: string; iniciais: string; email: string | null; ativo: boolean }
export interface Familia extends Registro { nome: string; tipo: 'familia' | 'empresa'; observacoes: string | null }
export type StatusCliente = 'potencial' | 'implantacao' | 'ativo' | 'inativo';
export type Interesse = 'organizacao_financeira' | 'dividas' | 'investimentos' | 'imoveis' | 'credito' | 'outros';
export type FocoAtendimento = 'organizacao_dividas' | 'construcao_patrimonio' | 'gestao_patrimonial';
export interface MudancaStatusCliente { em: Instant; de: StatusCliente | null; para: StatusCliente; autorId: Id }
/** Cadastro único compartilhado pelo CRM e pelas finanças; telefone é texto. */
export interface Cliente extends Registro {
  nome: string; nomePreferido: string | null; telefone: string | null; email: string | null; cidade: string | null;
  origem: string | null; indicadoPor: string | null; responsavelId: Id;
  status: StatusCliente; historicoStatus: MudancaStatusCliente[]; arquivado: boolean; arquivadoEm: Instant | null;
  interesses: Interesse[]; focos: FocoAtendimento[]; etiquetas: string[]; observacoes: string | null;
  familiaId: Id | null; dataCadastro: LocalDate; periodicidadeContatoDias: number | null; metaReservaMeses: number | null;
}
/** Pessoa de contato, não titular de patrimônio. */
export interface ContatoRelacionado extends Registro { clienteId: Id; nome: string; papel: string; telefone: string | null; email: string | null; observacoes: string | null }
export interface Diagnostico extends Registro { clienteId: Id; data: LocalDate; composicaoFamiliar: string | null; dependentes: number | null; rendaLiquidaMensal: Cents | null; variabilidadeRenda: 'fixa' | 'variavel' | 'mista' | null; despesasEssenciaisMensais: Cents | null; gastosAjustaveisMensais: Cents | null; reservasDisponiveis: Cents | null; objetivosPrioritarios: string | null; observacoes: string | null }
export type TipoLancamento = 'receita' | 'despesa' | 'aporte' | 'resgate' | 'transferencia_interna' | 'credito_recebido' | 'amortizacao_divida' | 'compra_bem' | 'venda_bem';
export type GrupoCategoria = 'receita_fixa' | 'receita_variavel' | 'essencial' | 'discricionario' | 'sazonal' | 'custo_financeiro';
/** Categoria editável compartilhada por todos os clientes. */
export interface Categoria extends Registro { nome: string; grupo: GrupoCategoria; ativa: boolean }
export type OrigemRegistro = 'manual' | 'importacao_csv' | 'demonstracao' | 'cartao';
/** Valor sempre positivo; tipo determina a direção. Parcelas separam principal
 * (amortizacao_divida) e juros/encargos (despesa), unidos por grupoPagamentoId.
 * Nunca lançar a parcela inteira também como despesa. */
export interface Lancamento extends Registro {
  clienteId: Id; data: LocalDate; tipo: TipoLancamento; categoriaId: Id | null; valor: Cents;
  descricao: string; origem: OrigemRegistro; naturezaDespesa: 'fixa' | 'variavel' | null;
  dividaId: Id | null; imovelId: Id | null; ativoId: Id | null; posicaoId: Id | null; metaId: Id | null; faturaId: Id | null;
  grupoPagamentoId: Id | null; componentePagamento: 'principal' | 'juros' | 'encargos' | null;
}
/** Previsto separado dos lançamentos realizados. */
export interface OrcamentoItem extends Registro { clienteId: Id; mes: MonthKey; categoriaId: Id; previsto: Cents }
/** Limite de crédito nunca é renda. */
export interface CartaoCredito extends Registro { clienteId: Id; apelido: string; emissor: string | null; diaFechamento: number | null; diaVencimento: number; limite: Cents | null }
/** Alimenta consumo e compromissos; não movimenta caixa na compra. */
export interface CompraCartao extends Registro { clienteId: Id; cartaoId: Id; data: LocalDate; descricao: string; categoriaId: Id; valorTotal: Cents; parcelas: number; primeiraFatura: MonthKey; origem: OrigemRegistro }
/** Pagamento gera despesas por categoria, origem cartao e faturaId; nunca
 * uma segunda despesa pelo total da fatura. */
export interface FaturaCartao extends Registro { clienteId: Id; cartaoId: Id; mesReferencia: MonthKey; vencimento: LocalDate; status: 'aberta' | 'paga' | 'paga_parcialmente'; valorPago: Cents | null; pagaEm: LocalDate | null }
export interface Titularidade { clienteId: Id; participacaoBp: Bp }
export type TipoAtivo = 'caixa' | 'veiculo' | 'participacao_empresarial' | 'outro_bem';
/** Consolidar participação empresarial OU ativos subjacentes, nunca ambos. */
export interface Ativo extends Registro { tipo: TipoAtivo; descricao: string; titulares: Titularidade[]; valor: Cents | null; dataBase: LocalDate | null; fonte: string | null; liquidez: string | null; elegivelReserva: boolean; baseConsolidacao: 'participacao' | 'ativos_subjacentes' | null; imovelIdsSubjacentes: Id[]; observacoes: string | null }
export type ClasseInvestimento = 'renda_fixa' | 'tesouro_direto' | 'fundos' | 'acoes' | 'fundos_imobiliarios' | 'previdencia' | 'poupanca' | 'cripto' | 'outros';
/** posicaoId identifica a posição lógica; único junto com dataBase.
 * Liquidez é informada, nunca presumida. */
export interface PosicaoInvestimento extends Registro { posicaoId: Id; clienteId: Id; dataBase: LocalDate; instituicao: string; classe: ClasseInvestimento; ativo: string; valorMercado: Cents; liquidez: string | null; vencimento: LocalDate | null; elegivelReserva: boolean; origem: OrigemRegistro }
/** Histórico mensal imutável. */
export interface FotografiaPatrimonio extends Registro { clienteId: Id; mes: MonthKey; dataBase: LocalDate; caixa: Cents | null; investimentos: Cents | null; imoveis: Cents | null; outrosBens: Cents | null; dividas: Cents | null; observacao: string | null }
export type TipoImovel = 'casa' | 'apartamento' | 'terreno' | 'comercial' | 'rural' | 'outro';
export type FinalidadeImovel = 'moradia' | 'aluguel' | 'uso_proprio_adicional' | 'construcao' | 'venda_planejada';
export type StatusOcupacao = 'ocupado_proprietario' | 'alugado' | 'vago' | 'em_obra' | 'outro';
/** Identificador global; titularidade fica em ParticipacaoImovel. */
export interface Imovel extends Registro { apelido: string; tipo: TipoImovel; cidade: string | null; finalidade: FinalidadeImovel; statusOcupacao: StatusOcupacao; valorAquisicao: Cents | null; dataAquisicao: LocalDate | null; valorFiscal: Cents | null; observacoes: string | null }
export interface ParticipacaoImovel extends Registro { imovelId: Id; clienteId: Id; participacaoBp: Bp }
/** Avaliação informada e datada, sem valorização automática. */
export interface AvaliacaoImovel extends Registro { imovelId: Id; data: LocalDate; valor: Cents; fonte: string }
export interface ContratoLocacao extends Registro { imovelId: Id; inquilino: string | null; inicio: LocalDate; fim: LocalDate | null; aluguelContratado: Cents; diaVencimento: number | null; caucao: Cents | null; ativo: boolean }
export interface PeriodoVacancia extends Registro { imovelId: Id; inicio: LocalDate; fim: LocalDate | null; motivo: string | null }
export type TipoMovimentoImovel = 'aluguel_recebido' | 'administracao' | 'condominio' | 'iptu' | 'manutencao' | 'seguro' | 'tributo' | 'outro_custo' | 'caucao_recebida' | 'caucao_devolvida';
export type RateioMovimento = { modo: 'participacao' } | { modo: 'explicito'; partes: { clienteId: Id; valor: Cents }[] };
export type PeriodoReferencia = 'mensal' | 'anual' | 'avulso';
/** Registro único no imóvel: cotas dos donos são derivadas, nunca copiadas
 * para Lancamento. Caução não é aluguel. Financiamento é Lancamento do cliente
 * vinculado por dividaId e imovelId. */
export interface MovimentoImovel extends Registro {
  imovelId: Id; data: LocalDate; tipo: TipoMovimentoImovel;
  /** A que período o valor pago se refere: 'mensal' = parcela ou valor de um mês;
 * 'anual' = cota única ou valor do ano; 'avulso' = pagamento pontual.
 * Não muda o regime de caixa; null = não informado (registros criados antes do esquema 2). */
  periodoReferencia: PeriodoReferencia | null;
  valorTotal: Cents; descricao: string | null; rateio: RateioMovimento; origem: OrigemRegistro
}
export type ModalidadeDivida = 'cartao_rotativo' | 'cheque_especial' | 'emprestimo_pessoal' | 'consignado' | 'financiamento_imobiliario' | 'financiamento_veiculo' | 'renegociacao' | 'outros';
/** Obrigação econômica atribuída ao cliente, não responsabilidade jurídica.
 * Contratos compartilhados usam um registro por cliente e obrigacaoOrigemId.
 * saldoDevedor é saldo para quitação na data-base; taxa ausente é desconhecida. */
export interface Divida extends Registro {
  clienteId: Id; credor: string; modalidade: ModalidadeDivida;
  saldoDevedor: Cents | null; principalRemanescente: Cents | null; somaParcelasFuturas: Cents | null; dataBase: LocalDate;
  taxaPercentual: number | null; periodicidadeTaxa: 'mensal' | 'anual' | null; cetAnualPercentual: number | null; parcela: Cents | null;
  diaVencimento: number | null; prazoRestanteMeses: number | null; diasAtraso: number | null; encargosMensais: Cents | null; encargosDescricao: string | null;
  garantia: string | null; imovelId: Id | null; obrigacaoOrigemId: Id | null; responsabilidadeEconomicaBp: Bp | null;
  prioridade: number | null; indexada: boolean; observacoes: string | null; origem: OrigemRegistro;
}
export interface PropostaRenegociacao extends Registro { dividaId: Id; clienteId: Id; data: LocalDate; fonte: string; entrada: Cents | null; valorParcela: Cents | null; quantidadeParcelas: number | null; cetAnualPercentual: number | null; custosAdicionais: Cents | null; descontoInformado: Cents | null; garantiaExigida: string | null; status: 'recebida' | 'em_analise' | 'aceita' | 'recusada'; observacoes: string | null }
export interface AjusteAcordado { descricao: string; tipo: 'reducao_gasto' | 'aumento_renda'; valorMensal: Cents }
export interface PlanoDivida extends Registro { clienteId: Id; dataInicio: LocalDate; valorMensalReservado: Cents; estrategia: 'custo' | 'menor_saldo' | 'manual'; ordemManual: Id[]; ajustesAcordados: AjusteAcordado[]; observacoes: string | null }
export type CategoriaMeta = 'sair_divida' | 'reserva' | 'compra_imovel' | 'viagem' | 'educacao' | 'aposentadoria' | 'personalizada';
/** sair_divida referencia dívida existente; não cria outro passivo. */
export interface Meta extends Registro { clienteId: Id; nome: string; categoria: CategoriaMeta; valorAlvo: Cents | null; prazo: LocalDate | null; prioridade: number; aportePlanejadoMensal: Cents | null; dividaId: Id | null; status: 'ativa' | 'concluida' | 'pausada'; observacoes: string | null }
export type OrigemAlocacao = { tipo: 'ativo'; ativoId: Id } | { tipo: 'posicao'; posicaoId: Id };
/** Reserva de patrimônio existente, não um novo ativo. */
export interface AlocacaoMeta extends Registro { metaId: Id; clienteId: Id; origem: OrigemAlocacao; valor: Cents }
export type PremissasRetorno = { modo: 'real'; retornoRealAnualPct: number } | { modo: 'nominal'; retornoNominalLiquidoAnualPct: number; inflacaoAnualPct: number };
/** Cenários nunca sobrescrevem dados realizados. */
export interface Cenario extends Registro { clienteId: Id; nome: string; horizonteMeses: number; premissas: PremissasRetorno; rendaMensal: Cents | null; despesasMensais: Cents | null; pagamentoDividasMensal: Cents | null; aportesPorMeta: { metaId: Id; valorMensal: Cents }[]; observacoes: string | null }
export interface RevisaoMensal extends Registro { clienteId: Id; mes: MonthKey; resumo: string; decisoes: string | null; justificativas: string | null; autorId: Id }
export type CanalInteracao = 'whatsapp' | 'telefone' | 'email' | 'presencial' | 'online' | 'outro';
export type TipoVinculo = 'meta' | 'divida' | 'imovel' | 'oportunidade' | 'reuniao';
export interface Vinculo { tipo: TipoVinculo; id: Id }
export interface EdicaoRegistro { em: Instant; autorId: Id; campos: string[] }
export interface Interacao extends Registro { clienteId: Id; tipo: 'contato' | 'nota_interna'; canal: CanalInteracao | null; ocorridoEm: Instant; registradoEm: Instant; assunto: string; resumo: string; participantes: string[]; registradoPorId: Id; decisoes: string | null; proximoPasso: string | null; origemRegistro: 'digitado' | 'colado' | 'demonstracao'; vinculo: Vinculo | null; eventoId: Id | null; historicoEdicoes: EdicaoRegistro[] }
export type TipoTarefa = 'retornar_contato' | 'solicitar_documentos' | 'revisar_orcamento' | 'preparar_plano' | 'acompanhar_renegociacao' | 'revisar_carteira' | 'atualizar_avaliacao_imovel' | 'outro';
export type PrazoTarefa = { tipo: 'data'; data: LocalDate } | { tipo: 'instante'; instante: Instant };
export type StatusTarefa = 'pendente' | 'em_andamento' | 'aguardando_cliente' | 'concluida' | 'cancelada';
export type Prioridade = 'baixa' | 'media' | 'alta';
export interface HistoricoTarefa { em: Instant; autorId: Id; acao: 'criada' | 'status' | 'reagendada' | 'editada'; de: string | null; para: string | null }
export interface Tarefa extends Registro { titulo: string; descricao: string | null; clienteId: Id | null; responsavelId: Id; tipo: TipoTarefa; prazo: PrazoTarefa | null; prioridade: Prioridade; status: StatusTarefa; concluidaEm: Instant | null; canceladaEm: Instant | null; vinculo: Vinculo | null; interacaoOrigemId: Id | null; aplicacaoModeloId: Id | null; historico: HistoricoTarefa[] }
export interface ItemModeloTarefa { titulo: string; tipo: TipoTarefa; prazoDias: number; prioridade: Prioridade; descricao: string | null }
export interface ModeloTarefa extends Registro { nome: string; descricao: string | null; itens: ItemModeloTarefa[] }
export interface AplicacaoModelo extends Registro { modeloId: Id; clienteId: Id; aplicadoEm: Instant; aplicadoPorId: Id; tarefaIds: Id[] }
export type TipoEvento = 'reuniao' | 'compromisso_interno' | 'bloqueio';
export type StatusEvento = 'agendada' | 'realizada' | 'cancelada' | 'nao_realizada';
export interface ParticipanteEvento { tipo: 'cliente' | 'contato' | 'responsavel'; id: Id }
export interface HistoricoEvento { em: Instant; autorId: Id; acao: 'criado' | 'reagendado' | 'status' | 'editado'; de: string | null; para: string | null }
export interface Evento extends Registro { titulo: string; tipo: TipoEvento; clienteId: Id | null; responsavelId: Id; participantes: ParticipanteEvento[]; inicio: Instant; fim: Instant; local: string | null; link: string | null; assunto: string | null; observacoes: string | null; status: StatusEvento; bloqueiaAgenda: boolean; serieId: Id | null; ocorrenciaChave: MonthKey | null; excecaoSerie: boolean; interacaoId: Id | null; historico: HistoricoEvento[] }
/** diaDoMes 1..31 limitado ao último dia de cada mês; horaInicio HH:mm local. */
export interface SerieRecorrente extends Registro { titulo: string; tipo: TipoEvento; clienteId: Id | null; responsavelId: Id; diaDoMes: number; horaInicio: string; duracaoMinutos: number; mesInicio: MonthKey; mesFim: MonthKey; local: string | null; link: string | null; assunto: string | null; status: 'ativa' | 'encerrada'; serieAnteriorId: Id | null }
export type EtapaFunil = 'novo_contato' | 'reuniao' | 'diagnostico' | 'proposta' | 'negociacao' | 'ganho' | 'perdido';
export interface MudancaEtapa { em: Instant; de: EtapaFunil | null; para: EtapaFunil; autorId: Id }
/** valorProposta é honorário opcional da GSC, nunca patrimônio do cliente. */
export interface Oportunidade extends Registro { clienteId: Id; servico: string; responsavelId: Id; etapa: EtapaFunil; abertaEm: LocalDate; previsaoFechamento: LocalDate | null; proximoPasso: string | null; motivoPerda: string | null; valorProposta: Cents | null; historicoEtapas: MudancaEtapa[] }
export interface ConfigDemo { fuso: 'America/Sao_Paulo'; usuarioAtualId: Id; periodicidadePadraoDias: number; diasDadoAntigo: number }
export type ProdutoComissao = 'credito' | 'consorcio' | 'seguro' | 'cambio' | 'outro';
export type StatusComissao = 'prevista' | 'recebida' | 'cancelada';
/** Fee mensal integral quando inicio <= último dia e fim null ou >= primeiro dia do mês. */
export interface ContratoFee extends Registro { clienteId: Id; valorMensal: Cents; inicio: LocalDate; fim: LocalDate | null; diaVencimento: number | null; observacoes: string | null }
/** valor é a comissão da GSC, nunca o valor da operação. clienteId null = sem vínculo. */
export interface Comissao extends Registro { clienteId: Id | null; produto: ProdutoComissao; parceiro: string | null; descricao: string; valor: Cents; data: LocalDate; status: StatusComissao; observacoes: string | null }

export interface GscDatabase {
  schemaVersion: number; ambiente: 'demonstracao'; atualizadoEm: Instant; config: ConfigDemo;
  responsaveis: Responsavel[]; familias: Familia[]; clientes: Cliente[]; contatos: ContatoRelacionado[]; diagnosticos: Diagnostico[];
  categorias: Categoria[]; lancamentos: Lancamento[]; orcamento: OrcamentoItem[]; cartoes: CartaoCredito[]; comprasCartao: CompraCartao[]; faturas: FaturaCartao[];
  ativos: Ativo[]; posicoes: PosicaoInvestimento[]; fotografias: FotografiaPatrimonio[];
  imoveis: Imovel[]; participacoesImovel: ParticipacaoImovel[]; avaliacoesImovel: AvaliacaoImovel[]; contratosLocacao: ContratoLocacao[]; vacancias: PeriodoVacancia[]; movimentosImovel: MovimentoImovel[];
  dividas: Divida[]; propostasRenegociacao: PropostaRenegociacao[]; planosDivida: PlanoDivida[];
  metas: Meta[]; alocacoesMeta: AlocacaoMeta[]; cenarios: Cenario[]; revisoesMensais: RevisaoMensal[];
  interacoes: Interacao[]; tarefas: Tarefa[]; modelosTarefa: ModeloTarefa[]; aplicacoesModelo: AplicacaoModelo[]; eventos: Evento[]; series: SerieRecorrente[]; oportunidades: Oportunidade[];
  contratosFee: ContratoFee[]; comissoes: Comissao[];
}
export const SCHEMA_VERSION = 3;
export type NomeColecao = { [K in keyof GscDatabase]: GscDatabase[K] extends readonly unknown[] ? K : never }[keyof GscDatabase];
export const NOMES_COLECOES = [
  'responsaveis', 'familias', 'clientes', 'contatos', 'diagnosticos',
  'categorias', 'lancamentos', 'orcamento', 'cartoes', 'comprasCartao', 'faturas',
  'ativos', 'posicoes', 'fotografias',
  'imoveis', 'participacoesImovel', 'avaliacoesImovel', 'contratosLocacao', 'vacancias', 'movimentosImovel',
  'dividas', 'propostasRenegociacao', 'planosDivida',
  'metas', 'alocacoesMeta', 'cenarios', 'revisoesMensais',
  'interacoes', 'tarefas', 'modelosTarefa', 'aplicacoesModelo', 'eventos', 'series', 'oportunidades', 'contratosFee', 'comissoes',
] as const satisfies readonly NomeColecao[];
export function criarBancoVazio(params: { agora: Instant; usuarioAtualId: Id }): GscDatabase {
  const colecoes = {
    responsaveis: [], familias: [], clientes: [], contatos: [], diagnosticos: [],
    categorias: [], lancamentos: [], orcamento: [], cartoes: [], comprasCartao: [], faturas: [],
    ativos: [], posicoes: [], fotografias: [],
    imoveis: [], participacoesImovel: [], avaliacoesImovel: [], contratosLocacao: [], vacancias: [], movimentosImovel: [],
    dividas: [], propostasRenegociacao: [], planosDivida: [],
    metas: [], alocacoesMeta: [], cenarios: [], revisoesMensais: [],
    interacoes: [], tarefas: [], modelosTarefa: [], aplicacoesModelo: [], eventos: [], series: [], oportunidades: [], contratosFee: [], comissoes: [],
  } satisfies Pick<GscDatabase, NomeColecao>;
  return { schemaVersion: SCHEMA_VERSION, ambiente: 'demonstracao', atualizadoEm: params.agora,
    config: { fuso: 'America/Sao_Paulo', usuarioAtualId: params.usuarioAtualId, periodicidadePadraoDias: 30, diasDadoAntigo: 45 }, ...colecoes };
}
export type StatusCalculo = 'ok' | 'parcial' | 'nao_disponivel' | 'nao_calculavel';
