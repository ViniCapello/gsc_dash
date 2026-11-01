# GSC — CRM, planejamento financeiro e consolidação patrimonial

Atualizado em 31/10/2026 — escopo integrado de CRM, imóveis, reorganização de dívidas e construção de patrimônio.

Este arquivo define o produto a construir no Claude Code. A implementação no computador do usuário ainda não foi verificada. O escopo inclui CRM com cadastro, ações, histórico de conversas e agenda, integrado à consolidação de imóveis e demais bens, orçamento, dívidas, investimentos, construção de patrimônio e objetivos de vida. Uso interno, execução local e dados fictícios permanecem como escolhas iniciais, ajustáveis conforme o projeto evoluir.

CRM, imóveis e consultoria para pessoas endividadas são módulos centrais da Etapa 1. O sistema deve funcionar também para potenciais clientes ainda sem diagnóstico, clientes sem investimentos, com patrimônio negativo ou com renda variável. O CRM e os módulos financeiros devem compartilhar o mesmo identificador de cliente.

## Como começar

1. Crie uma pasta chamada GSC-Dashboard em Documentos, no Windows.
2. Coloque este arquivo nessa pasta.
3. Abra o Claude Code nessa pasta. Se usar o terminal, entre na pasta e execute claude.
4. Envie esta instrução:

> Leia a versão atual de GSC_Dashboard_Briefing_Claude.md e implemente integralmente a Etapa 1, incluindo CRM com cadastro, ações, histórico de conversas e agenda, além de imóveis, plano de dívidas, formação de patrimônio e simulador de objetivos. Se houver um aplicativo iniciado, preserve os dados e funcionalidades e evolua o projeto. Comece verificando a pasta e as ferramentas disponíveis. Tome as decisões técnicas rotineiras, implemente, valide os cálculos e o funcionamento e me entregue o endereço local para abrir. Explique os passos em português simples. Use apenas dados fictícios.

O restante deste arquivo é o briefing para o Claude Code.

## Objetivo do produto

Criar uma ferramenta da GSC para Vinícius acompanhar a vida financeira completa de cada cliente ou família, conduzir reuniões e registrar um plano de ação individual. Em poucos segundos, o painel deve responder:

- Qual é o patrimônio líquido do cliente?
- Quanto entrou, quanto saiu e como o caixa mudou no período?
- Como os investimentos estão distribuídos?
- Quanto do patrimônio está em imóveis, quanto gera renda e quanto está disponível?
- Quais dívidas existem, quanto custam e o que cabe pagar mensalmente?
- Quanto o cliente consegue reservar para construir patrimônio?
- Quais metas estão avançando?
- Quanto precisa guardar por mês para cada objetivo e qual ajuste torna o plano viável?
- Qual é a próxima ação combinada e quando ela vence?
- Quando foi o último contato, o que foi discutido e quem ficou responsável pelo retorno?
- Quais reuniões, tarefas e acompanhamentos precisam de atenção hoje?

O painel deve permitir edição e acompanhamento ao longo do tempo. Gráficos, filtros e formulários precisam funcionar com a mesma base de dados.

## Jornadas de atendimento

O consultor escolhe o foco de cada atendimento. Os módulos podem coexistir; o cliente não fica preso a uma categoria.

| Foco | Resultado esperado do acompanhamento |
| --- | --- |
| Organização financeira e dívidas | Entender o orçamento, reduzir o déficit, organizar pagamentos e acompanhar renegociações |
| Construção de patrimônio | Formar reserva, criar aportes compatíveis com a renda e financiar objetivos |
| Consolidação e gestão patrimonial | Reunir imóveis, investimentos e outros bens, acompanhar renda e concentração |

Na visão individual, mostrar situação inicial, situação atual e plano futuro. Usar linguagem respeitosa: não atribuir notas de crédito ou rótulos como cliente ruim. Indicadores descrevem números e progresso, sem emitir decisões automáticas de crédito ou de investimento.

## Etapa 1 — Aplicativo demonstrativo funcional

Construa esta etapa agora, integralmente, em incrementos funcionais: cadastro único e CRM; fluxo e dívidas; patrimônio e imóveis; metas e cenários; visão consolidada e validação. As etapas seguintes servem como orientação de evolução.

### 1. Visão geral da consultoria

- Lista pesquisável de clientes fictícios.
- Quantidade de clientes ativos, patrimônio acompanhado e ações pendentes.
- Filtros pelo foco do atendimento e pelo responsável, incluindo clientes sem patrimônio investido.
- Alertas objetivos: dados antigos, ação vencida e saldo operacional negativo.
- Visão “Meu dia”: tarefas de hoje, tarefas vencidas, reuniões próximas, retornos programados e clientes sem contato conforme periodicidade definida pelo consultor.
- Filtros para “Minhas atividades” e “Equipe”, com responsáveis fictícios na demonstração.
- Ao clicar em um cliente, abrir seu painel individual.
- Mostrar datas-base. Somatórios com datas-base diferentes devem informar essa condição.
- Não apresentar o patrimônio acompanhado como patrimônio custodiado ou sob gestão: são conceitos diferentes.

### 2. Painel individual do cliente

- Nome demonstrativo, responsável, data da última atualização e próxima reunião.
- Filtros por mês e por cliente.
- Indicadores: patrimônio líquido, investimentos, receitas, despesas e saldo operacional.
- Indicadores adicionais conforme o foco: dívida total, parcelas do mês, capacidade de poupança, cobertura da reserva e patrimônio imobiliário.
- Diferenciar patrimônio total, parcela líquida disponível e patrimônio imobilizado. Patrimônio positivo não significa caixa disponível.
- Evolução mensal do patrimônio, entradas e saídas e distribuição dos investimentos.
- Resumo das metas e próximas ações.
- Modo de apresentação que oculte os valores monetários.
- Estados claros para ausência de dados. Ausência não deve virar zero automaticamente.
- Ficha única com abas de resumo, finanças, imóveis, dívidas, metas, conversas, tarefas e agenda. Todas consultam o mesmo cadastro e as mesmas atividades.
- Cabeçalho com responsável pelo relacionamento, status do cliente, último contato efetivo, próxima ação e próxima reunião.

