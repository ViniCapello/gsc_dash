import type {
  CanalInteracao,
  CategoriaMeta,
  ClasseInvestimento,
  EtapaFunil,
  FinalidadeImovel,
  FocoAtendimento,
  GrupoCategoria,
  Interesse,
  ModalidadeDivida,
  NomeColecao,
  OrigemRegistro,
  PeriodoReferencia,
  ProdutoComissao,
  StatusComissao,
  Prioridade,
  StatusCliente,
  StatusEvento,
  StatusOcupacao,
  StatusTarefa,
  TipoAtivo,
  TipoEvento,
  TipoImovel,
  TipoLancamento,
  TipoMovimentoImovel,
  TipoTarefa,
  TipoVinculo,
} from '../domain'

export const STATUS_CLIENTE: Record<StatusCliente, string> = {
  potencial: 'Potencial cliente',
  implantacao: 'Em implantação',
  ativo: 'Ativo',
  inativo: 'Inativo',
}

export const INTERESSES: Record<Interesse, string> = {
  organizacao_financeira: 'Organização financeira',
  dividas: 'Dívidas',
  investimentos: 'Investimentos',
  imoveis: 'Imóveis',
  credito: 'Crédito',
  outros: 'Outros serviços',
}

export const FOCOS: Record<FocoAtendimento, string> = {
  organizacao_dividas: 'Organização financeira e dívidas',
  construcao_patrimonio: 'Construção de patrimônio',
  gestao_patrimonial: 'Consolidação e gestão patrimonial',
}

export const FOCOS_CURTOS: Record<FocoAtendimento, string> = {
  organizacao_dividas: 'Dívidas e orçamento',
  construcao_patrimonio: 'Construção de patrimônio',
  gestao_patrimonial: 'Gestão patrimonial',
}

export const TIPOS_LANCAMENTO: Record<TipoLancamento, string> = {
  receita: 'Receita',
  despesa: 'Despesa',
  aporte: 'Aporte',
  resgate: 'Resgate',
  transferencia_interna: 'Transferência interna',
  credito_recebido: 'Crédito recebido',
  amortizacao_divida: 'Amortização de dívida',
  compra_bem: 'Compra de bem',
  venda_bem: 'Venda de bem',
}

export const GRUPOS_CATEGORIA: Record<GrupoCategoria, string> = {
  receita_fixa: 'Receita fixa',
  receita_variavel: 'Receita variável',
  essencial: 'Gasto essencial',
  discricionario: 'Gasto discricionário',
  sazonal: 'Gasto sazonal',
  custo_financeiro: 'Custo financeiro',
}

export const ORIGENS_REGISTRO: Record<OrigemRegistro, string> = {
  manual: 'Cadastro manual',
  importacao_csv: 'Importação CSV',
  demonstracao: 'Demonstração',
  cartao: 'Fatura de cartão',
}

export const TIPOS_ATIVO: Record<TipoAtivo, string> = {
  caixa: 'Caixa',
  veiculo: 'Veículo',
  participacao_empresarial: 'Participação empresarial',
  outro_bem: 'Outro bem',
}

export const CLASSES_INVESTIMENTO: Record<ClasseInvestimento, string> = {
  renda_fixa: 'Renda fixa',
  tesouro_direto: 'Tesouro Direto',
  fundos: 'Fundos',
  acoes: 'Ações',
  fundos_imobiliarios: 'Fundos imobiliários',
  previdencia: 'Previdência',
  poupanca: 'Poupança',
  cripto: 'Criptoativos',
  outros: 'Outros',
}

export const TIPOS_IMOVEL: Record<TipoImovel, string> = {
  casa: 'Casa',
  apartamento: 'Apartamento',
  terreno: 'Terreno',
  comercial: 'Imóvel comercial',
  rural: 'Imóvel rural',
  outro: 'Outro',
}

export const FINALIDADES_IMOVEL: Record<FinalidadeImovel, string> = {
  moradia: 'Moradia',
  aluguel: 'Aluguel',
  uso_proprio_adicional: 'Uso próprio adicional',
  construcao: 'Construção',
  venda_planejada: 'Venda planejada',
}

