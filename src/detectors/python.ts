import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'
import type { VersionDetector } from './types.js'

// Normalize PyPI package names: lowercase, replace [-_.] with hyphens
function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, '-')
}

export class PythonVersionDetector implements VersionDetector {
  async detect(packageName: string, projectDir: string): Promise<string | null> {
    return (
      (await this.fromPipfileLock(packageName, projectDir)) ??
      (await this.fromRequirementsTxt(packageName, projectDir))
    )
  }

  private async fromPipfileLock(packageName: string, projectDir: string): Promise<string | null> {
    const lockPath = join(projectDir, 'Pipfile.lock')
    if (!existsSync(lockPath)) return null
    try {
      const content = await readFile(lockPath, 'utf-8')
      const lock = JSON.parse(content) as {
        default?: Record<string, { version?: string }>
        develop?: Record<string, { version?: string }>
      }
      const norm = normalizeName(packageName)
      const all = { ...lock.default, ...lock.develop }
      for (const [key, val] of Object.entries(all)) {
        if (normalizeName(key) === norm && val.version) {
          // version looks like "==1.2.3"
          return val.version.replace(/^==/, '')
        }
      }
      return null
    } catch {
      return null
    }
  }

  private async fromRequirementsTxt(packageName: string, projectDir: string): Promise<string | null> {
    const reqPath = join(projectDir, 'requirements.txt')
    if (!existsSync(reqPath)) return null
    try {
      const content = await readFile(reqPath, 'utf-8')
      const norm = normalizeName(packageName)
      for (const line of content.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('-')) continue
        const match = /^([A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?)==([^\s;]+)/.exec(trimmed)
        if (match && normalizeName(match[1]) === norm) {
          return match[3]
        }
      }
      return null
    } catch {
      return null
    }
  }
}

export async function readPythonDeps(projectDir: string): Promise<string[]> {
  // Prefer Pipfile [packages], fall back to requirements.txt
  const pipfilePath = join(projectDir, 'Pipfile')
  if (existsSync(pipfilePath)) {
    return readPipfileDeps(pipfilePath)
  }

  const reqPath = join(projectDir, 'requirements.txt')
  if (existsSync(reqPath)) {
    return readRequirementsTxt(reqPath)
  }

  throw new Error('No Pipfile or requirements.txt found in project directory')
}

async function readPipfileDeps(pipfilePath: string): Promise<string[]> {
  const content = await readFile(pipfilePath, 'utf-8')
  const deps: string[] = []
  let inPackages = false

  for (const line of content.split('\n')) {
    if (line.trim() === '[packages]') {
      inPackages = true
      continue
    }
    if (inPackages) {
      if (line.startsWith('[')) break
      const match = /^([A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?)/.exec(line.trim())
      if (match) deps.push(match[1])
    }
  }

  return deps
}

async function readRequirementsTxt(reqPath: string): Promise<string[]> {
  const content = await readFile(reqPath, 'utf-8')
  const deps: string[] = []

  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('-')) continue
    const match = /^([A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?)/.exec(trimmed)
    if (match) deps.push(match[1])
  }

  return deps
}
