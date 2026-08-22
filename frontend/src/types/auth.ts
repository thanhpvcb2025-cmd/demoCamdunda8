export type UserRole = 'EMPLOYEE' | 'MANAGER' | 'HR' | 'ADMIN'

export interface AuthUser {
  username: string
  fullName: string
  role: UserRole
  token: string
}

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterPayload {
  username: string
  password: string
  fullName: string
  email: string
  role: string
}

export interface AuthResponse {
  token: string
  username: string
  fullName: string
  role: UserRole
}
