import { useMemo, useState } from 'react'
import { honorariosPorEtapa } from '../crm'
import type { EtapaFunil, Oportunidade } from '../domain'
import { moverOportunidade, useAgora, useDb, useStore } from '../store'
import { useExclusao } from '../ui/blocos/Exclusao'
import { CabecalhoPagina, Campo, Dinheiro, Etiqueta, MenuMais, Modal } from '../ui/componentes'
import { nomeCliente, nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarData, plural } from '../ui/formato'
import { FormOportunidade } from '../ui/formularios/FormOportunidade'
import { ETAPAS_FUNIL, opcoes } from '../ui/rotulos'
import { Link, definirParametro, useRota } from '../ui/rotas'

const ETAPAS_ATIVAS: EtapaFunil[] = ['novo_contato', 'reuniao', 'diagnostico', 'proposta', 'negociacao']
const ETAPAS_FINAIS: EtapaFunil[] = ['ganho', 'perdido']
const ORDEM_ETAPAS: EtapaFunil[] = [...ETAPAS_ATIVAS, ...ETAPAS_FINAIS]

export default function Funil() {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const hoje = agora.slice(0, 10)
  const mapas = useMapas()
  const rota = useRota()
  const resp = rota.params.get('resp') ?? ''
  const [nova, setNova] = useState(false)
  const [editando, setEditando] = useState<Oportunidade | null>(null)
  const [perda, setPerda] = useState<{ op: Oportunidade; motivo: string } | null>(null)
  const [finaisAbertas, setFinaisAbertas] = useState<{ ganho: boolean; perdido: boolean }>({
    ganho: false,
    perdido: false,
  })
  const { excluir, elemento } = useExclusao()

  const oportunidades = useMemo(() => db.oportunidades.filter((o) => !resp || o.responsavelId === resp), [db, resp])
  const porEtapa = useMemo(() => honorariosPorEtapa(oportunidades), [oportunidades])

  function mover(op: Oportunidade, etapa: EtapaFunil) {
    if (etapa === 'perdido') return setPerda({ op, motivo: op.motivoPerda ?? '' })
    store.executar((b, ctx) => moverOportunidade(b, op.id, etapa, ctx))
  }

  function alternarFinal(etapa: 'ganho' | 'perdido') {
    setFinaisAbertas((atual) => ({ ...atual, [etapa]: !atual[etapa] }))
  }

  return (
    <div className="funil-pagina">
      <CabecalhoPagina
        titulo="Funil comercial"
        contexto={`${plural(oportunidades.length, 'oportunidade', 'oportunidades')} · Honorários em proposta`}
        ajuda={
          <>
            <p>
              Complementar ao cadastro: cada oportunidade aponta para um cadastro existente e pode haver mais de uma por cliente. Mover no funil não altera
              dados financeiros.
            </p>
            <p className="sem-margem">
              Valores de proposta são honorários da GSC, opcionais (proposta, nunca receita realizada); patrimônio do cliente e volume de crédito não são
              receita da GSC.
            </p>
          </>
        }
        acoes={
          <>
            <Campo rotulo="Responsável" className="funil-filtro-responsavel">
              <select value={resp} onChange={(e) => definirParametro(rota, 'resp', e.target.value || null)}>
                <option value="">Equipe</option>
                {db.responsaveis.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <button type="button" className="botao primario" onClick={() => setNova(true)}>
              Nova oportunidade
            </button>
          </>
        }
      />
      <div className="quadro-envoltorio">
        <div className="quadro" role="region" aria-label="Etapas do funil comercial">
          {ORDEM_ETAPAS.map((etapa) => {
            const coluna = oportunidades.filter((o) => o.etapa === etapa)
            const soma = porEtapa.get(etapa)
            const ehFinal = etapa === 'ganho' || etapa === 'perdido'
            const recolhida = ehFinal && !finaisAbertas[etapa]
            return (
              <section
                key={etapa}
                className={`coluna-quadro${ehFinal ? ' coluna-quadro-final' : ''}${recolhida ? ' coluna-quadro-recolhida' : ''}`}
                aria-label={ETAPAS_FUNIL[etapa]}
              >
                <div className="coluna-quadro-cabecalho">
                  <div className="coluna-quadro-titulo-linha">
                    <h3>
                      <span>{ETAPAS_FUNIL[etapa]}</span>
                      <span className="suave num">{coluna.length}</span>
                    </h3>
                    {ehFinal && !recolhida && (
                      <button
                        type="button"
                        className="botao mini fantasma coluna-quadro-alternar"
                        aria-expanded={true}
                        onClick={() => alternarFinal(etapa)}
                      >
                        Ocultar
                      </button>
                    )}
                  </div>
                  {!recolhida && soma && soma.quantidade > soma.semValor && (
                    <p className="mini suave sem-margem num" title="Soma dos honorários propostos informados nesta etapa">
                      Propostas: <Dinheiro valor={soma.honorarios} />
                      {soma.semValor > 0 && ` (${soma.semValor} sem valor)`}
                    </p>
                  )}
                </div>
                {recolhida ? (
                  <button
                    type="button"
                    className="botao mini coluna-quadro-alternar"
                    aria-expanded={false}
                    onClick={() => alternarFinal(etapa)}
                  >
                    Mostrar
                  </button>
                ) : (
                  <>
                    {coluna.length === 0 && <p className="mini suave">Nenhuma</p>}
                    {coluna.map((o) => {
                      const emAberto = o.etapa !== 'ganho' && o.etapa !== 'perdido'
                      const vencido = Boolean(emAberto && o.previsaoFechamento && o.previsaoFechamento < hoje)
                      const nome = nomeCliente(mapas.clientes.get(o.clienteId))
                      const servico = o.servico.trim()
                      const mostrarServico = Boolean(servico && servico.toLowerCase() !== nome.toLowerCase())
                      return (
                        <div key={o.id} className="item-quadro">
                          <div className="item-quadro-topo">
                            <div className="item-quadro-identificacao">
                              <Link para={`/clientes/${o.clienteId}`} className="titulo-item">
                                {nome}
                              </Link>
                            </div>
                            <MenuMais
                              aria-label={`Mais ações para ${nome}${mostrarServico ? ` (${servico})` : ''}`}
                              itens={[
                                ...opcoes(ETAPAS_FUNIL).map(([v, r]) => ({
                                  rotulo: `Mover para ${r}`,
                                  desabilitado: v === o.etapa,
                                  aoAcionar: () => mover(o, v),
                                })),
                                { rotulo: 'Editar', aoAcionar: () => setEditando(o) },
                                {
                                  rotulo: 'Excluir',
                                  perigo: true,
                                  aoAcionar: () =>
                                    excluir({
                                      alvo: { colecao: 'oportunidades', id: o.id },
                                      titulo: 'Excluir oportunidade',
                                      descricao: <>A oportunidade {o.servico} será excluída.</>,
                                      feito: 'Oportunidade excluída',
                                    }),
                                },
                              ]}
                            />
                          </div>
                          {mostrarServico && <div className="mini suave item-quadro-subtitulo">{servico}</div>}
                          <div className="mini suave item-quadro-responsavel">{nomeResponsavel(mapas, o.responsavelId)}</div>
                          <div className="item-quadro-valor mini num">
                            {o.valorProposta !== null ? (
                              <Dinheiro valor={o.valorProposta} />
                            ) : (
                              <span className="suave">Sem honorário informado</span>
                            )}
                          </div>
                          <div className="item-quadro-passo mini">
                            {o.etapa === 'perdido' && o.motivoPerda ? (
                              <span className="suave">Motivo: {o.motivoPerda}</span>
                            ) : (
                              <>
                                {o.proximoPasso && (
                                  <span>
                                    {o.proximoPasso}
                                    <span className="suave">{' · '}</span>
                                  </span>
                                )}
                                <span className="suave num">
                                  {o.previsaoFechamento ? `Prazo ${formatarData(o.previsaoFechamento)}` : `Aberta em ${formatarData(o.abertaEm)}`}
                                </span>
                                {vencido && <Etiqueta tom="negativo">Vencido</Etiqueta>}
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </>
                )}
              </section>
            )
          })}
        </div>
      </div>
      <FormOportunidade aberto={nova} aoFechar={() => setNova(false)} />
      <FormOportunidade aberto={editando !== null} aoFechar={() => setEditando(null)} oportunidade={editando} />
      <Modal
        titulo="Marcar como perdida"
        aberto={perda !== null}
        aoFechar={() => setPerda(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setPerda(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao primario"
              onClick={() => {
                if (!perda) return
                store.executar((b, ctx) => moverOportunidade(b, perda.op.id, 'perdido', ctx, perda.motivo.trim() || null))
                setPerda(null)
              }}
            >
              Confirmar
            </button>
          </>
        }
      >
        <Campo rotulo="Motivo da perda (opcional, se informado pelo cliente)">
          <input value={perda?.motivo ?? ''} onChange={(e) => setPerda((p) => (p ? { ...p, motivo: e.target.value } : p))} autoComplete="off" />
        </Campo>
      </Modal>
      {elemento}
    </div>
  )
}
