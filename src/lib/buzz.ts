/** Vibra o celular, onde dá. Um número é um toque; uma lista alterna toque e pausa. */
export function buzz(pattern: number | number[]) {
  // Só depois de um toque na tela: antes disso o navegador ignora e reclama no console.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern)
}
