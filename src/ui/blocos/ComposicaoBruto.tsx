import type { ComposicaoPatrimonio } from '../../domain'
import { Cartao } from '../componentes'
import { BarrasRanqueadas } from '../graficos'

/** Partes do patrimônio bruto (sem dívidas, que são subtraídas e aparecem no indicador ao lado). */
export function ComposicaoBruto({ comp }: { comp: ComposicaoPatrimonio }) {
  return (
    <Cartao
      titulo="Composição do patrimônio bruto"
      nivel={3}
      subtitulo={
        comp.status === 'ok'
          ? 'Valores nas datas-base cadastradas. Dívidas ficam fora: são subtraídas no patrimônio líquido.'
          : 'Parcial: bens ou dívidas sem valor informado ficam fora dos totais. Dívidas são subtraídas no patrimônio líquido.'
      }
    >
      <BarrasRanqueadas
        itens={[
          { rotulo: 'Caixa', valor: comp.caixa },
          { rotulo: 'Investimentos', valor: comp.investimentos },
          { rotulo: 'Imóveis', valor: comp.imoveis },
          { rotulo: 'Outros bens', valor: comp.outrosBens },
        ]}
        vazio="Sem bens com valor informado."
      />
    </Cartao>
  )
}
