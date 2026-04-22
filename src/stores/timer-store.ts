import { create } from 'zustand'
import type { TimeEntry, Project } from '@/lib/types'
import { getDatabase } from '@/lib/database'

interface TimerState {
  isRunning: boolean
  isPaused: boolean
  selectedProjectId: string | null
  selectedProject: Project | null
  activeEntry: TimeEntry | null
  elapsedTime: number
  startTime: number | null
  lastTick: number | null
  
  setSelectedProject: (projectId: string | null, project?: Project | null) => void
  startTimer: () => Promise<void>
  pauseTimer: () => Promise<void>
  resumeTimer: () => Promise<void>
  stopTimer: (description?: string, tags?: string[]) => Promise<void>
  toggleTimer: () => Promise<void>
  tick: () => void
  loadActiveEntry: () => Promise<void>
  resetTimer: () => void
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export const useTimerStore = create<TimerState>((set, get) => ({
  isRunning: false,
  isPaused: false,
  selectedProjectId: null,
  selectedProject: null,
  activeEntry: null,
  elapsedTime: 0,
  startTime: null,
  lastTick: null,

  setSelectedProject: (projectId, project = null) => {
    set({
      selectedProjectId: projectId,
      selectedProject: project,
    })
  },

  startTimer: async () => {
    const { selectedProjectId, isRunning, isPaused } = get()
    
    if (isRunning && !isPaused) return
    if (!selectedProjectId) return

    const db = await getDatabase()
    
    if (isPaused) {
      await get().resumeTimer()
      return
    }

    const now = Date.now()
    const newEntry = await db.createTimeEntry({
      projectId: selectedProjectId,
      startTime: now,
      endTime: null,
      duration: 0,
      description: null,
      tags: [],
    })

    set({
      isRunning: true,
      isPaused: false,
      activeEntry: newEntry,
      startTime: now,
      lastTick: now,
      elapsedTime: 0,
    })
  },

  pauseTimer: async () => {
    const { isRunning, isPaused, activeEntry, startTime } = get()
    if (!isRunning || isPaused || !activeEntry || !startTime) return

    const now = Date.now()
    const elapsed = now - startTime
    const db = await getDatabase()

    const updatedEntry = await db.updateTimeEntry(activeEntry.id, {
      duration: elapsed,
    })

    set({
      isPaused: true,
      elapsedTime: elapsed,
      activeEntry: updatedEntry,
    })
  },

  resumeTimer: async () => {
    const { isPaused, activeEntry, elapsedTime } = get()
    if (!isPaused || !activeEntry) return

    const now = Date.now()

    set({
      isPaused: false,
      startTime: now,
      lastTick: now,
    })
  },

  stopTimer: async (description: string | null = null, tags: string[] = []) => {
    const { isRunning, activeEntry, startTime, elapsedTime, isPaused } = get()
    if (!activeEntry) return

    const now = Date.now()
    let finalDuration = elapsedTime
    if (isRunning && !isPaused && startTime) {
      finalDuration = now - startTime
    }

    const db = await getDatabase()
    await db.updateTimeEntry(activeEntry.id, {
      endTime: now,
      duration: finalDuration,
      description,
      tags,
    })

    set({
      isRunning: false,
      isPaused: false,
      activeEntry: null,
      elapsedTime: 0,
      startTime: null,
      lastTick: null,
    })
  },

  toggleTimer: async () => {
    const { isRunning, isPaused } = get()
    
    if (!isRunning) {
      await get().startTimer()
    } else if (isPaused) {
      await get().resumeTimer()
    } else {
      await get().pauseTimer()
    }
  },

  tick: () => {
    const { isRunning, isPaused, startTime, lastTick } = get()
    if (!isRunning || isPaused || !startTime) return

    const now = Date.now()
    const elapsed = now - startTime

    set({
      elapsedTime: elapsed,
      lastTick: now,
    })
  },

  loadActiveEntry: async () => {
    const db = await getDatabase()
    const activeEntry = await db.getActiveTimeEntry()
    
    if (activeEntry) {
      const now = Date.now()
      const elapsed = now - activeEntry.startTime
      
      if (elapsed < 0 || elapsed > 86400000) {
        await db.updateTimeEntry(activeEntry.id, {
          endTime: activeEntry.startTime + 3600000,
          duration: 3600000,
        })
        set({
          isRunning: false,
          isPaused: false,
          activeEntry: null,
          elapsedTime: 0,
          startTime: null,
          lastTick: null,
        })
        return
      }

      set({
        isRunning: true,
        isPaused: false,
        activeEntry,
        elapsedTime: elapsed,
        startTime: activeEntry.startTime,
        lastTick: now,
      })
    }
  },

  resetTimer: () => {
    set({
      isRunning: false,
      isPaused: false,
      activeEntry: null,
      elapsedTime: 0,
      startTime: null,
      lastTick: null,
    })
  },
}))

export { formatDuration }
