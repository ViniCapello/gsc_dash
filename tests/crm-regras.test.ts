import { describe, expect, it } from 'vitest'
import { tarefaVencida, proximaAcao, ordenarPorPrazo, ultimoContato, situacaoContato, proximaReuniao, sobreposicoes, validarIntervalo, itensDaAgenda, mapaConflitos, normalizarTelefone, normalizarEmail, sugerirDuplicatas, montarLinhaTempo, previsualizarModelo, aplicacoesRecentes, resumoMeuDia } from '../src/crm'
import { MODELOS_TAREFA_PADRAO } from '../src/domain/seed'
import { agora, banco, cliente, evento, interacao, tarefa, registro } from './crm-fixtures'

describe('tarefas', () => {
  it('vence somente depois do fim do dia local', () => {
    expect(tarefaVencida(tarefa(), '2027-03-15T23:59:59.999-03:00')).toBe(false)
    expect(tarefaVencida(tarefa(), '2027-03-16T00:00:00-03:00')).toBe(true)
  })
  it('vence imediatamente depois do instante, inclusive aguardando cliente', () => {
    const t = tarefa({ prazo: { tipo: 'instante', instante: agora }, status: 'aguardando_cliente' })
    expect(tarefaVencida(t, agora)).toBe(false)
    expect(tarefaVencida(t, '2027-03-15T12:00:00.001-03:00')).toBe(true)
  })
  it.each(['concluida', 'cancelada'] as const)('%s nunca vence nem vira proxima acao', status => {
    const db = banco(); db.tarefas = [tarefa({ status, prazo: { tipo: 'data', data: '2027-01-01' } })]
    expect(tarefaVencida(db.tarefas[0], agora)).toBe(false)
    expect(proximaAcao(db, 'c1', agora)).toEqual({ tarefa: null, vencida: false, semData: [] })
  })
  it('ordena prazo, prioridade, criacao e id sem alterar entrada; separa semData', () => {
    const db = banco()
    const entrada = [tarefa({ id: 'z', prioridade: 'baixa' }), tarefa({ id: 'b', prioridade: 'alta' }), tarefa({ id: 'a', prioridade: 'alta' }), tarefa({ id: 'antiga', prioridade: 'alta', criadoEm: '2026-12-01T09:00:00-03:00' }), tarefa({ id: 'media' }), tarefa({ id: 'antes', prioridade: 'baixa', prazo: { tipo: 'data', data: '2027-03-14' } }), tarefa({ id: 'sem', prazo: null })]
    db.tarefas = entrada
    expect(ordenarPorPrazo(entrada).map(t => t.id)).toEqual(['antes', 'antiga', 'a', 'b', 'media', 'z', 'sem'])
    expect(entrada[0].id).toBe('z')
    expect(proximaAcao(db, 'c1', agora).tarefa?.id).toBe('antes')
    expect(proximaAcao(db, 'c1', agora).semData.map(t => t.id)).toEqual(['sem'])
  })
})

describe('relacionamento', () => {
  it('ignora notas, tarefas, contatos futuros e reunioes sem realizacao', () => {
    const db = banco(); db.clientes = [cliente()]; db.tarefas = [tarefa()]
    db.interacoes = [interacao(), interacao({ id: 'nota', tipo: 'nota_interna', ocorridoEm: agora }), interacao({ id: 'futuro', ocorridoEm: '2027-03-16T10:00:00-03:00' })]
    db.eventos = ['cancelada', 'nao_realizada', 'agendada'].map((status, i) => evento({ id: `e${i}`, status: status as 'cancelada' | 'nao_realizada' | 'agendada' }))
    db.eventos.push(evento({ id: 'realizada-futura', status: 'realizada' }), evento({ id: 'interno-realizado', status: 'realizada', tipo: 'compromisso_interno', inicio: '2027-03-14T10:00:00-03:00' }))
    expect(ultimoContato(db, 'c1', agora).em).toBe('2027-03-01T10:00:00-03:00')
    expect(situacaoContato(db, db.clientes[0], agora)).toMatchObject({ estado: 'atrasado', diasDesdeContato: 14, diasAtraso: 7 })
    db.eventos.push(evento({ id: 'real', status: 'realizada', inicio: '2027-03-14T10:00:00-03:00' }))
    expect(ultimoContato(db, 'c1', agora).origem?.tipo).toBe('reuniao')
  })
  it('nao inventa data para cadastro sem contato', () => {
    expect(situacaoContato(banco(), cliente(), agora)).toMatchObject({ estado: 'sem_contato_registrado', ultimo: { em: null }, diasAtraso: null, diasDesdeContato: null })
  })
  it('proxima reuniao exige futura agendada e tipo reuniao', () => {
    const db = banco(); const correta = evento({ id: 'correta', inicio: '2027-03-16T10:00:00-03:00' })
    db.eventos = [evento({ id: 'cancel', status: 'cancelada' }), evento({ id: 'real', status: 'realizada' }), evento({ id: 'interno', tipo: 'compromisso_interno' }), evento({ id: 'passado', inicio: '2027-03-14T10:00:00-03:00' }), correta]
    expect(proximaReuniao(db, 'c1', agora)?.id).toBe('correta')
  })
})

