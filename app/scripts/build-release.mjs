import { execFileSync, spawnSync } from 'node:child_process'

const tag = process.argv[2]
if (!tag || process.argv.length !== 3 || !/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag)) {
  console.error('Usage: npm run build:release -- v1.2.3')
  process.exit(1)
}

try {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  const tags = git('tag', '--points-at', 'HEAD', '--list', 'v[0-9]*').split('\n').filter(Boolean)
  if (tags.length !== 1 || tags[0] !== tag || git('rev-parse', `refs/tags/${tag}^{commit}`) !== git('rev-parse', 'HEAD')) {
    throw new Error('HEAD must have exactly the requested release tag.')
  }
  if (git('status', '--porcelain', '--untracked-files=normal')) {
    throw new Error('The working tree must be clean for a release build.')
  }
} catch (error) {
  console.error(`Release build refused: ${error.message}`)
  process.exit(1)
}

const result = spawnSync('npm', ['run', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_APP_VERSION: tag },
})
if (result.error) console.error(result.error.message)
process.exit(result.status ?? 1)
