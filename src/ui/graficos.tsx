import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Natureza } from './componentes'
import { formatarMoeda } from './formato'
import { usePreferencias } from './preferencias'

// Paleta dos gráficos: posições 1 e 2 da paleta de referência da skill de visualização,
// validadas contra a superfície branca (CVD ΔE 24,7; visão normal 33,6; contraste ≥ 3:1).
// Uma série = posição 1. Duas séries = posições 1 e 2, sempre nesta ordem.
export const COR_SERIE_1 = '#2a78d6'
export const COR_SERIE_2 = '#eb6834'
const COR_PROJECAO = '#5b4a9a'
const COR_GRADE = '#e6e9e8' // n3 do mundo MASP: grade discreta
const COR_EIXO = '#5c6366' // n8: rótulo de eixo é texto (6,1:1 no branco; o cinza anterior tinha 3,6:1)

function useFormatoValor() {
  const { ocultarValores } = usePreferencias()
  return {
    ocultar: ocultarValores,
    eixo: (v: number) => (ocultarValores ? '' : formatarMoeda(v, { compacto: true })),
    dica: (v: unknown) => (typeof v === 'number' ? formatarMoeda(v, { ocultar: ocultarValores }) : '—'),
  }
}

export function MolduraGrafico({
  titulo,
  subtitulo,
  projecao,
  premissas,
  tabela,
  children,
}: {
  titulo: string
  subtitulo: string
  projecao?: boolean
  premissas?: string[]
  tabela: ReactNode
  children: ReactNode
}) {
  return (
    <figure className="sem-margem">
      <figcaption className="linha-entre grafico-legenda-topo">
        <span>
          <span className="forte">{titulo}</span> <span className="pequeno suave">{subtitulo}</span>
        </span>
        {projecao && <Natureza tipo="projecao" />}
      </figcaption>
      {children}
      {premissas && premissas.length > 0 && <div className="premissas">Premissas: {premissas.join(' ')}</div>}
      <details className="mt-pequeno">
        <summary className="pequeno">Ver os valores em tabela</summary>
        <div className="mt-pequeno">{tabela}</div>
      </details>
    </figure>
  )
}

export interface PontoSerie {
  rotulo: string
  valor: number | null
}

