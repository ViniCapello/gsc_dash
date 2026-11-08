import { useMemo, useState, type SubmitEvent } from 'react'
import {
  analisarExclusao,
  compromissosCartao,
  consumoCartao,
  diaNoMes,
  excluirComDependencias,
  exportarLancamentosCsv,
  fluxoMensal,
  linhasFluxo,
  listarMeses,
  novoId,
  orcamentoPorMes,
  orcamentoVsRealizado,
  pagarFatura,
  parcelasCompra,
  parseValorDigitado,
  periodoDoMes,
  resumoFluxo,
  somarMesesChave,
  type Categoria,
  type CompraCartao,
  type FaturaCartao,
  type GrupoCategoria,
  type Id,
  type Lancamento,
  type OrcamentoItem,
  type TipoLancamento,
} from '../../domain'
import { desfazerPagamentoDaFatura, excluirRegistro, salvarRegistro, useDb, useStore } from '../../store'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { Aviso, Cartao, Campo, Dinheiro, Etiqueta, Kpi, MenuMais, Modal, Vazio, useConfirmacao } from '../../ui/componentes'
import { baixarArquivo } from '../../ui/arquivos'
import { textoOuNull } from '../../ui/consultas'
import { centavosParaCampo, formatarData, formatarMes, formatarMesLongo } from '../../ui/formato'
import { BarrasRanqueadas, GraficoBarrasDuplas } from '../../ui/graficos'
import { GRUPOS_CATEGORIA, MODALIDADES_DIVIDA, ORIGENS_REGISTRO, STATUS_FATURA, TIPOS_LANCAMENTO, opcoes } from '../../ui/rotulos'
import { Link, navegar } from '../../ui/rotas'
import type { PropsAba } from './FichaCliente'

const GRUPOS_RECEITA: GrupoCategoria[] = ['receita_fixa', 'receita_variavel']

