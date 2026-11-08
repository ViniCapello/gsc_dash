import { useMemo, useState } from 'react'
import { dataBaseFinanceiraMaisRecente, ehMesValido, mesDe, type Cliente } from '../../domain'
import { resumoRelacionamento } from '../../crm'
import { arquivarCliente, useAgora, useDb, useStore } from '../../store'
import { Abas, CabecalhoPagina, Etiqueta, MenuMais, Vazio, useConfirmacao, type DefinicaoAba } from '../../ui/componentes'
import { nomeResponsavel, useMapas } from '../../ui/consultas'
import { formatarData, formatarDataHora, plural } from '../../ui/formato'
import { FormCliente } from '../../ui/formularios/FormCliente'
import { FormEvento } from '../../ui/formularios/FormEvento'
import { FormInteracao } from '../../ui/formularios/FormInteracao'
import { FormTarefa } from '../../ui/formularios/FormTarefa'
import { useExclusao } from '../../ui/blocos/Exclusao'
import { EtiquetaPrazo } from '../../ui/blocos/TabelaTarefas'
import { FOCOS_CURTOS, STATUS_CLIENTE } from '../../ui/rotulos'
import { Link, definirParametros, navegar, useRota } from '../../ui/rotas'
import { AbaAgenda, AbaConversas, AbaTarefas } from './AbasCrm'
import { AbaDividas } from './AbaDividas'
import { AbaFinancas } from './AbaFinancas'
import { AbaImoveis } from './AbaImoveis'
import { AbaMetas } from './AbaMetas'
import { AbaPatrimonio } from './AbaPatrimonio'
import { AbaResumo } from './AbaResumo'

export type IdAba = 'resumo' | 'financas' | 'patrimonio' | 'imoveis' | 'dividas' | 'metas' | 'conversas' | 'tarefas' | 'agenda'
type IdGrupoAba = 'resumo' | 'financas' | 'relacionamento'

const ABAS_FINANCAS: readonly IdAba[] = ['financas', 'patrimonio', 'imoveis', 'dividas', 'metas']
const ABAS_RELACIONAMENTO: readonly IdAba[] = ['conversas', 'tarefas', 'agenda']

export interface PropsAba {
  cliente: Cliente
  mes: string
  agora: string
}

