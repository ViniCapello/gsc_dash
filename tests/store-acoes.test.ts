import { expect, it } from 'vitest'
import { editarCliente, arquivarCliente, registrarInteracao, editarInteracao, mudarStatusTarefa, editarTarefa, editarEvento, registrarReuniaoRealizada, moverOportunidade, aplicarModelo, salvarRegistro } from '../src/store/acoes'
import { tarefasAbertasDoCliente, previsualizarModelo } from '../src/crm'
import { criarBancoDemonstracao, MODELOS_TAREFA_PADRAO } from '../src/domain/seed'
import { NOMES_COLECOES } from '../src/domain/types'
import { agora, banco, cliente, ctx, evento, interacao, tarefa, registro } from './crm-fixtures'

it('converter potencial para ativo preserva id e vinculos e acrescenta historico', () => {
  const db = banco(); db.clientes = [cliente()]; db.tarefas = [tarefa()]; db.interacoes = [interacao()]
  const antes = structuredClone(db)
  const resultado = editarCliente(db, 'c1', { status: 'ativo' }, ctx)
  expect(resultado.clientes[0]).toMatchObject({ id: 'c1', status: 'ativo', historicoStatus: [{ em: agora, autorId: 'r1', de: 'potencial', para: 'ativo' }] })
  expect(resultado.tarefas).toEqual(db.tarefas)
  expect(resultado.interacoes).toEqual(db.interacoes)
  expect(db).toEqual(antes)
})

it('arquivar cliente conserva todas as colecoes e registros vinculados', () => {
  const db = criarBancoDemonstracao({ hoje: '2027-03-15', agora })
  const resultado = arquivarCliente(db, 'cli_01', true, ctx)
  expect(resultado.clientes.find(c => c.id === 'cli_01')).toMatchObject({ arquivado: true, arquivadoEm: agora })
  for (const colecao of NOMES_COLECOES) {
    expect(resultado[colecao]).toHaveLength(db[colecao].length)
    if (colecao !== 'clientes') expect(resultado[colecao]).toEqual(db[colecao])
  }
})

it('registrarInteracao usa agora para registro e preserva a data efetiva', () => {
  const dados = { ...interacao(), origemRegistro: 'digitado' as const }; const resultado = registrarInteracao(banco(), dados, ctx)
  expect(resultado.db.interacoes[0]).toMatchObject({ id: resultado.id, registradoEm: agora, ocorridoEm: dados.ocorridoEm, registradoPorId: 'r1' })
})

it('editarInteracao conserva id/cliente e acrescenta autor, data e campos alterados', () => {
  const db = banco(); db.interacoes = [interacao({ historicoEdicoes: [{ em: registro.criadoEm, autorId: 'r2', campos: ['resumo'] }] })]
  const resultado = editarInteracao(db, 'i1', { assunto: 'Plano', resumo: 'Novo resumo' }, ctx)
  expect(resultado.interacoes[0]).toMatchObject({ id: 'i1', clienteId: 'c1', assunto: 'Plano' })
  expect(resultado.interacoes[0].historicoEdicoes).toEqual([...db.interacoes[0].historicoEdicoes, { em: agora, autorId: 'r1', campos: ['assunto', 'resumo'] }])
  expect(db.interacoes[0].assunto).toBe('Orcamento')
})

it('concluir tarefa registra data e historico e remove das abertas', () => {
  const db = banco(); db.tarefas = [tarefa()]
  const resultado = mudarStatusTarefa(db, 't1', 'concluida', ctx)
  expect(resultado.tarefas[0]).toMatchObject({ concluidaEm: agora, status: 'concluida' })
  expect(resultado.tarefas[0].historico.at(-1)).toEqual({ em: agora, autorId: 'r1', acao: 'status', de: 'pendente', para: 'concluida' })
  expect(tarefasAbertasDoCliente(resultado, 'c1')).toEqual([])
})

it('editar prazo registra reagendada sem duplicar tarefa', () => {
  const db = banco(); db.tarefas = [tarefa()]
  const resultado = editarTarefa(db, 't1', { prazo: { tipo: 'data', data: '2027-03-20' } }, ctx)
  expect(resultado.tarefas).toHaveLength(1)
  expect(resultado.tarefas[0].historico.at(-1)).toEqual({ em: agora, autorId: 'r1', acao: 'reagendada', de: '2027-03-15', para: '2027-03-20' })
})

