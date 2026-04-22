export { useTimerStore, formatDuration } from '@/stores/timer-store'
export { useProjectStore } from '@/stores/project-store'
export { useAppStore } from '@/stores/app-store'
export { getDatabase, closeDatabase, isTauriEnvironment } from '@/lib/database'
export type { IDatabase } from '@/lib/database'
export type { 
  Project, 
  TimeEntry, 
  FocusStats, 
  ViewMode, 
  DateRange 
} from '@/lib/types'