### 3. Fluxo de caixa

- Cadastro, edição e exclusão de lançamentos.
- Campos: identificador, cliente, data, tipo, categoria, valor, descrição e origem.
- Tipos: receita, despesa, aporte, resgate, transferência interna, crédito recebido, amortização de dívida, compra de bem e venda de bem.
- Despesas podem ser classificadas como fixas ou variáveis; juros entram como despesa.
- Comparação entre orçamento previsto e despesas realizadas por categoria.
- Orçamento familiar planejado para os próximos 12 meses, com receitas fixas e variáveis, gastos essenciais, discricionários e sazonais. Previsões ficam separadas dos valores realizados.
- Classificação das despesas em categorias editáveis, como moradia, alimentação, transporte, saúde, educação, lazer e custos financeiros.
- Compromissos futuros de cartão e compras parceladas; permitir visualizar o mês em que cada obrigação será paga. Não confundir limite de cartão com renda.
- Para cartões, separar consumo e caixa. A compra alimenta a análise de consumo e a agenda de compromissos; na visão de caixa, só há saída quando ocorre o pagamento. A parte da fatura relativa às compras correntes é despesa de caixa distribuída nas categorias originais, sem lançar também uma segunda despesa com o total da fatura. A quitação de dívida anterior do rotativo deve separar principal, juros e encargos e não repetir a despesa de consumo já registrada. Cada pagamento liquida obrigações identificadas; não classificá-lo simultaneamente como despesa operacional e amortização.
- Formulário deve explicar que a parcela de uma dívida se divide em principal e juros, para evitar dupla contagem.
- Importação CSV com prévia, validação, mensagens por linha e prevenção de duplicatas.
- Botão para baixar um CSV de exemplo preenchido com dados fictícios.
- Exportação do período filtrado em CSV.

### 4. Patrimônio consolidado e investimentos

- Cadastro de ativos: caixa, investimentos, imóveis e outros bens.
- Outros bens incluem veículos e participações empresariais quando informados, com valor, data e fonte da estimativa.
- Cadastro individual e agrupamento familiar. Manter identificadores únicos para ativos compartilhados, proprietários e dívidas, de modo a consolidar a parcela efetiva de cada pessoa sem duplicação.
- No caso de participação em empresa que detém um imóvel, escolher uma base de consolidação: valor da participação ou ativos subjacentes. Não somar ambos.
- Cadastro de passivos: tipo de dívida, saldo devedor e data-base.
- Posições de investimento: identificador, instituição, classe, ativo, valor de mercado, data-base, liquidez informada e vencimento quando aplicável.
- Primeira versão em reais. Outras moedas ficam para uma etapa posterior.
- Distribuição por classe e instituição.
- Vencimentos próximos com base nas datas cadastradas.
- Histórico mensal de saldos, preservando os meses anteriores.
- Separar variação estimada de preço, poupança nova e redução de dívida, quando os registros permitirem reconciliar a evolução patrimonial.
- Uma posição de investimento pode aparecer em diferentes telas, mas entra uma única vez no patrimônio.
- Importação CSV de posições com prévia. Reimportar a mesma posição na mesma data deve atualizar ou rejeitar a duplicata de maneira explícita.
- Não inventar CDI, IPCA, cotações, rentabilidade ou prazos de liquidez.

### 5. Consolidação imobiliária

Criar uma área própria de imóveis, ligada ao patrimônio, às dívidas e ao fluxo de caixa.

- Cadastro: identificador, apelido, tipo, cidade, finalidade, titularidade e participação percentual de cada proprietário.
- Tipos: casa, apartamento, terreno, imóvel comercial, imóvel rural e outros.
- Finalidade: moradia, aluguel, uso próprio adicional, construção ou venda planejada.
- Valor de aquisição, data de aquisição, valor de mercado estimado, fonte e data da avaliação. Manter histórico; valor fiscal, custo de aquisição e avaliação atual são campos distintos.
- Status de ocupação e períodos de vacância cadastrados; aluguel contratado e aluguel efetivamente recebido devem aparecer separadamente.
- Receitas e custos: aluguel, administração, condomínio pago pelo proprietário, IPTU, manutenção, seguro e tributos informados. Não calcular automaticamente imposto sem as informações e regras aplicáveis.
- Vincular o financiamento ao cadastro único de dívidas. Registrar saldo devedor, parcela e responsabilidade econômica atribuída a cada proprietário; essa atribuição não determina responsabilidade jurídica.
- Mostrar valor bruto atribuível ao cliente, dívida vinculada e valor líquido no imóvel.
- Resultado da locação antes do financiamento e caixa após o pagamento do financiamento, com os componentes visíveis.
- Participação dos imóveis no patrimônio bruto e distribuição por tipo, finalidade e cidade.
- Renda de aluguel deve entrar uma única vez no fluxo do cliente. Custos e pagamentos de financiamento também devem ter lançamentos únicos, referenciados nas diferentes telas.
- Depósitos de caução recebidos e sujeitos a devolução não são receita de aluguel.
- Nenhuma valorização automática: avaliações são informadas e datadas. Valorização estimada não é dinheiro recebido nem saldo disponível para aportar.
- Indicador de rendimento de aluguel, se exibido, deve declarar período, denominador e custos considerados. Não apresentar resultado de poucos meses como rendimento anual realizado.

### 6. Consultoria financeira e plano de dívidas

Este módulo atende desde quem deseja organizar o orçamento até quem está com pagamentos em atraso.

