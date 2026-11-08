import { useMemo } from 'react'
import {
  composicaoPatrimonio,
  dataBaseFinanceiraMaisRecente,
  diferencaDias,
  mesDe,
  periodoDoMes,
  posicoesAtuais,
  resumoFluxo,
  type FocoAtendimento,
} from '../domain'
import { proximaAcao, situacaoContato, tarefaAberta, tarefaVenceHoje, tarefaVencida } from '../crm'
import { useAgora, useDb } from '../store'
import { CabecalhoPagina, Campo, Cartao, Dinheiro, Etiqueta, Kpi, Vazio } from '../ui/componentes'
import { nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarData, formatarMesLongo, normalizarBusca, plural } from '../ui/formato'
import { EtiquetaPrazo } from '../ui/blocos/TabelaTarefas'
import { FOCOS_CURTOS, STATUS_CLIENTE, opcoes } from '../ui/rotulos'
import { Link, definirParametro, navegar, useRota } from '../ui/rotas'

export default function VisaoGeral() {
  const db = useDb()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const hoje = agora.slice(0, 10)
  const mes = mesDe(hoje)
  const p = rota.params
  const busca = p.get('busca') ?? ''
  const foco = (p.get('foco') ?? '') as FocoAtendimento | ''
  const resp = p.get('resp') ?? ''
  const semInvest = p.get('semInvest') === '1'
  const definir = (k: string, v: string | null) => definirParametro(rota, k, v)

  const d = useMemo(() => {
    const visiveis = db.clientes.filter((c) => !c.arquivado)
    const ativos = visiveis.filter((c) => c.status === 'ativo')
    const acompanhados = visiveis.filter((c) => c.status === 'ativo' || c.status === 'implantacao')
    const consolidado = composicaoPatrimonio(db, acompanhados.map((c) => c.id))
    const linhas = visiveis.map((c) => {
      const dataBase = dataBaseFinanceiraMaisRecente(db, c.id)
      const fluxo = resumoFluxo(db, [c.id], periodoDoMes(mes))
      const comp = composicaoPatrimonio(db, [c.id])
      const temDados = dataBase !== null
      const vencidas = db.tarefas.filter((t) => t.clienteId === c.id && tarefaVencida(t, agora)).length
      const contato = situacaoContato(db, c, agora)
      return {
        cliente: c,
        dataBase,
        temDados,
        comp,
        fluxo,
        semInvestimentos: posicoesAtuais(db, [c.id]).length === 0,
        dadosAntigos: temDados && dataBase !== null && diferencaDias(dataBase, hoje) > db.config.diasDadoAntigo,
        vencidas,
        saldoNegativo: fluxo.quantidadeLinhas > 0 && fluxo.saldoOperacional < 0,
        semContato: contato.estado === 'atrasado' || contato.estado === 'sem_contato_registrado',
        contato,
        acao: proximaAcao(db, c.id, agora),
      }
    })
    return {
      ativos: ativos.length,
      consolidado,
      pendentes: db.tarefas.filter(tarefaAberta).length,
      vencidas: db.tarefas.filter((t) => tarefaVencida(t, agora)).length,
      linhas,
    }
  }, [db, agora, hoje, mes])

  const filtradas = d.linhas
    .filter((l) => !foco || l.cliente.focos.includes(foco))
    .filter((l) => !resp || l.cliente.responsavelId === resp)
    .filter((l) => !semInvest || l.semInvestimentos)
    .filter((l) => {
      const t = normalizarBusca(busca)
      return !t || normalizarBusca(`${l.cliente.nome} ${l.cliente.etiquetas.join(' ')}`).includes(t)
    })
    .sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'))
  const alertas = d.linhas.filter((l) => l.dadosAntigos || l.vencidas > 0 || l.saldoNegativo)

  const notaDatasBase = d.consolidado.datasBaseDivergentes
    ? `Datas-base: ${formatarData(d.consolidado.dataBaseMaisAntiga)} a ${formatarData(d.consolidado.dataBaseMaisRecente)}`
    : d.consolidado.dataBaseMaisRecente
      ? `Data-base: ${formatarData(d.consolidado.dataBaseMaisRecente)}`
      : 'Clientes ativos e em implantação'

  return (
    <div className="visao-geral">
      <CabecalhoPagina
        titulo="Visão geral"
        contexto={`Hoje: ${formatarData(hoje)} · Mês considerado: ${formatarMesLongo(mes)}`}
        ajuda={
          <>
            <p>
              Hoje é {formatarData(hoje)}. Valores do mês consideram {formatarMesLongo(mes)} até hoje.
            </p>
            <p>
              Retrato consolidado da carteira de clientes ativos e em implantação. Clique em um cliente na tabela para abrir a ficha individual.
            </p>
            <p className="sem-margem">
              Precisa de atenção: dados com mais de {db.config.diasDadoAntigo} dias, ações vencidas e saldo operacional negativo no mês.
            </p>
          </>
        }
      />
      <div className="faixa-kpi">
        <Kpi rotulo="Clientes ativos" valor={d.ativos} nota="Pelo status do cadastro" />
        <Kpi
          rotulo="Patrimônio líquido acompanhado"
          natureza="cadastrado"
          valor={<Dinheiro valor={d.consolidado.liquido} compacto />}
          tom={d.consolidado.status === 'parcial' ? 'parcial' : 'normal'}
          nota={notaDatasBase}
          ajuda={
            <>
              <p>
                {d.consolidado.datasBaseDivergentes
                  ? `Soma com datas-base diferentes (${formatarData(d.consolidado.dataBaseMaisAntiga)} a ${formatarData(d.consolidado.dataBaseMaisRecente)}).`
                  : 'Clientes ativos e em implantação.'}
              </p>
              <p className="sem-margem">Não é patrimônio custodiado nem sob gestão.</p>
            </>
          }
        />
        <Kpi
          rotulo="Ações vencidas"
          escopo="da equipe"
          valor={d.vencidas}
          tom={d.vencidas > 0 ? 'negativo' : 'normal'}
          nota={`${plural(d.pendentes, 'pendente', 'pendentes')} no total`}
        />
      </div>

      <Cartao titulo="Precisa de atenção">
        {alertas.length === 0 ? (
          <Vazio titulo="Nenhum alerta no momento." />
        ) : (
          <ul className="visao-geral-lista-atencao">
            {alertas.map((l) => {
              const excecoes: { texto: string; tom: 'negativo' | 'alerta' }[] = []
              if (l.vencidas > 0) excecoes.push({ texto: plural(l.vencidas, 'ação vencida', 'ações vencidas'), tom: 'negativo' })
              if (l.saldoNegativo) excecoes.push({ texto: 'Saldo operacional negativo', tom: 'negativo' })
              if (l.dadosAntigos) excecoes.push({ texto: `Dados de ${formatarData(l.dataBase)}`, tom: 'alerta' })
              const [principal, ...resto] = excecoes
              return (
                <li key={l.cliente.id} className="visao-geral-item-atencao">
                  <div className="visao-geral-atencao-info">
                    <Link para={`/clientes/${l.cliente.id}`} className="forte">
                      {l.cliente.nome}
                    </Link>
                    {resto.length > 0 && <span className="mini suave">{resto.map((r) => r.texto).join(' · ')}</span>}
                  </div>
                  {principal && <Etiqueta tom={principal.tom}>{principal.texto}</Etiqueta>}
                </li>
              )
            })}
          </ul>
        )}
      </Cartao>

      <Cartao titulo="Clientes">
        <div className="filtros">
          <Campo rotulo="Buscar" className="busca">
            <input type="search" value={busca} onChange={(e) => definir('busca', e.target.value || null)} placeholder="Nome ou etiqueta" />
          </Campo>
          <Campo rotulo="Foco do atendimento">
            <select value={foco} onChange={(e) => definir('foco', e.target.value || null)}>
              <option value="">Todos</option>
              {opcoes(FOCOS_CURTOS).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Responsável">
            <select value={resp} onChange={(e) => definir('resp', e.target.value || null)}>
              <option value="">Equipe</option>
              {db.responsaveis.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </Campo>
          <label className="campo-check">
            <input type="checkbox" checked={semInvest} onChange={(e) => definir('semInvest', e.target.checked ? '1' : null)} />
            Sem patrimônio investido
          </label>
        </div>
        {filtradas.length === 0 ? (
          <Vazio titulo="Nenhum cliente com estes filtros." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Responsável</th>
                  <th className="num">Patrimônio líquido</th>
                  <th className="num">Saldo operacional do mês</th>
                  <th className="num">Data-base</th>
                  <th>Próxima ação</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((l) => {
                  const temPilulaPrazo = Boolean(
                    l.acao.tarefa && (tarefaVencida(l.acao.tarefa, agora) || tarefaVenceHoje(l.acao.tarefa, agora)),
                  )
                  const textoContato =
                    l.contato.estado === 'sem_contato_registrado' ? 'Sem contato registrado' : 'Contato atrasado'
                  const metaCliente = [STATUS_CLIENTE[l.cliente.status], ...l.cliente.focos.map((f) => FOCOS_CURTOS[f])].join(' · ')
                  return (
                    <tr key={l.cliente.id} className="clicavel" onClick={() => navegar(`/clientes/${l.cliente.id}`)}>
                      <td>
                        <Link para={`/clientes/${l.cliente.id}`} className="forte" onClick={(e) => e.stopPropagation()}>
                          {l.cliente.nome}
                        </Link>
                        <div className="visao-geral-meta-cliente mini suave">
                          <span>{metaCliente}</span>
                          {l.semContato &&
                            (temPilulaPrazo ? (
                              <span className="texto-alerta">· {textoContato}</span>
                            ) : (
                              <Etiqueta tom="alerta">{textoContato}</Etiqueta>
                            ))}
                        </div>
                      </td>
                      <td>{nomeResponsavel(mapas, l.cliente.responsavelId)}</td>
                      <td className="num">{l.temDados ? <Dinheiro valor={l.comp.liquido} /> : <span className="suave">Sem dados financeiros</span>}</td>
                      <td className="num">
                        {l.fluxo.quantidadeLinhas > 0 ? <Dinheiro valor={l.fluxo.saldoOperacional} sinal /> : <span className="suave">Sem lançamentos</span>}
                      </td>
                      <td className="num">{l.dataBase ? formatarData(l.dataBase) : '—'}</td>
                      <td>
                        {l.acao.tarefa ? (
                          <div className="visao-geral-proxima-acao">
                            <div className="pequeno visao-geral-acao-titulo">{l.acao.tarefa.titulo}</div>
                            <EtiquetaPrazo tarefa={l.acao.tarefa} agora={agora} />
                          </div>
                        ) : (
                          <span className="suave">Nenhuma</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
    </div>
  )
}
