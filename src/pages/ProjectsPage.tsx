import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Plus, Edit, Trash2, ChevronRight, ChevronDown, Folder, PieChart as PieChartIcon, Clock, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog'
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { useProjectStore, getDatabase, formatDuration, type Project, type TimeEntry } from '@/lib/imports'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316']

function getAllChildProjectIds(projects: Project[], parentId: string): Set<string> {
  const ids = new Set<string>()
  const queue = [parentId]
  
  while (queue.length > 0) {
    const current = queue.shift()!
    ids.add(current)
    projects
      .filter(p => p.parentId === current)
      .forEach(child => queue.push(child.id))
  }
  
  return ids
}

function ProjectTreeItem({ 
  project, 
  children,
  level,
  onEdit,
  onDelete,
}: { 
  project: Project
  children: React.ReactNode
  level: number
  onEdit: (project: Project) => void
  onDelete: (project: Project) => void
}) {
  const [isExpanded, setIsExpanded] = useState(true)
  const { projects } = useProjectStore()
  const hasChildren = projects.some(p => p.parentId === project.id)

  return (
    <div>
      <div 
        className="flex items-center gap-2 px-3 py-2 hover:bg-accent/50 rounded-lg transition-colors group"
        style={{ paddingLeft: `${level * 16 + 12}px` }}
      >
        {hasChildren ? (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-0.5 hover:bg-accent rounded"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        ) : (
          <div className="w-5" />
        )}
        
        <Link 
          to={`/projects/${project.id}`}
          className="flex items-center gap-2 flex-1 min-w-0"
        >
          <div 
            className="w-4 h-4 rounded flex-shrink-0"
            style={{ backgroundColor: project.color }}
          />
          <span className="font-medium truncate">{project.name}</span>
        </Link>
        
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(project)}>
            <Edit className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onDelete(project)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      
      {isExpanded && children}
    </div>
  )
}

function renderProjectTree(
  projects: Project[],
  parentId: string | null,
  level: number,
  onEdit: (project: Project) => void,
  onDelete: (project: Project) => void
): React.ReactNode {
  const children = projects.filter(p => p.parentId === parentId)
  
  if (children.length === 0) return null

  return children.map(project => (
    <ProjectTreeItem
      key={project.id}
      project={project}
      level={level}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      {renderProjectTree(projects, project.id, level + 1, onEdit, onDelete)}
    </ProjectTreeItem>
  ))
}