- Diagnóstico inicial: composição familiar, dependentes, renda líquida e sua variabilidade, despesas essenciais, gastos ajustáveis, reservas disponíveis, dívidas e objetivos prioritários.
- Cadastro de dívida: credor, modalidade, saldo atualizado, data-base, taxa contratual e sua periodicidade, CET informado, parcela mínima ou contratada, vencimento, prazo restante, atrasos, encargos conhecidos e garantias.
- Distinguir saldo para quitação, principal remanescente e soma das parcelas futuras. Se não houver informação suficiente, preservar o campo como desconhecido.
- Indicadores: dívida total, serviço da dívida no mês, parcelas/renda líquida e margem do orçamento após os compromissos. Não aplicar um limite universal de endividamento como diagnóstico definitivo.
- Plano de reorganização com mudanças de gasto e renda acordadas com o cliente, valor mensal reservado para dívida e ações com prazo.
- Prioridades editáveis pelo consultor, considerando custo, atraso, obrigações essenciais e garantias. Disponibilizar comparações entre priorização por custo e por menor saldo, sem afirmar que uma regra serve a todos.
- Simulador de pagamento com saldo, juros, encargos, pagamentos e saldo final mês a mês. Identificar quando o pagamento não cobre juros e encargos e, portanto, não gera quitação nas premissas adotadas.
- Usar a taxa contratual e o cronograma para projetar o saldo. CET serve para comparar o custo total informado de propostas; não substitui automaticamente a taxa de amortização.
- Na primeira versão, o simulador automático pode assumir dívida prefixada com taxa mensal constante e pagamentos no fim do mês. Explicitar essa hipótese. Contratos indexados, carências e encargos variáveis exigem cronograma informado ou cenário explicitamente estimado.
- Para cada estratégia, preservar pagamentos mínimos ou contratuais dos demais compromissos e direcionar apenas a sobra disponível à amortização extra. Registrar inviabilidade quando os pagamentos não couberem.
- Comparar renegociações cadastradas: entrada, valor e quantidade de parcelas, CET, custos adicionais, total futuro a pagar, garantia exigida e efeito no caixa. Uma parcela menor não prova redução do custo total.
- Descontos de renegociação são ofertas cadastradas com fonte e data, nunca descontos presumidos ou garantidos.
- Se o orçamento permanecer negativo, mostrar o déficit a resolver e registrar ações; não produzir um plano de investimento inviável.
- Acompanhar saldo inicial, pagamentos, reduções de principal, juros pagos e data projetada de quitação quando calculável. A simulação não deve substituir dados realizados.

### 7. Construção de patrimônio e planejamento

- Orçamento para dividir a margem disponível entre amortização extra, reserva e objetivos, conforme prioridades acordadas com o cliente.
- Meta de reserva definida em meses de despesas essenciais pelo consultor e cliente; não impor automaticamente um número fixo.
- Identificar os ativos destinados à reserva e sua liquidez informada. Imóveis e ativos sem disponibilidade compatível não contam automaticamente como reserva disponível.
- Plano de aportes: valor planejado, realizado, diferença e evolução mensal.
- Calendário de formação patrimonial com marcos: primeiro saldo positivo, formação da reserva, quitação de determinada dívida e alcance de uma meta.
- Reutilizar uma parcela liberada pela quitação de dívida em objetivos apenas quando esse redirecionamento estiver previsto no plano. Não presumir que a renda futura ou a poupança aumentará.
- Cenários editáveis de renda, despesas, pagamento de dívidas e aportes. Comparar o plano atual com alternativas, sem alterar o histórico realizado.
- Em cada cenário, mostrar a restrição do orçamento: a soma das destinações não pode exceder os recursos disponíveis sem exibir a diferença.

### 8. Metas, simuladores e acompanhamento

- Meta, valor-alvo, valor já reservado, prazo e observações.
- Categorias: sair de uma dívida, reserva, compra de imóvel, viagem, educação, aposentadoria e objetivo personalizado. Uma meta de quitar dívida referencia a dívida existente; não cria um segundo passivo.
- Prioridade, aporte mensal planejado, aporte necessário para o prazo e diferença entre os dois.
- Simular mudanças de prazo, valor da meta e aporte mensal. Apresentar o efeito de guardar mais ou adiar o objetivo.
- Simulador de acumulação com capital inicial, prazo em meses, aporte mensal e premissa de retorno. Padrão inicial de cálculo: retorno real de 0%, editável e identificado como hipótese, sem promessa de rentabilidade.
- Trabalhar em reais de hoje na primeira versão: meta e aportes constantes em poder de compra, retorno real informado ou derivado de hipóteses explícitas de retorno nominal líquido e inflação. Identificar essa convenção na tela.
- O valor de aposentadoria é um objetivo de capital definido pelo consultor nesta versão; não inferir renda vitalícia ou patrimônio necessário usando uma taxa universal de retirada.
- Percentual de progresso e distância para o objetivo.
- Valores reservados para metas são alocações do patrimônio existente, não novos ativos.
- Controlar alocações para não prometer o mesmo saldo integral a várias metas.
- Plano de ação com responsável, prazo e status.
- Registro simples de reunião: data, resumo e próximos passos.
- Ações e registros de reunião usam os objetos do CRM descritos abaixo. Não criar um segundo sistema de tarefas ou histórico dentro deste módulo.
- Revisão mensal com comparação entre diagnóstico inicial, realizado e plano; decisões e justificativas devem ficar registradas.
- Visão de impressão do resumo do cliente, adequada para salvar em PDF pelo navegador.
- No resumo, incluir imóveis, dívidas, orçamento, metas e ações conforme o foco do atendimento.

### 9. CRM de relacionamento, ações e agenda

Criar um CRM integrado aos dados financeiros. Ele deve organizar a operação da consultoria desde o primeiro contato até as revisões recorrentes.

