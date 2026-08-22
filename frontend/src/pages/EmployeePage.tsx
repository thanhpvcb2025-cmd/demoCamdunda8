import { LeaveSubmitForm } from '../components/LeaveSubmitForm'
import { LeaveList } from '../components/LeaveList'
import { useLeaves } from '../hooks/useLeaves'
import { useAuth } from '../context/AuthContext'
import type { LeaveRequestPayload } from '../types/leave'

export function EmployeePage() {
  const { user } = useAuth()
  const { leaves, loading, refetch, submitLeave } = useLeaves(user?.username)

  const handleSubmit = async (payload: LeaveRequestPayload) => {
    await submitLeave(payload)
  }

  return (
    <div style={styles.wrapper}>
      <div style={styles.welcomeBanner}>
        <h2 style={styles.welcomeTitle}>Xin chào, {user?.fullName} 👋</h2>
        <p style={styles.welcomeSub}>Tạo đơn giải trình nghỉ phép và theo dõi trạng thái phê duyệt</p>
      </div>
      <LeaveSubmitForm onSubmit={handleSubmit} defaultEmployee={user} />
      <div style={{ marginTop: 32 }}>
        <LeaveList leaves={leaves} loading={loading} onRefresh={refetch} />
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { maxWidth: 900, margin: '0 auto' },
  welcomeBanner: {
    marginBottom: 24,
    padding: '20px 24px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: 12,
    color: '#fff',
  },
  welcomeTitle: { fontSize: 20, fontWeight: 700, margin: 0 },
  welcomeSub: { fontSize: 14, marginTop: 4, opacity: 0.9 },
}
