import { execa } from 'execa'
import semver from 'semver'

function extractTags(lsRemoteOutput: string): string[] {
  return lsRemoteOutput
    .split('\n')
    .filter((line) => line.includes('refs/tags/') && !line.includes('^{}'))
    .map((line) => line.split('\t')[1]?.replace('refs/tags/', '') ?? '')
    .filter(Boolean)
}

export async function resolveTag(repoUrl: string, version: string): Promise<string | null> {
  const { stdout } = await execa('git', ['ls-remote', '--tags', repoUrl])
  const tags = extractTags(stdout)

  // Exact match first
  for (const candidate of [`v${version}`, version]) {
    if (tags.includes(candidate)) return candidate
  }

  // Semver fallback
  const cleaned = semver.clean(version)
  if (!cleaned) return null

  for (const tag of tags) {
    const tagCleaned = semver.clean(tag.replace(/^v/, ''))
    if (tagCleaned === cleaned) return tag
  }

  return null
}

export async function listRecentTags(repoUrl: string, limit = 5): Promise<string[]> {
  const { stdout } = await execa('git', [
    'ls-remote',
    '--tags',
    '--sort=-version:refname',
    repoUrl,
  ])
  return extractTags(stdout).slice(0, limit)
}
