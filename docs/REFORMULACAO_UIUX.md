# Reformulação de UI/UX do DASH — decisões e plano (02/11/2026)

Coordenação: Claude. Participantes: Codex (engenharia), Antigravity (design de interface), Grok (pesquisa e crítica).
Escopo: só apresentação, organização visual e navegação. Nenhuma função nova; cálculos, dados e regras não mudam.
Base anterior aproveitada: `docs/PESQUISA_VISUAL.md` (pesquisa de mercado, raio-X do CSS e direção de 02/11).

## Fatos do dono que orientam tudo

- A equipe usa no dia a dia **e mostra a tela ao cliente em reuniões** (modo apresentação oculta valores).
- Computador é o principal; celular às vezes.
- **Só o logo é obrigatório**; cores, fontes e estilo da lateral podiam mudar.
- Registro completo em `PRODUCT.md`.

## Como a reunião foi feita

1. Mesmas evidências para todos: 19 capturas em pt-BR de todas as telas, código, `PRODUCT.md` e a pesquisa anterior.
2. Rodada 1, propostas independentes, cada um no seu tema: Antigravity (problemas visuais e sistema), Grok (navegação e números em plataformas do mercado), Codex (como aplicar sem quebrar), Claude (proposta selada antes de ler as outras).
3. Rodada 2, crítica cruzada sobre um rascunho consolidado, com a lista do que já convergia separada do que estava em aberto.
4. Mundo visual: sete candidatos da cultura do público, sorteio do Impeccable (para fugir do padrão de sempre), desafiantes do catálogo avaliados e a escolha final do dono numa página com esboços da mesma tela em cada mundo.

## Decisões (consenso dos quatro)

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Menu principal | 5 itens, sem grupos: **Meu dia** (abas Hoje · Tarefas · Agenda), **Clientes**, **Funil**, **Carteira** (abas Visão geral · Planejamento · Patrimônio), **Financeiro da GSC** | Antes eram 10 itens em 5 grupos. O Financeiro fica separado: a receita da empresa não é número de cliente, e a tela vai à reunião. |
| Entrada | O painel abre em **Meu dia** | O dia aparece uma vez; a Visão geral passa a ser a foto da carteira. |
| Dados e backup | Sai do menu e vai para o pé da lateral, com "Atuando como" e o estado do armazenamento | Configuração, não trabalho diário. |
| Topo | Trilha (Seção / Tela ou Clientes / Nome), busca de cliente com **Ctrl+K**, "+ Novo" (formulários que já existem) e modo apresentação | Os caminhos mais usados ficam a um gesto. |
| Ficha do cliente | Cabeçalho com nome, status, responsável, último contato, próxima ação e próxima reunião; ações "Registrar conversa", "Criar tarefa" e ⋯. Abas: **Resumo · Finanças · Relacionamento**; segundo nível em Finanças (Caixa e orçamento, Patrimônio, Imóveis, Dívidas, Metas) e Relacionamento (Conversas, Tarefas, Agenda) | Doze rótulos numa fila viram três entradas. |
| Resumo da ficha | 4 números (Patrimônio líquido, Disponível, Saldo do mês, Dívidas) + composição + metas + próxima ação; regras no ⓘ | Ponto focal claro diante do cliente. |
| Listas | Clientes (relacionamento) e Carteira › Visão geral (números) continuam separadas | Tarefas distintas; fundir misturaria fila e demonstrativo. |
| Linhas de tabela | Uma ação visível + menu ⋯; uma pílula por linha; foco do atendimento vira texto; nada de quebrar palavra ao meio | Fim das quatro ações por linha e do "carnaval de pílulas". |
| Textos de regra | Saem do corpo da página e vão para o ⓘ (que também sai na impressão) | Os parágrafos de manual empurravam o trabalho para baixo. |
| Tipografia | IBM Plex Sans (já instalada), números tabulares | Boa para dados; sem dependência nova. |
| Fundo | Neutro (sem o creme atual, marcado pelo detector como clichê) | Contraste melhor em projetor e TV de reunião. |
| Gráficos | Cores do `CLAUDE.md` (`#2a78d6`, `#eb6834`), legenda e tabela equivalente | Regra do projeto. |
| Acessibilidade | Modal com foco preso; campo com `aria-invalid`/`aria-describedby` e erro anunciado; abas com setas; menu ⋯ com Esc | Achados confirmados no navegador. |

## Mundo visual: Cavaletes de cristal (MASP), escolhido pelo dono

**Como foi escolhido.** Sete candidatos tirados da cultura do público (MASP, Aloísio Magalhães, Concretismo, azulejos de Athos Bulcão, plantas de Burle Marx, capas da Elenco, carta topográfica do IBGE), com os fatos históricos conferidos pelo Grok. Três candidatos iniciais foram trocados porque Codex e Antigravity apontaram problemas concretos de uso. O sorteio do Impeccable indicou Burle Marx. Seis desafiantes do catálogo foram avaliados: dois competitivos (linha de metrô, prancha de anuário) e quatro recusados, cada um deixando uma disciplina. O dono escolheu os **Cavaletes de cristal**, que eram a escolha do Claude e a favorita de Codex e Antigravity. Esboços de cada direção: `.impeccable/mocks/decision/`. Contrato da direção: `.impeccable/surfaces/src-app-tsx.md`.

**A ideia.** Cada número fica em pé sozinho, como obra no cavalete de vidro de Lina Bo Bardi; a procedência (regra, data-base, origem) mora no verso. Recusa o painel de fintech de cartões iguais com azul de marca e o creme editorial anterior.

**O que o mundo empresta à tela de trabalho** (a regra do modo "operar": só tipo, paleta, densidade e um movimento-assinatura; navegação e controles continuam os de sempre):

