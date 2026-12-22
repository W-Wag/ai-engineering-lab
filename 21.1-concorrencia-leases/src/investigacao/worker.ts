import { abrirBanco } from "./banco.js";
import { adquirir, finalizar } from "./reservas.js";
import type { Reserva } from "./tipos.js";

/**
 * Worker SIMULADO: um objeto com identificador e conexão próprios, no mesmo
 * processo. Ele guarda a reserva que recebeu e não fica sabendo se ela
 * expirou ou se outro worker assumiu a tarefa.
 */
export function criarWorker(id: string, caminho: string, agora: () => number, duracaoMs: number) {
  const banco = abrirBanco(caminho);
  let reserva: Reserva | null = null;
  return {
    id,
    adquirir(): Reserva | null {
      const recebida = adquirir(banco, id, agora(), duracaoMs);
      if (recebida) reserva = recebida;
      return recebida;
    },
    /** Apresenta a última reserva recebida; undefined se nunca recebeu uma. */
    finalizar(): boolean | undefined {
      if (!reserva) return undefined;
      return finalizar(banco, reserva, `resultado de ${id}`, agora());
    },
    fechar: () => banco.close(),
  };
}

export type Worker = ReturnType<typeof criarWorker>;
