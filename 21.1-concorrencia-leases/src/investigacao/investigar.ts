import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TodoPendente } from "../tipos.js";
import { abrirBanco, inserirTarefa, lerTarefa } from "./banco.js";
import { criarRelogio } from "./relogio.js";
import { criarWorker, type Worker } from "./worker.js";

// Uso (na pasta do módulo): npm run investigar
//
// Cada cenário usa um banco temporário novo com UMA tarefa, dois workers
// simulados e um relógio que só anda quando o roteiro manda. O executor
// mostra o que aconteceu; ele não corrige nem decide nada.

const DURACAO = 1000;
type Acao = "adquirir" | "finalizar";
type Passo = [instante: number, worker: "A" | "B", acao: Acao, situacao: string];

const nomes = new Map<string, string>();
/** Apelido curto e estável para cada ID de reserva: R1, R2, … */
function apelido(reservaId: string | null): string {
  if (reservaId === null) return "—";
  if (!nomes.has(reservaId)) nomes.set(reservaId, `R${nomes.size + 1}`);
  return nomes.get(reservaId)!;
}

function agir(worker: Worker, acao: Acao): { texto: string; finalizou: boolean } {
  if (acao === "adquirir") {
    const r = worker.adquirir();
    return { texto: r ? `recebeu ${apelido(r.reservaId)} (expira em ${r.expiraEm})` : "não recebeu tarefa", finalizou: false };
  }
  const ok = worker.finalizar();
  if (ok === undefined) return { texto: "sem reserva para apresentar", finalizou: false };
  return { texto: ok ? "finalização ACEITA" : "finalização recusada", finalizou: ok };
}

function executarCenario(titulo: string, passos: Passo[]): void {
  console.log(`\n=== ${titulo}`);
  nomes.clear();
  const pasta = mkdtempSync(join(tmpdir(), "leases21-"));
  const caminho = join(pasta, "leases.db");
  const banco = abrirBanco(caminho);
  inserirTarefa(banco, "doc-01", "Resumir o contrato da Aurora");
  const relogio = criarRelogio();
  const workers = {
    A: criarWorker("worker-A", caminho, relogio.agora, DURACAO),
    B: criarWorker("worker-B", caminho, relogio.agora, DURACAO),
  };
  let aceitas = 0;

  try {
    for (const [instante, qual, acao, situacao] of passos) {
      relogio.irPara(instante);
      const antes = JSON.stringify(lerTarefa(banco, "doc-01"));
      const { texto, finalizou } = agir(workers[qual], acao);
      if (finalizou) aceitas++;
      const t = lerTarefa(banco, "doc-01");
      const mudou = JSON.stringify(t) !== antes;
      console.log(`\n  t=${String(instante).padStart(4)}  ${workers[qual].id} tenta ${acao}  (${situacao})`);
      console.log(`          → ${texto}`);
      console.log(
        `          banco ${mudou ? "MUDOU" : "igual"}: ${t.estado}, reserva=${apelido(t.reservaId)}, worker=${t.workerId ?? "—"}, expira=${t.expiraEm ?? "—"}, resultado=${t.resultado ?? "—"}`,
      );
    }
    console.log(`\n  finalizações aceitas: ${aceitas}`);
  } catch (erro) {
    // Um TODO pendente encerra só este cenário; os outros continuam.
    if (!(erro instanceof TodoPendente)) throw erro;
    console.log(`\n  (${erro.message})`);
  } finally {
    workers.A.fechar();
    workers.B.fechar();
    banco.close();
    rmSync(pasta, { recursive: true, force: true });
  }
}

console.log(`Reserva de ${DURACAO} ms; válida enquanto agora < expiraEm. Tempo simulado.`);

executarCenario("Cenário 1: A demora, B assume, A volta", [
  [0, "A", "adquirir", "tarefa pendente"],
  [500, "B", "adquirir", "reserva de A ainda válida"],
  [1200, "B", "adquirir", "reserva de A expirada"],
  [1300, "A", "finalizar", "A apresenta a reserva antiga"],
  [1500, "B", "finalizar", "B apresenta a reserva vigente"],
  [1600, "B", "finalizar", "B repete a finalização"],
  [5000, "A", "adquirir", "tarefa concluída há muito tempo"],
]);
executarCenario("Cenário 2: aquisição no limite exato", [
  [0, "A", "adquirir", "tarefa pendente"],
  [999, "B", "adquirir", "1 ms antes de expirar"],
  [1000, "B", "adquirir", "agora = expiraEm"],
]);
executarCenario("Cenário 3: finalização 1 ms antes do limite", [
  [0, "A", "adquirir", "tarefa pendente"],
  [999, "A", "finalizar", "1 ms antes de expirar"],
]);
executarCenario("Cenário 4: finalização no limite exato, sem ninguém ter assumido", [
  [0, "A", "adquirir", "tarefa pendente"],
  [1000, "A", "finalizar", "agora = expiraEm"],
  [1000, "B", "adquirir", "agora = expiraEm"],
]);
