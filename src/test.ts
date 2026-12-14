import assert from 'node:assert/strict'
import { test as nodeTest, TestContext } from 'node:test'
import { TapMock } from '@tapjs/mock'

export const assertions = {
  end: () => undefined,
  chdir: (path: string) => process.chdir(path),
  equal: assert.strictEqual,
  fail: assert.fail,
  match: (value: unknown, pattern: unknown) => {
    if (pattern instanceof RegExp) return assert.match(String(value), pattern)
    if (Array.isArray(value) && Array.isArray(pattern)) {
      return pattern.forEach((item) => assert.ok(value.includes(item)))
    }
    return assert.deepEqual(value, pattern)
  },
  notOk: (value: unknown) => assert.ok(!value),
  ok: assert.ok,
  same: (actual: unknown, expected: object) => {
    if (Buffer.isBuffer(actual) || ArrayBuffer.isView(actual) || Array.isArray(actual)) {
      return assert.deepEqual(actual, expected)
    }
    return actual && typeof actual === 'object'
      ? assert.deepEqual({ ...actual }, expected)
      : assert.deepEqual(actual, expected)
  },
  rejects: async (promise: Promise<unknown>, expected?: unknown) => assert.rejects(promise, expected as never),
  resolves: async (promise: Promise<unknown>) => assert.doesNotReject(promise),
  throws: assert.throws,
  type: (value: unknown, constructor: abstract new (...args: never[]) => unknown) =>
    assert.ok(value instanceof constructor, `Expected value to be an instance of ${constructor.name}`),
}

type MockAdapter = { t: { mockRequire: TapMock['mockRequire'] } }
type TestCallback = (
  t: TestContext &
    typeof assertions & {
      mockRequire: TapMock['mockRequire']
      teardown: (callback: () => unknown) => void
    },
) => void | Promise<void>

export const test = (name: string, callback: TestCallback): void => {
  nodeTest(name, async (t) => {
    const mocks = new TapMock({ t } as MockAdapter)
    t.after(() => mocks.unmock())
    await callback(
      Object.assign(t, assertions, {
        mockRequire: (module: string, overrides?: Record<string, unknown>) => mocks.mockRequire(module, overrides),
        teardown: t.after.bind(t),
      }),
    )
  })
}

test.before = (callback: () => unknown): void => {
  nodeTest('build CLI', async () => callback())
}
