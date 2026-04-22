import { create } from 'zustand'
import type { Project } from '@/lib/types'
import { getDatabase } from '@/lib/database'

interface ProjectState {
  projects: Project[]
  isLoading: boolean
  error: string | null
  
  loadProjects: () => Promise<void>
  getProjectById: (id: string) => Project | undefined
  getRootProjects: () => Project[]
  getChildProjects: (parentId: string) => Project[]
  getProjectPath: (projectId: string) => Project[]
  createProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Project>
  updateProject: (id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>) => Promise<Project | null>
  deleteProject: (id: string) => Promise<boolean>
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  isLoading: false,
  error: null,

  loadProjects: async () => {
    set({ isLoading: true, error: null })
    try {
      const db = await getDatabase()
      const projects = await db.getProjects()
      set({ projects, isLoading: false })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to load projects',
        isLoading: false 
      })
    }
  },

  getProjectById: (id: string) => {
    return get().projects.find(p => p.id === id)
  },

  getRootProjects: () => {
    return get().projects.filter(p => p.parentId === null)
  },

  getChildProjects: (parentId: string) => {
    return get().projects.filter(p => p.parentId === parentId)
  },

  getProjectPath: (projectId: string): Project[] => {
    const { projects } = get()
    const path: Project[] = []
    let currentId: string | null = projectId
    
    while (currentId) {
      const project = projects.find(p => p.id === currentId)
      if (!project) break
      path.unshift(project)
      currentId = project.parentId
    }
    
    return path
  },

  createProject: async (project) => {
    const db = await getDatabase()
    const newProject = await db.createProject(project)
    set(state => ({
      projects: [...state.projects, newProject]
    }))
    return newProject
  },

  updateProject: async (id, updates) => {
    const db = await getDatabase()
    const updated = await db.updateProject(id, updates)
    if (updated) {
      set(state => ({
        projects: state.projects.map(p => p.id === id ? updated : p)
      }))
    }
    return updated
  },

  deleteProject: async (id) => {
    const db = await getDatabase()
    const success = await db.deleteProject(id)
    if (success) {
      const deleteIds = new Set<string>()
      const collectIds = (parentId: string) => {
        const children = get().projects.filter(p => p.parentId === parentId)
        children.forEach(child => {
          deleteIds.add(child.id)
          collectIds(child.id)
        })
      }
      deleteIds.add(id)
      collectIds(id)
      
      set(state => ({
        projects: state.projects.filter(p => !deleteIds.has(p.id))
      }))
    }
    return success
  },
}))
