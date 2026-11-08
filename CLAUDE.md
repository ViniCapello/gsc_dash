# GSC Dashboard — guia rápido para o Claude

Objetivo: Etapa 1 demonstrativa do painel da GSC (CRM + finanças + imóveis + dívidas + metas), local, com dados fictícios. Fonte das regras: `GSC_Dashboard_Briefing_Claude.md`. Divisão de arquivos Claude × Codex: `docs/RESPONSABILIDADES.md` (cada arquivo tem um único dono).

## Comandos

- `npm run dev` → http://localhost:5173
- `npx tsc -b` (TypeScript 7 do projeto; valida o app inteiro)
- `npx tsc -p tsconfig.domain.json --noEmit` (só `src/domain` e `tests`; usado pelo Codex enquanto a UI está em edição)
- `npx vitest run`, `npx oxlint`, `npm run build`

## Convenções

- Interface em pt-BR; valores em reais, datas DD/MM/AAAA, fuso America/Sao_Paulo.
- Dinheiro em centavos inteiros (`Cents`); participações em pontos-base (`Bp`, 10000 = 100%); taxas em percentual.
- `null` = desconhecido/não informado; nunca vira zero. Cálculos devolvem `ok | parcial | nao_disponivel | nao_calculavel`.
- Telas não calculam indicadores: usam `src/domain/calc` e `src/crm`. Ações de edição são funções puras em `src/store/acoes.ts`.
- `LocalDate` 'AAAA-MM-DD', `MonthKey` 'AAAA-MM', `Instant` ISO com offset. Prazo só com data vence ao fim do dia local.
- TypeScript estrito com `erasableSyntaxOnly` e `verbatimModuleSyntax`: sem enums/namespaces; `import type`. `@types/react` 19.3 marca `FormEvent` como obsoleto: use `SubmitEvent`.
- Gráficos (skill dataviz): posições 1–2 da paleta de referência (`#2a78d6`, `#eb6834`), legenda para 2+ séries, tabela equivalente, projeções rotuladas com premissas, valores ocultos no modo apresentação.
- Visual (reformulação de 02/11/2026, `docs/REFORMULACAO_UIUX.md`): mundo "Cavaletes de cristal (MASP)"; contrato em `.impeccable/surfaces/src-app-tsx.md`, sistema em `DESIGN.md`. CSS dividido por dono em `src/styles/*.css` (o `src/styles.css` só importa, na ordem da cascata); todo valor visual vem de `src/styles/tokens.css` (sem hex solto, sem `style={{}}` fixo). Uma ação visível por linha + `MenuMais` (⋯); regra de cálculo no ⓘ (`ajuda` de `Kpi`/`CabecalhoPagina`), nunca em parágrafo na tela; uma pílula por linha; sem borda colorida lateral > 1 px.
- Navegação: 5 seções (Meu dia [Hoje · Tarefas · Agenda], Clientes, Funil, Carteira [Visão geral · Planejamento · Patrimônio], Financeiro da GSC); `/` abre Meu dia; Dados no pé da lateral; as URLs antigas continuam valendo.

## Regras que mais dão erro

- Cada registro entra uma vez: posição de investimento, imóvel compartilhado (família soma participações), dívida atribuída, aluguel/custos (derivados do `MovimentoImovel`, nunca copiados para `Lancamento`).
- Parcela de dívida = juros/encargos (despesa) + principal (amortização), ligados por `grupoPagamentoId`. Fatura paga gera despesas por categoria original, nunca uma despesa do total.
- Último contato = interação do tipo contato (por `ocorridoEm`) ou reunião realizada; notas internas, tarefas e eventos futuros/cancelados não contam.
- Reagendar altera o mesmo evento (histórico); séries têm uma ocorrência por mês (`${serieId}--${AAAA-MM}`), dia 31 ajustado ao último dia do mês.
- Excluir só pelo domínio: `analisarExclusao`/`excluirComDependencias` (`src/domain/exclusao.ts`) nas telas via `useExclusao` (`src/ui/blocos/Exclusao.tsx`), com Desfazer. Nunca `removerRegistro` direto numa tela: deixa referência quebrada e o backup deixa de restaurar.
- Mudou o esquema (`SCHEMA_VERSION`)? A migração vai em `src/domain/backup.ts` e `src/store/persistencia.ts` a aplica ao abrir; sem ela o navegador do usuário voltaria para a demonstração.
- Financeiro da GSC (`/financeiro`, `src/domain/calc/empresa.ts`): receita da consultoria = fee fixo **contratado** por mês (`ContratoFee`, mês inteiro sem rateio; não é recebimento) + comissões de cross-sell **recebidas** (`Comissao`; prevista não soma, cancelada nunca). O valor da comissão é a receita; volume do crédito/consórcio/câmbio nunca entra.
- Campo de valor sempre diz o período no rótulo (nesta data, por mês, por ano, total das parcelas, saldo na data-base). Movimento de imóvel tem `periodoReferencia` (mensal/anual/avulso); o regime continua de caixa.

