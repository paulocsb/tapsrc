import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { fetchPackage, listFetched } from './core.js'

const DEFAULT_OUTPUT = '.tapsrc'

export async function runServer(): Promise<void> {
  const server = new McpServer({
    name: 'tapsrc',
    version: '0.1.0',
  })

  server.tool(
    'fetch_source',
    'Fetch the source code of a package so you can read its implementation',
    {
      package: z.string().describe('Package name (e.g. lodash, rails, requests)'),
      registry: z
        .enum(['npm', 'gem', 'pip'])
        .optional()
        .describe('Registry to use. Defaults to npm if omitted'),
      dir: z
        .string()
        .optional()
        .describe('Absolute path to the project directory. Defaults to cwd'),
      force: z
        .boolean()
        .optional()
        .describe('Re-fetch even if already stored'),
    },
    async ({ package: packageName, registry = 'npm', dir, force = false }) => {
      const projectDir = dir ?? process.cwd()

      try {
        const result = await fetchPackage(packageName, registry, {
          dir: projectDir,
          output: DEFAULT_OUTPUT,
          force,
          dryRun: false,
        })

        if (!result) {
          return {
            content: [
              {
                type: 'text' as const,
                text: `Failed to fetch source for "${packageName}". The package may not have a public repository.`,
              },
            ],
          }
        }

        return {
          content: [
            {
              type: 'text' as const,
              text: `Source fetched at \`${result.storagePath}\` (tag: ${result.tag}). You can now read files from that directory.`,
            },
          ],
        }
      } catch (err) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
          isError: true,
        }
      }
    }
  )

  server.tool(
    'list_sources',
    'List all packages whose source has already been fetched',
    {
      dir: z
        .string()
        .optional()
        .describe('Absolute path to the project directory. Defaults to cwd'),
    },
    async ({ dir }) => {
      const projectDir = dir ?? process.cwd()
      const manifest = await listFetched(projectDir, DEFAULT_OUTPUT)
      const packages = Object.entries(manifest.packages)

      if (packages.length === 0) {
        return {
          content: [
            {
              type: 'text' as const,
              text: 'No packages fetched yet. Use fetch_source to fetch one.',
            },
          ],
        }
      }

      const lines = packages.map(
        ([name, entry]) =>
          `- \`${name}\` @ ${entry.resolvedTag} → \`${entry.storagePath}/\``
      )

      return {
        content: [
          {
            type: 'text' as const,
            text: `Fetched packages:\n\n${lines.join('\n')}`,
          },
        ],
      }
    }
  )

  const transport = new StdioServerTransport()
  await server.connect(transport)
}
