import { defineConfig, devices } from '@playwright/test';

/**
 * Parcours de bout en bout (D7) : vrai webservice (jar) sur PostgreSQL et front construit, sur Chromium,
 * Firefox et WebKit. Avant de lancer : `npm run build:e2e` (API sur http://localhost:8080), jar construit
 * (`cd ../backend && ./mvnw -B package -DskipTests`) et base vide ou dédiée dans JOURNEYS_DATABASE_URL
 * (ex. postgresql://tf:tf@localhost:5432/team_feelings_e2e). Chaque test crée ses propres équipes.
 */
const API_PORT = 8080;
const FRONT_PORT = 4301;
const databaseUrl = process.env['JOURNEYS_DATABASE_URL'];
if (!databaseUrl) {
  throw new Error(
    'JOURNEYS_DATABASE_URL est obligatoire (ex. postgresql://tf:tf@localhost:5432/team_feelings_e2e).',
  );
}

export default defineConfig({
  testDir: 'e2e-journeys',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: `http://127.0.0.1:${FRONT_PORT}`, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'java -jar ../backend/target/team-feelings.jar',
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: databaseUrl,
        ALLOWED_ORIGINS: `http://127.0.0.1:${FRONT_PORT}`,
      },
      timeout: 120_000,
      reuseExistingServer: false,
      stdout: 'ignore',
    },
    {
      command: 'node scripts/serve-dist.mjs',
      url: `http://127.0.0.1:${FRONT_PORT}/config.json`,
      env: { PORT: String(FRONT_PORT) },
      reuseExistingServer: false,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Facultatif : un Chromium déjà installé (poste sans `npx playwright install`).
        launchOptions: { executablePath: process.env['PLAYWRIGHT_CHROMIUM_PATH'] || undefined },
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