## Continuidade entre executores

- `gsc-continuar novo "objetivo"` inicia o trabalho com troca automática Claude → Codex → Grok Build → perfil `gsc-gratuito` quando a franquia esgota; `status`, `parar`, `retomar`, `verificar`.
- Regra obrigatória: `docs/CONTINUIDADE.md`. Plano e progresso: `docs/continuidade/REGISTRO.md` (o Claude define o plano; os demais continuam). Instruções para Codex/Grok: `AGENTS.md`.

## Ambiente (Windows)

- TypeScript 7 não traz `tsserver.js`: o LSP usa o plugin local `typescript6-lsp` (TypeScript 6.0.3 à parte); valide sempre com `npx tsc -b`.
- Codex via plugin precisa de `[windows] sandbox = "unelevated"` em `~/.codex/config.toml`; no sandbox, Vitest roda com `--configLoader native --pool threads`.

## Task Observer (skill `task-observer`, instalada em `.claude/skills/task-observer`)

Bloco de ativação copiado de `references/environments.md` (v3.8.1), com os caminhos preenchidos. Mantenha o texto do bloco igual ao modelo; para atualizar, compare com o `environments.md` da versão nova.

(task-observer activation block — template of v3.8.1)
Before the first tool call of any session — and before writing or
proposing a plan, not merely before executing one — invoke the
task-observer skill AND execute its Session Start Protocol (storage
check, frontmatter scan, review trigger). Loading the skill and running
the protocol are separate steps; a session that loads the file and stops
has activated nothing. Any turn that will involve a tool call counts; do
not classify the session as "too simple" from its opening message.
A step you did not run is reported before the answer, in one line — never
after it, where it reads as a suggestion. If the skill does not resolve on
this turn, say which probe told you so (the skill listing, or the skill
directory on disk), re-check the listing on every later turn that makes a
tool call, and run the protocol the first time it resolves — a "not
installed" verdict holds for one turn.

Select skills on the DECISION the request is about, not on the artefact it
arrived as. Name what the user is deciding, then match the installed skill
descriptions against that — a request handed over as a file to review
still needs the skill whose description names its subject.

After completing each task, list the observation records written this
session in the same turn and report a one-line summary from that listing
(ids and titles, or "none logged and why") — never from memory of
writing them. This is the activation backstop: it forces a look at the log,
so a session that silently skipped the protocol is discovered at the
first task boundary instead of never.

Loading a skill is not complete until you have queried the observation
log for OPEN observations naming it and read their bodies:
  find "C:/Users/vini_/.dash-gsc-tools/task-observer/skill-observations/observation-log" -maxdepth 1 \
    -name '*.md' -exec grep -l -E "^(skill|target_file):.*<skill-name>" {} +
(<skill-name> is the bare name: drop a plugin: prefix, up to the last
colon. A qualified pattern misses every entry filed under the bare name
and reports a clean zero; the bare one matches both spellings. For an
agent definition or instructions file it is the file name, which the
target_file: field carries by any path.)
(Use find, not a bare *.md glob: under zsh an unmatched glob aborts the
whole block, and on an empty log it is unmatched in every session.)
Apply their insights to the current work — meaning: let them change what
you do in THIS task. Editing the skill file, or writing the rule into any
other file a later session reads, is acting on the observation and waits
for the review. See "Log, don't act" in SKILL.md: the test is whether the
action leaves a durable change outside the observation log. Run this at every skill load, however many skills load
in one session. The session-start scan does not cover it: that is a
frontmatter sweep over every observation at session start, this is a
body-level lookup for one skill at the moment its rules are applied.

The converse holds too: the grep, and any checkpoint line recording the
load, run only in the same batch as the Skill invocation, and take the
skill name from a load that has actually happened — never from a list of
skills you built to load. A checkpoint line written without the load is a
false record. Before writing to any file a skill reads at run time (a
state file), load that skill: a state file that describes itself is not a
substitute for the skill that owns it.

