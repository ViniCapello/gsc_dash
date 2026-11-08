import { useMemo, useState } from 'react'
import type { CanalInteracao, Id, Instant, Interacao } from '../../domain'
import { montarLinhaTempo, type ClasseLinha, type ItemLinhaTempo } from '../../crm'
import { useDb } from '../../store'
import { Campo, Etiqueta, Vazio } from '../componentes'
import { MenuMais } from '../MenuMais'
import { nomeCliente, nomeResponsavel, useMapas } from '../consultas'
import { formatarData, formatarDataHora } from '../formato'
import { FormInteracao } from '../formularios/FormInteracao'
import { FormTarefa, type PreenchimentoTarefa } from '../formularios/FormTarefa'
import { descreverVinculo } from '../formularios/SeletorVinculo'
import { CANAIS, STATUS_EVENTO, STATUS_TAREFA, opcoes } from '../rotulos'
import { DetalheEvento } from './DetalheEvento'
import { useExclusao, type PedidoExclusao } from './Exclusao'

const CLASSES: Record<ClasseLinha, string> = {
  contato: 'Contato',
  planejado: 'Planejado',
  nota: 'Nota interna',
}

export function LinhaTempo({ clienteIds, mostrarCliente = false, agora }: { clienteIds: Id[]; mostrarCliente?: boolean; agora: Instant }) {
  const db = useDb()
  const mapas = useMapas()
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [canal, setCanal] = useState<CanalInteracao | ''>('')
  const [classe, setClasse] = useState<ClasseLinha | ''>('')
  const [responsavel, setResponsavel] = useState('')
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState<Interacao | null>(null)
  const [proxima, setProxima] = useState<{ clienteId: Id; preenchimento: PreenchimentoTarefa } | null>(null)
  const [evento, setEvento] = useState<Id | null>(null)
  const { excluir, elemento } = useExclusao()

  const itens = useMemo(
    () =>
      montarLinhaTempo(db, {
        clienteIds,
        de: de || null,
        ate: ate || null,
        canal: canal || null,
        classe: classe || null,
        responsavelId: responsavel || null,
        busca: busca || null,
      }),
    [db, clienteIds, de, ate, canal, classe, responsavel, busca],
  )

  return (
    <>
      <div className="filtros">
        <Campo rotulo="Buscar" className="busca">
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Assunto, resumo, decisão…" />
        </Campo>
        <Campo rotulo="De">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </Campo>
        <Campo rotulo="Até">
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </Campo>
        <Campo rotulo="Natureza">
          <select value={classe} onChange={(e) => setClasse(e.target.value as ClasseLinha | '')}>
            <option value="">Todas</option>
            {opcoes(CLASSES).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Canal">
          <select value={canal} onChange={(e) => setCanal(e.target.value as CanalInteracao | '')}>
            <option value="">Todos</option>
            {opcoes(CANAIS).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Responsável">
          <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            <option value="">Todos</option>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <p className="mini suave">
        Cada marcador traz o tipo: contato ocorrido, atividade planejada ou nota interna (não conta como contato). Os textos foram digitados ou
        colados pelo consultor; não há sincronização com WhatsApp ou e-mail.
      </p>
      {itens.length === 0 ? (
        <Vazio titulo="Nada encontrado com estes filtros." />
      ) : (
        <ul className="linha-tempo">
          {itens.map((it) => (
            <ItemLinha
              key={`${it.origem}-${it.id}`}
              item={it}
              mostrarCliente={mostrarCliente}
              nomeDoCliente={nomeCliente(mapas.clientes.get(it.clienteId))}
              nomeResp={nomeResponsavel(mapas, it.origem === 'interacao' ? it.registro.registradoPorId : it.registro.responsavelId)}
              vinculo={it.origem === 'interacao' ? descreverVinculo(db, it.registro.vinculo) : null}
              agora={agora}
              aoEditar={setEditando}
              aoCriarAcao={(i) =>
                setProxima({
                  clienteId: i.clienteId,
                  preenchimento: {
                    titulo: i.proximoPasso ? i.proximoPasso.slice(0, 120) : `Retorno: ${i.assunto}`,
                    descricao: `Origem: ${i.assunto} (${formatarData(i.ocorridoEm.slice(0, 10))}).${i.decisoes ? ` Decisões: ${i.decisoes}` : ''}`,
                    tipo: 'retornar_contato',
                    vinculo: i.vinculo,
                    interacaoOrigemId: i.id,
                    responsavelId: i.registradoPorId,
                  },
                })
              }
              aoAbrirEvento={setEvento}
              excluir={excluir}
            />
          ))}
        </ul>
      )}
      {elemento}
      <FormInteracao aberto={editando !== null} aoFechar={() => setEditando(null)} interacao={editando} />
      <FormTarefa aberto={proxima !== null} aoFechar={() => setProxima(null)} clienteId={proxima?.clienteId} preenchimento={proxima?.preenchimento} />
      <DetalheEvento eventoId={evento} aoFechar={() => setEvento(null)} />
    </>
  )
}

function ItemLinha({
  item,
  mostrarCliente,
  nomeDoCliente,
  nomeResp,
  vinculo,
  aoEditar,
  aoCriarAcao,
  aoAbrirEvento,
  excluir,
}: {
  item: ItemLinhaTempo
  mostrarCliente: boolean
  nomeDoCliente: string
  nomeResp: string
  vinculo: string | null
  agora: Instant
  aoEditar: (i: Interacao) => void
  aoCriarAcao: (i: Interacao) => void
  aoAbrirEvento: (id: Id) => void
  excluir: (pedido: PedidoExclusao) => void
}) {
  const cancelado = item.origem !== 'interacao' && item.cancelado
  const classeCss = `${item.classe}${cancelado ? ' cancelado' : ''}`
  if (item.origem === 'interacao') {
    const i = item.registro
    const registradoDepois = i.registradoEm.slice(0, 10) !== i.ocorridoEm.slice(0, 10)
    return (
      <li className={classeCss}>
        <div className="meta-item">
          <span className="linha-tempo-tipo">{CLASSES[item.classe]}</span>
          <span>{formatarDataHora(i.ocorridoEm)}</span>
          {i.canal && <span>{CANAIS[i.canal]}</span>}
          {mostrarCliente && <span>{nomeDoCliente}</span>}
          <span>por {nomeResp}</span>
          {registradoDepois && <span>(registrado em {formatarDataHora(i.registradoEm)})</span>}
          {i.origemRegistro === 'colado' && <span>Texto colado</span>}
          {i.historicoEdicoes.length > 0 && <span>editado {i.historicoEdicoes.length}×</span>}
        </div>
        <div className="forte">{i.assunto}</div>
        <div className="texto-pre pequeno">{i.resumo}</div>
        {i.participantes.length > 0 && <div className="mini suave">Participantes: {i.participantes.join(', ')}</div>}
        {i.decisoes && <div className="pequeno">Decisões: {i.decisoes}</div>}
        {i.proximoPasso && <div className="pequeno">Próximo passo: {i.proximoPasso}</div>}
        {vinculo && <div className="mini suave">{vinculo}</div>}
        <div className="linha mt-pequeno nao-imprimir">
          <button type="button" className="botao mini" onClick={() => i.tipo === 'contato' ? aoCriarAcao(i) : aoEditar(i)}>
            {i.tipo === 'contato' ? 'Criar próxima ação' : 'Editar'}
          </button>
          <MenuMais aria-label={`Mais ações para ${i.tipo === 'nota_interna' ? 'a nota' : 'a conversa'}: ${i.assunto}`} itens={[
            ...(i.tipo === 'contato' ? [{ rotulo: 'Editar', aoAcionar: () => aoEditar(i) }] : []),
            { rotulo: 'Excluir', perigo: true, aoAcionar: () => excluir({
                alvo: { colecao: 'interacoes', id: i.id },
                titulo: i.tipo === 'nota_interna' ? 'Excluir nota' : 'Excluir conversa',
                descricao: (
                  <>
                    {i.tipo === 'nota_interna' ? 'A nota interna' : 'A conversa'} de {formatarDataHora(i.ocorridoEm)}, com o assunto {i.assunto}, será excluída.
                  </>
                ),
                feito: i.tipo === 'nota_interna' ? 'Nota excluída' : 'Conversa excluída',
              }) },
          ]} />
        </div>
      </li>
    )
  }
  if (item.origem === 'evento') {
    const e = item.registro
    return (
      <li className={classeCss}>
        <div className="meta-item">
          <span className="linha-tempo-tipo">{CLASSES[item.classe]}</span>
          <Etiqueta tom={item.classe === 'contato' ? 'positivo' : 'primaria'}>{item.classe === 'contato' ? 'Reunião realizada' : 'Reunião'}</Etiqueta>
          <span>{formatarDataHora(e.inicio)}</span>
          <span>{STATUS_EVENTO[e.status]}</span>
          {mostrarCliente && <span>{nomeDoCliente}</span>}
          <span>com {nomeResp}</span>
        </div>
        <button type="button" className="botao fantasma mini forte" onClick={() => aoAbrirEvento(e.id)}>
          {e.titulo}
        </button>
      </li>
    )
  }
  const t = item.registro
  return (
    <li className={classeCss}>
      <div className="meta-item">
        <span className="linha-tempo-tipo">{CLASSES[item.classe]}</span>
        <Etiqueta tom="primaria">Tarefa</Etiqueta>
        <span>{t.prazo ? `prazo ${formatarDataHora(item.em)}` : 'sem prazo'}</span>
        <span>{STATUS_TAREFA[t.status]}</span>
        {mostrarCliente && <span>{nomeDoCliente}</span>}
        <span>{nomeResp}</span>
      </div>
      <div className="pequeno">{t.titulo}</div>
    </li>
  )
}
