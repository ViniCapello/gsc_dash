import { useMemo, useState } from 'react'
import { somarDias, type Prioridade, type StatusTarefa, type Tarefa } from '../domain'
import { dataDoPrazo, ordenarPorPrazo, tarefaAberta, tarefaVenceHoje, tarefaVencida } from '../crm'
import { mudarStatusTarefa, useAgora, useDb, useStore } from '../store'
import { CabecalhoPagina, Campo, MenuMais } from '../ui/componentes'
import { clientesAtivosNaLista, nomeCliente, nomeResponsavel, useMapas } from '../ui/consultas'
import { plural } from '../ui/formato'
import { FormTarefa } from '../ui/formularios/FormTarefa'
import { useExclusao, type PedidoExclusao } from '../ui/blocos/Exclusao'
import { ModalModelo } from '../ui/blocos/ModalModelo'
import { EtiquetaPrazo, TabelaTarefas } from '../ui/blocos/TabelaTarefas'
import { PRIORIDADES, STATUS_TAREFA, opcoes } from '../ui/rotulos'
import { Link, definirParametro, useRota } from '../ui/rotas'

type FiltroPrazo = 'todos' | 'vencidas' | 'hoje' | 'semana' | 'sem_prazo'
type FiltroStatus = 'abertas' | StatusTarefa | 'todas'