#### Cadastro único de clientes e potenciais clientes

- Nome, nome preferido, telefone, e-mail, cidade, origem do contato ou indicação, responsável, interesses, etiquetas e observações.
- Identificador único permanente. Converter um potencial cliente em cliente ativo deve preservar histórico, tarefas, reuniões, documentos referenciados e dados financeiros.
- Status do relacionamento: potencial cliente, em implantação, ativo e inativo. Interesses podem incluir organização financeira, dívidas, investimentos, imóveis, crédito e outros serviços da GSC.
- Família ou empresa vinculada e pessoas de contato relacionadas, sem confundir contato comercial com titularidade dos ativos.
- Data de cadastro, última atualização, último contato efetivo e periodicidade desejada de acompanhamento.
- Busca por nome, telefone, e-mail e etiquetas; filtros por responsável, status, interesse e ausência de próximo passo.
- Não exigir CPF, renda ou patrimônio para cadastrar um contato inicial.
- Sugerir possíveis duplicatas por telefone ou e-mail normalizados. Pessoas da mesma família podem compartilhar um contato; nunca mesclar automaticamente apenas por isso.
- Preferir arquivamento de um cadastro para mantê-lo fora da lista ativa sem apagar seu histórico ou seus vínculos financeiros.

#### Histórico de conversas e linha do tempo

- Registrar interação por WhatsApp, telefone, e-mail, reunião presencial, reunião online ou outro canal.
- Campos: cliente, canal, data e hora em que ocorreu, assunto, resumo, participantes, responsável pelo registro, decisões e próximo passo.
- Separar a data da conversa da data em que ela foi registrada. Uma conversa antiga cadastrada hoje não deve aparecer como contato ocorrido hoje.
- Linha do tempo pesquisável e filtrável por período, canal, assunto e responsável.
- Notas internas devem ser identificadas e não contar como contato realizado com o cliente.
- Registrar edição com autor e data; preservar a identificação e o vínculo do registro. Na versão operacional, manter histórico de alterações no servidor.
- Permitir vincular uma conversa a uma meta, dívida, imóvel ou oportunidade comercial.
- Botão “Criar próxima ação” a partir de uma conversa, aproveitando cliente, contexto e responsável e permitindo definir prazo e prioridade.
- Marcar uma reunião como realizada permite registrar seu resumo e criar ações. Não inventar resumo, participantes ou conteúdo de conversa.
- Na Etapa 1, o histórico é digitado ou colado manualmente pelo consultor. Exibir corretamente sua origem; não apresentar texto manual como conversa sincronizada do WhatsApp ou e-mail.

#### Ações, tarefas e retornos

- Campos: título, descrição, cliente vinculado, responsável, prazo, prioridade, status, data de conclusão e vínculo opcional com meta, dívida, imóvel, reunião ou oportunidade.
- Tipos usuais: retornar contato, solicitar documentos, revisar orçamento, preparar plano, acompanhar renegociação, revisar carteira e atualizar avaliação de imóvel.
- Status: pendente, em andamento, aguardando cliente, concluída e cancelada.
- Visões em lista e quadro, com filtros por responsável, cliente, prioridade, prazo e status.
- Prazos somente com data vencem ao fim do dia local. Prazos com horário vencem no instante definido. “Aguardando cliente” permanece aberto e pode ficar vencido.
- A tarefa aparece na ficha do cliente, na visão geral e na agenda a partir de um único registro. Concluir ou reagendar em uma tela atualiza as outras.
- Preservar o histórico de conclusão e cancelamento; uma tarefa concluída não volta a aparecer como pendente ao recarregar.
- Modelos reutilizáveis de tarefas para início do atendimento, revisão mensal e acompanhamento de dívidas. Aplicar um modelo deve permitir revisar responsáveis e prazos e prevenir duplicação acidental.
- Uma tarefa de retornar contato não prova que houve conversa. O último contato só muda ao registrar interação efetivamente realizada.

#### Agenda de reuniões e compromissos

- Visualizações diária, semanal, mensal e em lista.
- Campos: título, cliente, responsável, participantes cadastrados, início, fim, local ou link de reunião, assunto, observações e status.
- Status: agendada, realizada, cancelada e não realizada. Reagendar altera o evento existente e registra a mudança; não cria duas reuniões ativas.
- Bloqueios de agenda e compromissos internos podem existir sem cliente vinculado.
- Validar fim posterior ao início e avisar sobre sobreposição de horários do mesmo responsável dentro da agenda cadastrada. O aviso não implica que agendas externas foram consultadas.
- Exibir tarefas com prazo como itens distintos de reuniões, sem convertê-las automaticamente em compromissos com duração.
- Fuso padrão America/Sao_Paulo. Salvar horários de modo que mantenham o instante e o fuso; preservar tarefas de dia inteiro como datas locais.
- Revisões recorrentes podem ser criadas a partir de uma série mensal com período definido. Guardar identificador da série e da ocorrência, sem duplicar instâncias em cada abertura. Se o mês não tiver o dia escolhido, usar seu último dia válido e manter a regra original nos meses seguintes.
- Ao reagendar ou cancelar recorrência, distinguir a ocorrência selecionada da série futura; preservar ocorrências já realizadas.
- Próxima reunião do cliente considera somente eventos futuros agendados. Eventos cancelados ou apenas tarefas não entram nesse indicador.
- Na Etapa 1, a agenda é interna ao aplicativo. Lembretes aparecem no painel enquanto ele está aberto; não prometer alertas de fundo, convites enviados ou sincronização externa nessa versão.

#### Funil comercial simples

