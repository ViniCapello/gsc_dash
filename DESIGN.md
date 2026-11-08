---
name: GSC Dashboard
description: Painel de trabalho da GSC Consultoria de Investimentos; cada número em pé sozinho, como obra no cavalete de vidro.
colors:
  verde-vidro: "#2f6f69"
  verde-vidro-forte: "#245650"
  verde-vidro-suave: "#e1ecea"
  verde-vidro-claro: "#7fb8b1"
  grafite-lateral: "#2b2d2f"
  grafite-ativo: "#3d4144"
  texto-lateral: "#d9dcdb"
  texto-lateral-suave: "#a3aaa9"
  vidro-borda: "#cfd8d6"
  vidro-face: "#fbfcfc"
  vidro-verso: "#f4f8f7"
  base-cavalete: "#c9cccb"
  n0-papel: "#ffffff"
  n1-concreto: "#eeefee"
  n2-papel-baixo: "#f5f6f6"
  n3: "#e6e9e8"
  n4-fio: "#d7dcdb"
  n5-fio-forte: "#b8c0be"
  n6: "#8e9796"
  n7: "#727a7b"
  n8-tinta-suave: "#5c6366"
  n9: "#33373a"
  n10-tinta: "#1e2022"
  positivo: "#1e7a46"
  positivo-suave: "#e2f2e8"
  negativo: "#b3261e"
  negativo-suave: "#fbe7e5"
  alerta: "#8a5a00"
  alerta-suave: "#fcefcf"
  projecao: "#5b4a9a"
  projecao-suave: "#eeeaf8"
  estimativa: "#7a5b1e"
  estimativa-suave: "#f6efe0"
  serie-1: "#2a78d6"
  serie-2: "#eb6834"
typography:
  display:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.015em"
    fontFeature: "tnum"
  headline:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.27rem"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-compacto:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.3
  label:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  nota:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  pequeno: "4px"
  medio: "6px"
  grande: "8px"
  pilula: "999px"
spacing:
  esp-1: "4px"
  esp-2: "8px"
  esp-3: "12px"
  esp-4: "16px"
  esp-5: "24px"
  esp-6: "32px"
  esp-7: "48px"
components:
  button-primario:
    backgroundColor: "{colors.verde-vidro}"
    textColor: "{colors.n0-papel}"
    typography: "{typography.body-compacto}"
    rounded: "{rounded.pequeno}"
    padding: "8px 12px"
  button-primario-hover:
    backgroundColor: "{colors.verde-vidro-forte}"
    textColor: "{colors.n0-papel}"
  button-padrao:
    backgroundColor: "{colors.n0-papel}"
    textColor: "{colors.n10-tinta}"
    typography: "{typography.body-compacto}"
    rounded: "{rounded.pequeno}"
    padding: "8px 12px"
  button-padrao-hover:
    backgroundColor: "{colors.n2-papel-baixo}"
  button-ativo:
    backgroundColor: "{colors.verde-vidro-suave}"
    textColor: "{colors.verde-vidro-forte}"
  button-perigo:
    backgroundColor: "{colors.n0-papel}"
    textColor: "{colors.negativo}"
  painel-cavalete:
    backgroundColor: "{colors.vidro-face}"
    textColor: "{colors.n10-tinta}"
    rounded: "{rounded.pequeno}"
    padding: "24px"
  painel-cavalete-verso:
    backgroundColor: "{colors.vidro-verso}"
    textColor: "{colors.n10-tinta}"
    rounded: "{rounded.pequeno}"
    padding: "24px"
  cartao:
    backgroundColor: "{colors.n0-papel}"
    textColor: "{colors.n10-tinta}"
    rounded: "{rounded.medio}"
    padding: "16px"
  campo:
    backgroundColor: "{colors.n0-papel}"
    textColor: "{colors.n10-tinta}"
    typography: "{typography.body-compacto}"
    rounded: "{rounded.pequeno}"
    padding: "8px"
  etiqueta:
    backgroundColor: "{colors.n3}"
    textColor: "{colors.n8-tinta-suave}"
    typography: "{typography.nota}"
    rounded: "{rounded.pilula}"
    padding: "1px 8px"
  lateral:
    backgroundColor: "{colors.grafite-lateral}"
    textColor: "{colors.texto-lateral}"
    width: "236px"
  lateral-item-ativo:
    backgroundColor: "{colors.grafite-ativo}"
    textColor: "{colors.n0-papel}"
    rounded: "{rounded.medio}"
  topo:
    backgroundColor: "{colors.n1-concreto}"
    textColor: "{colors.n8-tinta-suave}"
    height: "56px"
  modal:
    backgroundColor: "{colors.n0-papel}"
    rounded: "{rounded.grande}"
    width: "768px"
