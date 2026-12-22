import type { ExecutarTarefa } from "./tipos.js";

export type Evento = {
  /** Posição na sequência: é a evidência de ordem, em vez do tempo exato. */
  ordem: number;
  /** Tempo desde a criação do observador, só como referência. */
  ms: number;
  tipo: "inicio" | "termino";
  tarefaId: string;
  /** Tarefas ativas logo DEPOIS deste evento. */
  ativas: number;
};

/**
 * Envolve a função que executa tarefas e registra o que acontece. Só observa:
 * não limita, não ordena e não impede execuções repetidas.
 */
export function observar(executarOriginal: ExecutarTarefa) {
  const eventos: Evento[] = [];
  const partida = performance.now();
  let ativas = 0;
  let pico = 0;

  const registrar = (tipo: Evento["tipo"], tarefaId: string) => {
    const ms = Math.round(performance.now() - partida);
    eventos.push({ ordem: eventos.length + 1, ms, tipo, tarefaId, ativas });
  };

  const executar: ExecutarTarefa = async (tarefa) => {
    ativas++;
    pico = Math.max(pico, ativas);
    registrar("inicio", tarefa.id);
    try {
      return await executarOriginal(tarefa);
    } finally {
      ativas--;
      registrar("termino", tarefa.id);
    }
  };

  return { executar, eventos, pico: () => pico };
}
