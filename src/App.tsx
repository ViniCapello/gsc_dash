import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type ComponentType, type ReactNode, type RefObject } from 'react'
import logoMetal from './assets/logo-gsc-metal.png'
import marcaBronze from './assets/marca-gsc-bronze.png'
import { resumoMeuDia } from './crm'
import { definirUsuarioAtual, useAgora, useDb, useEstadoStore, useStore } from './store'
import { Aviso } from './ui/componentes'
import { AvisoDesfazer } from './ui/blocos/Exclusao'
import { formatarDataHora } from './ui/formato'
import { Icone, type NomeIcone } from './ui/icones'
import { MenuMais } from './ui/MenuMais'
import { FormCliente } from './ui/formularios/FormCliente'
import { FormEvento } from './ui/formularios/FormEvento'
import { FormInteracao } from './ui/formularios/FormInteracao'
import { FormOportunidade } from './ui/formularios/FormOportunidade'
import { FormTarefa } from './ui/formularios/FormTarefa'
import { usePreferencias } from './ui/preferencias'
import { ProtecaoErro } from './ui/ProtecaoErro'
import { clientesAtivosNaLista } from './ui/consultas'
import { Link, navegar, useRota } from './ui/rotas'
import { ProvedorSecao, type DadosSecao } from './ui/secao'

// Cada tela é carregada sob demanda: os gráficos (Recharts) não pesam na abertura.
const VisaoGeral = lazy(() => import('./pages/VisaoGeral'))
const MeuDia = lazy(() => import('./pages/MeuDia'))
const Clientes = lazy(() => import('./pages/Clientes'))
const FichaCliente = lazy(() => import('./pages/ficha/FichaCliente'))
const Tarefas = lazy(() => import('./pages/Tarefas'))
const Agenda = lazy(() => import('./pages/Agenda'))
const Funil = lazy(() => import('./pages/Funil'))
const Planejamento = lazy(() => import('./pages/Planejamento'))
const Patrimonio = lazy(() => import('./pages/Patrimonio'))
const FinanceiroGsc = lazy(() => import('./pages/FinanceiroGsc'))
const Dados = lazy(() => import('./pages/Dados'))
const Impressao = lazy(() => import('./pages/Impressao'))
const NaoEncontrada = lazy(() => import('./pages/NaoEncontrada'))

interface Aba {
  caminho: string
  rotulo: string
  ativo: (seg: string[]) => boolean
}

/** Item do menu principal. Seções com abas reúnem telas irmãs (as URLs antigas continuam valendo). */
interface Secao extends Aba {
  icone: NomeIcone
  abas?: Aba[]
  contador?: { valor: number; alerta: boolean; descricao: string } | null
}

const ehInicio = (s: string[]) => s.length === 0 || s[0] === 'meu-dia'

/** O que o botão global "+ Novo" pode abrir: só formulários que já existem. */
type Novo = 'tarefa' | 'conversa' | 'compromisso' | 'oportunidade' | 'cliente'

function escolherPagina(caminho: string[]): { Pagina: ComponentType; titulo: string } {
  const [raiz, id] = caminho
  switch (raiz) {
    case undefined:
    case 'meu-dia':
      return { Pagina: MeuDia, titulo: 'Meu dia' }
    case 'visao-geral':
      return { Pagina: VisaoGeral, titulo: 'Visão geral' }
    case 'clientes':
      return id ? { Pagina: FichaCliente, titulo: 'Ficha do cliente' } : { Pagina: Clientes, titulo: 'Clientes' }
    case 'tarefas':
      return { Pagina: Tarefas, titulo: 'Tarefas' }
    case 'agenda':
      return { Pagina: Agenda, titulo: 'Agenda' }
    case 'funil':
      return { Pagina: Funil, titulo: 'Funil comercial' }
    case 'planejamento':
      return { Pagina: Planejamento, titulo: 'Planejamento' }
    case 'patrimonio':
      return { Pagina: Patrimonio, titulo: 'Patrimônio acompanhado' }
    case 'financeiro':
      return { Pagina: FinanceiroGsc, titulo: 'Financeiro da GSC' }
    case 'dados':
      return { Pagina: Dados, titulo: 'Dados e backup' }
    case 'impressao':
      return { Pagina: Impressao, titulo: 'Resumo para impressão' }
    default:
      return { Pagina: NaoEncontrada, titulo: 'Página não encontrada' }
  }
}

