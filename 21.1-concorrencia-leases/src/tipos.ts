export type Tarefa = {
  id: string;
  titulo: string;
  /** Duração simulada. */
  duracaoMs: number;
};

/** Executa UMA tarefa e devolve o texto do resultado (sem o ID). */
export type ExecutarTarefa = (tarefa: Tarefa) => Promise<string>;

export type Resumo = {
  /** Quantas tarefas foram concluídas. */
  concluidas: number;
  /** Resultado de cada tarefa: ID → texto devolvido por `executar`. */
  resultados: Map<string, string>;
};

/** Lançado enquanto um TODO não foi implementado. */
export class TodoPendente extends Error {
  constructor(qual: string) {
    super(`TODO ${qual} ainda não implementado`);
    this.name = "TodoPendente";
  }
}
