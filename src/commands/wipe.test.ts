import { test } from '../test'
import { UsageError } from 'clipanion'
import wipe from './wipe'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'
import FileResource from '../core/HTTP/Resources/FileResource'

test('wipe deletes remote files while honoring spec and path filters', async (t) => {
  const originalInit = Workspace.init
  const originalGet = RestClient.prototype.getAllFiles
  const originalDelete = RestClient.prototype.deleteFile
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.getAllFiles = originalGet
    RestClient.prototype.deleteFile = originalDelete
  })

  Workspace.init = async () =>
    ({
      name: 'example',
      config: { ignoreSpecs: true, skipPaths: ['content/private'], kongAdminUrl: 'http://localhost' },
    }) as Workspace
  RestClient.prototype.getAllFiles = async () => [
    new FileResource({ path: 'content/public.html' }),
    new FileResource({ path: 'content/private.html' }),
    new FileResource({ path: 'specs/openapi.yaml' }),
    new FileResource({ id: 'missing-path' }),
  ]
  const deleted: (string | undefined)[] = []
  RestClient.prototype.deleteFile = async (file) => {
    deleted.push(file.path)
  }

  await wipe({ workspace: 'example', ignoreSpecs: true, skipPath: ['content/private'] })
  t.same(deleted, ['content/public.html', undefined])
  t.end()
})

test('wipe handles remote errors and missing workspaces', async (t) => {
  const originalInit = Workspace.init
  const originalGet = RestClient.prototype.getAllFiles
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.getAllFiles = originalGet
  })
  Workspace.init = async () => ({ name: 'example', config: { kongAdminUrl: 'http://localhost' } }) as Workspace
  RestClient.prototype.getAllFiles = async () => {
    throw new Error('unavailable')
  }
  await t.resolves(wipe({ workspace: 'example' }))
  Workspace.init = async () => {
    throw new Error('missing')
  }
  await t.rejects(wipe({ workspace: 'missing' }), UsageError)
  t.end()
})
