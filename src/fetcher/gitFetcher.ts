import { execa } from 'execa'
import { rm } from 'fs/promises'

export async function cloneAtTag(repoUrl: string, tag: string, destPath: string): Promise<void> {
  await execa('git', ['clone', '--depth', '1', '--branch', tag, repoUrl, destPath])
}

export async function removeDir(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true })
}
