import { isDeepStrictEqual } from "node:util";
import { custoChamada, custoPorAprovacao, custoTarefa, resumirCustos } from "./custos.js";
import { percentil } from "./percentil.js";
import { selecionarModelo } from "./selecao.js";
import { TodoPendente, type Chamada, type MetricasModelo, type Tarefa } from "./tipos.js";

// Uso (na pasta do módulo): npm run verificar         (todos os TODOs)
//                           npm run verificar -- 1    (só o TODO 1)
//
// Os valores esperados são literais, calculados à parte: nenhum deles vem das
// funções do exercício.

type Caso = { todo: number; nome: string; obter: () => unknown; esperado: unknown };

const ch = (tokensEntrada: number, tokensSaida: number): Chamada => ({ tokensEntrada, tokensSaida });
const tarefa = (id: string, aprovada: boolean, ...chamadas: Chamada[]): Tarefa => ({
  id,
  chamadas,
  latenciaMs: 1000,
  aprovada,
});
const PRECO = { entradaPorMilhao: 2, saidaPorMilhao: 10 };
const QUATRO = [
  tarefa("a", true, ch(1000, 200)),
  tarefa("b", false, ch(1000, 200), ch(2000, 400)),
  tarefa("c", true, ch(500, 100)),
  tarefa("d", true, ch(3000, 600)),
];
const REPROVADAS = QUATRO.map((t) => ({ ...t, aprovada: false }));
const APROVADAS = QUATRO.map((t) => ({ ...t, aprovada: true }));

const LIMITES = { taxaAprovacaoMinima: 0.7, p95MaximoMs: 5000 };
const metrica = (
  modeloId: string,
  taxaAprovacao: number | null,
  p95Ms: number | null,
  custo: number | null,
): MetricasModelo => ({
  modeloId,
  taxaAprovacao,
  p95Ms,
  custoPorAprovacao: custo,
  custoTotal: 1,
  custoMedio: 0.01,
  p50Ms: 500,
});
const escolher = (...m: MetricasModelo[]) => selecionarModelo(m, LIMITES)?.modeloId ?? null;

/** Devolve o nome do erro lançado, ou o valor, se nada foi lançado. */
const nomeDoErro = (f: () => unknown): unknown => {
  try {
    return f();
  } catch (erro) {
    if (erro instanceof TodoPendente) throw erro;
    return (erro as Error).name;
  }
};

