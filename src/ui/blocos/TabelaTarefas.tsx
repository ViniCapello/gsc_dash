import { useState } from 'react'
import type { Instant, Tarefa } from '../../domain'
import { tarefaAberta, tarefaVenceHoje, tarefaVencida } from '../../crm'
import { mudarStatusTarefa, useDb, useStore } from '../../store'
import { Etiqueta, Vazio } from '../componentes'
import { MenuMais } from '../MenuMais'
import { nomeCliente, nomeResponsavel, useMapas } from '../consultas'
import { formatarData, formatarDataHora } from '../formato'
import { FormTarefa } from '../formularios/FormTarefa'
import { descreverVinculo } from '../formularios/SeletorVinculo'
import { PRIORIDADES, STATUS_TAREFA, TIPOS_TAREFA } from '../rotulos'
import { Link } from '../rotas'
import { useExclusao } from './Exclusao'

export function EtiquetaPrazo({ tarefa, agora }: { tarefa: Tarefa; agora: Instant }) {
  if (!tarefa.prazo) return <span className="suave">Sem prazo</span>
  const texto = tarefa.prazo.tipo === 'data' ? formatarData(tarefa.prazo.data) : formatarDataHora(tarefa.prazo.instante)
  const vencida = tarefaVencida(tarefa, agora)
  return (
    <span className="linha tarefa-prazo">
      <span className="num">{texto}</span>
      {vencida ? <Etiqueta tom="negativo">Vencida</Etiqueta> : tarefaVenceHoje(tarefa, agora) && <Etiqueta tom="alerta">Hoje</Etiqueta>}
    </span>
  )
}

export function EtiquetaStatusTarefa({ status }: { status: Tarefa['status'] }) {
  return <span className="mini suave">{STATUS_TAREFA[status]}</span>
}

export function TabelaTarefas({
  tarefas,
  agora,
  mostrarCliente = true,
  mostrarResponsavel = true,
  vazio,
}: {
  tarefas: Tarefa[]
  agora: Instant
  mostrarCliente?: boolean
  mostrarResponsavel?: boolean
  vazio?: string
}) {
  const db = useDb()
  const store = useStore()
  const mapas = useMapas()
  const [editando, setEditando] = useState<Tarefa | null>(null)
  const { excluir, elemento } = useExclusao()

  if (!tarefas.length) return <Vazio titulo={vazio ?? 'Nenhuma tarefa neste filtro.'} />

  return (
    <>
      <div className="tabela-rolagem tarefas-rolagem">
        <table className="tabela tabela-tarefas" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">Tarefa</th>
              {mostrarCliente && <th role="columnheader" scope="col">Cliente</th>}
              {mostrarResponsavel && <th role="columnheader" scope="col">Responsável</th>}
              <th role="columnheader" scope="col">Prazo</th>
              <th role="columnheader" scope="col">Prioridade</th>
              <th role="columnheader" scope="col">Status</th>
              <th role="columnheader" scope="col" className="acoes">
                <span className="visualmente-oculto">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {tarefas.map((t) => {
              const aberta = tarefaAberta(t)
              const vinculo = descreverVinculo(db, t.vinculo)
              const cliente = t.clienteId ? (
                <Link para={`/clientes/${t.clienteId}`}>{nomeCliente(mapas.clientes.get(t.clienteId))}</Link>
              ) : <span>Interna</span>
              return (
                <tr key={t.id} role="row" className={aberta ? '' : 'apagado'}>
                  <td role="cell" className="tarefa-identificacao">
                    <div className="forte tarefa-titulo" title={t.titulo}>{t.titulo}</div>
                    <div className="mini suave tarefa-detalhe">
                      {TIPOS_TAREFA[t.tipo]}
                      {vinculo ? `. ${vinculo}` : ''}
                    </div>
                  </td>
                  {mostrarCliente && (
                    <td role="cell" className="tarefa-coluna">{cliente}</td>
                  )}
                  {mostrarResponsavel && <td role="cell" className="tarefa-coluna">{nomeResponsavel(mapas, t.responsavelId)}</td>}
                  <td role="cell" className="tarefa-coluna">
                    <EtiquetaPrazo tarefa={t} agora={agora} />
                  </td>
                  <td role="cell" className="tarefa-coluna"><span className="mini suave">{PRIORIDADES[t.prioridade]}</span></td>
                  <td role="cell" className="tarefa-coluna">
                    <EtiquetaStatusTarefa status={t.status} />
                  </td>
                  <td role="cell" className="acoes">
                    <div className="bloco-acoes">
                      <button
                        type="button"
                        className="botao mini"
                        onClick={() => store.executar((b, ctx) => mudarStatusTarefa(b, t.id, aberta ? 'concluida' : 'pendente', ctx))}
                        aria-label={`${aberta ? 'Concluir' : 'Reabrir'} tarefa: ${t.titulo}`}
                      >
                        {aberta ? 'Concluir' : 'Reabrir'}
                      </button>
                      <MenuMais aria-label={`Mais ações para a tarefa: ${t.titulo}`} itens={[
                        { rotulo: 'Editar', aoAcionar: () => setEditando(t) },
                        ...(aberta ? [{ rotulo: 'Cancelar', aoAcionar: () => store.executar((b, ctx) => mudarStatusTarefa(b, t.id, 'cancelada', ctx)) }] : []),
                        { rotulo: 'Excluir', perigo: true, aoAcionar: () => excluir({
                            alvo: { colecao: 'tarefas', id: t.id },
                            titulo: 'Excluir tarefa',
                            descricao: <>A tarefa {t.titulo} será excluída.</>,
                            feito: 'Tarefa excluída',
                          }) },
                      ]} />
                    </div>
                  </td>
                  <td role="cell" className="tarefa-resumo" colSpan={5 + Number(mostrarCliente) + Number(mostrarResponsavel)}>
                    <div className="tarefa-resumo-itens">
                      {mostrarCliente && <span>{cliente}</span>}
                      <span><EtiquetaPrazo tarefa={t} agora={agora} /></span>
                      {mostrarResponsavel && <span>{nomeResponsavel(mapas, t.responsavelId)}</span>}
                      {t.prioridade === 'alta' && <span>prioridade alta</span>}
                      {t.status !== 'pendente' && <span>{STATUS_TAREFA[t.status]}</span>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <FormTarefa aberto={editando !== null} aoFechar={() => setEditando(null)} tarefa={editando} />
      {elemento}
    </>
  )
}
