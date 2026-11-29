#!/usr/bin/env node
/**
 * Regenerate src/shared/api/schema.d.ts from the API's OpenAPI document, without a server.
 *
 * It imports the FastAPI app of finance-tracker-api with uv and prints `app.openapi()`.
 * Every setting the app needs is passed explicitly (a throwaway JWT secret and an in-memory
 * SQLite URL), and the command runs from a temporary directory so the API's own `.env` file
 * is never read.
 *
 * Usage: pnpm gen:api            (API checkout at ../finance-tracker-api)
 *        API_DIR=/path/to/api pnpm gen:api
 */
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const apiDir = resolve(process.env.API_DIR ?? join(root, '..', 'finance-tracker-api'))
const output = join(root, 'src', 'shared', 'api', 'schema.d.ts')

if (!existsSync(join(apiDir, 'app', 'main.py'))) {
  console.error(`finance-tracker-api not found at ${apiDir}. Set API_DIR to its checkout.`)
  process.exit(1)
}

const workDir = mkdtempSync(join(tmpdir(), 'ft-openapi-'))
try {
  const spec = execFileSync(
    'uv',
    [
      'run',
      '--quiet',
      '--project',
      apiDir,
      'python',
      '-c',
      'import json; from app.main import app; print(json.dumps(app.openapi()))',
    ],
    {
      cwd: workDir,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        PYTHONPATH: apiDir,
        APP_ENV: 'development',
        DATABASE_URL: 'sqlite://',
        AUTH_JWT_SECRET: randomBytes(36).toString('base64url'),
        LOG_LEVEL: 'WARNING',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  )
  const specPath = join(workDir, 'openapi.json')
  writeFileSync(specPath, spec)
  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules', 'openapi-typescript', 'bin', 'cli.js'),
      specPath,
      // Fields with a server default stay optional in request bodies.
      '--default-non-nullable=false',
      '-o',
      output,
    ],
    { stdio: 'inherit' },
  )
  console.log(`Wrote ${output}`)
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
