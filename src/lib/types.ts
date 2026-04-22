export interface Project {
  id: string
  name: string
  parentId: string | null
  color: string
  icon: string | null
  createdAt: number
  updatedAt: number
}

export interface TimeEntry {
  id: string
  projectId: string
  startTime: number
  endTime: number | null
  duration: number
  description: string | null
  tags: string[]
  createdAt: number
}

export interface FocusStats {
  date: string
  focusScore: number
  totalDuration: number
  switchCount: number
  projectCount: number
}

export type ViewMode = 'day' | 'week' | 'month'

export interface DateRange {
  start: Date
  end: Date
}
