import { useState } from 'react'
import {
  CABECALHOS,
  VALORES_ACEITOS,
  agoraInstante,
  aplicarPrevia,
  csvExemplo,
  exportarBackup,
  exportarLancamentosCsv,
  impactoRestauracao,
  lerBackup,
  mesDe,
  periodoDosMeses,
  previaImportacao,
  somarMesesChave,
  validarIntegridade,
  type GscDatabase,
  type Previa,
  type StatusLinha,
  type TipoImportacao,
} from '../domain'
import { novaDemonstracao, useAgora, useDb, useStore } from '../store'
import { Aviso, CabecalhoPagina, Campo, Cartao, Etiqueta, Modal, useConfirmacao } from '../ui/componentes'
import { baixarArquivo, lerArquivoTexto } from '../ui/arquivos'
import { clientesAtivosNaLista } from '../ui/consultas'
import { formatarDataHora, plural } from '../ui/formato'
import { definirParametro, useRota } from '../ui/rotas'

const TIPOS: Record<TipoImportacao, string> = {
  clientes: 'Cadastro do CRM (clientes e potenciais)',
  lancamentos: 'Fluxo de caixa (lançamentos)',
  posicoes: 'Posições de investimento',
  imoveis: 'Imóveis e avaliações',
  participacoes: 'Participações em imóveis',
  dividas: 'Dívidas',
}

const STATUS: Record<StatusLinha, { rotulo: string; tom: 'positivo' | 'primaria' | 'contorno' | 'negativo' }> = {
  novo: { rotulo: 'Novo', tom: 'positivo' },
  atualizar: { rotulo: 'Atualizar', tom: 'primaria' },
  identico: { rotulo: 'Já existe (ignorado)', tom: 'contorno' },
  rejeitado: { rotulo: 'Rejeitado', tom: 'negativo' },
}

const NOMES_COLECAO: Record<string, string> = {
  responsaveis: 'Responsáveis', familias: 'Famílias', clientes: 'Cadastros', contatos: 'Contatos relacionados', diagnosticos: 'Diagnósticos',
  categorias: 'Categorias', lancamentos: 'Lançamentos', orcamento: 'Itens de orçamento', cartoes: 'Cartões', comprasCartao: 'Compras no cartão', faturas: 'Faturas',
  ativos: 'Bens e contas', posicoes: 'Posições (com histórico)', fotografias: 'Fotografias mensais', imoveis: 'Imóveis', participacoesImovel: 'Participações',
  avaliacoesImovel: 'Avaliações', contratosLocacao: 'Contratos de locação', vacancias: 'Vacâncias', movimentosImovel: 'Movimentos de imóveis', dividas: 'Dívidas',
  propostasRenegociacao: 'Propostas de renegociação', planosDivida: 'Planos de dívida', metas: 'Metas', alocacoesMeta: 'Alocações', cenarios: 'Cenários',
  revisoesMensais: 'Revisões mensais', interacoes: 'Conversas e notas', tarefas: 'Tarefas', modelosTarefa: 'Modelos de tarefa', aplicacoesModelo: 'Aplicações de modelo',
  eventos: 'Eventos da agenda', series: 'Séries recorrentes', oportunidades: 'Oportunidades',
}