const casos: Caso[] = [
  { todo: 1, nome: "1 milhão de tokens de entrada", obter: () => custoChamada(ch(1_000_000, 0), PRECO), esperado: 2 },
  { todo: 1, nome: "1 milhão de tokens de saída", obter: () => custoChamada(ch(0, 1_000_000), PRECO), esperado: 10 },
  { todo: 1, nome: "entrada e saída juntas", obter: () => custoChamada(ch(1500, 400), PRECO), esperado: 0.007 },
  { todo: 1, nome: "outro preço", obter: () => custoChamada(ch(250_000, 40_000), { entradaPorMilhao: 0.8, saidaPorMilhao: 4 }), esperado: 0.36 },
  { todo: 1, nome: "zero tokens", obter: () => custoChamada(ch(0, 0), PRECO), esperado: 0 },

  { todo: 2, nome: "uma chamada", obter: () => custoTarefa([ch(1500, 400)], PRECO), esperado: 0.007 },
  { todo: 2, nome: "três chamadas", obter: () => custoTarefa([ch(1000, 200), ch(1500, 300), ch(2200, 500)], PRECO), esperado: 0.0194 },
  { todo: 2, nome: "sem chamadas", obter: () => custoTarefa([], PRECO), esperado: 0 },

  { todo: 3, nome: "quatro tarefas, uma reprovada", obter: () => resumirCustos(QUATRO, PRECO), esperado: { custoTotal: 0.03, custoMedio: 0.0075, taxaAprovacao: 0.75 } },
  { todo: 3, nome: "nenhuma aprovada", obter: () => resumirCustos(REPROVADAS, PRECO), esperado: { custoTotal: 0.03, custoMedio: 0.0075, taxaAprovacao: 0 } },
  { todo: 3, nome: "lista vazia", obter: () => resumirCustos([], PRECO), esperado: { custoTotal: 0, custoMedio: null, taxaAprovacao: null } },

  { todo: 4, nome: "quatro tarefas, uma reprovada", obter: () => custoPorAprovacao(QUATRO, PRECO), esperado: 0.01 },
  { todo: 4, nome: "todas aprovadas", obter: () => custoPorAprovacao(APROVADAS, PRECO), esperado: 0.0075 },
  { todo: 4, nome: "nenhuma aprovada", obter: () => custoPorAprovacao(REPROVADAS, PRECO), esperado: null },
  { todo: 4, nome: "lista vazia", obter: () => custoPorAprovacao([], PRECO), esperado: null },

  { todo: 5, nome: "p50 de cinco valores", obter: () => percentil([40, 15, 50, 20, 35], 50), esperado: 35 },
  { todo: 5, nome: "p95 de cinco valores", obter: () => percentil([40, 15, 50, 20, 35], 95), esperado: 50 },
  { todo: 5, nome: "p50 de quatro valores", obter: () => percentil([1000, 200, 30, 10000], 50), esperado: 200 },
  { todo: 5, nome: "p95 de vinte valores", obter: () => percentil(Array.from({ length: 20 }, (_, i) => 20 - i), 95), esperado: 19 },
  { todo: 5, nome: "p100", obter: () => percentil([3, 9, 6], 100), esperado: 9 },
  { todo: 5, nome: "um só valor", obter: () => percentil([7], 50), esperado: 7 },
  { todo: 5, nome: "valores repetidos", obter: () => percentil([5, 8, 5, 5], 50), esperado: 5 },
  { todo: 5, nome: "lista vazia", obter: () => percentil([], 95), esperado: null },
  { todo: 5, nome: "lista original preservada", obter: () => { const v = [40, 15, 50]; percentil(v, 50); return v; }, esperado: [40, 15, 50] },
  ...[0, -5, 101, NaN].map((p) => ({ todo: 5, nome: `p inválido: ${p}`, obter: () => nomeDoErro(() => percentil([1, 2], p)), esperado: "RangeError" })),
  { todo: 5, nome: "p inválido com lista vazia", obter: () => nomeDoErro(() => percentil([], 0)), esperado: "RangeError" },

  { todo: 6, nome: "dois elegíveis", obter: () => escolher(metrica("x", 0.9, 3000, 0.05), metrica("y", 0.8, 4000, 0.03)), esperado: "y" },
  { todo: 6, nome: "o de menor custo não atinge a aprovação", obter: () => escolher(metrica("x", 0.69, 3000, 0.01), metrica("y", 0.8, 4000, 0.03)), esperado: "y" },
  { todo: 6, nome: "o de menor custo passa do p95", obter: () => escolher(metrica("x", 0.9, 5001, 0.01), metrica("y", 0.8, 4000, 0.03)), esperado: "y" },
  { todo: 6, nome: "valores iguais aos limites", obter: () => escolher(metrica("x", 0.7, 5000, 0.01), metrica("y", 0.8, 4000, 0.03)), esperado: "x" },
  { todo: 6, nome: "métricas null", obter: () => escolher(metrica("x", null, 3000, 0.01), metrica("z", 0.9, null, 0.01), metrica("w", 0.9, 3000, null), metrica("y", 0.8, 4000, 0.03)), esperado: "y" },
  { todo: 6, nome: "empate: fica o primeiro", obter: () => escolher(metrica("x", 0.8, 4000, 0.03), metrica("y", 0.9, 3000, 0.03)), esperado: "x" },
  { todo: 6, nome: "nenhum elegível", obter: () => escolher(metrica("x", 0.5, 3000, 0.01), metrica("y", 0.9, 9000, 0.03)), esperado: null },
  { todo: 6, nome: "lista vazia", obter: () => selecionarModelo([], LIMITES), esperado: null },
  { todo: 6, nome: "lista original preservada", obter: () => { const m = [metrica("x", 0.9, 3000, 0.05), metrica("y", 0.8, 4000, 0.03)]; selecionarModelo(m, LIMITES); return m.map((i) => i.modeloId); }, esperado: ["x", "y"] },
];

/** Compara com tolerância só para o erro de ponto flutuante. */
function igual(obtido: unknown, esperado: unknown): boolean {
  if (typeof obtido === "number" && typeof esperado === "number") return Math.abs(obtido - esperado) <= 1e-12;
  if (obtido && esperado && typeof obtido === "object" && typeof esperado === "object" && !Array.isArray(esperado)) {
    const [o, e] = [obtido as Record<string, unknown>, esperado as Record<string, unknown>];
    return isDeepStrictEqual(Object.keys(o).sort(), Object.keys(e).sort()) && Object.keys(e).every((k) => igual(o[k], e[k]));
  }
  return isDeepStrictEqual(obtido, esperado);
}

const filtro = process.argv[2];
const escolhidos = casos.filter((c) => filtro === undefined || String(c.todo) === filtro);
if (escolhidos.length === 0) throw new Error(`não há verificações para "${filtro}"; use de 1 a 6`);

const contagem = { ok: 0, falha: 0, pendente: 0 };
for (const c of escolhidos) {
  const nome = `TODO ${c.todo}  ${c.nome}`;
  try {
    const obtido = c.obter();
    if (igual(obtido, c.esperado)) {
      contagem.ok++;
      console.log(`ok        ${nome}`);
    } else {
      contagem.falha++;
      console.log(`FALHA     ${nome}\n          obtido:  `, obtido, "\n          esperado:", c.esperado);
    }
  } catch (erro) {
    if (erro instanceof TodoPendente) {
      contagem.pendente++;
      console.log(`pendente  ${nome}  (${erro.message})`);
    } else {
      contagem.falha++;
      console.log(`FALHA     ${nome}\n          erro: ${(erro as Error).message}`);
    }
  }
}
console.log(`\n${contagem.ok} ok, ${contagem.falha} falhas, ${contagem.pendente} pendentes`);
if (contagem.falha > 0) process.exitCode = 1;
