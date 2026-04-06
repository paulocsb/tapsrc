import chalk from 'chalk'

export const logger = {
  step: (msg: string) => console.log(chalk.blue('→'), msg),
  success: (msg: string) => console.log(chalk.green('✓'), msg),
  error: (msg: string) => console.error(chalk.red('✗'), msg),
  warn: (msg: string) => console.warn(chalk.yellow('⚠'), msg),
  info: (msg: string) => console.log(chalk.gray('·'), msg),
  dry: (msg: string) => console.log(chalk.cyan('[dry-run]'), msg),
}
