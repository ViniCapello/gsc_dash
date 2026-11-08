# Divisão de responsabilidades — Claude × Codex

Regra: cada arquivo tem um único dono. Quem não é dono **não edita** o arquivo; pede a alteração ao dono
(Claude registra o pedido no próximo prompt ao Codex; o Codex descreve o pedido no relatório final).

## Codex — cálculos financeiros, modelo de dados e testes

| Caminho | Conteúdo |
| --- | --- |
| `src/domain/types.ts` | Modelo de dados completo (finanças, imóveis, dívidas, metas, cenários **e** entidades do CRM) e o tipo `GscDatabase` |
| `src/domain/money.ts` | Centavos, conversão/parse de números no formato brasileiro, arredondamento documentado |
| `src/domain/dates.ts` | Datas locais `AAAA-MM-DD`, instantes com fuso America/Sao_Paulo, aritmética de meses |
| `src/domain/ids.ts` | Geração de identificadores estáveis |
| `src/domain/calc/**` | Funções puras de cálculo (patrimônio, fluxo de caixa, cartão, imóveis, dívidas, orçamento/margem, reserva, metas, cenários, consolidação familiar) |
| `src/domain/csv/**` | Leitura, validação, prévia e aplicação de importações CSV; geração de CSV de exemplo e de exportação |
| `src/domain/backup.ts` | Backup JSON com versão de esquema, validação, análise de impacto e migração |
| `src/domain/seed.ts` | Dados demonstrativos fictícios (Cliente Exemplo 01–04, potenciais clientes, CRM) |
| `src/domain/index.ts` | Reexportações públicas do domínio |
| `tests/**` | Todos os testes automatizados (Vitest), inclusive testes das regras do CRM escritas pelo Claude |
| `vitest.config.ts` | Configuração de testes |

## Claude — telas, navegação e CRM

| Caminho | Conteúdo |
| --- | --- |
| `src/crm/**` | Regras do CRM: último contato, próxima ação, vencimento de tarefas, séries mensais, sobreposição de agenda, sugestão de duplicatas, linha do tempo, modelos de tarefa |
| `src/store/**` | Estado da aplicação, persistência no navegador (localStorage), ações de edição |
| `src/ui/**` | Componentes visuais reutilizáveis, formatação para exibição, gráficos |
| `src/pages/**` | Telas: visão geral, Meu dia, clientes/CRM, ficha do cliente, tarefas, agenda, funil, planejamento, patrimônio, imóveis, dívidas, metas, importação/backup, impressão |
| `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `index.html` | Casca da aplicação, navegação e tema |
| `package.json`, `tsconfig*.json` (inclui `tsconfig.domain.json`), `vite.config.ts` | Dependências e build (o Codex pede novas dependências no relatório) |
| `README.md`, `CLAUDE.md`, `AGENTS.md`, `docs/**` | Documentação (inclui a regra `docs/CONTINUIDADE.md`) |

## Compartilhado — modo de continuidade (`gsc-continuar`)

| Caminho | Regra |
| --- | --- |
| `docs/continuidade/REGISTRO.md` | Escrito pelo executor ativo (um por vez, garantido pela trava do controlador) e pelo controlador (linha do tempo). Exceção à regra de dono único. |
| Demais arquivos | No modo de continuidade, o executor ativo pode editar o que o plano exigir; o registro lista esses arquivos para revisão do dono. Ver `docs/CONTINUIDADE.md`. |

## Grok Build — delegações por tarefa

O Grok não tem arquivos fixos. Cada delegação lista os arquivos que ele pode editar; ao terminar, o dono revisa.

| Tarefa | Arquivos (dono original: Claude) |
| --- | --- |
| Edição e exclusão no CRM (01/11/2026) | `src/ui/blocos/LinhaTempo.tsx`, `src/ui/blocos/TabelaTarefas.tsx`, `src/ui/blocos/DetalheEvento.tsx`, `src/pages/Tarefas.tsx`, `src/pages/Funil.tsx`, `src/pages/ficha/FichaCliente.tsx`, `src/ui/formularios/FormOportunidade.tsx` |

## Reformulação de UI/UX (02/11/2026) — pacotes sem arquivo em comum

O CSS foi dividido por dono em `src/styles/` (o `src/styles.css` só importa os arquivos, na ordem da cascata).
Enquanto a reformulação durar, `src/domain/**` e `tests/**` ficam congelados.

| Pacote | Executor | Arquivos exclusivos |
| --- | --- | --- |
| P1 — Fundação | Claude | `src/styles.css`, `src/styles/tokens.css`, `base.css`, `responsivo.css`, `impressao.css`, `src/main.tsx` |
| P2 — Componentes | Codex | `src/ui/componentes.tsx`, `src/ui/icones.tsx`, novos componentes em `src/ui/` (ex.: `MenuMais.tsx`, `Abas.tsx`), `src/styles/componentes.css` |
| P3 — Blocos e formulários | Codex | `src/ui/blocos/**`, `src/ui/formularios/**`, `src/styles/blocos.css` |
| P4 — Casca e navegação | Claude | `src/App.tsx`, `src/ui/rotas.tsx`, `src/styles/casca.css` |
| P5 — Telas do dia a dia e ficha | Antigravity | `src/pages/MeuDia.tsx`, `VisaoGeral.tsx`, `Clientes.tsx`, `Tarefas.tsx`, `Agenda.tsx`, `Funil.tsx`, `src/pages/ficha/**`, `src/styles/paginas.css`, `src/styles/ficha.css` |
| P6 — Relatórios e impressão | Claude | `src/pages/Planejamento.tsx`, `Patrimonio.tsx`, `FinanceiroGsc.tsx`, `Dados.tsx`, `Impressao.tsx`, `NaoEncontrada.tsx`, `src/ui/graficos.tsx`, `src/ui/blocos/ComposicaoBruto.tsx`, `src/styles/relatorios.css` |
| Revisão | Grok | somente leitura (capturas e código), ao fim de cada etapa |

`src/ui/graficos.tsx` e `ComposicaoBruto.tsx` ficam com o Claude (P6), embora estejam em pastas de P2/P3.

Regras de exclusão (o que vai junto, o que perde o vínculo, o que bloqueia) ficam só no domínio
(`src/domain/exclusao.ts`, do Codex); as telas usam `useExclusao` de `src/ui/blocos/Exclusao.tsx`.

## Contrato entre as partes

- Valores monetários sempre em **centavos inteiros** (`Cents`). Formatação em R$ é feita só na UI.
- `null` significa **desconhecido/não informado** — nunca é convertido em zero.
- As telas não calculam indicadores: importam funções de `src/domain/calc` e `src/crm`.
- Funções de cálculo são puras: recebem o `GscDatabase` (ou partes dele) e devolvem resultados com
  campos de estado (`ok`, `parcial`, `nao_disponivel`, `nao_calculavel`) quando aplicável.
- Ao concluir cada módulo, o Claude integra e solicita uma revisão do Codex (`adversarial-review`).
- Enquanto a UI está em edição, o Codex valida só o que é dele com `npx tsc -p tsconfig.domain.json --noEmit`
  (domínio + testes) e `npx vitest run`; o projeto inteiro é validado pelo Claude com `npx tsc -b`.
- Testes das regras do CRM e das ações puras do estado (`src/crm`, `src/store/acoes.ts`) são escritos pelo Codex sem
  editar esses arquivos; defeitos encontrados voltam ao Claude como `it.skip` com comentário `// BUG:` no relatório.