export function AbaFinancas({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const store = useStore()
  const { confirmar, elemento: dialogo } = useConfirmacao()
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  const ids = useMemo(() => [cliente.id], [cliente.id])
  const periodo = periodoDoMes(mes)
  const [lanc, setLanc] = useState<Lancamento | 'novo' | null>(null)
  const [orc, setOrc] = useState(false)
  const [compra, setCompra] = useState<CompraCartao | 'nova' | null>(null)
  const [todasCompras, setTodasCompras] = useState(false)
  const [categorias, setCategorias] = useState(false)
  const [avisoFatura, setAvisoFatura] = useState<string | null>(null)
  const nomeCat = (id: Id | null) => (id ? (db.categorias.find((c) => c.id === id)?.nome ?? 'Categoria removida') : 'Sem categoria')

  const d = useMemo(() => {
    const prox = listarMeses(mes, somarMesesChave(mes, 11))
    const ultimos6 = listarMeses(somarMesesChave(mes, -5), mes)
    return {
      resumo: resumoFluxo(db, ids, periodo),
      mensal: fluxoMensal(db, ids, ultimos6),
      linhas: linhasFluxo(db, ids, periodo).sort((a, b) => b.data.localeCompare(a.data)),
      orcamento: orcamentoVsRealizado(db, cliente.id, mes),
      planejado: orcamentoPorMes(db, cliente.id, prox),
      compromissos: compromissosCartao(db, cliente.id, listarMeses(mes, somarMesesChave(mes, 5))),
      consumo: consumoCartao(db, cliente.id, periodo),
    }
  }, [db, ids, cliente.id, mes, periodo])
  const cartoes = db.cartoes.filter((c) => c.clienteId === cliente.id)
  const faturas = db.faturas.filter((f) => f.clienteId === cliente.id).sort((a, b) => b.mesReferencia.localeCompare(a.mesReferencia))
  const compras = db.comprasCartao.filter((c) => c.clienteId === cliente.id).sort((a, b) => b.data.localeCompare(a.data))
  const comprasVisiveis = todasCompras ? compras : compras.slice(0, 8)
  const r = d.resumo
  const temDemonstracao = d.linhas.some((l) =>
    l.lancamentoId
      ? db.lancamentos.find((x) => x.id === l.lancamentoId)?.origem === 'demonstracao'
      : db.movimentosImovel.find((x) => x.id === l.movimentoId)?.origem === 'demonstracao',
  )

  return (
    <>
      <div className="faixa-kpi">
        <Kpi
          rotulo="Receitas"
          escopo={formatarMes(mes)}
          natureza="realizado"
          valor={<Dinheiro valor={r.receitas} />}
          ajuda={`Receitas liquidadas em ${formatarMesLongo(mes)}, incluindo a parte atribuível do aluguel de imóveis. Cauções, crédito recebido e resgates não são receita.`}
        />
        <Kpi
          rotulo="Despesas"
          escopo={formatarMes(mes)}
          natureza="realizado"
          valor={<Dinheiro valor={r.despesas} />}
          ajuda={
            <>
              Inclui juros e encargos: <Dinheiro valor={r.jurosEEncargos} />.
            </>
          }
        />
        <Kpi
          rotulo="Saldo operacional"
          escopo={formatarMes(mes)}
          natureza="realizado"
          valor={<Dinheiro valor={r.saldoOperacional} sinal />}
          tom={r.saldoOperacional < 0 ? 'negativo' : 'normal'}
          ajuda="Receitas − despesas operacionais."
        />
        <Kpi
          rotulo="Variação de caixa"
          escopo={formatarMes(mes)}
          natureza="realizado"
          valor={<Dinheiro valor={r.variacaoCaixa} sinal />}
          tom={r.variacaoCaixa < 0 ? 'negativo' : 'normal'}
          ajuda="Inclui aportes, resgates, crédito, amortização e bens."
        />
      </div>

      <div className="grade grade-lateral">
        <Cartao
          titulo={`Lançamentos de ${formatarMesLongo(mes)}`}
          subtitulo="Visão de caixa: só movimentos liquidados. Aluguel e custos de imóveis entram uma única vez, derivados do cadastro do imóvel."
          acoes={
            <>
              <button type="button" className="botao primario" onClick={() => setLanc('novo')}>
                Novo lançamento
              </button>
              <MenuMais
                aria-label="Mais ações de lançamentos"
                itens={[
                  { rotulo: 'Exportar CSV do mês', aoAcionar: () => baixarArquivo(`lancamentos-${cliente.id}-${mes}.csv`, exportarLancamentosCsv(db, ids, periodo)) },
                  { rotulo: 'Importar CSV', aoAcionar: () => navegar('/dados?tipo=lancamentos') },
                  { rotulo: 'Categorias de receitas e despesas', aoAcionar: () => setCategorias(true) },
                ]}
              />
            </>
          }
        >
          {d.linhas.length === 0 ? (
            <Vazio titulo="Nenhum lançamento neste mês." />
          ) : (
            <div className="tabela-rolagem">
              <table className="tabela">
                {temDemonstracao && (
                  <caption className="mini suave ficha-legenda-tabela">
                    Origem dos registros desta tabela: {ORIGENS_REGISTRO.demonstracao}.
                  </caption>
                )}
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Categoria e descrição</th>
                    <th className="num">Valor</th>
                    <th className="acoes">
                      <span className="visualmente-oculto">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.linhas.map((l) => {
                    const lancamento = l.lancamentoId ? db.lancamentos.find((x) => x.id === l.lancamentoId) : null
                    const saida = ['despesa', 'aporte', 'amortizacao_divida', 'compra_bem'].includes(l.tipo)
                    const descricaoUtil =
                      l.descricao && l.descricao !== l.id && l.descricao !== l.lancamentoId && l.descricao !== l.movimentoId ? l.descricao : null
                    return (
                      <tr key={l.id}>
                        <td className="num">{formatarData(l.data)}</td>
                        <td>
                          {TIPOS_LANCAMENTO[l.tipo]}
                          {l.ehCaucao && <div className="mini suave">Caução (não é receita)</div>}
                        </td>
                        <td>
                          <div>{nomeCat(l.categoriaId)}</div>
                          {(descricaoUtil || lancamento?.componentePagamento) && (
                            <div className="mini suave quebra">
                              {descricaoUtil}
                              {lancamento?.componentePagamento ? `${descricaoUtil ? ' ' : ''}(${lancamento.componentePagamento} de parcela)` : ''}
                            </div>
                          )}
                          {l.origem === 'imovel' && <Etiqueta tom="contorno">Do imóvel, parte atribuível</Etiqueta>}
                          {lancamento && lancamento.origem !== 'manual' && lancamento.origem !== 'demonstracao' && (
                            <Etiqueta tom="contorno">{ORIGENS_REGISTRO[lancamento.origem]}</Etiqueta>
                          )}
                        </td>
                        <td className="num">
                          <Dinheiro valor={saida ? -l.valor : l.valor} />
                        </td>
                        <td className="acoes">
                          {lancamento ? (
                            <MenuMais
                              aria-label={`Mais ações para ${nomeCat(l.categoriaId)} em ${formatarData(l.data)}`}
                              itens={[
                                { rotulo: 'Editar', aoAcionar: () => setLanc(lancamento) },
                                {
                                  rotulo: 'Excluir',
                                  perigo: true,
                                  aoAcionar: () =>
                                    excluir({
                                      alvo: { colecao: 'lancamentos', id: lancamento.id },
                                      titulo: 'Excluir lançamento',
                                      descricao: (
                                        <>
                                          {descricaoUtil ?? nomeCat(lancamento.categoriaId)} ({formatarData(lancamento.data)}), <Dinheiro valor={lancamento.valor} />. Fotografias de
                                          patrimônio já registradas não mudam.
                                        </>
                                      ),
                                      feito: 'Lançamento excluído',
                                    }),
                                },
                              ]}
                            />
                          ) : l.imovelId ? (
                            <Link para={`/clientes/${cliente.id}?aba=imoveis`} className="botao mini fantasma">
                              Ver imóvel
                            </Link>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Cartao>
        <Cartao titulo="Composição do caixa no mês">
          <div className="tabela-rolagem">
            <table className="tabela">
              <tbody>
                {(
                  [
                    ['Receitas', r.receitas],
                    ['Despesas operacionais', -r.despesas],
                    ['  das quais juros e encargos', -r.jurosEEncargos],
                    ['Aportes em investimentos', -r.aportes],
                    ['Resgates', r.resgates],
                    ['Crédito recebido (não é renda)', r.creditoRecebido],
                    ['Amortização de principal', -r.amortizacao],
                    ['Compra de bens', -r.compraBens],
                    ['Venda de bens', r.vendaBens],
                    ['Cauções (líquido)', r.caucoesLiquidas],
                  ] as [string, number][]
                ).map(([rot, v]) => (
                  <tr key={rot}>
                    <td className="texto-pre">{rot}</td>
                    <td className="num">
                      <Dinheiro valor={v} />
                    </td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Variação de caixa</td>
                  <td className="num">
                    <Dinheiro valor={r.variacaoCaixa} sinal />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mini suave mt-pequeno">
            Transferências internas entre contas acompanhadas ({<Dinheiro valor={r.transferencias} />}) se anulam e não são receita nem despesa.
          </p>
        </Cartao>
      </div>

      <Cartao>
        <GraficoBarrasDuplas
          titulo="Entradas e saídas"
          subtitulo={`R$ por mês, ${formatarMes(somarMesesChave(mes, -5))} a ${formatarMes(mes)} (realizado)`}
          dados={d.mensal.map((m) => ({ rotulo: formatarMes(m.mes), a: m.receitas, b: m.despesas }))}
          nomes={['Receitas', 'Despesas']}
        />
      </Cartao>

      <Cartao titulo="Orçamento previsto × realizado" subtitulo={formatarMesLongo(mes)} acoes={<button type="button" className="botao mini" onClick={() => setOrc(true)}>Editar orçamento</button>}>
        {d.orcamento.length === 0 ? (
          <Vazio titulo="Sem orçamento ou despesas neste mês." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th className="num">Previsto</th>
                  <th className="num">Realizado</th>
                  <th className="num">Diferença</th>
                </tr>
              </thead>
              <tbody>
                {d.orcamento.map((o) => (
                  <tr key={o.categoriaId}>
                    <td>
                      {nomeCat(o.categoriaId)}
                      <div className="mini suave">{GRUPOS_CATEGORIA[o.grupo]}</div>
                    </td>
                    <td className="num">{o.previsto === null ? <span className="suave">Sem previsão</span> : <Dinheiro valor={o.previsto} />}</td>
                    <td className="num">
                      <Dinheiro valor={o.realizado} />
                    </td>
                    <td className="num">{o.diferenca === null ? '—' : <Dinheiro valor={o.diferenca} sinal />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <details className="mt ficha-detalhes">
          <summary className="pequeno forte">
            Orçamento familiar planejado ({formatarMes(mes)} a {formatarMes(somarMesesChave(mes, 11))})
          </summary>
          <p className="mini suave mt-pequeno">Previsão mensal, separada do realizado.</p>
          <div className="tabela-rolagem mt-pequeno">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th className="num">Receitas fixas</th>
                  <th className="num">Variáveis</th>
                  <th className="num">Essenciais</th>
                  <th className="num">Discricionários</th>
                  <th className="num">Sazonais</th>
                </tr>
              </thead>
              <tbody>
                {d.planejado.map((p) => (
                  <tr key={p.mes} className={p.temPrevisao ? '' : 'apagado'}>
                    <td>{formatarMes(p.mes)}</td>
                    {p.temPrevisao ? (
                      <>
                        <td className="num"><Dinheiro valor={p.receitasFixas} /></td>
                        <td className="num"><Dinheiro valor={p.receitasVariaveis} /></td>
                        <td className="num"><Dinheiro valor={p.essenciais} /></td>
                        <td className="num"><Dinheiro valor={p.discricionarios} /></td>
                        <td className="num"><Dinheiro valor={p.sazonais} /></td>
                      </>
                    ) : (
                      <td colSpan={5} className="suave">
                        Sem previsão cadastrada
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Cartao>

      <Cartao
        titulo="Cartões de crédito"
        subtitulo="Consumo e caixa são visões separadas: a compra entra na análise de consumo e nos compromissos; no caixa, só há saída quando a fatura é paga, distribuída nas categorias originais. O limite do cartão não é renda."
        acoes={
          cartoes.length > 0 ? (
            <button type="button" className="botao mini" onClick={() => setCompra('nova')}>
              Nova compra no cartão
            </button>
          ) : undefined
        }
      >
        {avisoFatura && <Aviso tom="info">{avisoFatura}</Aviso>}
        {cartoes.length === 0 ? (
          <Vazio titulo="Nenhum cartão cadastrado para este cliente." />
        ) : (
          <div className="grade grade-2">
            <div>
              <h3>Compromissos por mês de pagamento</h3>
              {d.compromissos.length === 0 ? (
                <p className="pequeno suave">Sem parcelas a pagar nos próximos 6 meses.</p>
              ) : (
                <div className="tabela-rolagem">
                  <table className="tabela">
                    <thead>
                      <tr>
                        <th>Mês da fatura</th>
                        <th>Cartão</th>
                        <th className="num">Parcelas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.compromissos.map((c) => (
                        <tr key={`${c.mes}-${c.cartaoId}`}>
                          <td>{formatarMes(c.mes)}</td>
                          <td>
                            {cartoes.find((x) => x.id === c.cartaoId)?.apelido}
                            <div className="mini suave">{c.itens.length} parcela(s)</div>
                          </td>
                          <td className="num">
                            <Dinheiro valor={c.valor} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <h3 className="mt">Consumo no cartão em {formatarMes(mes)}</h3>
              <BarrasRanqueadas itens={d.consumo.map((c) => ({ rotulo: nomeCat(c.categoriaId), valor: c.valor }))} vazio="Nenhuma compra no período." />
            </div>
            <div>
              <h3>Faturas</h3>
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Referência</th>
                      <th>Vencimento</th>
                      <th>Status</th>
                      <th className="acoes">
                        <span className="visualmente-oculto">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {faturas.map((f) => (
                      <tr key={f.id}>
                        <td>{formatarMes(f.mesReferencia)}</td>
                        <td className="num">{formatarData(f.vencimento)}</td>
                        <td>
                          {STATUS_FATURA[f.status]}
                          {f.pagaEm && <div className="mini suave">em {formatarData(f.pagaEm)}</div>}
                        </td>
                        <td className="acoes">
                          {f.status === 'aberta' && (
                            <button
                              type="button"
                              className="botao mini"
                              onClick={() => {
                                let mensagem = ''
                                store.executar((b, ctx) => {
                                  const res = pagarFatura(b, f.id, { data: agora.slice(0, 10), agora: ctx.agora })
                                  mensagem = res.avisos.length ? res.avisos.join(' ') : `Pagamento registrado: ${res.criados.length} lançamento(s) de despesa nas categorias originais.`
                                  return res.db
                                })
                                setAvisoFatura(mensagem)
                              }}
                            >
                              Registrar pagamento
                            </button>
                          )}
                          {f.status !== 'aberta' && (
                            <button
                              type="button"
                              className="botao mini fantasma"
                              onClick={() =>
                                confirmar(
                                  'Desfazer pagamento da fatura',
                                  `A fatura de ${formatarMes(f.mesReferencia)} volta a ficar em aberto e as despesas geradas pelo pagamento saem do fluxo de caixa. Use para corrigir um pagamento registrado por engano.`,
                                  'Desfazer pagamento',
                                  () => {
                                    store.executar((b, ctx) => desfazerPagamentoDaFatura(b, f.id, ctx), { desfazer: 'Pagamento da fatura desfeito' })
                                    setAvisoFatura(null)
                                  },
                                )
                              }
                            >
                              Desfazer pagamento
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mini suave mt-pequeno">
                Pagamentos parciais e quitação de rotativo anterior: registre a dívida do rotativo em Dívidas e os pagamentos separando principal, juros e
                encargos, sem repetir a despesa de consumo já registrada.
              </p>
            </div>
          </div>
        )}
        {compras.length > 0 && (
          <details className="mt ficha-detalhes">
            <summary className="pequeno forte">Compras registradas ({compras.length})</summary>
            {compras.length > 8 && (
              <div className="linha mt-pequeno nao-imprimir">
                <button type="button" className="botao mini" onClick={() => setTodasCompras((v) => !v)}>
                  {todasCompras ? 'Mostrar só as mais recentes' : `Mostrar todas (${compras.length})`}
                </button>
              </div>
            )}
            <div className="tabela-rolagem mt-pequeno">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Compra</th>
                    <th className="num">Valor total</th>
                    <th>Parcelas</th>
                    <th className="acoes nao-imprimir">
                      <span className="visualmente-oculto">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comprasVisiveis.map((c) => (
                    <tr key={c.id}>
                      <td className="num">{formatarData(c.data)}</td>
                      <td>
                        {c.descricao}
                        <div className="mini suave">
                          {nomeCat(c.categoriaId)}, {cartoes.find((x) => x.id === c.cartaoId)?.apelido ?? 'cartão removido'}
                        </div>
                      </td>
                      <td className="num">
                        <Dinheiro valor={c.valorTotal} />
                      </td>
                      <td>
                        {c.parcelas}× a partir de {formatarMes(c.primeiraFatura)}
                      </td>
                      <td className="acoes-linha nao-imprimir">
                        <MenuMais
                          aria-label={`Mais ações para ${c.descricao}`}
                          itens={[
                            { rotulo: 'Editar', aoAcionar: () => setCompra(c) },
                            {
                              rotulo: 'Excluir',
                              perigo: true,
                              aoAcionar: () =>
                                excluir({
                                  alvo: { colecao: 'comprasCartao', id: c.id },
                                  titulo: 'Excluir compra no cartão',
                                  descricao: (
                                    <>
                                      {c.descricao} ({formatarData(c.data)}), <Dinheiro valor={c.valorTotal} /> em {c.parcelas} parcela(s). As parcelas saem dos compromissos e
                                      da análise de consumo.
                                    </>
                                  ),
                                  feito: 'Compra excluída',
                                }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </Cartao>

      <div className="linha">
        <button type="button" className="botao mini" onClick={() => setCategorias(true)}>
          Categorias de receitas e despesas
        </button>
      </div>

      {lanc && <FormLancamento clienteId={cliente.id} lancamento={lanc === 'novo' ? null : lanc} dataPadrao={periodo.inicio > agora.slice(0, 10) ? periodo.inicio : agora.slice(0, 10) < periodo.fim ? agora.slice(0, 10) : periodo.fim} aoFechar={() => setLanc(null)} />}
      {orc && <FormOrcamento clienteId={cliente.id} mes={mes} aoFechar={() => setOrc(false)} />}
      {compra && <FormCompraCartao clienteId={cliente.id} compra={compra === 'nova' ? null : compra} aoFechar={() => setCompra(null)} hoje={agora.slice(0, 10)} />}
      {categorias && <GerenciarCategorias aoFechar={() => setCategorias(false)} />}
      {dialogo}
      {dialogoExclusao}
    </>
  )
}

function FormLancamento({ clienteId, lancamento, dataPadrao, aoFechar }: { clienteId: Id; lancamento: Lancamento | null; dataPadrao: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [data, setData] = useState(lancamento?.data ?? dataPadrao)
  const [tipo, setTipo] = useState<TipoLancamento>(lancamento?.tipo ?? 'despesa')
  const [categoria, setCategoria] = useState(lancamento?.categoriaId ?? '')
  const [valor, setValor] = useState(centavosParaCampo(lancamento?.valor ?? null))
  const [descricao, setDescricao] = useState(lancamento?.descricao ?? '')
  const [natureza, setNatureza] = useState<'fixa' | 'variavel' | ''>(lancamento?.naturezaDespesa ?? '')
  const [dividaId, setDividaId] = useState(lancamento?.dividaId ?? '')
  const [metaId, setMetaId] = useState(lancamento?.metaId ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const ehReceita = tipo === 'receita'
  const ehDespesa = tipo === 'despesa'
  const categoriasDoTipo = db.categorias.filter((c) => c.ativa && (ehReceita ? GRUPOS_RECEITA.includes(c.grupo) : !GRUPOS_RECEITA.includes(c.grupo)))
  const dividas = db.dividas.filter((d) => d.clienteId === clienteId)
  const metas = db.metas.filter((m) => m.clienteId === clienteId)
  // Partes de um pagamento de dívida (juros/encargos/principal) e despesas geradas por fatura paga:
  // trocar o tipo aqui desmontaria o registro; a correção é excluir e registrar de novo.
  const doPagamento = !!lancamento?.grupoPagamentoId
  const daFatura = !!lancamento?.faturaId

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!data) return setErro('Informe a data.')
    if (!v.ok) return setErro(`Valor: ${v.erro}`)
    if (v.valor <= 0) return setErro('Informe um valor positivo; o tipo define se é entrada ou saída.')
    if (!descricao.trim()) return setErro('Informe a descrição.')
    if ((ehReceita || ehDespesa) && !categoria) return setErro('Escolha a categoria.')
    if (tipo === 'amortizacao_divida' && !dividaId) return setErro('Escolha a dívida amortizada.')
    const registro: Lancamento = {
      id: lancamento?.id ?? novoId('lan'),
      criadoEm: lancamento?.criadoEm ?? '',
      atualizadoEm: lancamento?.atualizadoEm ?? '',
      clienteId,
      data,
      tipo,
      categoriaId: categoria || null,
      valor: v.valor,
      descricao: descricao.trim(),
      origem: lancamento?.origem ?? 'manual',
      naturezaDespesa: ehDespesa && natureza ? natureza : null,
      dividaId: dividaId || null,
      imovelId: lancamento?.imovelId ?? null,
      ativoId: lancamento?.ativoId ?? null,
      posicaoId: lancamento?.posicaoId ?? null,
      metaId: tipo === 'aporte' && metaId ? metaId : null,
      faturaId: lancamento?.faturaId ?? null,
      grupoPagamentoId: lancamento?.grupoPagamentoId ?? null,
      componentePagamento: tipo === 'amortizacao_divida' ? 'principal' : (lancamento?.componentePagamento ?? null),
    }
    store.executar((b, ctx) => salvarRegistro(b, 'lancamentos', registro, ctx))
    aoFechar()
  }

  return (
    <Modal
      titulo={lancamento ? 'Editar lançamento' : 'Novo lançamento'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-lancamento" className="botao primario">
            Salvar lançamento
          </button>
        </>
      }
    >
      <form id="form-lancamento" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        {(doPagamento || daFatura) && (
          <div className="inteiro">
            <Aviso tom="info">
              {doPagamento
                ? 'Este lançamento é parte de um pagamento de dívida (juros, encargos e principal registrados juntos). O tipo não muda aqui, e corrigir o valor não recalcula o saldo da dívida. Se o pagamento estiver errado, exclua-o (as partes saem juntas) e registre de novo na aba Dívidas.'
                : 'Gerado pelo pagamento da fatura do cartão. O tipo não muda aqui. Para corrigir, use Desfazer pagamento na fatura e registre o pagamento de novo.'}
            </Aviso>
          </div>
        )}
        <Campo rotulo="Data">
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Tipo">
          <select value={tipo} disabled={doPagamento || daFatura} onChange={(e) => { setTipo(e.target.value as TipoLancamento); setCategoria('') }}>
            {opcoes(TIPOS_LANCAMENTO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Valor pago ou recebido nesta data (R$)" ajuda="Entra só no mês desta data; não se repete nos outros meses.">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 1.250,00" autoComplete="off" />
        </Campo>
        <Campo rotulo="Categoria">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">{ehReceita || ehDespesa ? 'Escolha…' : 'Sem categoria'}</option>
            {categoriasDoTipo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({GRUPOS_CATEGORIA[c.grupo]})
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Descrição" className="inteiro">
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} autoComplete="off" />
        </Campo>
        {ehDespesa && (
          <Campo rotulo="Natureza da despesa">
            <select value={natureza} onChange={(e) => setNatureza(e.target.value as 'fixa' | 'variavel' | '')}>
              <option value="">Não classificada</option>
              <option value="fixa">Fixa</option>
              <option value="variavel">Variável</option>
            </select>
          </Campo>
        )}
        {(tipo === 'amortizacao_divida' || tipo === 'credito_recebido' || ehDespesa) && dividas.length > 0 && (
          <Campo rotulo={tipo === 'amortizacao_divida' ? 'Dívida amortizada' : 'Dívida relacionada (opcional)'}>
            <select value={dividaId} disabled={doPagamento} onChange={(e) => setDividaId(e.target.value)}>
              <option value="">Nenhuma</option>
              {dividas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.credor} ({MODALIDADES_DIVIDA[d.modalidade]})
                </option>
              ))}
            </select>
          </Campo>
        )}
        {tipo === 'aporte' && metas.length > 0 && (
          <Campo rotulo="Meta do aporte (opcional)">
            <select value={metaId} onChange={(e) => setMetaId(e.target.value)}>
              <option value="">Nenhuma</option>
              {metas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <p className="ajuda inteiro">
          A parcela de uma dívida se divide em principal e juros: registre os juros e encargos como despesa e o principal como amortização (use “Registrar
          pagamento” na aba Dívidas). Não lance a parcela inteira como despesa e também a amortização. Crédito recebido não é renda: aumenta o caixa e a
          dívida. Aportes e resgates movimentam recursos entre caixa e investimentos.
        </p>
      </form>
    </Modal>
  )
}

function FormOrcamento({ clienteId, mes, aoFechar }: { clienteId: Id; mes: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [categoria, setCategoria] = useState('')
  const [valor, setValor] = useState('')
  const [repetir, setRepetir] = useState('1')
  const [erro, setErro] = useState<string | null>(null)
  const itensDoMes = db.orcamento.filter((o) => o.clienteId === clienteId && o.mes === mes)

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!categoria) return setErro('Escolha a categoria.')
    if (!v.ok || v.valor < 0) return setErro('Informe um valor previsto válido (zero ou positivo).')
    const n = Math.min(Math.max(Number(repetir) || 1, 1), 12)
    store.executar((b, ctx) => {
      let base = b
      for (const m of listarMeses(mes, somarMesesChave(mes, n - 1))) {
        const existente = base.orcamento.find((o) => o.clienteId === clienteId && o.mes === m && o.categoriaId === categoria)
        const item: OrcamentoItem = { id: existente?.id ?? novoId('orc'), criadoEm: '', atualizadoEm: '', clienteId, mes: m, categoriaId: categoria, previsto: v.valor }
        base = salvarRegistro(base, 'orcamento', item, ctx)
      }
      return base
    })
    setValor('')
    setErro(null)
  }

  return (
    <Modal titulo={`Orçamento previsto de ${formatarMesLongo(mes)}`} aberto aoFechar={aoFechar} largo rodape={<button type="button" className="botao" onClick={aoFechar}>Fechar</button>}>
      <form className="formulario tres" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Categoria">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Escolha…</option>
            {db.categorias.filter((c) => c.ativa).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({GRUPOS_CATEGORIA[c.grupo]})
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Valor previsto por mês (R$)" ajuda="Previsão de cada mês, não o total do ano.">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Aplicar a quantos meses" ajuda="A partir deste mês (1 a 12).">
          <input type="number" min={1} max={12} value={repetir} onChange={(e) => setRepetir(e.target.value)} />
        </Campo>
        <div className="inteiro linha">
          <button type="submit" className="botao primario">
            Salvar previsão
          </button>
        </div>
      </form>
      <div className="tabela-rolagem mt">
        <table className="tabela">
          <thead>
            <tr>
              <th>Categoria</th>
              <th className="num">Previsto em {formatarMes(mes)}</th>
              <th className="acoes">
                <span className="visualmente-oculto">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {itensDoMes.map((o) => {
              const nomeCategoria = db.categorias.find((c) => c.id === o.categoriaId)?.nome ?? 'categoria'
              return (
                <tr key={o.id}>
                  <td>{nomeCategoria}</td>
                  <td className="num">
                    <Dinheiro valor={o.previsto} />
                  </td>
                  <td className="acoes-linha">
                    <MenuMais
                      aria-label={`Mais ações para ${nomeCategoria}`}
                      itens={[
                        {
                          rotulo: 'Alterar',
                          aoAcionar: () => {
                            setCategoria(o.categoriaId)
                            setValor(centavosParaCampo(o.previsto))
                            setRepetir('1')
                          },
                        },
                        {
                          rotulo: 'Excluir',
                          perigo: true,
                          aoAcionar: () => store.executar((b, ctx) => excluirRegistro(b, { colecao: 'orcamento', id: o.id }, ctx), { desfazer: 'Previsão excluída' }),
                        },
                      ]}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}

function FormCompraCartao({ clienteId, compra, aoFechar, hoje }: { clienteId: Id; compra: CompraCartao | null; aoFechar: () => void; hoje: string }) {
  const db = useDb()
  const store = useStore()
  const cartoes = db.cartoes.filter((c) => c.clienteId === clienteId)
  const [cartaoId, setCartaoId] = useState(compra?.cartaoId ?? cartoes[0]?.id ?? '')
  const [data, setData] = useState(compra?.data ?? hoje)
  const [descricao, setDescricao] = useState(compra?.descricao ?? '')
  const [categoria, setCategoria] = useState(compra?.categoriaId ?? '')
  const [valor, setValor] = useState(centavosParaCampo(compra?.valorTotal ?? null))
  const [parcelas, setParcelas] = useState(String(compra?.parcelas ?? 1))
  const [primeira, setPrimeira] = useState(compra?.primeiraFatura ?? somarMesesChave(hoje.slice(0, 7), 1))
  const [erro, setErro] = useState<string | null>(null)
  const v = parseValorDigitado(valor)
  const n = Number(parcelas)
  const previa: CompraCartao | null =
    v.ok && v.valor > 0 && Number.isInteger(n) && n >= 1 && n <= 48
      ? { id: 'previa', criadoEm: '', atualizadoEm: '', clienteId, cartaoId, data, descricao, categoriaId: categoria, valorTotal: v.valor, parcelas: n, primeiraFatura: primeira, origem: 'manual' }
      : null

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!cartaoId || !categoria || !descricao.trim()) return setErro('Preencha cartão, categoria e descrição.')
    if (!previa) return setErro('Confira valor (positivo) e parcelas (1 a 48).')
    const cartao = cartoes.find((c) => c.id === cartaoId)
    if (!cartao) return setErro('Cartão não encontrado.')
    if (compra && !db.comprasCartao.some((c) => c.id === compra.id)) return setErro('Esta compra já foi excluída (talvez em outra aba). Feche o formulário e confira a lista.')
    const meses = parcelasCompra(previa).map((p) => p.mes)
    // Parcela não pode sair nem entrar numa fatura já liquidada: o caixa daquela fatura já foi registrado.
    const paga = (cartao: Id, m: string) => db.faturas.some((f) => f.cartaoId === cartao && f.mesReferencia === m && f.status !== 'aberta')
    const antiga = compra ? parcelasCompra(compra).find((p) => paga(compra.cartaoId, p.mes)) : undefined
    if (antiga) return setErro(`A compra tem parcela na fatura de ${formatarMes(antiga.mes)}, que já foi paga. Desfaça o pagamento dessa fatura antes de alterar a compra.`)
    const liquidada = meses.find((m) => paga(cartaoId, m))
    if (liquidada) return setErro(`A fatura de ${formatarMes(liquidada)} deste cartão já foi paga. Escolha uma primeira fatura em aberto.`)
    store.executar((b, ctx) => {
      if (compra && !b.comprasCartao.some((c) => c.id === compra.id)) return b
      const registro: CompraCartao = { ...previa, id: compra?.id ?? novoId('cmp'), descricao: descricao.trim(), origem: compra?.origem ?? 'manual' }
      // Alterar = tirar a compra antiga pelas regras do domínio (limpa faturas abertas que ficariam vazias) e gravar a nova versão com o mesmo id.
      const semAntiga = compra ? excluirComDependencias(b, { colecao: 'comprasCartao', id: compra.id }, ctx.agora) : b
      let base =
        compra && semAntiga !== b
          ? { ...semAntiga, comprasCartao: [...semAntiga.comprasCartao, { ...registro, criadoEm: compra.criadoEm, atualizadoEm: ctx.agora }] }
          : salvarRegistro(semAntiga, 'comprasCartao', registro, ctx)
      // Cria, sem duplicar, as faturas em aberto dos meses das parcelas, para que possam ser pagas depois.
      for (const mes of meses) {
        if (base.faturas.some((f) => f.cartaoId === cartaoId && f.mesReferencia === mes)) continue
        const fatura: FaturaCartao = {
          id: novoId('fat'),
          criadoEm: '',
          atualizadoEm: '',
          clienteId,
          cartaoId,
          mesReferencia: mes,
          vencimento: diaNoMes(mes, cartao.diaVencimento),
          status: 'aberta',
          valorPago: null,
          pagaEm: null,
        }
        base = salvarRegistro(base, 'faturas', fatura, ctx)
      }
      return base
    })
    aoFechar()
  }

  return (
    <Modal
      titulo={compra ? 'Editar compra no cartão' : 'Nova compra no cartão'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-compra" className="botao primario">
            {compra ? 'Salvar alterações' : 'Registrar compra'}
          </button>
        </>
      }
    >
      <form id="form-compra" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Cartão">
          <select value={cartaoId} onChange={(e) => setCartaoId(e.target.value)}>
            {cartoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.apelido}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Data da compra">
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Descrição" className="inteiro">
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Categoria (para a análise de consumo)">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Escolha…</option>
            {db.categorias.filter((c) => c.ativa && !GRUPOS_RECEITA.includes(c.grupo)).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Valor total da compra, todas as parcelas (R$)" ajuda="Não informe só o valor de uma parcela.">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Quantidade de parcelas">
          <input type="number" min={1} max={48} value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
        </Campo>
        <Campo rotulo="Primeira fatura">
          <input type="month" value={primeira} onChange={(e) => setPrimeira(e.target.value)} />
        </Campo>
        {previa && (
          <p className="ajuda inteiro">
            Parcelas: {parcelasCompra(previa).map((p) => `${formatarMes(p.mes)} ${centavosParaCampo(p.valor)}`).join('; ')}. A compra não sai do caixa agora:
            vira despesa quando cada fatura for paga.
          </p>
        )}
      </form>
    </Modal>
  )
}

function GerenciarCategorias({ aoFechar }: { aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [nome, setNome] = useState('')
  const [grupo, setGrupo] = useState<GrupoCategoria>('essencial')
  const [bloqueio, setBloqueio] = useState<string | null>(null)

  function excluirCategoria(c: Categoria) {
    const alvo = { colecao: 'categorias' as const, id: c.id }
    const analise = analisarExclusao(db, alvo)
    if (!analise.permitido) return setBloqueio(`${c.nome}: ${analise.bloqueios.join(' ')}`)
    setBloqueio(null)
    store.executar((b, ctx) => excluirRegistro(b, alvo, ctx), { desfazer: `Categoria ${c.nome} excluída` })
  }

  function adicionar(ev: SubmitEvent) {
    ev.preventDefault()
    const n = textoOuNull(nome)
    if (!n) return
    const cat: Categoria = { id: novoId('cat'), criadoEm: '', atualizadoEm: '', nome: n, grupo, ativa: true }
    store.executar((b, ctx) => salvarRegistro(b, 'categorias', cat, ctx))
    setNome('')
  }

  return (
    <Modal titulo="Categorias" aberto aoFechar={aoFechar} largo rodape={<button type="button" className="botao" onClick={aoFechar}>Fechar</button>}>
      <form className="linha" onSubmit={adicionar}>
        <Campo rotulo="Nova categoria">
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Grupo">
          <select value={grupo} onChange={(e) => setGrupo(e.target.value as GrupoCategoria)}>
            {opcoes(GRUPOS_CATEGORIA).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <button type="submit" className="botao primario ficha-alinhar-fim">
          Adicionar
        </button>
      </form>
      {bloqueio && (
        <div className="mt">
          <Aviso tom="negativo">{bloqueio}</Aviso>
        </div>
      )}
      <div className="tabela-rolagem mt">
        <table className="tabela">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Grupo</th>
              <th>Situação</th>
              <th>
                <span className="visualmente-oculto">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {db.categorias.map((c) => (
              <tr key={c.id} className={c.ativa ? '' : 'apagado'}>
                <td>
                  <input
                    className="entrada"
                    defaultValue={c.nome}
                    aria-label={`Nome da categoria ${c.nome}`}
                    onBlur={(e) => {
                      const n = e.target.value.trim()
                      if (n && n !== c.nome) store.executar((b, ctx) => salvarRegistro(b, 'categorias', { ...c, nome: n }, ctx))
                    }}
                  />
                </td>
                <td>
                  <select className="entrada" value={c.grupo} onChange={(e) => store.executar((b, ctx) => salvarRegistro(b, 'categorias', { ...c, grupo: e.target.value as GrupoCategoria }, ctx))} aria-label="Grupo">
                    {opcoes(GRUPOS_CATEGORIA).map(([v, r]) => (
                      <option key={v} value={v}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <label className="campo-check">
                    <input type="checkbox" checked={c.ativa} onChange={(e) => store.executar((b, ctx) => salvarRegistro(b, 'categorias', { ...c, ativa: e.target.checked }, ctx))} />
                    Ativa
                  </label>
                </td>
                <td className="acoes-linha">
                  <MenuMais
                    aria-label={`Mais ações para ${c.nome}`}
                    itens={[{ rotulo: 'Excluir', perigo: true, aoAcionar: () => excluirCategoria(c) }]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mini suave mt-pequeno">
        Categorias desativadas deixam de aparecer nos formulários, mas os lançamentos antigos continuam com elas. Só dá para excluir uma categoria sem nenhum uso;
        ela é compartilhada por todos os clientes.
      </p>
    </Modal>
  )
}
