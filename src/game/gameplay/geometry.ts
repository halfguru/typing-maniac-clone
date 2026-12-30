export interface GameRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * `ConfiguracionDelJuego.ObtenerRectanguloSegun`: collision box width for a word,
 * used for spawn-overlap rejection. Height is fixed at 19.
 */
export function wordCollisionWidth(wordLength: number): number {
  if (wordLength < 5) {
    return 64;
  }
  if (wordLength < 7) {
    return 84;
  }
  if (wordLength < 10) {
    return 125;
  }
  return 175;
}

export function wordCollisionRect(wordLength: number, x: number, y: number): GameRect {
  return { x, y, width: wordCollisionWidth(wordLength), height: 19 };
}

export function rectsIntersect(a: GameRect, b: GameRect): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}
