import { randomUUID } from "node:crypto";
import type { Banco } from "./banco.js";
import type { Reserva } from "./tipos.js";

// Reservas temporárias (leases): adquirir uma tarefa e finalizá-la.
//
// Tabela `tarefas`: id, titulo, estado, reserva_id, worker_id, expira_em,
// resultado. Convenção: a reserva é válida enquanto agora < expira_em.

/**
 * Tenta reservar UMA tarefa para `workerId`, por `duracaoMs` a partir de
 * `agora`. Devolve a reserva, ou null quando não há tarefa disponível.
 */
export function adquirir(banco: Banco, workerId: string, agora: number, duracaoMs: number): Reserva | null {
  // Identidade nova a cada aquisição, mesmo quando o worker é o mesmo.
  const reservaId = randomUUID()
  const expiraEm = agora + duracaoMs

  // Escolher e reservar na mesma instrução impede que outro worker pegue a
  // tarefa entre os dois passos. Reserva válida e tarefa concluída ficam de
  // fora porque não atendem a nenhuma das duas condições do SELECT.
  const linha = banco.prepare(`
    UPDATE tarefas
    SET estado = 'processando', reserva_id = ?, worker_id = ?, expira_em = ?
    WHERE id = (
    SELECT id from tarefas
    WHERE estado = 'pendente'
    OR (estado = 'processando' AND expira_em <= ?)
    ORDER BY id LIMIT 1
    )
    RETURNING id
    `).get(reservaId, workerId, expiraEm, agora)

    if (!linha) return null
    return {reservaId, tarefaId: linha.id as string, workerId, expiraEm}
}

/**
 * Tenta concluir a tarefa usando `reserva`. Devolve true só quando ESTA
 * chamada concluiu a tarefa.
 */
export function finalizar(banco: Banco, reserva: Reserva, resultado: string, agora: number): boolean {
  // As condições ficam no WHERE do próprio UPDATE: verificar e finalizar são
  // uma operação só. O prazo comparado é o do banco, não o de `reserva`.
  const r = banco.prepare(`
    UPDATE tarefas
    SET estado = 'concluida', resultado = ?
    WHERE id = ?
    AND reserva_id = ?
    AND estado = 'processando'
    AND expira_em > ?`).run(resultado, reserva.tarefaId, reserva.reservaId, agora)

    // Nenhuma linha alterada não gera erro: significa finalização recusada.
    return Number(r.changes) === 1;
}
