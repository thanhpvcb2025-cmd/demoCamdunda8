import { useState, useEffect, useCallback } from 'react'
import { taskApi } from '../api/tasklistApi'
import type { CamundaTask, TaskVariable } from '../types/leave'

export function useTasks(taskDefinitionId: string) {
  const [tasks, setTasks] = useState<CamundaTask[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await taskApi.getTasks({ taskDefinitionId })
      setTasks(data)
    } catch {
      setError('Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [taskDefinitionId])

  // Load once on mount
  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  const completeTask = async (
    taskId: string,
    variables: Record<string, unknown>
  ) => {
    await taskApi.completeTask(taskId, variables)
    await fetchTasks()
  }

  const getTaskVariables = async (taskId: string): Promise<TaskVariable[]> => {
    return taskApi.getTaskVariables(taskId)
  }

  return { tasks, loading, error, refetch: fetchTasks, completeTask, getTaskVariables }
}
