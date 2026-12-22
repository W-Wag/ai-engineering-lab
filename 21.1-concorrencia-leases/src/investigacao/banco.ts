import { DatabaseSync } from "node:sqlite";
import type { TarefaGravada } from "./tipos.js";

// Infraestrutura: abre, cria, insere e lê. Nenhuma função daqui adquire,
// verifica ou finaliza reservas.

export type Banco = DatabaseSync;

export function abrirBanco(caminho: string): Banco {
  const banco = new DatabaseSync(caminho, { timeout: 1000 });
  banco.exec(`
    CREATE TABLE IF NOT EXISTS tarefas (
      id         TEXT PRIMARY KEY,
      titulo     TEXT NOT NULL,
      estado     TEXT NOT NULL CHECK (estado IN ('pendente', 'processando', 'concluida')),
      reserva_id TEXT,
      worker_id  TEXT,
      expira_em  INTEGER,
      resultado  TEXT
    )
  `);
  return banco;
}

export function inserirTarefa(banco: Banco, id: string, titulo: string): void {
  banco.prepare("INSERT INTO tarefas (id, titulo, estado) VALUES (?, ?, 'pendente')").run(id, titulo);
}

/** Converte uma linha do banco (colunas com _) para o tipo do TypeScript. */
export function paraTarefa(linha: Record<string, unknown>): TarefaGravada {
  return {
    id: linha.id as string,
    titulo: linha.titulo as string,
    estado: linha.estado as TarefaGravada["estado"],
    reservaId: linha.reserva_id as string | null,
    workerId: linha.worker_id as string | null,
    expiraEm: linha.expira_em as number | null,
    resultado: linha.resultado as string | null,
  };
}

/** Só leitura, para apresentar o estado. */
export function lerTarefa(banco: Banco, id: string): TarefaGravada {
  const linha = banco.prepare("SELECT * FROM tarefas WHERE id = ?").get(id);
  if (!linha) throw new Error(`tarefa ${id} não existe`);
  return paraTarefa(linha);
}