| Papel | Valor | Contraste |
| --- | --- | --- |
| Lateral | grafite `#2B2D2F`, texto `#D9DCDB`, logo em metal | 10:1 |
| Chão (fundo) | concreto claro `#EEEFEE` | — |
| Painéis e cartões | branco, borda de vidro `#CFD8D6`, sombra "em pé" | — |
| Texto / texto suave | `#1E2022` / `#5C6366` | 16:1 / 6,1:1 no branco |
| Acento (ação, seleção, foco) | verde da borda do vidro `#2F6F69` | 5,8:1 no branco; foco 5:1 no concreto |
| Realce na lateral (foco, item ativo) | `#7FB8B1` | 6,2:1 no grafite |
| Estados | positivo `#1E7A46`, negativo `#B3261E`, alerta `#8A5A00` | ≥ 5:1 |
| Gráficos | `#2A78D6` e `#EB6834` (regra do projeto); eixo `#5C6366` (antes 3,6:1) | 6,1:1 |

O vermelho dos pilares do MASP ficou fora da tela de trabalho: colidiria com valores negativos.

**Movimento-assinatura.** O indicador é um painel-cavalete (vidro em pé sobre uma base de concreto). O ⓘ vira o painel e mostra o verso, com a regra, a data-base e a procedência. Com "reduzir movimento" do sistema, a troca é instantânea; na impressão, frente e verso saem juntos.

**Disciplinas herdadas dos desafiantes recusados:** uma escala única de 11 neutros (`--n0` a `--n10`); blocos que refluem inteiros no celular; a mesma escala para o mesmo indicador ao longo dos meses; e orçamento de linhas por lista (5 no Meu dia, depois "ver todas").

## Pacotes de trabalho (sem arquivo em comum)

Ver a tabela em `docs/RESPONSABILIDADES.md`, seção "Reformulação de UI/UX". O CSS foi dividido por dono em `src/styles/` sem mudar um pixel (20 telas comparadas).

## Segurança

- Ponto de restauração antes de qualquer mudança: `C:\Users\vini_\.dash-gsc-tools\backups\20261102-antes-reformulacao\` (com `COMO-REVERTER.md`).
- Linha de base: TypeScript sem erros, 239 testes, lint limpo em `src` e `tests`.
- Depois de cada pacote: `npx tsc -b`, `npx vitest run`, `npx oxlint src tests`, `npm run build` e fumaça no navegador (impressão, modo apresentação, exclusão com Desfazer, formulários, gráficos com tabela).

## Resultado (02/11/2026)

**Feito, por executor**
- **Claude (P1, P4, P6):**
  - casca nova com 5 seções, trilha, busca Ctrl+K, "+ Novo" com os formulários existentes (dentro de uma ficha, já vem com o cliente) e modo apresentação com ícone;
  - CSS dividido por dono (sem mudar um pixel), tokens do mundo MASP e contraste conferido;
  - telas de relatório: Planejamento, Patrimônio, Financeiro da GSC (4 painéis, a receita primeiro), Dados e backup;
  - gráficos com legenda legível e na ordem das barras; README, CLAUDE.md e AGENTS.md atualizados.
- **Codex (P2, P3):**
  - modal que prende o foco;
  - campos com erro ligado e anunciado, e foco no primeiro erro;
  - menu ⋯ com teclado, abas com setas, ⓘ;
  - painel-cavalete com o verso (teclado, `inert`, movimento reduzido, impressão);
  - lista de tarefas compacta que se adapta à largura do cartão;
  - remoção das bordas laterais grossas.
- **Antigravity (P5):**
  - Meu dia, Visão geral, Clientes, Tarefas, Agenda e Funil;
  - ficha com cabeçalho novo, três abas com segundo nível e Resumo com 4 números;
  - uma ação por linha nas abas grandes da ficha;
  - filtros recolhidos no celular.
- **Grok:** pesquisa de navegação e números, checagem histórica dos mundos e revisão final comparando antes e depois.

**Revisões**
- A revisão final do Impeccable (subagente independente) fez 3 passadas e terminou com todas as correções resolvidas.
- O Grok avaliou os 8 padrões da sua pesquisa: 3 resolvidos e 5 parciais na primeira leitura; os parciais foram tratados na rodada seguinte.
- Duas afirmações do Grok não se confirmaram na medição (cor do "Insuficiente" e o mês "jul/2026") e foram descartadas.

**Testes ao final**
- TypeScript sem erros, 239 testes, lint limpo, build de produção.
- Teste de fumaça no navegador com 57 verificações:
  - todas as rotas e o menu de 5 itens;
  - Ctrl+K e modo apresentação;
  - foco preso no modal, erro de campo, exclusão com Desfazer;
  - gráficos com tabela e impressão em PDF;
  - nenhuma tela rola na horizontal a 390 px (16 rotas, inclusive as 6 abas da ficha);
  - funil legível, painéis alinhados e rótulos inteiros no celular.

**Mudanças que o dono precisa saber**
- `/` abre Meu dia, não mais a Visão geral, que está em Carteira › Visão geral.
- O gráfico "Entradas e saídas" saiu do Resumo da ficha e foi para Finanças › Caixa e orçamento.
- No funil, Ganho e Perdido ficam recolhidos no fim, com o botão "Mostrar".

**Fica para depois (fora deste lote)**
- Os dados de demonstração usam o identificador como descrição de lançamento (`src/domain/seed.ts`). A tela já esconde isso, mas o dado não mudou, porque domínio e dados estavam congelados.
- Campos de data e mês ainda são os nativos do navegador, que num Windows em inglês aparecem como mm/dd.
- O cartão do funil ainda tem um "·" no fim da linha quando o prazo quebra.
- Tema escuro e marca configurável (white label).
