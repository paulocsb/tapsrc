import { Command } from 'commander'
import { existsSync } from 'fs'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { runDoctor } from './doctor.js'
import { runServer } from './server.js'
import { fetchPackage, type Registry } from './core.js'
import { readGemfileLockDeps } from './detectors/ruby.js'
import { readPythonDeps } from './detectors/python.js'
import { getStorageRoot } from './storage/layout.js'
import { updateGitignore } from './writers/gitignoreWriter.js'
import { updateAgentsMd } from './writers/agentsMdWriter.js'
import { logger } from './utils/logger.js'
import { confirm } from './utils/prompt.js'

interface Options {
  all: boolean
  npm: boolean
  gem: boolean
  pip: boolean
  dir: string
  output: string
  gitignore: boolean
  agentsMd: boolean
  dryRun: boolean
  yes: boolean
  force: boolean
}

function detectRegistry(projectDir: string): Registry | null {
  const hasNode = existsSync(join(projectDir, 'package.json'))
  const hasRuby = existsSync(join(projectDir, 'Gemfile'))
  const hasPython =
    existsSync(join(projectDir, 'requirements.txt')) ||
    existsSync(join(projectDir, 'Pipfile'))
  const signals = [hasNode, hasRuby, hasPython].filter(Boolean).length
  if (signals > 1) return null
  if (hasNode) return 'npm'
  if (hasRuby) return 'gem'
  if (hasPython) return 'pip'
  return null
}

async function readPackageJsonDeps(projectDir: string): Promise<string[]> {
  const pkgPath = join(projectDir, 'package.json')
  if (!existsSync(pkgPath)) throw new Error(`No package.json found in ${projectDir}`)
  const content = await readFile(pkgPath, 'utf-8')
  const pkg = JSON.parse(content) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  return [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ]
}

async function runSideEffects(projectDir: string, opts: Options): Promise<void> {
  const storageRoot = getStorageRoot(projectDir, opts.output)

  if (opts.gitignore !== false) {
    if (!opts.dryRun) {
      const shouldUpdate = opts.yes || (await confirm(`Add ${opts.output}/ to .gitignore?`))
      if (shouldUpdate) {
        const updated = await updateGitignore(projectDir, storageRoot)
        if (updated) logger.success('.gitignore updated')
        else logger.info('.gitignore already contains the entry')
      }
    } else {
      logger.dry(`Would update .gitignore with ${opts.output}/`)
    }
  }

  if (opts.agentsMd !== false) {
    if (!opts.dryRun) {
      const shouldUpdate = opts.yes || (await confirm('Update AGENTS.md / CLAUDE.md?'))
      if (shouldUpdate) {
        const { file, created } = await updateAgentsMd(projectDir, opts.output)
        logger.success(`${file} ${created ? 'created' : 'updated'}`)
      }
    } else {
      logger.dry('Would update AGENTS.md / CLAUDE.md')
    }
  }
}

async function main(): Promise<void> {
  const program = new Command()

  program
    .name('tapsrc')
    .description('Fetch package source code for AI coding agents')
    .version('0.1.0')
    .argument('[packages...]', 'Package names to fetch')
    .option('--npm', 'Use npm registry')
    .option('--gem', 'Use RubyGems registry')
    .option('--pip', 'Use PyPI registry')
    .option('--all', 'Fetch all direct dependencies from manifest file')
    .option('--dir <path>', 'Target project directory', process.cwd())
    .option('--output <dir>', 'Storage directory name', '.tapsrc')
    .option('--no-gitignore', 'Skip .gitignore update')
    .option('--no-agents-md', 'Skip AGENTS.md / CLAUDE.md update')
    .option('--dry-run', 'Show what would be fetched without doing it')
    .option('-y, --yes', 'Auto-confirm all prompts')
    .option('--force', 'Re-fetch even if already stored')
    .action(async (packages: string[], opts: Options) => {
      const projectDir = opts.dir

      if (!existsSync(projectDir)) {
        logger.error(`Project directory not found: ${projectDir}`)
        process.exit(1)
      }

      const registryFlags = [opts.npm, opts.gem, opts.pip].filter(Boolean).length
      if (registryFlags > 1) {
        logger.error('Cannot use more than one registry flag at a time')
        process.exit(1)
      }

      if (opts.all && packages.length > 0) {
        logger.error('Cannot use --all together with explicit package names')
        process.exit(1)
      }

      // Resolve registry
      let registry: Registry
      if (opts.gem) registry = 'gem'
      else if (opts.pip) registry = 'pip'
      else if (opts.npm) registry = 'npm'
      else {
        const detected = detectRegistry(projectDir)
        if (!detected) {
          logger.error('Could not detect project type. Use --npm, --gem, or --pip.')
          process.exit(1)
        }
        registry = detected
      }

      // Resolve targets
      const sourceFile = { npm: 'package.json', gem: 'Gemfile.lock', pip: 'Pipfile / requirements.txt' }
      let targets: string[] = packages
      if (opts.all) {
        try {
          if (registry === 'gem') targets = await readGemfileLockDeps(projectDir)
          else if (registry === 'pip') targets = await readPythonDeps(projectDir)
          else targets = await readPackageJsonDeps(projectDir)
        } catch (err) {
          logger.error(err instanceof Error ? err.message : String(err))
          process.exit(1)
        }
        logger.info(`Found ${targets.length} packages in ${sourceFile[registry]}`)
      }

      if (targets.length === 0) {
        logger.error('No packages specified. Provide package names or use --all.')
        process.exit(1)
      }

      for (const pkg of targets) {
        try {
          await fetchPackage(pkg, registry, {
            dir: projectDir,
            output: opts.output,
            force: opts.force,
            dryRun: opts.dryRun,
          })
        } catch (err) {
          logger.error(`${pkg}: ${err instanceof Error ? err.message : String(err)}`)
        }
      }

      await runSideEffects(projectDir, opts)
    })

  program
    .command('serve')
    .description('Start the MCP server (stdio transport)')
    .action(runServer)

  program
    .command('doctor')
    .description('Check environment dependencies')
    .action(runDoctor)

  await program.parseAsync(process.argv)
}

main().catch((err) => {
  logger.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
