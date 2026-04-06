import { readFile } from 'fs/promises'
import { join } from 'path'
import type { VersionDetector } from './types.js'

interface LockfileV1 {
  lockfileVersion: 1
  dependencies?: Record<string, { version: string }>
}

interface LockfileV2V3 {
  lockfileVersion: 2 | 3
  packages?: Record<string, { version?: string }>
}

type Lockfile = LockfileV1 | LockfileV2V3

export class NodeVersionDetector implements VersionDetector {
  async detect(packageName: string, projectDir: string): Promise<string | null> {
    return (
      (await this.fromPackageLock(packageName, projectDir)) ??
      (await this.fromYarnLock(packageName, projectDir)) ??
      (await this.fromPackageJson(packageName, projectDir))
    )
  }

  private async fromPackageLock(packageName: string, projectDir: string): Promise<string | null> {
    try {
      const content = await readFile(join(projectDir, 'package-lock.json'), 'utf-8')
      const lock = JSON.parse(content) as Lockfile

      if (lock.lockfileVersion === 1) {
        return lock.dependencies?.[packageName]?.version ?? null
      }

      const key = `node_modules/${packageName}`
      return (lock as LockfileV2V3).packages?.[key]?.version ?? null
    } catch {
      return null
    }
  }

  private async fromYarnLock(packageName: string, projectDir: string): Promise<string | null> {
    try {
      const content = await readFile(join(projectDir, 'yarn.lock'), 'utf-8')
      const escaped = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const regex = new RegExp(`"?${escaped}@[^"\\n]+[\\s\\S]*?\\n  version "([^"]+)"`)
      return regex.exec(content)?.[1] ?? null
    } catch {
      return null
    }
  }

  private async fromPackageJson(packageName: string, projectDir: string): Promise<string | null> {
    try {
      const content = await readFile(join(projectDir, 'package.json'), 'utf-8')
      const pkg = JSON.parse(content) as {
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
      }
      const range = pkg.dependencies?.[packageName] ?? pkg.devDependencies?.[packageName]
      if (!range) return null
      return range.replace(/^[^0-9]*/, '') || null
    } catch {
      return null
    }
  }
}
