// Clear the previous build's output so old hashed files don't pile up.
import { rmSync } from 'node:fs';
rmSync(new URL('../assets', import.meta.url), { recursive: true, force: true });