- Quadro configurável de oportunidades: novo contato, reunião, diagnóstico, proposta, negociação, ganho e perdido.
- Cada oportunidade referencia um cadastro existente, podendo haver mais de uma oportunidade por cliente.
- Serviço de interesse, responsável, etapa, data de abertura, previsão de fechamento, próximo passo e motivo de perda quando informado.
- Valor de proposta ou honorário é opcional e identificado. Não tratar patrimônio do cliente ou volume de crédito como receita da GSC.
- Mover uma oportunidade não deve alterar automaticamente dados financeiros ou criar um novo cliente duplicado.
- Funil é complementar: o cadastro, as ações e a agenda funcionam mesmo sem oportunidade comercial.

#### Fluxos integrados e regras do CRM

- Após uma reunião sobre dívidas, o consultor registra o resumo, cria a ação de solicitar propostas e agenda a próxima revisão; tudo fica ligado ao mesmo cliente e ao plano de dívidas.
- A revisão de um imóvel ou de uma meta pode gerar uma tarefa vinculada, usando o mesmo modelo de tarefas do CRM.
- Último contato = data mais recente de interação efetivamente realizada, excluindo notas internas, tarefas e reuniões futuras ou canceladas.
- Próxima ação = tarefa aberta com prazo mais próximo, incluindo atrasadas; itens sem prazo ficam em uma lista de pendências sem data. Aplicar desempate estável.
- Indicador de ausência de contato considera a periodicidade definida para aquele cliente; cadastro sem histórico deve mostrar “Sem contato registrado”, sem data inventada.
- Contagem de clientes ativos usa o status do cadastro, não a quantidade de oportunidades, titulares, tarefas ou eventos.
- Modelar cadastro, interação, tarefa, evento, série recorrente e oportunidade como registros relacionados, com identificadores estáveis e datas de criação e atualização.
- A linha do tempo pode mostrar eventos e tarefas, mas deve distinguir contato ocorrido, atividade planejada e nota interna.
- Notas internas e histórico comercial não entram automaticamente no resumo financeiro entregue ao cliente. O consultor seleciona o conteúdo da exportação.
- Não enviar mensagens, convites ou alterações a agendas externas a partir do modo demonstrativo.

## Regras dos números

Centralize os cálculos em funções independentes da interface e use valores monetários em centavos.

1. Patrimônio bruto = caixa + investimentos + imóveis + outros bens.
2. Patrimônio líquido = patrimônio bruto - saldo devedor das dívidas.
3. Saldo operacional de caixa = receitas recebidas - despesas operacionais pagas. Juros e encargos são despesas; amortização do principal não é. A análise de consumo com cartão é uma visão separada, sem somar novamente os registros de liquidação.
4. Variação de caixa = receitas - despesas - aportes + resgates + crédito recebido - amortização do principal - pagamentos por compra de bens + recebimentos por venda de bens, considerando somente movimentações efetivamente liquidadas no período. Transferências entre contas incluídas no mesmo perímetro se anulam.
5. Aportes e resgates movimentam recursos entre caixa e investimentos. Não são, por si só, receitas, despesas ou rentabilidade.
6. Crédito recebido não é renda: aumenta caixa e dívida. Amortização reduz caixa e dívida. Evite contabilizar a parcela inteira como despesa e também registrar a amortização.
7. Lançamentos de caixa e fotografias mensais de patrimônio são registros distintos. Não alterar uma fotografia histórica ao editar um lançamento. Exibir a data-base e explicar divergências de atualização.
8. Progresso de meta = valor reservado / valor-alvo, quando o alvo for maior que zero. Mostrar eventual excedente sem esconder o valor real.
9. Mudança de patrimônio não é rentabilidade: inclui aportes, resgates, dívidas e reavaliações.
10. A Etapa 1 acompanha posições e evolução patrimonial. Rentabilidade percentual e comparações com benchmarks ficam para uma etapa com histórico suficiente e metodologia explícita. Se houver espaço reservado na interface, mostrar “Histórico insuficiente” em vez de inventar um percentual.
11. Para apurar resultado financeiro absoluto de uma carteira em etapa posterior: valor final - valor inicial - entradas externas + saídas externas, com o mesmo perímetro e datas. Distribuições retiradas entram como saídas externas; fluxos entre ativos dentro da carteira não são externos.
12. Dados incompletos devem produzir indicador parcial identificado ou “Não disponível”, conforme o caso. Não completar automaticamente com números plausíveis.
13. Valor do imóvel atribuível ao cliente = valor total estimado do imóvel × participação econômica cadastrada. Valor líquido no imóvel = valor atribuível - dívida vinculada atribuída ao cliente. A dívida é subtraída uma única vez no consolidado, ainda que apareça em várias telas.
14. Na visão familiar, consolidar as participações dos integrantes sobre o mesmo identificador de imóvel e as respectivas obrigações; não somar o valor integral do imóvel em cada cadastro. Validar participações entre 0% e 100% e impedir que a soma registrada ultrapasse 100%.
15. Resultado da locação = aluguéis efetivamente recebidos - custos e tributos informados atribuíveis ao proprietário, antes do financiamento. Caixa do imóvel após financiamento = resultado da locação - juros - encargos - amortização pagos. Não descontar esses componentes novamente se já incluídos em outra linha de custo.
16. Custos e receitas do imóvel seguem a participação ou um rateio explícito informado; a parcela da dívida segue a responsabilidade econômica cadastrada. Não presumir que o percentual de dívida é sempre igual ao da propriedade.
17. Compra ou venda de um bem troca componentes do patrimônio. O valor integral recebido pela venda não é renda recorrente nem lucro; custos, tributos e eventual ganho devem ser identificados separadamente. Avaliação maior de um imóvel não aumenta o caixa.
18. Margem mensal para destinações = renda recorrente prevista - orçamento de gastos de vida - serviço obrigatório das dívidas. Nesse cálculo, gastos de vida excluem os juros, principal e encargos já incluídos no serviço das dívidas. Assim, cada compromisso é descontado uma vez.
19. Se a margem for negativa, mostrar o déficit e capacidade adicional de aporte/amortização igual a zero. Se for positiva, distribuir entre amortização extra, reserva e demais metas; não reutilizar a mesma margem integral em cada meta.
20. Comprometimento com dívidas = serviço obrigatório das dívidas no mês / renda líquida usada na análise. Identificar quais receitas e parcelas compõem o cálculo. Com renda zero ou negativa, mostrar “Não calculável” e o valor dos compromissos.
21. Cobertura da reserva = recursos elegíveis alocados à reserva / despesas essenciais mensais consideradas. Informar período de referência; se as despesas não estiverem disponíveis ou forem zero, não dividir. O saldo reservado continua dentro dos ativos originais.
22. O saldo projetado de dívida segue saldo anterior + juros contratuais + encargos - pagamento. Separar amortização e custo; limitar a última prestação ao saldo devido no cenário. Não indicar quitação se o pagamento não reduzir a dívida.

