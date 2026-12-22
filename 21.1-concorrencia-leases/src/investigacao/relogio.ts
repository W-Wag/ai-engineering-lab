/** Relógio controlado pela investigação: só anda quando alguém manda. */
export function criarRelogio(inicio = 0) {
  let instante = inicio;
  return {
    agora: () => instante,
    irPara(novo: number) {
      if (novo < instante) throw new Error("o relógio simulado não volta");
      instante = novo;
    },
  };
}
