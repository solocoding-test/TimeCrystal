import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { 
  LayoutDashboard, 
  FolderTree, 
  Clock, 
  Menu, 
  X,
  Plus,
  Download,
  Upload,
  Settings,
  Timer,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select'
import { useAppStore, useProjectStore, getDatabase, type Project } from '@/lib/imports'
import { useState } from 'react'

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
  '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#6366f1'
]

function getRandomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)]
}

function renderProjectTreeNav(
  projects: Project[], 
  parentId: string | null, 
  level: number,
  locationPath: string
): React.ReactNode {
  const children = projects.filter(p => p.parentId === parentId)
  
  if (children.length === 0) return null

  return children.map(project => {
    const hasChildren = projects.some(p => p.parentId === project.id)
    
    return (
      <div key={project.id}>
        <Link
          to={`/projects/${project.id}`}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground ${
            locationPath === `/projects/${project.id}` ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'
          }`}
          style={{ marginLeft: `${level * 12}px` }}
        >
          <div 
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: project.color }}
          />
          <span className="truncate">{project.name}</span>
        </Link>
        {hasChildren && renderProjectTreeNav(projects, project.id, level + 1, locationPath)}
      </div>
    )
  })
}

export function Layout() {
  const { sidebarOpen, setSidebarOpen, toggleSidebar } = useAppStore()
  const { projects, loadProjects, createProject } = useProjectStore()
  const location = useLocation()
  
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectParentId, setNewProjectParentId] = useState<string>('root')
  const [newProjectColor, setNewProjectColor] = useState(getRandomColor)
  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [importResult, setImportResult] = useState<{ success: number; failed: number } | null>(null)

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return
    
    try {
      await createProject({
        name: newProjectName.trim(),
        parentId: newProjectParentId === 'root' ? null : newProjectParentId,
        color: newProjectColor,
        icon: null,
      })
      setNewProjectName('')
      setNewProjectParentId('root')
      setNewProjectColor(getRandomColor())
      setShowNewProjectDialog(false)
    } catch (error) {
      console.error('Failed to create project:', error)
    }
  }

  const handleExport = async () => {
    try {
      const db = await getDatabase()
      const csvData = await db.exportData()
      
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `timecrystal-export-${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Failed to export:', error)
    }
  }

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const db = await getDatabase()
      const result = await db.importData(text)
      setImportResult(result)
      
      if (result.success > 0) {
        loadProjects()
      }
    } catch (error) {
      console.error('Failed to import:', error)
      setImportResult({ success: 0, failed: 1 })
    }
  }

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/projects', label: 'Projects', icon: FolderTree },
    { path: '/history', label: 'History', icon: Clock },
  ]

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-14 items-center px-4">
          <Button
            variant="ghost"
            size="icon"
            className="mr-2 lg:hidden"
            onClick={toggleSidebar}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
          
          <div className="flex items-center gap-2 mr-4">
            <Timer className="h-5 w-5 text-primary" />
            <span className="font-semibold">TimeCrystal</span>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" onClick={handleExport}>
                  <Download className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Export</span>
                </Button>
              </DialogTrigger>
            </Dialog>

            <Dialog open={importDialogOpen} onOpenChange={(open) => {
              setImportDialogOpen(open)
              if (!open) setImportResult(null)
            }}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm">
                  <Upload className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Import</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Import Data</DialogTitle>
                  <DialogDescription>
                    Import time entries from a CSV file. The file should have columns: project_id or project_name, start_time.
                  </DialogDescription>
                </DialogHeader>
                {importResult ? (
                  <div className="space-y-4 py-4">
                    <div className="text-center space-y-2">
                      <p className="text-sm text-muted-foreground">Import complete</p>
                      <div className="flex items-center justify-center gap-8">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-emerald-500">{importResult.success}</div>
                          <div className="text-xs text-muted-foreground">Success</div>
                        </div>
                        {importResult.failed > 0 && (
                          <div className="text-center">
                            <div className="text-2xl font-bold text-destructive">{importResult.failed}</div>
                            <div className="text-xs text-muted-foreground">Failed</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 py-4">
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                      <Label htmlFor="csv-import">CSV File</Label>
                      <Input 
                        id="csv-import" 
                        type="file" 
                        accept=".csv"
                        onChange={handleImportFile}
                      />
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside 
          className={`
            fixed lg:sticky top-14 z-30 h-[calc(100vh-3.5rem)] 
            border-r bg-background transition-all duration-300
            ${sidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0 lg:w-16'}
            lg:block
          `}
        >
          <div className="flex h-full flex-col">
            <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
              <div className="space-y-1 pb-2">
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = location.pathname === item.path
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => {
                        if (window.innerWidth < 1024) {
                          setSidebarOpen(false)
                        }
                      }}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive 
                          ? 'bg-accent text-accent-foreground font-medium' 
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4 flex-shrink-0" />
                      <span className={sidebarOpen ? 'block' : 'hidden lg:hidden'}>
                        {item.label}
                      </span>
                    </Link>
                  )
                })}
              </div>

              <Separator className="my-2" />

              <div className="space-y-1">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className={`text-xs font-medium text-muted-foreground ${sidebarOpen ? 'block' : 'hidden'}`}>
                    Projects
                  </span>
                  <Dialog open={showNewProjectDialog} onOpenChange={setShowNewProjectDialog}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>New Project</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="project-name">Name</Label>
                          <Input
                            id="project-name"
                            placeholder="Project name"
                            value={newProjectName}
                            onChange={(e) => setNewProjectName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCreateProject()
                            }}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="parent-project">Parent Project</Label>
                          <Select value={newProjectParentId} onValueChange={setNewProjectParentId}>
                            <SelectTrigger>
                              <SelectValue placeholder="None (Root)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="root">None (Root)</SelectItem>
                              {projects.filter(p => p.parentId === null).map(p => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Color</Label>
                          <div className="flex flex-wrap gap-2">
                            {COLORS.map(color => (
                              <button
                                key={color}
                                type="button"
                                className={`w-6 h-6 rounded-full transition-transform hover:scale-110 ${
                                  newProjectColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                                }`}
                                style={{ backgroundColor: color }}
                                onClick={() => setNewProjectColor(color)}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="ghost" onClick={() => setShowNewProjectDialog(false)}>
                          Cancel
                        </Button>
                        <Button onClick={handleCreateProject} disabled={!newProjectName.trim()}>
                          Create
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                
                <div className="space-y-0.5">
                  {renderProjectTreeNav(projects, null, 0, location.pathname)}
                </div>
              </div>
            </nav>

            <div className="p-2 border-t">
              <Button 
                variant="ghost" 
                className="w-full justify-start text-muted-foreground"
              >
                <Settings className="h-4 w-4 mr-3" />
                <span className={sidebarOpen ? 'block' : 'hidden'}>Settings</span>
              </Button>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-20 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={toggleSidebar}
        />
      )}
    </div>
  )
}
