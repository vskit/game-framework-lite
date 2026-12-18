import raw from "./level.json" with { type: "json" };

export interface Level {
  readonly gap: number;
  readonly gateOffset: number;
  readonly rows: readonly (readonly number[] | null)[];
}

export const FIRST = 100;
export const STONES = 3;
export const MAX_ROWS = 24;
export const gateY = (level: Level) => FIRST + (level.rows.length - 1) * level.gap + level.gateOffset;
export const birthY = (level: Level) => FIRST - level.gap / 2;

function integer(value: unknown, key: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${key}: expected integer in [${min}, ${max}]`);
  }
  return value;
}

/** A null row is generated from the seed; authored rows keep the same random draw budget. */
export function parseLevel(value: unknown): Level {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected level object");
  for (const key of Object.keys(value)) {
    if (!["gap", "gateOffset", "rows"].includes(key)) throw new Error(`Unknown level key: ${key}`);
  }
  const data = value as Record<string, unknown>;
  const gap = integer(data.gap, "gap", 300, 900);
  // The last respawn must still be below the gate.
  const gateOffset = integer(data.gateOffset, "gateOffset", Math.ceil(gap / 2) + 100, 1000);
  if (!Array.isArray(data.rows) || data.rows.length < 1 || data.rows.length > MAX_ROWS) {
    throw new Error(`rows: expected 1–${MAX_ROWS} rows`);
  }
  const rows = data.rows.map((row: unknown, i) => {
    if (row === null) return null;
    if (!Array.isArray(row) || row.length !== STONES) throw new Error(`rows[${i}]: expected ${STONES} stones or null`);
    const xs = row.map((x: unknown, j) => integer(x, `rows[${i}][${j}]`, -365, 365));
    if (xs.some((x, j) => j > 0 && x - xs[j - 1]! < 65)) {
      throw new Error(`rows[${i}]: stone centers must increase by at least 65`);
    }
    return Object.freeze(xs);
  });
  return Object.freeze({ gap, gateOffset, rows: Object.freeze(rows) });
}

export const defaultLevel = parseLevel(raw);