### Fórmulas do simulador de objetivos

Trabalhar com capital inicial V, aporte mensal A no fim de cada mês, prazo n em meses e retorno real mensal i:

- Saldo projetado: V × (1 + i)^n + A × [((1 + i)^n - 1) / i].
- Se i = 0: saldo projetado = V + A × n.
- Para meta M e i diferente de zero: aporte necessário = máximo entre zero e (M - V × (1 + i)^n) / [((1 + i)^n - 1) / i].
- Se i = 0: aporte necessário = máximo entre zero e (M - V) / n.
- Taxa anual efetiva para mensal: (1 + taxa anual)^(1/12) - 1. Não dividir a taxa anual por 12.
- Se forem informados retorno nominal líquido anual r e inflação anual p: retorno real anual = (1 + r) / (1 + p) - 1. Converter esse resultado para mensal antes da projeção.
- Validar taxas superiores a -100% e n inteiro positivo. Prazo encerrado, alvo zero e dados ausentes exigem tratamento próprio.
- Se a soma de aportes necessários exceder a margem disponível, mostrar a insuficiência e permitir rever prazo, prioridade, valor ou orçamento.
- Os gráficos devem identificar “Projeção” e exibir as premissas. Nunca apresentar projeção como patrimônio já realizado ou rentabilidade garantida.
- Arredondar valores monetários para exibição e cobrança; usar precisão adequada nos fatores financeiros e documentar o tratamento de centavos.

### Exemplos obrigatórios de validação

- Caixa de R$ 50.000, investimentos de R$ 300.000, imóvel de R$ 700.000 e dívida de R$ 200.000: patrimônio líquido de R$ 850.000.
- Receita de R$ 20.000, despesas de R$ 12.000, aporte de R$ 5.000 e amortização de R$ 1.000: saldo operacional de R$ 8.000 e variação de caixa de R$ 2.000.
- Reservar R$ 30.000 de um investimento para uma meta não aumenta o patrimônio.
- Transferir R$ 10.000 entre duas contas incluídas no painel não cria receita nem despesa.
- Uma carteira passar de R$ 100.000 para R$ 120.000 após receber R$ 20.000 não demonstra lucro de R$ 20.000 nem retorno de 20%.
- Reimportar o mesmo CSV não deve duplicar receitas, despesas ou posições.
- Exibir uma posição em “Investimentos” e “Patrimônio” não deve somá-la duas vezes.
- Imóvel de R$ 1.000.000 com participação de 50% e dívida atribuída de R$ 200.000: ativo de R$ 500.000 e valor líquido de R$ 300.000 para o cliente. Não subtrair os R$ 200.000 novamente do patrimônio líquido total.
- Dois integrantes da mesma família com 50% cada do mesmo imóvel de R$ 1.000.000: ativo familiar de R$ 1.000.000, e não de R$ 2.000.000.
- Aluguel total de R$ 5.000, custos totais de R$ 1.000 e participação de 50%, com rateio proporcional: resultado de locação atribuível de R$ 2.000. Se o financiamento atribuível pago no mês for R$ 1.200, o caixa após financiamento será R$ 800.
- Renda de R$ 8.000, gastos de vida de R$ 5.000 e serviço obrigatório das dívidas de R$ 2.000: margem de R$ 1.000 para distribuir entre todos os objetivos e pagamentos extras.
- Dívida de R$ 10.000, juros de 1% no mês, sem outros encargos e pagamento ao fim do mês de R$ 1.000: juros de R$ 100, amortização de R$ 900 e saldo final de R$ 9.100.
- Capital de R$ 10.000, meta de R$ 22.000, prazo de 12 meses e retorno real de 0%: aporte necessário de R$ 1.000 por mês. Com capacidade de R$ 700, exibir insuficiência de R$ 300 e prazo de 18 meses para alcançar a meta nas mesmas premissas.
- Taxa anual de 12% converte para aproximadamente 0,948879% ao mês. Não usar 1% como equivalente.
- Cliente sem investimentos e com patrimônio líquido negativo consegue concluir cadastro, receber diagnóstico e utilizar o plano de dívidas.

## Dados e importação

Crie quatro clientes completamente fictícios, chamados Cliente Exemplo 01 a Cliente Exemplo 04. Use seis meses de histórico coerente e inclua:

- Cliente 01: endividado, sem investimentos, com orçamento deficitário e plano de reorganização.
- Cliente 02: orçamento superavitário, formação de reserva e objetivo de compra de imóvel.
- Cliente 03: investimentos e vários imóveis, incluindo moradia, imóvel alugado e imóvel financiado.
- Cliente 04: informações incompletas e participação em um imóvel compartilhado com o Cliente 03, integrante do mesmo grupo familiar.
- Metas, propostas fictícias de renegociação, avaliações de imóveis e ações com datas variadas.
- Os números exibidos nas telas devem ser derivados dos registros; não escrever valores de indicadores diretamente nos componentes.
- Adicionar dois potenciais clientes fictícios sem informações financeiras, oportunidades em etapas diferentes, interações por canais variados, tarefas vencidas e futuras e reuniões agendadas, realizadas e canceladas.
- Incluir uma conversa antiga registrada em data posterior, uma nota interna, um cliente sem contato e uma série de revisões mensais para validar os indicadores do CRM.

