# Lote visual: pesquisa e direção (pausado em 02/11/2026)

> **Atualização (02/11/2026, mais tarde):** este lote foi retomado e ampliado na reformulação de UI/UX com quatro agentes. As decisões valem a partir de `docs/REFORMULACAO_UIUX.md`. A pesquisa abaixo continua válida como referência. A "moldura café/bronze" desta direção foi substituída: o dono liberou cores e fontes (só o logo é fixo) e escolheu o mundo "Cavaletes de cristal (MASP)".

Situação original: **pausado a pedido do dono**, antes de qualquer mudança de tela.

## Decisões do dono (02/11/2026)

- Nada de mostrar o painel a outros escritórios por enquanto: a marca configurável fica para depois.
- O primeiro lote é **só visual**: "está muito confuso; quero uma ferramenta fácil de utilizar e clean".
- Pesquisar ferramentas com modelos semelhantes usadas no mercado.
- Funções novas ficam para depois.

## Direção visual combinada (Claude, Codex e Grok)

- **Moldura com a marca, miolo neutro:** lateral café com o logo e realce champanhe (como hoje); botões principais em bronze; páginas e cartões neutros, sem sombra, com linhas finas.
- **Um número por vez:** cada tela abre com três ou quatro destaques; a procedência (Cadastrado, Realizado, Estimativa, Projeção) continua visível, pequena; a regra de cálculo vai para um ⓘ, que também sai na impressão.
- **O dia aparece uma vez:** o painel abre em Meu dia; a Visão geral fica com os números da consultoria e a lista de clientes.
- **Uma ação por linha:** a ação principal à vista (ex.: Concluir), o resto num menu "⋯" que fecha com Esc e devolve o foco.
- **Ficha em dois níveis:** Resumo, Finanças e Relacionamento no primeiro nível; as seções de cada grupo no segundo. "Finanças" (lançamentos e orçamento) passa a "Caixa e orçamento", para não repetir o nome do grupo.
- **Cor só no que pede ação:** uma pílula por linha; vencida, hoje e atraso levam cor; foco do atendimento vira texto.
- **Celular começa no conteúdo:** busca, "Atuando como" e modo apresentação saem do topo e vão para o menu.
- **Ícones próprios em SVG** (sem pacote novo): `src/ui/icones.tsx` já foi criado e ainda não é usado por nenhuma tela.
- **Gráficos:** segunda cor em cobre `#c0712f` (passou nos seis testes de cor com o azul `#2a78d6`; revalidar sobre o fundo do cartão) e eixos em valores redondos.
- **Escalas a criar em `:root`:** espaço 4/8/12/16/24/32 px; tipo 12/13/15/17/20/26/30 px; raios 6/10/14 e pílula.
- **Ordem de aplicação (Codex):** tokens → casca (lateral e topo) → componentes (`Kpi` com ⓘ, menu "⋯", `CabecalhoPagina`, `Vazio`) → blocos compartilhados (lista de tarefas) → telas (Meu dia, ficha/Resumo, Visão geral; depois Funil, Agenda, Clientes e as demais).

## Antes de retomar