export default function Dados() {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const rota = useRota()
  const { confirmar, elemento: dialogo } = useConfirmacao()
  const tipoParam = rota.params.get('tipo') as TipoImportacao | null
  const tipo: TipoImportacao = tipoParam && tipoParam in TIPOS ? tipoParam : 'clientes'
  const [texto, setTexto] = useState('')
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null)
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [resultado, setResultado] = useState<string | null>(null)
  const [restauracao, setRestauracao] = useState<{ db: GscDatabase; avisos: string[]; integridade: string[] } | null>(null)
  const [errosBackup, setErrosBackup] = useState<string[]>([])
  const mesAtual = mesDe(agora.slice(0, 10))
  const [exportCliente, setExportCliente] = useState('')
  const [exportDe, setExportDe] = useState(somarMesesChave(mesAtual, -5))
  const [exportAte, setExportAte] = useState(mesAtual)

  function verPrevia() {
    setResultado(null)
    setPrevia(previaImportacao(db, tipo, texto, { agora: agoraInstante(), autorId: db.config.usuarioAtualId }))
  }

  function confirmarImportacao() {
    if (!previa) return
    let aplicadas = 0
    store.executar((b, ctx) => {
      const r = aplicarPrevia(b, previa, ctx)
      aplicadas = r.aplicadas
      return r.db
    })
    setResultado(`${plural(aplicadas, 'linha aplicada', 'linhas aplicadas')}. Linhas idênticas e rejeitadas não foram gravadas.`)
    setPrevia(null)
  }

  async function lerArquivoCsv(arquivo: File | undefined) {
    if (!arquivo) return
    setNomeArquivo(arquivo.name)
    setTexto(await lerArquivoTexto(arquivo))
    setPrevia(null)
    setResultado(null)
  }

  async function lerArquivoBackup(arquivo: File | undefined) {
    setErrosBackup([])
    setRestauracao(null)
    if (!arquivo) return
    const r = lerBackup(await lerArquivoTexto(arquivo))
    if (!r.ok) return setErrosBackup(r.erros)
    setRestauracao({ db: r.db, avisos: r.avisos, integridade: validarIntegridade(r.db) })
  }

  const aceitas = previa ? previa.contagem.novo + previa.contagem.atualizar : 0
  const exportIds = exportCliente ? [exportCliente] : db.clientes.map((c) => c.id)

  return (
    <>
      <CabecalhoPagina
        titulo="Dados e backup"
        contexto="Os dados ficam só neste navegador. Faça backup em JSON com frequência."
        ajuda="Não há sincronização entre computadores, e limpar os dados do navegador apaga o conteúdo. O backup em JSON guarda tudo e pode ser restaurado aqui mesmo; a importação CSV só grava depois da confirmação."
      />

      <Cartao titulo="Importar CSV" subtitulo="UTF-8, separador ponto e vírgula, datas AAAA-MM-DD, valores sem separador de milhar e com vírgula decimal. Nada é gravado antes da confirmação.">
        <div className="filtros">
          <Campo rotulo="Tipo de arquivo">
            <select
              value={tipo}
              onChange={(e) => {
                definirParametro(rota, 'tipo', e.target.value)
                setPrevia(null)
                setResultado(null)
              }}
            >
              {Object.entries(TIPOS).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
          <button type="button" className="botao" onClick={() => baixarArquivo(`exemplo-${tipo}.csv`, csvExemplo(tipo))}>
            Baixar CSV de exemplo
          </button>
          <label className="botao">
            Escolher arquivo CSV
            <input type="file" accept=".csv,text/csv" className="visualmente-oculto" onChange={(e) => lerArquivoCsv(e.target.files?.[0])} />
          </label>
          {nomeArquivo && <span className="pequeno suave">{nomeArquivo}</span>}
        </div>
        <details className="mt-pequeno">
          <summary className="pequeno">Colunas e valores aceitos</summary>
          <p className="mini mt-pequeno">
            <code translate="no">{CABECALHOS[tipo].join(';')}</code>
          </p>
          <table className="tabela">
            <tbody>
              {VALORES_ACEITOS[tipo].map((v) => (
                <tr key={v.coluna}>
                  <td className="mini">
                    <code translate="no">{v.coluna}</code>
                  </td>
                  <td className="mini">{v.valores}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <Campo rotulo="Conteúdo do CSV (ou cole aqui)" className="mt-pequeno">
          <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setPrevia(null) }} rows={6} spellCheck={false} className="texto-dados" />
        </Campo>
        <div className="linha mt-pequeno">
          <button type="button" className="botao primario" onClick={verPrevia} disabled={!texto.trim()}>
            Ver prévia
          </button>
        </div>
        {resultado && <Aviso tom="positivo">{resultado}</Aviso>}
        {previa && (
          <div className="mt" aria-live="polite">
            {previa.errosArquivo.length > 0 ? (
              <Aviso tom="negativo">
                <strong>O arquivo não pode ser importado:</strong> {previa.errosArquivo.join(' ')}
              </Aviso>
            ) : (
              <>
                <p className="linha">
                  {(Object.keys(STATUS) as StatusLinha[]).map((s) => (
                    <Etiqueta key={s} tom={STATUS[s].tom}>
                      {STATUS[s].rotulo}: {previa.contagem[s]}
                    </Etiqueta>
                  ))}
                </p>
                <div className="tabela-rolagem rolagem-limitada">
                  <table className="tabela">
                    <thead>
                      <tr>
                        <th>Linha</th>
                        <th>Situação</th>
                        <th>Registro</th>
                        <th>Mensagens</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previa.linhas.map((l) => (
                        <tr key={l.numero}>
                          <td className="num">{l.numero}</td>
                          <td>
                            <Etiqueta tom={STATUS[l.status].tom}>{STATUS[l.status].rotulo}</Etiqueta>
                          </td>
                          <td className="pequeno quebra">{l.resumo}</td>
                          <td className="pequeno">{l.mensagens.join(' ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="linha mt-pequeno">
                  <button type="button" className="botao primario" onClick={confirmarImportacao} disabled={aceitas === 0}>
                    Confirmar importação de {plural(aceitas, 'linha', 'linhas')}
                  </button>
                  <button type="button" className="botao" onClick={() => setPrevia(null)}>
                    Descartar prévia
                  </button>
                  {previa.contagem.rejeitado > 0 && <span className="pequeno suave">As linhas rejeitadas não serão gravadas; corrija o arquivo e veja a prévia de novo.</span>}
                </div>
              </>
            )}
          </div>
        )}
      </Cartao>

      <div className="grade grade-2">
        <Cartao titulo="Exportar lançamentos (CSV)" subtitulo="Mesmo formato da importação; aluguéis e custos derivados de imóveis não são lançamentos e não entram no arquivo.">
          <div className="formulario">
            <Campo rotulo="Cliente">
              <select value={exportCliente} onChange={(e) => setExportCliente(e.target.value)}>
                <option value="">Todos</option>
                {clientesAtivosNaLista(db).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <span />
            <Campo rotulo="De">
              <input type="month" value={exportDe} onChange={(e) => setExportDe(e.target.value)} />
            </Campo>
            <Campo rotulo="Até">
              <input type="month" value={exportAte} onChange={(e) => setExportAte(e.target.value)} />
            </Campo>
          </div>
          <button
            type="button"
            className="botao mt-pequeno"
            disabled={!exportDe || !exportAte || exportDe > exportAte}
            onClick={() => baixarArquivo(`lancamentos-${exportCliente || 'todos'}-${exportDe}-a-${exportAte}.csv`, exportarLancamentosCsv(db, exportIds, periodoDosMeses(exportDe, exportAte)))}
          >
            Baixar CSV do período
          </button>
        </Cartao>

        <Cartao titulo="Backup completo (JSON)" subtitulo="Inclui finanças, imóveis, metas, cenários e todos os registros do CRM, com identificadores, relações e datas.">
          <div className="linha">
            <button type="button" className="botao primario" onClick={() => baixarArquivo(`gsc-backup-${agora.slice(0, 10)}.json`, exportarBackup(db, agoraInstante()), 'application/json')}>
              Baixar backup
            </button>
            <label className="botao">
              Restaurar de um arquivo
              <input type="file" accept=".json,application/json" className="visualmente-oculto" onChange={(e) => lerArquivoBackup(e.target.files?.[0])} />
            </label>
          </div>
          {errosBackup.length > 0 && (
            <Aviso tom="negativo">
              <strong>Backup não aceito:</strong> {errosBackup.join(' ')}
            </Aviso>
          )}
          <p className="mini suave mt-pequeno">Dados atuais gravados em {formatarDataHora(db.atualizadoEm)}.</p>
          <hr className="separador" />
          <button
            type="button"
            className="botao perigo"
            onClick={() =>
              confirmar(
                'Recarregar a demonstração',
                'Todos os dados deste navegador serão substituídos pelos dados fictícios de demonstração, com datas a partir de hoje. Baixe um backup antes se quiser guardar o estado atual.',
                'Recarregar demonstração',
                () => store.substituir(novaDemonstracao(), 'Dados de demonstração recarregados.'),
              )
            }
          >
            Recarregar dados de demonstração
          </button>
        </Cartao>
      </div>

      <Modal
        titulo="Confirmar restauração do backup"
        aberto={restauracao !== null}
        aoFechar={() => setRestauracao(null)}
        largo
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setRestauracao(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao perigo"
              onClick={() => {
                if (!restauracao) return
                store.substituir(restauracao.db, 'Backup restaurado. Os dados anteriores deste navegador foram substituídos.')
                setRestauracao(null)
              }}
            >
              Substituir os dados atuais
            </button>
          </>
        }
      >
        {restauracao && (
          <>
            <p className="pequeno">O conjunto atual será substituído pelo do arquivo. Impacto por tipo de registro:</p>
            {restauracao.avisos.length > 0 && <Aviso tom="info">{restauracao.avisos.join(' ')}</Aviso>}
            {restauracao.integridade.length > 0 && (
              <Aviso>
                <strong>Inconsistências no arquivo:</strong> {restauracao.integridade.slice(0, 8).join(' ')}
                {restauracao.integridade.length > 8 ? ` (+${restauracao.integridade.length - 8})` : ''}
              </Aviso>
            )}
            <div className="tabela-rolagem rolagem-limitada">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Registros</th>
                    <th className="num">Hoje</th>
                    <th className="num">No backup</th>
                  </tr>
                </thead>
                <tbody>
                  {impactoRestauracao(db, restauracao.db).map((i) => (
                    <tr key={i.colecao} className={i.atual === i.novo ? 'apagado' : ''}>
                      <td>{NOMES_COLECAO[i.colecao] ?? i.colecao}</td>
                      <td className="num">{i.atual}</td>
                      <td className="num">{i.novo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>
      {dialogo}
    </>
  )
}
