import { processarFila } from "./fila.js";
import { observar } from "./instrumentacao.js";
import { simularTarefa } from "./simulador.js";
import { TAREFAS } from "./tarefas.js";
import { TodoPendente, type Resumo } from "./tipos.js";

// Uso (na pasta do módulo): npm run executar           (limite 3)
//                           npm run executar -- 1      (outro limite)

const limite = Number(process.argv[2] ?? 3);
const copiaDaLista = structuredClone(TAREFAS);
const observador = observar(simularTarefa);

console.log(`${TAREFAS.length} tarefas, limite ${limite}\n`);

let resumo: Resumo | undefined;
let aviso: string | undefined;
try {
  resumo = await processarFila(TAREFAS, observador.executar, limite);
} catch (erro) {
  aviso = (erro as Error).message;
  if (!(erro instanceof TodoPendente)) process.exitCode = 1;
}
// Fotografia do momento em que processarFila terminou.
const eventos = [...observador.eventos];

console.log("Sequência de eventos (a ordem importa; os ms são só referência)");
for (const e of eventos) {
  const tipo = e.tipo === "inicio" ? "início " : "término";
  console.log(
    `  ${String(e.ordem).padStart(2)}. ${String(e.ms).padStart(5)} ms  ${tipo}  ${e.tarefaId}  ativas=${e.ativas}  ${"■".repeat(e.ativas)}`,
  );
}
if (eventos.length === 0) console.log("  (nenhuma tarefa foi executada)");

const inicios = eventos.filter((e) => e.tipo === "inicio").map((e) => e.tarefaId);
const terminos = eventos.filter((e) => e.tipo === "termino").map((e) => e.tarefaId);
const repetidos = [...new Set(inicios.filter((id, i) => inicios.indexOf(id) !== i))];
const naoIniciados = TAREFAS.map((t) => t.id).filter((id) => !inicios.includes(id));
const intacta = JSON.stringify(TAREFAS) === JSON.stringify(copiaDaLista);

console.log("\nObservado pela instrumentação");
console.log(`  inícios: ${inicios.length}, términos: ${terminos.length}`);
console.log(`  pico de tarefas ativas: ${observador.pico()}`);
console.log(`  IDs repetidos: ${repetidos.join(", ") || "nenhum"}`);
console.log(`  IDs não iniciados: ${naoIniciados.join(", ") || "nenhum"}`);
console.log(`  lista original preservada: ${intacta ? "sim" : "NÃO"}`);

console.log("\nResumo devolvido por processarFila");
if (resumo) {
  console.log(`  concluídas: ${resumo.concluidas}`);
  for (const [id, texto] of resumo.resultados) console.log(`  ${id}: ${texto}`);
} else {
  console.log(`  (${aviso})`);
}
