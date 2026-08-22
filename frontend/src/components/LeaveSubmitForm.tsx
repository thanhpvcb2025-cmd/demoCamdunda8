import { useState, useEffect } from 'react'
import { useToast } from './Toast'
import type { LeaveRequestPayload, LeaveType } from '../types/leave'
import type { AuthUser } from '../types/auth'

interface Props {
  onSubmit: (payload: LeaveRequestPayload) => Promise<void>
  defaultEmployee?: AuthUser | null
}

const LEAVE_TYPES: { value: LeaveType; label: string }[] = [
  { value: 'ANNUAL', label: 'Nghỉ phép' },
  { value: 'SICK', label: 'Nghỉ ốm' },
  { value: 'UNPAID', label: 'Nghỉ không lương' },
  { value: 'OTHER', label: 'Khác' },
]

export function LeaveSubmitForm({ onSubmit, defaultEmployee }: Props) {
  const [form, setForm] = useState<LeaveRequestPayload>({
    employeeId: '',
    employeeName: '',
    startDate: '',
    endDate: '',
    totalDays: 1,
    leaveType: 'ANNUAL',
    reason: '',
  })
  const [durationType, setDurationType] = useState<'full' | 'half'>('full')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { showToast } = useToast()

  useEffect(() => {
    if (defaultEmployee) {
      setForm(prev => ({
        ...prev,
        employeeId: defaultEmployee.username,
        employeeName: defaultEmployee.fullName,
      }))
    }
  }, [defaultEmployee])

  // Auto-calculate totalDays
  useEffect(() => {
    if (durationType === 'half') {
      // Nghỉ 1 ngày → totalDays = 1 (backend dùng int, không nhận 0.5)
      setForm(prev => ({ ...prev, totalDays: 1 }))
      return
    }
    if (form.startDate && form.endDate) {
      const start = new Date(form.startDate)
      const end = new Date(form.endDate)
      const diff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
      if (diff > 0) {
        setForm(prev => ({ ...prev, totalDays: diff }))
      }
    }
  }, [form.startDate, form.endDate, durationType])

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: name === 'totalDays' ? Number(value) : value }))
  }

  // Nghỉ 1 ngày: startDate = endDate = ngày đã chọn
  const handleSingleDate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target
    setForm(prev => ({ ...prev, startDate: value, endDate: value }))
  }

  // Khi đổi sang "1 ngày", đồng bộ endDate = startDate
  const handleDurationChange = (type: 'full' | 'half') => {
    setDurationType(type)
    if (type === 'half') {
      setForm(prev => ({ ...prev, endDate: prev.startDate }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setSuccess(null)
    setError(null)
    try {
      await onSubmit(form)
      setSuccess('Đơn giải trình nghỉ phép đã được gửi thành công! Quy trình phê duyệt đã bắt đầu.')
      showToast('Gửi đơn giải trình thành công!', 'success')
      setForm(prev => ({ ...prev, startDate: '', endDate: '', totalDays: 1, leaveType: 'ANNUAL', reason: '' }))
    } catch {
      setError('Gửi đơn thất bại. Vui lòng thử lại.')
      showToast('Gửi đơn thất bại.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={styles.card}>
      {/* Section 1: Chọn loại nghỉ */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Chọn loại nghỉ - giải trình</h3>
        <div style={styles.formRow}>
          <label style={styles.rowLabel}>Loại nghỉ - giải trình:</label>
          <div style={styles.rowInput}>
            <select style={styles.select} name="leaveType" value={form.leaveType} onChange={handleChange}>
              {LEAVE_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <span style={styles.hint}>{form.totalDays} Ngày</span>
          </div>
        </div>
      </div>

      {/* Section 2: Thông tin chung */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Thông tin chung</h3>
        <form onSubmit={handleSubmit}>
          {/* Duration type */}
          <div style={styles.formRow}>
            <label style={styles.rowLabel}></label>
            <div style={{ ...styles.rowInput, display: 'flex', gap: 24 }}>
              <label style={styles.radio}>
                <input type="radio" checked={durationType === 'full'} onChange={() => handleDurationChange('full')} />
                <span>Lớn hơn 1 ngày</span>
              </label>
              <label style={styles.radio}>
                <input type="radio" checked={durationType === 'half'} onChange={() => handleDurationChange('half')} />
                <span>Một ngày hoặc nhỏ hơn</span>
              </label>
            </div>
          </div>

          {/* Date: 1 ô khi nghỉ 1 ngày, 2 ô khi nghỉ nhiều ngày */}
          <div style={styles.formRow}>
            <label style={styles.rowLabel}>
              {durationType === 'half' ? 'Ngày nghỉ:' : 'Ngày bắt đầu/ kết thúc:'} <span style={styles.required}>*</span>
            </label>
            {durationType === 'half' ? (
              <div style={styles.rowInput}>
                <input type="date" name="singleDate" value={form.startDate} onChange={handleSingleDate} required style={styles.input} />
              </div>
            ) : (
              <div style={{ ...styles.rowInput, display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="date" name="startDate" value={form.startDate} onChange={handleChange} required style={styles.input} />
                <span style={{ color: '#9ca3af' }}>—</span>
                <input type="date" name="endDate" value={form.endDate} onChange={handleChange} required style={styles.input} />
              </div>
            )}
          </div>

          {/* Người duyệt cấp 1 */}
          <div style={styles.formRow}>
            <label style={styles.rowLabel}>Người duyệt cấp 1:</label>
            <div style={styles.rowInput}>
              <input type="text" value="Trưởng phòng" disabled style={{ ...styles.input, background: '#f9fafb', color: '#6b7280' }} />
            </div>
          </div>

          {/* Người duyệt cấp 2 */}
          <div style={styles.formRow}>
            <label style={styles.rowLabel}>Người duyệt cấp 2:</label>
            <div style={styles.rowInput}>
              <input type="text" value="Giám đốc" disabled style={{ ...styles.input, background: '#f9fafb', color: '#6b7280' }} />
            </div>
          </div>

          {/* Ghi chú */}
          <div style={styles.formRow}>
            <label style={styles.rowLabel}>Ghi chú:</label>
            <div style={styles.rowInput}>
              <textarea
                name="reason"
                value={form.reason}
                onChange={handleChange}
                placeholder=""
                style={styles.textarea}
              />
            </div>
          </div>

          {/* Messages */}
          {success && <div style={styles.success}>{success}</div>}
          {error && <div style={styles.error}>{error}</div>}

          {/* Submit */}
          <div style={styles.actions}>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </div>
        </form>
      </div>

      {/* Section 3 removed - no attachment */}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: { background: '#fff', borderRadius: 4, boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  section: { padding: '20px 28px' },
  sectionTitle: { fontSize: 15, fontWeight: 600, color: '#92400e', margin: '0 0 16px 0', paddingBottom: 8 },
  formRow: { display: 'flex', alignItems: 'flex-start', marginBottom: 14 },
  rowLabel: { width: 200, textAlign: 'right', paddingRight: 16, paddingTop: 8, fontSize: 14, color: '#374151', flexShrink: 0 },
  rowInput: { flex: 1 },
  select: { width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 4, fontSize: 14, background: '#fff' },
  input: { padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 4, fontSize: 14, flex: 1, minWidth: 0 },
  textarea: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 4, fontSize: 14, height: 100, resize: 'vertical' },
  radio: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer', color: '#374151' },
  hint: { display: 'block', marginTop: 4, fontSize: 13, color: '#6b7280' },
  required: { color: '#dc2626' },
  actions: { display: 'flex', justifyContent: 'center', paddingTop: 16 },
  submitBtn: { padding: '10px 32px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: 4, fontSize: 15, fontWeight: 600, cursor: 'pointer' },
  success: { background: '#fef3c7', color: '#92400e', padding: '10px 14px', borderRadius: 4, fontSize: 14, marginBottom: 12, border: '1px solid #f59e0b' },
  error: { background: '#fee2e2', color: '#991b1b', padding: '10px 14px', borderRadius: 4, fontSize: 14, marginBottom: 12 },
}
