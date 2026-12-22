export type Estado = "pendente" | "processando" | "concluida";

/** Uma linha da tabela `tarefas`. Os campos da reserva são nulos sem reserva. */
export type TarefaGravada = {
  id: string;
  titulo: string;
  estado: Estado;
  reservaId: string | null;
  workerId: string | null;
  /** Instante do relógio simulado. Convenção: válida enquanto agora < expiraEm. */
  expiraEm: number | null;
  resultado: string | null;
};

/** O que o worker recebe ao adquirir e apresenta ao finalizar. */
export type Reserva = {
  /** Identifica ESTA aquisição, e não a tarefa. */
  reservaId: string;
  tarefaId: string;
  workerId: string;
  expiraEm: number;
};