- Cópia do código anterior ao lote e as 18 capturas "antes" (1440×900 e celular): `C:\Users\vini_\.dash-gsc-tools\backups\20261102-antes-visual\` (como voltar: `COMO-REVERTER.md` na mesma pasta).
- As capturas foram feitas com o navegador em inglês (en-US), como o Windows deste computador; por isso os campos de data aparecem como "November 2026".
- Defeito conhecido, apontado pelo Codex: a legenda da Agenda fala em "compromissos em azul", mas eles aparecem em bronze.
- O projeto ainda não tem commit além do inicial.

---

## Pesquisa de referências — Grok (02/11/2026)

> As capturas citadas abaixo (`.reuniao-capturas/…`) estão agora na pasta de backup indicada acima.


## 1. Referências

**Wealthbox** — CRM de assessores. [Para quem atende](https://www.wealthbox.com/who-we-serve/financial-advisors/), [tarefas](https://help.wealthbox.com/hc/en-us/articles/36085927440027-How-do-I-manage-Tasks-in-Wealthbox), [redesenho de 2025](https://www.wealthbox.com/enhanced-tasks-and-workflow-steps/). O dia é um recorte: o widget da home ordena vencidas, hoje, amanhã e esta semana, e some com a frase "You have no Tasks this week." A lista completa fica na página de tarefas; na ficha entra só a atividade daquele contato. A lista virou colunas legíveis, com edição na própria linha. O funil é arrastar o cartão de estágio.

**RightCapital, Snapshot** — plano em uma página. [Snapshot](https://www.rightcapital.com/blog/get-the-most-out-of-snapshot/), [modo de acesso do cliente](https://help.rightcapital.com/knowledge-base/advisor-portal/planning/Plans/client-access-mode). Troca o plano de dezenas de páginas por um painel montado: widget pequeno de número-chave ou widget maior de módulo, só o que importa na reunião. No modo de apresentação o chat de suporte some, para a tela não competir com a conversa. A ficha do domicílio separa visão, dados, acesso e o que o cliente pode ver.

**Asset-Map** — conversa visual do plano. [Plataforma](https://www.asset-map.com/financial-planning-software), [site](https://www.asset-map.com/). Uma página só com ativos, dívidas, renda e apólices. Três perguntas, três desenhos: quem (mapa de relações), por quê (prioridades), o que e onde (o relatório de uma página). O detalhe não repete o retrato.

**Rufy** — wealth planning para o escritório no Brasil. [Profissionais](https://rufy.com.br/para-profissionais/), [produto](https://rufy.com.br/). O diagnóstico e a revisão usam os mesmos blocos da GSC: metas, bens, planejamento, dívidas, orçamento e investimentos. O texto deles pede uma plataforma em que a atenção fique no que importa. Não vi a tela; o que confirmo é essa organização, não o visual.

**Advyzon** — plataforma única de assessoria (CRM, carteira, cobrança, relatório). [CRM](https://www.advyzon.com/advyzon_crm/), [demo do painel](https://www.youtube.com/watch?v=_CMXOAxYNDo), [campos e menu ⋯](https://www.youtube.com/watch?v=ALYR_VOKeZw). O painel foi refeito "focused on the aesthetic", com cara polida e uso que eles descrevem como intuitivo. Dá para esconder campo em branco e, no ⋯ do widget, escolher quais dados aparecem. Tarefa, agenda, oportunidade e alerta nascem do mesmo cadastro.

**Pipedrive** — funil enxuto, fora do mercado de assessoria, útil pelo tipo de tela. [Visão do funil](https://support.pipedrive.com/en/article/pipeline-view), [desenho dos estágios](https://support.pipedrive.com/en/article/how-can-i-customize-my-pipeline-stages). O cartão mostra título, contato, valor, etiqueta e responsável. Atividade e nota abrem no clique. O guia pede poucos estágios, com nome de ação ("proposta enviada"), porque estágio vago ou em excesso faz o quadro deixar de ser lido.

## 2. Oito padrões para o "muito confuso"

1. **O título cabe numa linha. A regra mora no ⓘ.** Em `02-meu-dia-desk.png`, `09-funil-desk.png`, `10-agenda-desk.png` e `11-tarefas-desk.png` cada página abre com um parágrafo de funcionamento. Isso é manual, e empurra o trabalho para baixo.

2. **Número grande, proveniência pequena, método no ⓘ.** Em `04-ficha-resumo-desk-inteira.png` há nove cartões e, logo abaixo, a tabela "Total, disponível e imobilizado" com os mesmos fatos, mais dois gráficos. Em `05-ficha-financas-desk.png` e `06-ficha-dividas-desk.png` cada número carrega duas linhas de fórmula. A pílula Cadastrado, Realizado ou Estimativa basta no cartão.

3. **O dia aparece uma vez.** `01-visao-geral-desk.png` tem alertas, um bloco "Meu dia" e a próxima ação na tabela. `02-meu-dia-desk.png` repete isso em quatro cartões e quatro listas. A visão geral fica com os números da consultoria e a lista de clientes. O Meu dia fica com a fila.

4. **Uma ação na linha, o resto no ⋯.** `11-tarefas-desk.png` põe Concluir, Editar, Excluir e Cancelar em cada tarefa. `09-funil-desk.png` põe "Mover para", Editar e Excluir em cada cartão, com o estágio já escrito na coluna. `03-clientes-desk.png` gasta uma coluna com Arquivar.

5. **A ficha tem três entradas, não doze rótulos.** Em `04-ficha-resumo-desk.png` a faixa mistura Resumo, o rótulo FINANÇAS, a aba Finanças, Patrimônio, Imóveis, Dívidas, Metas, o rótulo RELACIONAMENTO, Conversas, Tarefas e Agenda. Em `04-ficha-resumo-cel.png` essa faixa sai da tela.

6. **No funil, a coluna é o estágio e o cartão tem três linhas.** `09-funil-desk.png`: os sete cartões repetem o mesmo título, a data de abertura, a previsão, "Retomar proposta" e o honorário. O que muda (quem, valor, próximo passo) fica no meio do texto.

7. **Cor só no que pede ação.** Em `03-clientes-desk.png` e `01-visao-geral-desk-inteira.png` cada linha junta pílula de status, etiqueta de foco, "fictício", atraso e vencida. Em `12-planejamento-desk.png` o déficit e o "insuficiente" disputam com o link do plano. Status do cadastro é uma pílula. Foco é texto. Vencida, hoje e atraso é que levam cor.

8. **No celular a página começa no conteúdo.** `01-visao-geral-cel.png` e `04-ficha-resumo-cel.png`: selo de demonstração, busca, "atuando como" e modo apresentação ocupam a primeira tela, antes do número ou do nome do cliente.

## 3. Telas-chave

Meu dia. Os quatro números são atalhos. A lista de baixo só mostra o que o atalho não resolve.

```
MEU DIA                    Minhas | Equipe          [+ Tarefa]
Vinícius · terça, 2 de novembro

