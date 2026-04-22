import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import type { IDatabase } from './interface'
import type { Project, TimeEntry, DateRange } from '../types'

const STORAGE_KEY = 'timecrystal_db'
const WASM_URL = '/sql-wasm.wasm'

function generateId(): string {
  return crypto.randomUUID()
}

function formatDateForStorage(date: Date): string {
  return date.toISOString().split('T')[0]
}

function parseTags(tagsStr: string | null): string[] {
  if (!tagsStr) return []
  try {
    return JSON.parse(tagsStr)
  } catch {
    return []
  }
}

function serializeTags(tags: string[]): string {
  return JSON.stringify(tags)
}

export class SqlJsDatabase implements IDatabase {
  private db: Database | null = null
  private SQL: SqlJsStatic | null = null

  async init(): Promise<void> {
    this.SQL = await initSqlJs({
      locateFile: (file: string) => {
        if (file === 'sql-wasm.wasm') {
          return WASM_URL
        }
        return file
      }
    })

    const savedData = localStorage.getItem(STORAGE_KEY)
    if (savedData) {
      try {
        const buffer = Uint8Array.from(atob(savedData), c => c.charCodeAt(0))
        this.db = new this.SQL.Database(buffer)
      } catch {
        this.db = new this.SQL.Database()
      }
    } else {
      this.db = new this.SQL.Database()
    }

    this.createTables()
    this.migrate()
  }

  private createTables(): void {
    if (!this.db) throw new Error('Database not initialized')

    this.db.run(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        parent_id TEXT,
        color TEXT NOT NULL DEFAULT '#3b82f6',
        icon TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)

    this.db.run(`
      CREATE TABLE IF NOT EXISTS time_entries (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        start_time INTEGER NOT NULL,
        end_time INTEGER,
        duration INTEGER NOT NULL DEFAULT 0,
        description TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at INTEGER NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      )
    `)

    this.db.run(`CREATE INDEX IF NOT EXISTS idx_time_entries_start ON time_entries(start_time)`)
    this.db.run(`CREATE INDEX IF NOT EXISTS idx_time_entries_project ON time_entries(project_id)`)
    this.db.run(`CREATE INDEX IF NOT EXISTS idx_projects_parent ON projects(parent_id)`)
  }

  private migrate(): void {
    if (!this.db) return
  }

  private saveToStorage(): void {
    if (!this.db) return
    const data = this.db.export()
    const binary = String.fromCharCode.apply(null, Array.from(data))
    localStorage.setItem(STORAGE_KEY, btoa(binary))
  }

  async close(): Promise<void> {
    this.saveToStorage()
    this.db?.close()
    this.db = null
  }

  async getProjects(): Promise<Project[]> {
    if (!this.db) throw new Error('Database not initialized')
    
    const result = this.db.exec('SELECT * FROM projects ORDER BY created_at ASC')
    if (result.length === 0) return []

    const projects: Project[] = []
    const columns = result[0].columns
    const rows = result[0].values

    for (const row of rows) {
      const obj: Record<string, unknown> = {}
      columns.forEach((col, i) => {
        obj[col] = row[i]
      })
      projects.push({
        id: obj.id as string,
        name: obj.name as string,
        parentId: (obj.parent_id as string | null) ?? null,
        color: obj.color as string,
        icon: (obj.icon as string | null) ?? null,
        createdAt: obj.created_at as number,
        updatedAt: obj.updated_at as number,
      })
    }

    return projects
  }