---

# Design System: GSC Dashboard

## Overview

**Creative North Star: "Cavaletes de cristal"**

O painel empresta a expografia de Lina Bo Bardi no MASP: cada indicador é uma obra em pé num cavalete de vidro, sozinho, legível de longe, e a procedência (regra, data-base, origem) mora no verso do painel. A casca é a sala do museu: uma lateral grafite com o logo em metal, um chão de concreto claro e, sobre ele, painéis brancos de borda esverdeada, com um fio de luz no topo e uma sombra que os deixa de pé sobre uma pequena base de concreto.

É uma tela de trabalho (modo "operar"), densa mas calma: o mundo entra por tipo, paleta, densidade e um único movimento-assinatura (o painel que vira). Navegação, tabelas, formulários e modais continuam convencionais. O verde da borda do vidro é o único acento e aparece só onde há ação principal, seleção ou foco; cor de estado aparece só onde significa algo, sempre com texto ou sinal ao lado. Recusa confirmada: o painel de fintech com cartões iguais e azul de marca, e o creme editorial que a versão anterior usava.

**Key Characteristics:**
- Lateral grafite, chão de concreto, painéis de vidro: três planos de profundidade, sempre nessa ordem.
- Um acento verde-vidro, raro e funcional.
- Números tabulares em IBM Plex Sans; o valor do indicador é o maior texto da tela de trabalho.
- Cantos quase retos (4–8px); pílula só em etiquetas.
- Procedência sempre ao alcance: natureza do dado na frente, regra e data-base no verso.

## Colors

Uma escala única de onze neutros esverdeados frios, um acento verde de vidro e uma semântica de estados contida, todos com contraste AA conferido.

### Primary
- **Verde da borda do vidro** (verde-vidro): ação principal (botão primário, "Registrar conversa"), aba e subnavegação selecionadas, barra de progresso, contorno de foco. 5,8:1 sobre o branco.
- **Verde-vidro forte** (verde-vidro-forte): hover do primário e texto sobre o verde suave (aba secundária ativa, botão pressionado, etiqueta primária).
- **Verde-vidro suave** (verde-vidro-suave): fundo de seleção, de linha de tabela clicável em hover, de item de menu em foco e de aviso informativo.
- **Verde-vidro claro** (verde-vidro-claro): a versão do acento que vive sobre o grafite: foco, ícone da seção ativa, contador de alerta da lateral, botão "Desfazer" no aviso flutuante. 6,2:1 sobre o grafite.

### Secondary
- **Grafite da lateral** (grafite-lateral): fundo da lateral e do aviso "Desfazer". Item ativo um tom acima (grafite-ativo); texto em texto-lateral (10:1) e texto-lateral-suave para rodapé e estado do armazenamento.

### Tertiary
- **Natureza da informação**: projeção (violeta, borda pontilhada) e estimativa (ocre, borda tracejada), cada uma com seu fundo suave. Elas qualificam o dado; nunca decoram.
- **Séries de gráfico** (serie-1, serie-2): azul e laranja da paleta de referência do projeto, só dentro de gráficos, sempre com legenda e tabela equivalente.

### Neutral
- **Concreto claro** (n1-concreto): o chão: fundo da página e do topo.
- **Papel** (n0-papel): cartões, tabelas, campos, modais.
- **Papel baixo** (n2-papel-baixo): cabeçalho de tabela, linha de total, cartão plano, vazio, painel de informação, hover de botão.
- **Fio** (n4-fio) e **fio forte** (n5-fio-forte): bordas de cartão e divisórias; contorno de botão e campo.
- **Tinta** (n10-tinta) e **tinta suave** (n8-tinta-suave): texto e texto secundário (16:1 e 6,1:1 no branco). Rótulos, trilha, eixos de gráfico.
- **Vidro** (vidro-borda, vidro-face, vidro-verso, base-cavalete): exclusivos do painel-cavalete. A face fica um tom abaixo do branco para o fio de luz do topo aparecer.

### Named Rules
**The Escala Única Rule.** Todo cinza vem de `--n0` a `--n10` ou de um token que aponta para eles. Nenhum cinza avulso.

**The Acento Raro Rule.** O verde-vidro marca ação principal, seleção e foco, e nada mais. Uma tela tem um botão primário por contexto.

**The Pilar Ausente Rule.** O vermelho dos pilares do MASP não entra na tela de trabalho: o vermelho pertence aos valores negativos.

**The Estado Com Palavra Rule.** Positivo, negativo e alerta aparecem sempre junto de texto ou sinal (+, −, "Parcial"); no texto corrido, cor sem pílula; a pílula fica para a exceção principal da linha.

