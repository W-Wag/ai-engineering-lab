import { readFileSync } from "node:fs";
import type { Modelo, Requisitos, Tarefa } from "./tipos.js";

// Infraestrutura: lê e confere as fixtures. Nenhuma métrica é calculada aqui.

export type Dados = {
  requisitos: Requisitos;
  modelos: Modelo[];
  /** ID do modelo → tentativas, na mesma ordem de tarefas para todos. */
  tarefas: Record<string, Tarefa[]>;
};

const lerJson = (nome: string): unknown =>
  JSON.parse(readFileSync(new URL(`../fixtures/${nome}`, import.meta.url), "utf8"));

function exigir(condicao: boolean, mensagem: string): void {
  if (!condicao) throw new Error(`fixture inválida: ${mensagem}`);
}

const inteiro = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0;

export function lerDados(): Dados {
  const { requisitos, modelos } = lerJson("modelos.json") as Pick<Dados, "requisitos" | "modelos">;
  const tarefas = lerJson("tarefas.json") as Dados["tarefas"];

  const idsDoPrimeiro = tarefas[modelos[0].id]?.map((t) => t.id).join();
  for (const { id } of modelos) {
    const lista = tarefas[id];
    exigir(Array.isArray(lista) && lista.length === 100, `${id} deveria ter 100 tarefas`);
    exigir(new Set(lista.map((t) => t.id)).size === 100, `${id} tem IDs repetidos`);
    exigir(lista.map((t) => t.id).join() === idsDoPrimeiro, `${id} tem tarefas diferentes`);
    for (const t of lista) {
      exigir(t.chamadas.length > 0, `${id}/${t.id} sem chamadas`);
      exigir(t.chamadas.every((c) => inteiro(c.tokensEntrada) && inteiro(c.tokensSaida)), `${id}/${t.id} tokens`);
      exigir(inteiro(t.latenciaMs) && typeof t.aprovada === "boolean", `${id}/${t.id} latência ou aprovação`);
    }
  }
  return { requisitos, modelos, tarefas };
}
