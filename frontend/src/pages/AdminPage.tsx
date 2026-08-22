import { useState, useEffect, useCallback } from 'react'
import { adminApi, type UserRecord, type CreateUserPayload } from '../api/adminApi'
import { useToast } from '../components/Toast'

const ROLE_OPTIONS = [
  { value: 'EMPLOYEE', label: '👤 Nhân viên' },
  { value: 'MANAGER',  label: '🔍 Trưởng phòng' },
  { value: 'HR',       label: '📋 Giám đốc' },
]

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  EMPLOYEE: { label: 'Nhân viên',    color: '#6366f1' },
  MANAGER:  { label: 'Trưởng phòng', color: '#f59e0b' },
  HR:       { label: 'Giám đốc',     color: '#06b6d4' },
  ADMIN:    { label: 'Quản trị',     color: '#dc2626' },
}

const EMPTY_FORM: CreateUserPayload = {
  username: '', password: '', fullName: '', email: '', role: 'EMPLOYEE',
}

export function AdminPage() {
  const [users, setUsers]       = useState<UserRecord[]>([])
  const [loading, setLoading]   = useState(false)
  const [form, setForm]         = useState<CreateUserPayload>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError]   = useState<string | null>(null)
  const [showForm, setShowForm]     = useState(false)
  const [deleteId, setDeleteId]     = useState<number | null>(null)
  const { showToast } = useToast()

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      setUsers(await adminApi.getUsers())
    } catch {
      showToast('Không thể tải danh sách user', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSubmitting(true)
    try {
      await adminApi.createUser(form)
      showToast(`Tạo tài khoản ${form.username} thành công!`, 'success')
      setForm(EMPTY_FORM)
      setShowForm(false)
      fetchUsers()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message
      setFormError(msg || 'Tạo tài khoản thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await adminApi.deleteUser(id)
      showToast('Đã xóa tài khoản', 'success')
      setDeleteId(null)
      fetchUsers()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message
      showToast(msg || 'Xóa thất bại', 'error')
      setDeleteId(null)
    }
  }

  return (
    <div style={styles.wrapper}>
      {/* Header */}
      <div style={styles.banner}>
        <div style={styles.bannerTop}>
          <div>
            <h2 style={styles.title}>⚙️ Quản lý tài khoản</h2>
            <p style={styles.sub}>Tạo và quản lý tài khoản người dùng trong hệ thống</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={fetchUsers} style={styles.refreshBtn} disabled={loading}>
              {loading ? '⏳' : '↻ Làm mới'}
            </button>
            <button onClick={() => { setShowForm(!showForm); setFormError(null) }} style={styles.addBtn}>
              {showForm ? '✕ Đóng' : '＋ Tạo tài khoản'}
            </button>
          </div>
        </div>
      </div>

      {/* Form tạo user */}
      {showForm && (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Tạo tài khoản mới</h3>
          <form onSubmit={handleSubmit}>
            <div style={styles.grid2}>
              <div style={styles.field}>
                <label style={styles.label}>Tên đăng nhập <span style={styles.req}>*</span></label>
                <input style={styles.input} name="username" value={form.username}
                  onChange={handleChange} required placeholder="vd: nguyenvana" />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Mật khẩu <span style={styles.req}>*</span></label>
                <input style={styles.input} name="password" type="password" value={form.password}
                  onChange={handleChange} required placeholder="Tối thiểu 6 ký tự" />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Họ tên <span style={styles.req}>*</span></label>
                <input style={styles.input} name="fullName" value={form.fullName}
                  onChange={handleChange} required placeholder="vd: Nguyễn Văn A" />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Email</label>
                <input style={styles.input} name="email" type="email" value={form.email}
                  onChange={handleChange} placeholder="vd: nguyenvana@pvcombank.com.vn" />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Quyền <span style={styles.req}>*</span></label>
                <select style={styles.input} name="role" value={form.role} onChange={handleChange}>
                  {ROLE_OPTIONS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {formError && <div style={styles.errorBox}>{formError}</div>}

            <div style={styles.formActions}>
              <button type="button" style={styles.cancelBtn}
                onClick={() => { setShowForm(false); setForm(EMPTY_FORM); setFormError(null) }}>
                Hủy
              </button>
              <button type="submit" style={styles.submitBtn} disabled={submitting}>
                {submitting ? 'Đang tạo...' : '✓ Tạo tài khoản'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Danh sách user */}
      <div style={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={styles.cardTitle}>Danh sách tài khoản ({users.length})</h3>
        </div>

        {loading && users.length === 0 ? (
          <div style={styles.empty}>Đang tải...</div>
        ) : users.length === 0 ? (
          <div style={styles.empty}>Không có tài khoản nào</div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr style={styles.thead}>
                <th style={styles.th}>Tên đăng nhập</th>
                <th style={styles.th}>Họ tên</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Quyền</th>
                <th style={styles.th}>Ngày tạo</th>
                <th style={styles.th}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, idx) => {
                const roleInfo = ROLE_LABELS[u.role] || { label: u.role, color: '#6b7280' }
                return (
                  <tr key={u.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f9fafb' }}>
                    <td style={styles.td}><strong>{u.username}</strong></td>
                    <td style={styles.td}>{u.fullName}</td>
                    <td style={styles.td}>{u.email || '—'}</td>
                    <td style={styles.td}>
                      <span style={{ ...styles.badge, background: roleInfo.color + '20', color: roleInfo.color }}>
                        {roleInfo.label}
                      </span>
                    </td>
                    <td style={styles.td}>
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                    </td>
                    <td style={styles.td}>
                      {u.role !== 'ADMIN' && (
                        deleteId === u.id ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button style={styles.confirmBtn} onClick={() => handleDelete(u.id)}>Xác nhận</button>
                            <button style={styles.cancelSmallBtn} onClick={() => setDeleteId(null)}>Hủy</button>
                          </div>
                        ) : (
                          <button style={styles.deleteBtn} onClick={() => setDeleteId(u.id)}>🗑 Xóa</button>
                        )
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirm delete overlay */}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { maxWidth: 1000, margin: '0 auto' },
  banner: {
    marginBottom: 24, padding: '20px 24px',
    background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
    borderRadius: 12, color: '#fff',
  },
  bannerTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: 700, margin: 0 },
  sub: { fontSize: 14, marginTop: 4, opacity: 0.9, marginBottom: 0 },
  refreshBtn: {
    padding: '8px 16px', background: 'rgba(255,255,255,0.15)', color: '#fff',
    border: '1px solid rgba(255,255,255,0.4)', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600,
  },
  addBtn: {
    padding: '8px 18px', background: '#fff', color: '#dc2626',
    border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700,
  },
  card: {
    background: '#fff', borderRadius: 12, padding: '24px 28px',
    boxShadow: '0 1px 6px rgba(0,0,0,0.07)', marginBottom: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: 700, color: '#1a1a2e', margin: '0 0 20px 0' },
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 20px', marginBottom: 16 },
  field: { display: 'flex', flexDirection: 'column', gap: 5 },
  label: { fontSize: 13, fontWeight: 600, color: '#374151' },
  req: { color: '#dc2626' },
  input: {
    padding: '9px 13px', border: '1.5px solid #e5e7eb', borderRadius: 8,
    fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box',
  },
  errorBox: {
    background: '#fee2e2', color: '#991b1b', padding: '10px 14px',
    borderRadius: 8, fontSize: 14, marginBottom: 14,
  },
  formActions: { display: 'flex', gap: 10, justifyContent: 'flex-end' },
  cancelBtn: {
    padding: '9px 20px', background: '#f3f4f6', border: '1px solid #e5e7eb',
    borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500,
  },
  submitBtn: {
    padding: '9px 24px', background: '#dc2626', color: '#fff',
    border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600,
  },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
  thead: { background: '#f3f4f6' },
  th: { padding: '10px 14px', textAlign: 'left', fontWeight: 600, color: '#6b7280', fontSize: 12, textTransform: 'uppercase' },
  td: { padding: '11px 14px', borderBottom: '1px solid #f3f4f6', color: '#374151' },
  badge: { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 },
  deleteBtn: {
    padding: '5px 12px', background: '#fee2e2', color: '#dc2626',
    border: '1px solid #fca5a5', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600,
  },
  confirmBtn: {
    padding: '5px 12px', background: '#dc2626', color: '#fff',
    border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600,
  },
  cancelSmallBtn: {
    padding: '5px 12px', background: '#f3f4f6', border: '1px solid #e5e7eb',
    borderRadius: 6, cursor: 'pointer', fontSize: 12,
  },
  empty: { textAlign: 'center', padding: 40, color: '#9ca3af' },
}
