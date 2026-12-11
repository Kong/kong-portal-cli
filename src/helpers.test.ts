import { UsageError } from 'clipanion'
import { test } from './test'
import { arrayPartition, MissingWorkspaceError } from './helpers'

test('It throws an Usage Error', (t) => {
  t.throws(() => {
    MissingWorkspaceError('foo')
  }, UsageError)
  t.end()
})

test('arrayPartition() returns correct partitioned results', (t) => {
  const res = arrayPartition([1, 2, 3, 4, 5, 6], (el) => el < 4)
  t.match(res.matched, [1, 2, 3])
  t.match(res.mismatched, [4, 5, 6])
  t.end()
})
