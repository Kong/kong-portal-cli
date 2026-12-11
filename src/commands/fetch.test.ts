import tap from 'tap'
import { createHash } from 'crypto'
import { mkdir, mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { setTimeout as delay } from 'timers/promises'
import { join } from 'path'
import { UsageError } from 'clipanion'
import fetch from './fetch'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'
import { FileResourceJSON } from '../core/HTTP/Resources/FileResource'

const createWorkspace = async (t): Promise<string> => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-fetch-'))
  const path = join(cwd, 'workspaces', 'example')
  await mkdir(path, { recursive: true })
  await writeFile(join(path, 'cli.conf.yaml'), 'kong_admin_url: http://localhost\n')
  t.chdir(cwd)
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))
  return path
}

const setup = async (t, response: FileResourceJSON[], config: Record<string, unknown> = {}): Promise<string> => {
  const path = await createWorkspace(t)
  const originalInit = Workspace.init
  const originalGet = RestClient.prototype.getAllFiles
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.getAllFiles = originalGet
  })
  const workspace = new Workspace('example')
  workspace.config.data = { kong_admin_url: 'http://localhost', ...config }
  Workspace.init = async () => workspace
  RestClient.prototype.getAllFiles = async () => response
  return path
}

tap.test('fetch adds new files and ignores specs when configured', async (t) => {
  const path = await setup(
    t,
    [
      { path: 'content/index.html', contents: '<h1>Portal</h1>' },
      { path: 'content/nested/info.txt', contents: 'info' },
      { path: 'specs/openapi.yaml', contents: 'openapi: 3.0.0' },
    ],
    { ignore_specs: true },
  )

  await fetch({ workspace: 'example', ignoreSpecs: true })
  await delay(25)
  t.equal(await readFile(join(path, 'content/index.html'), 'utf8'), '<h1>Portal</h1>')
  t.equal(await readFile(join(path, 'content/nested/info.txt'), 'utf8'), 'info')
  await t.rejects(readFile(join(path, 'specs/openapi.yaml'), 'utf8'))
  t.end()
})

tap.test('fetch preserves unchanged files and rewrites changed or encoded files', async (t) => {
  const bytes = Buffer.from([0, 1, 2, 255])
  const encoded = `data:image/png;base64,${bytes.toString('base64')}`
  const response = [
    { path: 'content/same.txt', contents: 'same', checksum: createHash('sha256').update('same').digest('hex') },
    { path: 'content/changed.txt', contents: 'new', checksum: createHash('sha256').update('new').digest('hex') },
    {
      path: 'themes/default/assets/pixel.png',
      contents: encoded,
      checksum: createHash('sha256').update(encoded).digest('hex'),
    },
  ]
  const path = await setup(t, response)
  await mkdir(join(path, 'content'), { recursive: true })
  await mkdir(join(path, 'themes/default/assets'), { recursive: true })
  await writeFile(join(path, 'content/same.txt'), 'same')
  await writeFile(join(path, 'content/changed.txt'), 'old')
  await writeFile(join(path, 'themes/default/assets/pixel.png'), bytes)

  await fetch({ workspace: 'example', keepEncode: false })
  await delay(25)
  t.equal(await readFile(join(path, 'content/same.txt'), 'utf8'), 'same')
  t.equal(await readFile(join(path, 'content/changed.txt'), 'utf8'), 'new')
  t.same(await readFile(join(path, 'themes/default/assets/pixel.png')), bytes)
  t.end()
})

tap.test('fetch keepEncode currently writes binary assets using the raw data URI decoder', async (t) => {
  const bytes = Buffer.from([0, 1, 2, 255])
  const encoded = `data:image/png;base64,${bytes.toString('base64')}`
  const path = await setup(t, [
    {
      path: 'themes/default/assets/pixel.png',
      contents: encoded,
      checksum: createHash('sha256').update(encoded).digest('hex'),
    },
  ])
  await mkdir(join(path, 'themes/default/assets'), { recursive: true })
  await writeFile(join(path, 'themes/default/assets/pixel.png'), bytes)

  await fetch({ workspace: 'example', keepEncode: true })
  await delay(25)
  t.same(await readFile(join(path, 'themes/default/assets/pixel.png')), bytes)
  t.end()
})

tap.test('fetch reports missing workspaces and tolerates request failures', async (t) => {
  const originalInit = Workspace.init
  const originalGet = RestClient.prototype.getAllFiles
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.getAllFiles = originalGet
  })
  Workspace.init = async () => {
    throw new Error('missing')
  }
  await t.rejects(fetch({ workspace: 'missing' }), UsageError)

  Workspace.init = async () => {
    const workspace = new Workspace('example')
    workspace.config.data = { kong_admin_url: 'http://localhost' }
    return workspace
  }
  RestClient.prototype.getAllFiles = async () => {
    throw new Error('unavailable')
  }
  await t.resolves(fetch({ workspace: 'example' }))
  t.end()
})