export const OCUPACAO: Record<StatusOcupacao, string> = {
  ocupado_proprietario: 'Ocupado pelo proprietário',
  alugado: 'Alugado',
  vago: 'Vago',
  em_obra: 'Em obra',
  outro: 'Outro',
}

export const MOVIMENTOS_IMOVEL: Record<TipoMovimentoImovel, string> = {
  aluguel_recebido: 'Aluguel recebido',
  administracao: 'Administração',
  condominio: 'Condomínio pago pelo proprietário',
  iptu: 'IPTU',
  manutencao: 'Manutenção',
  seguro: 'Seguro',
  tributo: 'Tributo informado',
  outro_custo: 'Outro custo',
  caucao_recebida: 'Caução recebida (a devolver)',
  caucao_devolvida: 'Caução devolvida',
}

export const MODALIDADES_DIVIDA: Record<ModalidadeDivida, string> = {
  cartao_rotativo: 'Cartão de crédito (rotativo)',
  cheque_especial: 'Cheque especial',
  emprestimo_pessoal: 'Empréstimo pessoal',
  consignado: 'Consignado',
  financiamento_imobiliario: 'Financiamento imobiliário',
  financiamento_veiculo: 'Financiamento de veículo',
  renegociacao: 'Renegociação',
  outros: 'Outros',
}

export const CATEGORIAS_META: Record<CategoriaMeta, string> = {
  sair_divida: 'Sair de uma dívida',
  reserva: 'Reserva',
  compra_imovel: 'Compra de imóvel',
  viagem: 'Viagem',
  educacao: 'Educação',
  aposentadoria: 'Aposentadoria',
  personalizada: 'Objetivo personalizado',
}

export const CANAIS: Record<CanalInteracao, string> = {
  whatsapp: 'WhatsApp',
  telefone: 'Telefone',
  email: 'E-mail',
  presencial: 'Reunião presencial',
  online: 'Reunião online',
  outro: 'Outro canal',
}

export const TIPOS_TAREFA: Record<TipoTarefa, string> = {
  retornar_contato: 'Retornar contato',
  solicitar_documentos: 'Solicitar documentos',
  revisar_orcamento: 'Revisar orçamento',
  preparar_plano: 'Preparar plano',
  acompanhar_renegociacao: 'Acompanhar renegociação',
  revisar_carteira: 'Revisar carteira',
  atualizar_avaliacao_imovel: 'Atualizar avaliação de imóvel',
  outro: 'Outra',
}

export const STATUS_TAREFA: Record<StatusTarefa, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  aguardando_cliente: 'Aguardando cliente',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
}

export const PRIORIDADES: Record<Prioridade, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

export const TIPOS_EVENTO: Record<TipoEvento, string> = {
  reuniao: 'Reunião',
  compromisso_interno: 'Compromisso interno',
  bloqueio: 'Bloqueio de agenda',
}

export const STATUS_EVENTO: Record<StatusEvento, string> = {
  agendada: 'Agendada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  nao_realizada: 'Não realizada',
}

export const ETAPAS_FUNIL: Record<EtapaFunil, string> = {
  novo_contato: 'Novo contato',
  reuniao: 'Reunião',
  diagnostico: 'Diagnóstico',
  proposta: 'Proposta',
  negociacao: 'Negociação',
  ganho: 'Ganho',
  perdido: 'Perdido',
}

export const TIPOS_VINCULO: Record<TipoVinculo, string> = {
  meta: 'Meta',
  divida: 'Dívida',
  imovel: 'Imóvel',
  oportunidade: 'Oportunidade',
  reuniao: 'Reunião',
}

export const STATUS_PROPOSTA: Record<'recebida' | 'em_analise' | 'aceita' | 'recusada', string> = {
  recebida: 'Recebida',
  em_analise: 'Em análise',
  aceita: 'Aceita',
  recusada: 'Recusada',
}

