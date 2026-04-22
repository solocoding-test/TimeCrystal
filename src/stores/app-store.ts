import { create } from 'zustand'
import type { ViewMode, DateRange } from '@/lib/types'

interface AppState {
  isInitialized: boolean
  currentView: ViewMode
  selectedDate: Date
  dateRange: DateRange
  sidebarOpen: boolean
  miniTimerVisible: boolean
  selectedProjectFilter: string | null
  
  setInitialized: (value: boolean) => void
  setCurrentView: (view: ViewMode) => void
  setSelectedDate: (date: Date) => void
  setDateRange: (range: DateRange) => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  toggleMiniTimer: () => void
  setMiniTimerVisible: (visible: boolean) => void
  setSelectedProjectFilter: (projectId: string | null) => void
  navigateDate: (direction: 'prev' | 'next') => void
}

function getDateRangeForView(date: Date, view: ViewMode): DateRange {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  
  const start = new Date(d)
  const end = new Date(d)
  
  switch (view) {
    case 'day':
      end.setHours(23, 59, 59, 999)
      break
    case 'week':
      const dayOfWeek = start.getDay()
      const diff = start.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
      start.setDate(diff)
      end.setDate(start.getDate() + 6)
      end.setHours(23, 59, 59, 999)
      break
    case 'month':
      start.setDate(1)
      end.setMonth(start.getMonth() + 1, 0)
      end.setHours(23, 59, 59, 999)
      break
  }
  
  return { start, end }
}

export const useAppStore = create<AppState>((set, get) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  return {
    isInitialized: false,
    currentView: 'week',
    selectedDate: today,
    dateRange: getDateRangeForView(today, 'week'),
    sidebarOpen: true,
    miniTimerVisible: true,
    selectedProjectFilter: null,

    setInitialized: (value) => set({ isInitialized: value }),
    
    setCurrentView: (view) => {
      const { selectedDate } = get()
      set({
        currentView: view,
        dateRange: getDateRangeForView(selectedDate, view),
      })
    },
    
    setSelectedDate: (date) => {
      const { currentView } = get()
      set({
        selectedDate: date,
        dateRange: getDateRangeForView(date, currentView),
      })
    },
    
    setDateRange: (range) => set({ dateRange: range }),
    
    toggleSidebar: () => set(state => ({ sidebarOpen: !state.sidebarOpen })),
    
    setSidebarOpen: (open) => set({ sidebarOpen: open }),
    
    toggleMiniTimer: () => set(state => ({ miniTimerVisible: !state.miniTimerVisible })),
    
    setMiniTimerVisible: (visible) => set({ miniTimerVisible: visible }),
    
    setSelectedProjectFilter: (projectId) => set({ selectedProjectFilter: projectId }),
    
    navigateDate: (direction) => {
      const { selectedDate, currentView } = get()
      const newDate = new Date(selectedDate)
      
      switch (currentView) {
        case 'day':
          newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1))
          break
        case 'week':
          newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7))
          break
        case 'month':
          newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1))
          break
      }
      
      set({
        selectedDate: newDate,
        dateRange: getDateRangeForView(newDate, currentView),
      })
    },
  }
})
