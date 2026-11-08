import { useMemo, useState, type ReactNode } from 'react'
import { analisarExclusao, type AlvoExclusao, type NomeColecao } from '../../domain'
import { excluirRegistro, useDb, useEstadoStore, useStore } from '../../store'
import { Aviso, Modal } from '../componentes'
import { MenuMais } from '../MenuMais'
import { NOMES_REGISTROS } from '../rotulos'

// Exclusão com prévia do impacto: as regras (o que vai junto, o que só perde o vínculo e o que
// impede a exclusão) vêm do domínio (analisarExclusao); a tela só mostra e confirma.

export interface PedidoExclusao {
  alvo: AlvoExclusao
  /** Título do diálogo, ex.: "Excluir movimento". */
  titulo: string
  /** O que será excluído, numa frase (ex.: "IPTU pago em 05/11/2026, R$ 10.000,00."). */
  descricao: ReactNode
  /** Texto do aviso com o botão Desfazer, ex.: "Movimento excluído". */
  feito: string
  /** Chamado depois de excluir (ex.: limpar uma seleção que apontava para o registro). */
  aoExcluir?: () => void
}

/** Uso: const { excluir, elemento } = useExclusao(); … excluir({ alvo, titulo, descricao, feito }); … {elemento} */
export function useExclusao() {
  const [pedido, setPedido] = useState<PedidoExclusao | null>(null)
  return {
    excluir: (p: PedidoExclusao) => setPedido(p),
    elemento: pedido ? <DialogoExclusao pedido={pedido} aoFechar={() => setPedido(null)} /> : null,
  }
}

function quantidade(colecao: NomeColecao, n: number): string {
  const [singular, plural] = NOMES_REGISTROS[colecao]
  return `${n} ${n === 1 ? singular : plural}`
}

export function DialogoExclusao({ pedido, aoFechar }: { pedido: PedidoExclusao; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const { alvo } = pedido
  const analise = useMemo(() => analisarExclusao(db, alvo), [db, alvo])
  const juntos = analise.efeitos
    .map((e) => ({ colecao: e.colecao, n: e.removidos.filter((id) => !(e.colecao === alvo.colecao && id === alvo.id)).length }))
    .filter((x) => x.n > 0)
  const soltos = analise.efeitos.map((e) => ({ colecao: e.colecao, n: e.desvinculados.length })).filter((x) => x.n > 0)

  function confirmar() {
    store.executar((b, ctx) => excluirRegistro(b, alvo, ctx), { desfazer: pedido.feito })
    pedido.aoExcluir?.()
    aoFechar()
  }

  return (
    <Modal
      titulo={pedido.titulo}
      aberto
      aoFechar={aoFechar}
      rodape={
        analise.permitido ? (
          <>
            <MenuMais aria-label={`Mais ações: ${pedido.titulo}`} itens={[{ rotulo: 'Cancelar', aoAcionar: aoFechar }]} />
            <button type="button" className="botao perigo" onClick={confirmar}>
              Excluir
            </button>
          </>
        ) : (
          <button type="button" className="botao" onClick={aoFechar}>
            Fechar
          </button>
        )
      }
    >
      <div className="pequeno">
        <p>{pedido.descricao}</p>
        {!analise.encontrado && <Aviso tom="info">Este registro já não existe. Nada foi alterado.</Aviso>}
        {analise.bloqueios.length > 0 && (
          <Aviso tom="negativo">
            <strong>Não é possível excluir agora.</strong>
            <ul className="lista-impacto">
              {analise.bloqueios.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Aviso>
        )}
        {analise.permitido && (
          <>
            {juntos.length > 0 && (
              <>
                <p className="mt-pequeno">Também será excluído:</p>
                <ul className="lista-impacto">
                  {juntos.map((x) => (
                    <li key={x.colecao}>{quantidade(x.colecao, x.n)}</li>
                  ))}
                </ul>
              </>
            )}
            {soltos.length > 0 && (
              <>
                <p className="mt-pequeno">Continua salvo, só sem o vínculo:</p>
                <ul className="lista-impacto">
                  {soltos.map((x) => (
                    <li key={x.colecao}>{quantidade(x.colecao, x.n)}</li>
                  ))}
                </ul>
              </>
            )}
            {analise.avisos.length > 0 && (
              <Aviso>
                <ul className="lista-impacto">
                  {analise.avisos.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </Aviso>
            )}
            <p className="mini suave mt-pequeno">
              Depois de excluir, dá para desfazer pelo aviso na parte de baixo da tela. Ele fica disponível até a próxima alteração ou até você fechá-lo.
            </p>
          </>
        )}
      </div>
    </Modal>
  )
}

/** Aviso com Desfazer depois de uma exclusão. Fica até a próxima alteração ou até ser fechado (sem prazo escondido). */
export function AvisoDesfazer() {
  const { desfazivel } = useEstadoStore()
  const store = useStore()
  if (!desfazivel) return null
  return (
    <div className="aviso-desfazer nao-imprimir" role="status">
      <span>{desfazivel.rotulo}.</span>
      <button type="button" className="botao mini" onClick={() => store.desfazer()}>
        Desfazer
      </button>
      <MenuMais aria-label={`Mais ações para o aviso: ${desfazivel.rotulo}`} itens={[
        { rotulo: 'Fechar aviso', aoAcionar: () => store.dispensarDesfazer() },
      ]} />
    </div>
  )
}