export default function ProjectsPage() {
  const { projects, loadProjects, updateProject, deleteProject, createProject, getProjectPath, getChildProjects } = useProjectStore()
  const [entries, setEntries] = useState<TimeEntry[]>([])
  const { projectId } = useParams<{ projectId?: string }>()
  
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [editName, setEditName] = useState('')
  const [editParentId, setEditParentId] = useState('root')
  const [editColor, setEditColor] = useState(COLORS[0])
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  
  const [newDialogOpen, setNewDialogOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newParentId, setNewParentId] = useState('root')
  const [newColor, setNewColor] = useState(COLORS[0])

  useEffect(() => {
    loadProjects()
    loadAllEntries()
  }, [loadProjects])

  const loadAllEntries = async () => {
    try {
      const db = await getDatabase()
      const allEntries = await db.getTimeEntries()
      setEntries(allEntries)
    } catch (error) {
      console.error('Failed to load entries:', error)
    }
  }

  const handleEdit = (project: Project) => {
    setEditingProject(project)
    setEditName(project.name)
    setEditParentId(project.parentId ?? 'root')
    setEditColor(project.color)
    setEditDialogOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingProject || !editName.trim()) return
    
    await updateProject(editingProject.id, {
      name: editName.trim(),
      parentId: editParentId === 'root' ? null : editParentId,
      color: editColor,
    })
    
    setEditDialogOpen(false)
    setEditingProject(null)
  }

  const handleDelete = (project: Project) => {
    setDeletingProject(project)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!deletingProject) return
    
    await deleteProject(deletingProject.id)
    setDeleteDialogOpen(false)
    setDeletingProject(null)
  }

  const handleCreate = async () => {
    if (!newName.trim()) return
    
    await createProject({
      name: newName.trim(),
      parentId: newParentId === 'root' ? null : newParentId,
      color: newColor,
      icon: null,
    })
    
    setNewDialogOpen(false)
    setNewName('')
    setNewParentId('root')
    setNewColor(COLORS[Math.floor(Math.random() * COLORS.length)])
  }

  const currentProject = projectId ? projects.find(p => p.id === projectId) : null
  const projectPath = currentProject ? getProjectPath(currentProject.id) : []
  
  const relevantProjectIds = currentProject 
    ? getAllChildProjectIds(projects, currentProject.id)
    : new Set(projects.map(p => p.id))
  
  const relevantEntries = entries.filter(e => relevantProjectIds.has(e.projectId))
  const totalDuration = relevantEntries.reduce((sum, e) => sum + e.duration, 0)
  
  const projectDurations = new Map<string, number>()
  relevantEntries.forEach(entry => {
    const current = projectDurations.get(entry.projectId) || 0
    projectDurations.set(entry.projectId, current + entry.duration)
  })
  
  const pieData = Array.from(projectDurations.entries())
    .map(([pid, duration]) => {
      const project = projects.find(p => p.id === pid)
      return {
        name: project?.name || 'Unknown',
        value: Math.round(duration / 60000),
        color: project?.color || COLORS[0],
      }
    })
    .filter(d => d.value > 0)

  const avgSessionDuration = relevantEntries.length > 0 
    ? totalDuration / relevantEntries.length 
    : 0

  if (currentProject) {
    const childProjects = getChildProjects(currentProject.id)
    
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/projects" className="hover:underline">
            Projects
          </Link>
          {projectPath.slice(0, -1).map(p => (
            <span key={p.id} className="flex items-center gap-2">
              <ChevronRight className="h-3 w-3" />
              <Link to={`/projects/${p.id}`} className="hover:underline">
                {p.name}
              </Link>
            </span>
          ))}
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-medium">{currentProject.name}</span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div 
              className="w-6 h-6 rounded"
              style={{ backgroundColor: currentProject.color }}
            />
            <h1 className="text-2xl font-bold tracking-tight">{currentProject.name}</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => handleEdit(currentProject)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {Math.floor(totalDuration / 3600000)}h {Math.floor((totalDuration % 3600000) / 60000)}m
              </div>
              <p className="text-xs text-muted-foreground">{relevantEntries.length} sessions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Session</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {Math.round(avgSessionDuration / 60000)} min
              </div>
              <p className="text-xs text-muted-foreground">per session</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Sub-projects</CardTitle>
              <Folder className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{childProjects.length}</div>
              <div className="flex flex-wrap gap-1 mt-1">
                {childProjects.slice(0, 3).map(p => (
                  <Badge key={p.id} variant="secondary" className="text-xs" style={{ backgroundColor: p.color + '20', color: p.color }}>
                    {p.name}
                  </Badge>
                ))}
                {childProjects.length > 3 && (
                  <Badge variant="secondary" className="text-xs">
                    +{childProjects.length - 3}
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {pieData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Time Distribution</CardTitle>
              <CardDescription>Breakdown by sub-project</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => [`${value} min`, 'Duration']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {childProjects.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Sub-projects</CardTitle>
              <CardDescription>Projects under {currentProject.name}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {childProjects.map(project => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="flex items-center gap-3 p-2 hover:bg-accent rounded-lg transition-colors"
                  >
                    <div 
                      className="w-4 h-4 rounded"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="font-medium">{project.name}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground">Manage your projects and categories</p>
        </div>
        
        <Dialog open={newDialogOpen} onOpenChange={(open) => {
          setNewDialogOpen(open)
          if (!open) {
            setNewName('')
            setNewParentId('root')
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Project</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="new-name">Name</Label>
                <Input
                  id="new-name"
                  placeholder="Project name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-parent">Parent Project</Label>
                <Select value={newParentId} onValueChange={setNewParentId}>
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
                        newColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setNewColor(color)}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setNewDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={!newName.trim()}>
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
            <Folder className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{projects.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.floor(totalDuration / 3600000)}h {Math.floor((totalDuration % 3600000) / 60000)}m
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Root Projects</CardTitle>
            <PieChartIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {projects.filter(p => p.parentId === null).length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Projects</CardTitle>
          <CardDescription>Click on a project to view details</CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Folder className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No projects yet</p>
              <p className="text-sm">Click "New Project" to get started</p>
            </div>
          ) : (
            <div className="space-y-1">
              {renderProjectTree(projects, null, 0, handleEdit, handleDelete)}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-parent">Parent Project</Label>
              <Select value={editParentId} onValueChange={setEditParentId}>
                <SelectTrigger>
                  <SelectValue placeholder="None (Root)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="root">None (Root)</SelectItem>
                  {projects
                    .filter(p => p.parentId === null && p.id !== editingProject?.id)
                    .map(p => (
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
                      editColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                    }`}
                    style={{ backgroundColor: color }}
                    onClick={() => setEditColor(color)}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={!editName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {deletingProject && (
              <p className="text-muted-foreground">
                Are you sure you want to delete <span className="font-medium text-foreground">"{deletingProject.name}"</span>?
                <br /><br />
                This will also delete all sub-projects and time entries associated with this project.
                This action cannot be undone.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
