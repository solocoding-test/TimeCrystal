import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts'
import { format, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isSameDay, addDays, subDays } from 'date-fns'
import { ChevronLeft, ChevronRight, Calendar, TrendingUp, PieChart as PieChartIcon, Clock, Activity } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useAppStore, useProjectStore, type TimeEntry, type Project, type ViewMode } from '@/lib/imports'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316']

function calculateFocusScore(entries: TimeEntry[]): number {
  if (entries.length === 0) return 100
  
  const projectSwitches: number[] = []
  let currentProject: string | null = null
  let switchCount = 0
  
  const sortedEntries = [...entries].sort((a, b) => a.startTime - b.startTime)
  
  for (const entry of sortedEntries) {
    if (currentProject && currentProject !== entry.projectId) {
      switchCount++
    }
    currentProject = entry.projectId
  }
  
  const uniqueProjects = new Set(entries.map(e => e.projectId)).size
  
  const switchPenalty = switchCount * 10
  const projectPenalty = (uniqueProjects - 1) * 5
  
  const totalDuration = entries.reduce((sum, e) => sum + e.duration, 0)
  const avgDuration = entries.length > 0 ? totalDuration / entries.length : 0
  const avgSessionBonus = Math.min(avgDuration / 60000, 60) * 0.5
  
  let score = 100 - switchPenalty - projectPenalty + avgSessionBonus
  score = Math.max(0, Math.min(100, score))
  
  return Math.round(score)
}

function getProjectName(projectId: string, projects: Project[]): string {
  const project = projects.find(p => p.id === projectId)
  if (!project) return 'Unknown'
  
  const path: string[] = []
  let current: Project | undefined = project
  while (current) {
    path.unshift(current.name)
    current = projects.find(p => p.id === current!.parentId)
  }
  
  return path.join(' / ')
}

