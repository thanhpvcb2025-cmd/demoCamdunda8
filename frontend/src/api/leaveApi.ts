import axiosInstance from './axiosInstance'
import type { LeaveRecord, LeaveRequestPayload } from '../types/leave'

export const leaveApi = {
  submit: async (payload: LeaveRequestPayload): Promise<LeaveRecord> => {
    const { data } = await axiosInstance.post<LeaveRecord>('/leaves', payload)
    return data
  },

  getAll: async (): Promise<LeaveRecord[]> => {
    const { data } = await axiosInstance.get<LeaveRecord[]>('/leaves')
    return data
  },

  getById: async (id: number): Promise<LeaveRecord> => {
    const { data } = await axiosInstance.get<LeaveRecord>(`/leaves/${id}`)
    return data
  },

  getByEmployee: async (employeeId: string): Promise<LeaveRecord[]> => {
    const { data } = await axiosInstance.get<LeaveRecord[]>(`/leaves/employee/${employeeId}`)
    return data
  },
}
