import { appendFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { DATA_DIR_NAME } from './constants.js'

/** The folder DSH uses when no explicit data folder is set. */
export function defaultDataDir(env = process.env) {
  const root = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== ''
    ? env.DSH_HOME.trim()
    : join(homedir(), '.dsh')
  return join(root, DATA_DIR_NAME)
}

/** Write audit trail: what was posted or deleted, never tokens or text bodies. */
export class Audit {
  constructor(dir) {
    this.dir = dir
    this.path = join(dir, 'audit.ndjson')
  }

  async record(entry) {
    await mkdir(this.dir, { recursive: true })
    await appendFile(this.path, `${JSON.stringify(entry)}\n`, { mode: 0o600 })
  }
}
