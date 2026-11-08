# Instruções para agentes (Codex, Antigravity, Grok Build e outros)

Leia antes de alterar qualquer arquivo:

1. `CLAUDE.md` — convenções do projeto (pt-BR, centavos, `null` ≠ zero, regras de domínio que mais dão erro).
2. `docs/RESPONSABILIDADES.md` — dono de cada arquivo no trabalho em paralelo.
3. `docs/CONTINUIDADE.md` — regra obrigatória quando o trabalho vem do controlador `gsc-continuar`.
4. `docs/continuidade/REGISTRO.md` — plano e progresso da tarefa em andamento (quando existir).
5. Mexendo em tela ou estilo: `docs/REFORMULACAO_UIUX.md` (decisões de navegação e visual) e `DESIGN.md`. Cada arquivo de `src/styles/` tem dono; valores visuais só por variáveis de `src/styles/tokens.css`.

Validação: `npx tsc -b`, `npx vitest run`, `npx oxlint`. Não faça commit nem push.
Use apenas dados fictícios. Não copie credenciais para arquivos ou mensagens.
