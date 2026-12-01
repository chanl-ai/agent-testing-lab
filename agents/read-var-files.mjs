// promptfoo shows each var's raw value in the results table, so a persona given as file:// appears as a
// long path that tells you nothing. This reads those files first, so the table shows the persona itself.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export default function readVarFiles(vars) {
  return Object.fromEntries(
    Object.entries(vars).map(([key, value]) =>
      typeof value === 'string' && value.startsWith('file://')
        ? [key, fs.readFileSync(fileURLToPath(value), 'utf8').trim()]
        : [key, value],
    ),
  );
}
