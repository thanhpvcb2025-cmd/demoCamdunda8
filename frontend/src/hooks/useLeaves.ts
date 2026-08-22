import { useState, useEffect, useCallback } from 'react'
import { leaveApi } from '../api/leaveApi'
import type { LeaveRecord, LeaveRequestPayload } from '../types/leave'

export function useLeaves(employeeId?: string) {
  const [leaves, setLeaves] = useState<LeaveRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchLeaves = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Nếu có employeeId → chỉ lấy đơn của user đó, ngược lại lấy tất cả
      const data = employeeId
        ? await leaveApi.getByEmployee(employeeId)
        : await leaveApi.getAll()
      setLeaves(data)
    } catch {
      setError('Failed to load leave records')
    } finally {
      setLoading(false)
    }
  }, [employeeId])

  useEffect(() => {
    fetchLeaves()
  }, [fetchLeaves])

  const submitLeave = async (payload: LeaveRequestPayload): Promise<LeaveRecord> => {
    const record = await leaveApi.submit(payload)
    await fetchLeaves()
    return record
  }

  return { leaves, loading, error, refetch: fetchLeaves, submitLeave }
}
