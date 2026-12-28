// Resets the test database and seeds the demo tenant with 3 days of history before the e2e run.
import { execSync } from 'node:child_process';
execSync('pnpm --filter @albatros/api exec tsx src/seed/run.ts --force --days 3', { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test' } });
