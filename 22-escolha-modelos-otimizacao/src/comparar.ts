import { custoPorAprovacao, resumirCustos } from "./custos.js";
import { lerDados } from "./leitura.js";
import { percentil } from "./percentil.js";
import { selecionarModelo } from "./selecao.js";
import { TodoPendente, type MetricasModelo } from "./tipos.js";

// Uso (na pasta do módulo): npm run comparar
// Só chama as funções do exercício e apresenta o que elas devolvem.

const { requisitos, modelos, tarefas } = lerDados();
const pendentes = new Set<string>();

/** Executa um cálculo; se o TODO estiver pendente, registra e segue. */
function tentar<T>(calculo: () => T): T | undefined {
  try {
    return calculo();
  } catch (erro) {
    if (!(erro instanceof TodoPendente)) throw erro;
    pendentes.add(erro.message);
    return undefined;
  }
}

const formatar = (valor: number | null | undefined, f: (n: number) => string): string =>
  valor === undefined ? "pendente" : valor === null ? "—" : f(valor);
const usd = (casas: number) => (n: number) => `$${n.toFixed(casas)}`;
const porcento = (n: number) => `${(n * 100).toFixed(1)}%`;
const ms = (n: number) => `${n} ms`;

console.log("Dados");
console.table(
  Object.fromEntries(
    modelos.map((m) => [
      m.id,
      {
        "entrada/1M": usd(2)(m.preco.entradaPorMilhao),
        "saída/1M": usd(2)(m.preco.saidaPorMilhao),
        tentativas: tarefas[m.id].length,
        chamadas: tarefas[m.id].flatMap((t) => t.chamadas).length,
      },
    ]),
  ),
);
console.log(
  `Requisitos: aprovação >= ${porcento(requisitos.taxaAprovacaoMinima)}, p95 <= ${ms(requisitos.p95MaximoMs)}\n`,
);

const linhas = modelos.map((m) => {
  const lista = tarefas[m.id];
  const latencias = lista.map((t) => t.latenciaMs);
  const resumo = tentar(() => resumirCustos(lista, m.preco));
  return {
    modeloId: m.id,
    custoTotal: resumo?.custoTotal,
    custoMedio: resumo?.custoMedio,
    taxaAprovacao: resumo?.taxaAprovacao,
    custoPorAprovacao: tentar(() => custoPorAprovacao(lista, m.preco)),
    p50Ms: tentar(() => percentil(latencias, 50)),
    p95Ms: tentar(() => percentil(latencias, 95)),
  };
});

console.log("Métricas calculadas pelo exercício");
console.table(
  Object.fromEntries(
    linhas.map((l) => [
      l.modeloId,
      {
        "custo total": formatar(l.custoTotal, usd(4)),
        "custo/tentativa": formatar(l.custoMedio, usd(6)),
        aprovação: formatar(l.taxaAprovacao, porcento),
        "custo/aprovação": formatar(l.custoPorAprovacao, usd(6)),
        p50: formatar(l.p50Ms, ms),
        p95: formatar(l.p95Ms, ms),
      },
    ]),
  ),
);

// A seleção só recebe métricas completas; undefined significa TODO pendente.
const completas = linhas.every((l) => Object.values(l).every((v) => v !== undefined));
if (completas) {
  const escolhido = tentar(() => selecionarModelo(linhas as MetricasModelo[], requisitos));
  if (escolhido !== undefined) {
    console.log(`Recomendação: ${escolhido ? escolhido.modeloId : "nenhum modelo atende aos requisitos"}`);
  }
}
for (const p of pendentes) console.log(p);
