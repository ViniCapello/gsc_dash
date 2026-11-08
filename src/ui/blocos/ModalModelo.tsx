import { useState } from 'react'
import type { Id } from '../../domain'
import { aplicacoesRecentes, previsualizarModelo, titulosJaAbertos, type ItemPrevisto } from '../../crm'
import { aplicarModelo, useAgora, useDb, useStore } from '../../store'
import { Aviso, Campo, Modal, Vazio } from '../componentes'
import { MenuMais } from '../MenuMais'
import { clientesAtivosNaLista } from '../consultas'
import { formatarDataHora, plural } from '../formato'

/** Aplica um modelo de tarefas com prévia editável e aviso contra duplicação acidental. */
export function ModalModelo({ aoFechar, clienteInicial, clienteFixo }: { aoFechar: () => void; clienteInicial: Id | ''; clienteFixo?: boolean }) {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const [modeloId, setModeloId] = useState(db.modelosTarefa[0]?.id ?? '')
  const [clienteId, setClienteId] = useState<string>(clienteInicial)
  const [itens, setItens] = useState<ItemPrevisto[] | null>(null)
  const modelo = db.modelosTarefa.find((m) => m.id === modeloId) ?? null
  const recentes = modelo && clienteId ? aplicacoesRecentes(db, modelo.id, clienteId, agora) : []
  const abertos = clienteId ? titulosJaAbertos(db, clienteId) : new Set<string>()

  function preparar() {
    if (!modelo || !clienteId) return
    const resp = db.clientes.find((c) => c.id === clienteId)?.responsavelId ?? db.config.usuarioAtualId
    setItens(previsualizarModelo(modelo, agora.slice(0, 10), resp))
  }

  function alterar(i: number, mudanca: Partial<ItemPrevisto>) {
    setItens((lista) => (lista ? lista.map((it, j) => (j === i ? { ...it, ...mudanca } : it)) : lista))
  }

  function aplicar() {
    if (!modelo || !clienteId || !itens) return
    store.executar((b, ctx) => aplicarModelo(b, { modeloId: modelo.id, clienteId, itens }, ctx).db)
    aoFechar()
  }

  return (
    <Modal
      titulo="Aplicar modelo de tarefas"
      aberto
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <MenuMais aria-label="Mais ações para o modelo de tarefas" itens={[{ rotulo: 'Cancelar', aoAcionar: aoFechar }]} />
          {itens ? (
            <button type="button" className="botao primario" onClick={aplicar} disabled={!itens.some((i) => i.incluir)}>
              Criar {plural(itens.filter((i) => i.incluir).length, 'tarefa', 'tarefas')}
            </button>
          ) : (
            <button type="button" className="botao primario" onClick={preparar} disabled={!modelo || !clienteId}>
              Revisar tarefas
            </button>
          )}
        </>
      }
    >
      <div className="formulario">
        <Campo rotulo="Modelo (obrigatório)">
          <select aria-required="true" value={modeloId} onChange={(e) => { setModeloId(e.target.value); setItens(null) }}>
            {db.modelosTarefa.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cliente (obrigatório)">
          <select aria-required="true" value={clienteId} disabled={clienteFixo} onChange={(e) => { setClienteId(e.target.value); setItens(null) }}>
            <option value="">Escolha…</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      {modelo?.descricao && <p className="pequeno suave mt-pequeno">{modelo.descricao}</p>}
      {recentes.length > 0 && (
        <Aviso>
          Este modelo já foi aplicado a este cliente em {recentes.map((r) => formatarDataHora(r.aplicadoEm)).join(', ')}. Confira se não vai duplicar tarefas.
        </Aviso>
      )}
      {itens && (
        <div className="tabela-rolagem mt">
          <table className="tabela">
            <thead>
              <tr>
                <th>Incluir</th>
                <th>Tarefa</th>
                <th>Responsável</th>
                <th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((it, i) => (
                <tr key={i}>
                  <td>
                    <input type="checkbox" aria-label={`Incluir ${it.titulo}`} checked={it.incluir} onChange={(e) => alterar(i, { incluir: e.target.checked })} />
                  </td>
                  <td>
                    {it.titulo}
                    {abertos.has(it.titulo.trim().toLowerCase()) && <div className="mini modelo-duplicado">Já existe uma tarefa aberta com este título.</div>}
                  </td>
                  <td>
                    <select className="entrada" value={it.responsavelId} onChange={(e) => alterar(i, { responsavelId: e.target.value })} aria-label="Responsável">
                      {db.responsaveis.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nome}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="date" className="entrada" value={it.prazo} onChange={(e) => alterar(i, { prazo: e.target.value })} aria-label="Prazo" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!db.modelosTarefa.length && <Vazio titulo="Nenhum modelo cadastrado." />}
    </Modal>
  )
}
