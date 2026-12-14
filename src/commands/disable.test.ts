import { test } from '../test'
import { UsageError } from 'clipanion'
import disable from './disable'
import Workspace from '../core/Workspace'
import RestClient from '../core/HTTP/RestClient'

test('disable updates the portal and handles errors', async (t) => {
  const originalInit = Workspace.init
  const originalDisable = RestClient.prototype.disablePortal
  t.teardown(() => {
    Workspace.init = originalInit
    RestClient.prototype.disablePortal = originalDisable
  })
  Workspace.init = async () => ({ name: 'example', config: { kongAdminUrl: 'http://localhost' } }) as Workspace
  let called = false
  RestClient.prototype.disablePortal = async () => {
    called = true
  }
  await disable({ workspace: 'example', disableSSLVerification: false })
  t.equal(called, true)

  RestClient.prototype.disablePortal = async () => {
    throw new Error('unavailable')
  }
  await t.resolves(disable({ workspace: 'example', disableSSLVerification: false }))

  Workspace.init = async () => {
    throw new Error('missing')
  }
  await t.rejects(disable({ workspace: 'missing', disableSSLVerification: false }), UsageError)
  t.end()
})
