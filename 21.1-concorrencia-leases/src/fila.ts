import type { ExecutarTarefa, Resumo, Tarefa } from "./tipos.js";

/**
 * Processa todas as `tarefas` chamando `executar`, com no máximo `limite`
 * em andamento ao mesmo tempo, e devolve o resumo.
 *
 * Regras:
 * - cada tarefa executa uma única vez;
 * - a lista recebida não pode ser alterada;
 * - não iniciar todas as promises antecipadamente;
 * - não processar em lotes fixos;
 * - fila vazia é válida; limite inválido é rejeitado.
 *
 * Estratégia: um controlador central. Um único laço inicia as tarefas e, sem
 * vaga disponível, espera uma das que estão em andamento terminar.
 */
export async function processarFila(
  tarefas: readonly Tarefa[],
  executar: ExecutarTarefa,
  limite = 3,
): Promise<Resumo> {
  // TODO 2: rejeita limites inválidos antes de iniciar qualquer tarefa.
  if (!Number.isInteger(limite) || limite < 1) {
    throw new RangeError(`limite inválido: ${limite}`);
  }

  // TODO 1: o cursor aponta para a próxima pendente, sem alterar a lista.
  let proximo = 0;
  const emExecucao = new Set<Promise<void>>();
  const resultados = new Map<string, string>();

  while (proximo < tarefas.length) {
    const tarefa = tarefas[proximo];
    proximo++;

    // Sem await: a tarefa começa e o laço continua.
    const tarefaExecutando = executar(tarefa).then((resultado) => {
      // TODO 4: guarda o resultado pelo ID, porque a ordem de término varia.
      resultados.set(tarefa.id, resultado);
      emExecucao.delete(tarefaExecutando);
    });
    emExecucao.add(tarefaExecutando);

    // TODOs 2 e 3: com as vagas ocupadas, espera UMA tarefa terminar. A volta
    // seguinte do laço ocupa a vaga com a próxima pendente.
    if (emExecucao.size >= limite) await Promise.race(emExecucao);
  }

  // TODO 5: não há mais pendentes; aguarda as que ainda estão em andamento.
  await Promise.all(emExecucao);

  return {
    concluidas: resultados.size,
    resultados,
  };
}
