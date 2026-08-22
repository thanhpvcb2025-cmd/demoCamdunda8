import { TaskList } from '../components/TaskList'
import { useTasks } from '../hooks/useTasks'

export function ManagerPage() {
  const { tasks, loading, error, refetch, completeTask, getTaskVariables } = useTasks('Task_ManagerReview')

  return (
    <div style={styles.wrapper}>
      <div style={styles.banner}>
        <div style={styles.bannerTop}>
          <h2 style={styles.title}>🔍 Phê duyệt cấp 1 — Trưởng phòng</h2>
          <button onClick={refetch} style={styles.refreshBtn} disabled={loading}>
            {loading ? '⏳ Đang tải...' : '↻ Làm mới'}
          </button>
        </div>
        <p style={styles.sub}>Các đơn giải trình nghỉ phép đang chờ Trưởng phòng phê duyệt.</p>
      </div>
      <TaskList
        tasks={tasks}
        loading={loading}
        error={error}
        role="managers"
        onComplete={completeTask}
        onGetVariables={getTaskVariables}
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { maxWidth: 900, margin: '0 auto' },
  banner: {
    marginBottom: 24,
    padding: '20px 24px',
    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    borderRadius: 12,
    color: '#fff',
  },
  bannerTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: 700, margin: 0 },
  sub: { fontSize: 14, marginTop: 4, opacity: 0.9 },
  refreshBtn: {
    padding: '8px 16px',
    background: 'rgba(255,255,255,0.2)',
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.4)',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
  },
}
