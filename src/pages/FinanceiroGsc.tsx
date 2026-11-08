import { useMemo, useState } from 'react'
import {
  comissoesPorProduto,
  contratoFeeVigente,
  diaNoMes,
  ehMesValido,
  feePorCliente,
  listarMeses,
  mesDe,
  receitaGscPorMes,
  resumoFinanceiroGsc,
  somarMesesChave,
  type Comissao,
  type ContratoFee,
} from '../domain'
import { useAgora, useDb } from '../store'
import { CabecalhoPagina, Campo, Cartao, Dinheiro, Etiqueta, Kpi, Vazio } from '../ui/componentes'
import { useExclusao } from '../ui/blocos/Exclusao'
import { MenuMais } from '../ui/MenuMais'
import { nomeCliente } from '../ui/consultas'
import { formatarBp, formatarData, formatarMes, formatarMesLongo } from '../ui/formato'
import { FormComissao, FormContratoFee } from '../ui/formularios/FormReceitaGsc'
import { BarrasRanqueadas, GraficoBarrasDuplas } from '../ui/graficos'
import { PRODUTOS_COMISSAO, STATUS_COMISSAO } from '../ui/rotulos'
import { definirParametros, useRota } from '../ui/rotas'

/** Receita da própria GSC: fee fixo mensal contratado + comissões de cross-sell. */
export default function FinanceiroGsc() {
  const db = useDb()
  const agora = useAgora()
  const rota = useRota()
  const { excluir, elemento: exclusao } = useExclusao()
  const mesParam = rota.params.get('mes')
  const mes = mesParam && ehMesValido(mesParam) ? mesParam : mesDe(agora.slice(0, 10))
  const [contrato, setContrato] = useState<ContratoFee | 'novo' | null>(null)
  const [comissao, setComissao] = useState<Comissao | 'nova' | null>(null)

  const d = useMemo(() => {
    const inicioAno = `${mes.slice(0, 4)}-01-01`
    return {
      resumo: resumoFinanceiroGsc(db, mes),
      meses: receitaGscPorMes(db, listarMeses(somarMesesChave(mes, -11), mes)),
      produtosAno: comissoesPorProduto(db, inicioAno, diaNoMes(mes, 31), 'recebida'),
      feeClientes: feePorCliente(db, mes),
    }
  }, [db, mes])
  const clientes = useMemo(() => new Map(db.clientes.map((c) => [c.id, c])), [db.clientes])
  const contratos = [...db.contratosFee].sort((a, b) => b.inicio.localeCompare(a.inicio))
  const comissoes = [...db.comissoes].sort((a, b) => b.data.localeCompare(a.data))
  const r = d.resumo

  return (
    <>
      <CabecalhoPagina
        titulo="Financeiro da GSC"
        contexto={`Receita da consultoria · ${formatarMesLongo(mes)}`}
        ajuda="Receita da consultoria: fee fixo mensal contratado com cada cliente (mês inteiro, sem rateio; não é recebimento) e comissões de cross-sell recebidas (crédito, consórcio, seguro, câmbio). Comissão prevista não soma e cancelada nunca soma. Patrimônio e volume das operações dos clientes não entram."
        acoes={
          <>
            <Campo rotulo="Mês de referência">
              <input type="month" className="entrada largura-auto" value={mes} onChange={(e) => e.target.value && definirParametros(rota, { mes: e.target.value })} />
            </Campo>
            <button type="button" className="botao" onClick={() => setContrato('novo')}>
              Novo contrato de fee
            </button>
            <button type="button" className="botao primario" onClick={() => setComissao('nova')}>
              Registrar comissão
            </button>
          </>
        }
      />

      {/* Quatro painéis, o principal primeiro; o fee médio e as comissões previstas vão para o verso de quem os explica. */}
      <div className="faixa-kpi grade-kpi-4">
        <Kpi
          rotulo="Receita do mês"
          valor={<Dinheiro valor={r.receitaMes} />}
          nota="Fee contratado + comissões recebidas"
          ajuda={
            r.participacaoComissoesAnoBp === null
              ? 'Receita do mês = fee fixo contratado no mês (mês inteiro, sem rateio) + comissões de cross-sell recebidas no mês.'
              : `Receita do mês = fee fixo contratado no mês (mês inteiro, sem rateio) + comissões de cross-sell recebidas no mês. No ano, as comissões são ${formatarBp(r.participacaoComissoesAnoBp)} da receita.`
          }
        />
        <Kpi
          rotulo="Fee contratado (por mês)"
          valor={<Dinheiro valor={r.feeMensal} />}
          nota={`${r.clientesComFee} cliente(s), ${r.contratosVigentes} contrato(s) vigente(s) em ${formatarMes(mes)}`}
          ajuda={
            <>
              Fee fixo mensal dos contratos vigentes no mês. Contratado não é recebido.{' '}
              Fee médio por cliente: {r.ticketMedioFee === null ? 'sem contratos' : <Dinheiro valor={r.ticketMedioFee} />} por mês.
            </>
          }
        />
        <Kpi
          rotulo="Comissões recebidas no mês"
          valor={<Dinheiro valor={r.comissoesRecebidasMes} />}
          nota={formatarMesLongo(mes)}
          ajuda={
            <>
              Só comissões com status recebida entram; prevista não soma e cancelada nunca soma. O volume do crédito, consórcio ou câmbio não é receita.{' '}
              Previstas em aberto (fora das receitas): <Dinheiro valor={r.comissoesPrevistas} />.
            </>
          }
        />
        <Kpi rotulo="Comissões recebidas no ano" valor={<Dinheiro valor={r.comissoesRecebidasAno} />} nota={`Janeiro a ${formatarMes(mes)}`} />
      </div>

      <Cartao titulo="Receita mês a mês" subtitulo="Últimos 12 meses até o mês de referência.">
        <GraficoBarrasDuplas
          titulo="Fee × comissões"
          subtitulo="Fee contratado no mês e comissões recebidas no mês (R$)."
          dados={d.meses.map((m) => ({ rotulo: formatarMes(m.mes), a: m.fee, b: m.comissoesRecebidas }))}
          nomes={['Fee contratado', 'Comissões recebidas']}
        />
      </Cartao>

      <div className="grade grade-2">
        <Cartao titulo="Comissões recebidas no ano, por produto" nivel={3} subtitulo={`Janeiro a ${formatarMes(mes)}.`}>
          <BarrasRanqueadas
            itens={d.produtosAno.map((p) => ({ rotulo: `${PRODUTOS_COMISSAO[p.produto]} (${p.quantidade})`, valor: p.valor }))}
            vazio="Nenhuma comissão recebida no ano."
          />
        </Cartao>
        <Cartao titulo="Fee por cliente (por mês)" nivel={3} subtitulo={`Contratos vigentes em ${formatarMes(mes)}.`}>
          <BarrasRanqueadas
            itens={d.feeClientes.map((f) => ({ rotulo: nomeCliente(clientes.get(f.clienteId)), valor: f.valorMensal }))}
            vazio="Nenhum contrato vigente no mês."
          />
        </Cartao>
      </div>

      <Cartao titulo="Contratos de fee" subtitulo="Fee fixo por mês. Encerre informando o fim; o histórico continua contando nos meses em que vigorou.">
        {contratos.length === 0 ? (
          <Vazio titulo="Nenhum contrato de fee cadastrado." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="num">Fee por mês</th>
                  <th>Início</th>
                  <th>Fim</th>
                  <th>Em {formatarMes(mes)}</th>
                  <th className="nao-imprimir acoes"><span className="visualmente-oculto">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {contratos.map((c) => (
                  <tr key={c.id}>
                    <td>{nomeCliente(clientes.get(c.clienteId))}</td>
                    <td className="num">
                      <Dinheiro valor={c.valorMensal} />
                    </td>
                    <td>{formatarData(c.inicio)}</td>
                    <td>{c.fim ? formatarData(c.fim) : 'Em vigor'}</td>
                    <td>{contratoFeeVigente(c, mes) ? <Etiqueta tom="positivo">Vigente</Etiqueta> : <Etiqueta tom="contorno">Fora do período</Etiqueta>}</td>
                    <td className="nao-imprimir acoes">
                      <MenuMais
                        aria-label={`Mais ações para o contrato de ${nomeCliente(clientes.get(c.clienteId))}`}
                        itens={[
                          { rotulo: 'Editar contrato', aoAcionar: () => setContrato(c) },
                          {
                            rotulo: 'Excluir contrato',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'contratosFee', id: c.id },
                                titulo: 'Excluir contrato de fee',
                                descricao: <>O contrato de {nomeCliente(clientes.get(c.clienteId))} sai de todos os meses. Para encerrar sem apagar o histórico, edite e informe o fim.</>,
                                feito: 'Contrato excluído',
                              }),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      <Cartao titulo="Comissões de cross-sell" subtitulo="Valor = comissão da GSC (total da operação), nunca o valor do crédito, da carta ou do câmbio.">
        {comissoes.length === 0 ? (
          <Vazio titulo="Nenhuma comissão registrada." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Produto</th>
                  <th>Operação</th>
                  <th>Cliente</th>
                  <th>Parceiro</th>
                  <th className="num">Comissão</th>
                  <th>Situação</th>
                  <th className="nao-imprimir acoes"><span className="visualmente-oculto">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {comissoes.map((c) => (
                  <tr key={c.id}>
                    <td>{formatarData(c.data)}</td>
                    <td>{PRODUTOS_COMISSAO[c.produto]}</td>
                    <td>{c.descricao}</td>
                    <td>{c.clienteId ? nomeCliente(clientes.get(c.clienteId)) : <span className="suave">Sem cliente</span>}</td>
                    <td>{c.parceiro ?? <span className="suave">Não informado</span>}</td>
                    <td className="num">
                      <Dinheiro valor={c.valor} />
                    </td>
                    <td>
                      <Etiqueta tom={c.status === 'recebida' ? 'positivo' : c.status === 'prevista' ? 'alerta' : 'contorno'}>{STATUS_COMISSAO[c.status]}</Etiqueta>
                    </td>
                    <td className="nao-imprimir acoes">
                      <MenuMais
                        aria-label={`Mais ações para a comissão ${c.descricao}`}
                        itens={[
                          { rotulo: 'Editar comissão', aoAcionar: () => setComissao(c) },
                          {
                            rotulo: 'Excluir comissão',
                            perigo: true,
                            aoAcionar: () =>
                              excluir({
                                alvo: { colecao: 'comissoes', id: c.id },
                                titulo: 'Excluir comissão',
                                descricao: <>A comissão “{c.descricao}” será excluída. Se o negócio não saiu, prefira marcar como cancelada.</>,
                                feito: 'Comissão excluída',
                              }),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {contrato && <FormContratoFee contrato={contrato === 'novo' ? null : contrato} aoFechar={() => setContrato(null)} />}
      {comissao && <FormComissao comissao={comissao === 'nova' ? null : comissao} aoFechar={() => setComissao(null)} />}
      {exclusao}
    </>
  )
}
