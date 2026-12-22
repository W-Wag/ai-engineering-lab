import type { Tarefa } from "./tipos.js";

/** Simula a execução assíncrona de uma tarefa: um timer, sem trabalho de CPU. */
export async function simularTarefa(tarefa: Tarefa): Promise<string> {
  await new Promise((resolver) => setTimeout(resolver, tarefa.duracaoMs));
  return `Resultado simulado de "${tarefa.titulo}"`;
}
