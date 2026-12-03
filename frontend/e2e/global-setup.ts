import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const backend = resolve(import.meta.dirname, '../../backend')

/** The demo password comes from the environment or backend/.env, never from this repo. */
function demoPassword(): string {
  if (process.env.DEMO_USER_PASSWORD) return process.env.DEMO_USER_PASSWORD
  const line = readFileSync(resolve(backend, '.env'), 'utf8')
    .split('\n')
    .find((l) => l.startsWith('DEMO_USER_PASSWORD='))
  const value = line?.slice('DEMO_USER_PASSWORD='.length).trim()
  if (!value) throw new Error('Set DEMO_USER_PASSWORD (or add it to backend/.env) to run the E2E tests.')
  return value
}

export default function globalSetup() {
  const password = demoPassword()
  const output = execFileSync(resolve(backend, '.venv/bin/python'), ['manage.py', 'seed_demo', '--reset'], {
    cwd: backend,
    env: { ...process.env, DEMO_USER_PASSWORD: password },
    encoding: 'utf8',
  })
  const link = output.match(/\/guardian\/confirm\/[\w-]+/)?.[0]
  if (!link) throw new Error('seed_demo did not print a guardian link')
  // Environment set here is visible to the test workers.
  process.env.E2E_DEMO_PASSWORD = password
  process.env.E2E_GUARDIAN_LINK = link
}
