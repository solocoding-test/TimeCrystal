export default class Database {
  path: string = ''

  constructor(path: string) {
    this.path = path
  }

  static async load(path: string): Promise<Database> {
    return Promise.resolve(new Database(path))
  }

  static get(path: string): Database {
    return new Database(path)
  }

  async execute(query: string, bindValues?: unknown[]): Promise<{ rowsAffected: number; lastInsertId: number }> {
    return { rowsAffected: 0, lastInsertId: 0 }
  }

  async select<T>(query: string, bindValues?: unknown[]): Promise<T> {
    return [] as unknown as T
  }

  async close(db?: string): Promise<boolean> {
    return true
  }
}
