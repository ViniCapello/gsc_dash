# Proposta de melhorias do painel — reunião Claude, Codex e Grok

02/11/2026. Situação: **proposta**. Nada foi implementado; cada lote começa só com a sua aprovação.

**Atualização (02/11/2026):** o dono decidiu que o Lote 1 é só visual (telas limpas e fáceis), que a marca configurável fica para depois e que as funções novas vêm em seguida. O trabalho foi pausado antes de qualquer mudança de tela. A pesquisa de referências e a direção visual estão em `docs/PESQUISA_VISUAL.md`.

## Resumo

O painel calcula certo e a lateral já tem a cara da GSC. Para virar o sistema do escritório e, depois, um produto vendável, faltam três coisas:

1. **Telas mais leves:** menos texto fixo, três destaques por tela, listas sem códigos internos, funil e agenda que cabem na tela, datas sempre em português.
2. **Funções para o dia da reunião:** preparar a reunião a partir da agenda, apresentar ao cliente em tela cheia e entregar um relatório de uma página com a marca.
3. **Base para o white label:** marca configurável logo em seguida; depois, servidor com login, permissões e LGPD (Etapa 2).

## Como a reunião foi feita

- Os três receberam o mesmo material: briefing, código e 18 capturas de tela.
- **Rodada 1:** cada IA propôs sozinha. O Claude fechou a lista dele antes de ler as outras. Focos: Claude, simplicidade de uso; Codex, técnica e white label; Grok, visual, funções e mercado.
- **Rodada 2:** cada IA criticou a lista consolidada e as respostas das outras. As divergências estão no fim deste documento.
- **Conferências do Claude:**
  - Os campos de data seguem o idioma do navegador, não o da página. Este computador está em inglês, por isso os formulários mostram "November 2026" e mm/dd/aaaa. Com o navegador em português, aparece "novembro de 2026".
  - Dos produtos citados pelo Grok, só os confirmados entram aqui (ver "Mercado").

## Lote 1 — o escritório primeiro (cerca de uma semana, sem servidor)

**Dia 0, preparação curta:** guardar a versão atual no git (com o seu OK), pôr `settings.local.json` no `.gitignore`, apagar o `codex_probe.txt` que sobrou e criar um comando único que roda todas as verificações (`npm run verificar`).

| # | O que muda | Onde aparece |
|---|---|---|
| 1 | **Abrir em Meu dia**, a página de trabalho. A Visão geral continua no menu, e os links diretos continuam valendo | entrada |
| 2 | **Explicações recolhidas:** o parágrafo de regra vira uma linha e um ⓘ "Como este número é lido". Os avisos de dado parcial ou de datas-base diferentes continuam à vista | todas as telas |
| 3 | **Três destaques por tela:** na ficha, patrimônio líquido, saldo do mês e próxima ação. No Financeiro, a receita do mês (fee contratado + comissões recebidas) sobe para a primeira linha | ficha, Financeiro |
| 4 | **Listas limpas:** tarefas em lista compacta com "Concluir" à vista e as outras ações num menu "⋯"; códigos internos (`lan_03_…`) só no detalhe; sem "(demonstração)" ao lado de cada nome | Meu dia, Finanças, Clientes |
| 5 | **Funil e agenda que cabem:** colunas com rolagem visível, Ganho e Perdido recolhidos, dias parado no estágio; na agenda, títulos em duas linhas e o dia de hoje em destaque | Funil, Agenda |
| 6 | **Datas em português em qualquer navegador:** campo próprio DD/MM/AAAA e mês por extenso, com validação de calendário e uso pelo teclado. O formato gravado não muda (`AAAA-MM-DD` e `AAAA-MM`) | todos os formulários |

Os três concordam com os itens 1 a 4. O 5 e o 6 entraram por proposta do Grok; o Codex concordou em corrigir largura e leitura do funil nesta semana. O Claude conferiu o problema das datas neste computador.

