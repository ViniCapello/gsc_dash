---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/pages/ficha/FichaCliente.tsx","src/pages/MeuDia.tsx"]
---

# Surface: painel do DASH (todas as telas)

Modo: Operate. Público: consultores e o dono da GSC no dia a dia; o cliente vê a tela nas reuniões (modo apresentação oculta valores). Tarefa: achar o que fazer hoje, abrir um cliente e mostrar o retrato dele sem ruído. Restrições: só o logo é fixo; cálculos e dados não mudam; procedência sempre visível; gráficos com tabela equivalente.

Navegação decidida pelos quatro agentes: 5 seções (Meu dia [Hoje · Tarefas · Agenda], Clientes, Funil, Carteira [Visão geral · Planejamento · Patrimônio], Financeiro da GSC), Dados no pé da lateral, topo com trilha, busca Ctrl+K, "+ Novo" e modo apresentação; ficha com Resumo · Finanças · Relacionamento.

Em aberto: tema escuro; marca configurável (white label) fica para depois.

## Direction contract

THESIS: Cada número fica em pé sozinho, como obra no cavalete de vidro de Lina Bo Bardi no MASP; a procedência (regra, data-base, origem) mora no verso. Recusa o painel de fintech de cartões iguais com azul de marca e o creme editorial.

OWN-WORLD: Lateral grafite #2B2D2F com o logo em metal; chão de concreto claro #EEEFEE; painéis brancos com borda de vidro, fio de luz no topo e sombra de pé sobre uma base de concreto; acento verde da borda do vidro #2F6F69 só em ação principal, seleção e foco; estados só onde significam; IBM Plex Sans com números tabulares; cantos quase retos.

STORY: O consultor abre o Meu dia, vê o que vence, chega ao cliente pelo Ctrl+K e, na reunião, mostra quatro números limpos; quando o cliente pergunta de onde vem um número, o painel vira e mostra o verso.

FIRST VIEWPORT: Ficha do cliente: lateral grafite com cinco seções; topo com trilha, busca, + Novo e olho; cabeçalho com nome, status, três fatos e duas ações; abas Resumo, Finanças, Relacionamento; quatro painéis-cavalete com valores grandes; composição e metas lado a lado.

FORM: Cavaletes de cristal (MASP), 1º da lista ordenada por ressonância, escolhido pelo dono como pick; seed:12143c7ffd2cc54e

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
