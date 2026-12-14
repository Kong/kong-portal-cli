import { test } from '../test'
import { UsageError } from 'clipanion'

test('Fails because missing workspace', async (t) => {
  const _config = t.mockRequire('./config', {
    clipanion: { UsageError },
    '../core/Workspace': {
      exists: async () => {
        return false
      },
      getDirectoryPath: () => {
        return 'path'
      },
    },
    '../core/Config': {},
  }).default

  await _config({ workspace: 'foo' })
    .then(() => t.fail('Should Throw'))
    .catch((e: Error) => {
      t.ok(e)
      t.type(e, UsageError)
    })
  t.end()
})

test('Fails because missing theme', async (t) => {
  const noop = () => {
    return
  }
  const _config = t.mockRequire('./config', {
    clipanion: { UsageError },
    '../core/Workspace': {
      exists: async () => true,
      getDirectoryPath: () => 'path',
      init: async () => {
        return {
          getCurrentThemeName: () => 'theme',
          config: { toConsole: noop },
          portalConfig: { toConsole: noop },
          routerConfig: { toConsole: noop },
          toConsole: () => {
            return
          },
        }
      },
      getCurrentTheme: async () => {
        throw Error('F')
      },
    },
    '../core/Config': {},
  }).default

  await _config({ workspace: 'foo' })
    .then(() => t.fail('Should throw'))
    .catch((e: Error) => {
      t.ok(e)
      t.type(e, UsageError)
    })
  t.end()
})
