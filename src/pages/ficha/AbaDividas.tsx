import { useMemo, useState, type SubmitEvent } from 'react'
import {
  compararRenegociacoes,
  margemMensal,
  novoId,
  parsePercentualBR,
  parseValorDigitado,
  percentualParaBp,
  resumoDividas,
  saldoDevedorPorCredor,
  simularDivida,
  simularEstrategia,
  taxaMensalFracao,
  type AjusteAcordado,
  type Diagnostico,
  type Divida,
  type Id,
  type Lancamento,
  type ModalidadeDivida,
  type PlanoDivida,
  type PropostaRenegociacao,
} from '../../domain'
import { criarTarefa, salvarRegistro, useDb, useStore } from '../../store'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { Aviso, Campo, Cartao, Dinheiro, Etiqueta, Kpi, MenuMais, Modal, ValorIndicador, Vazio } from '../../ui/componentes'
import { textoOuNull } from '../../ui/consultas'
import { bpParaCampo, centavosParaCampo, formatarData, formatarFracao, formatarMes, formatarMesLongo, formatarPercentual } from '../../ui/formato'
import { BarrasRanqueadas, GraficoLinha } from '../../ui/graficos'
import { MODALIDADES_DIVIDA, STATUS_PROPOSTA, opcoes } from '../../ui/rotulos'
import type { PropsAba } from './FichaCliente'

const NOMES_ESTRATEGIA = { custo: 'Maior custo primeiro', menor_saldo: 'Menor saldo primeiro', manual: 'Ordem manual' } as const

/** Credor + modalidade: distingue dívidas do mesmo credor. */
function rotuloDivida(d: Pick<Divida, 'credor' | 'modalidade'>): string {
  return `${d.credor} (${MODALIDADES_DIVIDA[d.modalidade]})`
}

/** Troca identificadores internos de dívidas citados em textos pelo nome legível. */
function semIds(texto: string, dividas: Divida[]): string {
  return dividas.reduce((t, d) => t.split(d.id).join(rotuloDivida(d)), texto)
}

function centavosOuNull(texto: string): number | null | 'erro' {
  if (!texto.trim()) return null
  const r = parseValorDigitado(texto)
  return r.ok ? r.valor : 'erro'
}

