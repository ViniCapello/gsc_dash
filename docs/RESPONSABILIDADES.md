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
| `package.json`, `tsconfig*.json`, `vite.config.ts` | Dependências e build (o Codex pede novas dependências no relatório) |
| `README.md`, `CLAUDE.md`, `docs/**` | Documentação |

## Contrato entre as partes

- Valores monetários sempre em **centavos inteiros** (`Cents`). Formatação em R$ é feita só na UI.
- `null` significa **desconhecido/não informado** — nunca é convertido em zero.
- As telas não calculam indicadores: importam funções de `src/domain/calc` e `src/crm`.
- Funções de cálculo são puras: recebem o `GscDatabase` (ou partes dele) e devolvem resultados com
  campos de estado (`ok`, `parcial`, `nao_disponivel`, `nao_calculavel`) quando aplicável.
- Ao concluir cada módulo, o Claude integra e solicita uma revisão do Codex (`adversarial-review`).