## Lote 1b — celular, acabamento e marca (semana seguinte)

- **Celular de uma linha:** marca, título e menu. "Atuando como" vai para o menu; o aviso de demonstração e o modo apresentação ficam a um toque.
- **Acabamento:** ícones na lateral (SVG próprio, um por grupo, sem pacote novo), números alinhados nas tabelas, eixos dos gráficos em valores redondos (hoje aparecem 950 / 1,9 mil / 2,9 mil) e a segunda cor dos gráficos em cobre `#c0712f`, que passou nos seis testes de cor junto com o azul atual (validar de novo sobre o fundo do cartão).
- **Marca local:** nome, logo e três cores do escritório numa tela de configuração. "Financeiro da GSC" vira "Financeiro do escritório", e o arquivo de backup passa a levar o nome do escritório. A marca é gravada na base, com migração de esquema, e vai junto no backup. O aviso de demonstração continua. Favicon e gravação no servidor ficam para a Etapa 2.
- **Teste de ponta a ponta** das telas principais, guardado no projeto.

Se você for mostrar o painel a outro escritório antes disso, a marca local sobe para o Lote 1. O Codex e o Grok concordam nesse ponto.

## Lote 2 — funções do dia a dia (2 a 3 semanas, ainda sem servidor)

- **Preparar a reunião:** no compromisso da agenda aparecem o último contato, as tarefas abertas e quão recentes estão os dados do cliente. A frase "o que mudou desde o último contato" vem depois, e só onde houver bases comparáveis.
- **Modo reunião:** tela cheia para apresentar situação, dívidas, metas, plano e próximos passos; sem notas internas; respeita "ocultar valores".
- **Relatório de uma página** com a marca, com as seções que o consultor escolher.
- **Receita do escritório:** contratos de fee que vencem em 60 dias (o cálculo atual já permite); controle de recebimento do fee (pago, parcial, pendente) como registro novo, com outro nome, separado da receita contratada.
- **Cross-sell sem pressão:** na ficha, crédito, consórcio, seguro e câmbio como "não conversado", "conversado", "sem interesse" ou "não se aplica". Nada é obrigatório, e registrar a conversa não cria oportunidade. A comissão prevista só aparece quando o consultor lança.
- **Pendências de informação:** o indicador sem dado mostra o que falta e oferece "Criar tarefa"; o mesmo vale no preparo da reunião. O Meu dia continua sendo a única fila de tarefas.
- **Ficha pelo foco:** a ficha abre na aba do foco do atendimento. "Começar plano de dívidas" aplica o modelo de tarefas mostrando a prévia, sem duplicar.
- **Revisões do mês:** filtro na lista de Clientes ("no prazo" ou "passou da periodicidade"), com o fee vigente ao lado.
- **Atalhos sem integração:** "Abrir no WhatsApp", só com o telefone e sem texto da ficha, e "Baixar .ics" do compromisso. O painel não envia nada. Os três concordam que isso respeita a regra da Etapa 1; se você discordar, sai da lista.
- **Primeiro acesso de um escritório novo:** marca local, importar clientes e apagar a demonstração. Equipe com usuário e senha fica para a Etapa 2.
- **Talvez depois:** paleta de comandos (Ctrl+K). A busca do topo já abre o cliente.

## Etapa 2 — dados reais e white label de verdade

**Recomendação do Codex, com o Claude de acordo:** Supabase (banco Postgres, login e regras de acesso por linha). Cada registro fica ligado ao seu escritório (`escritorio_id`), inclusive nas referências entre registros.

