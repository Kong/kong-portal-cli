import tap from 'tap'
import { execFile } from 'child_process'
import { mkdtemp, readFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'

const execute = promisify(execFile)
const cli = join(process.cwd(), 'bin', 'src', 'portal.js')

tap.before(async () => {
  await execute(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'])
})

const expectMissingWorkspace = async (promise: Promise<unknown>): Promise<void> => {
  try {
    await promise
    throw new Error('Expected command to fail')
  } catch (error) {
    const result = error as { stdout: string; stderr: string }
    if (!`${result.stdout}${result.stderr}`.includes('No workspace named')) throw error
  }
}

tap.test('CLI exposes help, version aliases, and command-specific help', async (t) => {
  for (const flag of ['--version', '-v', '-V']) {
    const { stdout, stderr } = await execute(process.execPath, [cli, flag])
    t.match(stdout, /Kong Portal CLI Tool, version 3\.6\.4/)
    t.equal(stderr, '')
  }
  for (const flag of ['--help', '-h', '-H']) {
    const { stdout } = await execute(process.execPath, [cli, flag])
    t.match(stdout, /portal deploy/)
    t.match(stdout, /portal sync/)
    t.match(stdout, /portal fetch/)
  }
  const { stdout } = await execute(process.execPath, [cli, 'deploy', '--help'])
  t.match(stdout, /--preserve/)
  t.match(stdout, /--skip-path/)
  t.end()
})

tap.test('CLI initializes workspaces and rejects invalid invocations', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-cli-'))
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))
  await execute(process.execPath, [cli, 'init', 'example'], { cwd })
  t.match(await readFile(join(cwd, 'workspaces', 'example', 'cli.conf.yaml'), 'utf8'), /kong_admin_url/)

  await expectMissingWorkspace(execute(process.execPath, [cli, 'config', 'missing'], { cwd }))
  await t.rejects(execute(process.execPath, [cli, 'deploy'], { cwd }))
  await t.rejects(execute(process.execPath, [cli, 'unknown'], { cwd }))
  t.end()
})

tap.test('CLI parses boolean and repeated path flags', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-cli-'))
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))
  const args = ['example', '-P', '-D', '-I', '-S', 'content', '-S', 'themes']
  await expectMissingWorkspace(execute(process.execPath, [cli, 'deploy', ...args], { cwd }))
  await expectMissingWorkspace(
    execute(process.execPath, [cli, 'sync', 'example', '-W', '-v', '-D', '-I', '-S', 'content', '-S', 'themes'], {
      cwd,
    }),
  )
  await expectMissingWorkspace(execute(process.execPath, [cli, 'fetch', 'example', '-K', '-D', '-I'], { cwd }))
  t.end()
})
