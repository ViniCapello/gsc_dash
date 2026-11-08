import { useMemo, useState, type SubmitEvent } from 'react'
import {
  aporteNecessario,
  cenarioPlanoAtual,
  coberturaReserva,
  distribuirMargem,
  margemMensal,
  mesesParaMeta,
  necessidadeTotalAportes,
  novoId,
  orcamentoPorMes,
  parsePercentualBR,
  parseValorDigitado,
  periodoDoMes,
  posicoesAtuais,
  progressoMeta,
  resumoFluxo,
  saldoProjetado,
  serieProjecao,
  simularCenario,
  taxaMensalDasPremissas,
  validarAlocacoes,
  type AlocacaoMeta,
  type Cenario,
  type CategoriaMeta,
  type Id,
  type Meta,
  type PremissasRetorno,
  type RevisaoMensal,
} from '../../domain'
import { excluirRegistro, salvarRegistro, useDb, useStore } from '../../store'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { Aviso, BarraProgresso, Campo, Cartao, Dinheiro, Etiqueta, Kpi, MenuMais, Modal, Natureza, Vazio } from '../../ui/componentes'
import { textoOuNull, useMapas, nomeResponsavel } from '../../ui/consultas'
import { centavosParaCampo, formatarData, formatarFracao, formatarMes, formatarMesLongo, formatarPercentual } from '../../ui/formato'
import { GraficoLinha } from '../../ui/graficos'
import { CATEGORIAS_META, MODALIDADES_DIVIDA, opcoes } from '../../ui/rotulos'
import { Link } from '../../ui/rotas'
import type { PropsAba } from './FichaCliente'

const SITUACAO: Record<string, string> = {
  ok: 'Em andamento',
  prazo_encerrado: 'Prazo encerrado',
  sem_alvo: 'Sem valor-alvo',
  concluida: 'Concluída',
  dados_insuficientes: 'Dados insuficientes',
}

