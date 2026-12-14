import { readdir } from 'fs/promises'
import { join } from 'upath'

export const listFiles = async (path: string, excludedNames: string[] = []): Promise<string[]> => {
  const files: string[] = []

  for (const entry of await readdir(path, { withFileTypes: true })) {
    const entryPath = join(entry.parentPath, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await listFiles(entryPath, excludedNames)))
    } else if (entry.isFile() && !excludedNames.includes(entry.name)) {
      files.push(entryPath)
    }
  }

  return files
}
