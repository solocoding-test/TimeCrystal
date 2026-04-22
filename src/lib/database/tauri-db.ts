import type { IDatabase } from './interface'
import type { Project, TimeEntry, DateRange } from '../types'
import Database from '@tauri-apps/plugin-sql'

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15)
}

export class TauriDatabase implements IDatabase {
  private db: Database | null = null

  async init(): Promise<void> {
    this.db = await Database.load('sqlite:timecrystal.db')
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close()
      this.db = null
    }
  }

  private ensureDb(): Database {
    if (!this.db) {
      throw new Error('Database not initialized')
    }
    return this.db
  }

  async getProjects(): Promise<Project[]> {
    const db = this.ensureDb()
    const result = await db.select<Project[]>(
      'SELECT id, name, parent_id as parentId, color, icon, created_at as createdAt, updated_at as updatedAt FROM projects'
    )
    return result
  }

  async getProjectById(id: string): Promise<Project | null> {
    const db = this.ensureDb()
    const result = await db.select<Project[]>(
      'SELECT id, name, parent_id as parentId, color, icon, created_at as createdAt, updated_at as updatedAt FROM projects WHERE id = $1',
      [id]
    )
    return result[0] || null
  }

  async getProjectsByParentId(parentId: string | null): Promise<Project[]> {
    const db = this.ensureDb()
    let result: Project[]
    if (parentId === null) {
      result = await db.select<Project[]>(
        'SELECT id, name, parent_id as parentId, color, icon, created_at as createdAt, updated_at as updatedAt FROM projects WHERE parent_id IS NULL'
      )
    } else {
      result = await db.select<Project[]>(
        'SELECT id, name, parent_id as parentId, color, icon, created_at as createdAt, updated_at as updatedAt FROM projects WHERE parent_id = $1',
        [parentId]
      )
    }
    return result
  }

  async createProject(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    const db = this.ensureDb()
    const now = Date.now()
    const id = generateId()
    
    await db.execute(
      'INSERT INTO projects (id, name, parent_id, color, icon, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [id, project.name, project.parentId, project.color, project.icon, now, now]
    )
    
    return {
      id,
      ...project,
      createdAt: now,
      updatedAt: now,
    }
  }

  async updateProject(id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>): Promise<Project | null> {
    const db = this.ensureDb()
    const now = Date.now()
    
    const existing = await this.getProjectById(id)
    if (!existing) return null
    
    const fields: string[] = []
    const values: (string | number | null)[] = []
    
    if (updates.name !== undefined) {
      fields.push('name = $' + (values.length + 1))
      values.push(updates.name)
    }
    if (updates.parentId !== undefined) {
      fields.push('parent_id = $' + (values.length + 1))
      values.push(updates.parentId)
    }
    if (updates.color !== undefined) {
      fields.push('color = $' + (values.length + 1))
      values.push(updates.color)
    }
    if (updates.icon !== undefined) {
      fields.push('icon = $' + (values.length + 1))
      values.push(updates.icon)
    }
    
    if (fields.length === 0) return existing
    
    fields.push('updated_at = $' + (values.length + 1))
    values.push(now)
    values.push(id)
    
    await db.execute(
      `UPDATE projects SET ${fields.join(', ')} WHERE id = $${values.length}`,
      values
    )
    
    return this.getProjectById(id)
  }

  async deleteProject(id: string): Promise<boolean> {
    const db = this.ensureDb()
    await db.execute('DELETE FROM time_entries WHERE project_id = $1', [id])
    await db.execute('DELETE FROM projects WHERE id = $1', [id])
    return true
  }

  async getTimeEntries(): Promise<TimeEntry[]> {
    const db = this.ensureDb()
    const result = await db.select<(TimeEntry & { tags_str: string })[]>(
      'SELECT id, project_id as projectId, start_time as startTime, end_time as endTime, duration, description, tags as tags_str, created_at as createdAt FROM time_entries ORDER BY start_time DESC'
    )
    
    return result.map(row => ({
      ...row,
      tags: JSON.parse(row.tags_str || '[]') as string[],
    }))
  }

  async getTimeEntriesByDateRange(range: DateRange): Promise<TimeEntry[]> {
    const db = this.ensureDb()
    const result = await db.select<(TimeEntry & { tags_str: string })[]>(
      'SELECT id, project_id as projectId, start_time as startTime, end_time as endTime, duration, description, tags as tags_str, created_at as createdAt FROM time_entries WHERE start_time >= $1 AND start_time <= $2 ORDER BY start_time DESC',
      [range.start.getTime(), range.end.getTime()]
    )
    
    return result.map(row => ({
      ...row,
      tags: JSON.parse(row.tags_str || '[]') as string[],
    }))
  }

  async getTimeEntryById(id: string): Promise<TimeEntry | null> {
    const db = this.ensureDb()
    const result = await db.select<(TimeEntry & { tags_str: string })[]>(
      'SELECT id, project_id as projectId, start_time as startTime, end_time as endTime, duration, description, tags as tags_str, created_at as createdAt FROM time_entries WHERE id = $1',
      [id]
    )
    
    if (result.length === 0) return null
    
    return {
      ...result[0],
      tags: JSON.parse(result[0].tags_str || '[]') as string[],
    }
  }

  async getActiveTimeEntry(): Promise<TimeEntry | null> {
    const db = this.ensureDb()
    const result = await db.select<(TimeEntry & { tags_str: string })[]>(
      'SELECT id, project_id as projectId, start_time as startTime, end_time as endTime, duration, description, tags as tags_str, created_at as createdAt FROM time_entries WHERE end_time IS NULL LIMIT 1'
    )
    
    if (result.length === 0) return null
    
    return {
      ...result[0],
      tags: JSON.parse(result[0].tags_str || '[]') as string[],
    }
  }

  async createTimeEntry(entry: Omit<TimeEntry, 'id' | 'createdAt'>): Promise<TimeEntry> {
    const db = this.ensureDb()
    const now = Date.now()
    const id = generateId()
    
    await db.execute(
      'INSERT INTO time_entries (id, project_id, start_time, end_time, duration, description, tags, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
      [id, entry.projectId, entry.startTime, entry.endTime, entry.duration, entry.description, JSON.stringify(entry.tags), now]
    )
    
    return {
      id,
      ...entry,
      createdAt: now,
    }
  }

  async updateTimeEntry(id: string, updates: Partial<Omit<TimeEntry, 'id' | 'createdAt'>>): Promise<TimeEntry | null> {
    const db = this.ensureDb()
    const existing = await this.getTimeEntryById(id)
    if (!existing) return null
    
    const fields: string[] = []
    const values: (string | number | null)[] = []
    
    if (updates.projectId !== undefined) {
      fields.push('project_id = $' + (values.length + 1))
      values.push(updates.projectId)
    }
    if (updates.startTime !== undefined) {
      fields.push('start_time = $' + (values.length + 1))
      values.push(updates.startTime)
    }
    if (updates.endTime !== undefined) {
      fields.push('end_time = $' + (values.length + 1))
      values.push(updates.endTime)
    }
    if (updates.duration !== undefined) {
      fields.push('duration = $' + (values.length + 1))
      values.push(updates.duration)
    }
    if (updates.description !== undefined) {
      fields.push('description = $' + (values.length + 1))
      values.push(updates.description)
    }
    if (updates.tags !== undefined) {
      fields.push('tags = $' + (values.length + 1))
      values.push(JSON.stringify(updates.tags))
    }
    
    if (fields.length === 0) return existing
    
    values.push(id)
    
    await db.execute(
      `UPDATE time_entries SET ${fields.join(', ')} WHERE id = $${values.length}`,
      values
    )
    
    return this.getTimeEntryById(id)
  }

  async deleteTimeEntry(id: string): Promise<boolean> {
    const db = this.ensureDb()
    await db.execute('DELETE FROM time_entries WHERE id = $1', [id])
    return true
  }

  async exportData(): Promise<string> {
    const projects = await this.getProjects()
    const entries = await this.getTimeEntries()
    
    const headers = ['project_id', 'project_name', 'start_time', 'end_time', 'duration', 'description', 'tags']
    
    const rows = entries.map(entry => {
      const project = projects.find(p => p.id === entry.projectId)
      return [
        entry.projectId,
        project?.name || '',
        new Date(entry.startTime).toISOString(),
        entry.endTime ? new Date(entry.endTime).toISOString() : '',
        entry.duration.toString(),
        entry.description || '',
        entry.tags.join(';'),
      ]
    })
    
    return [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ].join('\n')
  }

  async importData(csvData: string): Promise<{ success: number; failed: number }> {
    const lines = csvData.trim().split('\n')
    if (lines.length < 2) return { success: 0, failed: 0 }
    
    const projects = await this.getProjects()
    const projectMap = new Map(projects.map(p => [p.id, p]))
    const projectNameMap = new Map(projects.map(p => [p.name.toLowerCase(), p]))
    
    const db = this.ensureDb()
    let success = 0
    let failed = 0
    
    const now = Date.now()
    
    for (let i = 1; i < lines.length; i++) {
      try {
        const line = lines[i]
        const cells = this.parseCsvLine(line)
        
        if (cells.length < 3) {
          failed++
          continue
        }
        
        const projectId = cells[0]?.trim()
        const projectName = cells[1]?.trim()
        const startTimeStr = cells[2]?.trim()
        const endTimeStr = cells[3]?.trim()
        const durationStr = cells[4]?.trim()
        const description = cells[5]?.trim() || null
        const tagsStr = cells[6]?.trim() || ''
        
        let targetProjectId = projectId
        
        if (!projectMap.has(projectId)) {
          const projectFromName = projectNameMap.get(projectName.toLowerCase())
          if (projectFromName) {
            targetProjectId = projectFromName.id
          } else {
            const newProject = await this.createProject({
              name: projectName || 'Imported Project',
              parentId: null,
              color: '#3b82f6',
              icon: null,
            })
            targetProjectId = newProject.id
            projectMap.set(newProject.id, newProject)
            projectNameMap.set(newProject.name.toLowerCase(), newProject)
          }
        }
        
        const startTime = new Date(startTimeStr).getTime()
        if (isNaN(startTime)) {
          failed++
          continue
        }
        
        const endTime = endTimeStr ? new Date(endTimeStr).getTime() : null
        const duration = durationStr ? parseInt(durationStr, 10) : (endTime ? endTime - startTime : 3600000)
        const tags = tagsStr ? tagsStr.split(';').map(t => t.trim()).filter(Boolean) : []
        
        const id = generateId()
        
        await db.execute(
          'INSERT INTO time_entries (id, project_id, start_time, end_time, duration, description, tags, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
          [id, targetProjectId, startTime, endTime, duration, description, JSON.stringify(tags), now]
        )
        
        success++
      } catch (error) {
        console.error('Error importing row:', error)
        failed++
      }
    }
    
    return { success, failed }
  }

  private parseCsvLine(line: string): string[] {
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
        result.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    
    result.push(current.trim())
    return result
  }
}
