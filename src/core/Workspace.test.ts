import tap from 'tap'
import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import Workspace from './Workspace'
import WorkspaceTheme from './WorkspaceTheme'

const createWorkspace = async (t): Promise<string> => {
  const cwd = await mkdtemp(join(tmpdir(), 'portal-workspace-'))
  t.chdir(cwd)
  const path = join(cwd, 'workspaces', 'example')
  await mkdir(join(path, 'themes', 'default', 'assets', 'nested'), { recursive: true })
  await mkdir(join(path, 'themes', 'default', 'layouts'), { recursive: true })
  await mkdir(join(path, 'themes', 'default', 'partials'), { recursive: true })
  await mkdir(join(path, 'content'), { recursive: true })
  await writeFile(
    join(path, 'cli.conf.yaml'),
    'kong_admin_url: http://config.example.com\nkong_admin_token: config-token\n',
  )
  await writeFile(join(path, 'portal.conf.yaml'), 'theme:\n  name: default\n')
  await writeFile(join(path, 'router.conf.yaml'), 'enabled: true\n')
  await writeFile(join(path, 'themes', 'default', 'theme.conf.yaml'), 'name: default\n')
  await writeFile(join(path, 'themes', 'default', 'assets', 'nested', 'pixel.png'), Buffer.from([0, 1, 2]))
  await writeFile(join(path, 'themes', 'default', 'assets', '.DS_Store'), '')
  await writeFile(join(path, 'themes', 'default', 'layouts', 'index.html'), '<h1>Hello</h1>')
  await writeFile(join(path, 'themes', 'default', 'partials', 'header.html'), 'Header')
  await writeFile(join(path, 'content', 'index.html'), '<h1>Hello</h1>')
  await writeFile(join(path, '.DS_Store'), '')
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(cwd, { recursive: true, force: true })))
  return cwd
}

tap.test('Workspace scans nested files and loads themes', async (t) => {
  await createWorkspace(t)
  const workspace = await Workspace.init('example')

  t.same((await workspace.scan()).map((file) => file.resource.path).sort(), [
    'content/index.html',
    'portal.conf.yaml',
    'router.conf.yaml',
    'themes/default/assets/nested/pixel.png',
    'themes/default/layouts/index.html',
    'themes/default/partials/header.html',
    'themes/default/theme.conf.yaml',
  ])
  t.equal(workspace.getCurrentThemeName(), 'default')

  const theme = await workspace.getCurrentTheme()
  t.equal(theme.name, 'default')
  t.equal(theme.config.data.name, 'default')
  t.equal(theme.assets?.length, 1)
  t.equal(theme.layouts?.length, 1)
  t.equal(theme.partials?.length, 1)
  t.equal(await WorkspaceTheme.exists(workspace.path, 'default'), true)
  t.equal(await WorkspaceTheme.exists(workspace.path, 'missing'), false)
  t.same(
    (await workspace.getThemes()).map((item) => item.name),
    ['default'],
  )
  t.end()
})

tap.test('Workspace rejects a KONG_ADMIN_TOKEN_FILE inside the workspace', async (t) => {
  const cwd = await createWorkspace(t)
  const tokenFile = join(cwd, 'workspaces', 'example', 'token.txt')
  await writeFile(tokenFile, 'file-token\n')
  t.teardown(() => {
    delete process.env.KONG_ADMIN_TOKEN_FILE
  })
  process.env.KONG_ADMIN_TOKEN_FILE = tokenFile
  await t.rejects(Workspace.init('example'))
  t.end()
})

tap.test('Workspace rejects a KONG_ADMIN_TOKEN_FILE outside the workspace directory', async (t) => {
  const cwd = await createWorkspace(t)
  const tokenFile = join(cwd, 'token.txt')
  await writeFile(tokenFile, 'file-token\n')
  t.teardown(() => {
    delete process.env.KONG_ADMIN_TOKEN_FILE
  })
  process.env.KONG_ADMIN_TOKEN_FILE = tokenFile
  await t.rejects(Workspace.init('example'))
  t.end()
})

tap.test('Workspace loads configuration, environment overrides, and flags', async (t) => {
  const cwd = await createWorkspace(t)
  t.teardown(() => {
    delete process.env.KONG_ADMIN_URL
    delete process.env.KONG_ADMIN_TOKEN
    delete process.env.KONG_ADMIN_TOKEN_FILE
  })
  process.env.KONG_ADMIN_URL = 'http://environment.example.com'
  process.env.KONG_ADMIN_TOKEN = 'environment-token'

  t.equal(await Workspace.exists('example'), true)
  t.equal(
    await Workspace.init('missing').then(
      () => true,
      () => false,
    ),
    false,
  )

  const workspace = await Workspace.init('example', true, true, ['specs/private'])
  t.equal(workspace.config.kongAdminUrl, 'http://environment.example.com')
  t.equal(workspace.config.kongAdminToken, 'environment-token')
  t.equal(workspace.config.disableSSLVerification, true)
  t.equal(workspace.config.ignoreSpecs, true)
  t.same(workspace.config.skipPaths, ['specs/private'])

  delete process.env.KONG_ADMIN_TOKEN_FILE
  delete process.env.KONG_ADMIN_URL
  const environmentWorkspace = await Workspace.init('example')
  t.equal(environmentWorkspace.config.kongAdminToken, 'environment-token')

  process.env.KONG_ADMIN_TOKEN_FILE = join(cwd, 'missing-token.txt')
  await t.rejects(Workspace.init('example'))
  t.end()
})
