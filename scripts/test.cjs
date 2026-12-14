const { spawn } = require('node:child_process')
const { mkdirSync } = require('node:fs')
const { readdirSync } = require('node:fs')
const { join } = require('node:path')

const findTests = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? findTests(path) : entry.name.endsWith('.test.ts') ? [path] : []
  })

if (process.argv.includes('--coverage')) {
  mkdirSync('.tap/report', { recursive: true })
}

const args = [
  '--test',
  ...(process.argv.includes('--coverage')
    ? [
        '--experimental-test-coverage',
        '--test-reporter=lcov',
        '--test-reporter-destination=.tap/report/lcov.info',
        '--test-reporter=spec',
        '--test-reporter-destination=stdout',
      ]
    : []),
  ...findTests('src'),
]

const child = spawn(process.execPath, [require.resolve('tsx/cli'), ...args], { stdio: 'inherit' })
child.on('error', (error) => {
  console.error(error)
  process.exitCode = 1
})
child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
  } else {
    process.exitCode = code ?? 1
  }
})
