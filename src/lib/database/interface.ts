import type { Project, TimeEntry, DateRange } from '../types'

export interface IDatabase {
  init(): Promise<void>
  close(): Promise<void>
  
  getProjects(): Promise<Project[]>
  getProjectById(id: string): Promise<Project | null>
  getProjectsByParentId(parentId: string | null): Promise<Project[]>
  createProject(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project>
  updateProject(id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>): Promise<Project | null>
  deleteProject(id: string): Promise<boolean>
  
  getTimeEntries(): Promise<TimeEntry[]>
  getTimeEntriesByDateRange(range: DateRange): Promise<TimeEntry[]>
  getTimeEntryById(id: string): Promise<TimeEntry | null>
  getActiveTimeEntry(): Promise<TimeEntry | null>
  createTimeEntry(entry: Omit<TimeEntry, 'id' | 'createdAt'>): Promise<TimeEntry>
  updateTimeEntry(id: string, updates: Partial<Omit<TimeEntry, 'id' | 'createdAt'>>): Promise<TimeEntry | null>
  deleteTimeEntry(id: string): Promise<boolean>
  
  exportData(): Promise<string>
  importData(csvData: string): Promise<{ success: number; failed: number }>
}