export default function Tarefas() {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const p = rota.params
  const visao = p.get('visao') === 'quadro' ? 'quadro' : 'lista'
  const resp = p.get('resp') ?? 'meu'
  const cliente = p.get('cliente') ?? ''
  const prioridade = (p.get('prioridade') ?? '') as Prioridade | ''
  const prazo = (p.get('prazo') ?? 'todos') as FiltroPrazo
  const status = (p.get('status') ?? 'abertas') as FiltroStatus
  const definir = (k: string, v: string | null) => definirParametro(rota, k, v)
  const [nova, setNova] = useState(false)
  const [editando, setEditando] = useState<Tarefa | null>(null)
  const [modelo, setModelo] = useState(false)
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const { excluir, elemento } = useExclusao()
  const filtrosAtivos = [resp !== 'equipe', Boolean(cliente), prazo !== 'todos', status !== 'todas', Boolean(prioridade)].filter(Boolean).length

  const tarefas = useMemo(() => {
    const hoje = agora.slice(0, 10)
    const limiteSemana = somarDias(hoje, 7)
    const lista = db.tarefas.filter((t) => {
      if (resp === 'meu' && t.responsavelId !== db.config.usuarioAtualId) return false
      if (resp !== 'meu' && resp !== 'equipe' && t.responsavelId !== resp) return false
      if (cliente && t.clienteId !== cliente) return false
      if (prioridade && t.prioridade !== prioridade) return false
      if (status === 'abertas' && !tarefaAberta(t)) return false
      if (status !== 'abertas' && status !== 'todas' && t.status !== status) return false
      if (prazo === 'vencidas' && !tarefaVencida(t, agora)) return false
      if (prazo === 'hoje' && !tarefaVenceHoje(t, agora)) return false
      if (prazo === 'semana' && !(t.prazo && dataDoPrazo(t.prazo) <= limiteSemana)) return false
      if (prazo === 'sem_prazo' && t.prazo) return false
      return true
    })
    return ordenarPorPrazo(lista)
  }, [db, agora, resp, cliente, prioridade, status, prazo])

  return (
    <div className="tarefas-pagina">
      <CabecalhoPagina
        titulo="Tarefas e retornos"
        contexto={plural(tarefas.length, 'tarefa', 'tarefas')}
        ajuda={
          <p className="sem-margem">
            Cada tarefa é um único registro: aparece na ficha do cliente, na visão geral e na agenda. Concluir ou reagendar em uma tela atualiza as outras.
          </p>
        }
        acoes={
          <>
            <button
              type="button"
              className="botao botao-filtros-celular"
              aria-expanded={filtrosAbertos}
              aria-controls="tarefas-painel-filtros"
              onClick={() => setFiltrosAbertos((v) => !v)}
            >
              Filtros ({plural(filtrosAtivos, 'ativo', 'ativos')})
            </button>
            <button type="button" className="botao" onClick={() => setModelo(true)}>
              Modelos
            </button>
            <button type="button" className="botao primario" onClick={() => setNova(true)}>
              Nova tarefa
            </button>
          </>
        }
      />
      <div id="tarefas-painel-filtros" className={`filtros tarefas-filtros ${filtrosAbertos ? 'filtros-abertos' : ''}`}>
        <Campo rotulo="Responsável">
          <select value={resp} onChange={(e) => definir('resp', e.target.value === 'meu' ? null : e.target.value)}>
            <option value="meu">Minhas atividades</option>
            <option value="equipe">Equipe</option>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cliente">
          <select value={cliente} onChange={(e) => definir('cliente', e.target.value || null)}>
            <option value="">Todos</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Prazo">
          <select value={prazo} onChange={(e) => definir('prazo', e.target.value === 'todos' ? null : e.target.value)}>
            <option value="todos">Todos</option>
            <option value="vencidas">Vencidas</option>
            <option value="hoje">Vencem hoje</option>
            <option value="semana">Até 7 dias (inclui vencidas)</option>
            <option value="sem_prazo">Sem prazo</option>
          </select>
        </Campo>
        <Campo rotulo="Status">
          <select value={status} onChange={(e) => definir('status', e.target.value === 'abertas' ? null : e.target.value)}>
            <option value="abertas">Abertas</option>
            {opcoes(STATUS_TAREFA).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
            <option value="todas">Todas</option>
          </select>
        </Campo>
        <Campo rotulo="Prioridade">
          <select value={prioridade} onChange={(e) => definir('prioridade', e.target.value || null)}>
            <option value="">Todas</option>
            {opcoes(PRIORIDADES).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <div className="grupo-botoes tarefas-alternar-visao" role="group" aria-label="Visualização">
          <button type="button" className="botao" aria-pressed={visao === 'lista'} onClick={() => definir('visao', null)}>
            Lista
          </button>
          <button type="button" className="botao" aria-pressed={visao === 'quadro'} onClick={() => definir('visao', 'quadro')}>
            Quadro
          </button>
        </div>
      </div>
      {visao === 'lista' ? (
        <TabelaTarefas tarefas={tarefas} agora={agora} />
      ) : (
        <div className="quadro-envoltorio">
          <div className="quadro" role="region" aria-label="Quadro de tarefas por status">
            {(Object.keys(STATUS_TAREFA) as StatusTarefa[])
              .filter((s) => status === 'todas' || status === s || (status === 'abertas' && ['pendente', 'em_andamento', 'aguardando_cliente'].includes(s)))
              .map((s) => {
                const coluna = tarefas.filter((t) => t.status === s)
                return (
                  <section key={s} className="coluna-quadro" aria-label={STATUS_TAREFA[s]}>
                    <div className="coluna-quadro-cabecalho">
                      <h3>
                        <span>{STATUS_TAREFA[s]}</span>
                        <span className="suave num">{coluna.length}</span>
                      </h3>
                    </div>
                    {coluna.length === 0 && <p className="mini suave">Vazio</p>}
                    {coluna.map((t) => (
                      <CartaoTarefa
                        key={t.id}
                        tarefa={t}
                        nome={t.clienteId ? nomeCliente(mapas.clientes.get(t.clienteId)) : null}
                        responsavel={nomeResponsavel(mapas, t.responsavelId)}
                        agora={agora}
                        aoMudar={(novo) => store.executar((b, ctx) => mudarStatusTarefa(b, t.id, novo, ctx))}
                        aoEditar={() => setEditando(t)}
                        excluir={excluir}
                      />
                    ))}
                  </section>
                )
              })}
          </div>
        </div>
      )}
      <FormTarefa aberto={nova} aoFechar={() => setNova(false)} clienteId={cliente || null} />
      <FormTarefa aberto={editando !== null} aoFechar={() => setEditando(null)} tarefa={editando} />
      {modelo && <ModalModelo aoFechar={() => setModelo(false)} clienteInicial={cliente} />}
      {elemento}
    </div>
  )
}

function CartaoTarefa({
  tarefa,
  nome,
  responsavel,
  agora,
  aoMudar,
  aoEditar,
  excluir,
}: {
  tarefa: Tarefa
  nome: string | null
  responsavel: string
  agora: string
  aoMudar: (s: StatusTarefa) => void
  aoEditar: () => void
  excluir: (pedido: PedidoExclusao) => void
}) {
  return (
    <div className="item-quadro">
      <div className="item-quadro-topo">
        <div className="item-quadro-identificacao">
          <div className="titulo-item">{tarefa.titulo}</div>
          <div className="mini suave">
            {nome && tarefa.clienteId ? <Link para={`/clientes/${tarefa.clienteId}`}>{nome}</Link> : <span>Interna</span>}
            {' · '}
            {responsavel}
          </div>
        </div>
        <MenuMais
          aria-label={`Mais ações para a tarefa: ${tarefa.titulo}`}
          itens={[
            ...opcoes(STATUS_TAREFA).map(([v, r]) => ({
              rotulo: `Mover para ${r}`,
              desabilitado: v === tarefa.status,
              aoAcionar: () => aoMudar(v),
            })),
            { rotulo: 'Editar', aoAcionar: aoEditar },
            {
              rotulo: 'Excluir',
              perigo: true,
              aoAcionar: () =>
                excluir({
                  alvo: { colecao: 'tarefas', id: tarefa.id },
                  titulo: 'Excluir tarefa',
                  descricao: <>A tarefa {tarefa.titulo} será excluída.</>,
                  feito: 'Tarefa excluída',
                }),
            },
          ]}
        />
      </div>
      <div className="item-quadro-passo mini">
        <EtiquetaPrazo tarefa={tarefa} agora={agora} />
      </div>
    </div>
  )
}

