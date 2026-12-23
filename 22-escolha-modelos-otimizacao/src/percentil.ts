/**
 * Percentil `p` de `valores`, pelo método nearest rank: o resultado é sempre
 * um dos valores da lista, sem interpolação.
 *
 * Contrato:
 * - `valores` chega em qualquer ordem e não pode ser modificado;
 * - lista vazia devolve null;
 * - `p` fora de 0 < p <= 100, ou NaN, lança RangeError, mesmo com lista vazia.
 */
export function percentil(valores: readonly number[], p: number): number | null {
  if (p <= 0 || p > 100 || isNaN(p)) {
    throw new RangeError("P não esta no range adequado ou é NAN")
  }

  if (valores.length === 0) {
    return null
  }

  // sort() altera o array, então ordena uma cópia.
  const copiaValores = [...valores]

  copiaValores.sort((a, b) => a - b)

  // Multiplica antes de dividir: (28 / 100) * 25 dá 7.000000000000001, e o
  // arredondamento para cima erraria a posição. O -1 converte em índice.
  const posicao = Math.ceil((p * copiaValores.length) / 100) - 1

  return copiaValores[posicao]
}
