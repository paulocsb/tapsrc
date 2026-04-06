import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'
import type { VersionDetector } from './types.js'

function parseGemfileLock(content: string): Map<string, string> {
  const versions = new Map<string, string>()
  let inSpecs = false

  for (const line of content.split('\n')) {
    if (line.startsWith('GEM') || line.startsWith('GIT') || line.startsWith('PATH')) {
      inSpecs = false
    }
    if (line === '  specs:') {
      inSpecs = true
      continue
    }
    if (inSpecs) {
      // Direct spec lines are exactly 4-space indented: "    gemname (version)"
      const match = /^    (\S+) \(([^)]+)\)$/.exec(line)
      if (match) {
        versions.set(match[1], match[2])
      }
    }
  }

  return versions
}

export class RubyVersionDetector implements VersionDetector {
  async detect(gemName: string, projectDir: string): Promise<string | null> {
    const lockPath = join(projectDir, 'Gemfile.lock')
    if (!existsSync(lockPath)) return null

    try {
      const content = await readFile(lockPath, 'utf-8')
      return parseGemfileLock(content).get(gemName) ?? null
    } catch {
      return null
    }
  }
}

export async function readGemfileLockDeps(projectDir: string): Promise<string[]> {
  const lockPath = join(projectDir, 'Gemfile.lock')
  if (!existsSync(lockPath)) {
    throw new Error(`No Gemfile.lock found in ${projectDir}`)
  }

  const content = await readFile(lockPath, 'utf-8')
  const deps: string[] = []
  let inDependencies = false

  for (const line of content.split('\n')) {
    if (line === 'DEPENDENCIES') {
      inDependencies = true
      continue
    }
    if (inDependencies) {
      if (line === '' || !line.startsWith('  ')) break
      // Lines look like: "  rails (~> 7.2)" or "  sidekiq"
      const match = /^  ([a-zA-Z0-9_-]+)/.exec(line)
      if (match) deps.push(match[1])
    }
  }

  return deps
}