function TabelaSerie({ dados, nomeValor }: { dados: PontoSerie[]; nomeValor: string }) {
  const { ocultarValores } = usePreferencias()
  return (
    <div className="tabela-rolagem">
      <table className="tabela">
        <thead>
          <tr>
            <th>Período</th>
            <th className="num">{nomeValor}</th>
          </tr>
        </thead>
        <tbody>
          {dados.map((d) => (
            <tr key={d.rotulo}>
              <td>{d.rotulo}</td>
              <td className="num">{d.valor === null ? 'Não disponível' : formatarMoeda(d.valor, { ocultar: ocultarValores })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Uma série ao longo do tempo (linha). `projecao` usa estilo próprio e rótulo "Projeção". */
export function GraficoLinha({
  titulo,
  subtitulo,
  dados,
  nomeValor,
  projecao,
  premissas,
  referencia,
}: {
  titulo: string
  subtitulo: string
  dados: PontoSerie[]
  nomeValor: string
  projecao?: boolean
  premissas?: string[]
  referencia?: { valor: number; rotulo: string }
}) {
  const f = useFormatoValor()
  const cor = projecao ? COR_PROJECAO : COR_SERIE_1
  return (
    <MolduraGrafico titulo={titulo} subtitulo={subtitulo} projecao={projecao} premissas={premissas} tabela={<TabelaSerie dados={dados} nomeValor={nomeValor} />}>
      <div className="grafico" role="img" aria-label={`${titulo}. ${subtitulo}. Valores na tabela abaixo.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dados} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
            <CartesianGrid stroke={COR_GRADE} vertical={false} />
            <XAxis dataKey="rotulo" tick={{ fontSize: 12, fill: COR_EIXO }} tickLine={false} axisLine={{ stroke: COR_GRADE }} />
            <YAxis tickFormatter={f.eixo} tick={{ fontSize: 12, fill: COR_EIXO }} tickLine={false} axisLine={false} width={f.ocultar ? 8 : 76} />
            <Tooltip formatter={(v) => [f.dica(v), nomeValor]} />
            {referencia && (
              <ReferenceLine y={referencia.valor} stroke={COR_EIXO} label={{ value: referencia.rotulo, position: 'insideTopLeft', fontSize: 12, fill: COR_EIXO }} />
            )}
            <Line
              type="monotone"
              dataKey="valor"
              name={nomeValor}
              stroke={cor}
              strokeWidth={2}
              strokeDasharray={projecao ? '6 4' : undefined}
              dot={{ r: 4, strokeWidth: 2, fill: '#ffffff' }}
              activeDot={{ r: 5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </MolduraGrafico>
  )
}

export interface PontoDuplo {
  rotulo: string
  a: number
  b: number
}

/** Duas séries por período em barras agrupadas (ex.: receitas × despesas). */
export function GraficoBarrasDuplas({
  titulo,
  subtitulo,
  dados,
  nomes,
}: {
  titulo: string
  subtitulo: string
  dados: PontoDuplo[]
  nomes: [string, string]
}) {
  const f = useFormatoValor()
  const tabela = (
    <div className="tabela-rolagem">
      <table className="tabela">
        <thead>
          <tr>
            <th>Período</th>
            <th className="num">{nomes[0]}</th>
            <th className="num">{nomes[1]}</th>
          </tr>
        </thead>
        <tbody>
          {dados.map((d) => (
            <tr key={d.rotulo}>
              <td>{d.rotulo}</td>
              <td className="num">{formatarMoeda(d.a, { ocultar: f.ocultar })}</td>
              <td className="num">{formatarMoeda(d.b, { ocultar: f.ocultar })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  return (
    <MolduraGrafico titulo={titulo} subtitulo={subtitulo} tabela={tabela}>
      <div className="grafico" role="img" aria-label={`${titulo}. ${subtitulo}. Valores na tabela abaixo.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dados} margin={{ top: 8, right: 12, bottom: 4, left: 4 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid stroke={COR_GRADE} vertical={false} />
            <XAxis dataKey="rotulo" tick={{ fontSize: 12, fill: COR_EIXO }} tickLine={false} axisLine={{ stroke: COR_GRADE }} />
            <YAxis tickFormatter={f.eixo} tick={{ fontSize: 12, fill: COR_EIXO }} tickLine={false} axisLine={false} width={f.ocultar ? 8 : 76} />
            <Tooltip formatter={(v, nome) => [f.dica(v), nome]} cursor={{ fill: 'rgba(11,11,11,0.04)' }} />
            {/* Texto da legenda na cor do texto (a cor da série fica no quadrado): a cor da série como texto não passa de 4,5:1. */}
            <Legend iconType="square" itemSorter="dataKey" wrapperStyle={{ fontSize: 13 }} formatter={(valor) => <span className="legenda-texto">{valor}</span>} />
            <Bar dataKey="a" name={nomes[0]} fill={COR_SERIE_1} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="b" name={nomes[1]} fill={COR_SERIE_2} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </MolduraGrafico>
  )
}

/**
 * Parte do todo: barras horizontais ranqueadas, uma só cor, maior primeiro.
 * Em HTML: o valor e a participação ficam escritos ao lado (dispensa tabela separada).
 */
export function BarrasRanqueadas({
  itens,
  vazio = 'Sem valores para distribuir.',
}: {
  itens: { rotulo: string; valor: number }[]
  vazio?: string
}) {
  const { ocultarValores } = usePreferencias()
  const positivos = itens.filter((i) => i.valor > 0).sort((a, b) => b.valor - a.valor)
  const total = positivos.reduce((s, i) => s + i.valor, 0)
  if (!positivos.length || total <= 0) return <p className="pequeno suave">{vazio}</p>
  const maior = positivos[0].valor
  return (
    <ul className="barras-ranqueadas">
      {positivos.map((i) => (
        <li key={i.rotulo}>
          <span className="rotulo-barra quebra">{i.rotulo}</span>
          <span className="trilho" aria-hidden="true">
            <span style={{ width: `${(i.valor / maior) * 100}%`, background: COR_SERIE_1 }} />
          </span>
          <span className="valor-barra num">
            {formatarMoeda(i.valor, { ocultar: ocultarValores })}{' '}
            <span className="suave">({((i.valor / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
