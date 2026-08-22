import axiosInstance from './axiosInstance'

export interface UserRecord {
  id: number
  username: string
  fullName: string
  email: string
  role: string
  createdAt: string
}

export interface CreateUserPayload {
  username: string
  password: string
  fullName: string
  email: string
  role: string
}

export const adminApi = {
  getUsers: async (): Promise<UserRecord[]> => {
    const { data } = await axiosInstance.get<UserRecord[]>('/users')
    return data
  },

  createUser: async (payload: CreateUserPayload): Promise<UserRecord> => {
    const { data } = await axiosInstance.post<UserRecord>('/users', payload)
    return data
  },

  deleteUser: async (id: number): Promise<void> => {
    await axiosInstance.delete(`/users/${id}`)
  },
}
