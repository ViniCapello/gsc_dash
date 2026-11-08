# GSC — Painel de clientes, CRM e planejamento financeiro (Etapa 1, demonstração)

Aplicativo local para acompanhar a vida financeira de cada cliente ou família, conduzir reuniões e registrar o plano de ação: CRM (cadastro, conversas, tarefas, agenda e funil), fluxo de caixa, orçamento, cartões, patrimônio, imóveis, dívidas, metas, cenários e simuladores.

**Esta é uma demonstração com dados fictícios** (“Cliente Exemplo 01” a “04”, dois potenciais clientes e responsáveis demonstrativos). Não use dados reais nesta versão.

## Como abrir no Windows

1. Instale o [Node.js](https://nodejs.org/) (versão 22.22 ou mais recente), se ainda não tiver.
2. Abra a pasta do projeto no Explorador de Arquivos, clique na barra de endereço, digite `powershell` e tecle Enter.
3. Na primeira vez, instale as dependências:

   ```powershell
   npm install
   ```

4. Inicie o aplicativo:

   ```powershell
   npm run dev
   ```

5. Abra no navegador: **http://localhost:5173**
6. Para parar, volte ao PowerShell e tecle `Ctrl + C`. Para abrir de novo, repita os passos 2, 4 e 5.

## Como navegar

- O painel abre em **Meu dia**: o que vence hoje, reuniões e quem está sem contato. As abas **Tarefas** e **Agenda** ficam na mesma seção.
- **Clientes** lista os cadastros; clicar abre a ficha (Resumo · Finanças · Relacionamento).
- **Funil** mostra as oportunidades por etapa. **Carteira** reúne os números de todos os clientes (Visão geral, Planejamento, Patrimônio). **Financeiro da GSC** é a receita da consultoria.
- No topo: busca de cliente (**Ctrl+K**), **+ Novo** (tarefa, conversa, compromisso, oportunidade, cadastro) e o **modo apresentação** (ícone de olho), que oculta valores para mostrar a tela ao cliente.
- O ⓘ ao lado de um número mostra como ele é calculado, a data-base e a procedência. Ações menos usadas de cada linha ficam no menu **⋯**.
- **Dados e backup** fica no pé da lateral.

## Outros comandos

| Comando | Para que serve |
| --- | --- |
| `npm test` | Roda os testes automatizados (cálculos, importação, backup e regras do CRM) |
| `npm run typecheck` | Confere os tipos do projeto inteiro (TypeScript do próprio projeto) |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Abre a versão de produção gerada pelo build |
| `npm run lint` | Verificação de estilo de código (oxlint) |

## Onde ficam os dados

- Os dados ficam **somente no navegador** em que o painel foi aberto (armazenamento local). Não há sincronização entre computadores ou navegadores.
- **Limpar os dados do navegador apaga o conteúdo.** Use **Dados e backup** (no pé da lateral) **→ Baixar backup** para guardar um arquivo JSON e **Restaurar de um arquivo** para recuperar. A restauração mostra o impacto antes de substituir os dados.
- **Recarregar dados de demonstração** recria a base fictícia com datas a partir de hoje.
- O modo de apresentação (oculta valores em reais) fica salvo como preferência deste navegador.
- Ao abrir uma versão nova do painel, dados salvos num formato anterior são **migrados**, sem perder nada; uma cópia do formato antigo fica guardada no próprio navegador.

## Corrigir ou excluir o que foi cadastrado

- Todo registro digitado tem **Editar** (ou Alterar/Corrigir) e **Excluir**: lançamentos, orçamento, compras no cartão, categorias sem uso, posições de investimento e seus valores por data, bens, fotografias mensais, imóveis, participações, avaliações, aluguéis e custos, dívidas, propostas, plano, diagnóstico, metas, reservas de saldo, cenários, revisões e, no CRM, conversas, tarefas, compromissos, séries, oportunidades e o próprio cadastro do cliente.
- Antes de excluir, o painel mostra o que vai junto (ex.: as avaliações e os custos de um imóvel) e o que continua salvo só sem o vínculo (ex.: pagamentos já feitos de uma dívida). Quando a exclusão deixaria os dados inconsistentes, ela é bloqueada com a orientação do que fazer (ex.: desfazer o pagamento da fatura antes de excluir a compra).
- Depois de excluir, um aviso na parte de baixo da tela oferece **Desfazer** até a próxima alteração.
- Faturas pagas por engano têm **Desfazer pagamento**. Cadastro de cliente: prefira **Arquivar**, que preserva o histórico.

## Financeiro da GSC

Menu **Financeiro da GSC**: a receita da própria consultoria, separada das finanças dos clientes.

- **Contratos de fee**: fee fixo por mês com cada cliente, com início e fim. O fee conta no mês inteiro em que o contrato vigora (sem rateio por dias). É valor **contratado**, não confirmação de recebimento.
- **Comissões de cross-sell** (crédito, consórcio, seguro, câmbio, outro): o valor é só a comissão da GSC, nunca o valor do crédito, da carta ou do câmbio. Situação prevista, recebida ou cancelada; só as recebidas somam na receita, e as canceladas não somam em nada.
- Mostra fee contratado do mês, fee médio, comissões no mês e no ano, comissões previstas, receita do mês, gráfico de 12 meses (fee × comissões), comissões por produto e fee por cliente.
- Excluir um cliente apaga os contratos de fee e as comissões dele; arquive o cliente para preservar o histórico da receita.

## Mensal, anual ou pagamento único

Cada campo de valor diz o que representa: valor pago numa data, por mês, por ano, total de todas as parcelas ou saldo numa data-base. Em aluguéis e custos de imóveis (IPTU, seguro, condomínio…) é preciso marcar se o valor corresponde **a um mês**, **a um ano inteiro** ou **a um pagamento avulso**. O valor entra no mês em que foi pago (regime de caixa); para valores anuais o painel mostra quanto equivalem por mês.

## Importação CSV

Em **Dados e backup** (no pé da lateral) há, para cada tipo, as colunas, os valores aceitos e um CSV de exemplo para baixar. Regras gerais: UTF-8, separador `;`, datas `AAAA-MM-DD`, valores sem separador de milhar e com vírgula decimal (`1234,56`), telefone como texto. A prévia mostra o que será aceito, atualizado, ignorado (já existente) ou rejeitado, linha a linha; nada é gravado antes da confirmação, e reimportar o mesmo arquivo não duplica registros.

Tipos: cadastro do CRM, fluxo de caixa, posições de investimento, imóveis (com avaliação), participações em imóveis e dívidas.

## Limites desta versão demonstrativa

- Sem login e sem controle de acesso: os responsáveis são fictícios (“Atuando como” só muda o autor demonstrativo). Permissões reais ficam para a Etapa 2.
- Sem conexão com bancos, corretoras, agendas externas, e-mail ou WhatsApp. O histórico de conversas é digitado ou colado pelo consultor.
- Lembretes aparecem só com o painel aberto: não há alertas em segundo plano, convites nem mensagens enviadas.
- Valores em reais. Não há cotações, CDI, IPCA ou rentabilidade automática; a rentabilidade aparece como “histórico insuficiente”.
- O simulador de dívidas assume dívida prefixada, taxa mensal constante e pagamentos no fim do mês; contratos indexados exigem cronograma informado.
- Impostos não são calculados automaticamente. Avaliações de imóveis são informadas e datadas; não há valorização automática.
- Identidade visual: cores tiradas do logotipo da GSC (`LOGO GSC.jpeg`), em variáveis no início de `src/styles.css`. As versões do logotipo usadas no painel (`src/assets/logo-gsc-metal.png`, `logo-gsc-bronze.png`, `marca-gsc-bronze.png` e `public/favicon.png`) são recortes da arte original sobre fundo transparente, gerados por `C:\Users\vini_\.dash-gsc-tools\logo\gerar_logo.py`.

## Onde está cada parte

| Caminho | Conteúdo |
| --- | --- |
| `GSC_Dashboard_Briefing_Claude.md` | Briefing do produto (fonte das regras) |
| `src/domain/` | Modelo de dados, dinheiro em centavos, datas, dados demonstrativos, cálculos (`calc/`), CSV (`csv/`) e backup |
| `src/crm/` | Regras do CRM: último contato, próxima ação, vencimentos, séries mensais, sobreposição de agenda, duplicatas, linha do tempo |
| `src/store/` | Estado do aplicativo, gravação no navegador e ações de edição |
| `src/ui/` | Componentes visuais, formulários, gráficos, formatação e rótulos |
| `src/pages/` | Telas (visão geral, Meu dia, clientes, ficha do cliente, tarefas, agenda, funil, planejamento, patrimônio, dados, impressão) |
| `tests/` | Testes automatizados (Vitest) |
| `docs/RESPONSABILIDADES.md` | Divisão de arquivos entre Claude, Codex e as delegações ao Grok Build |

As regras dos números estão no briefing (“Regras dos números”) e as decisões de implementação em `src/domain/calc/README.md`.
