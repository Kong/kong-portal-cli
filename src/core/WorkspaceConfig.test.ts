import { test } from '../test'
import WorkspaceConfig from './WorkspaceConfig'

test('WorkspaceConfig maps YAML keys to settings', (t) => {
  const config = new WorkspaceConfig('workspace', 'cli.conf.yaml')
  config.data = {}

  config.name = 'example'
  config.description = 'Example portal'
  config.kongAdminUrl = 'https://admin.example.com/'
  config.upstream = 'https://admin.example.com/example'
  config.kongAdminToken = 'secret'
  config.disableSSLVerification = true
  config.ignoreSpecs = true
  config.skipPaths = ['specs/private']
  config.maxContentLengthInMb = 25

  t.equal(config.name, 'example')
  t.equal(config.description, 'Example portal')
  t.equal(config.kongAdminUrl, 'https://admin.example.com/')
  t.equal(config.upstream, 'https://admin.example.com/example')
  t.equal(config.kongAdminToken, 'secret')
  t.equal(config.disableSSLVerification, true)
  t.equal(config.ignoreSpecs, true)
  t.same(config.skipPaths, ['specs/private'])
  t.equal(config.maxContentLengthInMb, 25)
  t.same(config.headers, {})
  config.headers = { 'X-Custom': 'value' }
  t.same(config.headers, { 'X-Custom': 'value' })
  t.same(config.data, {
    name: 'example',
    description: 'Example portal',
    kong_admin_url: 'https://admin.example.com/',
    upstream: 'https://admin.example.com/example',
    kong_admin_token: 'secret',
    disable_ssl_verification: true,
    ignore_specs: true,
    skip_paths: ['specs/private'],
    max_content_length_mb: 25,
    headers: { 'X-Custom': 'value' },
  })
  t.end()
})
