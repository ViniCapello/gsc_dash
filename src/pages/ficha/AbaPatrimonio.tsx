import { useMemo, useState, type SubmitEvent } from 'react'
import {
  composicaoPatrimonio,
  distribuicaoInvestimentos,
  evolucaoPatrimonio,
  fotografiaDoMomento,
  novoId,
  parsePercentualBR,
  parseValorDigitado,
  percentualParaBp,
  posicoesAtuais,
  reconciliarEvolucao,
  vencimentosProximos,
  type Ativo,
  type ClasseInvestimento,
  type FotografiaPatrimonio,
  type Id,
  type PosicaoInvestimento,
  type TipoAtivo,
} from '../../domain'
import { salvarRegistro, useDb, useStore } from '../../store'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { Aviso, Campo, Cartao, DataBase, Dinheiro, Kpi, MenuMais, Modal, ValorIndicador, Vazio, tomDoStatus } from '../../ui/componentes'
import { textoOuNull } from '../../ui/consultas'
import { bpParaCampo, centavosParaCampo, formatarBp, formatarData, formatarMes } from '../../ui/formato'
import { BarrasRanqueadas, GraficoLinha } from '../../ui/graficos'
import { CLASSES_INVESTIMENTO, TIPOS_ATIVO, opcoes } from '../../ui/rotulos'
import type { PropsAba } from './FichaCliente'
import { ComposicaoBruto } from '../../ui/blocos/ComposicaoBruto'

