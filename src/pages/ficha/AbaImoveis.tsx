import { useMemo, useState, type SubmitEvent } from 'react'
import {
  avaliacaoAtual,
  distribuicaoImoveis,
  equivalenteMensal,
  imoveisDosClientes,
  novoId,
  parsePercentualBR,
  parseValorDigitado,
  percentualParaBp,
  periodoDoMes,
  periodoDosMeses,
  rendimentoAluguel,
  resultadoLocacao,
  somarMesesChave,
  validarParticipacoes,
  type AvaliacaoImovel,
  type FinalidadeImovel,
  type Id,
  type Imovel,
  type MovimentoImovel,
  type ParticipacaoImovel,
  type PeriodoReferencia,
  type StatusOcupacao,
  type TipoImovel,
  type TipoMovimentoImovel,
} from '../../domain'
import { criarTarefa, salvarRegistro, useDb, useStore } from '../../store'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { Aviso, Campo, Cartao, DataBase, Dinheiro, Etiqueta, MenuMais, Modal, Natureza, Vazio } from '../../ui/componentes'
import { textoOuNull } from '../../ui/consultas'
import { bpParaCampo, centavosParaCampo, formatarBp, formatarData, formatarFracao, formatarMes, formatarMoeda } from '../../ui/formato'
import { BarrasRanqueadas } from '../../ui/graficos'
import { usePreferencias } from '../../ui/preferencias'
import {
  FINALIDADES_IMOVEL,
  MODALIDADES_DIVIDA,
  MOVIMENTOS_IMOVEL,
  OCUPACAO,
  PERIODOS_REFERENCIA,
  PERIODOS_REFERENCIA_CURTOS,
  TIPOS_IMOVEL,
  opcoes,
} from '../../ui/rotulos'
import type { PropsAba } from './FichaCliente'

/** Textos do cálculo citam valores em centavos e datas AAAA-MM-DD; exibe em R$ e DD/MM/AAAA. */
function legivel(texto: string, ocultar: boolean): string {
  return texto
    .replace(/(-?\d+) centavos/g, (_, n: string) => formatarMoeda(Number(n), { ocultar }))
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, a: string, m: string, d: string) => `${d}/${m}/${a}`)
}