export default function App() {
  const rota = useRota()
  const db = useDb()
  const estado = useEstadoStore()
  const store = useStore()
  const agora = useAgora()
  const { ocultarValores, alternarOcultarValores } = usePreferencias()
  const [menuAberto, setMenuAberto] = useState(false)
  const buscaRef = useRef<HTMLInputElement>(null)
  const [novo, setNovo] = useState<Novo | null>(null)
  // Dentro de uma ficha, o "+ Novo" já vem com o cliente preenchido.
  const clienteAtual = rota.caminho[0] === 'clientes' && rota.caminho[1] ? rota.caminho[1] : null
  const { Pagina, titulo } = escolherPagina(rota.caminho)

  useEffect(() => {
    setMenuAberto(false)
    document.title = `${titulo} | GSC (demonstração)`
  }, [rota.bruto, titulo])

  // Ctrl+K (ou Cmd+K) leva à busca de cliente de qualquer tela.
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault()
        buscaRef.current?.focus()
        buscaRef.current?.select()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [])

  const contadorDia = useMemo(() => {
    const dia = resumoMeuDia(db, agora, db.config.usuarioAtualId)
    const total = dia.vencidas.length + dia.hoje.length
    return total ? { valor: total, alerta: dia.vencidas.length > 0, descricao: `${dia.vencidas.length} vencidas e ${dia.hoje.length} para hoje, suas` } : null
  }, [db, agora])

  const secoes: Secao[] = [
    {
      caminho: '/meu-dia',
      rotulo: 'Meu dia',
      icone: 'dia',
      ativo: (s) => ehInicio(s) || s[0] === 'tarefas' || s[0] === 'agenda',
      contador: contadorDia,
      abas: [
        { caminho: '/meu-dia', rotulo: 'Hoje', ativo: ehInicio },
        { caminho: '/tarefas', rotulo: 'Tarefas', ativo: (s) => s[0] === 'tarefas' },
        { caminho: '/agenda', rotulo: 'Agenda', ativo: (s) => s[0] === 'agenda' },
      ],
    },
    { caminho: '/clientes', rotulo: 'Clientes', icone: 'clientes', ativo: (s) => s[0] === 'clientes' },
    { caminho: '/funil', rotulo: 'Funil', icone: 'funil', ativo: (s) => s[0] === 'funil' },
    {
      caminho: '/visao-geral',
      rotulo: 'Carteira',
      icone: 'carteira',
      ativo: (s) => s[0] === 'visao-geral' || s[0] === 'planejamento' || s[0] === 'patrimonio',
      abas: [
        { caminho: '/visao-geral', rotulo: 'Visão geral', ativo: (s) => s[0] === 'visao-geral' },
        { caminho: '/planejamento', rotulo: 'Planejamento', ativo: (s) => s[0] === 'planejamento' },
        { caminho: '/patrimonio', rotulo: 'Patrimônio', ativo: (s) => s[0] === 'patrimonio' },
      ],
    },
    { caminho: '/financeiro', rotulo: 'Financeiro da GSC', icone: 'financeiro', ativo: (s) => s[0] === 'financeiro' },
  ]
  const secaoAtual = secoes.find((s) => s.ativo(rota.caminho)) ?? null
  const abaAtual = secaoAtual?.abas?.find((a) => a.ativo(rota.caminho)) ?? null
  const dadosSecao: DadosSecao | null = secaoAtual?.abas
    ? { rotulo: secaoAtual.rotulo, abas: secaoAtual.abas.map((a) => ({ caminho: a.caminho, rotulo: a.rotulo, ativa: a.ativo(rota.caminho) })) }
    : null

  // Trilha do topo: seção › aba, ou Clientes › nome na ficha.
  let trilha: ReactNode = <b>{titulo}</b>
  if (rota.caminho[0] === 'clientes' && rota.caminho[1]) {
    const nome = db.clientes.find((c) => c.id === rota.caminho[1])?.nome ?? 'Ficha do cliente'
    trilha = (
      <>
        <Link para="/clientes">Clientes</Link>
        <span aria-hidden="true"> / </span>
        <b>{nome}</b>
      </>
    )
  } else if (secaoAtual && abaAtual) {
    trilha = (
      <>
        <span>{secaoAtual.rotulo}</span>
        <span aria-hidden="true"> / </span>
        <b>{abaAtual.rotulo}</b>
      </>
    )
  } else if (secaoAtual) {
    trilha = <b>{secaoAtual.rotulo}</b>
  }

  return (
    <div className="app">
      <a className="pular-conteudo" href="#conteudo-principal" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo-principal')?.focus() }}>
        Pular para o conteúdo
      </a>
      <aside id="lateral" className={`lateral ${menuAberto ? 'aberta' : ''}`} aria-label="Navegação principal">
        <div className="marca">
          <img src={logoMetal} alt="GSC Consultoria de Investimentos" width={360} height={298} />
        </div>
        <div className="busca-lateral">
          <IrParaCliente />
        </div>
        <nav aria-label="Seções">
          {secoes.map((s) => (
            <Link key={s.caminho} para={s.caminho} aria-current={s.ativo(rota.caminho) ? 'page' : undefined}>
              <Icone nome={s.icone} />
              <span className="rotulo-nav">{s.rotulo}</span>
              {s.contador && (
                <span className={`contador ${s.contador.alerta ? 'alerta' : ''}`} title={s.contador.descricao}>
                  {s.contador.valor}
                  <span className="visualmente-oculto"> ({s.contador.descricao})</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="rodape-lateral">
          <Link para="/dados" className="link-dados" aria-current={rota.caminho[0] === 'dados' ? 'page' : undefined}>
            <Icone nome="dados" />
            <span className="rotulo-nav">Dados e backup</span>
          </Link>
          <label className="atuando">
            <span>Atuando como</span>
            <select
              value={db.config.usuarioAtualId}
              onChange={(e) => store.executar((base) => definirUsuarioAtual(base, e.target.value))}
            >
              {db.responsaveis.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </label>
          <p className="status-lateral">
            <span className="selo-demo">Demonstração · dados fictícios</span>
            <span title="Última alteração gravada neste navegador">Salvo neste navegador em {formatarDataHora(db.atualizadoEm)}. Sem sincronização: faça backup em Dados e backup.</span>
          </p>
        </div>
      </aside>
      <div className="conteudo">
        <header className="topo">
          <button type="button" className="botao fantasma botao-menu" aria-expanded={menuAberto} aria-controls="lateral" onClick={() => setMenuAberto((v) => !v)}>
            <Icone nome="menu" />
            <span className="visualmente-oculto">Menu</span>
          </button>
          <img className="marca-topo" src={marcaBronze} alt="GSC" width={101} height={64} />
          <div className="trilha">{trilha}</div>
          <span className="espaco" />
          <div className="busca-topo">
            <IrParaCliente campoRef={buscaRef} atalho />
          </div>
          <MenuMais
            aria-label="Novo registro"
            icone="mais"
            texto="Novo"
            variante="secundario"
            className="botao-novo"
            itens={[
              { rotulo: 'Tarefa', aoAcionar: () => setNovo('tarefa') },
              { rotulo: 'Conversa com cliente', aoAcionar: () => setNovo('conversa') },
              { rotulo: 'Compromisso na agenda', aoAcionar: () => setNovo('compromisso') },
              { rotulo: 'Oportunidade no funil', aoAcionar: () => setNovo('oportunidade') },
              { rotulo: 'Cadastro de cliente', aoAcionar: () => setNovo('cliente') },
            ]}
          />
          <button
            type="button"
            className="botao botao-apresentacao"
            aria-pressed={ocultarValores}
            title={ocultarValores ? 'Valores ocultos: clique para mostrar' : 'Ocultar valores para mostrar a tela ao cliente'}
            onClick={alternarOcultarValores}
          >
            <Icone nome={ocultarValores ? 'olho-riscado' : 'olho'} />
            <span className="rotulo-apresentacao">{ocultarValores ? 'Valores ocultos' : 'Modo apresentação'}</span>
          </button>
        </header>
        <main className="pagina" id="conteudo-principal" tabIndex={-1} data-secao={rota.caminho[0] === 'dados' ? 'dados' : (secaoAtual?.icone ?? 'outra')}>
          {/* As abas da seção (Hoje · Tarefas · Agenda etc.) são desenhadas pelo CabecalhoPagina, logo abaixo do título. */}
          {estado.aviso && (
            <Aviso tom="info">
              {estado.aviso}{' '}
              <button type="button" className="botao mini" onClick={() => store.dispensarAviso()}>
                Entendi
              </button>
            </Aviso>
          )}
          {estado.erroGravacao && <Aviso tom="negativo">{estado.erroGravacao}</Aviso>}
          {/* Chave pelo caminho (sem os parâmetros): filtros e abas não remontam a tela. */}
          <ProtecaoErro key={rota.caminho.join('/')}>
            <Suspense fallback={<p className="suave" role="status">Carregando…</p>}>
              <ProvedorSecao secao={dadosSecao}>
                <Pagina />
              </ProvedorSecao>
            </Suspense>
          </ProtecaoErro>
        </main>
      </div>
      <AvisoDesfazer />
      <FormTarefa aberto={novo === 'tarefa'} aoFechar={() => setNovo(null)} clienteId={clienteAtual} />
      <FormInteracao aberto={novo === 'conversa'} aoFechar={() => setNovo(null)} clienteId={clienteAtual} />
      <FormEvento aberto={novo === 'compromisso'} aoFechar={() => setNovo(null)} clienteId={clienteAtual} />
      <FormOportunidade aberto={novo === 'oportunidade'} aoFechar={() => setNovo(null)} clienteId={clienteAtual} />
      <FormCliente aberto={novo === 'cliente'} aoFechar={() => setNovo(null)} aoSalvar={(id) => navegar(`/clientes/${id}`)} />
    </div>
  )
}

/** Busca por nome em qualquer tela; escolher um nome da lista abre a ficha. */
function IrParaCliente({ campoRef, atalho = false }: { campoRef?: RefObject<HTMLInputElement | null>; atalho?: boolean }) {
  const db = useDb()
  const idLista = useId()
  const [texto, setTexto] = useState('')
  const clientes = clientesAtivosNaLista(db)
  function ir(valor: string) {
    const alvo = clientes.find((c) => c.nome === valor)
    if (!alvo) return setTexto(valor)
    setTexto('')
    navegar(`/clientes/${alvo.id}`)
  }
  return (
    <>
      <input
        ref={campoRef}
        className="entrada ir-cliente"
        type="search"
        list={idLista}
        placeholder={atalho ? 'Buscar cliente (Ctrl+K)' : 'Buscar cliente'}
        aria-label="Buscar cliente pelo nome"
        aria-keyshortcuts={atalho ? 'Control+K' : undefined}
        value={texto}
        onChange={(e) => {
          // Escolha na lista chega sem inputType (ou como substituição); digitação não navega sozinha ("Ana" × "Ana Paula").
          const tipo = (e.nativeEvent as InputEvent).inputType
          if (!tipo || tipo === 'insertReplacementText') ir(e.target.value)
          else setTexto(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') ir(texto)
        }}
      />
      <datalist id={idLista}>
        {clientes.map((c) => (
          <option key={c.id} value={c.nome} />
        ))}
      </datalist>
    </>
  )
}
