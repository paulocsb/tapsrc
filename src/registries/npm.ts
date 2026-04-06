import type { RegistryClient } from './types.js'

interface NpmPackageResponse {
  repository?: { url?: string }
  homepage?: string
}

function normalizeRepoUrl(url: string): string {
  return url
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/\.git$/, '')
    .trim()
}

export class NpmRegistry implements RegistryClient {
  async getRepoUrl(packageName: string): Promise<string | null> {
    const url = `https://registry.npmjs.org/${encodeURIComponent(packageName)}`

    const res = await fetch(url)

    if (res.status === 404) {
      throw new Error(`Package "${packageName}" not found on npm`)
    }
    if (!res.ok) {
      throw new Error(`npm registry error ${res.status} for "${packageName}"`)
    }

    const data = (await res.json()) as NpmPackageResponse

    if (data.repository?.url) {
      return normalizeRepoUrl(data.repository.url)
    }

    if (data.homepage?.includes('github.com')) {
      return data.homepage
    }

    return null
  }
}
