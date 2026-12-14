import { test } from '../test'
import { UsageError } from 'clipanion'

test('Should succeed', async (t) => {
  let spinnerFailCalled = false
  let spinnerSucceedCalled = false
  const _e = t.mockRequire('./enable', {
    clipanion: { UsageError },
    '../core/Workspace': {
      init: async () => {
        return { name: 'foo', config: {} }
      },
    },
    '../core/HTTP/RestClient': function () {
      return {
        enablePortal: () => {
          return
        },
      }
    },
    ora: () => {
      return {
        start: () => {
          return
        },
        succeed: () => {
          spinnerSucceedCalled = true
        },
        fail: (e) => {
          t.equal(e, 'ddd')
          spinnerFailCalled = true
        },
      }
    },
  }).default
  await _e({ workspace: 'foo', disableSSLVerification: false })
    .then(() => {
      t.notOk(spinnerFailCalled)
      t.ok(spinnerSucceedCalled)
    })
    .catch(() => t.fail('Should not throw'))

  t.end()
})

test('Fail because of missing workspace', async (t) => {
  const _e = t.mockRequire('./enable', {
    clipanion: { UsageError },
    '../core/Workspace': {
      getDirectoryPath: () => 'path',
      init: async () => {
        throw 'error'
      },
    },
    '../core/HTTP/RestClient': {},
    ora: {},
  }).default

  await _e({ workspace: 'foo', disableSSLVerification: false })
    .then(() => t.fail('Should throw'))
    .catch((e: Error) => {
      t.ok(e)
      t.type(e, UsageError)
    })
})

test('Fail because of portal enablement error', async (t) => {
  let spinnerFailCalled = false
  let spinnerSucceedCalled = false
  const _e = t.mockRequire('./enable', {
    clipanion: { UsageError },
    '../core/Workspace': {
      init: async () => {
        return { name: 'foo', config: {} }
      },
    },
    ora: () => {
      return {
        start: () => {
          return
        },
        succeed: () => {
          spinnerSucceedCalled = true
        },
        fail: () => {
          spinnerFailCalled = true
        },
      }
    },
  }).default
  await _e({ workspace: 'foo', disableSSLVerification: false })
    .then(() => {
      t.ok(spinnerFailCalled)
      t.notOk(spinnerSucceedCalled)
    })
    .catch(() => t.fail())

  t.end()
})
