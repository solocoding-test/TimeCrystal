import { useState, useEffect, useRef, useMemo } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { format, startOfDay, endOfDay, subDays } from 'date-fns'
import { Clock, Edit, Trash2, ChevronLeft, ChevronRight, Calendar, Filter, Search, X, Tag } from 'lucide-react'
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
} from '@/components/ui/dialog'
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useProjectStore, getDatabase, formatDuration, type TimeEntry, type Project } from '@/lib/imports'

function EntryRow({ 
  entry, 
  projects, 
  onEdit, 
  onDelete,
  isLast,
}: { 
  entry: TimeEntry
  projects: Project[]
  onEdit: (entry: TimeEntry) => void
  onDelete: (entry: TimeEntry) => void
  isLast: boolean
}) {
  const project = projects.find(p => p.id === entry.projectId)
  
  const startTime = new Date(entry.startTime)
  const endTime = entry.endTime ? new Date(entry.endTime) : null
  
  return (
    <div className={`flex items-center gap-4 px-4 py-3 hover:bg-accent/50 transition-colors group ${!isLast ? 'border-b border-border/50' : ''}`}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div 
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: project?.color || '#666' }}
        />
        
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{project?.name || 'Unknown'}</span>
            {entry.tags.length > 0 && (
              <div className="flex gap-1 flex-shrink-0">
                {entry.tags.slice(0, 2).map((tag, i) => (
                  <Badge key={i} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
                {entry.tags.length > 2 && (
                  <Badge variant="secondary" className="text-xs">
                    +{entry.tags.length - 2}
                  </Badge>
                )}
              </div>
            )}
          </div>
          {entry.description && (
            <p className="text-sm text-muted-foreground truncate">{entry.description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6 flex-shrink-0">
        <div className="text-right min-w-[160px]">
          <div className="font-mono text-sm">
            {format(startTime, 'HH:mm')}
            {endTime && (
              <span className="text-muted-foreground">
                {' '}- {format(endTime, 'HH:mm')}
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {format(startTime, 'MMM d, yyyy')}
          </div>
        </div>

        <div className="text-right min-w-[80px]">
          <span className="font-mono text-sm font-medium">
            {formatDuration(entry.duration)}
          </span>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(entry)}>
            <Edit className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => onDelete(entry)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function HistoryPage() {
  const { projects, loadProjects } = useProjectStore()
  const [entries, setEntries] = useState<TimeEntry[]>([])
  const [filteredEntries, setFilteredEntries] = useState<TimeEntry[]>([])
  
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('all')
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'))
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)
  const [editDescription, setEditDescription] = useState('')
  const [editTags, setEditTags] = useState('')
  const [editProjectId, setEditProjectId] = useState('')
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<TimeEntry | null>(null)

  const parentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadProjects()
    loadEntries()
  }, [loadProjects])

  useEffect(() => {
    filterEntries()
  }, [entries, searchQuery, selectedProjectFilter, startDate, endDate])

  const loadEntries = async () => {
    try {
      const db = await getDatabase()
      const allEntries = await db.getTimeEntries()
      setEntries(allEntries)
    } catch (error) {
      console.error('Failed to load entries:', error)
    }
  }

  const filterEntries = () => {
    let result = [...entries]
    
    if (selectedProjectFilter !== 'all') {
      result = result.filter(e => e.projectId === selectedProjectFilter)
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      result = result.filter(e => {
        const project = projects.find(p => p.id === e.projectId)
        return (
          project?.name.toLowerCase().includes(query) ||
          e.description?.toLowerCase().includes(query) ||
          e.tags.some(t => t.toLowerCase().includes(query))
        )
      })
    }
    
    const start = startOfDay(new Date(startDate))
    const end = endOfDay(new Date(endDate))
    result = result.filter(e => 
      e.startTime >= start.getTime() && e.startTime <= end.getTime()
    )
    
    result.sort((a, b) => b.startTime - a.startTime)
    
    setFilteredEntries(result)
  }

  const handleEdit = (entry: TimeEntry) => {
    setEditingEntry(entry)
    setEditDescription(entry.description || '')
    setEditTags(entry.tags.join(', '))
    setEditProjectId(entry.projectId)
    setEditDialogOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingEntry) return
    
    const db = await getDatabase()
    const tags = editTags
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
    
    await db.updateTimeEntry(editingEntry.id, {
      projectId: editProjectId,
      description: editDescription || null,
      tags,
    })
    
    loadEntries()
    setEditDialogOpen(false)
    setEditingEntry(null)
  }

  const handleDelete = (entry: TimeEntry) => {
    setDeletingEntry(entry)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!deletingEntry) return
    
    const db = await getDatabase()
    await db.deleteTimeEntry(deletingEntry.id)
    
    loadEntries()
    setDeleteDialogOpen(false)
    setDeletingEntry(null)
  }

  const rowVirtualizer = useVirtualizer({
    count: filteredEntries.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 72,
    overscan: 10,
  })

  const totalDuration = useMemo(() => 
    filteredEntries.reduce((sum, e) => sum + e.duration, 0),
    [filteredEntries]
  )

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">History</h1>
          <p className="text-muted-foreground">View and manage your time entries</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {filteredEntries.length} entries · <span className="font-mono font-medium">{formatDuration(totalDuration)}</span>
          </span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search entries..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <Select value={selectedProjectFilter} onValueChange={setSelectedProjectFilter}>
              <SelectTrigger className="w-[180px]">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4" />
                  <SelectValue placeholder="All Projects" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {projects.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary">
                  <Calendar className="h-4 w-4 mr-2" />
                  {startDate === endDate 
                    ? format(new Date(startDate), 'MMM d, yyyy')
                    : `${format(new Date(startDate), 'MMM d')} - ${format(new Date(endDate), 'MMM d, yyyy')}`
                  }
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-4">
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label htmlFor="start-date">Start Date</Label>
                    <Input
                      id="start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="end-date">End Date</Label>
                    <Input
                      id="end-date"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                  <Separator />
                  <div className="flex gap-2">
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        const today = new Date()
                        setStartDate(format(today, 'yyyy-MM-dd'))
                        setEndDate(format(today, 'yyyy-MM-dd'))
                      }}
                    >
                      Today
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        const today = new Date()
                        setStartDate(format(subDays(today, 7), 'yyyy-MM-dd'))
                        setEndDate(format(today, 'yyyy-MM-dd'))
                      }}
                    >
                      Last 7 days
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        const today = new Date()
                        setStartDate(format(subDays(today, 30), 'yyyy-MM-dd'))
                        setEndDate(format(today, 'yyyy-MM-dd'))
                      }}
                    >
                      Last 30 days
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Clock className="h-12 w-12 mb-3 opacity-50" />
              <p className="font-medium">No entries found</p>
              <p className="text-sm">Try adjusting your filters or start tracking time</p>
            </div>
          ) : (
            <div
              ref={parentRef}
              className="h-[calc(100vh-280px)] min-h-[400px] overflow-auto"
            >
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const entry = filteredEntries[virtualRow.index]
                  const isLast = virtualRow.index === filteredEntries.length - 1
                  
                  return (
                    <div
                      key={virtualRow.key}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <EntryRow
                        entry={entry}
                        projects={projects}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        isLast={isLast}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Time Entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={editProjectId} onValueChange={setEditProjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Input
                id="edit-description"
                placeholder="What were you working on?"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-tags">Tags</Label>
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="edit-tags"
                  placeholder="tag1, tag2, tag3"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  className="flex-1"
                />
              </div>
              {editTags && (
                <div className="flex flex-wrap gap-1">
                  {editTags.split(',').map((tag, i) => {
                    const trimmed = tag.trim()
                    if (!trimmed) return null
                    return (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {trimmed}
                      </Badge>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Time Entry</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground">
              Are you sure you want to delete this time entry?
              <br /><br />
              {deletingEntry && (
                <span className="text-foreground font-medium">
                  {formatDuration(deletingEntry.duration)} on {format(new Date(deletingEntry.startTime), 'MMM d, yyyy')}
                </span>
              )}
              <br /><br />
              This action cannot be undone.
            </p>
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