## Typography

**Display Font:** IBM Plex Sans (com Segoe UI, system-ui)
**Body Font:** IBM Plex Sans (pesos 400, 500, 600, servidos localmente)

**Character:** Uma sans técnica e neutra, de etiqueta de museu: firme no peso 600 dos títulos e valores, discreta no 400 do corpo. Números sempre tabulares, para que colunas e indicadores alinhem.

### Hierarchy
- **Display** (600, 28px, −0.015em, tabular): o valor do painel-cavalete. Cai para 24px nos painéis de contagem do Meu dia no celular.
- **Headline** (600, 1.6rem, 1.25): título da página e nome do cliente.
- **Title** (600, 1.27rem / 1.07rem, 1.25): títulos de cartão (h2, h3).
- **Body** (400, 15px, 1.5): texto corrido. Controles, tabelas e campos usam o corpo compacto (14px).
- **Label** (500, 13px): rótulo do indicador, trilha, subtítulo de cartão, cabeçalho de tabela (600).
- **Nota** (12px): natureza, escopo, data-base, contadores e etiquetas (600).

### Named Rules
**The Número Tabular Rule.** Todo valor monetário, data e contagem usa `font-variant-numeric: tabular-nums`; em tabela, alinhado à direita e sem quebra.

**The Valor Manda Rule.** Nada na tela de trabalho é maior que o valor do indicador, exceto o título da página.

## Layout

Casca de duas colunas: lateral fixa de 236px (sticky, altura total) e conteúdo com topo sticky de 56px sobre o concreto, com trilha à esquerda e busca (Ctrl+K), "+ Novo" e modo apresentação à direita. A página tem até 1320px, com 24px de respiro lateral e 48px no pé.

Ritmo em passos de 4px (esp-1 a esp-7: 4, 8, 12, 16, 24, 32, 48). Cartões espaçam 16px; seções, 24px. A faixa de indicadores é uma grade auto-fit de colunas com no mínimo 192px, com 28px de espaço vertical para caber a base do cavalete; quando há painéis lado a lado, o rótulo reserva duas linhas para os valores alinharem.

Pontos de quebra: 1100px (grade de 4 vira 2; grade lateral empilha), 900px (grade de 3 vira 2), 760px (celular). No celular a lateral vira gaveta (86vw, até 300px) que desliza 0,2s, o topo mostra o logo, os rótulos de "+ Novo" e apresentação ficam só para leitor de tela, as grades viram uma coluna, os indicadores em reais ficam um por linha (o Meu dia mantém 2×2) e o painel reduz o respiro para 16px. Blocos refluem inteiros; tabelas de tarefas viram linhas compactas por consulta de contêiner abaixo de 760px.

## Elevation & Depth

Híbrido com hierarquia rígida. A lateral grafite é o plano mais escuro e mais próximo; o concreto é o chão; os cartões quase não se erguem (sombra de 1px); o painel-cavalete é o único elemento que fica de pé, com uma sombra longa e estreita abaixo dele e uma base de concreto de 46×10px sob o centro. Camadas flutuantes (menu, modal, aviso "Desfazer", gaveta) usam uma sombra difusa própria.

### Shadow Vocabulary
- **Painel em pé** (`box-shadow: inset 0 1px 0 #ffffff, 0 22px 22px -20px rgba(30, 32, 34, 0.35)`): só o painel-cavalete. O inset é o fio de luz no topo do vidro.
- **Cartão** (`box-shadow: 0 1px 2px rgba(30, 32, 34, 0.05)`): cartões, faixa de relação, blocos de página.
- **Flutuante** (`box-shadow: 0 14px 32px rgba(30, 32, 34, 0.2)`): menus, modal, aviso "Desfazer", gaveta no celular.

### Named Rules
**The Só o Cavalete Fica de Pé Rule.** A sombra "em pé" e a base de concreto pertencem ao indicador. Um cartão comum nunca as usa.

## Shapes

Cantos quase retos: 4px em botões, campos, etiquetas de aviso e no próprio painel de vidro; 6px em cartões, tabelas, menus e itens da lateral; 8px só no modal. A pílula (999px) fica para etiquetas, natureza, contadores e barras de progresso. Bordas de 1px; o estilo da borda carrega significado: tracejada para estimativa e para indicador parcial, pontilhada para projeção e premissas, tracejada também no estado vazio.

## Components