export function AbaPatrimonio({ cliente, mes, agora }: PropsAba) {
  const db = useDb()
  const store = useStore()
  const { excluir, elemento: dialogoExclusao } = useExclusao()
  const ids = useMemo(() => [cliente.id], [cliente.id])
  const hoje = agora.slice(0, 10)
  const [posicao, setPosicao] = useState<{ base: PosicaoInvestimento | null; modo: 'nova' | 'atualizar' | 'editar' } | null>(null)
  const [ativo, setAtivo] = useState<Ativo | 'novo' | null>(null)
  const [historico, setHistorico] = useState<Id | null>(null)
  const [mesA, setMesA] = useState('')
  const [mesB, setMesB] = useState('')
  const [mensagem, setMensagem] = useState<string | null>(null)

  const d = useMemo(
    () => ({
      comp: composicaoPatrimonio(db, ids),
      posicoes: posicoesAtuais(db, ids).sort((a, b) => b.valorMercado - a.valorMercado),
      dist: distribuicaoInvestimentos(db, ids),
      vencimentos: vencimentosProximos(db, ids, hoje, 90),
      evolucao: evolucaoPatrimonio(db, cliente.id),
    }),
    [db, ids, cliente.id, hoje],
  )
  const ativos = db.ativos.filter((a) => a.titulares.some((t) => t.clienteId === cliente.id))
  const fotografias = db.fotografias.filter((f) => f.clienteId === cliente.id).sort((a, b) => a.mes.localeCompare(b.mes))
  const reconciliacao = mesA && mesB && mesA < mesB ? reconciliarEvolucao(db, cliente.id, mesA, mesB) : null
  const liquidoPorMes = new Map(d.evolucao.map((e) => [e.mes, e.liquido]))

  function excluirPosicao(p: PosicaoInvestimento, todoHistorico: boolean) {
    const registros = db.posicoes.filter((x) => x.posicaoId === p.posicaoId).length
    excluir({
      alvo: { colecao: 'posicoes', id: p.id, todoHistorico },
      titulo: todoHistorico ? 'Excluir posição' : 'Excluir registro da posição',
      descricao: todoHistorico ? (
        <>
          A posição {p.ativo} ({p.instituicao}) será excluída com todo o histórico de valores ({registros} {registros === 1 ? 'registro' : 'registros'}).
        </>
      ) : (
        <>
          O valor de {p.ativo} em {formatarData(p.dataBase)} (<Dinheiro valor={p.valorMercado} />) será excluído.
          {registros > 1 ? ' A posição passa a usar o registro anterior mais recente.' : ' É o único registro: a posição sai do patrimônio.'}
        </>
      ),
      feito: todoHistorico ? 'Posição excluída' : 'Registro excluído',
    })
  }

  function registrarFotografia() {
    if (fotografias.some((f) => f.mes === mes)) {
      setMensagem(`Já existe fotografia de ${formatarMes(mes)}. Fotografias históricas não são alteradas.`)
      return
    }
    const base = fotografiaDoMomento(db, cliente.id, mes, hoje)
    const foto: FotografiaPatrimonio = { ...base, id: novoId('fot'), criadoEm: '', atualizadoEm: '' }
    store.executar((b, ctx) => salvarRegistro(b, 'fotografias', foto, ctx))
    setMensagem(`Fotografia de ${formatarMes(mes)} registrada com os valores cadastrados hoje.`)
  }

  return (
    <>
      {d.comp.datasBaseDivergentes && (
        <Aviso>
          Os componentes têm datas-base diferentes (de {formatarData(d.comp.dataBaseMaisAntiga)} a {formatarData(d.comp.dataBaseMaisRecente)}). O total soma informações
          de momentos distintos.
        </Aviso>
      )}
      <div className="faixa-kpi">
        <Kpi rotulo="Patrimônio bruto" natureza="cadastrado" valor={<ValorIndicador status={d.comp.status} valor={d.comp.bruto} />} ajuda="Caixa + investimentos + imóveis + outros bens" />
        <Kpi rotulo="Dívidas" natureza="cadastrado" valor={<Dinheiro valor={d.comp.dividas} />} ajuda="Saldo atribuído, subtraído uma única vez" />
        <Kpi rotulo="Patrimônio líquido" natureza="cadastrado" valor={<ValorIndicador status={d.comp.status} valor={d.comp.liquido} />} tom={tomDoStatus(d.comp.status, d.comp.liquido)} ajuda="Patrimônio bruto menos o saldo atribuído das dívidas." />
        <Kpi rotulo="Disponível" natureza="cadastrado" valor={<Dinheiro valor={d.comp.disponivel} />} ajuda="Caixa e aplicações marcadas como disponíveis" />
        <Kpi rotulo="Imobilizado" natureza="estimativa" valor={<Dinheiro valor={d.comp.imobilizado} />} ajuda="Imóveis e outros bens (não é caixa)" />
      </div>
      {d.comp.avisos.length > 0 && <p className="mini suave">{d.comp.avisos.join(' ')}</p>}
      <ComposicaoBruto comp={d.comp} />

      <Cartao
        titulo="Investimentos"
        subtitulo="Posição mais recente de cada aplicação. Uma posição aparece em várias telas, mas entra uma única vez no patrimônio."
        acoes={
          <button type="button" className="botao primario" onClick={() => setPosicao({ base: null, modo: 'nova' })}>
            Nova posição
          </button>
        }
      >
        {d.posicoes.length === 0 ? (
          <Vazio titulo="Nenhuma posição de investimento cadastrada.">Clientes sem investimentos seguem com orçamento, dívidas e metas normalmente.</Vazio>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Instituição e ativo</th>
                  <th>Classe</th>
                  <th className="num">Valor de mercado</th>
                  <th>Data-base</th>
                  <th>Liquidez informada</th>
                  <th>Vencimento</th>
                  <th className="acoes">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.posicoes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="forte">{p.ativo}</div>
                      <div className="mini suave">
                        {p.instituicao}
                        {p.elegivelReserva ? '; elegível para reserva' : ''}
                      </div>
                    </td>
                    <td>{CLASSES_INVESTIMENTO[p.classe]}</td>
                    <td className="num">
                      <Dinheiro valor={p.valorMercado} />
                    </td>
                    <td className="num">{formatarData(p.dataBase)}</td>
                    <td>{p.liquidez ?? <span className="suave">Não informada</span>}</td>
                    <td className="num">{p.vencimento ? formatarData(p.vencimento) : '—'}</td>
                    <td className="acoes-linha">
                      <div className="bloco-acoes">
                        <button type="button" className="botao mini" onClick={() => setPosicao({ base: p, modo: 'atualizar' })}>
                          Atualizar valor
                        </button>
                        <MenuMais
                          aria-label={`Mais ações para ${p.ativo}`}
                          itens={[
                            { rotulo: 'Corrigir', aoAcionar: () => setPosicao({ base: p, modo: 'editar' }) },
                            { rotulo: 'Histórico', aoAcionar: () => setHistorico(p.posicaoId) },
                            { rotulo: 'Excluir', perigo: true, aoAcionar: () => excluirPosicao(p, true) },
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

      {d.posicoes.length > 0 && (
        <div className="grade grade-3">
          <Cartao titulo="Por classe" nivel={3}>
            <BarrasRanqueadas itens={d.dist.porClasse.map((c) => ({ rotulo: CLASSES_INVESTIMENTO[c.classe], valor: c.valor }))} />
          </Cartao>
          <Cartao titulo="Por instituição" nivel={3}>
            <BarrasRanqueadas itens={d.dist.porInstituicao.map((c) => ({ rotulo: c.instituicao, valor: c.valor }))} />
          </Cartao>
          <Cartao titulo="Vencimentos nos próximos 90 dias" nivel={3}>
            {d.vencimentos.length === 0 ? (
              <p className="pequeno suave">Nenhum vencimento cadastrado no período.</p>
            ) : (
              <ul className="pilha pequeno ficha-lista-limpa">
                {d.vencimentos.map((p) => (
                  <li key={p.id}>
                    <span className="forte">{formatarData(p.vencimento)}</span>: {p.ativo} (<Dinheiro valor={p.valorMercado} />)
                  </li>
                ))}
              </ul>
            )}
            <p className="mini suave mt-pequeno">Rentabilidade percentual: histórico insuficiente nesta etapa.</p>
          </Cartao>
        </div>
      )}

      <Cartao
        titulo="Caixa e outros bens"
        subtitulo="Veículos e participações empresariais com valor, data e fonte da estimativa. Bens compartilhados usam o mesmo cadastro com a parte de cada titular."
        acoes={
          <button type="button" className="botao" onClick={() => setAtivo('novo')}>
            Novo bem ou conta
          </button>
        }
      >
        {ativos.length === 0 ? (
          <Vazio titulo="Nenhum bem ou conta cadastrado." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Bem</th>
                  <th>Tipo</th>
                  <th className="num">Valor total</th>
                  <th className="num">Parte do cliente</th>
                  <th>Data-base e fonte</th>
                  <th className="acoes">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ativos.map((a) => {
                  const parte = a.titulares.find((t) => t.clienteId === cliente.id)?.participacaoBp ?? 0
                  return (
                    <tr key={a.id}>
                      <td>
                        {a.descricao}
                        {a.tipo === 'participacao_empresarial' && (
                          <div className="mini suave">Base de consolidação: {a.baseConsolidacao === 'ativos_subjacentes' ? 'ativos subjacentes' : 'valor da participação'}</div>
                        )}
                      </td>
                      <td>{TIPOS_ATIVO[a.tipo]}</td>
                      <td className="num">{a.valor === null ? <span className="suave">Não informado</span> : <Dinheiro valor={a.valor} />}</td>
                      <td className="num">{formatarBp(parte)}</td>
                      <td>
                        <DataBase data={a.dataBase} />
                        {a.fonte && <div className="mini suave">Fonte: {a.fonte}</div>}
                      </td>
                      <td className="acoes-linha">
                        <MenuMais
                          aria-label={`Mais ações para ${a.descricao}`}
                          itens={[
                            { rotulo: 'Editar', aoAcionar: () => setAtivo(a) },
                            {
                              rotulo: 'Excluir',
                              perigo: true,
                              aoAcionar: () =>
                                excluir({
                                  alvo: { colecao: 'ativos', id: a.id },
                                  titulo: 'Excluir bem ou conta',
                                  descricao: (
                                    <>
                                      {a.descricao} será excluído do patrimônio{a.titulares.length > 1 ? ', também para os outros titulares' : ''}. Fotografias já registradas não
                                      mudam.
                                    </>
                                  ),
                                  feito: 'Bem excluído',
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
      </Cartao>

      <div className="grade grade-2">
        <Cartao
          titulo="Fotografias mensais"
          subtitulo="Histórico preservado: editar um lançamento não altera uma fotografia já registrada."
          acoes={
            <button type="button" className="botao" onClick={registrarFotografia}>
              Registrar fotografia de {formatarMes(mes)}
            </button>
          }
        >
          {mensagem && <Aviso tom="info">{mensagem}</Aviso>}
          {d.evolucao.length === 0 ? (
            <Vazio titulo="Nenhuma fotografia registrada." />
          ) : (
            <GraficoLinha
              titulo="Patrimônio líquido"
              subtitulo={`R$, ${formatarMes(d.evolucao[0].mes)} a ${formatarMes(d.evolucao[d.evolucao.length - 1].mes)}`}
              dados={d.evolucao.map((e) => ({ rotulo: formatarMes(e.mes), valor: e.liquido }))}
              nomeValor="Patrimônio líquido"
            />
          )}
          {fotografias.length > 0 && (
            <details className="mt-pequeno nao-imprimir ficha-detalhes">
              <summary className="pequeno">Fotografias registradas ({fotografias.length})</summary>
              <table className="tabela mt-pequeno">
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Data-base</th>
                    <th className="num">Patrimônio líquido</th>
                    <th className="acoes">
                      <span className="visualmente-oculto">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...fotografias].reverse().map((f) => (
                    <tr key={f.id}>
                      <td>{formatarMes(f.mes)}</td>
                      <td className="num">{formatarData(f.dataBase)}</td>
                      <td className="num">
                        <Dinheiro valor={liquidoPorMes.get(f.mes) ?? null} />
                      </td>
                      <td className="acoes-linha">
                        <MenuMais
                          aria-label={`Mais ações para a fotografia de ${formatarMes(f.mes)}`}
                          itens={[
                            {
                              rotulo: 'Excluir',
                              perigo: true,
                              aoAcionar: () =>
                                excluir({
                                  alvo: { colecao: 'fotografias', id: f.id },
                                  titulo: 'Excluir fotografia',
                                  descricao: <>A fotografia de {formatarMes(f.mes)} será excluída. Depois, dá para registrar outra para esse mês com os valores atuais.</>,
                                  feito: 'Fotografia excluída',
                                }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </Cartao>
        <Cartao titulo="O que explica a variação" subtitulo="Mudança de patrimônio não é rentabilidade: inclui aportes, resgates, dívidas e reavaliações.">
          <div className="linha">
            <Campo rotulo="De">
              <select value={mesA} onChange={(e) => setMesA(e.target.value)}>
                <option value="">Escolha…</option>
                {fotografias.map((f) => (
                  <option key={f.id} value={f.mes}>
                    {formatarMes(f.mes)}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Até">
              <select value={mesB} onChange={(e) => setMesB(e.target.value)}>
                <option value="">Escolha…</option>
                {fotografias.map((f) => (
                  <option key={f.id} value={f.mes}>
                    {formatarMes(f.mes)}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          {reconciliacao ? (
            <table className="tabela mt-pequeno">
              <tbody>
                <tr>
                  <td>Variação do patrimônio líquido</td>
                  <td className="num">{reconciliacao.variacaoLiquido === null ? 'Não disponível' : <Dinheiro valor={reconciliacao.variacaoLiquido} sinal />}</td>
                </tr>
                <tr>
                  <td>Poupança nova (aportes líquidos registrados)</td>
                  <td className="num">{reconciliacao.poupancaNova === null ? 'Não disponível' : <Dinheiro valor={reconciliacao.poupancaNova} />}</td>
                </tr>
                <tr>
                  <td>Redução de dívida</td>
                  <td className="num">{reconciliacao.reducaoDivida === null ? 'Não disponível' : <Dinheiro valor={reconciliacao.reducaoDivida} />}</td>
                </tr>
                <tr>
                  <td>Variação estimada de preço</td>
                  <td className="num">{reconciliacao.variacaoEstimadaPreco === null ? 'Histórico insuficiente' : <Dinheiro valor={reconciliacao.variacaoEstimadaPreco} />}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="pequeno suave mt-pequeno">Escolha dois meses com fotografia (o primeiro antes do segundo).</p>
          )}
          {reconciliacao && reconciliacao.avisos.length > 0 && <p className="mini suave">{reconciliacao.avisos.join(' ')}</p>}
        </Cartao>
      </div>

      {posicao && <FormPosicao clienteId={cliente.id} base={posicao.base} modo={posicao.modo} hoje={hoje} aoFechar={() => setPosicao(null)} />}
      {ativo && <FormAtivo clienteId={cliente.id} ativo={ativo === 'novo' ? null : ativo} hoje={hoje} aoFechar={() => setAtivo(null)} />}
      <Modal titulo="Histórico da posição" aberto={historico !== null} aoFechar={() => setHistorico(null)}>
        <table className="tabela">
          <thead>
            <tr>
              <th>Data-base</th>
              <th className="num">Valor de mercado</th>
              <th>Origem</th>
              <th className="acoes">
                <span className="visualmente-oculto">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {db.posicoes
              .filter((p) => p.posicaoId === historico)
              .sort((a, b) => b.dataBase.localeCompare(a.dataBase))
              .map((p) => (
                <tr key={p.id}>
                  <td className="num">{formatarData(p.dataBase)}</td>
                  <td className="num">
                    <Dinheiro valor={p.valorMercado} />
                  </td>
                  <td>{p.origem === 'importacao_csv' ? 'Importação CSV' : p.origem === 'demonstracao' ? 'Demonstração' : 'Manual'}</td>
                  <td className="acoes-linha">
                    <MenuMais
                      aria-label={`Mais ações para o registro de ${formatarData(p.dataBase)}`}
                      itens={[
                        {
                          rotulo: 'Corrigir',
                          aoAcionar: () => {
                            setHistorico(null)
                            setPosicao({ base: p, modo: 'editar' })
                          },
                        },
                        { rotulo: 'Excluir', perigo: true, aoAcionar: () => excluirPosicao(p, false) },
                      ]}
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </Modal>
      {dialogoExclusao}
    </>
  )
}

function FormPosicao({ clienteId, base, modo, hoje, aoFechar }: { clienteId: Id; base: PosicaoInvestimento | null; modo: 'nova' | 'atualizar' | 'editar'; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [instituicao, setInstituicao] = useState(base?.instituicao ?? '')
  const [ativo, setAtivo] = useState(base?.ativo ?? '')
  const [classe, setClasse] = useState<ClasseInvestimento>(base?.classe ?? 'renda_fixa')
  const [valor, setValor] = useState(modo === 'atualizar' ? '' : centavosParaCampo(base?.valorMercado ?? null))
  const [dataBase, setDataBase] = useState(modo === 'atualizar' ? hoje : (base?.dataBase ?? hoje))
  const [liquidez, setLiquidez] = useState(base?.liquidez ?? '')
  const [vencimento, setVencimento] = useState(base?.vencimento ?? '')
  const [reserva, setReserva] = useState(base?.elegivelReserva ?? false)
  const [erro, setErro] = useState<string | null>(null)

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    const v = parseValorDigitado(valor)
    if (!instituicao.trim() || !ativo.trim()) return setErro('Informe instituição e ativo.')
    if (!v.ok || v.valor < 0) return setErro('Informe o valor de mercado (zero ou positivo).')
    if (!dataBase) return setErro('Informe a data-base.')
    const posicaoId = base?.posicaoId ?? novoId('pos')
    const duplicada = db.posicoes.find((p) => p.posicaoId === posicaoId && p.dataBase === dataBase && p.id !== (modo === 'editar' ? base?.id : undefined))
    if (duplicada) return setErro('Já existe valor desta posição nessa data-base. Use outra data ou corrija o registro existente.')
    const registro: PosicaoInvestimento = {
      id: modo === 'editar' && base ? base.id : novoId('psv'),
      criadoEm: '',
      atualizadoEm: '',
      posicaoId,
      clienteId,
      dataBase,
      instituicao: instituicao.trim(),
      classe,
      ativo: ativo.trim(),
      valorMercado: v.valor,
      liquidez: textoOuNull(liquidez),
      vencimento: vencimento || null,
      elegivelReserva: reserva,
      origem: modo === 'editar' && base ? base.origem : 'manual',
    }
    store.executar((b, ctx) => salvarRegistro(b, 'posicoes', registro, ctx))
    aoFechar()
  }

  return (
    <Modal
      titulo={modo === 'atualizar' ? `Atualizar valor: ${base?.ativo}` : modo === 'editar' ? `Corrigir registro: ${base?.ativo}` : 'Nova posição de investimento'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-posicao" className="botao primario">
            Salvar
          </button>
        </>
      }
    >
      <form id="form-posicao" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        {modo !== 'atualizar' && (
          <>
            <Campo rotulo="Instituição">
              <input value={instituicao} onChange={(e) => setInstituicao(e.target.value)} autoComplete="off" />
            </Campo>
            <Campo rotulo="Ativo">
              <input value={ativo} onChange={(e) => setAtivo(e.target.value)} autoComplete="off" />
            </Campo>
            <Campo rotulo="Classe">
              <select value={classe} onChange={(e) => setClasse(e.target.value as ClasseInvestimento)}>
                {opcoes(CLASSES_INVESTIMENTO).map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Vencimento (se houver)">
              <input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
            </Campo>
            <Campo rotulo="Liquidez informada" ajuda="Como informada pela instituição; não é inventada.">
              <input value={liquidez} onChange={(e) => setLiquidez(e.target.value)} autoComplete="off" />
            </Campo>
            <label className="campo-check ficha-alinhar-fim">
              <input type="checkbox" checked={reserva} onChange={(e) => setReserva(e.target.checked)} />
              Disponível para a reserva (liquidez compatível)
            </label>
          </>
        )}
        <Campo rotulo="Valor de mercado na data-base (R$)" ajuda="Saldo informado nessa data; não é rendimento do mês.">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Data-base">
          <input type="date" value={dataBase} onChange={(e) => setDataBase(e.target.value)} />
        </Campo>
        {modo === 'atualizar' && <p className="ajuda inteiro">Cria um novo registro com esta data-base; os valores anteriores ficam no histórico.</p>}
        {modo === 'editar' && <p className="ajuda inteiro">Corrige este registro (mesma data-base ou outra). Para um valor novo, use Atualizar valor.</p>}
      </form>
    </Modal>
  )
}

function FormAtivo({ clienteId, ativo, hoje, aoFechar }: { clienteId: Id; ativo: Ativo | null; hoje: string; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const cliente = db.clientes.find((c) => c.id === clienteId)
  const familiares = cliente?.familiaId ? db.clientes.filter((c) => c.familiaId === cliente.familiaId && c.id !== clienteId) : []
  const [tipo, setTipo] = useState<TipoAtivo>(ativo?.tipo ?? 'caixa')
  const [descricao, setDescricao] = useState(ativo?.descricao ?? '')
  const [valor, setValor] = useState(centavosParaCampo(ativo?.valor ?? null))
  const [dataBase, setDataBase] = useState(ativo?.dataBase ?? hoje)
  const [fonte, setFonte] = useState(ativo?.fonte ?? '')
  const [liquidez, setLiquidez] = useState(ativo?.liquidez ?? '')
  const [reserva, setReserva] = useState(ativo?.elegivelReserva ?? false)
  const [baseConsolidacao, setBaseConsolidacao] = useState<'participacao' | 'ativos_subjacentes'>(ativo?.baseConsolidacao ?? 'participacao')
  const [partes, setPartes] = useState<Record<Id, string>>(() => {
    const inicial: Record<Id, string> = {}
    for (const t of ativo?.titulares ?? [{ clienteId, participacaoBp: 10000 }]) inicial[t.clienteId] = bpParaCampo(t.participacaoBp)
    return inicial
  })
  const [erro, setErro] = useState<string | null>(null)

  function salvar(ev: SubmitEvent) {
    ev.preventDefault()
    if (!descricao.trim()) return setErro('Informe a descrição.')
    let valorCent: number | null = null
    if (valor.trim()) {
      const v = parseValorDigitado(valor)
      if (!v.ok || v.valor < 0) return setErro('Valor inválido. Deixe em branco se não for conhecido.')
      valorCent = v.valor
    }
    const titulares = []
    for (const [id, texto] of Object.entries(partes)) {
      if (!texto.trim()) continue
      const p = parsePercentualBR(texto)
      if (!p.ok || p.valor < 0 || p.valor > 100) return setErro('Participações devem estar entre 0% e 100%.')
      if (p.valor > 0) titulares.push({ clienteId: id, participacaoBp: percentualParaBp(p.valor) })
    }
    const soma = titulares.reduce((s, t) => s + t.participacaoBp, 0)
    if (!titulares.some((t) => t.clienteId === clienteId)) return setErro('Informe a participação deste cliente.')
    if (soma > 10000) return setErro('A soma das participações passa de 100%.')
    const registro: Ativo = {
      id: ativo?.id ?? novoId('atv'),
      criadoEm: '',
      atualizadoEm: '',
      tipo,
      descricao: descricao.trim(),
      titulares,
      valor: valorCent,
      dataBase: dataBase || null,
      fonte: textoOuNull(fonte),
      liquidez: textoOuNull(liquidez),
      elegivelReserva: tipo === 'caixa' ? reserva : false,
      baseConsolidacao: tipo === 'participacao_empresarial' ? baseConsolidacao : null,
      imovelIdsSubjacentes: ativo?.imovelIdsSubjacentes ?? [],
      observacoes: ativo?.observacoes ?? null,
    }
    store.executar((b, ctx) => salvarRegistro(b, 'ativos', registro, ctx))
    aoFechar()
  }

  return (
    <Modal
      titulo={ativo ? 'Editar bem ou conta' : 'Novo bem ou conta'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-ativo" className="botao primario">
            Salvar
          </button>
        </>
      }
    >
      <form id="form-ativo" className="formulario" onSubmit={salvar} noValidate>
        {erro && (
          <div className="inteiro">
            <Aviso tom="negativo">{erro}</Aviso>
          </div>
        )}
        <Campo rotulo="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAtivo)}>
            {opcoes(TIPOS_ATIVO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Descrição">
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Valor total na data-base (R$)" ajuda="Valor do bem inteiro nessa data. Em branco = não informado (não vira zero).">
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Data-base do valor">
          <input type="date" value={dataBase} onChange={(e) => setDataBase(e.target.value)} />
        </Campo>
        <Campo rotulo="Fonte da estimativa">
          <input value={fonte} onChange={(e) => setFonte(e.target.value)} autoComplete="off" placeholder="Ex.: extrato, tabela de referência…" />
        </Campo>
        <Campo rotulo="Liquidez informada">
          <input value={liquidez} onChange={(e) => setLiquidez(e.target.value)} autoComplete="off" />
        </Campo>
        {tipo === 'caixa' && (
          <label className="campo-check inteiro">
            <input type="checkbox" checked={reserva} onChange={(e) => setReserva(e.target.checked)} />
            Pode compor a reserva
          </label>
        )}
        {tipo === 'participacao_empresarial' && (
          <Campo rotulo="Base de consolidação" className="inteiro" ajuda="Use uma só: o valor da participação ou os ativos da empresa (ex.: imóvel). Nunca as duas.">
            <select value={baseConsolidacao} onChange={(e) => setBaseConsolidacao(e.target.value as 'participacao' | 'ativos_subjacentes')}>
              <option value="participacao">Valor da participação</option>
              <option value="ativos_subjacentes">Ativos subjacentes</option>
            </select>
          </Campo>
        )}
        <fieldset className="inteiro ficha-fieldset">
          <legend className="pequeno suave">Titulares e participação (%)</legend>
          <div className="formulario tres">
            {[cliente, ...familiares].filter(Boolean).map((c) => (
              <Campo key={c!.id} rotulo={`Participação de ${c!.nome} (%)`}>
                <input inputMode="decimal" value={partes[c!.id] ?? ''} onChange={(e) => setPartes((p) => ({ ...p, [c!.id]: e.target.value }))} placeholder="0" />
              </Campo>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