Where scripts run, the lookup and its checkpoint line are one command:
  bash "C:/Users/vini_/OneDrive/Documentos/DASH GSC/.claude/skills/task-observer/scripts/skill-load.sh" "C:/Users/vini_/.dash-gsc-tools/task-observer" <skill-name>
The Skill invocation and that call are ONE batch — emit them together,
one call per skill loaded, never the call in a later batch. On a first
run the log does not exist yet (step 1 creates it): the call says so and
exits 0 with no checkpoint line; re-run it once per skill loaded in that
batch after the Workspace creation command.

The task-observer workspace for this project is:
  C:/Users/vini_/.dash-gsc-tools/task-observer
It does not exist until the first session creates it: a failed probe whose
parent resolves and is writable is a first run — run Workspace creation,
then re-run the lookup above once per skill loaded in that batch (on the
first batch it finds no log and writes no checkpoint line; that is expected).
Every path the skill uses derives from that root and nothing else:
  C:/Users/vini_/.dash-gsc-tools/task-observer/skill-observations/observation-log/   (the log)
  C:/Users/vini_/.dash-gsc-tools/task-observer/skill-observations/cross-cutting-principles.md
  C:/Users/vini_/.dash-gsc-tools/task-observer/skill-updates/                        (staging root)
  C:/Users/vini_/.dash-gsc-tools/task-observer/skill-updates/PENDING.md              (staging manifest)
Never resolve any of them from the current working
directory — a cwd inside an ephemeral checkout (a git worktree, a temporary
clone) is torn down and takes the log with it. Never place the workspace
inside a skills-discovery directory or any path linked into one. If this
environment mints a separate project identity per checkout, or more than
one agent works this project, the pinned path above is the single shared
location; do not derive one per session, tool or project.

The user's repositories live under:
  C:/Users/vini_/OneDrive/Documentos
(the root the sibling check sweeps before declaring a skill absent;
observation-log.md, "Skill families and the sibling check").

A subagent dispatched by a session that already runs this protocol does
not run it again and does not write to the log. The controller observes,
because only it sees the whole task and its review; a subagent that
notices something worth logging says so in its final report, and the
controller writes it, running the id snippet per write. A start-up rule
in a project file reaches every agent whose working folder is inside the
project — a subagent, or a session started there. When this session starts
another session (not a subagent), pass it a working folder inside the
project, or the workspace root, so the block is in context from its first
turn; a folder named only in the brief does not load it.
Before briefing a delegate under an agent definition or instructions
file, run the lookup for that file's name; its open entries shape the
brief.

A run of this block that cannot write here or get an approval answered —
a child run with no protocol-running caller, a job with a narrow tool
allowlist, a scheduled task in default permission mode — skips the write
steps, never stalls on them, and ends its final message with a
`## Task-observer notes` section (environments.md, "Sessions whose
output channel is owned by a caller"). Such runs write their output to:
  none

An observation file comes into being only through
  bash "C:/Users/vini_/OneDrive/Documentos/DASH GSC/.claude/skills/task-observer/scripts/new-observation.sh" <slug> "C:/Users/vini_/.dash-gsc-tools/task-observer"
which prints the path to write into. Never by copying another file's
header or counting a listing — including on the turn after a
compaction, when the skill body is out of context.

Regras locais deste projeto (definidas na instalação, 01/11/2026):

- Alterações de skills são sempre propostas para revisão do usuário. Prepare-as somente em `C:/Users/vini_/.dash-gsc-tools/task-observer/skill-updates/` (com `PENDING.md`) e mostre um resumo no chat. Sem aprovação explícita do usuário para aquela mudança, nunca edite `.claude/skills/**` nem `~/.claude/skills/**` e nunca instale uma atualização preparada.
- A área de trabalho fica fora do OneDrive e do repositório de propósito. Não crie `skill-observations/` nem `skill-updates/` dentro do projeto.
- Rode os scripts da skill pela ferramenta Bash (Git Bash). No PowerShell não há `bash` no PATH: use `& "C:\Program Files\Git\bin\bash.exe" ...`. Grave observações com `new-observation.sh` ou com a ferramenta de edição, nunca com `Set-Content`/`Out-File` do PowerShell 5.1, que acrescenta BOM.
- A revisão semanal é manual: não há agendador configurado.
