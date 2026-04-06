import { existsSync } from 'fs'
import { mkdir, rm } from 'fs/promises'
import { relative } from 'path'
import { NpmRegistry } from './registries/npm.js'
import { RubyGemsRegistry } from './registries/rubygems.js'
import { PyPIRegistry } from './registries/pypi.js'
import { NodeVersionDetector } from './detectors/node.js'
import { RubyVersionDetector } from './detectors/ruby.js'
import { PythonVersionDetector } from './detectors/python.js'
import { resolveTag, listRecentTags } from './fetcher/tagResolver.js'
import { cloneAtTag } from './fetcher/gitFetcher.js'
import {
  getStorageRoot,
  getPackageDir,
  getManifestEntry,
  readManifest,
  upsertManifestEntry,
} from './storage/layout.js'
import { logger } from './utils/logger.js'
import type { RegistryClient } from './registries/types.js'
import type { VersionDetector } from './detectors/types.js'
import type { Manifest } from './storage/layout.js'

export type Registry = 'npm' | 'gem' | 'pip'

export interface FetchOptions {
  dir: string
  output: string
  force: boolean
  dryRun: boolean
}

export function getRegistryClient(registry: Registry): RegistryClient {
  if (registry === 'gem') return new RubyGemsRegistry()
  if (registry === 'pip') return new PyPIRegistry()
  return new NpmRegistry()
}

export function getVersionDetector(registry: Registry): VersionDetector {
  if (registry === 'gem') return new RubyVersionDetector()
  if (registry === 'pip') return new PythonVersionDetector()
  return new NodeVersionDetector()
}

export function registryLabel(registry: Registry): string {
  if (registry === 'gem') return 'RubyGems'
  if (registry === 'pip') return 'PyPI'
  return 'npm'
}

export async function fetchPackage(
  packageName: string,
  registry: Registry,
  options: FetchOptions
): Promise<{ storagePath: string; tag: string } | null> {
  const { dir: projectDir, output, force, dryRun } = options
  const storageRoot = getStorageRoot(projectDir, output)
  const packageDir = getPackageDir(storageRoot, packageName)
  const relativeStoragePath = relative(projectDir, packageDir)

  logger.step(`Fetching ${packageName}`)

  if (!force) {
    const existing = await getManifestEntry(storageRoot, packageName)
    if (existing && existsSync(packageDir)) {
      logger.info(`Already fetched at ${relativeStoragePath} (${existing.resolvedTag}) — use --force to re-fetch`)
      return { storagePath: relativeStoragePath, tag: existing.resolvedTag }
    }
  }

  const client = getRegistryClient(registry)
  logger.info(`Querying ${registryLabel(registry)} registry...`)
  const repoUrl = await client.getRepoUrl(packageName)
  if (!repoUrl) {
    logger.error(`No repository URL found for "${packageName}" — cannot fetch source`)
    return null
  }
  logger.info(`Repository: ${repoUrl}`)

  const detector = getVersionDetector(registry)
  const version = await detector.detect(packageName, projectDir)
  if (version) {
    logger.info(`Detected version: ${version}`)
  } else {
    logger.warn(`Could not detect installed version of "${packageName}" — will try latest tag`)
  }

  let tag: string | null = null
  if (version) {
    logger.info('Resolving git tag...')
    tag = await resolveTag(repoUrl, version)
  }

  if (!tag) {
    const recent = await listRecentTags(repoUrl)
    if (recent.length === 0) {
      logger.error(`No tags found in ${repoUrl}`)
      return null
    }
    logger.warn(`No exact tag match for version "${version ?? 'unknown'}"`)
    logger.info(`Most recent tags: ${recent.join(', ')}`)
    tag = recent[0]
    logger.info(`Using latest tag: ${tag}`)
  } else {
    logger.info(`Resolved tag: ${tag}`)
  }

  if (dryRun) {
    logger.dry(`Would clone ${repoUrl} @ ${tag} → ${relativeStoragePath}`)
    return { storagePath: relativeStoragePath, tag }
  }

  if (existsSync(packageDir)) {
    await rm(packageDir, { recursive: true, force: true })
  }
  await mkdir(packageDir, { recursive: true })
  await rm(packageDir, { recursive: true, force: true })

  logger.step(`Cloning ${repoUrl} @ ${tag}...`)
  try {
    await cloneAtTag(repoUrl, tag, packageDir)
  } catch (err) {
    logger.error(`Clone failed: ${err instanceof Error ? err.message : String(err)}`)
    return null
  }

  await upsertManifestEntry(storageRoot, packageName, {
    registry,
    detectedVersion: version,
    resolvedTag: tag,
    repoUrl,
    storagePath: relativeStoragePath,
    fetchedAt: new Date().toISOString(),
  })

  logger.success(`${packageName} → ${relativeStoragePath}`)
  return { storagePath: relativeStoragePath, tag }
}

export async function listFetched(projectDir: string, output: string): Promise<Manifest> {
  const storageRoot = getStorageRoot(projectDir, output)
  return readManifest(storageRoot)
}
