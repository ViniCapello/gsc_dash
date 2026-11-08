# CSV e backup

A API pública está em `src/domain/index.ts`. `previaImportacao` não altera o banco;
`aplicarPrevia` devolve uma cópia e aplica apenas linhas novas ou atualizadas.
Erros de cabeçalho ou de sintaxe impedem a importação de todo o arquivo.
Linhas rejeitadas ficam visíveis com número físico da linha inicial e mensagem.

- UTF-8, BOM opcional, `;`, LF ou CRLF, aspas duplas com escape `""`.
- Datas civis reais `AAAA-MM-DD`; dinheiro em reais com vírgula, até duas casas,
  sem milhares; percentuais com vírgula, sem `%`. Telefone permanece texto.
- `CABECALHOS` contém a ordem exata. `VALORES_ACEITOS` documenta cada coluna.
  Enums aceitam chaves ou rótulos com espaços, sem distinguir acentos ou caixa.
  `em_implantacao` é convertido para o status de domínio `implantacao`.
- IDs ausentes usam dois hashes de 32 bits dos campos da linha, sem relógio ou
  aleatoriedade. A linha idêntica conserva o ID em outra importação. Alterar uma
  linha sem ID gera outra identidade; use IDs explícitos para atualizações.
  Posições usam `(posicaoId, dataBase)`; avaliações usam `(imovelId, data)`;
  participações usam `(imovelId, clienteId)`. Chaves repetidas com valores
  divergentes no mesmo arquivo são rejeitadas, sem escolher silenciosamente uma.
- Comparação ignora metadados de origem, timestamps e histórico de status.
  Campos fora do CSV são preservados nas atualizações. A origem dos registros
  importados é `importacao_csv`; os timestamps de gravação usam o contexto.
- Categorias vazias são `null`; categorias preenchidas exigem ID ou nome válido.
  Nomes são comparados sem acentos ou distinção de caixa.
- Participações validam o total final por imóvel, permitindo transferências no
  mesmo arquivo. Todas as linhas do imóvel são rejeitadas se o total exceder 100%.
- Vencimento de dívida aceita dia 1–31 ou data válida, da qual extrai o dia.
  Dia 31 permanece 31; o cálculo do calendário cabe ao consumidor do contrato.
  Campo vazio é `null`. Taxa/CET vazios e encargos de novas dívidas são desconhecidos;
  encargos informados anteriormente são preservados.
- Exportação de lançamentos preserva somente as colunas do formato CSV. Não inclui
  receitas imobiliárias derivadas nem exporta os vínculos e metadados ausentes
  desse formato. Para preservar o banco completo, use backup JSON.

Backups validam a estrutura v1 inteira, inclusive objetos e uniões aninhadas,
coleções obrigatórias, IDs únicos e referências. `migrarBanco` clona os dados e
executa uma etapa por versão; atualmente só v1 é conhecida, sem migração legada
inventada. Versões futuras são rejeitadas. Ao mudar `types.ts`, atualizar também
o esquema estrutural em `backup.ts`. `impactoRestauracao` lista todas as coleções
para a tela de confirmação; ler o backup não substitui o estado da aplicação.