export const STATUS_FATURA: Record<'aberta' | 'paga' | 'paga_parcialmente', string> = {
  aberta: 'Aberta',
  paga: 'Paga',
  paga_parcialmente: 'Paga parcialmente',
}

/** Lista [valor, rótulo] para montar <select>. */
/** A que período se refere o valor de um movimento de imóvel (não muda o regime de caixa). */
export const PERIODOS_REFERENCIA: Record<PeriodoReferencia, string> = {
  mensal: 'Um mês (parcela ou mensalidade)',
  anual: 'Um ano inteiro (cota única ou anuidade)',
  avulso: 'Pagamento avulso (único)',
}

export const PERIODOS_REFERENCIA_CURTOS: Record<PeriodoReferencia, string> = { mensal: 'mensal', anual: 'anual', avulso: 'avulso' }

/** Nome de cada coleção no singular e no plural, para descrever o impacto de uma exclusão. */
export const NOMES_REGISTROS: Record<NomeColecao, [string, string]> = {
  responsaveis: ['responsável', 'responsáveis'],
  familias: ['família', 'famílias'],
  clientes: ['cadastro de cliente', 'cadastros de clientes'],
  contatos: ['pessoa de contato', 'pessoas de contato'],
  diagnosticos: ['diagnóstico', 'diagnósticos'],
  categorias: ['categoria', 'categorias'],
  lancamentos: ['lançamento', 'lançamentos'],
  orcamento: ['item de orçamento', 'itens de orçamento'],
  cartoes: ['cartão de crédito', 'cartões de crédito'],
  comprasCartao: ['compra no cartão', 'compras no cartão'],
  faturas: ['fatura', 'faturas'],
  ativos: ['bem ou conta', 'bens ou contas'],
  posicoes: ['registro de posição', 'registros de posição'],
  fotografias: ['fotografia mensal', 'fotografias mensais'],
  imoveis: ['imóvel', 'imóveis'],
  participacoesImovel: ['participação em imóvel', 'participações em imóveis'],
  avaliacoesImovel: ['avaliação de imóvel', 'avaliações de imóveis'],
  contratosLocacao: ['contrato de locação', 'contratos de locação'],
  vacancias: ['período de vacância', 'períodos de vacância'],
  movimentosImovel: ['aluguel ou custo de imóvel', 'aluguéis e custos de imóveis'],
  dividas: ['dívida', 'dívidas'],
  propostasRenegociacao: ['proposta de renegociação', 'propostas de renegociação'],
  planosDivida: ['plano de dívidas', 'planos de dívidas'],
  metas: ['meta', 'metas'],
  alocacoesMeta: ['reserva para meta', 'reservas para metas'],
  cenarios: ['cenário', 'cenários'],
  revisoesMensais: ['revisão mensal', 'revisões mensais'],
  interacoes: ['conversa ou nota', 'conversas e notas'],
  tarefas: ['tarefa', 'tarefas'],
  modelosTarefa: ['modelo de tarefas', 'modelos de tarefas'],
  aplicacoesModelo: ['aplicação de modelo', 'aplicações de modelo'],
  eventos: ['compromisso da agenda', 'compromissos da agenda'],
  series: ['série recorrente', 'séries recorrentes'],
  oportunidades: ['oportunidade', 'oportunidades'],
  contratosFee: ['contrato de fee', 'contratos de fee'],
  comissoes: ['comissão da GSC', 'comissões da GSC'],
}

export const PRODUTOS_COMISSAO: Record<ProdutoComissao, string> = {
  credito: 'Crédito',
  consorcio: 'Consórcio',
  seguro: 'Seguro',
  cambio: 'Câmbio',
  outro: 'Outro',
}

export const STATUS_COMISSAO: Record<StatusComissao, string> = { prevista: 'Prevista', recebida: 'Recebida', cancelada: 'Cancelada' }

export function opcoes<T extends string>(mapa: Record<T, string>): [T, string][] {
  return Object.entries(mapa) as [T, string][]
}