Identifique o ambiente como “Demonstração — dados fictícios”.

CSV de cadastro do CRM:

cliente_id;nome;telefone;email;cidade;status_relacionamento;origem;responsavel_id;etiquetas

Telefone deve ser tratado como texto. Validar responsáveis existentes, status e possíveis duplicatas. Campos financeiros não são exigidos para importação de contatos. Usar o identificador quando presente para atualizar um registro, sem mesclar automaticamente duas pessoas que compartilham telefone ou e-mail.

CSV de fluxo de caixa:

id;cliente_id;data;tipo;categoria;valor;descricao

CSV de posições:

posicao_id;cliente_id;data_base;instituicao;classe;ativo;valor_mercado;liquidez;vencimento

Adicionar importação e exemplos para imóveis e dívidas. No cadastro de imóveis, o imóvel tem identificador global e as participações são registros vinculados a pessoas, para permitir copropriedade.

CSV de imóveis:

imovel_id;apelido;tipo;cidade;finalidade;valor_estimado;data_avaliacao;fonte_avaliacao;status_ocupacao

CSV de participações em imóveis:

imovel_id;cliente_id;participacao_percentual

CSV de dívidas:

divida_id;cliente_id;credor;modalidade;saldo_devedor;data_base;taxa_mensal_percentual;cet_anual_percentual;parcela;vencimento;imovel_id

Os campos de taxa são opcionais quando desconhecidos. Ausência de taxa não significa juros zero. A dívida identifica a obrigação atribuída ao cliente; obrigações compartilhadas devem manter vínculo de origem e regra de consolidação documentada.

Use UTF-8, separador ponto e vírgula, datas AAAA-MM-DD e valores sem separador de milhar, com vírgula decimal. Documente os tipos aceitos. Trate corretamente descrições entre aspas, datas inválidas e números no formato brasileiro.

Valide a existência do cliente. Não importar parcialmente sem apresentar o que será aceito e rejeitado. Ofereça confirmação da prévia antes de gravar.

Permita exportar e restaurar um backup JSON de todos os dados demonstrativos, com versão de esquema e validação. Restauração deve apresentar o impacto antes de substituir o conjunto atual. Incluir famílias, titulares, participações, imóveis, avaliações, locações, dívidas, cronogramas, orçamentos, objetivos, alocações, cenários e todos os registros do CRM: cadastros, responsáveis demonstrativos, interações, tarefas, reuniões, séries recorrentes e oportunidades. Preservar identificadores, relações e datas. Ao evoluir um projeto existente, migrar o esquema sem apagar registros anteriores.

## Experiência e aparência

- Interface em português do Brasil; valores em reais; datas DD/MM/AAAA.
- Layout limpo e profissional, confortável para apresentar durante reuniões.
- Navegação lateral no computador e adaptação funcional ao celular.
- Poucos indicadores por linha, fontes legíveis e contraste adequado.
- Usar cores como informação adicional, sem depender somente de vermelho e verde.
- A paleta oficial e o logotipo da GSC ainda não foram fornecidos neste projeto. Usar tema provisório sóbrio e variáveis de estilo fáceis de substituir.
- Não inventar logotipo oficial.
- Gráficos com título, unidade e período.
- A data de atualização deve estar visível.
- O cliente sem investimentos deve encontrar orçamento e plano de ação úteis, sem uma tela cheia de indicadores vazios de carteira.
- Distinguir visualmente informação cadastrada, estimativa, projeção e resultado realizado.
- Os painéis de imóveis, dívidas e objetivos devem ter ação clara de próximo passo.
- Navegação principal com visão geral, clientes/CRM, tarefas, agenda, planejamento e patrimônio; evitar cadastros separados e divergentes para o mesmo cliente.
- Ações rápidas na ficha: registrar conversa, criar tarefa e agendar reunião. Pré-preencher o cliente ao iniciar a ação dentro da ficha.
- Nenhum botão decorativo que simule uma funcionalidade inexistente.

## Implementação

- Primeiro, inspecione a pasta e respeite qualquer projeto já existente.
- Se estiver vazia, use React, TypeScript e Vite, com bibliotecas estáveis e compatíveis entre si.
- Verifique as versões necessárias na documentação oficial, sem presumir a versão instalada.
- Separe componentes, modelos, dados demonstrativos, importação, persistência e cálculos.
- Persistência local no navegador é suficiente nesta etapa demonstrativa. Documente que não há sincronização entre computadores e que limpar o navegador pode apagar esses dados.
- Não criar uma tela de login que dê falsa impressão de controle de acesso.
- Não conectar bancos, corretoras ou serviços pagos nesta etapa.
- Para o CRM, usar agenda e registros internos nesta etapa. Responsáveis demonstrativos são dados fictícios, não usuários autenticados. Permissões reais dependem da Etapa 2.
- Não publicar o aplicativo automaticamente.
- Crie README com instruções simples para Windows, comandos de instalação e execução, limites da versão demonstrativa e localização dos principais arquivos.
- Crie um CLAUDE.md curto com objetivo, convenções, comandos e regras de cálculo deste projeto.
- Preserve este briefing.
- Explique bloqueios reais e o que falta, sem afirmar que executou uma verificação que não conseguiu executar.

## Critérios de conclusão da Etapa 1