export function AbaDividas({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const store = useStore()
  const ids = useMemo(() => [cliente.id], [cliente.id])
  const dividas = db.dividas.filter((d) => d.clienteId === cliente.id)
  const plano = db.planosDivida.find((p) => p.clienteId === cliente.id) ?? null
  const diagnostico = db.diagnosticos.filter((d) => d.clienteId === cliente.id).sort((a, b) => a.data.localeCompare(b.data))[0] ?? null
  const resumo = useMemo(() => resumoDividas(db, ids, mes), [db, ids, mes])
  const margem = useMemo(() => margemMensal(db, cliente.id, mes), [db, cliente.id, mes])
  const [divida, setDivida] = useState<Divida | 'nova' | null>(null)
  const [pagamento, setPagamento] = useState<Divida | null>(null)
  const [editarPlano, setEditarPlano] = useState(false)
  const [editarDiag, setEditarDiag] = useState(false)
  const [proposta, setProposta] = useState<{ divida: Divida; proposta: PropostaRenegociacao | null } | null>(null)
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  const [valorEstrategia, setValorEstrategia] = useState(plano ? centavosParaCampo(plano.valorMensalReservado) : '')
  const [simulada, setSimulada] = useState<Id>(dividas[0]?.id ?? '')
  const [pagamentoSim, setPagamentoSim] = useState('')
  const [encargosSim, setEncargosSim] = useState('')
  const [mensagem, setMensagem] = useState<string | null>(null)

  const { estrategias, erroEstrategias } = useMemo(() => {
    const disponivel = parseValorDigitado(valorEstrategia)
    if (!dividas.length || !disponivel.ok || disponivel.valor <= 0) return { estrategias: [], erroEstrategias: null }
    const tipos: ('custo' | 'menor_saldo' | 'manual')[] = plano?.estrategia === 'manual' && plano.ordemManual.length ? ['custo', 'menor_saldo', 'manual'] : ['custo', 'menor_saldo']
    try {
      return {
        estrategias: tipos.map((estrategia) => simularEstrategia(db, cliente.id, { estrategia, ordemManual: plano?.ordemManual, valorMensalDisponivel: disponivel.valor })),
        erroEstrategias: null,
      }
    } catch (e) {
      // Registro inválido (ex.: importado com taxa impossível) não derruba a ficha.
      return { estrategias: [], erroEstrategias: e instanceof Error ? e.message : 'Dados inválidos em alguma dívida.' }
    }
  }, [db, cliente.id, dividas.length, valorEstrategia, plano])

  const dividaSim = dividas.find((d) => d.id === simulada) ?? null
  const simulacao = useMemo(() => {
    if (!dividaSim) return null
    try {
      const taxa = taxaMensalFracao(dividaSim)
      const pag = parseValorDigitado(pagamentoSim || centavosParaCampo(dividaSim.parcela))
      if (dividaSim.saldoDevedor === null) return { erro: 'Saldo desconhecido: informe o saldo para simular.' }
      if (taxa === null) return { erro: 'Taxa desconhecida: ausência de taxa não significa juros zero. Informe a taxa contratual ou use um cronograma informado.' }
      if (dividaSim.indexada) return { erro: 'Contrato indexado: a simulação automática assume taxa prefixada constante. Use o cronograma informado pelo credor.' }
      if (!pag.ok || pag.valor <= 0) return { erro: 'Informe o pagamento mensal para simular.' }
      // Encargos desconhecidos não viram zero: usa o cadastro ou um valor informado como hipótese desta simulação.
      let encargos = dividaSim.encargosMensais
      let hipotese = false
      if (encargosSim.trim()) {
        const e = parseValorDigitado(encargosSim)
        if (!e.ok || e.valor < 0) return { erro: 'Encargos da simulação: informe zero ou um valor positivo.' }
        encargos = e.valor
        hipotese = encargos !== dividaSim.encargosMensais
      }
      if (encargos === null) {
        return { erro: 'Encargos mensais desconhecidos: informe no campo acima um valor para esta simulação (0 se não houver) ou registre-os no cadastro da dívida.' }
      }
      const sim = simularDivida({ saldo: dividaSim.saldoDevedor, taxaMensalPct: taxa * 100, encargosMensais: encargos, pagamentoMensal: pag.valor, mesesMax: 360 })
      if (hipotese) sim.premissas.push('Encargos mensais informados nesta simulação como hipótese, não no cadastro da dívida.')
      return { sim }
    } catch (e) {
      return { erro: e instanceof Error ? `Não foi possível simular: ${e.message}` : 'Não foi possível simular com estes valores.' }
    }
  }, [dividaSim, pagamentoSim, encargosSim])

  const porCredor = useMemo(() => saldoDevedorPorCredor(db, cliente.id), [db, cliente.id])

  const propostasPorDivida = dividas
    .map((d) => ({ divida: d, propostas: db.propostasRenegociacao.filter((p) => p.dividaId === d.id), comparacao: compararRenegociacoes(db, d.id) }))
    .filter((x) => x.propostas.length > 0)

  return (
    <>
      <Cartao
        titulo="Diagnóstico inicial"
        subtitulo={diagnostico ? `Registrado em ${formatarData(diagnostico.data)}. Campos não informados ficam como desconhecidos.` : 'Ainda não registrado.'}
        acoes={
          <>
            <button type="button" className="botao" onClick={() => setEditarDiag(true)}>{diagnostico ? 'Editar diagnóstico' : 'Registrar diagnóstico'}</button>
            {diagnostico && (
              <MenuMais
                aria-label="Mais ações do diagnóstico"
                itens={[
                  {
                    rotulo: 'Excluir',
                    perigo: true,
                    aoAcionar: () =>
                      excluir({
                        alvo: { colecao: 'diagnosticos', id: diagnostico.id },
                        titulo: 'Excluir diagnóstico',
                        descricao: <>O diagnóstico registrado em {formatarData(diagnostico.data)} será excluído. Dívidas, orçamento e plano continuam como estão.</>,
                        feito: 'Diagnóstico excluído',
                      }),
                  },
                ]}
              />
            )}
          </>
        }
      >
        {diagnostico ? (
          <div className="grade grade-4 pequeno">
            <div><div className="suave">Composição familiar</div>{diagnostico.composicaoFamiliar ?? 'Não informada'}{diagnostico.dependentes !== null ? `; ${diagnostico.dependentes} dependente(s)` : ''}</div>
            <div><div className="suave">Renda líquida mensal</div>{diagnostico.rendaLiquidaMensal === null ? 'Não informada' : <Dinheiro valor={diagnostico.rendaLiquidaMensal} />}{diagnostico.variabilidadeRenda ? ` (${diagnostico.variabilidadeRenda})` : ''}</div>
            <div><div className="suave">Despesas essenciais / ajustáveis</div>{diagnostico.despesasEssenciaisMensais === null ? '—' : <Dinheiro valor={diagnostico.despesasEssenciaisMensais} />} / {diagnostico.gastosAjustaveisMensais === null ? '—' : <Dinheiro valor={diagnostico.gastosAjustaveisMensais} />}</div>
            <div><div className="suave">Reservas disponíveis</div>{diagnostico.reservasDisponiveis === null ? 'Não informadas' : <Dinheiro valor={diagnostico.reservasDisponiveis} />}</div>
            {diagnostico.objetivosPrioritarios && <div className="inteiro ficha-coluna-inteira"><span className="suave">Objetivos prioritários: </span>{diagnostico.objetivosPrioritarios}</div>}
          </div>
        ) : (
          <Vazio titulo="Registre o diagnóstico para começar o plano.">Composição familiar, renda e sua variabilidade, despesas essenciais, gastos ajustáveis, reservas, dívidas e objetivos.</Vazio>
        )}
      </Cartao>

      <div className="faixa-kpi">
        <Kpi
          rotulo="Dívida total"
          natureza="cadastrado"
          valor={<ValorIndicador status={resumo.total.status} valor={resumo.total.valor} />}
          nota={resumo.atrasadas ? `${resumo.atrasadas} com atraso` : undefined}
          ajuda="Saldo para quitação informado nas dívidas ativas, na data-base de cada contrato."
        />
        <Kpi
          rotulo="Serviço da dívida no mês"
          natureza="cadastrado"
          valor={<ValorIndicador status={resumo.servicoMensal.status} valor={resumo.servicoMensal.valor} />}
          ajuda="Soma das parcelas mínimas ou contratadas informadas nas dívidas ativas."
        />
        <Kpi
          rotulo="Parcelas ÷ renda líquida"
          valor={resumo.comprometimento.fracao === null ? 'Não calculável' : formatarFracao(resumo.comprometimento.fracao)}
          tom={resumo.comprometimento.fracao === null ? 'indisponivel' : 'normal'}
          ajuda={`${semIds(resumo.comprometimento.descricao, dividas)} Não há limite universal de endividamento: os indicadores descrevem números, sem decisão automática de crédito.`}
        />
        <Kpi
          rotulo="Margem para destinações"
          escopo={formatarMes(mes)}
          valor={margem.margem === null ? 'Não disponível' : <Dinheiro valor={margem.margem} sinal />}
          tom={margem.margem === null ? 'indisponivel' : margem.margem < 0 ? 'negativo' : 'normal'}
          ajuda={`Orçamento previsto de ${formatarMesLongo(mes)}: renda − gastos de vida − parcelas.`}
        />
      </div>
      {margem.deficit !== null && margem.deficit > 0 && (
        <Aviso tom="negativo">
          <strong>Déficit a resolver:</strong> <Dinheiro valor={margem.deficit} /> por mês pelo orçamento previsto. Antes de qualquer plano de investimento, registre as
          ações combinadas (redução de gastos, aumento de renda, renegociação). Capacidade adicional de aporte ou amortização: zero.
        </Aviso>
      )}
      {porCredor.itens.length + porCredor.semSaldo.length > 1 && (
        <Cartao
          titulo="Saldo devedor por credor"
          nivel={3}
          subtitulo={`Saldos informados, cada um na data-base da dívida.${porCredor.semSaldo.length ? ` Sem saldo informado (fora das barras): ${porCredor.semSaldo.map((x) => x.credor).join(', ')}.` : ''}`}
        >
          <BarrasRanqueadas
            itens={porCredor.itens.map((c) => ({ rotulo: c.dividas > 1 ? `${c.credor} (${c.dividas} dívidas)` : c.credor, valor: c.saldo }))}
            vazio="Nenhuma dívida com saldo informado."
          />
        </Cartao>
      )}

      <Cartao
        titulo="Dívidas cadastradas"
        subtitulo="Saldo para quitação, principal remanescente e soma das parcelas futuras são coisas diferentes; o que não foi informado fica como desconhecido."
        acoes={<button type="button" className="botao primario" onClick={() => setDivida('nova')}>Nova dívida</button>}
      >
        {mensagem && <Aviso tom="info">{mensagem}</Aviso>}
        {dividas.length === 0 ? (
          <Vazio titulo="Nenhuma dívida cadastrada." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Credor e modalidade</th>
                  <th className="num">Saldo para quitação</th>
                  <th className="num">Taxa contratual</th>
                  <th className="num">CET informado</th>
                  <th className="num">Parcela</th>
                  <th>Situação</th>
                  <th className="acoes"><span className="visualmente-oculto">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {dividas.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="forte">{d.credor}</div>
                      <div className="mini suave">
                        {MODALIDADES_DIVIDA[d.modalidade]}
                        {d.garantia ? `; garantia: ${d.garantia}` : ''}
                        {d.imovelId ? `; vinculada a ${db.imoveis.find((i) => i.id === d.imovelId)?.apelido ?? 'imóvel'}` : ''}
                      </div>
                    </td>
                    <td className="num">
                      {d.saldoDevedor === null ? <span className="suave">Desconhecido</span> : <Dinheiro valor={d.saldoDevedor} />}
                      <div className="mini suave">em {formatarData(d.dataBase)}</div>
                    </td>
                    <td className="num">{d.taxaPercentual === null ? <span className="suave">Desconhecida</span> : `${formatarPercentual(d.taxaPercentual)} ${d.periodicidadeTaxa === 'anual' ? 'a.a.' : d.periodicidadeTaxa === 'mensal' ? 'a.m.' : '(período não informado)'}`}</td>
                    <td className="num">{d.cetAnualPercentual === null ? '—' : `${formatarPercentual(d.cetAnualPercentual)} a.a.`}</td>
                    <td className="num">
                      {d.parcela === null ? '—' : <Dinheiro valor={d.parcela} />}
                      {d.prazoRestanteMeses !== null && <div className="mini suave">{d.prazoRestanteMeses} meses restantes</div>}
                    </td>
                    <td>
                      {d.diasAtraso ? <Etiqueta tom="negativo">{d.diasAtraso} dias de atraso</Etiqueta> : <Etiqueta tom="contorno">Em dia ou não informado</Etiqueta>}
                      {d.indexada && <div><Etiqueta tom="alerta">Indexada</Etiqueta></div>}
                    </td>
                    <td className="acoes">
                      <div className="bloco-acoes">
                        <button type="button" className="botao mini" onClick={() => setPagamento(d)}>
                          Registrar pagamento
                        </button>
                        <MenuMais
                          aria-label={`Mais ações para ${rotuloDivida(d)}`}
                          itens={[
                            { rotulo: 'Editar', aoAcionar: () => setDivida(d) },
                            { rotulo: 'Proposta de renegociação', aoAcionar: () => setProposta({ divida: d, proposta: null }) },
                            {
                              rotulo: 'Excluir',
                              perigo: true,
                              aoAcionar: () =>
                                excluir({
                                  alvo: { colecao: 'dividas', id: d.id },
                                  titulo: 'Excluir dívida',
                                  descricao: (
                                    <>
                                      {rotuloDivida(d)}, saldo {d.saldoDevedor === null ? 'desconhecido' : <Dinheiro valor={d.saldoDevedor} />} em {formatarData(d.dataBase)}. As propostas de
                                      renegociação dela também saem.
                                    </>
                                  ),
                                  feito: 'Dívida excluída',
                                  aoExcluir: () => {
                                    if (simulada === d.id) setSimulada('')
                                  },
                                }),
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {dividas.length > 0 && (
        <Cartao
          titulo="Plano de reorganização"
          subtitulo="Mudanças de gasto e renda acordadas com o cliente e valor mensal reservado para as dívidas."
          acoes={
            <>
              <button type="button" className="botao" onClick={() => setEditarPlano(true)}>{plano ? 'Editar plano' : 'Criar plano'}</button>
              {plano && (
                <MenuMais
                  aria-label="Mais ações do plano de reorganização"
                  itens={[
                    {
                      rotulo: 'Excluir',
                      perigo: true,
                      aoAcionar: () =>
                        excluir({
                          alvo: { colecao: 'planosDivida', id: plano.id },
                          titulo: 'Excluir plano de reorganização',
                          descricao: <>O plano iniciado em {formatarData(plano.dataInicio)}, com os ajustes acordados, será excluído. As dívidas continuam cadastradas.</>,
                          feito: 'Plano excluído',
                        }),
                    },
                  ]}
                />
              )}
            </>
          }
        >
          {plano ? (
            <div className="grade grade-3 pequeno">
              <div>
                <div className="suave">Valor mensal reservado</div>
                <div className="forte"><Dinheiro valor={plano.valorMensalReservado} /></div>
                <div className="mini suave">Desde {formatarData(plano.dataInicio)}</div>
              </div>
              <div>
                <div className="suave">Prioridade combinada</div>
                <div className="forte">{NOMES_ESTRATEGIA[plano.estrategia]}</div>
              </div>
              <div>
                <div className="suave">Ajustes acordados</div>
                {plano.ajustesAcordados.length === 0 ? 'Nenhum' : (
                  <ul className="ficha-lista-recuada">
                    {plano.ajustesAcordados.map((a, i) => (
                      <li key={i}>{a.tipo === 'reducao_gasto' ? 'Reduzir' : 'Aumentar renda'}: {a.descricao} (<Dinheiro valor={a.valorMensal} />/mês)</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <Vazio titulo="Nenhum plano registrado." />
          )}
          <h3 className="mt">Comparar estratégias</h3>
          <div className="linha">
            <Campo rotulo="Valor mensal disponível para as dívidas (R$)" ajuda="Inclui as parcelas mínimas de todas as dívidas; só a sobra vai para a prioridade.">
              <input inputMode="decimal" value={valorEstrategia} onChange={(e) => setValorEstrategia(e.target.value)} />
            </Campo>
          </div>
          {erroEstrategias ? (
            <Aviso tom="negativo">Não foi possível comparar: {erroEstrategias} Confira taxa, saldo e parcela das dívidas cadastradas.</Aviso>
          ) : estrategias.length === 0 ? (
            <p className="pequeno suave">Informe um valor mensal para comparar.</p>
          ) : (
            <div className="tabela-rolagem mt-pequeno">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Estratégia <span className="natureza projecao">Projeção</span></th>
                    <th>Cabe no valor?</th>
                    <th className="num">Meses para quitar tudo</th>
                    <th className="num">Juros totais projetados</th>
                    <th>Quitação por dívida</th>
                  </tr>
                </thead>
                <tbody>
                  {estrategias.map((e) => (
                    <tr key={e.estrategia}>
                      <td className="forte">{NOMES_ESTRATEGIA[e.estrategia]}</td>
                      <td>{e.viavel ? <Etiqueta tom="positivo">Sim</Etiqueta> : <><Etiqueta tom="negativo">Não</Etiqueta><div className="mini">Faltam <Dinheiro valor={e.faltaParaMinimos} /> para os mínimos</div></>}</td>
                      <td className="num">{e.mesesParaQuitarTudo ?? 'Sem quitação nas premissas'}</td>
                      <td className="num"><Dinheiro valor={e.totalJuros} /></td>
                      <td className="mini">
                        {e.porDivida
                          .map((p) => {
                            const div = dividas.find((d) => d.id === p.dividaId)
                            return `${div ? rotuloDivida(div) : p.dividaId}: ${p.naoQuita ? 'não quita' : p.quitaEmMeses === null ? '—' : `${p.quitaEmMeses} meses`}`
                          })
                          .join('; ')}
                        {e.excluidas.length > 0 && <div className="texto-alerta">Fora da projeção: {semIds(e.excluidas.map((x) => x.motivo).join(' '), dividas)}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {estrategias[0] && <div className="premissas">Premissas: {estrategias[0].premissas.join(' ')} Nenhuma regra serve para todos: custo, atraso, obrigações essenciais e garantias entram na decisão do consultor com o cliente.</div>}
        </Cartao>
      )}

      {dividas.length > 0 && (
        <Cartao titulo="Simulador de pagamento" subtitulo="Saldo, juros, encargos, pagamento e saldo final mês a mês.">
          <div className="linha">
            <Campo rotulo="Dívida">
              <select value={simulada} onChange={(e) => { setSimulada(e.target.value); setPagamentoSim(''); setEncargosSim('') }}>
                {dividas.map((d) => <option key={d.id} value={d.id}>{rotuloDivida(d)}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Pagamento mensal (R$)" ajuda="Padrão: parcela cadastrada.">
              <input inputMode="decimal" value={pagamentoSim} placeholder={centavosParaCampo(dividaSim?.parcela ?? null)} onChange={(e) => setPagamentoSim(e.target.value)} />
            </Campo>
            <Campo
              rotulo="Encargos mensais (R$)"
              ajuda={dividaSim?.encargosMensais === null ? 'Desconhecidos no cadastro: informe para simular (hipótese).' : 'Padrão: valor cadastrado.'}
            >
              <input inputMode="decimal" value={encargosSim} placeholder={centavosParaCampo(dividaSim?.encargosMensais ?? null)} onChange={(e) => setEncargosSim(e.target.value)} />
            </Campo>
          </div>
          {simulacao && 'erro' in simulacao && <Aviso>{simulacao.erro}</Aviso>}
          {simulacao && 'sim' in simulacao && simulacao.sim && (
            <>
              {simulacao.sim.naoQuita ? (
                <Aviso tom="negativo"><strong>Sem quitação nas premissas adotadas.</strong> {simulacao.sim.motivo ?? 'O pagamento não cobre juros e encargos.'}</Aviso>
              ) : (
                <Aviso tom="info">Quitação projetada em {simulacao.sim.quitaEmMeses} meses; total pago <Dinheiro valor={simulacao.sim.totalPago} />, dos quais juros <Dinheiro valor={simulacao.sim.totalJuros} /> e encargos <Dinheiro valor={simulacao.sim.totalEncargos} />.</Aviso>
              )}
              <GraficoLinha
                titulo="Saldo projetado da dívida"
                subtitulo={`R$ ao fim de cada mês, ${simulacao.sim.linhas.length} meses`}
                dados={simulacao.sim.linhas.slice(0, 120).map((l) => ({ rotulo: `${l.mes}`, valor: l.saldoFinal }))}
                nomeValor="Saldo final"
                projecao
                premissas={simulacao.sim.premissas}
              />
              <details className="mt-pequeno">
                <summary className="pequeno">Primeiros 12 meses em detalhe</summary>
                <table className="tabela mt-pequeno">
                  <thead><tr><th>Mês</th><th className="num">Saldo inicial</th><th className="num">Juros</th><th className="num">Encargos</th><th className="num">Pagamento</th><th className="num">Amortização</th><th className="num">Saldo final</th></tr></thead>
                  <tbody>
                    {simulacao.sim.linhas.slice(0, 12).map((l) => (
                      <tr key={l.mes}>
                        <td>{l.mes}</td>
                        <td className="num"><Dinheiro valor={l.saldoInicial} /></td>
                        <td className="num"><Dinheiro valor={l.juros} /></td>
                        <td className="num"><Dinheiro valor={l.encargos} /></td>
                        <td className="num"><Dinheiro valor={l.pagamento} /></td>
                        <td className="num"><Dinheiro valor={l.amortizacao} /></td>
                        <td className="num"><Dinheiro valor={l.saldoFinal} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
          <p className="mini suave mt-pequeno">A simulação não substitui os dados realizados. CET serve para comparar propostas e não substitui a taxa de amortização.</p>
        </Cartao>
      )}

      {propostasPorDivida.length > 0 && (
        <Cartao titulo="Propostas de renegociação" subtitulo="Uma parcela menor não prova redução do custo total. Descontos só como ofertas cadastradas, com fonte e data.">
          {propostasPorDivida.map(({ divida: d, propostas, comparacao }) => (
            <div key={d.id} className="mt-pequeno">
              <h3>{rotuloDivida(d)}</h3>
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead>
                    <tr><th>Proposta</th><th className="num">Entrada</th><th className="num">Parcelas</th><th className="num">CET</th><th className="num">Total futuro</th><th className="num">Efeito no caixa/mês</th><th>Situação</th><th className="acoes nao-imprimir"><span className="visualmente-oculto">Ações</span></th></tr>
                  </thead>
                  <tbody>
                    {propostas.map((p) => {
                      const c = comparacao.find((x) => x.propostaId === p.id)
                      return (
                        <tr key={p.id}>
                          <td>
                            {formatarData(p.data)}
                            <div className="mini suave">{p.fonte}{p.garantiaExigida ? `; garantia: ${p.garantiaExigida}` : ''}</div>
                            {p.descontoInformado !== null && <div className="mini">Desconto informado: <Dinheiro valor={p.descontoInformado} /></div>}
                          </td>
                          <td className="num">{p.entrada === null ? '—' : <Dinheiro valor={p.entrada} />}</td>
                          <td className="num">{p.quantidadeParcelas ?? '—'} × {p.valorParcela === null ? '—' : <Dinheiro valor={p.valorParcela} />}</td>
                          <td className="num">{p.cetAnualPercentual === null ? '—' : `${formatarPercentual(p.cetAnualPercentual)} a.a.`}</td>
                          <td className="num">{c?.totalFuturo == null ? 'Não calculável' : <Dinheiro valor={c.totalFuturo} />}</td>
                          <td className="num">{c?.efeitoCaixaMensal == null ? '—' : <Dinheiro valor={c.efeitoCaixaMensal} sinal />}</td>
                          <td>{STATUS_PROPOSTA[p.status]}{c && c.avisos.length > 0 && <div className="mini suave">{c.avisos.join(' ')}</div>}</td>
                          <td className="acoes-linha nao-imprimir">
                            <MenuMais
                              aria-label={`Mais ações para a proposta de ${formatarData(p.data)} (${p.fonte})`}
                              itens={[
                                { rotulo: 'Editar', aoAcionar: () => setProposta({ divida: d, proposta: p }) },
                                {
                                  rotulo: 'Excluir',
                                  perigo: true,
                                  aoAcionar: () =>
                                    excluir({
                                      alvo: { colecao: 'propostasRenegociacao', id: p.id },
                                      titulo: 'Excluir proposta',
                                      descricao: <>A proposta de {formatarData(p.data)} ({p.fonte}) para {rotuloDivida(d)} será excluída.</>,
                                      feito: 'Proposta excluída',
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
              <button
                type="button"
                className="botao mini mt-pequeno"
                onClick={() => {
                  store.executar((b, ctx) => criarTarefa(b, { titulo: `Acompanhar renegociação: ${rotuloDivida(d)}`, descricao: null, clienteId: cliente.id, responsavelId: cliente.responsavelId, tipo: 'acompanhar_renegociacao', prazo: null, prioridade: 'alta', vinculo: { tipo: 'divida', id: d.id } }, ctx).db)
                  setMensagem(`Tarefa “Acompanhar renegociação: ${rotuloDivida(d)}” criada na aba Tarefas.`)
                }}
              >
                Próximo passo: criar tarefa de acompanhamento
              </button>
            </div>
          ))}
        </Cartao>
      )}

      {divida && <FormDivida clienteId={cliente.id} divida={divida === 'nova' ? null : divida} hoje={agora.slice(0, 10)} aoFechar={() => setDivida(null)} />}
      {pagamento && <FormPagamento divida={pagamento} hoje={agora.slice(0, 10)} aoFechar={() => setPagamento(null)} aoConcluir={setMensagem} />}
      {editarPlano && <FormPlano clienteId={cliente.id} plano={plano} dividas={dividas} hoje={agora.slice(0, 10)} aoFechar={() => setEditarPlano(false)} />}
      {editarDiag && <FormDiagnostico clienteId={cliente.id} diagnostico={diagnostico} hoje={agora.slice(0, 10)} aoFechar={() => setEditarDiag(false)} />}
      {proposta && <FormProposta divida={proposta.divida} proposta={proposta.proposta} hoje={agora.slice(0, 10)} aoFechar={() => setProposta(null)} />}
      {dialogoExclusao}
    </>
  )
}

function Rodape({ form, aoFechar, rotulo }: { form: string; aoFechar: () => void; rotulo: string }) {
  return (
    <>
      <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
      <button type="submit" form={form} className="botao primario">{rotulo}</button>
    </>
  )
}

function FormDivida({ clienteId, divida, hoje, aoFechar }: { clienteId: Id; divida: Divida | null; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const imoveis = db.imoveis.filter((i) => db.participacoesImovel.some((p) => p.imovelId === i.id && p.clienteId === clienteId))
  const [f, setF] = useState({
    credor: divida?.credor ?? '',
    modalidade: (divida?.modalidade ?? 'emprestimo_pessoal') as ModalidadeDivida,
    saldo: centavosParaCampo(divida?.saldoDevedor ?? null),
    principal: centavosParaCampo(divida?.principalRemanescente ?? null),
    somaParcelas: centavosParaCampo(divida?.somaParcelasFuturas ?? null),
    dataBase: divida?.dataBase ?? hoje,
    taxa: divida?.taxaPercentual === null || divida?.taxaPercentual === undefined ? '' : String(divida.taxaPercentual).replace('.', ','),
    periodicidade: (divida?.periodicidadeTaxa ?? '') as 'mensal' | 'anual' | '',
    cet: divida?.cetAnualPercentual === null || divida?.cetAnualPercentual === undefined ? '' : String(divida.cetAnualPercentual).replace('.', ','),
    parcela: centavosParaCampo(divida?.parcela ?? null),
    diaVencimento: divida?.diaVencimento ? String(divida.diaVencimento) : '',
    prazo: divida?.prazoRestanteMeses !== null && divida?.prazoRestanteMeses !== undefined ? String(divida.prazoRestanteMeses) : '',
    atraso: divida?.diasAtraso !== null && divida?.diasAtraso !== undefined ? String(divida.diasAtraso) : '',
    encargos: centavosParaCampo(divida?.encargosMensais ?? null),
    encargosDescricao: divida?.encargosDescricao ?? '',
    garantia: divida?.garantia ?? '',
    imovelId: divida?.imovelId ?? '',
    responsabilidade: divida?.responsabilidadeEconomicaBp !== null && divida?.responsabilidadeEconomicaBp !== undefined ? bpParaCampo(divida.responsabilidadeEconomicaBp) : '',
    indexada: divida?.indexada ?? false,
    observacoes: divida?.observacoes ?? '',
  })
  const [erro, setErro] = useState<string | null>(null)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const inteiro = (t: string) => (t.trim() && Number.isInteger(Number(t)) && Number(t) >= 0 ? Number(t) : null)
  const percentual = (t: string): number | null | 'erro' => {
    if (!t.trim()) return null
    const r = parsePercentualBR(t)
    return r.ok ? r.valor : 'erro'
  }

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!f.credor.trim()) return setErro('Informe o credor.')
    const saldo = centavosOuNull(f.saldo), principal = centavosOuNull(f.principal), soma = centavosOuNull(f.somaParcelas), parcela = centavosOuNull(f.parcela), encargos = centavosOuNull(f.encargos)
    const taxa = percentual(f.taxa), cet = percentual(f.cet), resp = percentual(f.responsabilidade)
    if ([saldo, principal, soma, parcela, encargos, taxa, cet, resp].includes('erro')) return setErro('Confira os valores numéricos (use vírgula para decimais).')
    if (typeof resp === 'number' && (resp < 0 || resp > 100)) return setErro('Responsabilidade econômica entre 0% e 100%.')
    if (typeof taxa === 'number' && (!Number.isFinite(taxa) || taxa < 0)) return setErro('A taxa contratual deve ser zero ou positiva.')
    if (typeof cet === 'number' && (!Number.isFinite(cet) || cet < 0)) return setErro('O CET informado deve ser zero ou positivo.')
    if (typeof taxa === 'number' && !f.periodicidade) return setErro('Informe se a taxa contratual é ao mês ou ao ano.')
    const monetarios: [string, number | null | 'erro'][] = [['Saldo para quitação', saldo], ['Principal remanescente', principal], ['Soma das parcelas futuras', soma], ['Parcela', parcela], ['Encargos mensais', encargos]]
    const negativo = monetarios.find(([, v]) => typeof v === 'number' && v < 0)
    if (negativo) return setErro(`${negativo[0]} não pode ser negativo.`)
    const reg: Divida = {
      id: divida?.id ?? novoId('div'),
      criadoEm: '',
      atualizadoEm: '',
      clienteId,
      credor: f.credor.trim(),
      modalidade: f.modalidade,
      saldoDevedor: saldo as number | null,
      principalRemanescente: principal as number | null,
      somaParcelasFuturas: soma as number | null,
      dataBase: f.dataBase,
      taxaPercentual: taxa as number | null,
      periodicidadeTaxa: taxa === null || !f.periodicidade ? null : f.periodicidade,
      cetAnualPercentual: cet as number | null,
      parcela: parcela as number | null,
      diaVencimento: inteiro(f.diaVencimento),
      prazoRestanteMeses: inteiro(f.prazo),
      diasAtraso: inteiro(f.atraso),
      encargosMensais: encargos as number | null,
      encargosDescricao: textoOuNull(f.encargosDescricao),
      garantia: textoOuNull(f.garantia),
      imovelId: f.imovelId || null,
      obrigacaoOrigemId: divida?.obrigacaoOrigemId ?? null,
      responsabilidadeEconomicaBp: typeof resp === 'number' ? percentualParaBp(resp) : null,
      prioridade: divida?.prioridade ?? null,
      indexada: f.indexada,
      observacoes: textoOuNull(f.observacoes),
      origem: divida?.origem ?? 'manual',
    }
    store.executar((b, ctx) => salvarRegistro(b, 'dividas', reg, ctx))
    aoFechar()
  }

  return (
    <Modal titulo={divida ? 'Editar dívida' : 'Nova dívida'} aberto aoFechar={aoFechar} largo rodape={<Rodape form="form-divida" aoFechar={aoFechar} rotulo="Salvar dívida" />}>
      <form id="form-divida" className="formulario tres" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Credor"><input value={f.credor} onChange={(e) => set('credor', e.target.value)} autoComplete="off" /></Campo>
        <Campo rotulo="Modalidade">
          <select value={f.modalidade} onChange={(e) => set('modalidade', e.target.value as ModalidadeDivida)}>
            {opcoes(MODALIDADES_DIVIDA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Data-base dos valores"><input type="date" value={f.dataBase} onChange={(e) => set('dataBase', e.target.value)} /></Campo>
        <Campo rotulo="Saldo para quitação (R$)" ajuda="Em branco = desconhecido."><input inputMode="decimal" value={f.saldo} onChange={(e) => set('saldo', e.target.value)} /></Campo>
        <Campo rotulo="Principal remanescente (R$)"><input inputMode="decimal" value={f.principal} onChange={(e) => set('principal', e.target.value)} /></Campo>
        <Campo rotulo="Soma das parcelas futuras (R$)"><input inputMode="decimal" value={f.somaParcelas} onChange={(e) => set('somaParcelas', e.target.value)} /></Campo>
        <Campo rotulo="Taxa contratual (%)" ajuda="Ao mês ou ao ano, conforme o campo ao lado. Em branco = desconhecida (não é zero)."><input inputMode="decimal" value={f.taxa} onChange={(e) => set('taxa', e.target.value)} /></Campo>
        <Campo rotulo="Periodicidade da taxa">
          <select value={f.periodicidade} onChange={(e) => set('periodicidade', e.target.value as 'mensal' | 'anual' | '')}>
            <option value="">Escolha…</option>
            <option value="mensal">Ao mês</option>
            <option value="anual">Ao ano</option>
          </select>
        </Campo>
        <Campo rotulo="CET informado (% a.a.)"><input inputMode="decimal" value={f.cet} onChange={(e) => set('cet', e.target.value)} /></Campo>
        <Campo rotulo="Parcela mínima ou contratada, por mês (R$)"><input inputMode="decimal" value={f.parcela} onChange={(e) => set('parcela', e.target.value)} /></Campo>
        <Campo rotulo="Dia de vencimento"><input type="number" min={1} max={31} value={f.diaVencimento} onChange={(e) => set('diaVencimento', e.target.value)} /></Campo>
        <Campo rotulo="Prazo restante (meses)"><input type="number" min={0} value={f.prazo} onChange={(e) => set('prazo', e.target.value)} /></Campo>
        <Campo rotulo="Dias de atraso"><input type="number" min={0} value={f.atraso} onChange={(e) => set('atraso', e.target.value)} /></Campo>
        <Campo rotulo="Encargos mensais conhecidos (R$)" ajuda="Em branco = desconhecidos; 0 = sem encargos."><input inputMode="decimal" value={f.encargos} onChange={(e) => set('encargos', e.target.value)} /></Campo>
        <Campo rotulo="Descrição dos encargos"><input value={f.encargosDescricao} onChange={(e) => set('encargosDescricao', e.target.value)} /></Campo>
        <Campo rotulo="Garantia"><input value={f.garantia} onChange={(e) => set('garantia', e.target.value)} /></Campo>
        <Campo rotulo="Imóvel vinculado">
          <select value={f.imovelId} onChange={(e) => set('imovelId', e.target.value)}>
            <option value="">Nenhum</option>
            {imoveis.map((i) => <option key={i.id} value={i.id}>{i.apelido}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Responsabilidade econômica (%)" ajuda="Atribuição econômica; não define responsabilidade jurídica."><input inputMode="decimal" value={f.responsabilidade} onChange={(e) => set('responsabilidade', e.target.value)} /></Campo>
        <label className="campo-check inteiro"><input type="checkbox" checked={f.indexada} onChange={(e) => set('indexada', e.target.checked)} /> Contrato indexado (exige cronograma informado para simular)</label>
        <Campo rotulo="Observações" className="inteiro"><textarea value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} rows={2} /></Campo>
      </form>
    </Modal>
  )
}

function FormPagamento({ divida, hoje, aoFechar, aoConcluir }: { divida: Divida; hoje: string; aoFechar: () => void; aoConcluir: (m: string) => void }) {
  const db = useDb()
  const store = useStore()
  const [data, setData] = useState(hoje)
  const [total, setTotal] = useState(centavosParaCampo(divida.parcela))
  const [juros, setJuros] = useState('')
  const [encargos, setEncargos] = useState('')
  const [atualizarSaldo, setAtualizarSaldo] = useState(divida.saldoDevedor !== null)
  const [erro, setErro] = useState<string | null>(null)
  const categoria = db.categorias.find((c) => c.grupo === 'custo_financeiro' && c.ativa)?.id ?? null
  const t = parseValorDigitado(total), j = parseValorDigitado(juros || '0'), e = parseValorDigitado(encargos || '0')
  const principal = t.ok && j.ok && e.ok ? t.valor - j.valor - e.valor : null

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!t.ok || t.valor <= 0) return setErro('Informe o valor total pago.')
    if (!j.ok || !e.ok || j.valor < 0 || e.valor < 0) return setErro('Juros e encargos devem ser zero ou positivos.')
    if (principal === null || principal < 0) return setErro('Juros e encargos não podem passar do valor pago.')
    const grupo = novoId('pag')
    const base = { criadoEm: '', atualizadoEm: '', clienteId: divida.clienteId, data, origem: 'manual' as const, naturezaDespesa: null, dividaId: divida.id, imovelId: divida.imovelId, ativoId: null, posicaoId: null, metaId: null, faturaId: null, grupoPagamentoId: grupo }
    const itens: Lancamento[] = []
    if (j.valor > 0) itens.push({ ...base, id: novoId('lan'), tipo: 'despesa', categoriaId: categoria, valor: j.valor, descricao: `Juros: ${rotuloDivida(divida)}`, componentePagamento: 'juros' })
    if (e.valor > 0) itens.push({ ...base, id: novoId('lan'), tipo: 'despesa', categoriaId: categoria, valor: e.valor, descricao: `Encargos: ${rotuloDivida(divida)}`, componentePagamento: 'encargos' })
    if (principal > 0) itens.push({ ...base, id: novoId('lan'), tipo: 'amortizacao_divida', categoriaId: null, valor: principal, descricao: `Amortização: ${rotuloDivida(divida)}`, componentePagamento: 'principal' })
    store.executar((b, ctx) => {
      let novo = b
      for (const it of itens) novo = salvarRegistro(novo, 'lancamentos', it, ctx)
      if (atualizarSaldo && divida.saldoDevedor !== null) novo = salvarRegistro(novo, 'dividas', { ...divida, saldoDevedor: Math.max(0, divida.saldoDevedor - principal), dataBase: data }, ctx)
      return novo
    })
    aoConcluir(`Pagamento registrado em ${itens.length} lançamento(s) ligados entre si: juros e encargos como despesa, principal como amortização.`)
    aoFechar()
  }

  return (
    <Modal titulo={`Registrar pagamento: ${rotuloDivida(divida)}`} aberto aoFechar={aoFechar} rodape={<Rodape form="form-pagamento" aoFechar={aoFechar} rotulo="Registrar" />}>
      <form id="form-pagamento" className="formulario" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Data do pagamento"><input type="date" value={data} onChange={(ev) => setData(ev.target.value)} /></Campo>
        <Campo rotulo="Valor total pago (R$)"><input inputMode="decimal" value={total} onChange={(ev) => setTotal(ev.target.value)} /></Campo>
        <Campo rotulo="Parte de juros (R$)"><input inputMode="decimal" value={juros} onChange={(ev) => setJuros(ev.target.value)} /></Campo>
        <Campo rotulo="Parte de encargos (R$)"><input inputMode="decimal" value={encargos} onChange={(ev) => setEncargos(ev.target.value)} /></Campo>
        <p className="ajuda inteiro">
          Principal (amortização): {principal === null ? '—' : <Dinheiro valor={principal} />}. A parcela se divide em principal e juros: juros e encargos são despesa; a
          amortização reduz caixa e dívida, mas não é despesa. Assim nada é contado duas vezes.
        </p>
        {divida.saldoDevedor !== null && (
          <label className="campo-check inteiro"><input type="checkbox" checked={atualizarSaldo} onChange={(ev) => setAtualizarSaldo(ev.target.checked)} /> Reduzir o saldo cadastrado pelo principal pago e atualizar a data-base</label>
        )}
      </form>
    </Modal>
  )
}

function FormPlano({ clienteId, plano, dividas, hoje, aoFechar }: { clienteId: Id; plano: PlanoDivida | null; dividas: Divida[]; hoje: string; aoFechar: () => void }) {
  const store = useStore()
  const [valor, setValor] = useState(centavosParaCampo(plano?.valorMensalReservado ?? null))
  const [estrategia, setEstrategia] = useState<PlanoDivida['estrategia']>(plano?.estrategia ?? 'custo')
  const [ordem, setOrdem] = useState<Id[]>(plano?.ordemManual.length ? plano.ordemManual : dividas.map((d) => d.id))
  const [ajustes, setAjustes] = useState<AjusteAcordado[]>(plano?.ajustesAcordados ?? [])
  const [novoAjuste, setNovoAjuste] = useState({ descricao: '', tipo: 'reducao_gasto' as AjusteAcordado['tipo'], valor: '' })
  const [observacoes, setObservacoes] = useState(plano?.observacoes ?? '')
  const [erro, setErro] = useState<string | null>(null)

  function mover(i: number, d: -1 | 1) {
    setOrdem((o) => {
      const n = [...o]
      const j = i + d
      if (j < 0 || j >= n.length) return o
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  }

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!v.ok || v.valor < 0) return setErro('Informe o valor mensal reservado.')
    const reg: PlanoDivida = { id: plano?.id ?? novoId('pld'), criadoEm: '', atualizadoEm: '', clienteId, dataInicio: plano?.dataInicio ?? hoje, valorMensalReservado: v.valor, estrategia, ordemManual: estrategia === 'manual' ? ordem : [], ajustesAcordados: ajustes, observacoes: textoOuNull(observacoes) }
    store.executar((b, ctx) => salvarRegistro(b, 'planosDivida', reg, ctx))
    aoFechar()
  }

  return (
    <Modal titulo="Plano de reorganização" aberto aoFechar={aoFechar} largo rodape={<Rodape form="form-plano" aoFechar={aoFechar} rotulo="Salvar plano" />}>
      <form id="form-plano" className="formulario" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Valor mensal reservado para dívidas (R$)"><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        <Campo rotulo="Prioridade combinada">
          <select value={estrategia} onChange={(e) => setEstrategia(e.target.value as PlanoDivida['estrategia'])}>
            {Object.entries(NOMES_ESTRATEGIA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        {estrategia === 'manual' && (
          <div className="inteiro">
            <p className="pequeno forte">Ordem de prioridade</p>
            <ol className="pequeno">
              {ordem.map((id, i) => (
                <li key={id}>
                  {(() => { const dv = dividas.find((d) => d.id === id); return dv ? rotuloDivida(dv) : id })()}{' '}
                  <button type="button" className="botao mini fantasma" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
                  <button type="button" className="botao mini fantasma" onClick={() => mover(i, 1)} aria-label="Descer">↓</button>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="inteiro">
          <p className="pequeno forte">Ajustes acordados com o cliente</p>
          <ul className="pequeno">
            {ajustes.map((a, i) => (
              <li key={i}>
                {a.tipo === 'reducao_gasto' ? 'Reduzir' : 'Aumentar renda'}: {a.descricao} (<Dinheiro valor={a.valorMensal} />/mês){' '}
                <button type="button" className="botao mini fantasma" onClick={() => setAjustes((l) => l.filter((_, j) => j !== i))}>Remover</button>
              </li>
            ))}
          </ul>
          <div className="linha">
            <select className="entrada ficha-entrada-auto" value={novoAjuste.tipo} onChange={(e) => setNovoAjuste((n) => ({ ...n, tipo: e.target.value as AjusteAcordado['tipo'] }))} aria-label="Tipo de ajuste">
              <option value="reducao_gasto">Redução de gasto</option>
              <option value="aumento_renda">Aumento de renda</option>
            </select>
            <input className="entrada ficha-entrada-flex" placeholder="Descrição" value={novoAjuste.descricao} onChange={(e) => setNovoAjuste((n) => ({ ...n, descricao: e.target.value }))} aria-label="Descrição do ajuste" />
            <input className="entrada ficha-entrada-valor" inputMode="decimal" placeholder="R$/mês" value={novoAjuste.valor} onChange={(e) => setNovoAjuste((n) => ({ ...n, valor: e.target.value }))} aria-label="Valor mensal do ajuste" />
            <button
              type="button"
              className="botao mini"
              onClick={() => {
                const v = parseValorDigitado(novoAjuste.valor)
                if (!novoAjuste.descricao.trim() || !v.ok || v.valor <= 0) return
                setAjustes((l) => [...l, { descricao: novoAjuste.descricao.trim(), tipo: novoAjuste.tipo, valorMensal: v.valor }])
                setNovoAjuste({ descricao: '', tipo: novoAjuste.tipo, valor: '' })
              }}
            >
              Adicionar
            </button>
          </div>
        </div>
        <Campo rotulo="Observações" className="inteiro"><textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} /></Campo>
      </form>
    </Modal>
  )
}

function FormDiagnostico({ clienteId, diagnostico, hoje, aoFechar }: { clienteId: Id; diagnostico: Diagnostico | null; hoje: string; aoFechar: () => void }) {
  const store = useStore()
  const [f, setF] = useState({
    composicao: diagnostico?.composicaoFamiliar ?? '',
    dependentes: diagnostico?.dependentes !== null && diagnostico?.dependentes !== undefined ? String(diagnostico.dependentes) : '',
    renda: centavosParaCampo(diagnostico?.rendaLiquidaMensal ?? null),
    variabilidade: diagnostico?.variabilidadeRenda ?? '',
    essenciais: centavosParaCampo(diagnostico?.despesasEssenciaisMensais ?? null),
    ajustaveis: centavosParaCampo(diagnostico?.gastosAjustaveisMensais ?? null),
    reservas: centavosParaCampo(diagnostico?.reservasDisponiveis ?? null),
    objetivos: diagnostico?.objetivosPrioritarios ?? '',
    observacoes: diagnostico?.observacoes ?? '',
  })
  const [erro, setErro] = useState<string | null>(null)
  const set = <K extends keyof typeof f>(k: K, v: string) => setF((x) => ({ ...x, [k]: v }))

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const renda = centavosOuNull(f.renda), ess = centavosOuNull(f.essenciais), aj = centavosOuNull(f.ajustaveis), res = centavosOuNull(f.reservas)
    if ([renda, ess, aj, res].includes('erro')) return setErro('Confira os valores (vírgula para decimais).')
    const dep = f.dependentes.trim() ? Number(f.dependentes) : null
    const reg: Diagnostico = {
      id: diagnostico?.id ?? novoId('dia'),
      criadoEm: '',
      atualizadoEm: '',
      clienteId,
      data: diagnostico?.data ?? hoje,
      composicaoFamiliar: textoOuNull(f.composicao),
      dependentes: dep !== null && Number.isInteger(dep) && dep >= 0 ? dep : null,
      rendaLiquidaMensal: renda as number | null,
      variabilidadeRenda: (f.variabilidade || null) as Diagnostico['variabilidadeRenda'],
      despesasEssenciaisMensais: ess as number | null,
      gastosAjustaveisMensais: aj as number | null,
      reservasDisponiveis: res as number | null,
      objetivosPrioritarios: textoOuNull(f.objetivos),
      observacoes: textoOuNull(f.observacoes),
    }
    store.executar((b, ctx) => salvarRegistro(b, 'diagnosticos', reg, ctx))
    aoFechar()
  }

  return (
    <Modal titulo="Diagnóstico inicial" aberto aoFechar={aoFechar} largo rodape={<Rodape form="form-diagnostico" aoFechar={aoFechar} rotulo="Salvar diagnóstico" />}>
      <form id="form-diagnostico" className="formulario tres" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Composição familiar"><input value={f.composicao} onChange={(e) => set('composicao', e.target.value)} /></Campo>
        <Campo rotulo="Dependentes"><input type="number" min={0} value={f.dependentes} onChange={(e) => set('dependentes', e.target.value)} /></Campo>
        <Campo rotulo="Variabilidade da renda">
          <select value={f.variabilidade} onChange={(e) => set('variabilidade', e.target.value)}>
            <option value="">Não informada</option>
            <option value="fixa">Fixa</option>
            <option value="variavel">Variável</option>
            <option value="mista">Mista</option>
          </select>
        </Campo>
        <Campo rotulo="Renda líquida mensal (R$)"><input inputMode="decimal" value={f.renda} onChange={(e) => set('renda', e.target.value)} /></Campo>
        <Campo rotulo="Despesas essenciais (R$/mês)"><input inputMode="decimal" value={f.essenciais} onChange={(e) => set('essenciais', e.target.value)} /></Campo>
        <Campo rotulo="Gastos ajustáveis (R$/mês)"><input inputMode="decimal" value={f.ajustaveis} onChange={(e) => set('ajustaveis', e.target.value)} /></Campo>
        <Campo rotulo="Reservas disponíveis, saldo atual (R$)"><input inputMode="decimal" value={f.reservas} onChange={(e) => set('reservas', e.target.value)} /></Campo>
        <Campo rotulo="Objetivos prioritários" className="inteiro"><input value={f.objetivos} onChange={(e) => set('objetivos', e.target.value)} /></Campo>
        <Campo rotulo="Observações" className="inteiro"><textarea value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} rows={2} /></Campo>
        <p className="ajuda inteiro">Campos em branco ficam como “não informado”; nenhum valor é preenchido automaticamente.</p>
      </form>
    </Modal>
  )
}

function FormProposta({ divida, proposta, hoje, aoFechar }: { divida: Divida; proposta: PropostaRenegociacao | null; hoje: string; aoFechar: () => void }) {
  const store = useStore()
  const [f, setF] = useState({
    data: proposta?.data ?? hoje,
    fonte: proposta?.fonte ?? '',
    entrada: centavosParaCampo(proposta?.entrada ?? null),
    parcela: centavosParaCampo(proposta?.valorParcela ?? null),
    quantidade: proposta?.quantidadeParcelas != null ? String(proposta.quantidadeParcelas) : '',
    cet: proposta?.cetAnualPercentual != null ? String(proposta.cetAnualPercentual).replace('.', ',') : '',
    custos: centavosParaCampo(proposta?.custosAdicionais ?? null),
    desconto: centavosParaCampo(proposta?.descontoInformado ?? null),
    garantia: proposta?.garantiaExigida ?? '',
    observacoes: proposta?.observacoes ?? '',
    status: proposta?.status ?? ('recebida' as PropostaRenegociacao['status']),
  })
  const [erro, setErro] = useState<string | null>(null)
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!f.fonte.trim()) return setErro('Informe a fonte da proposta (quem ofereceu e por qual canal).')
    const entrada = centavosOuNull(f.entrada), parcela = centavosOuNull(f.parcela), custos = centavosOuNull(f.custos), desconto = centavosOuNull(f.desconto)
    if ([entrada, parcela, custos, desconto].includes('erro')) return setErro('Confira os valores.')
    const cet = f.cet.trim() ? parsePercentualBR(f.cet) : null
    if (cet && !cet.ok) return setErro('CET inválido.')
    const qtd = f.quantidade.trim() ? Number(f.quantidade) : null
    const reg: PropostaRenegociacao = {
      id: proposta?.id ?? novoId('pro'), criadoEm: '', atualizadoEm: '', dividaId: divida.id, clienteId: divida.clienteId, data: f.data, fonte: f.fonte.trim(),
      entrada: entrada as number | null, valorParcela: parcela as number | null, quantidadeParcelas: qtd !== null && Number.isInteger(qtd) && qtd > 0 ? qtd : null,
      cetAnualPercentual: cet && cet.ok ? cet.valor : null, custosAdicionais: custos as number | null, descontoInformado: desconto as number | null,
      garantiaExigida: textoOuNull(f.garantia), status: f.status, observacoes: textoOuNull(f.observacoes),
    }
    store.executar((b, ctx) => salvarRegistro(b, 'propostasRenegociacao', reg, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={`${proposta ? 'Editar proposta' : 'Proposta de renegociação'}: ${rotuloDivida(divida)}`}
      aberto
      aoFechar={aoFechar}
      largo
      rodape={<Rodape form="form-proposta" aoFechar={aoFechar} rotulo={proposta ? 'Salvar alterações' : 'Cadastrar proposta'} />}
    >
      <form id="form-proposta" className="formulario tres" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Data da oferta"><input type="date" value={f.data} onChange={(e) => set('data', e.target.value)} /></Campo>
        <Campo rotulo="Fonte"><input value={f.fonte} onChange={(e) => set('fonte', e.target.value)} placeholder="Ex.: e-mail do credor" /></Campo>
        <Campo rotulo="Entrada, paga uma vez (R$)"><input inputMode="decimal" value={f.entrada} onChange={(e) => set('entrada', e.target.value)} /></Campo>
        <Campo rotulo="Valor de cada parcela mensal (R$)"><input inputMode="decimal" value={f.parcela} onChange={(e) => set('parcela', e.target.value)} /></Campo>
        <Campo rotulo="Quantidade de parcelas"><input type="number" min={1} value={f.quantidade} onChange={(e) => set('quantidade', e.target.value)} /></Campo>
        <Campo rotulo="CET informado (% a.a.)"><input inputMode="decimal" value={f.cet} onChange={(e) => set('cet', e.target.value)} /></Campo>
        <Campo rotulo="Custos adicionais, total da oferta (R$)"><input inputMode="decimal" value={f.custos} onChange={(e) => set('custos', e.target.value)} /></Campo>
        <Campo rotulo="Desconto oferecido, total (R$)" ajuda="Só se constar da oferta."><input inputMode="decimal" value={f.desconto} onChange={(e) => set('desconto', e.target.value)} /></Campo>
        <Campo rotulo="Garantia exigida"><input value={f.garantia} onChange={(e) => set('garantia', e.target.value)} /></Campo>
        <Campo rotulo="Situação">
          <select value={f.status} onChange={(e) => setF((x) => ({ ...x, status: e.target.value as PropostaRenegociacao['status'] }))}>
            {opcoes(STATUS_PROPOSTA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Observações" className="inteiro"><textarea value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} rows={2} /></Campo>
      </form>
    </Modal>
  )
}
