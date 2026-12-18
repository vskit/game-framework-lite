import { parseLevel } from "../examples/dragon/level.ts";

// Golden regression course, independent of edits to the bundled level.json.
export const classic = parseLevel({ gap: 600, gateOffset: 500, rows: Array(7).fill(null) });
