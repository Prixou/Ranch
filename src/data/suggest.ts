/** Fin de phrase proposant le nom connu qui ressemble à `word`, ou rien si aucun ne ressemble. */
export function suggestion(word: string, known: Iterable<string>): string {
  const typed = word.toLowerCase();
  let best: string | null = null;
  // Une faute toutes les trois lettres, pas davantage : au-delà, la ressemblance est un hasard.
  let bestGap = Math.floor(typed.length / 3) + 0.5;
  for (const name of known) {
    const candidate = name.toLowerCase();
    // « hitbox » pour « hitboxRadius » : un mot inachevé compte pour une seule faute.
    const gap = typed.length >= 4 && candidate.startsWith(typed) && candidate !== typed ? 1 : editDistance(typed, candidate);
    if (gap < bestGap) [best, bestGap] = [name, gap];
  }
  return best === null ? '' : ` ; vouliez-vous écrire « ${best} » ?`;
}

/** Nombre de lettres à changer, ajouter, retirer ou intervertir pour passer d'un mot à l'autre. */
function editDistance(a: string, b: string): number {
  let older: number[] = [];
  let previous: number[] = [];
  let current = Array.from({ length: b.length + 1 }, (_, column) => column);
  for (let i = 1; i <= a.length; i++) {
    [older, previous, current] = [previous, current, [i]];
    for (let j = 1; j <= b.length; j++) {
      const isSame = a[i - 1] === b[j - 1];
      const isSwap = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (isSame ? 0 : 1), isSwap ? older[j - 2]! + 1 : Infinity);
    }
  }
  return current[b.length]!;
}
