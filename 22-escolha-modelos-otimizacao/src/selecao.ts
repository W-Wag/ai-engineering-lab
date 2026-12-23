import type { MetricasModelo, Requisitos } from "./tipos.js";

/**
 * Entre os modelos que atendem aos requisitos, devolve o de menor custo por
 * aprovação.
 *
 * Contrato:
 * - os limites são inclusivos: um valor igual ao limite atende;
 * - um modelo com taxa, p95 ou custo por aprovação null não é elegível;
 * - nenhum elegível, ou lista vazia, devolve null;
 * - empate no custo: fica o que aparece primeiro na lista;
 * - a lista recebida não pode ser modificada.
 */
export function selecionarModelo(
  metricas: readonly MetricasModelo[],
  requisitos: Requisitos,
): MetricasModelo | null {
  let maisBarata: MetricasModelo | null = null
  let menorPreco = Infinity

  for (const metrica of metricas) {
    // Elegibilidade: métricas completas e dentro dos limites.
    if (metrica.taxaAprovacao === null || metrica.p95Ms === null || metrica.custoPorAprovacao === null) continue

    if (metrica.taxaAprovacao < requisitos.taxaAprovacaoMinima) continue
    if (metrica.p95Ms > requisitos.p95MaximoMs) continue;

    // Com <, um empate mantém o primeiro da lista.
    if (metrica.custoPorAprovacao < menorPreco) {
      maisBarata = metrica
      menorPreco = metrica.custoPorAprovacao
    }
    
  }

  return maisBarata
}
