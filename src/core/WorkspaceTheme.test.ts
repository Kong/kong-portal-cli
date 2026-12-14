import { test } from '../test'
import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import WorkspaceTheme from './WorkspaceTheme'

test('WorkspaceTheme scans assets, layouts, and partials and reports totals', async (t) => {
  const location = await mkdtemp(join(tmpdir(), 'portal-theme-'))
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(location, { recursive: true, force: true })))
  const theme = new WorkspaceTheme(location, 'default')
  for (const path of [theme.assetsPath, theme.layoutsPath, theme.partialsPath]) {
    await mkdir(join(path, 'nested'), { recursive: true })
    await writeFile(join(path, 'nested', 'content.txt'), 'content')
  }
  await writeFile(join(theme.path, 'theme.conf.yaml'), 'name: default\n')

  const initialized = await WorkspaceTheme.init(location, 'default')
  t.equal(initialized.name, 'default')
  t.equal(initialized.config.data.name, 'default')
  t.equal(initialized.assets?.length, 1)
  t.equal(initialized.layouts?.length, 1)
  t.equal(initialized.partials?.length, 1)
  t.match(initialized.assets?.[0].resource.path, /themes\/default\/assets\/nested\/content.txt$/)
  initialized.outputStatsToConsole()
  await initialized.addLayout()
  await initialized.addPartial()
  t.end()
})

test('WorkspaceTheme reports zero files before scanning', (t) => {
  const theme = new WorkspaceTheme('workspace', 'default')
  theme.outputStatsToConsole()
  t.equal(theme.assets, null)
  t.equal(theme.layouts, null)
  t.equal(theme.partials, null)
  t.end()
})
