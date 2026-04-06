# tapsrc

Fetch package source code so AI coding agents can reference real implementations — not just types or documentation.

## Why

Reading types tells you what a function accepts. Reading docs tells you what it's supposed to do. Neither tells you how it actually works.

When you're deep in a debugging session or trying to understand why a library behaves unexpectedly, the source code is the only thing that doesn't lie. `tapsrc` fetches it at the exact version you have installed and puts it somewhere your agent can find it.

## Requirements

- Node.js >= 20 (use `.nvmrc` — run `nvm use` in this project)
- git in PATH

## Installation

### Global (recommended)

```bash
npm install -g tapsrc
# or
pnpm add -g tapsrc
```

### From source

```bash
git clone https://github.com/your-username/tapsrc
cd tapsrc
nvm use
pnpm install
pnpm build
npm install -g .
```

## Usage

Run inside your project directory.

```bash
# Fetch a single package
tapsrc lodash

# Fetch multiple packages
tapsrc lodash axios react

# Fetch all dependencies from package.json
tapsrc --all

# Fetch a scoped package
tapsrc @radix-ui/react-dialog

# Explicit registry
tapsrc --gem rails sidekiq
tapsrc --pip requests fastapi
tapsrc --npm lodash

# Preview without doing anything
tapsrc lodash --dry-run

# Skip prompts (CI / scripts)
tapsrc lodash --yes

# Re-fetch even if already stored
tapsrc lodash --force

# Check environment dependencies
tapsrc doctor
```

## What it does

1. Queries the registry for the package's repository URL
2. Detects the installed version from your lock file
3. Resolves the matching git tag
4. Shallow-clones the repository at that tag into `.tapsrc/<package>/`
5. Updates `.gitignore` to exclude `.tapsrc/`
6. Creates or updates `AGENTS.md` with instructions for your agent

## Output

```
your-project/
└── .tapsrc/
    ├── .tapsrc-manifest.json
    ├── lodash/
    ├── axios/
    └── @radix-ui/
        └── react-dialog/
```

## Agent context

After fetching, `tapsrc` writes a managed block into `AGENTS.md` (or `CLAUDE.md` if it exists) so your agent knows what's available and how to fetch more. The block is bounded by `<!-- tapsrc:start -->` and `<!-- tapsrc:end -->` markers — everything outside those markers is yours to edit freely.

The manifest at `.tapsrc/.tapsrc-manifest.json` is the machine-readable index your agent can query directly.

## Options

| Flag | Description | Default |
|------|-------------|---------|
| `--npm` | Use npm registry | auto-detected |
| `--gem` | Use RubyGems registry | auto-detected |
| `--pip` | Use PyPI registry | auto-detected |
| `--all` | Fetch all direct deps from manifest file | — |
| `--dir <path>` | Target project directory | cwd |
| `--output <dir>` | Storage directory name | `.tapsrc` |
| `--no-gitignore` | Skip `.gitignore` update | — |
| `--no-agents-md` | Skip `AGENTS.md` / `CLAUDE.md` update | — |
| `--dry-run` | Show plan without executing | — |
| `-y, --yes` | Auto-confirm all prompts | — |
| `--force` | Re-fetch even if already stored | — |

## MCP Server

`tapsrc` can run as an MCP server so your AI agent can fetch package source directly during a session — no manual CLI needed.

### Start the server

```bash
tapsrc serve
```

### Register with Claude Code

Add to your `claude_code_config.json`:

```json
{
  "mcpServers": {
    "tapsrc": {
      "command": "tapsrc",
      "args": ["serve"]
    }
  }
}
```

### Available tools

| Tool | Description |
|------|-------------|
| `fetch_source` | Fetch source for a package. Accepts `package`, `registry`, `dir`, `force` |
| `list_sources` | List all already-fetched packages and their local paths |

## Roadmap

- [x] npm support + `--all`
- [x] RubyGems + `Gemfile.lock`
- [x] PyPI + `Pipfile.lock` / `requirements.txt`
- [x] MCP server (`tapsrc serve`) with `fetch_source` and `list_sources` tools

## License

MIT
