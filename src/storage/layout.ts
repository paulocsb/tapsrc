import { readFile, writeFile, mkdir } from 'fs/promises'
import { join } from 'path'

export interface ManifestEntry {
  registry: string
  detectedVersion: string | null
  resolvedTag: string
  repoUrl: string
  storagePath: string
  fetchedAt: string
}

export interface Manifest {
  version: 1
  packages: Record<string, ManifestEntry>
}

const MANIFEST_FILE = '.tapsrc-manifest.json'

export function getStorageRoot(projectDir: string, outputDir = '.tapsrc'): string {
  return join(projectDir, outputDir)
}

export function getPackageDir(storageRoot: string, packageName: string): string {
  return join(storageRoot, packageName)
}

export async function readManifest(storageRoot: string): Promise<Manifest> {
  try {
    const content = await readFile(join(storageRoot, MANIFEST_FILE), 'utf-8')
    return JSON.parse(content) as Manifest
  } catch {
    return { version: 1, packages: {} }
  }
}

export async function writeManifest(storageRoot: string, manifest: Manifest): Promise<void> {
  await mkdir(storageRoot, { recursive: true })
  await writeFile(
    join(storageRoot, MANIFEST_FILE),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf-8'
  )
}

export async function upsertManifestEntry(
  storageRoot: string,
  packageName: string,
  entry: ManifestEntry
): Promise<void> {
  const manifest = await readManifest(storageRoot)
  manifest.packages[packageName] = entry
  await writeManifest(storageRoot, manifest)
}

export async function getManifestEntry(
  storageRoot: string,
  packageName: string
): Promise<ManifestEntry | null> {
  const manifest = await readManifest(storageRoot)
  return manifest.packages[packageName] ?? null
}
