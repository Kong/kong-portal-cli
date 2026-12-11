import tap from 'tap'
import { createHash } from 'crypto'
import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { UsageError } from 'clipanion'
import sync from './sync'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'
import FileResource, { FileResourceJSON } from '../core/HTTP/Resources/FileResource'

const setup = async (t, upstream: FileResourceJSON[], config: Record<string, unknown> = {}) => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-sync-'))
  const path = join(cwd, 'workspaces', 'example')
  for (const directory of ['content', 'specs', 'themes/default/layouts', 'other']) {
    await mkdir(join(path, directory), { recursive: true })
  }
  for (const file of [
    'portal.conf.yaml',
    'content/same.html',
    'content/changed.html',
    'content/new.html',
    'specs/openapi.yaml',
    'themes/default/layouts/index.html',
    'other/readme.txt',
  ]) {
    await writeFile(join(path, file), file)
  }
  await writeFile(join(path, 'cli.conf.yaml'), 'kong_admin_url: http://localhost\n')
  t.chdir(cwd)
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))

  const saved: FileResource[] = []
  const deleted: FileResource[] = []
  const originalInit = Workspace.init
  const originalGet = RestClient.prototype.getAllFiles
  const originalSave = RestClient.prototype.saveFile
  const originalDelete = RestClient.prototype.deleteFile
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.getAllFiles = originalGet
    RestClient.prototype.saveFile = originalSave
    RestClient.prototype.deleteFile = originalDelete
  })
  const workspace = new Workspace('example')
  workspace.config.data = { kong_admin_url: 'http://localhost', ...config }
  Workspace.init = async () => workspace
  RestClient.prototype.getAllFiles = async () => upstream.map((file) => new FileResource(file))
  RestClient.prototype.saveFile = async (file) => {
    saved.push(file)
  }
  RestClient.prototype.deleteFile = async (file) => {
    deleted.push(file)
  }
  return { saved, deleted }
}

tap.test('sync uploads only changed files and deletes stale remote files', async (t) => {
  const same = 'content/same.html'
  const { saved, deleted } = await setup(t, [
    { path: same, checksum: createHash('sha256').update(same).digest('hex') },
    { path: 'content/changed.html', checksum: 'old-checksum' },
    { path: 'content/stale.html' },
    { path: 'themes/default/layouts/stale.html' },
    { path: 'other/stale.txt' },
    { id: 'missing-path' },
  ])

  await sync({ workspace: 'example', verbose: true })
  t.same(saved.map((file) => file.path).sort(), [
    'content/changed.html',
    'content/new.html',
    'other/readme.txt',
    'portal.conf.yaml',
    'specs/openapi.yaml',
    'themes/default/layouts/index.html',
  ])
  t.same(deleted.map((file) => file.path).sort(), ['content/stale.html', 'themes/default/layouts/stale.html'])
  t.end()
})

tap.test('sync respects ignored specs and skip paths for both writes and deletes', async (t) => {
  const { saved, deleted } = await setup(
    t,
    [{ path: 'content/stale.html' }, { path: 'content/private/stale.html' }, { path: 'specs/stale.yaml' }],
    { ignore_specs: true, skip_paths: ['content/private', 'other'] },
  )

  await sync({ workspace: 'example', ignoreSpecs: true, skipPath: ['content/private', 'other'] })
  t.same(saved.map((file) => file.path).sort(), [
    'content/changed.html',
    'content/new.html',
    'content/same.html',
    'portal.conf.yaml',
    'themes/default/layouts/index.html',
  ])
  t.same(
    deleted.map((file) => file.path),
    ['content/stale.html'],
  )
  t.end()
})

tap.test('sync propagates failures and reports missing workspaces', async (t) => {
  const { saved } = await setup(t, [])
  const originalSave = RestClient.prototype.saveFile
  RestClient.prototype.saveFile = async () => {
    throw new Error('upload failed')
  }
  t.teardown(() => {
    RestClient.prototype.saveFile = originalSave
  })
  await t.rejects(sync({ workspace: 'example' }), /upload failed/)
  t.equal(saved.length, 0)

  const originalInit = Workspace.init
  Workspace.init = async () => {
    throw new Error('missing')
  }
  t.teardown(() => {
    Workspace.init = originalInit
  })
  await t.rejects(sync({ workspace: 'missing' }), UsageError)
  t.end()
})