### Buttons
Contidos e retangulares; o primário é o único bloco de cor cheia.
- **Shape:** cantos de 4px, padding 8px 12px, 14px, ícone de traço à esquerda com 4px de vão.
- **Primário:** verde-vidro com texto branco; hover em verde-vidro forte.
- **Padrão:** papel com contorno fio forte; hover em papel baixo com contorno tinta suave.
- **Pressionado / ativo:** fundo verde-vidro suave, contorno verde-vidro, texto verde-vidro forte, 600. O modo apresentação ligado vira primário cheio.
- **Fantasma:** sem contorno; hover em n3. **Perigo:** texto vermelho, hover em vermelho suave.
- **Mini:** 4px 8px, 13px. Botões só de ícone (ⓘ, mais ações, fechar) têm 32px no mínimo.

### Chips
- **Etiqueta:** pílula de 12px/600 em fundo suave com texto da mesma família (neutro, positivo, negativo, alerta, primária, projeção) ou contorno.
- **Natureza:** pílula de contorno que diz se o dado é realizado, cadastrado, estimativa (tracejado, ocre) ou projeção (pontilhado, violeta). Dentro do painel-cavalete, sempre neutra.

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** papel; variante plana em papel baixo; variante destaque com borda verde-vidro.
- **Shadow Strategy:** sombra de cartão (ver Elevation).
- **Border:** 1px fio.
- **Internal Padding:** 16px; uma tabela no pé do cartão sangra até a borda.

### Inputs / Fields
- **Style:** contorno de 1px fio forte, papel, 4px, padding 8px, 14px; rótulo acima em tinta suave 500.
- **Focus:** contorno de 3px verde-vidro com 2px de afastamento (global); na lateral, verde-vidro claro.
- **Error / Disabled:** borda vermelha e mensagem de 13px abaixo; desabilitado com 55% de opacidade.

### Navigation
- **Lateral:** grafite, logo em metal de 140px no alto, cinco seções com ícone de traço e texto 500; hover em véu branco de 6%; ativo em grafite-ativo, texto branco 600 e ícone verde-vidro claro. "Dados e backup", pessoa atuante e estado do armazenamento no pé.
- **Topo:** concreto, fio inferior, trilha de 13px com o item atual em tinta 600.
- **Subnavegação de seção:** links com sublinhado de 2px verde-vidro no ativo, 24px entre itens.
- **Abas:** primárias com sublinhado verde-vidro e texto verde-vidro forte; secundárias como segmentos dentro de uma bandeja de papel baixo, ativo em verde-vidro suave. Setas, Home e End navegam.

### Painel-cavalete (Kpi)
O componente-assinatura. Face de vidro (vidro-face, borda vidro-borda, 4px, padding 24px, sombra "em pé") sobre a base de concreto. Rótulo de 13px em tinta suave, valor em display, nota com natureza, escopo e data-base. O botão ⓘ vira o painel em 360ms (`cubic-bezier(0.16, 1, 0.3, 1)`, rotação em Y) e mostra o verso (vidro-verso): regra, valor exato, procedência e "Voltar"; Esc também volta, e o foco acompanha a face. Indicador parcial tem borda tracejada; indisponível cai para 16px em tinta suave; negativo e positivo colorem só o valor. Com "reduzir movimento", a troca é instantânea; na impressão sai só a frente, com a ajuda por extenso.

### Modal e menus
Modal em papel, 8px, até 768px (largo: 1056px), sobre véu grafite de 50%, rodapé com ações à direita. Menus de ações em papel, 6px, sombra flutuante, itens de 32px com hover verde-vidro suave (perigo: vermelho suave).

## Do's and Don'ts

### Do:
- **Do** tirar todo cinza da escala `--n0`–`--n10` e todo espaço de `--esp-1`–`--esp-7`.
- **Do** usar o painel-cavalete para os indicadores principais, com natureza e data-base na frente e a regra no verso.
- **Do** reservar o verde-vidro para ação principal, seleção e foco; sobre o grafite, usar o verde-vidro claro.
- **Do** escrever números com algarismos tabulares e alinhar valores à direita em tabelas.
- **Do** acompanhar toda cor de estado de texto ou sinal, e marcar estimativa e projeção pelo estilo da borda além da cor.
- **Do** respeitar "reduzir movimento": o painel vira sem animação.

### Don't:
- **Don't** usar azul de marca nem cartões iguais de fintech; o azul existe só como série de gráfico.
- **Don't** voltar ao fundo creme editorial; o chão é o concreto `#eeefee`.
- **Don't** usar o vermelho dos pilares do MASP como acento; vermelho é valor negativo.
- **Don't** dar a sombra "em pé" ou a base de concreto a cartões comuns.
- **Don't** arredondar além de 8px fora das pílulas.
- **Don't** pôr rótulo em caixa alta com espaçamento largo acima de títulos ou abas.