export default function FichaCliente() {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const { confirmar, elemento: dialogo } = useConfirmacao()
  const { excluir, elemento: exclusao } = useExclusao()
  const id = rota.caminho[1]
  const cliente = db.clientes.find((c) => c.id === id) ?? null
  const mesParam = rota.params.get('mes')
  const mes = mesParam && ehMesValido(mesParam) ? mesParam : mesDe(agora.slice(0, 10))
  const aba = (rota.params.get('aba') ?? 'resumo') as IdAba
  const [editar, setEditar] = useState(false)
  const [acao, setAcao] = useState<'conversa' | 'nota' | 'tarefa' | 'reuniao' | null>(null)

  const rel = useMemo(() => (cliente ? resumoRelacionamento(db, cliente, agora) : null), [db, cliente, agora])

  if (!cliente || !rel) {
    return <Vazio titulo="Cadastro não encontrado." acao={<Link para="/clientes" className="botao">Voltar para clientes</Link>} />
  }

  const temFinancas =
    db.lancamentos.some((l) => l.clienteId === cliente.id) ||
    db.posicoes.some((p) => p.clienteId === cliente.id) ||
    db.dividas.some((d) => d.clienteId === cliente.id) ||
    db.participacoesImovel.some((p) => p.clienteId === cliente.id) ||
    db.ativos.some((a) => a.titulares.some((t) => t.clienteId === cliente.id))
  const dataBase = dataBaseFinanceiraMaisRecente(db, cliente.id)
  const familia = cliente.familiaId ? db.familias.find((f) => f.id === cliente.familiaId) : null

  const contar = (n: number) => (n > 0 ? n : undefined)
  const grupoAtivo: IdGrupoAba = ABAS_FINANCAS.includes(aba)
    ? 'financas'
    : ABAS_RELACIONAMENTO.includes(aba)
      ? 'relacionamento'
      : 'resumo'

  const abasPrimarias: DefinicaoAba<IdGrupoAba>[] = [
    { id: 'resumo', rotulo: 'Resumo', idPainel: 'painel-ficha' },
    { id: 'financas', rotulo: 'Finanças', idPainel: 'painel-ficha' },
    { id: 'relacionamento', rotulo: 'Relacionamento', idPainel: 'painel-ficha' },
  ]
  const abasFinancas: DefinicaoAba<IdAba>[] = [
    { id: 'financas', rotulo: 'Caixa e orçamento', idPainel: 'painel-ficha' },
    { id: 'patrimonio', rotulo: 'Patrimônio', idPainel: 'painel-ficha' },
    { id: 'imoveis', rotulo: 'Imóveis', contagem: contar(db.participacoesImovel.filter((p) => p.clienteId === cliente.id).length), idPainel: 'painel-ficha' },
    { id: 'dividas', rotulo: 'Dívidas', contagem: contar(db.dividas.filter((d) => d.clienteId === cliente.id).length), idPainel: 'painel-ficha' },
    { id: 'metas', rotulo: 'Metas', contagem: contar(db.metas.filter((m) => m.clienteId === cliente.id && m.status === 'ativa').length), idPainel: 'painel-ficha' },
  ]
  const abasRelacionamento: DefinicaoAba<IdAba>[] = [
    { id: 'conversas', rotulo: 'Conversas', contagem: contar(db.interacoes.filter((i) => i.clienteId === cliente.id).length), idPainel: 'painel-ficha' },
    {
      id: 'tarefas',
      rotulo: 'Tarefas',
      contagem: contar(db.tarefas.filter((t) => t.clienteId === cliente.id && ['pendente', 'em_andamento', 'aguardando_cliente'].includes(t.status)).length),
      idPainel: 'painel-ficha',
    },
    { id: 'agenda', rotulo: 'Agenda', idPainel: 'painel-ficha' },
  ]

  const partesContexto = [
    cliente.nomePreferido ? `Prefere ser chamado de ${cliente.nomePreferido}` : null,
    cliente.focos.length > 0 ? cliente.focos.map((f) => FOCOS_CURTOS[f]).join(', ') : null,
    familia ? familia.nome : null,
    `Responsável: ${nomeResponsavel(mapas, cliente.responsavelId)}`,
  ].filter(Boolean)

  const tomStatus = cliente.arquivado
    ? 'alerta'
    : cliente.status === 'ativo'
      ? 'primaria'
      : cliente.status === 'implantacao'
        ? 'alerta'
        : 'neutro'

  const usaMesReferencia = aba === 'resumo' || ABAS_FINANCAS.includes(aba)
  const props: PropsAba = { cliente, mes, agora }

  return (
    <div className="ficha-cliente">
      <CabecalhoPagina
        titulo={
          <>
            {cliente.nome}{' '}
            <Etiqueta tom={tomStatus}>
              {cliente.arquivado ? `${STATUS_CLIENTE[cliente.status]} · Arquivado` : STATUS_CLIENTE[cliente.status]}
            </Etiqueta>
          </>
        }
        contexto={partesContexto.join(' · ')}
        ajuda={
          <>
            <p className="sem-margem">
              Cadastro em {formatarData(cliente.dataCadastro)}; ficha atualizada em {formatarDataHora(cliente.atualizadoEm)}; data-base financeira mais recente:{' '}
              {dataBase ? formatarData(dataBase) : 'sem dados financeiros'}.
            </p>
            {!temFinancas && cliente.status === 'potencial' && (
              <p className="mt-pequeno sem-margem">Potencial cliente sem dados financeiros: o cadastro e o CRM funcionam sem eles.</p>
            )}
          </>
        }
        acoes={
          <>
            <button type="button" className="botao primario" onClick={() => setAcao('conversa')}>
              Registrar conversa
            </button>
            <button type="button" className="botao" onClick={() => setAcao('tarefa')}>
              Criar tarefa
            </button>
            <MenuMais
              aria-label={`Mais ações para ${cliente.nome}`}
              itens={[
                { rotulo: 'Agendar reunião', aoAcionar: () => setAcao('reuniao') },
                { rotulo: 'Nota interna', aoAcionar: () => setAcao('nota') },
                { rotulo: 'Editar cadastro', aoAcionar: () => setEditar(true) },
                { rotulo: 'Resumo para impressão', aoAcionar: () => navegar(`/impressao/${cliente.id}`) },
                cliente.arquivado
                  ? { rotulo: 'Reativar', aoAcionar: () => store.executar((b, ctx) => arquivarCliente(b, cliente.id, false, ctx)) }
                  : {
                      rotulo: 'Arquivar',
                      aoAcionar: () =>
                        confirmar('Arquivar cadastro', 'O cadastro sai da lista ativa; histórico, tarefas e finanças são preservados.', 'Arquivar', () =>
                          store.executar((b, ctx) => arquivarCliente(b, cliente.id, true, ctx)),
                        ),
                    },
                {
                  rotulo: 'Excluir cadastro',
                  perigo: true,
                  aoAcionar: () =>
                    excluir({
                      alvo: { colecao: 'clientes', id: cliente.id },
                      titulo: 'Excluir cadastro',
                      descricao: (
                        <>
                          O cadastro de {cliente.nome} e todos os registros dele (finanças, imóveis em que só ele é dono, dívidas, metas, contratos de fee e comissões da GSC ligados a ele e histórico do CRM) serão apagados. Para tirar o cliente da lista sem perder nada, use Arquivar.
                        </>
                      ),
                      feito: 'Cadastro excluído',
                      aoExcluir: () => navegar('/clientes'),
                    }),
                },
              ]}
            />
          </>
        }
      />

      <div className="faixa-relacao" aria-label="Fatos do relacionamento">
        <div>
          <div className="rotulo">Último contato</div>
          <div className="ficha-fato-linha">
            <span className="valor num">{rel.contato.ultimo.em ? formatarDataHora(rel.contato.ultimo.em) : 'Sem contato registrado'}</span>
            {rel.contato.estado === 'atrasado' && (
              <Etiqueta tom="alerta" titulo={`Periodicidade combinada: ${rel.contato.periodicidadeDias} dias`}>
                {plural(rel.contato.diasAtraso ?? 0, 'dia de atraso', 'dias de atraso')}
              </Etiqueta>
            )}
          </div>
          {rel.contato.periodicidadeDias && rel.contato.estado !== 'atrasado' && (
            <div className="detalhe">Periodicidade: {rel.contato.periodicidadeDias} dias</div>
          )}
        </div>
        <div>
          <div className="rotulo">Próxima ação</div>
          {rel.proximaAcao.tarefa ? (
            <div className="ficha-fato-linha">
              <span className="valor">{rel.proximaAcao.tarefa.titulo}</span>
              <EtiquetaPrazo tarefa={rel.proximaAcao.tarefa} agora={agora} />
            </div>
          ) : (
            <>
              <div className="valor suave">Nenhuma com prazo</div>
              {rel.proximaAcao.semData.length > 0 && <div className="detalhe">{plural(rel.proximaAcao.semData.length, 'pendência sem data', 'pendências sem data')}</div>}
            </>
          )}
        </div>
        <div>
          <div className="rotulo">Próxima reunião</div>
          <div className="ficha-fato-linha">
            <span className="valor num">{rel.proximaReuniao ? formatarDataHora(rel.proximaReuniao.inicio) : <span className="suave">Nenhuma agendada</span>}</span>
            {rel.proximaReuniao && <span className="detalhe">{rel.proximaReuniao.titulo}</span>}
          </div>
        </div>
      </div>

      <div className="ficha-navegacao nao-imprimir">
        <div className="ficha-barra-primaria">
          <Abas
            abas={abasPrimarias}
            ativa={grupoAtivo}
            aoMudar={(g) =>
              definirParametros(rota, {
                aba: g === 'resumo' ? null : g === 'financas' ? 'financas' : 'conversas',
              })
            }
            rotulo="Seções principais da ficha"
            nivel="primario"
          />
          {usaMesReferencia && (
            <label className="campo ficha-campo-mes">
              <span className="rotulo-campo">Mês de referência</span>
              <input
                type="month"
                className="entrada ficha-entrada-mes"
                value={mes}
                onChange={(e) => e.target.value && definirParametros(rota, { mes: e.target.value })}
              />
            </label>
          )}
        </div>
        {grupoAtivo === 'financas' && (
          <div className="ficha-faixa-secundaria">
            <Abas
              abas={abasFinancas}
              ativa={aba}
              aoMudar={(a) => definirParametros(rota, { aba: a })}
              rotulo="Subseções de finanças"
              nivel="secundario"
            />
          </div>
        )}
        {grupoAtivo === 'relacionamento' && (
          <div className="ficha-faixa-secundaria">
            <Abas
              abas={abasRelacionamento}
              ativa={aba}
              aoMudar={(a) => definirParametros(rota, { aba: a })}
              rotulo="Subseções de relacionamento"
              nivel="secundario"
            />
          </div>
        )}
      </div>

      {/* key por cliente: trocar de cliente reinicia o estado local das abas (seleções, simuladores). */}
      <div key={cliente.id} id="painel-ficha" role="tabpanel">
        {aba === 'resumo' && <AbaResumo {...props} />}
        {aba === 'financas' && <AbaFinancas {...props} />}
        {aba === 'patrimonio' && <AbaPatrimonio {...props} />}
        {aba === 'imoveis' && <AbaImoveis {...props} />}
        {aba === 'dividas' && <AbaDividas {...props} />}
        {aba === 'metas' && <AbaMetas {...props} />}
        {aba === 'conversas' && <AbaConversas {...props} />}
        {aba === 'tarefas' && <AbaTarefas {...props} />}
        {aba === 'agenda' && <AbaAgenda {...props} />}
      </div>

      <FormCliente aberto={editar} aoFechar={() => setEditar(false)} cliente={cliente} />
      <FormInteracao
        aberto={acao === 'conversa' || acao === 'nota'}
        aoFechar={() => setAcao(null)}
        clienteId={cliente.id}
        tipoInicial={acao === 'nota' ? 'nota_interna' : 'contato'}
        key={acao ?? 'fechado'}
      />
      <FormTarefa aberto={acao === 'tarefa'} aoFechar={() => setAcao(null)} clienteId={cliente.id} />
      <FormEvento aberto={acao === 'reuniao'} aoFechar={() => setAcao(null)} clienteId={cliente.id} dataInicial={agora.slice(0, 10)} />
      {dialogo}
      {exclusao}
    </div>
  )
}
