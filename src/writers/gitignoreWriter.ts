import { readFile, writeFile, appendFile } from 'fs/promises'
import { join, relative } from 'path'
import { existsSync } from 'fs'

export async function updateGitignore(projectDir: string, storageRoot: string): Promise<boolean> {
  const gitignorePath = join(projectDir, '.gitignore')
  const entry = relative(projectDir, storageRoot)

  if (existsSync(gitignorePath)) {
    const content = await readFile(gitignorePath, 'utf-8')
    const lines = content.split('\n').map((l) => l.trim())

    if (lines.some((l) => l === entry || l === `${entry}/`)) {
      return false // already present
    }

    const suffix = content.endsWith('\n') ? '' : '\n'
    await appendFile(gitignorePath, `${suffix}\n# tapsrc: package source references for AI agents\n${entry}/\n`)
  } else {
    await writeFile(gitignorePath, `# tapsrc: package source references for AI agents\n${entry}/\n`)
  }

  return true
}
