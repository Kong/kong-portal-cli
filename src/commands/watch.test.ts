import tap from 'tap'
import * as chokidar from 'chokidar'
import { EventEmitter } from 'events'
import { mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import deploy from './deploy'
import sync from './sync'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'

const setupWatch = async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-watch-'))
  const path = join(cwd, 'workspaces', 'example')
  await writeFile(join(path, 'cli.conf.yaml'), '', { flag: 'wx' }).catch(async () => {
    const { mkdir } = await import('fs/promises')
    await mkdir(path, { recursive: true })
    await writeFile(join(path, 'cli.conf.yaml'), 'kong_admin_url: http://localhost\n')
  })
  await writeFile(join(path, 'portal.conf.yaml'), 'portal')
  t.chdir(cwd)
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))

  const watcher = new EventEmitter()
  const originalWatch = chokidar.watch
  const originalInit = Workspace.init
  const originalSave = RestClient.prototype.saveFile
  const originalGet = RestClient.prototype.getAllFiles
  t.teardown(() => {
    Object.assign(chokidar, { watch: originalWatch })
    Workspace.init = originalInit
    RestClient.prototype.saveFile = originalSave
    RestClient.prototype.getAllFiles = originalGet
  })
  Object.assign(chokidar, {
    watch: () => {
      t.teardown(() => watcher.removeAllListeners())
      return watcher
    },
  })
  RestClient.prototype.getAllFiles = async () => []
  const saved: string[] = []
  const uploads = new Map<string, () => void>()
  RestClient.prototype.saveFile = async (file) => {
    saved.push(file.path || '')
    uploads.get(file.path || '')?.()
  }
  const nextUpload = (): Promise<void> => new Promise((resolve) => uploads.set('portal.conf.yaml', resolve))
  Workspace.init = async () => {
    const workspace = new Workspace('example')
    await workspace.config.load()
    await workspace.portalConfig.load()
    await workspace.routerConfig.load()
    return workspace
  }
  return { watcher, saved, nextUpload }
}

tap.test('deploy watch redeploys only the changed file', async (t) => {
  const { watcher, saved, nextUpload } = await setupWatch(t)
  await deploy({ workspace: 'example', preserve: true, watch: true })
  t.equal(saved.length, 1)

  const upload = nextUpload()
  watcher.emit('change', 'portal.conf.yaml', { isFile: () => true })
  await upload
  t.equal(saved.length, 2)
  t.equal(saved[1], 'portal.conf.yaml')
  t.end()
})

tap.test('sync watch resynchronizes after a file change', async (t) => {
  const { watcher, saved, nextUpload } = await setupWatch(t)
  await sync({ workspace: 'example', watch: true })
  t.equal(saved.length, 1)

  const upload = nextUpload()
  watcher.emit('change', 'portal.conf.yaml', { isFile: () => true })
  await upload
  t.equal(saved.length, 2)
  t.equal(saved[1], 'portal.conf.yaml')
  t.end()
})