describe('agenda', () => {
  it('conflita somente com outro evento bloqueante do mesmo responsavel', () => {
    const db = banco(); const alvo = evento()
    db.eventos = [alvo, evento({ id: 'sim' }), evento({ id: 'outro', responsavelId: 'r2' }), evento({ id: 'livre', bloqueiaAgenda: false }), evento({ id: 'cancel', status: 'cancelada' }), evento({ id: 'real', status: 'realizada' }), evento({ id: 'nao', status: 'nao_realizada' }), evento({ id: 'toca', inicio: alvo.fim, fim: '2027-03-15T15:00:00-03:00' })]
    expect(sobreposicoes(db, alvo).map(e => e.id)).toEqual(['sim'])
    expect(sobreposicoes(db, { ...alvo, bloqueiaAgenda: false })).toEqual([])
    expect(mapaConflitos(db).get('e1')).toEqual(['sim'])
    expect(mapaConflitos(db).get('sim')).toEqual(['e1'])
  })
  it('rejeita intervalo nulo ou invertido', () => {
    expect(validarIntervalo(agora, agora)).not.toBeNull()
    expect(validarIntervalo(agora, '2027-03-15T11:00:00-03:00')).not.toBeNull()
    expect(validarIntervalo(agora, '2027-03-15T13:00:00-03:00')).toBeNull()
  })
  it('tarefas aparecem como itens distintos na data do prazo; cancelados sao opcionais', () => {
    const db = banco(); db.tarefas = [tarefa(), tarefa({ id: 'horario', prazo: { tipo: 'instante', instante: agora } })]; db.eventos = [evento(), evento({ id: 'cancel', status: 'cancelada' })]
    const itens = itensDaAgenda(db, '2027-03-15', '2027-03-15')
    expect(itens.filter(i => i.tipo === 'tarefa').map(i => [i.id, i.data])).toEqual([['horario', '2027-03-15'], ['t1', '2027-03-15']])
    expect(itens.map(i => i.id)).not.toContain('cancel')
    expect(itensDaAgenda(db, '2027-03-15', '2027-03-15', { incluirCancelados: true }).map(i => i.id)).toContain('cancel')
  })
})

