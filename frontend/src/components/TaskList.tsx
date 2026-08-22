import { useState } from 'react'
import { useToast } from './Toast'
import type { CamundaTask, TaskVariable } from '../types/leave'

interface Props {
  tasks: CamundaTask[]
  loading: boolean
  error: string | null
  role: 'managers' | 'hr'
  onComplete: (taskId: string, variables: Record<string, unknown>) => Promise<void>
  onGetVariables: (taskId: string) => Promise<TaskVariable[]>
}

export function TaskList({ tasks, loading, error, role, onComplete, onGetVariables }: Props) {
  const [activeTask, setActiveTask] = useState<string | null>(null)
  const [variables, setVariables] = useState<TaskVariable[]>([])
  const [approved, setApproved] = useState<boolean>(true)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { showToast } = useToast()

  const approvedKey = role === 'managers' ? 'managerApproved' : 'hrApproved'
  const commentKey  = role === 'managers' ? 'managerComment'  : 'hrComment'
  const roleLabel   = role === 'managers' ? 'Trưởng phòng (Cấp 1)' : 'Giám đốc (Cấp 2)'

  const handleOpen = async (taskId: string) => {
    setActiveTask(taskId)
    setApproved(true)
    setComment('')
    try {
      const vars = await onGetVariables(taskId)
      setVariables(vars)
    } catch {
      setVariables([])
    }
  }

  const handleClose = () => {
    setActiveTask(null)
    setVariables([])
  }

  const handleComplete = async () => {
    if (!activeTask) return
    setSubmitting(true)
    try {
      await onComplete(activeTask, {
        [approvedKey]: approved,
        [commentKey]: comment,
      })
      showToast(approved ? 'Phê duyệt thành công!' : 'Từ chối thành công!', 'success')
      handleClose()
    } catch {
      showToast('Xử lý thất bại. Vui lòng thử lại.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const getVar = (name: string) =>
    variables.find(v => v.name === name)?.value ?? '—'

  if (loading) return <div style={styles.empty}>Đang tải danh sách...</div>
  if (error) return <div style={{ ...styles.empty, color: '#ef4444' }}>{error}</div>
  if (tasks.length === 0) return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>✅</div>
      <p style={styles.emptyText}>Không có đơn nào đang chờ phê duyệt</p>
    </div>
  )

  return (
    <div>
      {tasks.map(task => (
        <div key={task.id} style={styles.taskCard}>
          <div style={styles.taskHeader}>
            <div>
              <div style={styles.taskName}>{task.name}</div>
              <div style={styles.taskMeta}>
                Process: {task.processName} · Tạo lúc: {new Date(task.creationDate).toLocaleString('vi-VN')}
              </div>
            </div>
            <button style={styles.actionBtn} onClick={() => handleOpen(task.id)}>
              Xem xét
            </button>
          </div>
        </div>
      ))}

      {activeTask && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <h3 style={styles.modalTitle}>Phê duyệt — {roleLabel}</h3>

            <div style={styles.infoGrid}>
              {[
                ['Nhân viên', getVar('employeeName')],
                ['Mã NV', getVar('employeeId')],
                ['Loại nghỉ', getVar('leaveType')],
                ['Từ ngày', getVar('startDate')],
                ['Đến ngày', getVar('endDate')],
                ['Số ngày', getVar('totalDays')],
                ['Lý do', getVar('reason')],
              ].map(([label, val]) => (
                <div key={label} style={styles.infoRow}>
                  <span style={styles.infoLabel}>{label}</span>
                  <span style={styles.infoValue}>{val}</span>
                </div>
              ))}
            </div>

            <div style={styles.decisionRow}>
              <label style={{ ...styles.radioLabel, color: approved ? '#16a34a' : '#6b7280' }}>
                <input type="radio" checked={approved} onChange={() => setApproved(true)} />
                &nbsp;✅ Phê duyệt
              </label>
              <label style={{ ...styles.radioLabel, color: !approved ? '#dc2626' : '#6b7280' }}>
                <input type="radio" checked={!approved} onChange={() => setApproved(false)} />
                &nbsp;❌ Từ chối
              </label>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Ghi chú</label>
              <textarea
                style={{ ...styles.input, height: 72, resize: 'vertical' }}
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Nhập ghi chú (không bắt buộc)..."
              />
            </div>

            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={handleClose}>Hủy</button>
              <button
                style={{ ...styles.submitBtn, background: approved ? '#16a34a' : '#dc2626' }}
                onClick={handleComplete}
                disabled={submitting}
              >
                {submitting ? 'Đang xử lý...' : approved ? '✅ Phê duyệt' : '❌ Từ chối'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  taskCard: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 18, marginBottom: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
  taskHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  taskName: { fontSize: 15, fontWeight: 600, color: '#1a1a2e' },
  taskMeta: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
  actionBtn: { padding: '9px 20px', background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500 },
  empty: { textAlign: 'center', padding: 40, color: '#9ca3af' },
  emptyState: { textAlign: 'center', padding: 60, background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#6b7280', fontWeight: 500 },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modal: { background: '#fff', borderRadius: 16, padding: 32, width: '100%', maxWidth: 540, boxShadow: '0 20px 60px rgba(0,0,0,0.25)' },
  modalTitle: { fontSize: 18, fontWeight: 700, marginBottom: 20, color: '#1a1a2e' },
  infoGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20, background: '#f9fafb', borderRadius: 10, padding: 16 },
  infoRow: { display: 'flex', flexDirection: 'column', gap: 2 },
  infoLabel: { fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase' },
  infoValue: { fontSize: 14, color: '#1a1a2e', fontWeight: 500 },
  decisionRow: { display: 'flex', gap: 24, marginBottom: 18, padding: '12px 16px', background: '#f9fafb', borderRadius: 8 },
  radioLabel: { display: 'flex', alignItems: 'center', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  field: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 20 },
  label: { fontSize: 13, fontWeight: 600, color: '#374151' },
  input: { padding: '10px 14px', border: '1.5px solid #e5e7eb', borderRadius: 10, fontSize: 14, width: '100%' },
  modalActions: { display: 'flex', gap: 12, justifyContent: 'flex-end' },
  cancelBtn: { padding: '10px 20px', background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500 },
  submitBtn: { padding: '10px 24px', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 },
}
