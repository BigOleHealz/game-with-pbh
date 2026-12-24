import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Other copies of the game can live in .claude/worktrees, and building one would reload the page someone is
// playing on here. Only this copy's own .claude folder is skipped, because the path of every file in one of
// those copies has a .claude in it too.
const others = resolve(import.meta.dirname, '.claude');

export default defineConfig({
  server: { watch: { ignored: (path: string) => resolve(path).startsWith(others) } },
});
