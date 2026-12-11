import tap from 'tap'
import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { UsageError } from 'clipanion'
import deploy from './deploy'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'
import FileResource from '../core/HTTP/Resources/FileResource'

const setup = async (t): Promise<{ saved: FileResource[]; deleted: FileResource[] }> => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-deploy-'))
  const path = join(cwd, 'workspaces', 'example')
  for (const directory of ['content', 'specs', 'emails', 'themes/default/layouts', 'other']) {
    await mkdir(join(path, directory), { recursive: true })
  }
  for (const file of [
    'portal.conf.yaml',
    'content/index.html',
    'specs/openapi.yaml',
    'emails/welcome.html',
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
  const originalSave = RestClient.prototype.saveFile
  const originalGet = RestClient.prototype.getAllFiles
  const originalDelete = RestClient.prototype.deleteFile
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.saveFile = originalSave
    RestClient.prototype.getAllFiles = originalGet
    RestClient.prototype.deleteFile = originalDelete
  })
  RestClient.prototype.saveFile = async (file) => {
    saved.push(file)
  }
  RestClient.prototype.getAllFiles = async () => [new FileResource({ path: 'content/stale.html' })]
  RestClient.prototype.deleteFile = async (file) => {
    deleted.push(file)
  }
  return { saved, deleted }
}

tap.test('deploy uploads every file group with their contents', async (t) => {
  const { saved } = await setup(t)
  await deploy({ workspace: 'example', preserve: true })
  t.same(saved.map((file) => file.resource?.path || file.path).sort(), [
    'content/index.html',
    'emails/welcome.html',
    'other/readme.txt',
    'portal.conf.yaml',
    'specs/openapi.yaml',
    'themes/default/layouts/index.html',
  ])
  t.equal(saved.find((file) => file.path === 'content/index.html')?.contents, 'content/index.html')
  t.end()
})

tap.test('deploy honors skip paths and ignored specs', async (t) => {
  const { saved } = await setup(t)
  await deploy({ workspace: 'example', preserve: true, ignoreSpecs: true, skipPath: ['content', 'other'] })
  t.same(saved.map((file) => file.path).sort(), [
    'emails/welcome.html',
    'portal.conf.yaml',
    'themes/default/layouts/index.html',
  ])
  t.end()
})

tap.test('deploy wipes first unless preserve is set and propagates failures', async (t) => {
  const { saved, deleted } = await setup(t)
  await deploy({ workspace: 'example', preserve: false })
  t.same(
    deleted.map((file) => file.path),
    ['content/stale.html'],
  )
  t.equal(saved.length, 6)

  const originalSave = RestClient.prototype.saveFile
  RestClient.prototype.saveFile = async () => {
    throw new Error('upload failed')
  }
  t.teardown(() => {
    RestClient.prototype.saveFile = originalSave
  })
  await t.rejects(deploy({ workspace: 'example', preserve: true }), /upload failed/)
  t.end()
})

tap.test('deploy reports a missing workspace', async (t) => {
  const originalInit = Workspace.init
  t.teardown(() => {
    Workspace.init = originalInit
  })
  Workspace.init = async () => {
    throw new Error('missing')
  }
  await t.rejects(deploy({ workspace: 'missing', preserve: true }), UsageError)
  t.end()
})
