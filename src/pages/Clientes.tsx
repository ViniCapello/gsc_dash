import { useMemo, useState } from 'react'
import type { FocoAtendimento, Interesse, StatusCliente } from '../domain'
import { resumoRelacionamento, tarefaVenceHoje, tarefaVencida } from '../crm'
import { arquivarCliente, useAgora, useDb, useStore } from '../store'
import { CabecalhoPagina, Campo, Etiqueta, MenuMais, Vazio, useConfirmacao } from '../ui/componentes'
import { nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarData, formatarDataHora, normalizarBusca, plural } from '../ui/formato'
import { FormCliente } from '../ui/formularios/FormCliente'
import { FOCOS_CURTOS, INTERESSES, STATUS_CLIENTE, opcoes } from '../ui/rotulos'
import { EtiquetaPrazo } from '../ui/blocos/TabelaTarefas'
import { Link, definirParametro, navegar, useRota } from '../ui/rotas'

export default function Clientes() {
  const db = useDb()
  const store = useStore()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const { confirmar, elemento: dialogo } = useConfirmacao()
  const [novo, setNovo] = useState(false)
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const p = rota.params
  const busca = p.get('busca') ?? ''
  const status = (p.get('status') ?? '') as StatusCliente | ''
  const responsavel = p.get('resp') ?? ''
  const interesse = (p.get('interesse') ?? '') as Interesse | ''
  const foco = (p.get('foco') ?? '') as FocoAtendimento | ''
  const semProximoPasso = p.get('semPasso') === '1'
  const verArquivados = p.get('arquivados') === '1'
  const definir = (chave: string, valor: string | null) => definirParametro(rota, chave, valor)
  const filtrosAtivos = [busca.trim(), status, responsavel, interesse, foco, semProximoPasso, verArquivados].filter(Boolean).length

  const linhas = useMemo(() => {
    const termo = normalizarBusca(busca)
    const digitos = busca.replace(/\D/g, '')
    return db.clientes
      .filter((c) => (verArquivados ? c.arquivado : !c.arquivado))
      .filter((c) => !status || c.status === status)
      .filter((c) => !responsavel || c.responsavelId === responsavel)
      .filter((c) => !interesse || c.interesses.includes(interesse))
      .filter((c) => !foco || c.focos.includes(foco))
      .filter((c) => {
        if (!termo) return true
        const texto = normalizarBusca(`${c.nome} ${c.nomePreferido ?? ''} ${c.email ?? ''} ${c.etiquetas.join(' ')} ${c.cidade ?? ''}`)
        const tel = (c.telefone ?? '').replace(/\D/g, '')
        return texto.includes(termo) || (digitos.length >= 3 && tel.includes(digitos))
      })
      .map((c) => ({ cliente: c, rel: resumoRelacionamento(db, c, agora) }))
      .filter(({ rel }) => !semProximoPasso || (!rel.proximaAcao.tarefa && !rel.proximaReuniao))
      .sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'))
  }, [db, agora, busca, status, responsavel, interesse, foco, semProximoPasso, verArquivados])

  return (
    <div className="clientes-pagina">
      <CabecalhoPagina
        titulo="Clientes"
        contexto={plural(linhas.length, 'cadastro encontrado', 'cadastros encontrados')}
        ajuda={
          <p className="sem-margem">
            Cadastro único de clientes e potenciais clientes. O mesmo identificador liga CRM, finanças, imóveis e metas.
          </p>
        }
        acoes={
          <>
            <button
              type="button"
              className="botao botao-filtros-celular"
              aria-expanded={filtrosAbertos}
              aria-controls="clientes-painel-filtros"
              onClick={() => setFiltrosAbertos((v) => !v)}
            >
              Filtros ({plural(filtrosAtivos, 'ativo', 'ativos')})
            </button>
            <button type="button" className="botao primario" onClick={() => setNovo(true)}>
              Novo cadastro
            </button>
            <MenuMais
              aria-label="Mais ações de clientes"
              itens={[
                { rotulo: 'Importar contatos (CSV)', aoAcionar: () => navegar('/dados?tipo=clientes') },
                {
                  rotulo: verArquivados ? 'Ver cadastros ativos' : 'Ver arquivados',
                  aoAcionar: () => definir('arquivados', verArquivados ? null : '1'),
                },
              ]}
            />
          </>
        }
      />
      <div id="clientes-painel-filtros" className={`filtros clientes-filtros ${filtrosAbertos ? 'filtros-abertos' : ''}`}>
        <Campo rotulo="Buscar" className="busca">
          <input
            type="search"
            value={busca}
            onChange={(e) => definir('busca', e.target.value || null)}
            placeholder="Nome, telefone, e-mail ou etiqueta"
            autoComplete="off"
          />
        </Campo>
        <Campo rotulo="Status">
          <select value={status} onChange={(e) => definir('status', e.target.value || null)}>
            <option value="">Todos</option>
            {opcoes(STATUS_CLIENTE).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Responsável">
          <select value={responsavel} onChange={(e) => definir('resp', e.target.value || null)}>
            <option value="">Equipe</option>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Interesse">
          <select value={interesse} onChange={(e) => definir('interesse', e.target.value || null)}>
            <option value="">Todos</option>
            {opcoes(INTERESSES).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Foco do atendimento">
          <select value={foco} onChange={(e) => definir('foco', e.target.value || null)}>
            <option value="">Todos</option>
            {opcoes(FOCOS_CURTOS).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <label className="campo-check">
          <input type="checkbox" checked={semProximoPasso} onChange={(e) => definir('semPasso', e.target.checked ? '1' : null)} />
          Sem próximo passo
        </label>
        <label className="campo-check">
          <input type="checkbox" checked={verArquivados} onChange={(e) => definir('arquivados', e.target.checked ? '1' : null)} />
          Ver arquivados
        </label>
      </div>
      {linhas.length === 0 ? (
        <Vazio titulo="Nenhum cadastro com estes filtros." acao={<button type="button" className="botao" onClick={() => setNovo(true)}>Novo cadastro</button>} />
      ) : (
        <div className="tabela-rolagem clientes-rolagem">
          <table className="tabela tabela-clientes" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Nome</th>
                <th role="columnheader" scope="col">Status</th>
                <th role="columnheader" scope="col">Responsável</th>
                <th role="columnheader" scope="col">Último contato</th>
                <th role="columnheader" scope="col">Próxima ação</th>
                <th role="columnheader" scope="col">Próxima reunião</th>
                <th role="columnheader" scope="col" className="acoes">
                  <span className="visualmente-oculto">Mais ações</span>
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {linhas.map(({ cliente: c, rel }) => {
                const temPilulaPrazo = Boolean(
                  rel.proximaAcao.tarefa &&
                    (tarefaVencida(rel.proximaAcao.tarefa, agora) || tarefaVenceHoje(rel.proximaAcao.tarefa, agora)),
                )
                const descritores = [...c.focos.map((f) => FOCOS_CURTOS[f]), ...c.etiquetas].join(' · ')
                return (
                  <tr key={c.id} role="row" className="clicavel" onClick={() => navegar(`/clientes/${c.id}`)}>
                    <td role="cell" className="clientes-identificacao">
                      <Link para={`/clientes/${c.id}`} className="forte" onClick={(e) => e.stopPropagation()}>
                        {c.nome}
                      </Link>
                      {descritores && <div className="mini suave clientes-subtexto">{descritores}</div>}
                    </td>
                    <td role="cell" data-rotulo="Status">
                      <span className="pequeno suave">{STATUS_CLIENTE[c.status]}</span>
                    </td>
                    <td role="cell" data-rotulo="Responsável">{nomeResponsavel(mapas, c.responsavelId)}</td>
                    <td role="cell" data-rotulo="Último contato">
                      {rel.contato.ultimo.em ? (
                        <div className="clientes-celula-pilha">
                          <span className="num">{formatarData(rel.contato.ultimo.em.slice(0, 10))}</span>
                          {rel.contato.estado === 'atrasado' &&
                            (temPilulaPrazo ? (
                              <span className="mini texto-alerta num" title={`Periodicidade de ${rel.contato.periodicidadeDias} dias`}>
                                {rel.contato.diasAtraso} dias além da periodicidade
                              </span>
                            ) : (
                              <div>
                                <Etiqueta tom="alerta" titulo={`Periodicidade de ${rel.contato.periodicidadeDias} dias`}>
                                  {rel.contato.diasAtraso} dias além da periodicidade
                                </Etiqueta>
                              </div>
                            ))}
                        </div>
                      ) : temPilulaPrazo ? (
                        <span className="mini texto-alerta">Sem contato registrado</span>
                      ) : (
                        <Etiqueta tom="alerta">Sem contato registrado</Etiqueta>
                      )}
                    </td>
                    <td role="cell" data-rotulo="Próxima ação">
                      {rel.proximaAcao.tarefa ? (
                        <div className="clientes-celula-pilha">
                          <div className="clientes-acao-titulo">{rel.proximaAcao.tarefa.titulo}</div>
                          <EtiquetaPrazo tarefa={rel.proximaAcao.tarefa} agora={agora} />
                        </div>
                      ) : rel.proximaAcao.semData.length ? (
                        <span className="suave">{plural(rel.proximaAcao.semData.length, 'pendência sem data', 'pendências sem data')}</span>
                      ) : (
                        <span className="suave">Nenhuma</span>
                      )}
                    </td>
                    <td role="cell" data-rotulo="Próxima reunião">
                      {rel.proximaReuniao ? <span className="num">{formatarDataHora(rel.proximaReuniao.inicio)}</span> : <span className="suave">Nenhuma</span>}
                    </td>
                    <td role="cell" className="acoes" onClick={(e) => e.stopPropagation()}>
                      <MenuMais
                        aria-label={`Mais ações para ${c.nome}`}
                        itens={[
                          { rotulo: 'Abrir ficha', aoAcionar: () => navegar(`/clientes/${c.id}`) },
                          c.arquivado
                            ? {
                                rotulo: 'Reativar',
                                aoAcionar: () => store.executar((b, ctx) => arquivarCliente(b, c.id, false, ctx)),
                              }
                            : {
                                rotulo: 'Arquivar',
                                perigo: true,
                                aoAcionar: () =>
                                  confirmar(
                                    'Arquivar cadastro',
                                    `${c.nome} sai da lista ativa. Histórico, tarefas, agenda e dados financeiros são preservados e o cadastro pode ser reativado.`,
                                    'Arquivar',
                                    () => store.executar((b, ctx) => arquivarCliente(b, c.id, true, ctx)),
                                  ),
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
      <FormCliente aberto={novo} aoFechar={() => setNovo(false)} aoSalvar={(id) => id && navegar(`/clientes/${id}`)} />
      {dialogo}
    </div>
  )
}
