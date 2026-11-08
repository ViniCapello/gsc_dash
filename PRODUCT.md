# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Consultores e o dono da GSC (consultoria de investimentos brasileira) usam o painel no dia a dia, no computador, para acompanhar clientes, tarefas, reuniões, funil comercial e o financeiro da própria empresa. O celular serve para consultas rápidas.
- A tela também é mostrada ao cliente em reuniões de acompanhamento; o "modo apresentação" oculta valores. O que o cliente vê na ficha precisa ser apresentável.

## Product Purpose

Reunir num só lugar o CRM da consultoria e o retrato financeiro de cada cliente (fluxo de caixa, patrimônio, imóveis, dívidas, metas, planejamento), além do financeiro da GSC (fee fixo contratado e comissões de cross-sell recebidas). Sucesso: o consultor encontra o que procura e age sem precisar pensar; o cliente entende o próprio retrato numa reunião.

## Operating Context

- Etapa 1 demonstrativa, local no navegador, com dados fictícios (Cliente Exemplo 01–04, Potencial Exemplo 05–06). Sem servidor nem login ainda.
- Rituais: rotina diária do consultor (vencidas, hoje, reuniões, retornos, clientes sem contato), reuniões com o cliente, revisão do planejamento, impressão de resumo.
- Interface em pt-BR; valores em reais; datas DD/MM/AAAA; fuso America/Sao_Paulo.

## Capabilities and Constraints

- Regras de cálculo e de dados ficam no domínio (`src/domain`, `src/crm`) e não mudam por razão visual. Desconhecido (`null`) nunca vira zero; estados `ok | parcial | nao_disponivel | nao_calculavel`.
- A procedência de cada número (Cadastrado, Realizado, Estimativa, Projeção) é parte do produto e deve continuar visível.
- Gráficos sempre com tabela equivalente e legenda; projeções rotuladas com premissas; valores ocultos no modo apresentação.
- Exclusão sempre com análise de impacto e Desfazer.
- Impressão do resumo do cliente precisa continuar funcionando.
- Stack existente: React 19, Vite, TypeScript, CSS próprio (`src/styles.css`), Recharts, IBM Plex Sans; sem Tailwind.
- Em aberto: marca configurável para outros escritórios (white label) fica para depois.

## Brand Commitments

- Obrigatório: o logo GSC (recortes em `public/` gerados de `LOGO GSC.jpeg`; versão metal para fundo escuro e bronze para fundo claro). Nunca colar a foto do logo com o fundo dela.
- Confirmado pelo dono em 02/11/2026: cores, fontes e estilo da lateral podem ser repensados; só o logo é fixo.

## Evidence on Hand

- Somente dados fictícios de demonstração. Não inventar clientes, depoimentos, números de mercado ou certificações.

## Product Principles

1. Fácil antes de completo: a função continua existindo, mas não disputa atenção com o que importa agora.
2. Um número diz de onde vem: procedência e data-base sempre acessíveis, sem virar parágrafo.
3. O que pede ação aparece; o resto espera um clique.
4. A mesma informação aparece uma vez, no lugar onde se age sobre ela.
5. A tela precisa funcionar diante do cliente.

## Accessibility & Inclusion

WCAG 2.2 AA como meta: teclado em tudo (modais com foco preso, menus com Esc), erros de formulário anunciados e ligados ao campo, foco visível, contraste 4.5:1, cor nunca é o único sinal.
