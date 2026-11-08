import { useMemo, useState } from 'react'
import logoBronze from '../assets/logo-gsc-bronze.png'
import {
  composicaoPatrimonio,
  ehMesValido,
  imoveisDosClientes,
  margemMensal,
  mesDe,
  orcamentoVsRealizado,
  periodoDoMes,
  progressoMeta,
  resumoDividas,
  resumoFluxo,
} from '../domain'
import { ordenarPorPrazo, tarefaAberta } from '../crm'
import { useAgora, useDb } from '../store'
import { Dinheiro, Vazio } from '../ui/componentes'
import { nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarBp, formatarData, formatarDataHora, formatarFracao, formatarMesLongo } from '../ui/formato'
import { CANAIS, CATEGORIAS_META, MODALIDADES_DIVIDA, STATUS_CLIENTE } from '../ui/rotulos'
import { EtiquetaPrazo } from '../ui/blocos/TabelaTarefas'
import { Link, useRota } from '../ui/rotas'

type Secao = 'patrimonio' | 'orcamento' | 'imoveis' | 'dividas' | 'metas' | 'acoes' | 'conversas'

const ROTULOS: Record<Secao, string> = {
  patrimonio: 'Patrimônio',
  orcamento: 'Orçamento e fluxo do mês',
  imoveis: 'Imóveis',
  dividas: 'Dívidas e plano',
  metas: 'Metas',
  acoes: 'Próximas ações',
  conversas: 'Resumos de conversas com o cliente',
}

