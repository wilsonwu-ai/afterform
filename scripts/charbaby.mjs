import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
if (args[0] === 'build' && !args.includes('--cpu-only') && process.platform === 'darwin')
  args.push('--cpu-only')
const result = spawnSync('.tools/charbaby/.venv/bin/charbaby', args, {
  stdio: 'inherit',
  env: {
    ...process.env,
    BLENDER_USER_EXTENSIONS: resolve('.tools/extensions'),
    CHARBABY_FIT_DEVICE:
      process.env.CHARBABY_FIT_DEVICE || (process.platform === 'darwin' ? 'cpu' : 'auto'),
  },
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
