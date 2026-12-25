import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.PW_PORT) || 4236; // set PW_PORT when another worktree is testing too

// CI machines have no graphics card, so WebGL2 has to be rendered in software there. On a Mac that takes many times
// as long as its graphics card does. PW_GPU=0 draws in software anyway.
const GPU = process.platform === 'darwin' && !process.env.CI && process.env.PW_GPU !== '0';

export default defineConfig({
  testDir: 'e2e',
  // Frames are slow to draw without a graphics card, so waits are generous.
  timeout: 120_000,
  expect: { timeout: 30_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL, // e.g. `chrome`, to use an installed browser
    viewport: { width: 640, height: 360 },
    launchOptions: { args: GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  // Tests the production build, so run `npm run build` first (`npm run ci` does).
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