describe('duplicatas e linha do tempo', () => {
  it('normaliza telefone brasileiro e email', () => {
    expect(['+55 (11) 98888-7777', '11988887777', '011988887777'].map(normalizarTelefone)).toEqual(Array(3).fill('11988887777'))
    expect(normalizarEmail('  ANA@Exemplo.COM ')).toBe('ana@exemplo.com')
  })
  it('sugere sem incluir o proprio cadastro nem modificar a base', () => {
    const db = banco(); db.clientes = [cliente({ telefone: '11988887777' }), cliente({ id: 'c2', telefone: '+55 (11) 98888-7777' })]
    const antes = structuredClone(db)
    expect(sugerirDuplicatas(db, { id: 'c1', telefone: '011988887777', email: null }).map(s => s.cliente.id)).toEqual(['c2'])
    expect(db).toEqual(antes)
  })
  it('separa classes, isola cliente e consolida familia apenas explicitamente', () => {
    const db = banco(); db.clientes = [cliente(), cliente({ id: 'c2' })]
    db.interacoes = [interacao(), interacao({ id: 'nota', tipo: 'nota_interna', canal: null }), interacao({ id: 'outro', clienteId: 'c2' })]; db.tarefas = [tarefa()]
    db.eventos = [evento({ status: 'realizada', interacaoId: 'i1' })]
    const linha = montarLinhaTempo(db, { clienteIds: ['c1'] })
    expect(linha.map(i => i.classe).sort()).toEqual(['contato', 'nota', 'planejado'])
    expect(linha.every(i => i.clienteId === 'c1')).toBe(true)
    expect(linha.some(i => i.origem === 'evento')).toBe(false)
    expect(montarLinhaTempo(db, { clienteIds: ['c1', 'c2'] }).map(i => i.id)).toContain('outro')
    expect(montarLinhaTempo(db, { clienteIds: ['c1'], de: '2027-03-01', ate: '2027-03-01', canal: 'whatsapp', busca: 'DESPESAS' }).map(i => i.id)).toEqual(['i1'])
    expect(montarLinhaTempo(db, { clienteIds: ['c1'], de: '2027-03-02', canal: 'whatsapp' })).toEqual([])
    expect(montarLinhaTempo(db, { clienteIds: ['c1'], canal: 'email' })).toEqual([])
    expect(montarLinhaTempo(db, { clienteIds: ['c1'], busca: 'inexistente' })).toEqual([])
  })
})

describe('modelos e meu dia', () => {
  it('calcula prazos a partir de hoje e busca aplicacao pelo par modelo/cliente', () => {
    const modelo = MODELOS_TAREFA_PADRAO[0]
    expect(previsualizarModelo(modelo, '2027-03-15', 'r1').map(i => i.prazo)).toEqual(['2027-03-16', '2027-03-17', '2027-03-18'])
    const db = banco(); db.aplicacoesModelo = [{ ...registro, id: 'a1', modeloId: modelo.id, clienteId: 'c1', aplicadoEm: agora, aplicadoPorId: 'r1', tarefaIds: [] }, { ...registro, id: 'outro', modeloId: 'outro', clienteId: 'c1', aplicadoEm: agora, aplicadoPorId: 'r1', tarefaIds: [] }, { ...registro, id: 'antigo', modeloId: modelo.id, clienteId: 'c1', aplicadoEm: '2027-01-01T10:00:00-03:00', aplicadoPorId: 'r1', tarefaIds: [] }]
    expect(aplicacoesRecentes(db, modelo.id, 'c1', agora).map(a => a.id)).toEqual(['a1'])
    expect(aplicacoesRecentes(db, modelo.id, 'c2', agora)).toEqual([])
  })
  it('separa vencidas, hoje, retornos e semContato por responsavel ou equipe', () => {
    const db = banco(); db.clientes = [cliente(), cliente({ id: 'c2', responsavelId: 'r2' })]
    db.interacoes = [interacao()]
    db.tarefas = [tarefa({ id: 'vencida', prazo: { tipo: 'data', data: '2027-03-14' } }), tarefa({ id: 'hoje', tipo: 'outro' }), tarefa({ id: 'retorno', prazo: { tipo: 'data', data: '2027-03-17' } }), tarefa({ id: 'equipe', responsavelId: 'r2' })]
    const resumo = resumoMeuDia(db, agora, 'r1')
    expect(resumo.vencidas.map(t => t.id)).toEqual(['vencida'])
    expect(resumo.hoje.map(t => t.id)).toEqual(['hoje'])
    expect(resumo.retornos.map(t => t.id)).toEqual(['retorno'])
    expect(resumo.semContato.map(i => i.cliente.id)).toEqual(['c1'])
    expect(resumo.semContato[0].situacao).toMatchObject({ estado: 'atrasado', diasAtraso: 7 })
    expect(resumoMeuDia(db, agora, null).hoje.map(t => t.id)).toContain('equipe')
    expect(resumoMeuDia(db, agora, null).semContato).toHaveLength(2)
  })
})
