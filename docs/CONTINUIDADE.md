# Continuidade entre executores (regra compartilhada)

Vale para todos os executores que trabalham neste projeto pelo controlador `gsc-continuar`:
Claude (Claude Code, assinatura), Codex (cliente oficial, conta ChatGPT), Grok Build (cliente
oficial, SuperGrok) e o perfil `gsc-gratuito` (Claude Code → OmniRoute → modelo gratuito do OpenRouter).

## Prioridade e trocas

1. Claude → 2. Codex → 3. Grok Build → 4. perfil gratuito.
- O Claude define o plano inicial. Os demais continuam esse plano, sem reescrevê-lo; podem
  acrescentar observações e dividir um passo em subpassos, registrando o motivo.
- A troca de executor só acontece por **franquia esgotada confirmada** ou por **bloqueio de cobrança**.
  Limite momentâneo (429), erro 5xx, falha de rede e timeout geram novas tentativas limitadas no mesmo
  executor, respeitando a espera informada pelo serviço. Falha de login pausa o trabalho (ação manual).
  Contexto cheio abre uma nova sessão no mesmo executor, com um passo menor.
- Quando a franquia do Claude renova, o controlador volta para ele na próxima pausa segura
  (entre turnos); um turno em andamento nunca é interrompido para isso.
- Se todas as opções estiverem esgotadas ou bloqueadas, o estado é salvo e o trabalho pausa.

## Como cada turno trabalha

1. Ler `docs/continuidade/REGISTRO.md` inteiro. Ele é a fonte da verdade sobre o progresso;
   a memória de outras sessões (Claude-Mem incluído) é só complemento.
2. Conferir o estado real com `git status`/`git diff` e lendo os arquivos citados. Divergência entre
   o registro e os arquivos é anotada antes de qualquer edição.
3. Executar **um** passo pendente do plano e rodar os testes pertinentes
   (`npx tsc -b`, `npx vitest run`, `npx oxlint`).
4. Atualizar o registro: passo marcado `[x]`, Decisões, Arquivos alterados, Testes, Pendências,
   Próxima ação e uma linha em Histórico de executores. Atualize durante o trabalho, não só no fim.
5. Terminar a resposta com uma linha `ESTADO: CONTINUAR`, `ESTADO: CONCLUIDO` ou
   `ESTADO: BLOQUEADO <motivo>`.

O controlador acrescenta a cada turno uma linha em "Linha do tempo (controlador)", com executor,
modelo, resultado e os arquivos alterados detectados pelo git. Se o executor não atualizar o
registro, o controlador grava uma entrada automática com o mínimo necessário para continuar.

## Exclusividade

- Apenas um executor altera arquivos por vez: há um único controlador por projeto (trava com PID)
  e os turnos são sequenciais.
- Enquanto o controlador estiver rodando, não edite os mesmos arquivos em outra sessão interativa.
- No modo de continuidade, o executor ativo pode editar qualquer arquivo exigido pelo plano. A divisão
  de `docs/RESPONSABILIDADES.md` continua valendo para o trabalho em paralelo; arquivos de um dono
  editados por outro executor ficam listados no registro para revisão do dono.

## Proibido em qualquer turno

Commit, push, reset; apagar arquivos fora do plano; instalar dependências; alterar configurações de
ferramentas; comprar créditos, ativar uso extra, recarga ou API paga; usar ou copiar dados reais de
clientes; copiar credenciais para arquivos ou mensagens.

## Etapa gratuita e dados

- O perfil gratuito só roda em tarefas marcadas como de dados fictícios (`--dados ficticios`, o padrão)
  e sem arquivos com cara de dados reais no projeto (exportações `gsc-backup-*.json`,
  `lancamentos-*.csv`, planilhas, pasta `dados-reais/`). Caso contrário, ele é bloqueado.
- O perfil é restrito ao modelo validado (`openrouter/nvidia/nemotron-3-ultra-550b-a55b:free`): a chave
  do OmniRoute só aceita esse modelo, e todas as vagas de modelo do Claude Code apontam para ele.
- A chave do OpenRouter precisa ter limite de crédito US$ 0; com outro valor, a etapa gratuita fica bloqueada.

## Comandos

```
gsc-continuar novo "objetivo"    |  novo --arquivo objetivo.txt  |  novo -   (stdin)
gsc-continuar status             |  parar  |  parar --agora  |  retomar
gsc-continuar verificar          (login, franquia e cobrança, sem gastar franquia)
gsc-continuar testar             (simulações)
```

O controlador fica em `C:\Users\vini_\.dash-gsc-tools\continuidade` (fora do OneDrive e do repositório).
