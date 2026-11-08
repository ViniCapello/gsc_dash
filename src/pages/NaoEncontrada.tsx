import { CabecalhoPagina, Vazio } from '../ui/componentes'
import { Link } from '../ui/rotas'

export default function NaoEncontrada() {
  return (
    <>
      <CabecalhoPagina titulo="Página não encontrada" />
      <Vazio titulo="Esta página não existe." acao={<Link para="/" className="botao">Ir para Meu dia</Link>}>
        Confira o endereço ou use o menu lateral.
      </Vazio>
    </>
  )
}
