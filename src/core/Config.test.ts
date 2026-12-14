import { test } from '../test'
import Config from './Config'

test('Instanciate properly', (t) => {
  const c = new Config('moon', 'apollo', { encoding: 'utf16le' })
  t.same(c, { filename: 'apollo', location: 'moon', data: null, encoding: 'utf16le', path: 'moon/apollo' })
  const cEncoding = new Config('moon', 'apollo')
  t.same(cEncoding, { filename: 'apollo', location: 'moon', data: null, encoding: 'utf8', path: 'moon/apollo' })
  t.end()
})

test('Loads the data', async (t) => {
  const _Config = t.mockRequire('./Config', {
    'fs-extra': {
      readFile: (path): string => {
        t.equal(path, 'moon/apollo')
        return 'defaults: &defaults\n  foo: bar\nconfig:\n  <<: *defaults\n'
      },
    },
  }).default

  const c = new _Config('moon', 'apollo', { encoding: 'utf8' })
  t.equal(c.data, null)
  await c.load()
  t.equal(c.data.config.foo, 'bar')

  t.end()
})

test('Fails at loading the data', async (t) => {
  const _Config = t.mockRequire('./Config', {
    'fs-extra': {
      readFile: (): never => {
        throw 'error'
      },
    },
  }).default

  const c = new _Config('moon', 'apollo', { encoding: 'utf8' })
  t.equal(c.data, null)
  await c.load()
  t.equal(c.data, null)

  t.end()
})

test('Saves the data on the filesystem', async (t) => {
  let assertData = ''
  let assertPath = ''
  const _Config = t.mockRequire('./Config', {
    'fs-extra': {
      writeFile: (path, content): void => {
        t.equal(assertData, content)
        t.equal(assertPath, path)
      },
    },
  }).default

  const c = new _Config('moon', 'apollo')
  c.data = { foo: 'bar', fiz: 'buz' }
  assertPath = c.path
  assertData = c.dump()
  await c.save()
  t.end()
})

test('Dump the data', (t) => {
  const c = new Config('moon', 'apollo')
  c.data = { foo: 'bar', fiz: 'buz' }
  t.equal(c.dump(), 'foo: bar\nfiz: buz\n')

  t.end()
})

// TODO: find a way to mock console
// to check output. t.mock seems not able to
test('print the data in the console', (t) => {
  const c = new Config('moon', 'apollo')
  c.toConsole()
  c.data = { foo: 'bar', fiz: 'buz' }
  c.toConsole()
  t.end()
})