- **Alternativas avaliadas:** backend próprio (mais controle, mais manutenção) e um servidor por escritório (isolamento, mas cada atualização e cada backup multiplicados).
- **Os cálculos ficam como estão.** Muda só a camada que grava os dados: hoje ela grava a base inteira no navegador; passa a gravar registro a registro. Quando duas pessoas editam o mesmo registro, o painel avisa; nunca vale "a última gravação vence".
- **Segurança entra junto, não depois:** login com dois fatores, papéis (sócio, consultor, assistente) separados do "responsável comercial", trilha de auditoria e backup automático com restauração testada.
- **LGPD também é documento do escritório:** o contrato de operador com cada escritório, o atendimento aos direitos do titular e o plano de resposta a incidentes são textos seus, com apoio jurídico. O painel dá as ferramentas (exportar e apagar os dados de uma pessoa, registro de acessos).
- **Primeiros passos pequenos:**
  - uma tabela de quem vê o quê, com cenários fictícios de acesso permitido e negado;
  - uma operação passando por um repositório local, como ensaio da troca;
  - um ensaio de restauração do backup atual, com o passo a passo escrito.
- **Etapa 3, opcional:** IA que transforma a anotação da reunião em rascunho de resumo e tarefas, sempre revisado. Antes, o passo sem IA: marcar uma linha da anotação e criar a tarefa com aquele texto.

## Divergências e como ficaram

| Tema | Rodada 1 | Rodada 2 |
|---|---|---|
| Ícones | Claude: pacote lucide-react. Grok: SVG próprio | SVG próprio; Codex e Claude concordam |
| Cores dos gráficos | Claude: segunda cor em cobre. Grok: manter | cobre, revalidado sobre o fundo do cartão; Codex e Grok aceitam |
| Funil arrastável e grade de horas na agenda | Claude: sim | não agora: o select já move o estágio, e a grade aumentaria o vazio da semana |
| WhatsApp e .ics | Grok: não na Etapa 1 | entram; o Grok recuou, porque link e arquivo não enviam nada |
| Ordem | Codex: versionamento e CI primeiro | Dia 0 curto e logo o salto visual; CI quando houver repositório remoto |
| Marca local | Codex: Lote 1 | Grok: semana seguinte, porque o escritório vem antes da venda. **Você decide** (pergunta 2) |

## O que não fazer

- Usar dados reais na versão atual: ela grava só no navegador e não tem login.
- Login ou permissão de mentira.
- Uma cópia do código por escritório.
- Nota, score, semáforo ou "produto em falta" para cliente.
- Monte Carlo, CDI/IPCA automáticos, rentabilidade ou "probabilidade de sucesso".
- Envio automático de mensagens ou convites. Open Finance e portal do cliente ficam para a Etapa 3.
- Modo escuro e animações decorativas agora. Trocar o visual por um kit pronto.

## Mercado

Citados pelo Grok e conferidos pelo Claude:

- **Wealthbox (EUA):** CRM para assessores; o dia começa nas atividades e na preparação da reunião.
- **RightCapital e Asset-Map (EUA):** a conversa com o cliente cabe numa página visual, com as premissas à vista.
- **Rufy (Brasil):** plataforma por assinatura para assessores, consultores e gestores de patrimônio. É concorrente direta do white label.

Não confirmados na busca: PlanFi, "Atlas" e "Wealth Plan". Também apareceram como plataformas para planejadores no Brasil, e vale olhar: DashPlan (GFAI) e Vista.

## Perguntas para você

1. Aprova o Lote 1? Posso guardar a versão atual no git, numa branch nova e só neste computador?
2. Vai mostrar o painel a outro escritório nas próximas semanas? Se sim, a marca local sobe para o Lote 1.
3. Depois dos lotes 1 e 1b, o que vem antes: as funções do Lote 2 ou os dados reais da Etapa 2?
4. Quem compraria o white label, e como: assinatura na nuvem ou instalado no servidor do escritório? O seu cliente final vai acessar o painel algum dia?
5. A reunião com o cliente acontece nesta tela ou num PDF de uma página? O cross-sell aparece na ficha ou só no Financeiro?
6. Quais três rotinas precisam funcionar primeiro para o painel comandar o escritório?