  async getProjectById(id: string): Promise<Project | null> {
    if (!this.db) throw new Error('Database not initialized')
    
    const result = this.db.exec('SELECT * FROM projects WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) return null

    const columns = result[0].columns
    const row = result[0].values[0]
    const obj: Record<string, unknown> = {}
    columns.forEach((col, i) => {
      obj[col] = row[i]
    })

    return {
      id: obj.id as string,
      name: obj.name as string,
      parentId: (obj.parent_id as string | null) ?? null,
      color: obj.color as string,
      icon: (obj.icon as string | null) ?? null,
      createdAt: obj.created_at as number,
      updatedAt: obj.updated_at as number,
    }
  }

  async getProjectsByParentId(parentId: string | null): Promise<Project[]> {
    if (!this.db) throw new Error('Database not initialized')
    
    let result
    if (parentId === null) {
      result = this.db.exec('SELECT * FROM projects WHERE parent_id IS NULL ORDER BY name ASC')
    } else {
      result = this.db.exec('SELECT * FROM projects WHERE parent_id = ? ORDER BY name ASC', [parentId])
    }

    if (result.length === 0) return []

    const projects: Project[] = []
    const columns = result[0].columns
    const rows = result[0].values

    for (const row of rows) {
      const obj: Record<string, unknown> = {}
      columns.forEach((col, i) => {
        obj[col] = row[i]
      })
      projects.push({
        id: obj.id as string,
        name: obj.name as string,
        parentId: (obj.parent_id as string | null) ?? null,
        color: obj.color as string,
        icon: (obj.icon as string | null) ?? null,
        createdAt: obj.created_at as number,
        updatedAt: obj.updated_at as number,
      })
    }

    return projects
  }

  async createProject(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    if (!this.db) throw new Error('Database not initialized')
    
    const now = Date.now()
    const id = generateId()

    this.db.run(
      `INSERT INTO projects (id, name, parent_id, color, icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, project.name, project.parentId, project.color, project.icon, now, now]
    )
    this.saveToStorage()

    return {
      id,
      ...project,
      createdAt: now,
      updatedAt: now,
    }
  }

  async updateProject(id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>): Promise<Project | null> {
    if (!this.db) throw new Error('Database not initialized')
    
    const now = Date.now()
    const fields: string[] = ['updated_at = ?']
    const values: unknown[] = [now]

    if (updates.name !== undefined) {
      fields.push('name = ?')
      values.push(updates.name)
    }
    if (updates.parentId !== undefined) {
      fields.push('parent_id = ?')
      values.push(updates.parentId)
    }
    if (updates.color !== undefined) {
      fields.push('color = ?')
      values.push(updates.color)
    }
    if (updates.icon !== undefined) {
      fields.push('icon = ?')
      values.push(updates.icon)
    }
    if (updates.updatedAt !== undefined) {
      values[0] = updates.updatedAt
    }

    values.push(id)

    this.db.run(
      `UPDATE projects SET ${fields.join(', ')} WHERE id = ?`,
      values
    )
    this.saveToStorage()

    return this.getProjectById(id)
  }

  async deleteProject(id: string): Promise<boolean> {
    if (!this.db) throw new Error('Database not initialized')
    
    this.db.run('DELETE FROM time_entries WHERE project_id = ?', [id])
    this.db.run('UPDATE projects SET parent_id = NULL WHERE parent_id = ?', [id])
    this.db.run('DELETE FROM projects WHERE id = ?', [id])
    this.saveToStorage()

    return true
  }

  async getTimeEntries(): Promise<TimeEntry[]> {
    if (!this.db) throw new Error('Database not initialized')
    
    const result = this.db.exec('SELECT * FROM time_entries ORDER BY start_time DESC')
    if (result.length === 0) return []

    const entries: TimeEntry[] = []
    const columns = result[0].columns
    const rows = result[0].values

    for (const row of rows) {
      const obj: Record<string, unknown> = {}
      columns.forEach((col, i) => {
        obj[col] = row[i]
      })
      entries.push({
        id: obj.id as string,
        projectId: obj.project_id as string,
        startTime: obj.start_time as number,
        endTime: (obj.end_time as number | null) ?? null,
        duration: obj.duration as number,
        description: (obj.description as string | null) ?? null,
        tags: parseTags(obj.tags as string),
        createdAt: obj.created_at as number,
      })
    }

    return entries
  }

  async getTimeEntriesByDateRange(range: DateRange): Promise<TimeEntry[]> {
    if (!this.db) throw new Error('Database not initialized')
    
    const startTs = range.start.getTime()
    const endTs = range.end.getTime()

    const result = this.db.exec(
      'SELECT * FROM time_entries WHERE start_time >= ? AND start_time <= ? ORDER BY start_time DESC',
      [startTs, endTs]
    )

    if (result.length === 0) return []

    const entries: TimeEntry[] = []
    const columns = result[0].columns
    const rows = result[0].values

    for (const row of rows) {
      const obj: Record<string, unknown> = {}
      columns.forEach((col, i) => {
        obj[col] = row[i]
      })
      entries.push({
        id: obj.id as string,
        projectId: obj.project_id as string,
        startTime: obj.start_time as number,
        endTime: (obj.end_time as number | null) ?? null,
        duration: obj.duration as number,
        description: (obj.description as string | null) ?? null,
        tags: parseTags(obj.tags as string),
        createdAt: obj.created_at as number,
      })
    }

    return entries
  }

  async getTimeEntryById(id: string): Promise<TimeEntry | null> {
    if (!this.db) throw new Error('Database not initialized')
    
    const result = this.db.exec('SELECT * FROM time_entries WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) return null

    const columns = result[0].columns
    const row = result[0].values[0]
    const obj: Record<string, unknown> = {}
    columns.forEach((col, i) => {
      obj[col] = row[i]
    })

    return {
      id: obj.id as string,
      projectId: obj.project_id as string,
      startTime: obj.start_time as number,
      endTime: (obj.end_time as number | null) ?? null,
      duration: obj.duration as number,
      description: (obj.description as string | null) ?? null,
      tags: parseTags(obj.tags as string),
      createdAt: obj.created_at as number,
    }
  }

  async getActiveTimeEntry(): Promise<TimeEntry | null> {
    if (!this.db) throw new Error('Database not initialized')
    
    const result = this.db.exec('SELECT * FROM time_entries WHERE end_time IS NULL LIMIT 1')
    if (result.length === 0 || result[0].values.length === 0) return null

    const columns = result[0].columns
    const row = result[0].values[0]
    const obj: Record<string, unknown> = {}
    columns.forEach((col, i) => {
      obj[col] = row[i]
    })

    return {
      id: obj.id as string,
      projectId: obj.project_id as string,
      startTime: obj.start_time as number,
      endTime: (obj.end_time as number | null) ?? null,
      duration: obj.duration as number,
      description: (obj.description as string | null) ?? null,
      tags: parseTags(obj.tags as string),
      createdAt: obj.created_at as number,
    }
  }

  async createTimeEntry(entry: Omit<TimeEntry, 'id' | 'createdAt'>): Promise<TimeEntry> {
    if (!this.db) throw new Error('Database not initialized')
    
    const now = Date.now()
    const id = generateId()

    this.db.run(
      `INSERT INTO time_entries (id, project_id, start_time, end_time, duration, description, tags, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        entry.projectId,
        entry.startTime,
        entry.endTime,
        entry.duration,
        entry.description,
        serializeTags(entry.tags),
        now,
      ]
    )
    this.saveToStorage()

    return {
      id,
      ...entry,
      createdAt: now,
    }
  }

  async updateTimeEntry(id: string, updates: Partial<Omit<TimeEntry, 'id' | 'createdAt'>>): Promise<TimeEntry | null> {
    if (!this.db) throw new Error('Database not initialized')
    
    const fields: string[] = []
    const values: unknown[] = []

    if (updates.projectId !== undefined) {
      fields.push('project_id = ?')
      values.push(updates.projectId)
    }
    if (updates.startTime !== undefined) {
      fields.push('start_time = ?')
      values.push(updates.startTime)
    }
    if (updates.endTime !== undefined) {
      fields.push('end_time = ?')
      values.push(updates.endTime)
    }
    if (updates.duration !== undefined) {
      fields.push('duration = ?')
      values.push(updates.duration)
    }
    if (updates.description !== undefined) {
      fields.push('description = ?')
      values.push(updates.description)
    }
    if (updates.tags !== undefined) {
      fields.push('tags = ?')
      values.push(serializeTags(updates.tags))
    }

    if (fields.length === 0) return this.getTimeEntryById(id)

    values.push(id)

    this.db.run(
      `UPDATE time_entries SET ${fields.join(', ')} WHERE id = ?`,
      values
    )
    this.saveToStorage()

    return this.getTimeEntryById(id)
  }

  async deleteTimeEntry(id: string): Promise<boolean> {
    if (!this.db) throw new Error('Database not initialized')
    
    this.db.run('DELETE FROM time_entries WHERE id = ?', [id])
    this.saveToStorage()

    return true
  }

  async exportData(): Promise<string> {
    const entries = await this.getTimeEntries()
    const projects = await this.getProjects()
    const projectMap = new Map(projects.map(p => [p.id, p]))

    const headers = ['id', 'project_id', 'project_name', 'start_time', 'end_time', 'duration', 'description', 'tags', 'created_at']
    const rows = entries.map(entry => {
      const project = projectMap.get(entry.projectId)
      return [
        entry.id,
        entry.projectId,
        project?.name ?? '',
        new Date(entry.startTime).toISOString(),
        entry.endTime ? new Date(entry.endTime).toISOString() : '',
        entry.duration.toString(),
        entry.description ?? '',
        entry.tags.join(';'),
        new Date(entry.createdAt).toISOString(),
      ]
    })

    return [headers.join(','), ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))].join('\n')
  }

  async importData(csvData: string): Promise<{ success: number; failed: number }> {
    if (!this.db) throw new Error('Database not initialized')
    
    const lines = csvData.trim().split('\n')
    if (lines.length < 2) return { success: 0, failed: 0 }

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
    const projectIdIndex = headers.indexOf('project_id')
    const projectNameIndex = headers.indexOf('project_name')
    const startTimeIndex = headers.indexOf('start_time')
    const endTimeIndex = headers.indexOf('end_time')
    const durationIndex = headers.indexOf('duration')
    const descriptionIndex = headers.indexOf('description')
    const tagsIndex = headers.indexOf('tags')

    if (projectIdIndex === -1 || startTimeIndex === -1) {
      return { success: 0, failed: lines.length - 1 }
    }

    const projects = await this.getProjects()
    const projectNameToId = new Map(projects.map(p => [p.name.toLowerCase(), p.id]))
    const projectIdExists = new Set(projects.map(p => p.id))

    let success = 0
    let failed = 0

    const parseCsvRow = (line: string): string[] => {
      const result: string[] = []
      let current = ''
      let inQuotes = false
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i]
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"'
            i++
          } else {
            inQuotes = !inQuotes
          }
        } else if (char === ',' && !inQuotes) {
          result.push(current)
          current = ''
        } else {
          current += char
        }
      }
      result.push(current)
      return result
    }

    for (let i = 1; i < lines.length; i++) {
      try {
        const row = parseCsvRow(lines[i])
        let projectId = row[projectIdIndex]?.trim() ?? ''
        const projectName = row[projectNameIndex]?.trim() ?? ''

        if (!projectId && projectName) {
          projectId = projectNameToId.get(projectName.toLowerCase()) ?? ''
        }

        if (!projectId || !projectIdExists.has(projectId)) {
          if (projectName) {
            const newProject = await this.createProject({
              name: projectName,
              parentId: null,
              color: `hsl(${Math.random() * 360}, 70%, 50%)`,
              icon: null,
            })
            projectId = newProject.id
            projectIdExists.add(projectId)
            projectNameToId.set(projectName.toLowerCase(), projectId)
          } else {
            failed++
            continue
          }
        }

        const startTime = new Date(row[startTimeIndex]).getTime()
        const endTimeStr = row[endTimeIndex]?.trim()
        const endTime = endTimeStr ? new Date(endTimeStr).getTime() : null
        const duration = durationIndex !== -1 ? parseInt(row[durationIndex], 10) || 0 : 
          (endTime ? endTime - startTime : 0)
        const description = descriptionIndex !== -1 ? row[descriptionIndex]?.trim() || null : null
        const tags = tagsIndex !== -1 ? (row[tagsIndex]?.split(';').map(t => t.trim()).filter(Boolean) ?? []) : []

        if (isNaN(startTime)) {
          failed++
          continue
        }

        await this.createTimeEntry({
          projectId,
          startTime,
          endTime,
          duration,
          description,
          tags,
        })
        success++
      } catch {
        failed++
      }
    }

    return { success, failed }
  }
}
