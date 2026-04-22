import type { IDatabase } from './interface'
import { SqlJsDatabase } from './sqljs-db'

let databaseInstance: IDatabase | null = null
let isInitialized = false

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && 
         '__TAURI_INTERNALS__' in window
}

export async function getDatabase(): Promise<IDatabase> {
  if (databaseInstance && isInitialized) {
    return databaseInstance
  }

  if (isTauriEnvironment()) {
    const { TauriDatabase } = await import('./tauri-db')
    databaseInstance = new TauriDatabase()
  } else {
    databaseInstance = new SqlJsDatabase()
  }

  await databaseInstance.init()
  isInitialized = true
  
  return databaseInstance
}

export async function closeDatabase(): Promise<void> {
  if (databaseInstance) {
    await databaseInstance.close()
    databaseInstance = null
    isInitialized = false
  }
}

export type { IDatabase } from './interface'
export { SqlJsDatabase } from './sqljs-db'
