import { useMemo } from 'react'
import { coberturaReserva, ehMesValido, margemMensal, mesDe, necessidadeTotalAportes, resumoDividas } from '../domain'
import { useAgora, useDb } from '../store'
import { CabecalhoPagina, Campo, Dinheiro, Etiqueta, Vazio } from '../ui/componentes'
import { nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarFracao, formatarMesLongo } from '../ui/formato'
import { Link, definirParametro, useRota } from '../ui/rotas'

export default function Planejamento() {
  const db = useDb()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const hoje = agora.slice(0, 10)
  const mesParam = rota.params.get('mes')
  const mes = mesParam && ehMesValido(mesParam) ? mesParam : mesDe(hoje)
  const resp = rota.params.get('resp') ?? ''

  const linhas = useMemo(
    () =>
      db.clientes
        .filter((c) => !c.arquivado && c.status !== 'potencial' && c.status !== 'inativo')
        .filter((c) => !resp || c.responsavelId === resp)
        .map((c) => ({
          cliente: c,
          margem: margemMensal(db, c.id, mes),
          dividas: resumoDividas(db, [c.id], mes),
          reserva: coberturaReserva(db, c.id, mes),
          aportes: necessidadeTotalAportes(db, c.id, hoje),
          plano: db.planosDivida.some((p) => p.clienteId === c.id),
          metas: db.metas.filter((m) => m.clienteId === c.id && m.status === 'ativa').length,
        }))
        .sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR')),
    [db, mes, hoje, resp],
  )

  return (
    <>
      <CabecalhoPagina
        titulo="Planejamento"
        contexto={`${formatarMesLongo(mes)} · clientes ativos e em implantação`}
        ajuda={
          <>
            <p>Orçamento previsto, dívidas, reserva e metas de cada cliente no mês escolhido. Os detalhes e simuladores ficam na ficha de cada cliente.</p>
            <p>
              Margem = renda recorrente prevista − gastos de vida previstos − parcelas obrigatórias, cada compromisso descontado uma vez. Com margem negativa, a
              capacidade de aporte é zero e o déficit precisa ser resolvido antes de metas de investimento. Nenhum limite universal de endividamento é aplicado.
            </p>
          </>
        }
        acoes={
          <>
            <Campo rotulo="Mês">
              <input type="month" value={mes} onChange={(e) => e.target.value && definirParametro(rota, 'mes', e.target.value)} />
            </Campo>
            <Campo rotulo="Responsável">
              <select value={resp} onChange={(e) => definirParametro(rota, 'resp', e.target.value || null)}>
                <option value="">Equipe</option>
                {db.responsaveis.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </select>
            </Campo>
          </>
        }
      />
      {linhas.length === 0 ? (
        <Vazio titulo="Nenhum cliente ativo ou em implantação neste filtro." />
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Cliente</th>
                <th className="num">Margem para destinações</th>
                <th className="num">Parcelas do mês</th>
                <th>Parcelas ÷ renda</th>
                <th>Cobertura da reserva</th>
                <th className="num">Aportes necessários × capacidade</th>
                <th>Plano</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const insuficiente = l.aportes.total > l.margem.capacidadeDestinacao
                return (
                  <tr key={l.cliente.id}>
                    <td>
                      <Link para={`/clientes/${l.cliente.id}?aba=metas&mes=${mes}`} className="forte">
                        {l.cliente.nome}
                      </Link>
                      <div className="mini suave">{nomeResponsavel(mapas, l.cliente.responsavelId)}</div>
                    </td>
                    <td className="num">
                      {l.margem.margem === null ? <span className="suave">Sem orçamento previsto</span> : <Dinheiro valor={l.margem.margem} sinal />}
                      {l.margem.deficit !== null && l.margem.deficit > 0 && (
                        <div>
                          <Etiqueta tom="negativo">Déficit a resolver</Etiqueta>
                        </div>
                      )}
                    </td>
                    <td className="num">{l.dividas.servicoMensal.valor === null ? '—' : <Dinheiro valor={l.dividas.servicoMensal.valor} />}</td>
                    <td>{l.dividas.comprometimento.fracao === null ? <span className="suave">Não calculável</span> : formatarFracao(l.dividas.comprometimento.fracao)}</td>
                    <td>
                      {l.reserva.meses === null ? (
                        <span className="suave">Não calculável</span>
                      ) : (
                        `${l.reserva.meses.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses${l.reserva.metaMeses ? ` de ${l.reserva.metaMeses}` : ''}`
                      )}
                    </td>
                    <td className="num">
                      {l.metas === 0 ? (
                        <span className="suave">Sem metas ativas</span>
                      ) : (
                        <>
                          <Dinheiro valor={l.aportes.total} /> / <Dinheiro valor={l.margem.capacidadeDestinacao} />
                          {insuficiente && <div className="texto-alerta mini forte">Insuficiente</div>}
                        </>
                      )}
                    </td>
                    <td>
                      {l.plano ? (
                        <Link para={`/clientes/${l.cliente.id}?aba=dividas&mes=${mes}`}>Plano de dívidas</Link>
                      ) : l.dividas.total.valor ? (
                        <Link para={`/clientes/${l.cliente.id}?aba=dividas&mes=${mes}`}>Sem plano: criar</Link>
                      ) : (
                        <span className="suave">Sem dívidas</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
