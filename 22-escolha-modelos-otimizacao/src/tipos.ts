/** Preço em dólares (USD) por MILHÃO de tokens. */
export type Preco = {
  entradaPorMilhao: number;
  saidaPorMilhao: number;
};

export type Modelo = {
  id: string;
  preco: Preco;
};

/** Uma chamada ao modelo, com os tokens que ela consumiu. */
export type Chamada = {
  tokensEntrada: number;
  tokensSaida: number;
};

/**
 * Uma TENTATIVA de um modelo em uma tarefa. Cada modelo tenta cada tarefa uma
 * única vez, mas uma tentativa pode precisar de várias chamadas.
 */
export type Tarefa = {
  id: string;
  chamadas: readonly Chamada[];
  /** Latência total da tarefa, somadas todas as chamadas. */
  latenciaMs: number;
  aprovada: boolean;
};

/** null: a métrica não existe para esses dados (veja os contratos). */
export type ResumoCustos = {
  /** USD. */
  custoTotal: number;
  /** USD por tentativa, aprovada ou não. */
  custoMedio: number | null;
  /** Fração entre 0 e 1. */
  taxaAprovacao: number | null;
};

export type MetricasModelo = ResumoCustos & {
  modeloId: string;
  /** USD por tarefa aprovada. */
  custoPorAprovacao: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
};

export type Requisitos = {
  /** Fração entre 0 e 1. */
  taxaAprovacaoMinima: number;
  p95MaximoMs: number;
};

/** Lançado enquanto um TODO não foi implementado. */
export class TodoPendente extends Error {
  constructor(qual: string) {
    super(`TODO ${qual} ainda não implementado`);
    this.name = "TodoPendente";
  }
}