1 vencida     0 hoje      5 reuniões     1 sem contato

AGORA
Revisar orçamento     Cliente 01    ontem · Alta    [Concluir] ⋯
Nada mais para hoje.

REUNIÕES · 7 DIAS
qua 04  09:00   Cliente 01 · Plano de dívidas
sex 06  09:00   Equipe · Alinhamento

SEM CONTATO
Cliente 01 · 10 dias além dos 30                 [Abrir]
```

Ficha, resumo. Uma composição, não cartões e tabela do mesmo patrimônio. Gráficos ficam em Patrimônio e Finanças, com legenda e "ver em tabela".

```
CLIENTES / Cliente Exemplo 03
Cliente Exemplo 03          Gestão patrimonial · Ativo
Família Exemplo 03 e 04 · Vinícius
[Registrar conversa]  [Criar tarefa]  ⋯

Último contato   31/10 10:00          Próxima reunião  07/11 14:00
Próxima ação     Preparar plano · hoje

Resumo    Dinheiro ▾    Relacionamento ▾     nov/2026  ⓘ

LÍQUIDO              SALDO NOV           DÍVIDA
R$ 2.410.000         +R$ 16.850          R$ 450.000
Cadastrado · 02/11   Realizado           Cadastrado

COMPOSIÇÃO                         META
Disponível         130 mil         Aposentadoria
Investimentos      220 mil         0% · prazo 11/2041
Imóveis          2.250 mil  Estim.
Dívidas           −450 mil
Líquido          2.410 mil

Preparar plano · Bruno · hoje · Alta            [Concluir] ⋯
```

Clientes. Uma pílula por linha. Arquivar vai para o ⋯.

```
CLIENTES E CRM                              [+ Cadastro] ⋯
[Nome, telefone, e-mail]   Status ▾  Responsável ▾  Foco ▾

6 cadastros

NOME                 STATUS      CONTATO           PRÓXIMA AÇÃO      ⋯
Cliente Exemplo 01   Ativo       23/09 · 10 d além Revisar orçam. · vencida
Dívidas e orçamento
Cliente Exemplo 03   Ativo       31/10             Preparar plano · hoje
Gestão patrimonial
Potencial Exemplo 05 Potencial  22/10             —
```

Funil. Mover é arrastar, ou o ⋯. O honorário continua proposta, nunca receita.

```
FUNIL                         Equipe ▾            [+ Oportunidade]

NOVO CONTATO 1   REUNIÃO 1   DIAGNÓSTICO 1   PROPOSTA 1   NEGOCIAÇÃO 1
┌────────────────┐ ┌───────────────┐
│ Potencial 06   │ │ Potencial 05  │
│ Consultoria    │ │ R$ 1.500      │
│ Retomar prop.  │ │ Ana           │
└────────────────┘ └───────────────┘

