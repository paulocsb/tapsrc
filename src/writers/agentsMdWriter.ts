import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'

const MARKER = '<!-- tapsrc -->'
const AGENTS_FILES = ['AGENTS.md', 'CLAUDE.md', '.agent-instructions.md']

function buildBlock(storageDir: string): string {
  return `## Package Source References (tapsrc)

Source code for referenced packages is stored in \`${storageDir}/\`.
See \`${storageDir}/.tapsrc-manifest.json\` for the full index of available packages and their local paths.

${MARKER}`
}

export async function updateAgentsMd(
  projectDir: string,
  storageDir: string
): Promise<{ file: string; created: boolean }> {
  const existing = AGENTS_FILES.find((f) => existsSync(join(projectDir, f)))
  const targetFile = existing ?? 'AGENTS.md'
  const targetPath = join(projectDir, targetFile)

  const block = buildBlock(storageDir)

  if (!existsSync(targetPath)) {
    await writeFile(targetPath, `${block}\n`)
    return { file: targetFile, created: true }
  }

  const content = await readFile(targetPath, 'utf-8')

  // Already written — don't touch it
  if (content.includes(MARKER)) {
    return { file: targetFile, created: false }
  }

  const suffix = content.endsWith('\n') ? '\n' : '\n\n'
  await writeFile(targetPath, content + suffix + block + '\n')
  return { file: targetFile, created: false }
}
