import type { RegistryClient } from './types.js'

function normalizeRepoUrl(url: string): string {
  // Strip /tree/<ref> and /blob/<ref> suffixes that some gems include in source_code_uri
  return url.replace(/\/(tree|blob)\/[^/]+.*$/, '').replace(/\.git$/, '').trim()
}

interface RubyGemsResponse {
  source_code_uri?: string | null
  homepage_uri?: string | null
}

export class RubyGemsRegistry implements RegistryClient {
  async getRepoUrl(gemName: string): Promise<string | null> {
    const url = `https://rubygems.org/api/v1/gems/${encodeURIComponent(gemName)}.json`

    const res = await fetch(url, {
      headers: { 'User-Agent': 'tapsrc/0.1.0 (https://github.com/tapsrc/tapsrc)' },
    })

    if (res.status === 404) {
      throw new Error(`Gem "${gemName}" not found on RubyGems`)
    }
    if (!res.ok) {
      throw new Error(`RubyGems registry error ${res.status} for "${gemName}"`)
    }

    const data = (await res.json()) as RubyGemsResponse

    if (data.source_code_uri) return normalizeRepoUrl(data.source_code_uri)
    if (data.homepage_uri?.includes('github.com')) return normalizeRepoUrl(data.homepage_uri)

    return null
  }
}
