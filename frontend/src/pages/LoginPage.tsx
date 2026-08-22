import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const loggedIn = await login({ username, password })
      // navigate(loggedIn.role === 'ADMIN' ? '/admin' : '/', { replace: true })
      navigate( '/', { replace: true })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message
      setError(msg || 'Tên đăng nhập hoặc mật khẩu không đúng')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.wrapper}>
      <div style={styles.card}>
        <div style={styles.logoSection}>
          <div style={styles.logoIcon}>🏖️</div>
          <h1 style={styles.title}>Giải trình Nghỉ phép</h1>
          <p style={styles.subtitle}>thanhbc — Camunda 8</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>Tên đăng nhập</label>
            <input
              style={styles.input}
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="nhap tai khoan"
              required
              autoFocus
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Mật khẩu</label>
            <input
              style={styles.input}
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••"
              required
            />
          </div>

          {error && <div style={styles.error}>{error}</div>}

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        {/* <div style={styles.hint}>
          <p style={styles.hintTitle}>Tài khoản demo:</p>
          <table style={styles.hintTable}>
            <tbody>
              <tr><td style={styles.hintTd}><strong>admin</strong></td><td style={styles.hintTd}>/ admin123</td><td style={styles.hintTd}>Quản trị viên</td></tr>
              <tr><td style={styles.hintTd}><strong>thanhbc1</strong></td><td style={styles.hintTd}>/ 123456</td><td style={styles.hintTd}>Nhân viên</td></tr>
              <tr><td style={styles.hintTd}><strong>manager1</strong></td><td style={styles.hintTd}>/ 123456</td><td style={styles.hintTd}>Trưởng phòng (Cấp 1)</td></tr>
              <tr><td style={styles.hintTd}><strong>director1</strong></td><td style={styles.hintTd}>/ 123456</td><td style={styles.hintTd}>Giám đốc (Cấp 2)</td></tr>
            </tbody>
          </table>
        </div> */}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: 20,
  },
  card: {
    background: '#fff',
    borderRadius: 16,
    padding: 40,
    width: '100%',
    maxWidth: 420,
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  },
  logoSection: {
    textAlign: 'center',
    marginBottom: 32,
  },
  logoIcon: { fontSize: 48, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: 700, color: '#1a1a2e', margin: 0 },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  form: { display: 'flex', flexDirection: 'column', gap: 18 },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 13, fontWeight: 600, color: '#374151' },
  input: {
    padding: '12px 16px',
    border: '1.5px solid #e5e7eb',
    borderRadius: 10,
    fontSize: 15,
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  button: {
    marginTop: 8,
    padding: '14px 24px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    border: 'none',
    borderRadius: 10,
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.1s',
  },
  error: {
    background: '#fee2e2',
    color: '#991b1b',
    padding: '10px 14px',
    borderRadius: 8,
    fontSize: 14,
    textAlign: 'center',
  },
  hint: {
    marginTop: 24,
    padding: 16,
    background: '#f9fafb',
    borderRadius: 10,
    border: '1px solid #e5e7eb',
  },
  hintTitle: { fontSize: 12, fontWeight: 600, color: '#6b7280', margin: '0 0 8px 0', textTransform: 'uppercase' },
  hintTable: { width: '100%', fontSize: 13, borderCollapse: 'collapse' },
  hintTd: { padding: '3px 8px', color: '#374151' },
}
