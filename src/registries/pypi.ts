import type { RegistryClient } from './types.js'

interface PyPIResponse {
  info: {
    project_urls?: Record<string, string> | null
    home_page?: string | null
  }
}

const REPO_URL_KEYS = ['Source', 'Repository', 'Source Code', 'Code', 'Homepage']

function normalizeRepoUrl(url: string): string {
  return url.replace(/\.git$/, '').trim()
}

function extractRepoUrl(projectUrls: Record<string, string>): string | null {
  for (const key of REPO_URL_KEYS) {
    const url = projectUrls[key]
    if (url?.includes('github.com') || url?.includes('gitlab.com')) {
      return normalizeRepoUrl(url)
    }
  }
  return null
}

export class PyPIRegistry implements RegistryClient {
  async getRepoUrl(packageName: string): Promise<string | null> {
    const url = `https://pypi.org/pypi/${encodeURIComponent(packageName)}/json`

    const res = await fetch(url, {
      headers: { 'User-Agent': 'tapsrc/0.1.0 (https://github.com/tapsrc/tapsrc)' },
    })

    if (res.status === 404) {
      throw new Error(`Package "${packageName}" not found on PyPI`)
    }
    if (!res.ok) {
      throw new Error(`PyPI registry error ${res.status} for "${packageName}"`)
    }

    const data = (await res.json()) as PyPIResponse

    if (data.info.project_urls) {
      const repoUrl = extractRepoUrl(data.info.project_urls)
      if (repoUrl) return repoUrl
    }

    if (data.info.home_page && (
      data.info.home_page.includes('github.com') ||
      data.info.home_page.includes('gitlab.com')
    )) {
      return normalizeRepoUrl(data.info.home_page)
    }

    return null
  }
}