- Aplicativo abre localmente e compila sem erros.
- É possível selecionar clientes, mudar o período e navegar pelas telas.
- Cadastrar e editar dados altera os indicadores corretos.
- Alterar um cliente não altera registros de outro.
- Dados demonstrativos sobrevivem ao recarregamento.
- Importação valida valores, datas, identificadores e duplicatas.
- Exportação e restauração funcionam com os dados demonstrativos.
- Cálculos passam pelos exemplos numéricos descritos acima.
- Imóveis e financiamentos estão ligados ao consolidado sem duplicação; copropriedade funciona na visão individual e familiar.
- Aluguel e custos aparecem uma única vez no fluxo, mesmo quando cadastrados pelo módulo imobiliário.
- O plano de dívidas respeita a capacidade mensal e informa quando não há quitação nas premissas.
- O simulador de objetivos funciona com retorno zero, prazo vencido, metas concorrentes e renda insuficiente.
- Cenários não sobrescrevem dados realizados.
- Compra no cartão e liquidação da fatura não duplicam despesa ou amortização.
- Cadastro do CRM e ficha financeira compartilham o mesmo identificador; converter potencial cliente em ativo preserva vínculos e histórico.
- Registrar conversa, criar tarefa vinculada e agendar retorno funciona de ponta a ponta; alterações se refletem em todas as telas sem duplicação.
- Concluir ou cancelar tarefa remove-a das pendências; reagendar reunião não deixa a data antiga como evento ativo.
- Data de último contato ignora notas internas, tarefas e eventos futuros; conversa antiga registrada depois não altera indevidamente esse indicador.
- Agenda respeita o fuso, valida duração e aponta sobreposição apenas entre eventos que efetivamente bloqueiam o horário.
- Séries mensais não duplicam ocorrências ao recarregar; tratamento de dias 29, 30 e 31 funciona nos meses curtos.
- Buscar e filtrar histórico não mistura registros de clientes diferentes. A família pode ser vista de forma consolidada somente quando esse filtro for selecionado.
- Backup e restauração preservam interações, prazos, séries e relações do CRM.
- Resumo destinado ao cliente não inclui automaticamente notas internas e histórico comercial.
- Layout funciona no computador e em uma tela de celular.
- Visão de impressão não inclui menus nem corta os principais indicadores.
- Relate quais verificações foram executadas e qualquer limitação restante.
- Ao terminar, informe o endereço local para abrir e os passos para iniciar novamente.

## Etapa 2 — Uso operacional com dados reais

Depois de validar o fluxo e as telas, preparar armazenamento adequado e definir a operação:

- Banco de dados, usuários autenticados e permissões.
- Se houver acesso de clientes, autorização no servidor para que cada cliente acesse somente seus próprios registros.
- Política de atualização dos dados, origem e datas-base.
- Backups e restauração testados.
- Histórico de alterações e controle de importações.
- Definição de acesso da equipe e do responsável por cada cliente.
- Permissões no servidor para dados financeiros, histórico de conversas, notas internas, tarefas e agenda; autenticação e atribuição real de autoria. A simulação de responsáveis da Etapa 1 não é controle de acesso.
- Metodologia de rentabilidade e fonte dos benchmarks, caso essa análise seja necessária.
- Aprimoramento de cronogramas contratuais, documentação de renegociação e simulações com regras específicas de financiamento.
- Planejamento de aposentadoria detalhado, caso necessário, com idade, horizonte, renda desejada, benefícios previstos, custos, tributação e premissas explícitas.

O modo demonstrativo local não equivale a um portal multiusuário pronto para dados reais.

## Etapa 3 — Automação e portal

Conforme a necessidade confirmada:

- Área individual para o cliente.
- Importação de relatórios de instituições e consolidadoras.
- Integração por APIs ou provedores autorizados, quando disponíveis.
- Relatórios recorrentes, lembretes e comparações com metas.
- Integração opcional com Google Calendar ou Outlook Calendar, conforme o serviço escolhido: definir sentido da sincronização, calendário, escopo, conflitos e exclusões antes de implementar.
- Integração opcional com e-mail ou WhatsApp por meios autorizados e disponíveis; definir quais conversas entram e como são vinculadas a clientes. O histórico manual continua disponível.
- Para integrações externas, guardar identificador de origem, data da sincronização e estado do envio; prevenir duplicatas, não marcar enviado sem confirmação do provedor e não expor credenciais no navegador.
- Convites, mensagens e lembretes externos devem resultar de ação explícita ou de regra de automação previamente configurada pelo usuário; escrever uma nota no CRM não autoriza enviar seu conteúdo.
- Importação de informações imobiliárias de fontes autorizadas, com confirmação de valor e data-base pelo consultor.
- Controle de acesso a arquivos e exportações.

O uso de Claude para construir o aplicativo não cria, por si só, integração automática com contas bancárias.

## Referência para iniciar o Claude Code

Documentação oficial consultada em 31/10/2026:
https://code.claude.com/docs/en/quickstart

O comando claude inicia uma sessão no diretório atual do projeto.

## Referências conceituais

Consultadas em 31/10/2026. As funcionalidades e escolhas de implementação acima são requisitos deste projeto; não representam certificação dessas instituições.

- CVM — Situação financeira atual: bens, direitos, obrigações e patrimônio líquido pessoal ou familiar. https://www.gov.br/investidor/pt-br/investir/antes-de-investir/organize-a-sua-vida-financeira/passo-01-identifique-a-sua-situacao-atual
- CVM — Planejamento de gastos: orçamento futuro e reservas para objetivos. https://www.gov.br/investidor/pt-br/investir/antes-de-investir/organize-a-sua-vida-financeira/passo-03-planeje-os-seus-gastos
- Banco Central — Educação financeira: orçamento e mapeamento de dívidas. https://www.bcb.gov.br/meubc/faqs/s/educacao-financeira-sub
- Banco Central — Comparação de crédito pelo CET, que incorpora juros, tarifas, tributos e outros custos. https://www.bcb.gov.br/meubc/faqs/p/cuidados-na-hora-de-contratar-uma-operacao-de-credito