export default function Impressao() {
  const db = useDb()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const cliente = db.clientes.find((c) => c.id === rota.caminho[1]) ?? null
  const mesParam = rota.params.get('mes')
  const mes = mesParam && ehMesValido(mesParam) ? mesParam : mesDe(agora.slice(0, 10))
  const [secoes, setSecoes] = useState<Record<Secao, boolean>>(() => ({
    patrimonio: true,
    orcamento: true,
    imoveis: true,
    dividas: true,
    metas: true,
    acoes: true,
    conversas: false,
  }))

  const d = useMemo(() => {
    if (!cliente) return null
    const ids = [cliente.id]
    return {
      comp: composicaoPatrimonio(db, ids),
      fluxo: resumoFluxo(db, ids, periodoDoMes(mes)),
      orcamento: orcamentoVsRealizado(db, cliente.id, mes),
      imoveis: imoveisDosClientes(db, ids),
      dividas: db.dividas.filter((x) => x.clienteId === cliente.id),
      resumoDividas: resumoDividas(db, ids, mes),
      plano: db.planosDivida.find((p) => p.clienteId === cliente.id) ?? null,
      margem: margemMensal(db, cliente.id, mes),
      metas: db.metas.filter((m) => m.clienteId === cliente.id && m.status === 'ativa').map((m) => ({ meta: m, p: progressoMeta(db, m.id, agora.slice(0, 10)) })),
      acoes: ordenarPorPrazo(db.tarefas.filter((t) => t.clienteId === cliente.id && tarefaAberta(t))),
      // Somente contatos com o cliente: notas internas nunca entram no resumo entregue.
      conversas: db.interacoes.filter((i) => i.clienteId === cliente.id && i.tipo === 'contato').sort((a, b) => b.ocorridoEm.localeCompare(a.ocorridoEm)).slice(0, 5),
    }
  }, [db, cliente, mes, agora])

  if (!cliente || !d) return <Vazio titulo="Cadastro não encontrado." acao={<Link para="/clientes" className="botao">Voltar</Link>} />

  const nomeCat = (id: string) => db.categorias.find((c) => c.id === id)?.nome ?? '—'

  return (
    <>
      <div className="cartao nao-imprimir">
        <div className="linha-entre">
          <div>
            <h2 className="sem-margem">Escolha o conteúdo do resumo</h2>
            <p className="pequeno suave">Notas internas e histórico comercial (funil) nunca entram automaticamente. Use “Imprimir” e escolha “Salvar como PDF”.</p>
          </div>
          <div className="linha">
            <Link para={`/clientes/${cliente.id}`} className="botao">
              Voltar à ficha
            </Link>
            <button type="button" className="botao primario" onClick={() => window.print()}>
              Imprimir ou salvar em PDF
            </button>
          </div>
        </div>
        <div className="linha mt-pequeno">
          {(Object.keys(ROTULOS) as Secao[]).map((s) => (
            <label key={s} className="campo-check">
              <input type="checkbox" checked={secoes[s]} onChange={(e) => setSecoes((x) => ({ ...x, [s]: e.target.checked }))} />
              {ROTULOS[s]}
            </label>
          ))}
        </div>
      </div>

      <article>
        <header className="impressao-cabecalho">
          <div className="linha-entre">
            <img src={logoBronze} alt="GSC Consultoria de Investimentos" width={360} height={298} />
            <span className="selo-demo">Demonstração — dados fictícios</span>
          </div>
          <h1>{cliente.nome}</h1>
          <p className="pequeno sem-margem">
            Resumo de {formatarMesLongo(mes)}. Status: {STATUS_CLIENTE[cliente.status]}. Responsável: {nomeResponsavel(mapas, cliente.responsavelId)}. Emitido em{' '}
            {formatarDataHora(agora)}.
          </p>
        </header>

        {secoes.patrimonio && (
          <section className="secao">
            <h2>Patrimônio</h2>
            <table className="tabela">
              <tbody>
                <tr><td>Patrimônio bruto</td><td className="num"><Dinheiro valor={d.comp.bruto} /></td></tr>
                <tr><td>Disponível</td><td className="num"><Dinheiro valor={d.comp.disponivel} /></td></tr>
                <tr><td>Imobilizado (imóveis e outros bens)</td><td className="num"><Dinheiro valor={d.comp.imobilizado} /></td></tr>
                <tr><td>Dívidas</td><td className="num"><Dinheiro valor={-d.comp.dividas} /></td></tr>
                <tr className="total"><td>Patrimônio líquido</td><td className="num"><Dinheiro valor={d.comp.liquido} /></td></tr>
              </tbody>
            </table>
            <p className="mini suave">
              Valores cadastrados com datas-base até {formatarData(d.comp.dataBaseMaisRecente)}
              {d.comp.datasBaseDivergentes ? ` (há valores desde ${formatarData(d.comp.dataBaseMaisAntiga)})` : ''}. Patrimônio positivo não significa dinheiro disponível.
            </p>
          </section>
        )}

        {secoes.orcamento && (
          <section className="secao">
            <h2>Orçamento e fluxo de {formatarMesLongo(mes)}</h2>
            <table className="tabela">
              <tbody>
                <tr><td>Receitas</td><td className="num"><Dinheiro valor={d.fluxo.receitas} /></td></tr>
                <tr><td>Despesas (inclui juros e encargos)</td><td className="num"><Dinheiro valor={-d.fluxo.despesas} /></td></tr>
                <tr className="total"><td>Saldo operacional</td><td className="num"><Dinheiro valor={d.fluxo.saldoOperacional} /></td></tr>
                <tr><td>Margem prevista para destinações</td><td className="num">{d.margem.margem === null ? 'Sem orçamento previsto' : <Dinheiro valor={d.margem.margem} />}</td></tr>
              </tbody>
            </table>
            {d.orcamento.length > 0 && (
              <table className="tabela mt-pequeno">
                <thead><tr><th>Categoria</th><th className="num">Previsto</th><th className="num">Realizado</th></tr></thead>
                <tbody>
                  {d.orcamento.map((o) => (
                    <tr key={o.categoriaId}><td>{nomeCat(o.categoriaId)}</td><td className="num">{o.previsto === null ? '—' : <Dinheiro valor={o.previsto} />}</td><td className="num"><Dinheiro valor={o.realizado} /></td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {secoes.imoveis && d.imoveis.length > 0 && (
          <section className="secao">
            <h2>Imóveis</h2>
            <table className="tabela">
              <thead><tr><th>Imóvel</th><th className="num">Avaliação</th><th className="num">Participação</th><th className="num">Atribuível</th><th className="num">Dívida vinculada</th><th className="num">Líquido</th></tr></thead>
              <tbody>
                {d.imoveis.map((p) => (
                  <tr key={p.imovelId}>
                    <td>{db.imoveis.find((i) => i.id === p.imovelId)?.apelido}{p.dataAvaliacao && <div className="mini suave">avaliação de {formatarData(p.dataAvaliacao)}</div>}</td>
                    <td className="num">{p.valorTotal === null ? '—' : <Dinheiro valor={p.valorTotal} />}</td>
                    <td className="num">{formatarBp(p.participacaoBp)}</td>
                    <td className="num">{p.valorAtribuivel === null ? '—' : <Dinheiro valor={p.valorAtribuivel} />}</td>
                    <td className="num"><Dinheiro valor={p.dividaVinculada} /></td>
                    <td className="num">{p.valorLiquido === null ? '—' : <Dinheiro valor={p.valorLiquido} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {secoes.dividas && d.dividas.length > 0 && (
          <section className="secao">
            <h2>Dívidas e plano</h2>
            <table className="tabela">
              <thead><tr><th>Credor</th><th className="num">Saldo</th><th className="num">Parcela</th><th>Data-base</th></tr></thead>
              <tbody>
                {d.dividas.map((x) => (
                  <tr key={x.id}>
                    <td>{x.credor}<div className="mini suave">{MODALIDADES_DIVIDA[x.modalidade]}</div></td>
                    <td className="num">{x.saldoDevedor === null ? 'Desconhecido' : <Dinheiro valor={x.saldoDevedor} />}</td>
                    <td className="num">{x.parcela === null ? '—' : <Dinheiro valor={x.parcela} />}</td>
                    <td className="num">{formatarData(x.dataBase)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="pequeno">
              Parcelas do mês: {d.resumoDividas.servicoMensal.valor === null ? 'não disponível' : <Dinheiro valor={d.resumoDividas.servicoMensal.valor} />}
              {d.resumoDividas.comprometimento.fracao !== null ? ` (${formatarFracao(d.resumoDividas.comprometimento.fracao)} da renda)` : ''}.
              {d.plano && <> Plano combinado: <Dinheiro valor={d.plano.valorMensalReservado} /> por mês para as dívidas.</>}
            </p>
          </section>
        )}

        {secoes.metas && d.metas.length > 0 && (
          <section className="secao">
            <h2>Metas</h2>
            <table className="tabela">
              <thead><tr><th>Meta</th><th className="num">Reservado</th><th className="num">Alvo</th><th>Progresso</th><th>Prazo</th></tr></thead>
              <tbody>
                {d.metas.map(({ meta, p }) => (
                  <tr key={meta.id}>
                    <td>{meta.nome}<div className="mini suave">{CATEGORIAS_META[meta.categoria]}</div></td>
                    <td className="num"><Dinheiro valor={p.reservado} /></td>
                    <td className="num">{meta.valorAlvo === null ? '—' : <Dinheiro valor={meta.valorAlvo} />}</td>
                    <td>{p.progresso === null ? '—' : formatarFracao(p.progresso)}</td>
                    <td>{meta.prazo ? formatarData(meta.prazo) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mini suave">Valores reservados são parte do patrimônio existente. Projeções usam premissas informadas e não garantem rentabilidade.</p>
          </section>
        )}

        {secoes.acoes && (
          <section className="secao">
            <h2>Próximas ações</h2>
            {d.acoes.length === 0 ? (
              <p className="pequeno suave">Nenhuma ação em aberto.</p>
            ) : (
              <table className="tabela">
                <thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th></tr></thead>
                <tbody>
                  {d.acoes.map((t) => (
                    <tr key={t.id}>
                      <td>{t.titulo}</td>
                      <td>{nomeResponsavel(mapas, t.responsavelId)}</td>
                      <td><EtiquetaPrazo tarefa={t} agora={agora} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {secoes.conversas && (
          <section className="secao">
            <h2>Resumos de conversas</h2>
            {d.conversas.length === 0 ? (
              <p className="pequeno suave">Nenhuma conversa registrada.</p>
            ) : (
              d.conversas.map((i) => (
                <div key={i.id} className="pequeno impressao-item">
                  <div className="forte">{formatarDataHora(i.ocorridoEm)}: {i.assunto}{i.canal ? ` (${CANAIS[i.canal]})` : ''}</div>
                  <div className="texto-pre">{i.resumo}</div>
                  {i.proximoPasso && <div>Próximo passo: {i.proximoPasso}</div>}
                </div>
              ))
            )}
          </section>
        )}

        <footer className="mini suave impressao-rodape">
          Documento demonstrativo com dados fictícios. Os indicadores descrevem números cadastrados e não constituem recomendação de crédito ou de investimento.
        </footer>
      </article>
    </>
  )
}