7 oportunidades · honorário é proposta  ⓘ
```

As outras, numa linha cada.

- **Visão geral:** três números (ativos, patrimônio líquido com ⓘ da data-base, ações vencidas) e a tabela de clientes. Sem o bloco "Meu dia".
- **Finanças da ficha:** quatro números do mês e a tabela de lançamentos. A composição fica numa coluna, quieta.
- **Dívidas:** faixa curta de diagnóstico, quatro números, e uma linha "Déficit a resolver: R$ 2.550". O plano abre no clique.
- **Conversas:** linha do tempo em linhas (tipo, data, assunto). Filtros atrás de um botão.
- **Patrimônio:** cinco números e uma composição, com "ver em tabela". As três tabelas de baixo só entram se o gráfico não bastar.
- **Agenda:** a semana mostra horários. Prazo de tarefa fica no Meu dia, numa faixa própria, fora do bloco do compromisso.
- **Tarefas:** a lista atual, com Concluir e ⋯. O texto de "registro único" sai do título e vai para o ⓘ.
- **Planejamento:** cabeçalhos curtos (Margem, Parcelas, Reserva, Aporte, Plano). "Não calculável" e a fórmula ficam no ⓘ da coluna.
- **Financeiro da GSC:** é a tela mais limpa. A frase de escopo vai para o ⓘ. O gráfico de fee e comissão permanece, com legenda e tabela equivalente.
- **Dados:** três blocos (importar, exportar, backup). "Só neste navegador" vira uma linha no pé da página.

## 4. Kit

- **Cabeçalho:** título, uma linha curta de quem e quando, um botão bronze. Busca, pessoa e modo apresentação ficam na barra fina do topo. No celular, busca e modo vão para o menu.
- **Indicador:** rótulo pequeno, número grande, pílula de proveniência. Sem frase de cálculo no cartão.
- **Linha com ⋯:** abrir ou concluir fica visível. Editar, arquivar e excluir ficam no ⋯. Excluir não nasce vermelho.
- **Cartão:** título, um dado, um estado. Fundo um tom acima da página, borda champagne, sem sombra.
- **Pílula:** uma por linha, para o estado do cadastro ou para a exceção (vencida, hoje, atraso).
- **Abas:** Resumo, Dinheiro, Relacionamento. A contagem aparece quando orienta (Dívidas 3). Rótulo de grupo não senta na fila das abas.
- **ⓘ:** ao lado do rótulo. Abre a regra, a data-base e o que o número não é. O corpo da tela não repete isso.
- **Vazio:** uma frase, como "Nada com prazo para hoje.", e a ação se houver. "Não disponível" continua "não disponível". Vazio não vira zero nem cartão tracejado alto.
- **Lateral:** café, logo e item ativo em champagne, como hoje. O nome do grupo fica menor e mais quieto que o item.

## 5. O que não fazer

Painel de widgets arrastáveis. Visão geral, Meu dia e Resumo têm desenho fixo. Marca configurável, score de cliente, faixa de "insight" e gráfico sem a tabela equivalente. Trocar a lateral café, o bronze e o logo por sidebar branca e roxo de produto genérico. Apagar a proveniência: Cadastrado, Realizado e Estimativa continuam, pequenos. Pintar "Não disponível" de vermelho ou mostrar vazio como R$ 0. Mudar o layout no modo apresentação: ele só esconde os valores. Copiar o mapa ilustrado da Asset-Map ou o white-label da Rufy. O que serve delas é uma história por tela.

Nenhuma.
---

## Raio-X do CSS e dos componentes — Codex (02/11/2026)

Análise estática do código e das capturas; nenhum arquivo alterado, nenhum build ou teste executado.

1. **Inventário**

Há 58 ocorrências de `style={{…}}`. Os principais candidatos à centralização são:

- Seletores compactos e espaçamentos em [FichaCliente.tsx](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/ficha/FichaCliente.tsx:81>) — linhas 81, 86, 112 e 224–227.
- Reset de listas repetido em [AbaResumo.tsx:205](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/ficha/AbaResumo.tsx:205>), `MeuDia.tsx:95` e `VisaoGeral.tsx:112`; separadores também repetidos nas duas últimas.
- Largura fixa de 120 px em [AbaDividas.tsx:769](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/ficha/AbaDividas.tsx:769>); alturas de 360/320 px e fonte própria em [Dados.tsx:164](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/Dados.tsx:164>).
- Cabeçalho, logo e rodapé com estilos próprios em [Impressao.tsx:105](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/Impressao.tsx:105>).

No [CSS](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/styles.css:220>), `.acoes-linha` e `.tabela .acoes` repetem alinhamento/nowrap; branco literal aparece em campos, quadros e agenda. Raios de 6/3 px escapam dos tokens. `.menu-mais`/`.menu-mais-itens` só atendem à ficha; `.grafico-alto`, `.legenda-grafico` e `.amostra-cor` não têm uso TSX literal encontrado. Classes específicas não são defeito por si: extraia padrões repetidos, preserve exceções justificadas. Larguras dinâmicas de progresso podem continuar inline.

2. **Quebras atuais**

**Meu dia:** [TabelaTarefas.tsx:74](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/ui/blocos/TabelaTarefas.tsx:74>) usa `.quebra`, cujo `overflow-wrap:anywhere` permite partir palavras. Sete colunas disputam os dois terços da página; quatro ações ficam em `white-space:nowrap` (CSS:250). Existe rolagem horizontal: ações ficam fora da área visível, sem desaparecer do DOM. Prioridade: menu secundário “⋯”, largura legível para título e apresentação compacta.

**Funil:** [Funil.tsx:56](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/pages/Funil.tsx:56>) renderiza sete etapas. CSS:318 exige `7×230 + 6×12 = 1682 px`; em 1440 px restam aproximadamente 1164 px após lateral/padding. É overflow interno previsto. Precisa indicar a rolagem e preservar contexto das etapas.

**Agenda:** [CSS:341](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/styles.css:341>) impõe linha única, overflow oculto e reticências. Sete colunas estreitas agravam o corte; separar horário e permitir título multilinha resolve a leitura.

**Celular:** [App.tsx:169](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/App.tsx:169>) mantém todos os controles no topo. `flex-wrap`, gaps e larguras produzem cinco linhas; 56 px é apenas altura mínima. O breakpoint móvel só reduz padding. Como é sticky, ocupa continuamente cerca de 210 px.

3. **Estrutura mínima e ordem**

O [`:root`](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/styles.css:4>) já oferece neutros, marca, estados semânticos, foco, raios 4/8/12 e duas sombras. Faltam escalas: espaço 4/8/12/16/24/32 px; tipo 12/14/16/20/24/32 px; entrelinhas; raio de pílula; elevação sem sombra; cores de interação/sobreposição/gráficos.

Ordem: tokens → casca responsiva → componentes → blocos compartilhados → telas. Em [componentes.tsx](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/ui/componentes.tsx:47>), **já existem** `CabecalhoPagina`, `Kpi`, `Vazio`, `Etiqueta` e `Natureza`: evoluí-los evita APIs concorrentes. Acrescentar ajuda “ⓘ” acessível ao `Kpi`, extrair menu “⋯” da ficha e padronizar controles compactos/listas. Migrar os KPIs manuais de `MeuDia.tsx:40`.

4. **Riscos**

Preservar regras de impressão ([CSS:398](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/styles.css:398>)), paginação e conteúdo completo das tabelas. Ajuda escondida em “ⓘ” pode precisar aparecer no papel.

Manter `Dinheiro`/preferências, inclusive tooltips e tabelas dos gráficos. [graficos.tsx:22](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/ui/graficos.tsx:22>) fixa azul/laranja: não trocar automaticamente por bronze; preservar contraste, legendas e distinção de projeção.

Conservar `:focus-visible`; menus precisam fechamento/devolução de foco. Abas não implementam setas; modal não contém Tab. Conferir celular e zoom. A suíte atual roda em Node ([vitest.config.ts](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/vitest.config.ts:3>)); não encontrei testes DOM dependentes de classes/textos, nem cobertura visual.

5. **Datas**

Para garantir DD/MM/AAAA, substituir a apresentação nativa por campo textual controlado; para mês, seletor explícito mês/ano. `lang` sozinho não garante o formato.

Em [dates.ts:17](<C:/Users/vini_/OneDrive/Documentos/DASH GSC/src/domain/dates.ts:17>), reaproveitar validadores; acrescentar `parseDataBr` e conversão validada de partes mês/ano, distinguindo vazio/inválido/válido. Persistir ISO; rejeitar datas impossíveis, sem correção automática. Reutilizar `formatarData` e `formatarMesLongo`, já existentes na UI.

Ampliar `tests/dates.test.ts`: bissextos, 31/04, zeros, anos-limite, entradas incompletas/ambíguas, ida/volta e independência de locale/fuso; verificar digitação, colagem e limpeza na UI en-US.

Task-observer: `Agenda.tsx:153` anuncia compromissos azuis, mas `.evt` usa bronze; alinhar legenda e representação no refresh.