export function AbaImoveis({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const ids = useMemo(() => [cliente.id], [cliente.id])
  const posicoes = useMemo(() => imoveisDosClientes(db, ids), [db, ids])
  const dist = useMemo(() => distribuicaoImoveis(db, ids), [db, ids])
  const [selecionado, setSelecionado] = useState<Id | null>(posicoes[0]?.imovelId ?? null)
  const [novo, setNovo] = useState(false)
  const [editando, setEditando] = useState<Imovel | null>(null)
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  // Só mostra (e permite alterar) imóvel em que este cliente tem participação.
  const selecionadoValido = posicoes.some((p) => p.imovelId === selecionado) ? selecionado : (posicoes[0]?.imovelId ?? null)
  const imovel = db.imoveis.find((i) => i.id === selecionadoValido) ?? null

  function pedirExclusao(i: Imovel) {
    const donos = db.participacoesImovel.filter((p) => p.imovelId === i.id).length
    excluir({
      alvo: { colecao: 'imoveis', id: i.id },
      titulo: 'Excluir imóvel',
      descricao: (
        <>
          <strong>{i.apelido}</strong> será excluído, com as participações, avaliações, aluguéis e custos registrados nele
          {donos > 1 ? ', também para os outros proprietários' : ''}. Para corrigir só algum dado, use Editar.
        </>
      ),
      feito: 'Imóvel excluído',
    })
  }

  return (
    <>
      <Cartao
        titulo="Imóveis do cliente"
        subtitulo="Valor atribuível = avaliação informada × participação. A dívida vinculada é subtraída uma única vez no patrimônio, mesmo aparecendo aqui e em Dívidas."
        acoes={
          <button type="button" className="botao primario" onClick={() => setNovo(true)}>
            Novo imóvel
          </button>
        }
      >
        {posicoes.length === 0 ? (
          <Vazio titulo="Nenhum imóvel com participação deste cliente." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Imóvel</th>
                  <th className="num">Avaliação total</th>
                  <th className="num">Participação</th>
                  <th className="num">Valor atribuível</th>
                  <th className="num">Dívida vinculada</th>
                  <th className="num">Valor líquido</th>
                  <th className="acoes nao-imprimir">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {posicoes.map((p) => {
                  const i = db.imoveis.find((x) => x.id === p.imovelId)
                  if (!i) return null
                  return (
                    <tr key={p.imovelId} className="clicavel" onClick={() => setSelecionado(p.imovelId)} aria-selected={selecionadoValido === p.imovelId}>
                      <td>
                        <button type="button" className="botao fantasma mini forte" onClick={() => setSelecionado(p.imovelId)}>
                          {i.apelido}
                        </button>
                        <div className="mini suave">
                          {TIPOS_IMOVEL[i.tipo]}, {FINALIDADES_IMOVEL[i.finalidade]}
                          {i.cidade ? `, ${i.cidade}` : ''}; {OCUPACAO[i.statusOcupacao]}
                        </div>
                      </td>
                      <td className="num">
                        {p.valorTotal === null ? <span className="suave">Sem avaliação</span> : <Dinheiro valor={p.valorTotal} />}
                        {p.dataAvaliacao && <div className="mini suave">{formatarData(p.dataAvaliacao)}</div>}
                      </td>
                      <td className="num">{formatarBp(p.participacaoBp)}</td>
                      <td className="num">{p.valorAtribuivel === null ? '—' : <Dinheiro valor={p.valorAtribuivel} />}</td>
                      <td className="num">
                        <Dinheiro valor={p.dividaVinculada} />
                      </td>
                      <td className="num forte">{p.valorLiquido === null ? '—' : <Dinheiro valor={p.valorLiquido} />}</td>
                      <td className="acoes-linha nao-imprimir" onClick={(e) => e.stopPropagation()}>
                        <MenuMais
                          aria-label={`Mais ações para ${i.apelido}`}
                          itens={[
                            { rotulo: 'Editar', aoAcionar: () => setEditando(i) },
                            { rotulo: 'Excluir', perigo: true, aoAcionar: () => pedirExclusao(i) },
                          ]}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {imovel && <DetalheImovel imovel={imovel} clienteId={cliente.id} mes={mes} agora={agora} />}

      {posicoes.length > 0 && (
        <div className="grade grade-3">
          <Cartao titulo="Por tipo" nivel={3}>
            <BarrasRanqueadas itens={dist.porTipo.map((x) => ({ rotulo: TIPOS_IMOVEL[x.chave], valor: x.valor }))} />
          </Cartao>
          <Cartao titulo="Por finalidade" nivel={3}>
            <BarrasRanqueadas itens={dist.porFinalidade.map((x) => ({ rotulo: FINALIDADES_IMOVEL[x.chave], valor: x.valor }))} />
          </Cartao>
          <Cartao titulo="Por cidade" nivel={3}>
            <BarrasRanqueadas itens={dist.porCidade.map((x) => ({ rotulo: x.chave, valor: x.valor }))} />
            <p className="mini suave mt-pequeno">
              Imóveis representam {dist.participacaoNoBruto === null ? 'parte não calculável' : formatarFracao(dist.participacaoNoBruto)} do patrimônio bruto atribuível.
            </p>
          </Cartao>
        </div>
      )}
      {novo && <FormImovel clienteId={cliente.id} imovel={null} hoje={agora.slice(0, 10)} aoFechar={() => setNovo(false)} aoSalvar={setSelecionado} />}
      {editando && <FormImovel clienteId={cliente.id} imovel={editando} hoje={agora.slice(0, 10)} aoFechar={() => setEditando(null)} aoSalvar={setSelecionado} />}
      {dialogoExclusao}
    </>
  )
}

function DetalheImovel({ imovel, clienteId, mes, agora }: { imovel: Imovel; clienteId: Id; mes: string; agora: string }) {
  const db = useDb()
  const store = useStore()
  const { ocultarValores } = usePreferencias()
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  const [avaliacao, setAvaliacao] = useState<AvaliacaoImovel | 'nova' | null>(null)
  const [movimento, setMovimento] = useState<MovimentoImovel | 'novo' | null>(null)
  const [participacao, setParticipacao] = useState<ParticipacaoImovel | null>(null)
  const [todosMovimentos, setTodosMovimentos] = useState(false)
  const [tarefaCriada, setTarefaCriada] = useState(false)
  const hoje = agora.slice(0, 10)
  const periodoMes = periodoDoMes(mes)
  const periodo6 = periodoDosMeses(somarMesesChave(mes, -5), mes)
  const doCliente = resultadoLocacao(db, imovel.id, [clienteId], periodoMes)
  const total = resultadoLocacao(db, imovel.id, null, periodoMes)
  const seisMeses = resultadoLocacao(db, imovel.id, [clienteId], periodo6)
  const rendimento = rendimentoAluguel(db, imovel.id, [clienteId], periodo6)
  const participacoes = db.participacoesImovel.filter((p) => p.imovelId === imovel.id)
  const validacao = validarParticipacoes(db, imovel.id)
  const avaliacoes = db.avaliacoesImovel.filter((a) => a.imovelId === imovel.id).sort((a, b) => b.data.localeCompare(a.data))
  const contrato = db.contratosLocacao.find((c) => c.imovelId === imovel.id && c.ativo) ?? null
  const vacancias = db.vacancias.filter((v) => v.imovelId === imovel.id)
  const todos = db.movimentosImovel.filter((m) => m.imovelId === imovel.id).sort((a, b) => b.data.localeCompare(a.data))
  const recentes = todos.filter((m) => m.data >= periodo6.inicio && m.data <= periodo6.fim)
  const movimentos = todosMovimentos ? todos : recentes
  const dividas = db.dividas.filter((d) => d.imovelId === imovel.id)
  const atual = avaliacaoAtual(db, imovel.id)
  const nomeCli = (id: Id) => db.clientes.find((c) => c.id === id)?.nome ?? 'Cadastro não encontrado'

  const linhasResultado: [string, number, number][] = [
    ['Aluguel efetivamente recebido', doCliente.aluguelRecebido, total.aluguelRecebido],
    ['Custos e tributos informados', -doCliente.custos, -total.custos],
    ['Resultado da locação (antes do financiamento)', doCliente.resultadoAntesFinanciamento, total.resultadoAntesFinanciamento],
    ['Juros pagos', -doCliente.juros, -total.juros],
    ['Encargos pagos', -doCliente.encargos, -total.encargos],
    ['Amortização paga', -doCliente.amortizacao, -total.amortizacao],
    ['Caixa após o financiamento', doCliente.caixaAposFinanciamento, total.caixaAposFinanciamento],
  ]

  return (
    <Cartao
      titulo={imovel.apelido}
      subtitulo={`${TIPOS_IMOVEL[imovel.tipo]}, ${FINALIDADES_IMOVEL[imovel.finalidade]}${imovel.cidade ? `, ${imovel.cidade}` : ''}. ${OCUPACAO[imovel.statusOcupacao]}.`}
      className="destaque"
      acoes={
        <div className="bloco-acoes">
          <button type="button" className="botao" onClick={() => setMovimento('novo')}>
            Registrar aluguel ou custo
          </button>
          <MenuMais
            aria-label={`Mais ações de ${imovel.apelido}`}
            itens={[
              { rotulo: 'Registrar avaliação', aoAcionar: () => setAvaliacao('nova') },
              {
                rotulo: tarefaCriada ? 'Tarefa criada' : 'Próximo passo: criar tarefa de reavaliação',
                desabilitado: tarefaCriada,
                aoAcionar: () => {
                  store.executar(
                    (b, ctx) =>
                      criarTarefa(
                        b,
                        {
                          titulo: `Atualizar avaliação: ${imovel.apelido}`,
                          descricao: atual ? `Última avaliação em ${formatarData(atual.data)} (${atual.fonte}).` : 'Sem avaliação cadastrada.',
                          clienteId,
                          responsavelId: db.clientes.find((c) => c.id === clienteId)?.responsavelId ?? ctx.autorId,
                          tipo: 'atualizar_avaliacao_imovel',
                          prazo: null,
                          prioridade: 'media',
                          vinculo: { tipo: 'imovel', id: imovel.id },
                        },
                        ctx,
                      ).db,
                  )
                  setTarefaCriada(true)
                },
              },
            ]}
          />
        </div>
      }
    >
      <div className="grade grade-2">
        <div>
          <h3>
            Resultado em {formatarMes(mes)} <Natureza tipo="realizado" />
          </h3>
          <table className="tabela">
            <thead>
              <tr>
                <th />
                <th className="num">Parte do cliente</th>
                <th className="num">Imóvel (100%)</th>
              </tr>
            </thead>
            <tbody>
              {linhasResultado.map(([rot, a, b]) => (
                <tr key={rot} className={rot.startsWith('Resultado') || rot.startsWith('Caixa') ? 'total' : ''}>
                  <td>{rot}</td>
                  <td className="num">
                    <Dinheiro valor={a} />
                  </td>
                  <td className="num">
                    <Dinheiro valor={b} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mini suave mt-pequeno">
            Aluguel contratado: {contrato ? <Dinheiro valor={contrato.aluguelContratado} /> : 'sem contrato ativo'}. Cauções recebidas não são receita.
            {doCliente.mesesComVacancia > 0 ? ` Vacância no período: ${doCliente.mesesComVacancia} mês(es).` : ''}
          </p>
          <p className="mini suave">
            Últimos 6 meses (parte do cliente): resultado <Dinheiro valor={seisMeses.resultadoAntesFinanciamento} />; caixa após financiamento{' '}
            <Dinheiro valor={seisMeses.caixaAposFinanciamento} />.
          </p>
          <div className="ajuda mt-pequeno">
            <strong>Rendimento do aluguel:</strong> {rendimento.fracaoNoPeriodo === null ? 'não calculável' : formatarFracao(rendimento.fracaoNoPeriodo, 2)} no período, não anualizado.{' '}
            {legivel(rendimento.descricao, ocultarValores)}
          </div>
        </div>
        <div>
          <h3>Participações</h3>
          {!validacao.ok && <Aviso tom="negativo">{validacao.erro}</Aviso>}
          <ul className="lista-registros pequeno">
            {participacoes.map((p) => (
              <li key={p.id}>
                <span>
                  {nomeCli(p.clienteId)}: {formatarBp(p.participacaoBp)}
                </span>
                <span className="acoes-linha nao-imprimir">
                  <MenuMais
                    aria-label={`Mais ações para a participação de ${nomeCli(p.clienteId)}`}
                    itens={[
                      { rotulo: 'Alterar', aoAcionar: () => setParticipacao(p) },
                      {
                        rotulo: 'Excluir',
                        perigo: true,
                        aoAcionar: () =>
                          excluir({
                            alvo: { colecao: 'participacoesImovel', id: p.id },
                            titulo: 'Excluir participação',
                            descricao: (
                              <>
                                A participação de {nomeCli(p.clienteId)} ({formatarBp(p.participacaoBp)}) em {imovel.apelido} será excluída. O imóvel continua cadastrado para os
                                demais proprietários.
                              </>
                            ),
                            feito: 'Participação excluída',
                          }),
                      },
                    ]}
                  />
                </span>
              </li>
            ))}
          </ul>
          <p className="mini suave">Soma registrada: {formatarBp(validacao.somaBp)}. Responsabilidade econômica pela dívida não define responsabilidade jurídica.</p>
          <h3 className="mt">
            Avaliações <Natureza tipo="estimativa" />
          </h3>
          {avaliacoes.length === 0 ? (
            <p className="pequeno suave">Nenhuma avaliação registrada.</p>
          ) : (
            <table className="tabela">
              <tbody>
                {avaliacoes.map((a) => (
                  <tr key={a.id}>
                    <td className="num">{formatarData(a.data)}</td>
                    <td className="num">
                      <Dinheiro valor={a.valor} />
                    </td>
                    <td className="mini">{a.fonte}</td>
                    <td className="acoes-linha nao-imprimir">
                      <MenuMais
                        aria-label={`Mais ações para a avaliação de ${formatarData(a.data)}`}
                        itens={[
                          { rotulo: 'Editar', aoAcionar: () => setAvaliacao(a) },
                          {
                            rotulo: 'Excluir',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'avaliacoesImovel', id: a.id },
                                titulo: 'Excluir avaliação',
                                descricao: (
                                  <>
                                    Avaliação de {formatarData(a.data)}, <Dinheiro valor={a.valor} /> ({a.fonte}).
                                  </>
                                ),
                                feito: 'Avaliação excluída',
                              }),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mini suave mt-pequeno">
            Valor de aquisição: {imovel.valorAquisicao === null ? 'não informado' : <Dinheiro valor={imovel.valorAquisicao} />}
            {imovel.dataAquisicao ? ` em ${formatarData(imovel.dataAquisicao)}` : ''}. Valor fiscal: {imovel.valorFiscal === null ? 'não informado' : <Dinheiro valor={imovel.valorFiscal} />}. Valorização
            estimada não é dinheiro recebido.
          </p>
          {dividas.length > 0 && (
            <>
              <h3 className="mt">Financiamentos vinculados</h3>
              <ul className="pequeno ficha-lista-recuada">
                {dividas.map((d) => (
                  <li key={d.id}>
                    {nomeCli(d.clienteId)}: {d.credor} ({MODALIDADES_DIVIDA[d.modalidade]}), saldo atribuído {d.saldoDevedor === null ? 'desconhecido' : <Dinheiro valor={d.saldoDevedor} />}
                    {d.parcela !== null && (
                      <>
                        , parcela <Dinheiro valor={d.parcela} />
                      </>
                    )}
                    {d.responsabilidadeEconomicaBp !== null && `, responsabilidade econômica ${formatarBp(d.responsabilidadeEconomicaBp)}`}
                  </li>
                ))}
              </ul>
            </>
          )}
          {(contrato || vacancias.length > 0) && (
            <>
              <h3 className="mt">Locação</h3>
              {contrato && (
                <p className="pequeno">
                  Contrato desde {formatarData(contrato.inicio)}
                  {contrato.fim ? ` até ${formatarData(contrato.fim)}` : ''}; aluguel contratado <Dinheiro valor={contrato.aluguelContratado} /> por mês
                  {contrato.caucao !== null && (
                    <>
                      ; caução <Dinheiro valor={contrato.caucao} /> (a devolver)
                    </>
                  )}
                  .
                </p>
              )}
              {vacancias.map((v) => (
                <p key={v.id} className="pequeno">
                  <Etiqueta tom="alerta">Vacância</Etiqueta> {formatarData(v.inicio)} a {v.fim ? formatarData(v.fim) : 'atual'}
                  {v.motivo ? ` (${v.motivo})` : ''}
                </p>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="linha-entre mt">
        <h3 className="sem-margem">{todosMovimentos ? 'Todos os aluguéis e custos (imóvel inteiro)' : 'Aluguéis e custos dos últimos 6 meses (imóvel inteiro)'}</h3>
        {todos.length > recentes.length && (
          <button type="button" className="botao mini nao-imprimir" onClick={() => setTodosMovimentos((v) => !v)}>
            {todosMovimentos ? 'Mostrar só os últimos 6 meses' : `Mostrar todos (${todos.length})`}
          </button>
        )}
      </div>
      {movimentos.length === 0 ? (
        <p className="pequeno suave">{todos.length ? 'Nenhum movimento nos últimos 6 meses.' : 'Nenhum movimento registrado.'}</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Data</th>
                <th>Movimento</th>
                <th className="num">Valor pago ou recebido</th>
                <th>Referente a</th>
                <th>Rateio</th>
                <th className="acoes nao-imprimir">
                  <span className="visualmente-oculto">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {movimentos.map((m) => {
                const porMes = m.periodoReferencia === 'anual' ? equivalenteMensal(m.valorTotal, 'anual') : null
                return (
                  <tr key={m.id}>
                    <td className="num">{formatarData(m.data)}</td>
                    <td>
                      {MOVIMENTOS_IMOVEL[m.tipo]}
                      {m.descricao && <div className="mini suave">{m.descricao}</div>}
                    </td>
                    <td className="num">
                      <Dinheiro valor={m.valorTotal} />
                    </td>
                    <td>
                      {m.periodoReferencia ? PERIODOS_REFERENCIA_CURTOS[m.periodoReferencia] : <span className="suave">não informado</span>}
                      {porMes !== null && (
                        <div className="mini suave">
                          equivale a <Dinheiro valor={porMes} /> por mês
                        </div>
                      )}
                    </td>
                    <td className="mini">{m.rateio.modo === 'participacao' ? 'Pela participação' : 'Rateio informado'}</td>
                    <td className="acoes-linha nao-imprimir">
                      <MenuMais
                        aria-label={`Mais ações para ${MOVIMENTOS_IMOVEL[m.tipo]} em ${formatarData(m.data)}`}
                        itens={[
                          { rotulo: 'Editar', aoAcionar: () => setMovimento(m) },
                          {
                            rotulo: 'Excluir',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'movimentosImovel', id: m.id },
                                titulo: 'Excluir movimento',
                                descricao: (
                                  <>
                                    {MOVIMENTOS_IMOVEL[m.tipo]} de {formatarData(m.data)}, <Dinheiro valor={m.valorTotal} /> (imóvel inteiro). Ele sai do resultado do imóvel e do fluxo de
                                    cada proprietário.
                                  </>
                                ),
                                feito: 'Movimento excluído',
                              }),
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
      )}
      <p className="mini suave mt-pequeno">
        Cada movimento é registrado uma única vez no imóvel; a parte de cada proprietário entra no fluxo de caixa dele sem duplicar. O valor entra no mês em que foi
        pago ou recebido, mesmo quando se refere ao ano inteiro. Impostos não são calculados automaticamente.
      </p>
      <DataBase data={atual?.data ?? null} rotulo="Avaliação mais recente" />
      {avaliacao && (
        <FormAvaliacao imovelId={imovel.id} avaliacao={avaliacao === 'nova' ? null : avaliacao} hoje={hoje} aoFechar={() => setAvaliacao(null)} />
      )}
      {movimento && <FormMovimento imovel={imovel} movimento={movimento === 'novo' ? null : movimento} hoje={hoje} aoFechar={() => setMovimento(null)} />}
      {participacao && <FormParticipacao participacao={participacao} imovel={imovel} aoFechar={() => setParticipacao(null)} />}
      {dialogoExclusao}
    </Cartao>
  )
}

function FormAvaliacao({ imovelId, avaliacao, hoje, aoFechar }: { imovelId: Id; avaliacao: AvaliacaoImovel | null; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [data, setData] = useState(avaliacao?.data ?? hoje)
  const [valor, setValor] = useState(centavosParaCampo(avaliacao?.valor ?? null))
  const [fonte, setFonte] = useState(avaliacao?.fonte ?? '')
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!v.ok || v.valor <= 0) return setErro('Informe o valor estimado.')
    if (!fonte.trim()) return setErro('Informe a fonte da avaliação.')
    if (!data) return setErro('Informe a data da avaliação.')
    if (db.avaliacoesImovel.some((a) => a.imovelId === imovelId && a.data === data && a.id !== avaliacao?.id))
      return setErro('Já existe uma avaliação deste imóvel nesta data. Edite a avaliação existente.')
    const reg: AvaliacaoImovel = { id: avaliacao?.id ?? novoId('ava'), criadoEm: '', atualizadoEm: '', imovelId, data, valor: v.valor, fonte: fonte.trim() }
    store.executar((b, ctx) => salvarRegistro(b, 'avaliacoesImovel', reg, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={avaliacao ? 'Editar avaliação' : 'Registrar avaliação'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-avaliacao" className="botao primario">
            {avaliacao ? 'Salvar alterações' : 'Salvar avaliação'}
          </button>
        </>
      }
    >
      <form id="form-avaliacao" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Data da avaliação">
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Valor estimado do imóvel inteiro nesta data (R$)">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Fonte" className="inteiro">
          <input value={fonte} onChange={(e) => setFonte(e.target.value)} autoComplete="off" placeholder="Ex.: laudo, corretor, anúncio comparável…" />
        </Campo>
        <p className="ajuda inteiro">Avaliações ficam no histórico e não geram valorização automática. Avaliação maior não aumenta o caixa.</p>
      </form>
    </Modal>
  )
}

/** Período que o tipo costuma ter; vazio obriga a escolher (IPTU, seguro e tributos podem ser mensais ou anuais). */
const PERIODO_PADRAO: Record<TipoMovimentoImovel, PeriodoReferencia | ''> = {
  aluguel_recebido: 'mensal',
  administracao: 'mensal',
  condominio: 'mensal',
  iptu: '',
  seguro: '',
  tributo: '',
  manutencao: 'avulso',
  outro_custo: 'avulso',
  caucao_recebida: 'avulso',
  caucao_devolvida: 'avulso',
}

function FormMovimento({ imovel, movimento, hoje, aoFechar }: { imovel: Imovel; movimento: MovimentoImovel | null; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const { ocultarValores } = usePreferencias()
  const donos = db.participacoesImovel.filter((p) => p.imovelId === imovel.id)
  const [tipo, setTipo] = useState<TipoMovimentoImovel>(movimento?.tipo ?? 'aluguel_recebido')
  const [periodo, setPeriodo] = useState<PeriodoReferencia | ''>(movimento ? (movimento.periodoReferencia ?? '') : PERIODO_PADRAO.aluguel_recebido)
  const [periodoEscolhido, setPeriodoEscolhido] = useState(movimento?.periodoReferencia != null)
  const [data, setData] = useState(movimento?.data ?? hoje)
  const [valor, setValor] = useState(centavosParaCampo(movimento?.valorTotal ?? null))
  const [descricao, setDescricao] = useState(movimento?.descricao ?? '')
  const [modo, setModo] = useState<'participacao' | 'explicito'>(movimento?.rateio.modo ?? 'participacao')
  const [partes, setPartes] = useState<Record<Id, string>>(() =>
    movimento?.rateio.modo === 'explicito' ? Object.fromEntries(movimento.rateio.partes.map((p) => [p.clienteId, centavosParaCampo(p.valor)])) : {},
  )
  const [erro, setErro] = useState<string | null>(null)

  const recebimento = tipo === 'aluguel_recebido' || tipo === 'caucao_recebida'
  const verbo = recebimento ? 'recebido' : 'pago'
  const rotuloValor =
    periodo === 'mensal'
      ? `Valor de um mês, ${verbo} nesta data (R$)`
      : periodo === 'anual'
        ? `Valor do ano inteiro, ${verbo} nesta data (R$)`
        : `Valor ${verbo} nesta data (R$)`
  const valorLido = parseValorDigitado(valor)
  const porMes = periodo === 'anual' && valorLido.ok && valorLido.valor > 0 ? equivalenteMensal(valorLido.valor, 'anual') : null
  const ajudaValor =
    porMes !== null
      ? `Valor do imóvel inteiro. Entra todo no mês do pagamento e equivale a ${formatarMoeda(porMes, { ocultar: ocultarValores })} por mês.`
      : periodo === 'mensal' && (tipo === 'iptu' || tipo === 'seguro' || tipo === 'tributo')
        ? 'Valor do imóvel inteiro. Se for parcelado, registre cada parcela no mês em que foi paga.'
        : 'Valor do imóvel inteiro; a parte de cada proprietário sai do rateio abaixo.'

  function mudarTipo(novo: TipoMovimentoImovel) {
    setTipo(novo)
    if (!periodoEscolhido) setPeriodo(PERIODO_PADRAO[novo])
  }

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!periodo) return setErro(`Informe se o valor de ${MOVIMENTOS_IMOVEL[tipo]} corresponde a um mês, a um ano inteiro ou a um pagamento avulso.`)
    const v = parseValorDigitado(valor)
    if (!v.ok || v.valor <= 0) return setErro('Informe o valor do movimento.')
    if (!data) return setErro('Informe a data do pagamento ou recebimento.')
    let rateio: MovimentoImovel['rateio'] = { modo: 'participacao' }
    if (modo === 'explicito') {
      const lista = []
      for (const d of donos) {
        const texto = (partes[d.clienteId] ?? '').trim()
        if (!texto) return setErro('Informe a parte de cada proprietário (0 se ele não participou deste valor).')
        const p = parseValorDigitado(texto)
        if (!p.ok || p.valor < 0) return setErro('Valores do rateio inválidos.')
        lista.push({ clienteId: d.clienteId, valor: p.valor })
      }
      const somaPartes = lista.reduce((s, x) => s + x.valor, 0)
      if (somaPartes > v.valor) return setErro('O rateio informado passa do valor total.')
      // Só sobra parte sem dono quando há proprietários fora do painel (participações somam menos de 100%).
      const somaParticipacoes = donos.reduce((s, d) => s + d.participacaoBp, 0)
      if (somaPartes < v.valor && somaParticipacoes >= 10000)
        return setErro(
          `A soma das partes (${formatarMoeda(somaPartes, { ocultar: ocultarValores })}) precisa ser igual ao valor total (${formatarMoeda(v.valor, { ocultar: ocultarValores })}).`,
        )
      rateio = { modo: 'explicito', partes: lista }
    }
    const reg: MovimentoImovel = {
      id: movimento?.id ?? novoId('mov'),
      criadoEm: '',
      atualizadoEm: '',
      imovelId: imovel.id,
      data,
      tipo,
      valorTotal: v.valor,
      descricao: textoOuNull(descricao),
      rateio,
      periodoReferencia: periodo,
      origem: movimento?.origem ?? 'manual',
    }
    store.executar((b, ctx) => salvarRegistro(b, 'movimentosImovel', reg, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={movimento ? `Editar movimento: ${imovel.apelido}` : `Registrar aluguel ou custo: ${imovel.apelido}`}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-movimento" className="botao primario">
            {movimento ? 'Salvar alterações' : 'Registrar'}
          </button>
        </>
      }
    >
      <form id="form-movimento" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Tipo">
          <select value={tipo} onChange={(e) => mudarTipo(e.target.value as TipoMovimentoImovel)}>
            {opcoes(MOVIMENTOS_IMOVEL).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo={recebimento ? 'Data do recebimento' : 'Data do pagamento'}>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <fieldset className="campo inteiro grupo-campo">
          <legend className="rotulo-campo">Este valor corresponde a</legend>
          <div className="grupo-opcoes">
            {opcoes(PERIODOS_REFERENCIA).map(([v, r]) => (
              <label key={v}>
                <input
                  type="radio"
                  name="periodo-referencia"
                  value={v}
                  checked={periodo === v}
                  onChange={() => {
                    setPeriodo(v)
                    setPeriodoEscolhido(true)
                  }}
                />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        <Campo rotulo={rotuloValor} ajuda={ajudaValor}>
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Descrição">
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} autoComplete="off" placeholder="Ex.: IPTU 2026, parcela 3 de 10" />
        </Campo>
        <Campo
          rotulo="Rateio entre proprietários"
          className="inteiro"
          ajuda={modo === 'explicito' ? 'Preencha a parte de cada proprietário (0 se não participou). A soma precisa fechar o valor total.' : undefined}
        >
          <select value={modo} onChange={(e) => setModo(e.target.value as 'participacao' | 'explicito')}>
            <option value="participacao">Proporcional à participação</option>
            <option value="explicito">Valores informados por proprietário</option>
          </select>
        </Campo>
        {modo === 'explicito' &&
          donos.map((d) => (
            <Campo key={d.id} rotulo={`Parte de ${db.clientes.find((c) => c.id === d.clienteId)?.nome ?? d.clienteId} neste valor (R$)`}>
              <input inputMode="decimal" value={partes[d.clienteId] ?? ''} onChange={(e) => setPartes((p) => ({ ...p, [d.clienteId]: e.target.value }))} />
            </Campo>
          ))}
        <p className="ajuda inteiro">
          Registre aqui aluguel e custos uma única vez; eles entram no fluxo de cada proprietário pela parte dele. O valor conta no mês do pagamento, mesmo quando se
          refere ao ano inteiro. Pagamentos do financiamento são lançados na aba Dívidas (juros e amortização). Caução recebida não é receita.
        </p>
      </form>
    </Modal>
  )
}

function FormParticipacao({ participacao, imovel, aoFechar }: { participacao: ParticipacaoImovel; imovel: Imovel; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const nome = db.clientes.find((c) => c.id === participacao.clienteId)?.nome ?? 'Cadastro não encontrado'
  const [percentual, setPercentual] = useState(bpParaCampo(participacao.participacaoBp))
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const p = parsePercentualBR(percentual)
    if (!p.ok || p.valor <= 0 || p.valor > 100) return setErro('A participação deve ser maior que 0% e no máximo 100%.')
    const bp = percentualParaBp(p.valor)
    const outros = db.participacoesImovel.filter((x) => x.imovelId === imovel.id && x.id !== participacao.id).reduce((s, x) => s + x.participacaoBp, 0)
    if (outros + bp > 10000) return setErro(`Com os outros proprietários (${formatarBp(outros)}), a soma passaria de 100%.`)
    store.executar((b, ctx) => salvarRegistro(b, 'participacoesImovel', { ...participacao, participacaoBp: bp }, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={`Participação em ${imovel.apelido}`}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-participacao" className="botao primario">
            Salvar alterações
          </button>
        </>
      }
    >
      <form id="form-participacao" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo={`Participação de ${nome} (%)`} ajuda="Cota de propriedade no imóvel, não um valor em reais.">
          <input inputMode="decimal" value={percentual} onChange={(e) => setPercentual(e.target.value)} autoComplete="off" />
        </Campo>
      </form>
    </Modal>
  )
}

function FormImovel({
  clienteId,
  imovel,
  hoje,
  aoFechar,
  aoSalvar,
}: {
  clienteId: Id
  imovel: Imovel | null
  hoje: string
  aoFechar: () => void
  aoSalvar: (id: Id) => void
}) {
  const db = useDb()
  const store = useStore()
  const participacaoAtual = imovel ? (db.participacoesImovel.find((p) => p.imovelId === imovel.id && p.clienteId === clienteId) ?? null) : null
  const [apelido, setApelido] = useState(imovel?.apelido ?? '')
  const [tipo, setTipo] = useState<TipoImovel>(imovel?.tipo ?? 'apartamento')
  const [cidade, setCidade] = useState(imovel?.cidade ?? '')
  const [finalidade, setFinalidade] = useState<FinalidadeImovel>(imovel?.finalidade ?? 'moradia')
  const [ocupacao, setOcupacao] = useState<StatusOcupacao>(imovel?.statusOcupacao ?? 'ocupado_proprietario')
  const [participacao, setParticipacao] = useState(participacaoAtual ? bpParaCampo(participacaoAtual.participacaoBp) : '100')
  const [valor, setValor] = useState('')
  const [fonte, setFonte] = useState('')
  const [aquisicao, setAquisicao] = useState(centavosParaCampo(imovel?.valorAquisicao ?? null))
  const [dataAquisicao, setDataAquisicao] = useState(imovel?.dataAquisicao ?? '')
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!apelido.trim()) return setErro('Informe um apelido para o imóvel.')
    const p = parsePercentualBR(participacao)
    if (!p.ok || p.valor <= 0 || p.valor > 100) return setErro('Participação deve ser maior que 0% e no máximo 100%.')
    const bp = percentualParaBp(p.valor)
    if (imovel) {
      const outros = db.participacoesImovel.filter((x) => x.imovelId === imovel.id && x.id !== participacaoAtual?.id).reduce((s, x) => s + x.participacaoBp, 0)
      if (outros + bp > 10000) return setErro(`Com os outros proprietários (${formatarBp(outros)}), a soma passaria de 100%.`)
    }
    let valorCent: number | null = null
    if (!imovel && valor.trim()) {
      const v = parseValorDigitado(valor)
      if (!v.ok || v.valor <= 0) return setErro('Valor estimado inválido.')
      if (!fonte.trim()) return setErro('Informe a fonte da avaliação.')
      valorCent = v.valor
    }
    let aquisicaoCent: number | null = null
    if (aquisicao.trim()) {
      const v = parseValorDigitado(aquisicao)
      if (!v.ok || v.valor < 0) return setErro('Valor de aquisição inválido.')
      aquisicaoCent = v.valor
    }
    const registro: Imovel = {
      id: imovel?.id ?? novoId('imv'),
      criadoEm: '',
      atualizadoEm: '',
      apelido: apelido.trim(),
      tipo,
      cidade: textoOuNull(cidade),
      finalidade,
      statusOcupacao: ocupacao,
      valorAquisicao: aquisicaoCent,
      dataAquisicao: dataAquisicao || null,
      valorFiscal: imovel?.valorFiscal ?? null,
      observacoes: imovel?.observacoes ?? null,
    }
    const part: ParticipacaoImovel = participacaoAtual
      ? { ...participacaoAtual, participacaoBp: bp }
      : { id: novoId('par'), criadoEm: '', atualizadoEm: '', imovelId: registro.id, clienteId, participacaoBp: bp }
    store.executar((b, ctx) => {
      let base = salvarRegistro(salvarRegistro(b, 'imoveis', registro, ctx), 'participacoesImovel', part, ctx)
      if (valorCent !== null)
        base = salvarRegistro(base, 'avaliacoesImovel', { id: novoId('ava'), criadoEm: '', atualizadoEm: '', imovelId: registro.id, data: hoje, valor: valorCent, fonte: fonte.trim() }, ctx)
      return base
    })
    aoSalvar(registro.id)
    aoFechar()
  }
  return (
    <Modal
      titulo={imovel ? `Editar imóvel: ${imovel.apelido}` : 'Novo imóvel'}
      aberto
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-imovel" className="botao primario">
            {imovel ? 'Salvar alterações' : 'Cadastrar imóvel'}
          </button>
        </>
      }
    >
      <form id="form-imovel" className="formulario tres" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Apelido">
          <input value={apelido} onChange={(e) => setApelido(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoImovel)}>
            {opcoes(TIPOS_IMOVEL).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cidade">
          <input value={cidade} onChange={(e) => setCidade(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Finalidade">
          <select value={finalidade} onChange={(e) => setFinalidade(e.target.value as FinalidadeImovel)}>
            {opcoes(FINALIDADES_IMOVEL).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Ocupação">
          <select value={ocupacao} onChange={(e) => setOcupacao(e.target.value as StatusOcupacao)}>
            {opcoes(OCUPACAO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Participação deste cliente (%)" ajuda="Cota de propriedade, não um valor em reais.">
          <input inputMode="decimal" value={participacao} onChange={(e) => setParticipacao(e.target.value)} />
        </Campo>
        {!imovel && (
          <>
            <Campo rotulo="Valor estimado atual do imóvel inteiro (R$)" ajuda="Opcional. Em branco = sem avaliação.">
              <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
            </Campo>
            <Campo rotulo="Fonte da avaliação">
              <input value={fonte} onChange={(e) => setFonte(e.target.value)} autoComplete="off" />
            </Campo>
          </>
        )}
        <Campo rotulo="Valor de aquisição (R$)" ajuda="Preço pago na compra, não o saldo do financiamento.">
          <input inputMode="decimal" value={aquisicao} onChange={(e) => setAquisicao(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Data de aquisição">
          <input type="date" value={dataAquisicao} onChange={(e) => setDataAquisicao(e.target.value)} />
        </Campo>
        <p className="ajuda inteiro">
          {imovel
            ? 'Avaliações, aluguéis e custos são corrigidos no detalhe do imóvel, cada um com Editar e Excluir.'
            : 'Outros proprietários podem ser incluídos depois por importação de participações (CSV). A soma das participações não pode passar de 100%.'}
        </p>
      </form>
    </Modal>
  )
}
