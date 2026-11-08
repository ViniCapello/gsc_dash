import { useMemo } from 'react'
import {
  composicaoPatrimonio,
  distribuicaoImoveis,
  distribuicaoInvestimentos,
  imoveisDosClientes,
  vencimentosProximos,
} from '../domain'
import { useAgora, useDb } from '../store'
import { Aviso, CabecalhoPagina, Campo, Cartao, Dinheiro, Kpi, ValorIndicador, Vazio, tomDoStatus } from '../ui/componentes'
import { formatarBp, formatarData } from '../ui/formato'
import { BarrasRanqueadas } from '../ui/graficos'
import { CLASSES_INVESTIMENTO, FINALIDADES_IMOVEL, TIPOS_IMOVEL } from '../ui/rotulos'
import { Link, definirParametro, useRota } from '../ui/rotas'
import { ComposicaoBruto } from '../ui/blocos/ComposicaoBruto'

export default function Patrimonio() {
  const db = useDb()
  const agora = useAgora()
  const rota = useRota()
  const escopo = rota.params.get('escopo') ?? 'consultoria'
  const hoje = agora.slice(0, 10)

  const { ids, rotulo } = useMemo(() => {
    const visiveis = db.clientes.filter((c) => !c.arquivado && (c.status === 'ativo' || c.status === 'implantacao'))
    if (escopo.startsWith('fam:')) {
      const famId = escopo.slice(4)
      const f = db.familias.find((x) => x.id === famId)
      return { ids: db.clientes.filter((c) => c.familiaId === famId).map((c) => c.id), rotulo: f ? `Família: ${f.nome}` : 'Família' }
    }
    if (escopo.startsWith('cli:')) {
      const c = db.clientes.find((x) => x.id === escopo.slice(4))
      return { ids: c ? [c.id] : [], rotulo: c ? c.nome : 'Cliente' }
    }
    return { ids: visiveis.map((c) => c.id), rotulo: 'Consultoria (clientes ativos e em implantação)' }
  }, [db, escopo])

  const d = useMemo(
    () => ({
      comp: composicaoPatrimonio(db, ids),
      inv: distribuicaoInvestimentos(db, ids),
      imoveis: imoveisDosClientes(db, ids),
      distImoveis: distribuicaoImoveis(db, ids),
      vencimentos: vencimentosProximos(db, ids, hoje, 90),
      porCliente: ids.map((id) => ({ cliente: db.clientes.find((c) => c.id === id)!, comp: composicaoPatrimonio(db, [id]) })),
    }),
    [db, ids, hoje],
  )
  const somaIndividual = d.porCliente.reduce((s, x) => s + x.comp.bruto, 0)

  return (
    <>
      <CabecalhoPagina
        titulo="Patrimônio acompanhado"
        contexto={rotulo}
        ajuda="Consolidação dos bens e dívidas cadastrados. Não é patrimônio custodiado nem sob gestão da GSC. Cada bem compartilhado entra uma única vez no consolidado."
        acoes={
          <Campo rotulo="Escopo">
            <select value={escopo} onChange={(e) => definirParametro(rota, 'escopo', e.target.value === 'consultoria' ? null : e.target.value)}>
              <option value="consultoria">Consultoria</option>
              {db.familias.map((f) => (
                <option key={f.id} value={`fam:${f.id}`}>
                  Família: {f.nome}
                </option>
              ))}
              {db.clientes
                .filter((c) => !c.arquivado)
                .map((c) => (
                  <option key={c.id} value={`cli:${c.id}`}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </Campo>
        }
      />
      {d.comp.datasBaseDivergentes && (
        <Aviso>
          O total soma valores com datas-base diferentes, de {formatarData(d.comp.dataBaseMaisAntiga)} a {formatarData(d.comp.dataBaseMaisRecente)}.
        </Aviso>
      )}
      <div className="faixa-kpi">
        <Kpi rotulo="Patrimônio bruto" natureza="cadastrado" valor={<ValorIndicador status={d.comp.status} valor={d.comp.bruto} />} />
        <Kpi rotulo="Dívidas" natureza="cadastrado" valor={<Dinheiro valor={d.comp.dividas} />} />
        <Kpi rotulo="Patrimônio líquido" natureza="cadastrado" valor={<ValorIndicador status={d.comp.status} valor={d.comp.liquido} />} tom={tomDoStatus(d.comp.status, d.comp.liquido)} />
        <Kpi rotulo="Disponível" valor={<Dinheiro valor={d.comp.disponivel} />} nota="Caixa e aplicações informadas como disponíveis" />
        <Kpi rotulo="Imobilizado" natureza="estimativa" valor={<Dinheiro valor={d.comp.imobilizado} />} />
      </div>
      {ids.length > 1 && somaIndividual !== d.comp.bruto && (
        <p className="mini suave">
          A soma das fichas individuais daria <Dinheiro valor={somaIndividual} /> de patrimônio bruto; o consolidado conta cada bem compartilhado uma única vez.
        </p>
      )}
      {d.comp.avisos.length > 0 && <p className="mini suave">{d.comp.avisos.join(' ')}</p>}
      <ComposicaoBruto comp={d.comp} />

      <div className="grade grade-3">
        <Cartao titulo="Investimentos por classe" nivel={3}>
          <BarrasRanqueadas itens={d.inv.porClasse.map((x) => ({ rotulo: CLASSES_INVESTIMENTO[x.classe], valor: x.valor }))} vazio="Sem investimentos cadastrados." />
        </Cartao>
        <Cartao titulo="Investimentos por instituição" nivel={3}>
          <BarrasRanqueadas itens={d.inv.porInstituicao.map((x) => ({ rotulo: x.instituicao, valor: x.valor }))} vazio="Sem investimentos cadastrados." />
        </Cartao>
        <Cartao titulo="Vencimentos em 90 dias" nivel={3}>
          {d.vencimentos.length === 0 ? (
            <p className="pequeno suave">Nenhum vencimento cadastrado no período.</p>
          ) : (
            <ul className="pequeno lista-simples">
              {d.vencimentos.map((p) => (
                <li key={p.id}>
                  {formatarData(p.vencimento)}: {p.ativo} (<Dinheiro valor={p.valorMercado} />)
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <Cartao titulo="Imóveis" subtitulo="Cada imóvel aparece uma vez; a participação somada é a dos cadastros incluídos no escopo.">
        {d.imoveis.length === 0 ? (
          <Vazio titulo="Nenhum imóvel no escopo." />
        ) : (
          <>
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Imóvel</th>
                    <th className="num">Avaliação total</th>
                    <th className="num">Participação no escopo</th>
                    <th className="num">Valor atribuível</th>
                    <th className="num">Dívida vinculada</th>
                    <th className="num">Valor líquido</th>
                  </tr>
                </thead>
                <tbody>
                  {d.imoveis.map((p) => {
                    const i = db.imoveis.find((x) => x.id === p.imovelId)
                    return (
                      <tr key={p.imovelId}>
                        <td>
                          {i?.apelido}
                          <div className="mini suave">{i ? `${TIPOS_IMOVEL[i.tipo]}, ${FINALIDADES_IMOVEL[i.finalidade]}${i.cidade ? `, ${i.cidade}` : ''}` : ''}</div>
                        </td>
                        <td className="num">{p.valorTotal === null ? 'Sem avaliação' : <Dinheiro valor={p.valorTotal} />}</td>
                        <td className="num">{formatarBp(p.participacaoBp)}</td>
                        <td className="num">{p.valorAtribuivel === null ? '—' : <Dinheiro valor={p.valorAtribuivel} />}</td>
                        <td className="num">
                          <Dinheiro valor={p.dividaVinculada} />
                        </td>
                        <td className="num">{p.valorLiquido === null ? '—' : <Dinheiro valor={p.valorLiquido} />}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="grade grade-2 mt">
              <div>
                <h3>Por tipo</h3>
                <BarrasRanqueadas itens={d.distImoveis.porTipo.map((x) => ({ rotulo: TIPOS_IMOVEL[x.chave], valor: x.valor }))} />
              </div>
              <div>
                <h3>Por finalidade</h3>
                <BarrasRanqueadas itens={d.distImoveis.porFinalidade.map((x) => ({ rotulo: FINALIDADES_IMOVEL[x.chave], valor: x.valor }))} />
              </div>
            </div>
          </>
        )}
      </Cartao>

      {ids.length > 1 && (
        <Cartao titulo="Por cliente" subtitulo="Fichas individuais; bens compartilhados aparecem pela parte de cada um.">
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="num">Bruto</th>
                  <th className="num">Dívidas</th>
                  <th className="num">Líquido</th>
                  <th>Data-base</th>
                </tr>
              </thead>
              <tbody>
                {d.porCliente.map(({ cliente, comp }) => (
                  <tr key={cliente.id}>
                    <td>
                      <Link para={`/clientes/${cliente.id}?aba=patrimonio`}>{cliente.nome}</Link>
                    </td>
                    <td className="num">
                      <Dinheiro valor={comp.bruto} />
                    </td>
                    <td className="num">
                      <Dinheiro valor={comp.dividas} />
                    </td>
                    <td className="num">
                      <ValorIndicador status={comp.status} valor={comp.liquido} />
                    </td>
                    <td className="num">{comp.dataBaseMaisRecente ? formatarData(comp.dataBaseMaisRecente) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
    </>
  )
}
