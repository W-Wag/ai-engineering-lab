import type { Tarefa } from "./tipos.js";

// Dez tarefas fictícias. A t-01 é bem mais longa que as outras, para deixar
// visível o que acontece com as demais enquanto ela ainda está em andamento.
export const TAREFAS: Tarefa[] = [
  { id: "t-01", titulo: "Resumir o relatório anual", duracaoMs: 600 },
  { id: "t-02", titulo: "Classificar o chamado 482", duracaoMs: 120 },
  { id: "t-03", titulo: "Extrair dados do contrato", duracaoMs: 250 },
  { id: "t-04", titulo: "Traduzir o aviso interno", duracaoMs: 90 },
  { id: "t-05", titulo: "Revisar a proposta comercial", duracaoMs: 180 },
  { id: "t-06", titulo: "Gerar títulos para o blog", duracaoMs: 150 },
  { id: "t-07", titulo: "Transcrever a reunião", duracaoMs: 310 },
  { id: "t-08", titulo: "Etiquetar o feedback", duracaoMs: 70 },
  { id: "t-09", titulo: "Comparar duas políticas", duracaoMs: 220 },
  { id: "t-10", titulo: "Resumir a pesquisa", duracaoMs: 160 },
];
