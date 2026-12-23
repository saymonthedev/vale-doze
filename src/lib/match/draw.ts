/** Uma das opções, todas com a mesma chance. */
export function pickOne<T>(options: readonly T[], random: () => number = Math.random): T {
  return options[Math.floor(random() * options.length)]
}

/**
 * Sorteia as duplas de uma mesa. Quem senta de frente joga junto: cadeiras 0 e 2 contra 1 e 3.
 *
 * Quatro pessoas só se dividem de três jeitos, um para cada parceiro possível de quem está na
 * cadeira 0, e os três têm a mesma chance. O parceiro sorteado troca de lugar com quem estava de
 * frente: assim, no máximo duas pessoas precisam se levantar, e quem segura o celular continua
 * vendo a mesa do lado em que está sentado.
 */
export function drawDuos<T>(seats: readonly T[], random: () => number = Math.random): T[] {
  const partner = pickOne([1, 2, 3], random)
  const next = [...seats]
  next[2] = seats[partner]
  next[partner] = seats[2]
  return next
}
