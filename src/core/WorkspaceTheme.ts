import * as fs from 'fs-extra'
import { join } from 'upath'

import Config from './Config'
import File from './File'
import { listFiles } from './files'

export default class WorkspaceTheme {
  public name: string
  public path: string
  public location: string

  public config: Config

  public assetsPath: string
  public layoutsPath: string
  public partialsPath: string

  public assets: File[] | null
  public layouts: File[] | null
  public partials: File[] | null

  public constructor(location: string, name: string) {
    this.name = name
    this.location = location
    this.path = WorkspaceTheme.getDirectoryPath(location, name)

    this.config = new Config(this.path, 'theme.conf.yaml')

    this.assetsPath = join(this.path, 'assets')
    this.layoutsPath = join(this.path, 'layouts')
    this.partialsPath = join(this.path, 'partials')

    this.assets = null
    this.layouts = null
    this.partials = null
  }

  public async scanAssets(): Promise<void> {
    this.assets = await this.scanFiles(this.assetsPath)
  }

  public async scanLayouts(): Promise<void> {
    this.layouts = await this.scanFiles(this.layoutsPath)
  }

  public async scanPartials(): Promise<void> {
    this.partials = await this.scanFiles(this.partialsPath)
  }

  private async scanFiles(path: string): Promise<File[]> {
    const files = await listFiles(path, ['.DS_Store'])
    return files.map((file) => new File(file, this.location))
  }

  public async addLayout(): Promise<void> {
    console.log('not yet implemented')
  }

  public async addPartial(): Promise<void> {
    console.log('not yet implemented')
  }

  public outputStatsToConsole(): void {
    const assetsLength: number = this.assets ? this.assets.length : 0
    const layoutsLength: number = this.layouts ? this.layouts.length : 0
    const partialsLength: number = this.partials ? this.partials.length : 0

    console.log(``)
    console.log(`Total Theme Files:`, assetsLength + layoutsLength + partialsLength)
    console.log(`  `, `Assets:`, assetsLength)
    console.log(`  `, `Layouts:`, layoutsLength)
    console.log(`  `, `Partials:`, partialsLength)
  }

  public static async init(location: string, name: string): Promise<WorkspaceTheme> {
    const theme = new WorkspaceTheme(location, name)
    await theme.config.load()
    await theme.scanAssets()
    await theme.scanLayouts()
    await theme.scanPartials()
    return theme
  }

  public static async exists(location: string, name: string): Promise<boolean> {
    try {
      const stat = await fs.lstat(WorkspaceTheme.getDirectoryPath(location, name))
      return stat && stat.isDirectory()
    } catch (e) {
      return false
    }
  }

  public static getDirectoryPath(location: string, name: string): string {
    return join(location, 'themes', name)
  }
}
