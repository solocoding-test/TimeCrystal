import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { MiniTimer } from '@/components/MiniTimer'
import { getDatabase, useTimerStore, useProjectStore } from '@/lib/imports'

const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage'))
const HistoryPage = lazy(() => import('@/pages/HistoryPage'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="text-muted-foreground text-sm">Loading...</span>
      </div>
    </div>
  )
}

function AppInitializer() {
  const { loadActiveEntry } = useTimerStore()
  const { loadProjects } = useProjectStore()

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const db = await getDatabase()
        console.log('Database initialized:', db)
        await loadActiveEntry()
        await loadProjects()
      } catch (error) {
        console.error('Failed to initialize app:', error)
      }
    }

    initializeApp()
  }, [loadActiveEntry, loadProjects])

  return null
}

function KeyboardShortcuts() {
  const { toggleTimer, isRunning, selectedProjectId } = useTimerStore()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'T') {
        e.preventDefault()
        if (isRunning || selectedProjectId) {
          toggleTimer()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [toggleTimer, isRunning, selectedProjectId])

  return null
}

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <>
        <Layout />
        <MiniTimer />
        <AppInitializer />
        <KeyboardShortcuts />
      </>
    ),
    children: [
      {
        index: true,
        element: (
          <Suspense fallback={<PageLoader />}>
            <DashboardPage />
          </Suspense>
        ),
      },
      {
        path: 'projects',
        element: (
          <Suspense fallback={<PageLoader />}>
            <ProjectsPage />
          </Suspense>
        ),
      },
      {
        path: 'projects/:projectId',
        element: (
          <Suspense fallback={<PageLoader />}>
            <ProjectsPage />
          </Suspense>
        ),
      },
      {
        path: 'history',
        element: (
          <Suspense fallback={<PageLoader />}>
            <HistoryPage />
          </Suspense>
        ),
      },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
