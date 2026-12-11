import tap from 'tap'
import { createServer, IncomingMessage, Server } from 'http'
import { AddressInfo } from 'net'
import { AxiosError } from 'axios'
import RestClient, { RestClientError } from './RestClient'
import WorkspaceConfig from '../WorkspaceConfig'
import FileResource from './Resources/FileResource'
import { MAX_CONTENT_LENGTH_MB, ONE_MB } from '../constants'

interface RequestRecord {
  method?: string
  url?: string
  headers: IncomingMessage['headers']
  body: string
}

const readBody = async (request: IncomingMessage): Promise<string> => {
  let body = ''
  for await (const chunk of request) body += chunk
  return body
}

const startServer = async (
  handler: (request: IncomingMessage, response: import('http').ServerResponse, body: string) => void,
): Promise<{ server: Server; requests: RequestRecord[]; url: string }> => {
  const requests: RequestRecord[] = []
  const server = createServer(async (request, response) => {
    const body = await readBody(request)
    requests.push({ method: request.method, url: request.url, headers: request.headers, body })
    handler(request, response, body)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, requests, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` }
}

const createClient = (url: string, configure?: (config: WorkspaceConfig) => void): RestClient => {
  const config = new WorkspaceConfig('workspace', 'cli.conf.yaml')
  config.data = { kong_admin_url: url }
  configure?.(config)
  return new RestClient(config, 'default')
}

tap.test('RestClient configures requests, authentication, agents, and payload limits', async (t) => {
  const client = createClient('http://localhost/', (config) => {
    config.data.headers = { 'X-Custom': 'value' }
    config.data.kong_admin_token = 'token'
    config.data.disable_ssl_verification = true
    config.data.max_content_length_mb = 25
  })

  t.equal(client.client.defaults.baseURL, 'http://localhost/')
  t.equal(client.client.defaults.headers['X-Custom'], 'value')
  t.equal(client.client.defaults.headers['Kong-Admin-Token'], 'token')
  t.equal(client.client.defaults.maxContentLength, 25 * ONE_MB)
  t.equal(client.client.defaults.httpsAgent?.options.rejectUnauthorized, false)
  t.equal(client.client.defaults.httpsAgent?.keepAlive, true)
  t.equal(client.client.defaults.httpAgent?.keepAlive, true)

  const defaults = createClient('http://localhost/')
  t.equal(defaults.client.defaults.maxContentLength, MAX_CONTENT_LENGTH_MB * ONE_MB)
  t.equal(defaults.client.defaults.httpsAgent?.options.rejectUnauthorized, undefined)
  t.end()
})

tap.test('RestClient sends requests and follows pagination', async (t) => {
  const { server, requests, url } = await startServer((request, response) => {
    if (request.url === '/default/files?page=2') {
      response.end(JSON.stringify({ data: [{ path: 'content/second.html' }] }))
    } else {
      response.end(JSON.stringify({ data: [{ path: 'content/first.html' }], next: '/default/files?page=2' }))
    }
  })
  t.teardown(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const client = createClient(url)

  t.same(await client.getAllFiles({ fields: 'path' }), [
    { path: 'content/first.html' },
    { path: 'content/second.html' },
  ])
  t.equal(requests.length, 2)
  t.equal(requests[0].url, '/default/files?fields=path')
  t.equal(requests[1].url, '/default/files?page=2')

  t.same(await client.getFiles({ params: { fields: 'contents' } }), [{ path: 'content/first.html' }])
  t.end()
})

tap.test('RestClient saves, deletes, enables, and disables portal resources', async (t) => {
  const { server, requests, url } = await startServer((_request, response) => response.end('{}'))
  t.teardown(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const client = createClient(url)
  const file = new FileResource({ path: 'content/index.html', contents: '<h1>Portal</h1>' })

  await client.saveFile(file, { timeout: 1000 })
  await client.deleteFile(file)
  await client.enablePortal()
  await client.disablePortal()

  t.same(
    requests.map(({ method, url, body }) => ({ method, url, body: body && JSON.parse(body) })),
    [
      {
        method: 'PUT',
        url: '/default/files/content/index.html',
        body: { path: 'content/index.html', contents: '<h1>Portal</h1>' },
      },
      { method: 'DELETE', url: '/default/files/content/index.html', body: '' },
      {
        method: 'PATCH',
        url: '/default/workspaces/default',
        body: { config: { portal: true } },
      },
      {
        method: 'PATCH',
        url: '/default/workspaces/default',
        body: { config: { portal: false } },
      },
    ],
  )
  t.end()
})

tap.test('RestClient supports the deprecated upstream setting and rejects missing URLs', async (t) => {
  const upstream = createClient('', (config) => {
    config.data = { upstream: 'https://admin.example.com/default' }
  })
  t.equal(upstream.clientUrl, 'https://admin.example.com/')
  t.throws(() => createClient(''))
  t.end()
})

tap.test('RestClient rejects malformed replies and propagates write failures', async (t) => {
  const { server, url } = await startServer((_request, response) => {
    response.statusCode = 500
    response.end('failure')
  })
  t.teardown(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const client = createClient(url)
  const file = new FileResource({ path: 'content/index.html' })

  await t.rejects(client.getFiles())
  await t.rejects(client.saveFile(file))
  await t.rejects(client.deleteFile(file))
  t.end()
})

tap.test('RestClient explains common request errors and retains error responses', (t) => {
  const client = createClient('http://localhost/')
  t.match(client.handleError({ message: 'Request body larger than maxBodyLength limit' } as AxiosError), /10mb/)
  t.match(client.handleError({ message: 'Unauthorized', response: { status: 401 } } as AxiosError), /admin token/)
  t.match(client.handleError({ message: 'Not Found', response: { status: 404 } } as AxiosError), /portal enable/)
  t.equal(client.handleError({ message: 'Network error' } as AxiosError), 'Network error')

  const error = new RestClientError({ data: { error: 'bad request' }, status: 400 }, 'Request failed')
  t.equal(error.message, 'Request failed')
  t.equal(error.response.status, 400)
  t.end()
})
