import axiosInstance from './axiosInstance'
import type { CamundaTask, TaskVariable } from '../types/leave'

export const taskApi = {
  /**
   * POST /api/tasklist/tasks/search — Search tasks
   * Filter by process name and task definition ID
   */
  getTasks: async (params?: {
    taskDefinitionId?: string
    pageSize?: number
  }): Promise<CamundaTask[]> => {
    const body = {
      state: 'CREATED',
      pageSize: params?.pageSize || 50,
      processName: 'Demo Leave Request Process thanhbc',
      ...(params?.taskDefinitionId && { taskDefinitionId: params.taskDefinitionId }),
    }
    const { data } = await axiosInstance.post<CamundaTask[]>('/tasklist/tasks/search', body)
    return data
  },

  /** GET /api/tasklist/tasks/:id */
  getTask: async (taskId: string): Promise<CamundaTask> => {
    const { data } = await axiosInstance.get<CamundaTask>(`/tasklist/tasks/${taskId}`)
    return data
  },

  /** POST /api/tasklist/tasks/:id/variables/search — Get task variables */
  getTaskVariables: async (taskId: string): Promise<TaskVariable[]> => {
    const { data } = await axiosInstance.post<TaskVariable[]>(
      `/tasklist/tasks/${taskId}/variables/search`,
      {}
    )
    return data
  },

  /** PATCH /api/tasklist/tasks/:id/assign */
  assignTask: async (taskId: string, assignee: string): Promise<void> => {
    await axiosInstance.patch(`/tasklist/tasks/${taskId}/assign`, { assignee })
  },

  /** POST /api/tasklist/tasks/:id/complete — Complete task with variables */
  completeTask: async (
    taskId: string,
    variables: Record<string, unknown>
  ): Promise<void> => {
    // TODO: assign trước khi complete (dùng sau)
    // await axiosInstance.patch(`/tasklist/tasks/${taskId}/assign`, { assignee: 'demo-user' })

    // Zeebe v2 API format: variables as object
    const payload = { variables }
    await axiosInstance.post(`/tasklist/tasks/${taskId}/complete`, payload)
  },
}
