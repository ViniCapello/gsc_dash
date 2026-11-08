import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Estado {
  erro: Error | null
}

/**
 * Se uma tela falhar (por exemplo, por um registro importado inconsistente), mostra uma mensagem
 * em vez de deixar a página em branco. Navegação e dados continuam disponíveis.
 */
export class ProtecaoErro extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { erro: null }

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro }
  }

  componentDidCatch(erro: Error, info: ErrorInfo): void {
    console.error('Erro ao exibir a tela', erro, info.componentStack)
  }

  render(): ReactNode {
    if (!this.state.erro) return this.props.children
    return (
      <div className="aviso negativo" role="alert">
        <strong>Não foi possível exibir esta tela.</strong> Algum registro pode estar inconsistente ({this.state.erro.message}). Os dados continuam salvos:
        use o menu para ir a outra tela, corrija o cadastro ou restaure um backup em “Importação e backup”.
      </div>
    )
  }
}
