export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type LeaveType = 'ANNUAL' | 'SICK' | 'UNPAID' | 'OTHER'

export interface LeaveRecord {
  id: number
  employeeId: string
  employeeName: string
  startDate: string
  endDate: string
  totalDays: number
  leaveType: LeaveType
  reason: string
  status: LeaveStatus
  managerComment: string | null
  hrComment: string | null
  processInstanceKey: string | null
  createdAt: string
  updatedAt: string
}

export interface LeaveRequestPayload {
  employeeId: string
  employeeName: string
  startDate: string
  endDate: string
  totalDays: number
  leaveType: LeaveType
  reason: string
}

// Camunda Tasklist API types
export interface CamundaTask {
  id: string
  name: string
  processName: string
  assignee: string | null
  taskState: 'CREATED' | 'COMPLETED' | 'CANCELED'
  creationDate: string
  completionDate: string | null
  candidateGroups: string[]
  processInstanceKey: string
  formKey: string | null
}

export interface TaskVariable {
  name: string
  value: string
}
