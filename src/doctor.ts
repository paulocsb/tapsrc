import { execa } from 'execa'
import { logger } from './utils/logger.js'

export async function runDoctor(): Promise<void> {
  let allGood = true

  // Node version
  const nodeVersion = process.version
  const major = parseInt(nodeVersion.slice(1))
  if (major >= 20) {
    logger.success(`Node.js ${nodeVersion}`)
  } else {
    logger.error(`Node.js ${nodeVersion} — requires >= 20`)
    allGood = false
  }

  // git
  try {
    const { stdout } = await execa('git', ['--version'])
    logger.success(stdout.trim())
  } catch {
    logger.error('git not found — install git and ensure it is in your PATH')
    allGood = false
  }

  // network (quick npm registry ping)
  try {
    const res = await fetch('https://registry.npmjs.org/lodash/latest', { signal: AbortSignal.timeout(5000) })
    if (res.ok) {
      logger.success('npm registry reachable')
    } else {
      logger.warn(`npm registry returned ${res.status}`)
    }
  } catch {
    logger.error('npm registry unreachable — check your network connection')
    allGood = false
  }

  if (allGood) {
    logger.success('All checks passed')
  } else {
    process.exit(1)
  }
}
