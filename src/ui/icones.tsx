// Ícones de traço desenhados para o painel (24×24, cor do texto). Sem pacote externo:
// são poucos, e o traço único mantém a lateral e os botões coerentes.
const TRACOS_BASE = {
  visao: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  dia: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  clientes: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" />
      <path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18 14c2 .9 3.5 3.1 3.5 6" />
    </>
  ),
  tarefas: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8 12.3l2.8 2.8L16.2 9" />
    </>
  ),
  agenda: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  funil: <path d="M3.5 5h17l-6.5 7.5v6l-4 2v-8z" />,
  planejamento: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  patrimonio: (
    <>
      <path d="M3 9.5L12 4l9 5.5" />
      <path d="M5.5 10v7.5M10 10v7.5M14 10v7.5M18.5 10v7.5M3 20.5h18" />
    </>
  ),
  financeiro: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  dados: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
      <path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
    </>
  ),
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.3-4.3" />
    </>
  ),
  olho: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  olhoFechado: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 4l16 16" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r="0.4" fill="currentColor" />
    </>
  ),
  mais: (
    <>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  concluir: <circle cx="12" cy="12" r="8" />,
  concluido: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M8.5 12.2l2.4 2.4 4.6-5" />
    </>
  ),
  mais1: <path d="M12 5v14M5 12h14" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  'seta-esquerda': <path d="M15 5l-7 7 7 7" />,
  'seta-direita': <path d="M9 5l7 7-7 7" />,
  'seta-baixo': <path d="M5 9l7 7 7-7" />,
  check: <path d="M5 12l4.5 4.5L19 7" />,
  carteira: (
    <>
      <path d="M10 3.5a8.5 8.5 0 1 0 10.5 10.5H10z" />
      <path d="M14 3.5V10h6.5A8.5 8.5 0 0 0 14 3.5z" />
    </>
  ),
  engrenagem: (
    <>
      <path d="M9.5 3h5l.5 2.5 1.5.9 2.4-.8 2.5 4.3-1.9 1.7v1.8l1.9 1.7-2.5 4.3-2.4-.8-1.5.9-.5 2.5h-5L9 19.5l-1.5-.9-2.4.8-2.5-4.3 1.9-1.7v-1.8L2.6 9.9l2.5-4.3 2.4.8L9 5.5z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sair: <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M9 12h12M17 8l4 4-4 4" />,
} as const

const TRACOS = {
  ...TRACOS_BASE,
  mais: TRACOS_BASE.mais1,
  informacao: TRACOS_BASE.info,
  'tres-pontos': TRACOS_BASE.mais,
  'olho-riscado': TRACOS_BASE.olhoFechado,
  calendario: TRACOS_BASE.agenda,
} as const

export type NomeIcone = keyof typeof TRACOS

export function Icone({ nome, tamanho = 18, className, rotulo }: { nome: NomeIcone; tamanho?: number; className?: string; rotulo?: string }) {
  return (
    <svg
      className={`icone ${className ?? ''}`}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={rotulo ? undefined : true}
      aria-label={rotulo}
      role={rotulo ? 'img' : undefined}
      focusable="false"
    >
      {TRACOS[nome]}
    </svg>
  )
}
