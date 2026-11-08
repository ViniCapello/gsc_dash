import { useId, useMemo } from 'react'
import {
  composicaoPatrimonio,
  imoveisDosClientes,
  periodoDoMes,
  posicoesAtuais,
  progressoMeta,
  resumoDividas,
  resumoFluxo,
} from '../../domain'
import { proximaAcao } from '../../crm'
import { useDb } from '../../store'
import { AjudaInformacao } from '../../ui/AjudaInformacao'
import { Aviso, BarraProgresso, Cartao, Dinheiro, Kpi, ValorIndicador, Vazio, tomDoStatus } from '../../ui/componentes'
import { formatarData, formatarFracao, formatarMes, formatarMesLongo } from '../../ui/formato'
import { CATEGORIAS_META } from '../../ui/rotulos'
import { TabelaTarefas } from '../../ui/blocos/TabelaTarefas'
import { Link } from '../../ui/rotas'
import type { PropsAba } from './FichaCliente'

export function AbaResumo({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const idAvisoDatas = useId()
  const ids = useMemo(() => [cliente.id], [cliente.id])
  const hoje = agora.slice(0, 10)
  const d = useMemo(
    () => ({
      comp: composicaoPatrimonio(db, ids),
      fluxo: resumoFluxo(db, ids, periodoDoMes(mes)),
      posicoes: posicoesAtuais(db, ids),
      dividas: resumoDividas(db, ids, mes),
      imoveis: imoveisDosClientes(db, ids),
      metas: db.metas.filter((m) => m.clienteId === cliente.id && m.status === 'ativa').map((m) => ({ meta: m, p: progressoMeta(db, m.id, hoje) })),
      acoes: proximaAcao(db, cliente.id, agora),
    }),
    [db, ids, cliente.id, mes, hoje, agora],
  )

  const temDadosFinanceiros = d.fluxo.quantidadeLinhas > 0 || d.comp.bruto > 0 || d.comp.dividas > 0 || d.posicoes.length > 0 || d.imoveis.length > 0
  const proximas = db.tarefas
    .filter((t) => t.clienteId === cliente.id && ['pendente', 'em_andamento', 'aguardando_cliente'].includes(t.status) && t.prazo)
    .sort((a, b) => (a.prazo && b.prazo ? (a.prazo.tipo === 'data' ? a.prazo.data : a.prazo.instante).localeCompare(b.prazo.tipo === 'data' ? b.prazo.data : b.prazo.instante) : 0))
    .slice(0, 5)

  if (!temDadosFinanceiros) {
    return (
      <div className="grade grade-lateral">
        <Cartao titulo="Ainda sem dados financeiros" subtitulo="O cadastro, as conversas, as tarefas e a agenda funcionam normalmente sem eles.">
          <Vazio titulo="Próximo passo sugerido: diagnóstico inicial e orçamento.">
            Registre o diagnóstico na aba Dívidas, os lançamentos e o orçamento em Caixa e orçamento, ou importe um CSV. Os indicadores aparecem conforme os dados forem
            cadastrados; nada é preenchido com valores estimados.
            <div className="linha mt-pequeno">
              <Link para={`/clientes/${cliente.id}?aba=dividas`} className="botao mini">
                Abrir diagnóstico
              </Link>
              <Link para={`/clientes/${cliente.id}?aba=financas`} className="botao mini">
                Lançar receitas e despesas
              </Link>
              <Link para="/dados" className="botao mini">
                Importar CSV
              </Link>
            </div>
          </Vazio>
        </Cartao>
        <Cartao titulo="Próximas ações">
          <TabelaTarefas tarefas={proximas} agora={agora} mostrarCliente={false} mostrarResponsavel={true} vazio="Nenhuma tarefa com prazo." />
        </Cartao>
      </div>
    )
  }

  return (
    <>
      {d.fluxo.saldoOperacional < 0 && (
        <Aviso tom="negativo">
          Saldo operacional negativo em {formatarMesLongo(mes)}: as despesas pagas superaram as receitas recebidas. Veja o plano em Dívidas e Metas.
        </Aviso>
      )}

      <div className="faixa-kpi ficha-resumo-kpis">
        <Kpi
          rotulo="Patrimônio líquido"
          natureza="cadastrado"
          valor={<ValorIndicador status={d.comp.status} valor={d.comp.liquido} />}
          tom={tomDoStatus(d.comp.status, d.comp.liquido)}
          nota={d.comp.dataBaseMaisRecente ? `Data-base ${formatarData(d.comp.dataBaseMaisRecente)}` : undefined}
          ajuda="Patrimônio bruto (caixa, investimentos, imóveis e outros bens nas datas-base cadastradas) menos o saldo devedor atribuído das dívidas."
        />
        <Kpi
          rotulo="Disponível"
          natureza="cadastrado"
          valor={<Dinheiro valor={d.comp.disponivel} />}
          ajuda="Soma do caixa e das aplicações financeiras marcadas como disponíveis (liquidez imediata informada). Patrimônio positivo não significa dinheiro disponível."
        />
        <Kpi
          rotulo="Saldo do mês"
          escopo={formatarMes(mes)}
          natureza="realizado"
          valor={<Dinheiro valor={d.fluxo.saldoOperacional} sinal />}
          tom={d.fluxo.saldoOperacional < 0 ? 'negativo' : d.fluxo.saldoOperacional > 0 ? 'positivo' : 'normal'}
          ajuda={
            <>
              Receitas recebidas (<Dinheiro valor={d.fluxo.receitas} />) menos despesas operacionais pagas (<Dinheiro valor={d.fluxo.despesas} />) em{' '}
              {formatarMesLongo(mes)}. Juros e encargos entram nas despesas; amortização de principal, aportes e resgates ficam fora.
            </>
          }
        />
        <Kpi
          rotulo="Dívidas"
          natureza="cadastrado"
          valor={<ValorIndicador status={d.dividas.total.status} valor={d.dividas.total.valor} />}
          tom={d.dividas.atrasadas > 0 ? 'negativo' : tomDoStatus(d.dividas.total.status, d.dividas.total.valor, false)}
          nota={
            <>
              Parcelas do mês: <ValorIndicador status={d.dividas.servicoMensal.status} valor={d.dividas.servicoMensal.valor} />
              {d.dividas.atrasadas > 0 ? ` · ${d.dividas.atrasadas} em atraso` : ''}
            </>
          }
          ajuda={
            <>
              Soma dos saldos para quitação informados nas dívidas ativas, subtraída uma única vez no patrimônio líquido. Comprometimento no mês:{' '}
              {d.dividas.comprometimento.fracao !== null ? `${formatarFracao(d.dividas.comprometimento.fracao)} da renda líquida` : d.dividas.comprometimento.descricao}.
            </>
          }
        />
      </div>

      {d.comp.datasBaseDivergentes && (
        <div className="ficha-aviso-curto">
          <span id={idAvisoDatas}>
            Os valores somados têm datas-base diferentes ({formatarData(d.comp.dataBaseMaisAntiga)} a {formatarData(d.comp.dataBaseMaisRecente)}).
          </span>
          <AjudaInformacao rotuloId={idAvisoDatas}>
            O total soma informações registradas em momentos distintos (de {formatarData(d.comp.dataBaseMaisAntiga)} a {formatarData(d.comp.dataBaseMaisRecente)}).
          </AjudaInformacao>
        </div>
      )}

      <div className="grade grade-2 ficha-resumo-grade">
        <Cartao titulo="Composição do patrimônio">
          <table className="tabela">
            <tbody>
              <tr>
                <td>Patrimônio bruto</td>
                <td className="num">
                  <Dinheiro valor={d.comp.bruto} />
                </td>
              </tr>
              <tr>
                <td>Disponível (caixa e aplicações marcadas como disponíveis)</td>
                <td className="num">
                  <Dinheiro valor={d.comp.disponivel} />
                </td>
              </tr>
              <tr>
                <td>Investimentos sem liquidez imediata informada</td>
                <td className="num">
                  <Dinheiro valor={d.comp.investimentosSemLiquidezImediata} />
                </td>
              </tr>
              <tr>
                <td>Imobilizado (imóveis e outros bens)</td>
                <td className="num">
                  <Dinheiro valor={d.comp.imobilizado} />
                </td>
              </tr>
              <tr>
                <td>Dívidas</td>
                <td className="num">
                  <Dinheiro valor={-d.comp.dividas} />
                </td>
              </tr>
              <tr className="total">
                <td>Patrimônio líquido</td>
                <td className="num">
                  <Dinheiro valor={d.comp.liquido} />
                </td>
              </tr>
            </tbody>
          </table>
          {d.comp.avisos.length > 0 && <p className="mini suave mt-pequeno">{d.comp.avisos.join(' ')}</p>}
        </Cartao>

        <Cartao titulo="Metas e próxima ação">
          {d.metas.length === 0 ? (
            <Vazio titulo="Nenhuma meta ativa." acao={<Link para={`/clientes/${cliente.id}?aba=metas`} className="botao mini">Cadastrar meta</Link>} />
          ) : (
            <ul className="pilha ficha-lista-limpa">
              {d.metas.map(({ meta, p }) => {
                const rotuloCategoria = CATEGORIAS_META[meta.categoria]
                const mostrarCategoria = rotuloCategoria.toLowerCase() !== meta.nome.trim().toLowerCase()
                return (
                  <li key={meta.id}>
                    <div className="linha-entre pequeno">
                      <span className="forte">{meta.nome}</span>
                      {mostrarCategoria && <span className="suave">{rotuloCategoria}</span>}
                    </div>
                    <BarraProgresso fracao={p.progresso} rotulo={`Progresso de ${meta.nome}`} />
                    <div className="mini suave">
                      {p.progresso === null ? 'Sem valor-alvo definido' : `${formatarFracao(p.progresso)} reservado`}
                      {meta.prazo ? `; prazo ${formatarData(meta.prazo)}` : ''}
                      {p.situacao === 'prazo_encerrado' ? '; prazo encerrado' : ''}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="ficha-secao-interna">
            <div className="linha-entre ficha-cabecalho-secao-interna">
              <h3 className="ficha-subtitulo-secao">Próxima ação</h3>
              <Link para={`/clientes/${cliente.id}?aba=tarefas`} className="botao fantasma mini">
                Ver tarefas
              </Link>
            </div>
            <TabelaTarefas tarefas={proximas} agora={agora} mostrarCliente={false} mostrarResponsavel={true} vazio="Nenhuma tarefa com prazo." />
            {d.acoes.semData.length > 0 && <p className="mini suave mt-pequeno">Mais {d.acoes.semData.length} pendência(s) sem data na aba Tarefas.</p>}
          </div>
        </Cartao>
      </div>
    </>
  )
}
