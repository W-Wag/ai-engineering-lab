import type { Chamada, Preco, ResumoCustos, Tarefa } from "./tipos.js";

// Custos em USD, sem arredondamento: a apresentação cuida disso.

/** Custo de UMA chamada, em USD. */
export function custoChamada(chamada: Chamada, preco: Preco): number {
  // O preço é por milhão de tokens, e entrada e saída têm preços diferentes.
  const valorEntrada = chamada.tokensEntrada * (preco.entradaPorMilhao / 1_000_000)
  const valorSaida = chamada.tokensSaida * (preco.saidaPorMilhao / 1_000_000)

  return valorEntrada + valorSaida
}

/**
 * Custo acumulado de uma tarefa, em USD.
 *
 * Contrato: sem chamadas, devolve 0.
 */
export function custoTarefa(chamadas: readonly Chamada[], preco: Preco): number {
  let totalChamadas = 0;

  for (const chamada of chamadas) {
    totalChamadas += custoChamada(chamada, preco)
  }

  return totalChamadas
}

/**
 * Resumo de um modelo sobre todas as suas tentativas.
 *
 * Contrato:
 * - lista vazia: custoTotal 0, custoMedio null e taxaAprovacao null;
 * - nenhuma aprovada (lista não vazia): taxaAprovacao 0.
 */
export function resumirCustos(tarefas: readonly Tarefa[], preco: Preco): ResumoCustos {
  let custoTotal = 0
  let aprovadas = 0

  for (const tarefa of tarefas) {
    custoTotal += custoTarefa(tarefa.chamadas, preco)
    if (tarefa.aprovada) aprovadas++
  }

  // Sem tentativas, a média e a taxa não existem (0 / 0 daria NaN).
  if (tarefas.length === 0) {
    return {custoTotal: 0, custoMedio: null, taxaAprovacao: null}
  }

  const custoMedio = custoTotal / tarefas.length
  const taxaAprovacao = aprovadas / tarefas.length

  return {custoTotal, custoMedio, taxaAprovacao}
}

/**
 * Quanto custou, em USD, cada tarefa aprovada. Os gastos das reprovadas também
 * entram na conta.
 *
 * Contrato: lista vazia ou nenhuma aprovada devolve null (nunca Infinity, NaN
 * ou 0).
 */
export function custoPorAprovacao(tarefas: readonly Tarefa[], preco: Preco): number | null {
  // O total inclui as reprovadas: elas também foram pagas.
  const {custoTotal} = resumirCustos(tarefas, preco)
  let aprovadas = 0

  for (const tarefa of tarefas) {
    if (tarefa.aprovada) aprovadas++
  }

  // null, e não 0: um modelo que nunca acerta não pode parecer o mais barato.
  if (aprovadas <= 0) {
    return null
  }

  const custoAprovado = custoTotal / aprovadas

  return custoAprovado
}
