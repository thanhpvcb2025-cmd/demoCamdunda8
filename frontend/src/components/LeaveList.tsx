import type { LeaveRecord, LeaveStatus } from '../types/leave'

interface Props {
  leaves: LeaveRecord[]
  loading: boolean
  onRefresh: () => void
}

const STATUS_CONFIG: Record<LeaveStatus, { bg: string; color: string; label: string }> = {
  PENDING:  { bg: '#fef3c7', color: '#92400e', label: 'Đang chờ' },
  APPROVED: { bg: '#d1fae5', color: '#065f46', label: 'Đã duyệt' },
  REJECTED: { bg: '#fee2e2', color: '#991b1b', label: 'Từ chối' },
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  ANNUAL: 'Nghỉ phép năm',
  SICK: 'Nghỉ ốm',
  UNPAID: 'Nghỉ không lương',
  OTHER: 'Khác',
}

export function LeaveList({ leaves, loading, onRefresh }: Props) {
  if (loading) return <div style={styles.empty}>Đang tải...</div>
  if (leaves.length === 0) return <div style={styles.empty}>Chưa có đơn nghỉ phép nào.</div>

  return (
    <div style={styles.wrapper}>
      <div style={styles.header}>
        <h3 style={styles.title}>📋 Danh sách đơn nghỉ phép</h3>
        <button onClick={onRefresh} style={styles.refreshBtn}>↻ Làm mới</button>
      </div>
      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              {['#', 'Nhân viên', 'Loại', 'Từ ngày', 'Đến ngày', 'Số ngày', 'Trạng thái', 'Ngày tạo'].map(h => (
                <th key={h} style={styles.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leaves.map(r => {
              const sc = STATUS_CONFIG[r.status]
              return (
                <tr key={r.id} style={styles.tr}>
                  <td style={styles.td}>{r.id}</td>
                  <td style={styles.td}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{r.employeeName}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{r.employeeId}</div>
                  </td>
                  <td style={styles.td}>{LEAVE_TYPE_LABELS[r.leaveType] || r.leaveType}</td>
                  <td style={styles.td}>{r.startDate}</td>
                  <td style={styles.td}>{r.endDate}</td>
                  <td style={styles.td}><strong>{r.totalDays}</strong></td>
                  <td style={styles.td}>
                    <span style={{ ...styles.badge, background: sc.bg, color: sc.color }}>{sc.label}</span>
                  </td>
                  <td style={styles.td}>{new Date(r.createdAt).toLocaleDateString('vi-VN')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { background: '#fff', borderRadius: 14, padding: 24, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', border: '1px solid #e5e7eb' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 16, fontWeight: 700, color: '#1a1a2e', margin: 0 },
  refreshBtn: { padding: '7px 14px', background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500 },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
  th: { textAlign: 'left', padding: '10px 12px', borderBottom: '2px solid #e5e7eb', color: '#6b7280', fontWeight: 600, whiteSpace: 'nowrap', fontSize: 12, textTransform: 'uppercase' },
  tr: { borderBottom: '1px solid #f3f4f6' },
  td: { padding: '12px', verticalAlign: 'middle' },
  badge: { display: 'inline-block', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 },
  empty: { textAlign: 'center', padding: 40, color: '#9ca3af', fontSize: 14 },
}