it('reagendar ocorrencia conserva o mesmo evento e marca excecao de serie', () => {
  const db = banco(); db.eventos = [evento({ serieId: 's1', ocorrenciaChave: '2027-03' })]
  const inicio = '2027-03-17T10:00:00-03:00'
  const resultado = editarEvento(db, 'e1', { inicio, fim: '2027-03-17T11:00:00-03:00' }, ctx)
  expect(resultado.eventos).toHaveLength(1)
  expect(resultado.eventos[0]).toMatchObject({ id: 'e1', status: 'agendada', inicio, excecaoSerie: true })
  expect(resultado.eventos[0].historico.at(-1)).toEqual({ em: agora, autorId: 'r1', acao: 'reagendado', de: db.eventos[0].inicio, para: inicio })
})

it('realizar reuniao cria resumo vinculado com ocorridoEm igual ao inicio', () => {
  const db = banco(); db.eventos = [evento({ inicio: '2027-03-14T10:00:00-03:00', fim: '2027-03-14T11:00:00-03:00' })]
  const resultado = registrarReuniaoRealizada(db, 'e1', { assunto: 'Plano', resumo: 'Revisamos as despesas', participantes: ['Cliente'], decisoes: null, proximoPasso: null, canal: 'online' }, ctx)
  expect(resultado.db.eventos[0]).toMatchObject({ id: 'e1', status: 'realizada', interacaoId: resultado.interacaoId })
  expect(resultado.db.interacoes).toHaveLength(1)
  expect(resultado.db.interacoes[0]).toMatchObject({ id: resultado.interacaoId, clienteId: 'c1', eventoId: 'e1', ocorridoEm: db.eventos[0].inicio, registradoEm: agora, vinculo: { tipo: 'reuniao', id: 'e1' } })
})

it('mover oportunidade nao altera financas nem cria clientes', () => {
  const db = criarBancoDemonstracao({ hoje: '2027-03-15', agora })
  const resultado = moverOportunidade(db, db.oportunidades[0].id, 'ganho', ctx)
  expect(resultado.oportunidades[0].etapa).toBe('ganho')
  for (const colecao of NOMES_COLECOES) if (colecao !== 'oportunidades') expect(resultado[colecao]).toEqual(db[colecao])
})

it('aplicarModelo cria somente selecionadas e guarda seus ids na aplicacao', () => {
  const modelo = MODELOS_TAREFA_PADRAO[0]; const itens = previsualizarModelo(modelo, '2027-03-15', 'r1')
  itens[1].incluir = false
  const resultado = aplicarModelo(banco(), { modeloId: modelo.id, clienteId: 'c1', itens }, ctx)
  expect(resultado.db.tarefas.map(t => t.titulo)).toEqual([itens[0].titulo, itens[2].titulo])
  expect(resultado.db.aplicacoesModelo).toHaveLength(1)
  expect(resultado.db.aplicacoesModelo[0]).toMatchObject({ modeloId: modelo.id, clienteId: 'c1', aplicadoEm: agora, tarefaIds: resultado.tarefaIds })
  expect(resultado.db.tarefas.map(t => t.id)).toEqual(resultado.tarefaIds)
  expect(resultado.db.tarefas.every(t => t.aplicacaoModeloId === resultado.db.aplicacoesModelo[0].id)).toBe(true)
})

it('salvarRegistro insere e faz upsert preservando criadoEm original', () => {
  const db = salvarRegistro(banco(), 'clientes', cliente(), ctx)
  expect(db.clientes[0].criadoEm).toBe(agora)
  const seguinte = { agora: '2027-03-16T12:00:00-03:00', autorId: 'r1' }
  const resultado = salvarRegistro(db, 'clientes', { ...db.clientes[0], nome: 'Novo nome', criadoEm: seguinte.agora }, seguinte)
  expect(resultado.clientes).toHaveLength(1)
  expect(resultado.clientes[0]).toMatchObject({ id: 'c1', nome: 'Novo nome', criadoEm: agora, atualizadoEm: seguinte.agora })
})
