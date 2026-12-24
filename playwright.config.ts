import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.PW_PORT) || 4236; // set PW_PORT when another worktree is testing too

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
    // CI machines have no graphics card, so WebGL2 has to be rendered in software.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  // Tests the production build, so run `npm run build` first (`npm run ci` does).
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