function CalendarHeatmap({ entries, dateRange, viewMode }: { entries: TimeEntry[]; dateRange: { start: Date; end: Date }; viewMode: ViewMode }) {
  let days: Date[] = []
  let displayWeeks: Date[][] = []
  
  if (viewMode === 'day') {
    const weekStart = startOfWeek(dateRange.start, { weekStartsOn: 1 })
    days = eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) })
    displayWeeks = [days]
  } else if (viewMode === 'week') {
    const monthStart = startOfMonth(dateRange.start)
    const monthEnd = endOfMonth(dateRange.start)
    const weeks = eachWeekOfInterval({ start: monthStart, end: monthEnd }, { weekStartsOn: 1 })
    displayWeeks = weeks.map(weekStart => 
      eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) })
    )
  } else {
    const yearStart = new Date(dateRange.start.getFullYear(), 0, 1)
    const yearEnd = new Date(dateRange.start.getFullYear(), 11, 31)
    const weeks = eachWeekOfInterval({ start: yearStart, end: yearEnd }, { weekStartsOn: 1 })
    displayWeeks = weeks.map(weekStart => 
      eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) })
    )
  }

  const entryMap = new Map<string, number>()
  entries.forEach(entry => {
    const dateStr = format(new Date(entry.startTime), 'yyyy-MM-dd')
    const current = entryMap.get(dateStr) || 0
    entryMap.set(dateStr, current + entry.duration)
  })

  const getLevel = (minutes: number): number => {
    if (minutes === 0) return 0
    if (minutes < 30) return 1
    if (minutes < 120) return 2
    if (minutes < 240) return 3
    return 4
  }

  const levelColors = [
    'bg-secondary/20',
    'bg-emerald-900/40',
    'bg-emerald-700/60',
    'bg-emerald-500/80',
    'bg-emerald-400',
  ]

  const today = new Date()
  
  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1 min-w-max">
        <div className="flex flex-col gap-1 pt-6 pr-2">
          {['Mon', 'Wed', 'Fri'].map((day, i) => (
            <div key={day} className="text-xs text-muted-foreground h-3 flex items-center">
              {i === 0 ? day : ''}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          {displayWeeks.map((week, weekIdx) => (
            <div key={weekIdx} className="flex gap-1">
              {week.map((day, dayIdx) => {
                const dateStr = format(day, 'yyyy-MM-dd')
                const durationMs = entryMap.get(dateStr) || 0
                const durationMinutes = durationMs / 60000
                const level = getLevel(durationMinutes)
                const isToday = isSameDay(day, today)
                const isInRange = day >= startOfDay(dateRange.start) && day <= endOfDay(dateRange.end)
                
                return (
                  <div
                    key={dateStr}
                    title={`${format(day, 'MMM d, yyyy')}: ${Math.round(durationMinutes)} min`}
                    className={`w-3 h-3 rounded-sm transition-all ${
                      levelColors[level]
                    } ${isToday ? 'ring-1 ring-primary' : ''} ${
                      !isInRange && viewMode === 'week' ? 'opacity-30' : ''
                    }`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
        <span>Less</span>
        {levelColors.map((color, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${color}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { currentView, dateRange, selectedDate, setCurrentView, setSelectedDate, navigateDate } = useAppStore()
  const { projects, loadProjects } = useProjectStore()
  const [entries, setEntries] = useState<TimeEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string | null>(null)

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  useEffect(() => {
    loadEntries()
  }, [dateRange])

  const loadEntries = async () => {
    setLoading(true)
    try {
      const { getDatabase } = await import('@/lib/database')
      const db = await getDatabase()
      const data = await db.getTimeEntriesByDateRange(dateRange)
      setEntries(data)
    } catch (error) {
      console.error('Failed to load entries:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredEntries = selectedProjectFilter 
    ? entries.filter(e => e.projectId === selectedProjectFilter)
    : entries

  const projectDurations = new Map<string, number>()
  filteredEntries.forEach(entry => {
    const current = projectDurations.get(entry.projectId) || 0
    projectDurations.set(entry.projectId, current + entry.duration)
  })

  const pieData = Array.from(projectDurations.entries()).map(([projectId, duration]) => ({
    name: getProjectName(projectId, projects),
    value: Math.round(duration / 60000),
  })).filter(d => d.value > 0)

  let dailyData: { date: string; [key: string]: number | string }[] = []
  let weeklyData: { week: string; [key: string]: number | string }[] = []
  let monthlyData: { month: string; [key: string]: number | string }[] = []

  if (currentView === 'day') {
    const day = selectedDate
    const hours = Array.from({ length: 24 }, (_, i) => i)
    dailyData = hours.map(hour => {
      const hourStart = new Date(day)
      hourStart.setHours(hour, 0, 0, 0)
      const hourEnd = new Date(day)
      hourEnd.setHours(hour, 59, 59, 999)
      
      const hourEntries = filteredEntries.filter(e => 
        e.startTime >= hourStart.getTime() && e.startTime <= hourEnd.getTime()
      )
      
      const hourDurations = new Map<string, number>()
      hourEntries.forEach(entry => {
        const current = hourDurations.get(entry.projectId) || 0
        hourDurations.set(entry.projectId, current + entry.duration)
      })
      
      const result: { date: string; [key: string]: number | string } = { date: `${hour}:00` }
      hourDurations.forEach((duration, projectId) => {
        const project = projects.find(p => p.id === projectId)
        if (project) {
          result[project.name] = Math.round(duration / 60000)
        }
      })
      
      return result
    })
  } else if (currentView === 'week') {
    const days = eachDayOfInterval({ start: dateRange.start, end: dateRange.end })
    dailyData = days.map(day => {
      const dayStart = startOfDay(day)
      const dayEnd = endOfDay(day)
      
      const dayEntries = filteredEntries.filter(e => 
        e.startTime >= dayStart.getTime() && e.startTime <= dayEnd.getTime()
      )
      
      const dayDurations = new Map<string, number>()
      dayEntries.forEach(entry => {
        const current = dayDurations.get(entry.projectId) || 0
        dayDurations.set(entry.projectId, current + entry.duration)
      })
      
      const result: { date: string; [key: string]: number | string } = { date: format(day, 'EEE') }
      dayDurations.forEach((duration, projectId) => {
        const project = projects.find(p => p.id === projectId)
        if (project) {
          result[project.name] = Math.round(duration / 60000)
        }
      })
      
      return result
    })
  } else {
    const weeks = eachWeekOfInterval({ start: dateRange.start, end: dateRange.end }, { weekStartsOn: 1 })
    weeklyData = weeks.map(weekStart => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 })
      
      const weekEntries = filteredEntries.filter(e => 
        e.startTime >= weekStart.getTime() && e.startTime <= weekEnd.getTime()
      )
      
      const weekDurations = new Map<string, number>()
      weekEntries.forEach(entry => {
        const current = weekDurations.get(entry.projectId) || 0
        weekDurations.set(entry.projectId, current + entry.duration)
      })
      
      const result: { week: string; [key: string]: number | string } = { week: format(weekStart, 'MMM d') }
      weekDurations.forEach((duration, projectId) => {
        const project = projects.find(p => p.id === projectId)
        if (project) {
          result[project.name] = Math.round(duration / 60000)
        }
      })
      
      return result
    })

    const months = eachMonthOfInterval({ start: dateRange.start, end: dateRange.end })
    monthlyData = months.map(month => {
      const monthStart = startOfMonth(month)
      const monthEnd = endOfMonth(month)
      
      const monthEntries = filteredEntries.filter(e => 
        e.startTime >= monthStart.getTime() && e.startTime <= monthEnd.getTime()
      )
      
      const totalMinutes = monthEntries.reduce((sum, e) => sum + e.duration, 0) / 60000
      
      return {
        month: format(month, 'MMM'),
        minutes: Math.round(totalMinutes),
      }
    })
  }

  const totalDuration = filteredEntries.reduce((sum, e) => sum + e.duration, 0)
  const totalMinutes = Math.round(totalDuration / 60000)
  const focusScore = calculateFocusScore(filteredEntries)
  const uniqueProjects = new Set(filteredEntries.map(e => e.projectId)).size

  const uniqueProjectNames = Array.from(new Set(
    filteredEntries.map(e => {
      const project = projects.find(p => p.id === e.projectId)
      return project?.name || 'Unknown'
    })
  ))

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Track and analyze your time usage</p>
        </div>
        
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigateDate('prev')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigateDate('next')}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[120px] text-center">
              {currentView === 'day' && format(selectedDate, 'MMMM d, yyyy')}
              {currentView === 'week' && `${format(dateRange.start, 'MMM d')} - ${format(dateRange.end, 'MMM d, yyyy')}`}
              {currentView === 'month' && format(selectedDate, 'MMMM yyyy')}
            </span>
          </div>

          <Select value={currentView} onValueChange={(v: ViewMode) => setCurrentView(v)}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Day</SelectItem>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="month">Month</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedProjectFilter || 'all'} onValueChange={(v) => setSelectedProjectFilter(v === 'all' ? null : v)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All Projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
            </div>
            <p className="text-xs text-muted-foreground">{filteredEntries.length} entries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Focus Score</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <span className={focusScore >= 70 ? 'text-emerald-500' : focusScore >= 40 ? 'text-yellow-500' : 'text-red-500'}>
                {focusScore}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {uniqueProjects} project{uniqueProjects !== 1 ? 's' : ''} tracked
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Session</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {filteredEntries.length > 0 ? Math.round(totalMinutes / filteredEntries.length) : 0}m
            </div>
            <p className="text-xs text-muted-foreground">per time entry</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Projects</CardTitle>
            <PieChartIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{uniqueProjects}</div>
            <div className="flex flex-wrap gap-1 mt-1">
              {uniqueProjectNames.slice(0, 3).map((name, i) => (
                <Badge key={i} variant="secondary" className="text-xs">
                  {name}
                </Badge>
              ))}
              {uniqueProjectNames.length > 3 && (
                <Badge variant="secondary" className="text-xs">
                  +{uniqueProjectNames.length - 3}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="projects">By Project</TabsTrigger>
          <TabsTrigger value="heatmap">Calendar</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Time Distribution</CardTitle>
              <CardDescription>
                {currentView === 'day' ? 'Hourly breakdown' : currentView === 'week' ? 'Daily breakdown' : 'Weekly breakdown'}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentView === 'month' ? weeklyData : dailyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey={currentView === 'month' ? 'week' : 'date'} 
                    className="text-xs fill-muted-foreground"
                  />
                  <YAxis className="text-xs fill-muted-foreground" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--popover))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Legend />
                  {uniqueProjectNames.map((name, index) => (
                    <Bar 
                      key={name} 
                      dataKey={name} 
                      stackId="a" 
                      fill={COLORS[index % COLORS.length]}
                      radius={[0, 0, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {currentView === 'month' && (
            <Card>
              <CardHeader>
                <CardTitle>Monthly Trend</CardTitle>
                <CardDescription>Total time per month</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs fill-muted-foreground" />
                    <YAxis className="text-xs fill-muted-foreground" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--popover))', 
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '0.5rem',
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="minutes" 
                      stroke={COLORS[0]} 
                      strokeWidth={2}
                      dot={{ fill: COLORS[0] }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="projects" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Time by Project</CardTitle>
                <CardDescription>Distribution across projects</CardDescription>
              </CardHeader>
              <CardContent className="h-80 flex items-center justify-center">
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => [`${value} min`, 'Duration']}
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--popover))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '0.5rem',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted-foreground">No data for this period</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Project Breakdown</CardTitle>
                <CardDescription>Detailed time per project</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {pieData.length > 0 ? (
                    pieData.map((item, index) => {
                      const totalPieValue = pieData.reduce((sum, d) => sum + d.value, 0)
                      const percentage = totalPieValue > 0 ? (item.value / totalPieValue) * 100 : 0
                      return (
                        <div key={item.name} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div 
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: COLORS[index % COLORS.length] }}
                              />
                              <span className="text-sm font-medium">{item.name}</span>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {item.value} min ({percentage.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="h-2 bg-secondary rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full transition-all"
                              style={{ 
                                width: `${percentage}%`,
                                backgroundColor: COLORS[index % COLORS.length]
                              }}
                            />
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No data for this period</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="heatmap">
          <Card>
            <CardHeader>
              <CardTitle>Contribution Calendar</CardTitle>
              <CardDescription>
                Time tracked per day{currentView === 'month' ? ' this month' : currentView === 'week' ? ' this month' : ' this year'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CalendarHeatmap 
                entries={filteredEntries} 
                dateRange={dateRange}
                viewMode={currentView}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