export function AbaMetas({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const store = useStore()
  const mapas = useMapas()
  const hoje = agora.slice(0, 10)
  const metas = db.metas.filter((m) => m.clienteId === cliente.id)
  const [meta, setMeta] = useState<Meta | 'nova' | null>(null)
  const [alocar, setAlocar] = useState<{ meta: Meta; alocacao: AlocacaoMeta | null } | null>(null)
  const [cenario, setCenario] = useState<Cenario | 'novo' | null>(null)
  const [revisao, setRevisao] = useState<RevisaoMensal | 'nova' | null>(null)
  const { excluir, elemento: dialogoExclusao } = useExclusao()

  const d = useMemo(() => {
    const progresso = new Map(metas.map((m) => [m.id, progressoMeta(db, m.id, hoje)]))
    const margem = margemMensal(db, cliente.id, mes)
    const necessidade = necessidadeTotalAportes(db, cliente.id, hoje)
    const ativas = metas.filter((m) => m.status === 'ativa' && m.categoria !== 'sair_divida').sort((a, b) => a.prioridade - b.prioridade)
    const distribuicao = distribuirMargem(
      margem.capacidadeDestinacao,
      ativas.map((m) => ({ id: m.id, valorPlanejado: progresso.get(m.id)?.aporteNecessario ?? m.aportePlanejadoMensal ?? 0 })),
    )
    return {
      progresso,
      margem,
      necessidade,
      distribuicao,
      alocacoes: validarAlocacoes(db, cliente.id),
      reserva: coberturaReserva(db, cliente.id, mes),
    }
  }, [db, metas, cliente.id, mes, hoje])

  const excessos = d.alocacoes.filter((a) => a.excesso > 0)
  const insuficiente = d.necessidade.total > d.margem.capacidadeDestinacao

  return (
    <>
      <Cartao
        titulo="Metas e objetivos"
        subtitulo="Valores reservados são parcelas do patrimônio existente, não ativos novos. Uma meta de quitar dívida aponta para a dívida cadastrada."
        acoes={<button type="button" className="botao primario" onClick={() => setMeta('nova')}>Nova meta</button>}
      >
        {excessos.length > 0 && (
          <Aviso tom="negativo">
            O mesmo saldo foi prometido a mais de uma meta:{' '}
            {excessos.map((e, i) => (
              <span key={e.origemChave}>
                {i > 0 && '; '}
                {e.descricao} (excesso de <Dinheiro valor={e.excesso} />)
              </span>
            ))}
            . Revise as alocações.
          </Aviso>
        )}
        {metas.length === 0 ? (
          <Vazio titulo="Nenhuma meta cadastrada." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Meta</th>
                  <th>Progresso</th>
                  <th className="num">Reservado / alvo</th>
                  <th>Prazo</th>
                  <th className="num">Aporte necessário</th>
                  <th className="num">Planejado</th>
                  <th className="acoes"><span className="visualmente-oculto">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {metas.map((m) => {
                  const p = d.progresso.get(m.id)!
                  const divida = m.dividaId ? db.dividas.find((x) => x.id === m.dividaId) : null
                  return (
                    <tr key={m.id} className={m.status === 'ativa' ? '' : 'apagado'}>
                      <td>
                        <div className="forte">{m.nome}</div>
                        <div className="mini suave">
                          {CATEGORIAS_META[m.categoria]}; prioridade {m.prioridade}
                          {divida ? `; dívida: ${divida.credor}` : ''}
                        </div>
                        <Etiqueta tom={p.situacao === 'ok' ? 'primaria' : p.situacao === 'concluida' ? 'positivo' : 'alerta'}>{SITUACAO[p.situacao]}</Etiqueta>
                      </td>
                      <td className="ficha-celula-progresso">
                        <BarraProgresso fracao={p.progresso} rotulo={`Progresso de ${m.nome}`} />
                        <div className="mini">{p.progresso === null ? 'Sem alvo' : formatarFracao(p.progresso)}{p.excedente > 0 && <> (excede em <Dinheiro valor={p.excedente} />)</>}</div>
                      </td>
                      <td className="num">
                        <Dinheiro valor={p.reservado} /> / {m.valorAlvo === null ? '—' : <Dinheiro valor={m.valorAlvo} />}
                        {p.distancia !== null && p.distancia > 0 && <div className="mini suave">faltam <Dinheiro valor={p.distancia} /></div>}
                      </td>
                      <td>
                        {m.prazo ? formatarData(m.prazo) : 'Sem prazo'}
                        {p.mesesRestantes !== null && <div className="mini suave">{p.mesesRestantes} meses</div>}
                      </td>
                      <td className="num">{p.aporteNecessario === null ? '—' : <Dinheiro valor={p.aporteNecessario} />}</td>
                      <td className="num">
                        {p.aportePlanejado === null ? '—' : <Dinheiro valor={p.aportePlanejado} />}
                        {p.diferencaAporte !== null && p.diferencaAporte !== 0 && <div className="mini"><Dinheiro valor={p.diferencaAporte} sinal /></div>}
                      </td>
                      <td className="acoes-linha">
                        <div className="bloco-acoes">
                          <button type="button" className="botao mini" onClick={() => setAlocar({ meta: m, alocacao: null })}>Reservar saldo</button>
                          <MenuMais
                            aria-label={`Mais ações para ${m.nome}`}
                            itens={[
                              { rotulo: 'Editar', aoAcionar: () => setMeta(m) },
                              {
                                rotulo: 'Excluir',
                                perigo: true,
                                aoAcionar: () =>
                                  excluir({
                                    alvo: { colecao: 'metas', id: m.id },
                                    titulo: 'Excluir meta',
                                    descricao: <>{m.nome} será excluída, com as reservas de saldo feitas para ela. Os saldos continuam nos investimentos e bens de origem.</>,
                                    feito: 'Meta excluída',
                                  }),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mini suave mt-pequeno">Cálculos em reais de hoje, com retorno real de 0% como hipótese padrão (sem promessa de rentabilidade). Aportes no fim de cada mês.</p>
      </Cartao>

      <div className="faixa-kpi">
        <Kpi rotulo="Margem mensal para destinações" natureza="cadastrado" valor={d.margem.margem === null ? 'Não disponível' : <Dinheiro valor={d.margem.margem} sinal />} tom={d.margem.margem === null ? 'indisponivel' : d.margem.margem < 0 ? 'negativo' : 'normal'} ajuda={`Orçamento previsto de ${formatarMesLongo(mes)}.`} />
        <Kpi rotulo="Soma dos aportes necessários" natureza="projecao" valor={<Dinheiro valor={d.necessidade.total} />} tom={insuficiente ? 'negativo' : 'normal'} ajuda="Metas ativas (exceto quitação de dívida)." />
        <Kpi
          rotulo="Cobertura da reserva"
          valor={d.reserva.meses === null ? 'Não calculável' : `${d.reserva.meses.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses`}
          tom={d.reserva.meses === null ? 'indisponivel' : 'normal'}
          ajuda={`${d.reserva.metaMeses ? `Meta: ${d.reserva.metaMeses} meses. ` : ''}${d.reserva.referencia}`}
        />
      </div>
      {insuficiente && (
        <Aviso tom="negativo">
          A soma dos aportes necessários (<Dinheiro valor={d.necessidade.total} />) excede a capacidade mensal (<Dinheiro valor={d.margem.capacidadeDestinacao} />). Reveja prazo,
          prioridade, valor da meta ou orçamento. Pela ordem de prioridade, a margem atende assim:{' '}
          {d.distribuicao.alocado.map((a, i) => (
            <span key={a.id}>
              {i > 0 && '; '}
              {metas.find((m) => m.id === a.id)?.nome}: <Dinheiro valor={a.valor} />
            </span>
          ))}
          ; falta <Dinheiro valor={d.distribuicao.falta} />.
        </Aviso>
      )}
      {d.reserva.avisos.length > 0 && <p className="mini suave">{d.reserva.avisos.join(' ')}</p>}

      <SimuladorAcumulacao metas={metas} progresso={d.progresso} />

      <CenariosCliente clienteId={cliente.id} hoje={hoje} aoAbrir={setCenario} />

      <Cartao
        titulo="Revisões mensais"
        subtitulo="Comparação entre diagnóstico inicial, realizado e plano; decisões e justificativas ficam registradas."
        acoes={<button type="button" className="botao" onClick={() => setRevisao('nova')}>Registrar revisão de {formatarMes(mes)}</button>}
      >
        <ComparacaoRevisao clienteId={cliente.id} mes={mes} />
        {db.revisoesMensais.filter((r) => r.clienteId === cliente.id).length === 0 ? (
          <p className="pequeno suave mt-pequeno">Nenhuma revisão registrada.</p>
        ) : (
          <ul className="linha-tempo mt">
            {db.revisoesMensais
              .filter((r) => r.clienteId === cliente.id)
              .sort((a, b) => b.mes.localeCompare(a.mes))
              .map((r) => (
                <li key={r.id} className="contato">
                  <div className="meta-item">
                    <span className="forte">{formatarMesLongo(r.mes)}</span>
                    <span>por {nomeResponsavel(mapas, r.autorId)}</span>
                    <span className="acoes-linha nao-imprimir">
                      <MenuMais
                        aria-label={`Mais ações para a revisão de ${formatarMesLongo(r.mes)}`}
                        itens={[
                          { rotulo: 'Editar', aoAcionar: () => setRevisao(r) },
                          {
                            rotulo: 'Excluir',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'revisoesMensais', id: r.id },
                                titulo: 'Excluir revisão',
                                descricao: <>A revisão de {formatarMesLongo(r.mes)} será excluída, com o resumo, as decisões e as justificativas.</>,
                                feito: 'Revisão excluída',
                              }),
                          },
                        ]}
                      />
                    </span>
                  </div>
                  <div className="pequeno texto-pre">{r.resumo}</div>
                  {r.decisoes && <div className="pequeno">Decisões: {r.decisoes}</div>}
                  {r.justificativas && <div className="pequeno">Justificativas: {r.justificativas}</div>}
                </li>
              ))}
          </ul>
        )}
        <p className="mini suave">
          O plano de ação usa as tarefas do CRM: <Link para={`/clientes/${cliente.id}?aba=tarefas`}>ver tarefas do cliente</Link>.
        </p>
      </Cartao>

      {meta && <FormMeta clienteId={cliente.id} meta={meta === 'nova' ? null : meta} aoFechar={() => setMeta(null)} />}
      {alocar && <FormAlocacao meta={alocar.meta} alocacao={alocar.alocacao} aoFechar={() => setAlocar(null)} />}
      {cenario && <FormCenario clienteId={cliente.id} cenario={cenario === 'novo' ? null : cenario} hoje={hoje} aoFechar={() => setCenario(null)} />}
      {revisao && <FormRevisao clienteId={cliente.id} mes={mes} revisao={revisao === 'nova' ? null : revisao} aoFechar={() => setRevisao(null)} />}
      {dialogoExclusao}
      <div className="linha">
        {db.alocacoesMeta.filter((a) => a.clienteId === cliente.id).length > 0 && (
          <details className="ficha-detalhes">
            <summary className="pequeno">Reservas de saldo cadastradas</summary>
            <ul className="lista-registros pequeno">
              {db.alocacoesMeta
                .filter((a) => a.clienteId === cliente.id)
                .map((a) => {
                  const nomeMeta = metas.find((m) => m.id === a.metaId)?.nome ?? 'meta'
                  return (
                    <li key={a.id}>
                      <span>
                        {nomeMeta}: <Dinheiro valor={a.valor} /> de{' '}
                        {a.origem.tipo === 'posicao'
                          ? (posicoesAtuais(db, [cliente.id]).find((p) => p.posicaoId === (a.origem as { posicaoId: Id }).posicaoId)?.ativo ?? 'posição')
                          : (db.ativos.find((x) => x.id === (a.origem as { ativoId: Id }).ativoId)?.descricao ?? 'bem')}
                      </span>
                      <span className="acoes-linha">
                        <MenuMais
                          aria-label={`Mais ações para a reserva de ${nomeMeta}`}
                          itens={[
                            {
                              rotulo: 'Alterar',
                              aoAcionar: () => {
                                const m = metas.find((x) => x.id === a.metaId)
                                if (m) setAlocar({ meta: m, alocacao: a })
                              },
                            },
                            {
                              rotulo: 'Excluir',
                              perigo: true,
                              aoAcionar: () => store.executar((b, ctx) => excluirRegistro(b, { colecao: 'alocacoesMeta', id: a.id }, ctx), { desfazer: 'Reserva de saldo excluída' }),
                            },
                          ]}
                        />
                      </span>
                    </li>
                  )
                })}
            </ul>
          </details>
        )}
      </div>
    </>
  )
}

function SimuladorAcumulacao({ metas, progresso }: { metas: Meta[]; progresso: Map<Id, ReturnType<typeof progressoMeta>> }) {
  const [base, setBase] = useState('')
  const [V, setV] = useState('10.000,00')
  const [M, setM] = useState('22.000,00')
  const [n, setN] = useState('12')
  const [A, setA] = useState('700,00')
  const [modo, setModo] = useState<'real' | 'nominal'>('real')
  const [real, setReal] = useState('0')
  const [nominal, setNominal] = useState('')
  const [inflacao, setInflacao] = useState('')

  function usarMeta(id: string) {
    setBase(id)
    const m = metas.find((x) => x.id === id)
    if (!m) return
    const p = progresso.get(id)
    setV(centavosParaCampo(p?.reservado ?? 0))
    if (m.valorAlvo !== null) setM(centavosParaCampo(m.valorAlvo))
    if (p?.mesesRestantes) setN(String(p.mesesRestantes))
    if (m.aportePlanejadoMensal !== null) setA(centavosParaCampo(m.aportePlanejadoMensal))
  }

  const resultado = useMemo(() => {
    const v = parseValorDigitado(V), m = parseValorDigitado(M), a = parseValorDigitado(A)
    const meses = Number(n)
    if (!v.ok || !m.ok || !a.ok || v.valor < 0 || m.valor <= 0 || a.valor < 0) return { erro: 'Preencha capital, meta e aporte com valores válidos.' }
    if (!Number.isInteger(meses) || meses <= 0) return { erro: 'O prazo precisa ser um número inteiro de meses maior que zero.' }
    let premissas: PremissasRetorno
    if (modo === 'real') {
      const r = parsePercentualBR(real || '0')
      if (!r.ok || r.valor <= -100) return { erro: 'Retorno real precisa ser maior que -100%.' }
      premissas = { modo: 'real', retornoRealAnualPct: r.valor }
    } else {
      const r = parsePercentualBR(nominal), p = parsePercentualBR(inflacao)
      if (!r.ok || !p.ok || r.valor <= -100 || p.valor <= -100) return { erro: 'Informe retorno nominal líquido e inflação (maiores que -100%).' }
      premissas = { modo: 'nominal', retornoNominalLiquidoAnualPct: r.valor, inflacaoAnualPct: p.valor }
    }
    try {
      const i = taxaMensalDasPremissas(premissas)
      const necessario = aporteNecessario(m.valor, v.valor, meses, i)
      return {
        i,
        premissas,
        saldo: saldoProjetado(v.valor, a.valor, meses, i),
        necessario,
        falta: Math.max(0, necessario - a.valor),
        mesesNecessarios: mesesParaMeta(m.valor, v.valor, a.valor, i),
        serie: serieProjecao(v.valor, a.valor, meses, i),
        alvo: m.valor,
      }
    } catch (e) {
      return { erro: e instanceof Error ? e.message : 'Não foi possível simular com estes valores.' }
    }
  }, [V, M, n, A, modo, real, nominal, inflacao])

  const textoPremissas =
    'erro' in resultado
      ? []
      : [
          resultado.premissas.modo === 'real'
            ? `Retorno real de ${formatarPercentual(resultado.premissas.retornoRealAnualPct)} ao ano (${formatarPercentual(resultado.i * 100, 4)} ao mês), hipótese editável, sem promessa de rentabilidade.`
            : `Retorno nominal líquido de ${formatarPercentual(resultado.premissas.retornoNominalLiquidoAnualPct)} e inflação de ${formatarPercentual(resultado.premissas.inflacaoAnualPct)} ao ano: retorno real de ${formatarPercentual(resultado.i * 100, 4)} ao mês.`,
          'Valores em reais de hoje; aportes constantes no fim de cada mês; taxa anual convertida por (1 + a)^(1/12) − 1.',
        ]

  return (
    <Cartao titulo="Simulador de acumulação" subtitulo="Simule mudanças de prazo, valor da meta e aporte mensal. É uma projeção, não patrimônio realizado.">
      <div className="formulario tres">
        <Campo rotulo="Partir de uma meta (opcional)">
          <select value={base} onChange={(e) => usarMeta(e.target.value)}>
            <option value="">Valores livres</option>
            {metas.filter((m) => m.categoria !== 'sair_divida').map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Capital inicial (R$)"><input inputMode="decimal" value={V} onChange={(e) => setV(e.target.value)} /></Campo>
        <Campo rotulo="Valor-alvo, total a acumular (R$)"><input inputMode="decimal" value={M} onChange={(e) => setM(e.target.value)} /></Campo>
        <Campo rotulo="Prazo (meses)"><input type="number" min={1} value={n} onChange={(e) => setN(e.target.value)} /></Campo>
        <Campo rotulo="Aporte possível por mês (R$)"><input inputMode="decimal" value={A} onChange={(e) => setA(e.target.value)} /></Campo>
        <Campo rotulo="Premissa de retorno">
          <select value={modo} onChange={(e) => setModo(e.target.value as 'real' | 'nominal')}>
            <option value="real">Retorno real anual</option>
            <option value="nominal">Nominal líquido e inflação</option>
          </select>
        </Campo>
        {modo === 'real' ? (
          <Campo rotulo="Retorno real anual (%)" ajuda="Padrão: 0% (hipótese)."><input inputMode="decimal" value={real} onChange={(e) => setReal(e.target.value)} /></Campo>
        ) : (
          <>
            <Campo rotulo="Retorno nominal líquido anual (%)"><input inputMode="decimal" value={nominal} onChange={(e) => setNominal(e.target.value)} /></Campo>
            <Campo rotulo="Inflação anual (%)"><input inputMode="decimal" value={inflacao} onChange={(e) => setInflacao(e.target.value)} /></Campo>
          </>
        )}
      </div>
      {'erro' in resultado ? (
        <Aviso>{resultado.erro}</Aviso>
      ) : (
        <>
          <div className="faixa-kpi mt">
            <Kpi rotulo="Saldo projetado no prazo" natureza="projecao" valor={<Dinheiro valor={resultado.saldo} />} />
            <Kpi rotulo="Aporte necessário" natureza="projecao" valor={<Dinheiro valor={resultado.necessario} />} ajuda="Para atingir a meta no prazo." />
            <Kpi rotulo="Diferença em relação ao possível" valor={resultado.falta > 0 ? <Dinheiro valor={-resultado.falta} /> : 'Cabe no aporte'} tom={resultado.falta > 0 ? 'negativo' : 'positivo'} />
            <Kpi rotulo="Prazo com o aporte possível" natureza="projecao" valor={resultado.mesesNecessarios === null ? 'Não atinge' : `${resultado.mesesNecessarios} meses`} />
          </div>
          <GraficoLinha
            titulo="Saldo acumulado"
            subtitulo={`R$ de hoje, mês a mês até o mês ${n}`}
            dados={resultado.serie.map((p) => ({ rotulo: String(p.mes), valor: p.saldo }))}
            nomeValor="Saldo projetado"
            projecao
            premissas={textoPremissas}
            referencia={{ valor: resultado.alvo, rotulo: 'Meta' }}
          />
        </>
      )}
    </Cartao>
  )
}

function CenariosCliente({ clienteId, hoje, aoAbrir }: { clienteId: Id; hoje: string; aoAbrir: (c: Cenario | 'novo') => void }) {
  const db = useDb()
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  const linhas = useMemo(() => {
    const base = cenarioPlanoAtual(db, clienteId, hoje)
    const lista: { id: Id | null; nome: string; dados: Omit<Cenario, 'id' | 'criadoEm' | 'atualizadoEm'> }[] = [
      { id: null, nome: 'Plano atual (derivado do orçamento)', dados: base },
      ...db.cenarios.filter((c) => c.clienteId === clienteId).map((c) => ({ id: c.id, nome: c.nome, dados: c })),
    ]
    return lista.map((l) => ({ ...l, projecao: simularCenario(db, l.dados, hoje) }))
  }, [db, clienteId, hoje])
  return (
    <Cartao
      titulo="Cenários"
      subtitulo="Alternativas de renda, despesas, pagamento de dívidas e aportes. Os cenários não alteram o histórico realizado."
      acoes={<button type="button" className="botao" onClick={() => aoAbrir('novo')}>Novo cenário</button>}
    >
      <div className="tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Cenário <Natureza tipo="projecao" /></th>
              <th className="num">Renda/mês</th>
              <th className="num">Despesas/mês</th>
              <th className="num">Dívidas/mês</th>
              <th className="num">Aportes/mês</th>
              <th className="num">Sobra</th>
              <th>Restrição do orçamento</th>
              <th>Metas</th>
              <th className="acoes"><span className="visualmente-oculto">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const primeiro = l.projecao.meses[0]
              return (
                <tr key={l.id ?? 'base'}>
                  <td className="forte">{l.nome}<div className="mini suave">{l.dados.horizonteMeses} meses</div></td>
                  <td className="num">{primeiro?.renda == null ? '—' : <Dinheiro valor={primeiro.renda} />}</td>
                  <td className="num">{primeiro?.despesas == null ? '—' : <Dinheiro valor={primeiro.despesas} />}</td>
                  <td className="num">{primeiro?.dividas == null ? '—' : <Dinheiro valor={primeiro.dividas} />}</td>
                  <td className="num">{primeiro ? <Dinheiro valor={primeiro.aportes} /> : '—'}</td>
                  <td className="num">{primeiro?.sobra == null ? '—' : <Dinheiro valor={primeiro.sobra} sinal />}</td>
                  <td>
                    {l.projecao.restricao.diferenca === null ? (
                      <Etiqueta tom="alerta">Não calculável</Etiqueta>
                    ) : l.projecao.restricao.excede ? (
                      <Etiqueta tom="negativo">Destinações excedem os recursos</Etiqueta>
                    ) : (
                      <Etiqueta tom="positivo">Cabe nos recursos</Etiqueta>
                    )}
                    {l.projecao.restricao.diferenca !== null && <div className="mini">Diferença: <Dinheiro valor={l.projecao.restricao.diferenca} sinal /></div>}
                    {l.projecao.avisos.length > 0 && <div className="mini suave">{l.projecao.avisos.join(' ')}</div>}
                  </td>
                  <td className="mini">
                    {l.projecao.metas.length === 0
                      ? '—'
                      : l.projecao.metas.map((m) => `${db.metas.find((x) => x.id === m.metaId)?.nome}: ${m.atingida ? `atinge em ${formatarMes(m.mesAtingida)}` : 'não atinge no horizonte'}`).join('; ')}
                  </td>
                  <td className="acoes-linha">
                    {l.id && (
                      <MenuMais
                        aria-label={`Mais ações para o cenário ${l.nome}`}
                        itens={[
                          {
                            rotulo: 'Editar',
                            aoAcionar: () => {
                              const c = db.cenarios.find((x) => x.id === l.id)
                              if (c) aoAbrir(c)
                            },
                          },
                          {
                            rotulo: 'Excluir',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'cenarios', id: l.id! },
                                titulo: 'Excluir cenário',
                                descricao: <>O cenário {l.nome} será excluído. Os dados realizados e o plano atual não mudam.</>,
                                feito: 'Cenário excluído',
                              }),
                          },
                        ]}
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {linhas[0] && linhas[0].projecao.premissas.length > 0 && <div className="premissas">Premissas: {linhas[0].projecao.premissas.join(' ')}</div>}
      {dialogoExclusao}
    </Cartao>
  )
}

function ComparacaoRevisao({ clienteId, mes }: { clienteId: Id; mes: string }) {
  const db = useDb()
  const diag = db.diagnosticos.filter((d) => d.clienteId === clienteId).sort((a, b) => a.data.localeCompare(b.data))[0] ?? null
  const realizado = resumoFluxo(db, [clienteId], periodoDoMes(mes))
  const plano = orcamentoPorMes(db, clienteId, [mes])[0]
  const renda = (v: number | null | undefined) => (v === null || v === undefined ? '—' : <Dinheiro valor={v} />)
  return (
    <div className="tabela-rolagem">
      <table className="tabela">
        <thead>
          <tr>
            <th>{formatarMesLongo(mes)}</th>
            <th className="num">Diagnóstico inicial <Natureza tipo="cadastrado" /></th>
            <th className="num">Plano (orçamento) <Natureza tipo="cadastrado" /></th>
            <th className="num">Realizado <Natureza tipo="realizado" /></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Renda</td>
            <td className="num">{renda(diag?.rendaLiquidaMensal)}</td>
            <td className="num">{plano?.temPrevisao ? renda(plano.receitasFixas + plano.receitasVariaveis) : 'Sem previsão'}</td>
            <td className="num">{renda(realizado.receitas)}</td>
          </tr>
          <tr>
            <td>Despesas</td>
            <td className="num">{diag?.despesasEssenciaisMensais != null && diag.gastosAjustaveisMensais != null ? renda(diag.despesasEssenciaisMensais + diag.gastosAjustaveisMensais) : 'Parcial ou não informado'}</td>
            <td className="num">{plano?.temPrevisao ? renda(plano.essenciais + plano.discricionarios + plano.sazonais + plano.custosFinanceiros) : 'Sem previsão'}</td>
            <td className="num">{renda(realizado.despesas)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function FormMeta({ clienteId, meta, aoFechar }: { clienteId: Id; meta: Meta | null; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [nome, setNome] = useState(meta?.nome ?? '')
  const [categoria, setCategoria] = useState<CategoriaMeta>(meta?.categoria ?? 'reserva')
  const [alvo, setAlvo] = useState(centavosParaCampo(meta?.valorAlvo ?? null))
  const [prazo, setPrazo] = useState(meta?.prazo ?? '')
  const [prioridade, setPrioridade] = useState(String(meta?.prioridade ?? 1))
  const [aporte, setAporte] = useState(centavosParaCampo(meta?.aportePlanejadoMensal ?? null))
  const [dividaId, setDividaId] = useState(meta?.dividaId ?? '')
  const [status, setStatus] = useState<Meta['status']>(meta?.status ?? 'ativa')
  const [observacoes, setObservacoes] = useState(meta?.observacoes ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const dividas = db.dividas.filter((d) => d.clienteId === clienteId)

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!nome.trim()) return setErro('Informe o nome da meta.')
    if (categoria === 'sair_divida' && !dividaId) return setErro('Escolha a dívida existente (a meta não cria um novo passivo).')
    let alvoC: number | null = null
    if (alvo.trim()) {
      const r = parseValorDigitado(alvo)
      if (!r.ok || r.valor < 0) return setErro('Valor-alvo inválido.')
      alvoC = r.valor
    }
    let aporteC: number | null = null
    if (aporte.trim()) {
      const r = parseValorDigitado(aporte)
      if (!r.ok || r.valor < 0) return setErro('Aporte planejado inválido.')
      aporteC = r.valor
    }
    const reg: Meta = { id: meta?.id ?? novoId('meta'), criadoEm: '', atualizadoEm: '', clienteId, nome: nome.trim(), categoria, valorAlvo: alvoC, prazo: prazo || null, prioridade: Math.max(1, Number(prioridade) || 1), aportePlanejadoMensal: aporteC, dividaId: categoria === 'sair_divida' ? dividaId : null, status, observacoes: textoOuNull(observacoes) }
    store.executar((b, ctx) => salvarRegistro(b, 'metas', reg, ctx))
    aoFechar()
  }

  return (
    <Modal titulo={meta ? 'Editar meta' : 'Nova meta'} aberto aoFechar={aoFechar} rodape={<><button type="button" className="botao" onClick={aoFechar}>Cancelar</button><button type="submit" form="form-meta" className="botao primario">Salvar meta</button></>}>
      <form id="form-meta" className="formulario" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Meta"><input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" /></Campo>
        <Campo rotulo="Categoria">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaMeta)}>
            {opcoes(CATEGORIAS_META).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        {categoria === 'sair_divida' && (
          <Campo rotulo="Dívida existente" className="inteiro">
            <select value={dividaId} onChange={(e) => setDividaId(e.target.value)}>
              <option value="">Escolha…</option>
              {dividas.map((d) => <option key={d.id} value={d.id}>{d.credor} ({MODALIDADES_DIVIDA[d.modalidade]})</option>)}
            </select>
          </Campo>
        )}
        <Campo rotulo="Valor-alvo, total a acumular (R$)" ajuda={categoria === 'aposentadoria' ? 'Objetivo de capital definido pelo consultor; não há taxa universal de retirada.' : undefined}><input inputMode="decimal" value={alvo} onChange={(e) => setAlvo(e.target.value)} /></Campo>
        <Campo rotulo="Prazo"><input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></Campo>
        <Campo rotulo="Prioridade (1 = mais alta)"><input type="number" min={1} value={prioridade} onChange={(e) => setPrioridade(e.target.value)} /></Campo>
        <Campo rotulo="Aporte planejado por mês (R$)"><input inputMode="decimal" value={aporte} onChange={(e) => setAporte(e.target.value)} /></Campo>
        <Campo rotulo="Situação">
          <select value={status} onChange={(e) => setStatus(e.target.value as Meta['status'])}>
            <option value="ativa">Ativa</option>
            <option value="pausada">Pausada</option>
            <option value="concluida">Concluída</option>
          </select>
        </Campo>
        <Campo rotulo="Observações" className="inteiro"><textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} /></Campo>
      </form>
    </Modal>
  )
}

function FormAlocacao({ meta, alocacao, aoFechar }: { meta: Meta; alocacao: AlocacaoMeta | null; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const posicoes = posicoesAtuais(db, [meta.clienteId])
  const ativos = db.ativos.filter((a) => a.titulares.some((t) => t.clienteId === meta.clienteId) && a.tipo === 'caixa')
  const [origem, setOrigem] = useState(
    alocacao ? (alocacao.origem.tipo === 'posicao' ? `posicao|${alocacao.origem.posicaoId}` : `ativo|${alocacao.origem.ativoId}`) : '',
  )
  const [valor, setValor] = useState(centavosParaCampo(alocacao?.valor ?? null))
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!origem) return setErro('Escolha de onde vem o saldo reservado.')
    if (!v.ok || v.valor <= 0) return setErro('Informe o valor reservado.')
    const [tipo, id] = origem.split('|')
    const reg: AlocacaoMeta = { id: alocacao?.id ?? novoId('alo'), criadoEm: '', atualizadoEm: '', metaId: meta.id, clienteId: meta.clienteId, origem: tipo === 'posicao' ? { tipo: 'posicao', posicaoId: id } : { tipo: 'ativo', ativoId: id }, valor: v.valor }
    store.executar((b, ctx) => salvarRegistro(b, 'alocacoesMeta', reg, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={`${alocacao ? 'Alterar reserva' : 'Reservar saldo'} para: ${meta.nome}`}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
          <button type="submit" form="form-alocacao" className="botao primario">{alocacao ? 'Salvar alterações' : 'Reservar'}</button>
        </>
      }
    >
      <form id="form-alocacao" className="formulario" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Origem do saldo" className="inteiro">
          <select value={origem} onChange={(e) => setOrigem(e.target.value)}>
            <option value="">Escolha…</option>
            {posicoes.map((p) => <option key={p.posicaoId} value={`posicao|${p.posicaoId}`}>{p.ativo} ({p.instituicao}){p.elegivelReserva ? ', disponível' : ''}</option>)}
            {ativos.map((a) => <option key={a.id} value={`ativo|${a.id}`}>{a.descricao}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Valor reservado deste saldo (R$)" ajuda="Parte do saldo que já existe; não é aporte mensal."><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        <p className="ajuda inteiro">Reservar não cria dinheiro novo nem aumenta o patrimônio: o saldo continua no ativo de origem. O sistema avisa se o mesmo saldo for prometido a várias metas.</p>
      </form>
    </Modal>
  )
}

function FormCenario({ clienteId, cenario, hoje, aoFechar }: { clienteId: Id; cenario: Cenario | null; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const base = useMemo(() => cenario ?? cenarioPlanoAtual(db, clienteId, hoje), [cenario, db, clienteId, hoje])
  const metas = db.metas.filter((m) => m.clienteId === clienteId && m.status === 'ativa' && m.categoria !== 'sair_divida')
  const premissaNominal = cenario?.premissas.modo === 'nominal' ? cenario.premissas : null
  const [nome, setNome] = useState(cenario?.nome ?? '')
  const [renda, setRenda] = useState(centavosParaCampo(base.rendaMensal))
  const [despesas, setDespesas] = useState(centavosParaCampo(base.despesasMensais))
  const [dividas, setDividas] = useState(centavosParaCampo(base.pagamentoDividasMensal))
  const [horizonte, setHorizonte] = useState(String(base.horizonteMeses || 24))
  const [real, setReal] = useState(
    cenario ? (cenario.premissas.modo === 'real' ? String(cenario.premissas.retornoRealAnualPct).replace('.', ',') : '') : '0',
  )
  const [aportes, setAportes] = useState<Record<Id, string>>(() => Object.fromEntries(base.aportesPorMeta.map((a) => [a.metaId, centavosParaCampo(a.valorMensal)])))
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!nome.trim()) return setErro('Dê um nome ao cenário.')
    const r = centavosOuErro(renda), d = centavosOuErro(despesas), dv = centavosOuErro(dividas)
    if (r === 'erro' || d === 'erro' || dv === 'erro') return setErro('Confira os valores.')
    const manterNominal = premissaNominal !== null && !real.trim()
    const ret = parsePercentualBR(real || '0')
    if (!manterNominal && (!ret.ok || ret.valor <= -100)) return setErro('Retorno real inválido.')
    const premissas: PremissasRetorno = manterNominal || !ret.ok ? (premissaNominal ?? { modo: 'real', retornoRealAnualPct: 0 }) : { modo: 'real', retornoRealAnualPct: ret.valor }
    const lista = []
    for (const m of metas) {
      const v = centavosOuErro(aportes[m.id] ?? '')
      if (v === 'erro') return setErro(`Aporte de ${m.nome} inválido.`)
      if (v !== null && v > 0) lista.push({ metaId: m.id, valorMensal: v })
    }
    const h = Number(horizonte)
    const reg: Cenario = { id: cenario?.id ?? novoId('cen'), criadoEm: '', atualizadoEm: '', clienteId, nome: nome.trim(), horizonteMeses: Number.isInteger(h) && h > 0 ? Math.min(h, 360) : 24, premissas, rendaMensal: r, despesasMensais: d, pagamentoDividasMensal: dv, aportesPorMeta: lista, observacoes: cenario?.observacoes ?? null }
    store.executar((b, ctx) => salvarRegistro(b, 'cenarios', reg, ctx))
    aoFechar()
  }
  return (
    <Modal
      titulo={cenario ? `Editar cenário: ${cenario.nome}` : 'Novo cenário'}
      aberto
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
          <button type="submit" form="form-cenario" className="botao primario">{cenario ? 'Salvar alterações' : 'Salvar cenário'}</button>
        </>
      }
    >
      <form id="form-cenario" className="formulario tres" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Nome do cenário" className="inteiro"><input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: renda extra de freelas" /></Campo>
        <Campo rotulo="Renda por mês (R$)"><input inputMode="decimal" value={renda} onChange={(e) => setRenda(e.target.value)} /></Campo>
        <Campo rotulo="Despesas de vida por mês (R$)" ajuda="Sem as dívidas, que têm campo próprio."><input inputMode="decimal" value={despesas} onChange={(e) => setDespesas(e.target.value)} /></Campo>
        <Campo rotulo="Pagamento de dívidas por mês (R$)"><input inputMode="decimal" value={dividas} onChange={(e) => setDividas(e.target.value)} /></Campo>
        <Campo rotulo="Horizonte (meses)"><input type="number" min={1} max={360} value={horizonte} onChange={(e) => setHorizonte(e.target.value)} /></Campo>
        <Campo
          rotulo="Retorno real ao ano (%)"
          ajuda={
            premissaNominal
              ? `Hoje: nominal ${formatarPercentual(premissaNominal.retornoNominalLiquidoAnualPct)} e inflação ${formatarPercentual(premissaNominal.inflacaoAnualPct)} ao ano. Preencha só para trocar.`
              : 'Hipótese; padrão 0%.'
          }
        >
          <input inputMode="decimal" value={real} onChange={(e) => setReal(e.target.value)} />
        </Campo>
        {metas.map((m) => (
          <Campo key={m.id} rotulo={`Aporte para ${m.nome} por mês (R$)`}><input inputMode="decimal" value={aportes[m.id] ?? ''} onChange={(e) => setAportes((a) => ({ ...a, [m.id]: e.target.value }))} /></Campo>
        ))}
        <p className="ajuda inteiro">Começa pelos valores do plano atual. A parcela liberada por uma dívida quitada só vai para metas se você incluir isso aqui; a renda futura não é presumida maior.</p>
      </form>
    </Modal>
  )
}

function centavosOuErro(texto: string): number | null | 'erro' {
  if (!texto.trim()) return null
  const r = parseValorDigitado(texto)
  return r.ok ? r.valor : 'erro'
}

function FormRevisao({ clienteId, mes, revisao, aoFechar }: { clienteId: Id; mes: string; revisao: RevisaoMensal | null; aoFechar: () => void }) {
  const store = useStore()
  const mesRevisao = revisao?.mes ?? mes
  const [resumo, setResumo] = useState(revisao?.resumo ?? '')
  const [decisoes, setDecisoes] = useState(revisao?.decisoes ?? '')
  const [justificativas, setJustificativas] = useState(revisao?.justificativas ?? '')
  const [erro, setErro] = useState<string | null>(null)
  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!resumo.trim()) return setErro('Escreva o resumo da revisão.')
    store.executar((b, ctx) =>
      salvarRegistro(
        b,
        'revisoesMensais',
        { id: revisao?.id ?? novoId('rev'), criadoEm: '', atualizadoEm: '', clienteId, mes: mesRevisao, resumo: resumo.trim(), decisoes: textoOuNull(decisoes), justificativas: textoOuNull(justificativas), autorId: revisao?.autorId ?? ctx.autorId } as RevisaoMensal,
        ctx,
      ),
    )
    aoFechar()
  }
  return (
    <Modal
      titulo={`${revisao ? 'Editar revisão' : 'Revisão'} de ${formatarMesLongo(mesRevisao)}`}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
          <button type="submit" form="form-revisao" className="botao primario">{revisao ? 'Salvar alterações' : 'Registrar revisão'}</button>
        </>
      }
    >
      <form id="form-revisao" className="formulario" onSubmit={salvar} noValidate>
        {erro && <div className="inteiro"><Aviso tom="negativo">{erro}</Aviso></div>}
        <Campo rotulo="Resumo (diagnóstico × realizado × plano)" className="inteiro"><textarea value={resumo} onChange={(e) => setResumo(e.target.value)} rows={4} /></Campo>
        <Campo rotulo="Decisões" className="inteiro"><textarea value={decisoes} onChange={(e) => setDecisoes(e.target.value)} rows={2} /></Campo>
        <Campo rotulo="Justificativas" className="inteiro"><textarea value={justificativas} onChange={(e) => setJustificativas(e.target.value)} rows={2} /></Campo>
      </form>
    </Modal>
  )
}
