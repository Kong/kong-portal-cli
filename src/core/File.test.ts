import tap from 'tap'
import { createHash } from 'crypto'
import { mkdtemp, mkdir, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import File from './File'

const createWorkspace = async (t): Promise<string> => {
  const path = await mkdtemp(join(tmpdir(), 'portal-file-'))
  t.teardown(() => import('fs/promises').then(({ rm }) => rm(path, { recursive: true, force: true })))
  return path
}

tap.test('File reads, writes, hashes, and detects existing files', async (t) => {
  const workspace = await createWorkspace(t)
  const path = join(workspace, 'content', 'index.html')
  const file = new File(path, workspace)

  t.equal(await file.exists(), false)
  await file.write('<h1>Hello</h1>')
  t.equal(await file.exists(), true)
  t.equal(await readFile(path, 'utf8'), '<h1>Hello</h1>')
  await file.read()
  t.equal(file.resource.contents, '<h1>Hello</h1>')
  t.equal(file.resource.path, 'content/index.html')
  t.equal(await file.getShaSum(), createHash('sha256').update('<h1>Hello</h1>').digest('hex'))
  t.equal(await file.getShaSum('512'), createHash('sha512').update('<h1>Hello</h1>').digest('hex'))
  t.equal(file.isBase64Path(), false)
  t.equal(file.isBase64Asset(), false)

  const customEncoding = new File(join(workspace, 'plain.txt'), workspace, { encoding: 'utf16le' })
  await customEncoding.write('encoded')
  t.same(await readFile(customEncoding.location), Buffer.from('encoded', 'utf16le'))
  t.end()
})

tap.test('File encodes and decodes binary theme assets', async (t) => {
  const workspace = await createWorkspace(t)
  const path = join(workspace, 'themes', 'default', 'assets', 'images', 'pixel.png')
  const file = new File(path, workspace)
  const bytes = Buffer.from([0, 1, 2, 3, 255])

  await file.write(`data:image/png;base64,${bytes.toString('base64')}`)
  t.same(await readFile(path), bytes)
  t.equal(file.isBase64Path(), true)
  t.equal(file.isBase64Asset(), true)
  await file.read()
  t.equal(file.resource.contents, `data:image/png;base64,${bytes.toString('base64')}`)
  t.equal(
    await file.getShaSum(),
    createHash('sha256')
      .update(`data:image/png;base64,${bytes.toString('base64')}`)
      .digest('hex'),
  )

  const textAsset = new File(join(workspace, 'themes', 'default', 'assets', 'style.css'), workspace)
  await textAsset.write('body {}')
  t.equal(textAsset.isBase64Asset(), false)
  t.end()
})

tap.test('File writes text inside an asset directory without encoding it', async (t) => {
  const workspace = await createWorkspace(t)
  const path = join(workspace, 'themes', 'default', 'assets', 'readme.txt')
  await mkdir(join(workspace, 'themes', 'default', 'assets'), { recursive: true })
  await writeFile(path, 'plain text')

  const file = new File(path, workspace)
  await file.read()
  t.equal(file.resource.contents, 'plain text')
  t.end()
})
