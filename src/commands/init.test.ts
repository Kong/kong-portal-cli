import { test } from '../test'
import { mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { setTimeout as delay } from 'timers/promises'
import init from './init'

test('init creates a workspace config and preserves an existing one', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-init-'))
  t.chdir(cwd)
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))

  await init({ workspace: 'example' })
  await delay(25)
  const path = join(cwd, 'workspaces', 'example', 'cli.conf.yaml')
  const contents = await readFile(path, 'utf8')
  t.match(contents, /kong_admin_url: http:\/\/localhost:8001/)
  t.match(contents, /kong_admin_token: ''/)

  await writeFile(path, 'kong_admin_url: http://custom.example.com\n')
  await init({ workspace: 'example' })
  t.equal(await readFile(path, 'utf8'), 'kong_admin_url: http://custom.example.com\n')
  t.end()
})
