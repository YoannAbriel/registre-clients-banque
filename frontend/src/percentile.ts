export const taille = 100;

export function ajouter(durees: readonly number[], nouvelle: number) {
  return [...durees.slice(1 - taille), nouvelle];
}

export function p99(durees: readonly number[]) {
  if (durees.length < taille) return undefined;
  // Trier une copie pour conserver l’ordre d’arrivée des réponses.
  return [...durees].sort((a, b) => a - b)[98];
}
