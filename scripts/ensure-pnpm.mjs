const agent = process.env.npm_config_user_agent ?? ''

if (!agent.startsWith('pnpm/')) {
  console.error(
    'tabclash uses pnpm. Run `pnpm install` instead (see README.md).',
  )
  process.exit(1)
}
