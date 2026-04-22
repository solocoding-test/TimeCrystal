import { useState, useEffect, useRef } from 'react'
import { Play, Pause, Square, Plus, X, ChevronDown, Tag, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { useTimerStore, useProjectStore, formatDuration, type Project } from '@/lib/imports'

function renderProjectTree(
  projects: Project[], 
  parentId: string | null, 
  level: number,
  onSelect: (project: Project) => void,
  selectedProjectId: string | null
): React.ReactNode {
  const children = projects.filter(p => p.parentId === parentId)
  
  if (children.length === 0 && parentId === null) {
    return (
      <DropdownMenuItem disabled>
        No projects yet
      </DropdownMenuItem>
    )
  }

  return children.map(project => {
    const hasChildren = projects.some(p => p.parentId === project.id)
    const isSelected = selectedProjectId === project.id
    
    return (
      <div key={project.id}>
        <DropdownMenuItem 
          onClick={() => onSelect(project)}
          className={isSelected ? 'bg-accent' : ''}
        >
          <div className="flex items-center gap-2 w-full" style={{ paddingLeft: `${level * 16}px` }}>
            <div 
              className="w-3 h-3 rounded-full flex-shrink-0"
              style={{ backgroundColor: project.color }}
            />
            <span className="flex-1 truncate">{project.name}</span>
            {isSelected && <span className="text-xs text-muted-foreground">✓</span>}
          </div>
        </DropdownMenuItem>
        {hasChildren && renderProjectTree(projects, project.id, level + 1, onSelect, selectedProjectId)}
      </div>
    )
  })
}

export function MiniTimer() {
  const { 
    isRunning, 
    isPaused, 
    elapsedTime, 
    selectedProjectId,
    selectedProject,
    startTimer, 
    pauseTimer, 
    resumeTimer,
    stopTimer,
    setSelectedProject,
    loadActiveEntry,
  } = useTimerStore()
  const { projects, loadProjects } = useProjectStore()
  
  const [showStopDialog, setShowStopDialog] = useState(false)
  const [description, setDescription] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [isExpanded, setIsExpanded] = useState(false)
  
  const tickIntervalRef = useRef<number | null>(null)

  useEffect(() => {
    loadProjects()
    loadActiveEntry()
  }, [])

  useEffect(() => {
    if (isRunning && !isPaused) {
      tickIntervalRef.current = window.setInterval(() => {
        useTimerStore.getState().tick()
      }, 1000)
    } else {
      if (tickIntervalRef.current) {
        clearInterval(tickIntervalRef.current)
        tickIntervalRef.current = null
      }
    }

    return () => {
      if (tickIntervalRef.current) {
        clearInterval(tickIntervalRef.current)
      }
    }
  }, [isRunning, isPaused])

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project.id, project)
  }

  const handleStop = () => {
    if (!isRunning) return
    
    if (elapsedTime < 60000) {
      stopTimer()
      return
    }
    
    setShowStopDialog(true)
  }

  const handleConfirmStop = () => {
    const tags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
    
    stopTimer(description || null, tags)
    setShowStopDialog(false)
    setDescription('')
    setTagsInput('')
  }

  const getSelectedProjectDisplay = () => {
    if (selectedProject) {
      return selectedProject.name
    }
    if (selectedProjectId) {
      const project = projects.find(p => p.id === selectedProjectId)
      if (project) return project.name
    }
    return 'Select a project'
  }

  const statusColor = isRunning 
    ? (isPaused ? 'text-yellow-500' : 'text-emerald-500') 
    : 'text-muted-foreground'

  return (
    <>
      <div className={`
        fixed top-4 right-4 z-50
        bg-card border border-border rounded-xl shadow-lg backdrop-blur-sm
        transition-all duration-300
        ${isExpanded ? 'w-80' : 'w-auto min-w-[220px]'}
      `}>
        <div className="flex items-center gap-3 p-3">
          <div className="flex flex-col items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-10 w-10 rounded-full"
                  disabled={!selectedProjectId && !isRunning}
                >
                  {isRunning && !isPaused ? (
                    <Pause className={`h-5 w-5 ${statusColor}`} />
                  ) : isRunning && isPaused ? (
                    <Play className={`h-5 w-5 ${statusColor}`} />
                  ) : (
                    <Play className="h-5 w-5 text-muted-foreground" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-48">
                {!selectedProjectId && !isRunning && (
                  <DropdownMenuItem disabled>
                    Please select a project first
                  </DropdownMenuItem>
                )}
                {selectedProjectId && !isRunning && (
                  <DropdownMenuItem onClick={startTimer}>
                    <Play className="mr-2 h-4 w-4" />
                    Start Timer
                  </DropdownMenuItem>
                )}
                {isRunning && !isPaused && (
                  <DropdownMenuItem onClick={pauseTimer}>
                    <Pause className="mr-2 h-4 w-4" />
                    Pause Timer
                  </DropdownMenuItem>
                )}
                {isRunning && isPaused && (
                  <DropdownMenuItem onClick={resumeTimer}>
                    <Play className="mr-2 h-4 w-4" />
                    Resume Timer
                  </DropdownMenuItem>
                )}
                {isRunning && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleStop} className="text-destructive">
                      <Square className="mr-2 h-4 w-4" />
                      Stop Timer
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {isRunning && (
              <div 
                className={`w-2 h-2 rounded-full animate-pulse ${isPaused ? 'bg-yellow-500' : 'bg-emerald-500'}`}
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Clock className={`h-3.5 w-3.5 ${statusColor}`} />
              <span className={`text-xl font-mono font-bold tabular-nums ${statusColor}`}>
                {formatDuration(elapsedTime)}
              </span>
            </div>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  className="h-auto p-0 text-left hover:bg-transparent w-full"
                >
                  <div className="flex items-center gap-2">
                    {selectedProject && (
                      <div 
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: selectedProject.color }}
                      />
                    )}
                    <span className={`text-sm truncate ${selectedProjectId ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {getSelectedProjectDisplay()}
                    </span>
                    <ChevronDown className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>Select Project</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup className="max-h-64 overflow-y-auto">
                  {renderProjectTree(projects, null, 0, handleProjectSelect, selectedProjectId)}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <X className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </Button>
        </div>

        {isExpanded && isRunning && (
          <div className="px-3 pb-3 border-t border-border pt-3">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="description" className="text-xs text-muted-foreground">
                  Description
                </Label>
                <Input
                  id="description"
                  placeholder="What are you working on?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tags" className="text-xs text-muted-foreground">
                  Tags (comma-separated)
                </Label>
                <div className="flex items-center gap-2">
                  <Tag className="h-3 w-3 text-muted-foreground" />
                  <Input
                    id="tags"
                    placeholder="tag1, tag2, tag3"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="h-8 text-sm flex-1"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Dialog open={showStopDialog} onOpenChange={setShowStopDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Time Entry</DialogTitle>
            <DialogDescription>
              Add details about what you worked on.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Duration</span>
              <span className="font-mono font-bold">{formatDuration(elapsedTime)}</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dialog-description">Description</Label>
              <Input
                id="dialog-description"
                placeholder="What did you work on?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dialog-tags">Tags</Label>
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="dialog-tags"
                  placeholder="tag1, tag2, tag3"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="flex-1"
                />
              </div>
              {tagsInput && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {tagsInput.split(',').map((tag, i) => {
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
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setShowStopDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmStop}>
              Save & Stop
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
