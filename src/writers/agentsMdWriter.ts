import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'

const MARKER = '<!-- tapsrc:start -->'
const AGENTS_FILES = ['AGENTS.md', 'CLAUDE.md', '.agent-instructions.md']

const BLOCK = `<!-- tapsrc:start -->

## Package Source

This project uses \`tapsrc\` to store local copies of dependency source code in \`.tapsrc/\`.
Check \`.tapsrc/.tapsrc-manifest.json\` to see what packages are available and where they live.

When types or docs aren't enough to answer a question, read the source directly from \`.tapsrc/<package>/\`.

### Need a package that isn't there yet?

\`\`\`bash
tapsrc <package>              # npm            (e.g. tapsrc lodash)
tapsrc --gem <package>        # RubyGems       (e.g. tapsrc --gem rails)
tapsrc --pip <package>        # PyPI           (e.g. tapsrc --pip requests)
\`\`\`

<!-- tapsrc:end -->`

export async function updateAgentsMd(
  projectDir: string
): Promise<{ file: string; created: boolean }> {
  const existing = AGENTS_FILES.find((f) => existsSync(join(projectDir, f)))
  const targetFile = existing ?? 'AGENTS.md'
  const targetPath = join(projectDir, targetFile)

  if (!existsSync(targetPath)) {
    await writeFile(targetPath, `# AGENTS.md\n\n${BLOCK}\n`)
    return { file: targetFile, created: true }
  }

  const content = await readFile(targetPath, 'utf-8')

  // Already written — the manifest is the live index, nothing to update
  if (content.includes(MARKER)) {
    return { file: targetFile, created: false }
  }

  const suffix = content.endsWith('\n') ? '\n' : '\n\n'
  await writeFile(targetPath, content + suffix + BLOCK + '\n')
  return { file: targetFile, created: false }
}
