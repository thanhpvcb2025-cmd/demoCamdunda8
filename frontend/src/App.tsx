import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './components/Toast'
import { LoginPage } from './pages/LoginPage'
import { EmployeePage } from './pages/EmployeePage'
import { ManagerPage } from './pages/ManagerPage'
import { HRPage } from './pages/HRPage'
import { AdminPage } from './pages/AdminPage'
import type { ReactNode } from 'react'

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AppLayout() {
  const { user, logout } = useAuth()

  const navLinks = [
    { to: '/',       label: '📝 Tạo đơn',              roles: ['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN'] },
    { to: '/manager',label: '🔍 Trưởng phòng (Cấp 1)', roles: ['MANAGER', 'HR', 'ADMIN'] },
    { to: '/hr',     label: '📋 Giám đốc (Cấp 2)',     roles: ['HR','ADMIN'] },
    { to: '/admin',  label: '⚙️ Quản lý tài khoản',    roles: ['ADMIN'] },
  ]

  const visibleLinks = navLinks.filter(link => user && link.roles.includes(user.role))

  return (
    <div style={styles.root}>
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.logo}>
            <span style={styles.logoIcon}>🏖️</span>
            <div>
              <div style={styles.logoText}>Giải trình Nghỉ phép</div>
              <div style={styles.logoSub}>thanhbc — Camunda 8</div>
            </div>
          </div>
          <nav style={styles.nav}>
            {visibleLinks.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                style={({ isActive }) => ({
                  ...styles.navLink,
                  ...(isActive ? styles.navLinkActive : {}),
                })}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div style={styles.userSection}>
            <div style={styles.userInfo}>
              <span style={styles.userName}>{user?.fullName}</span>
              <span style={styles.userRole}>{user?.role}</span>
            </div>
            <button onClick={logout} style={styles.logoutBtn}>Đăng xuất</button>
          </div>
        </div>
      </header>

      <main style={styles.main}>
        <Routes>
          <Route path="/" element={<EmployeePage />} />
          <Route path="/manager" element={<ManagerPage />} />
          <Route path="/hr" element={<HRPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer style={styles.footer}>
        <span>© 2025 Giải trình Nghỉ phép thanhbc — Powered by Camunda 8 + Spring Boot</span>
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/*" element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            } />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f3f4f6' },
  header: {
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
    color: '#fff',
    padding: '0 24px',
    position: 'sticky',
    top: 0,
    zIndex: 10,
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
  },
  headerInner: {
    maxWidth: 1100,
    margin: '0 auto',
    height: 64,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  logo: { display: 'flex', alignItems: 'center', gap: 12 },
  logoIcon: { fontSize: 28 },
  logoText: { fontSize: 16, fontWeight: 700, lineHeight: 1.2 },
  logoSub: { fontSize: 11, color: '#9ca3af', fontWeight: 400 },
  nav: { display: 'flex', gap: 4 },
  navLink: {
    padding: '8px 16px',
    borderRadius: 8,
    color: '#d1d5db',
    textDecoration: 'none',
    fontSize: 14,
    fontWeight: 500,
    transition: 'all 0.15s',
  },
  navLinkActive: { background: '#4f46e5', color: '#fff' },
  userSection: { display: 'flex', alignItems: 'center', gap: 12 },
  userInfo: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  userName: { fontSize: 13, fontWeight: 600, color: '#fff' },
  userRole: { fontSize: 11, color: '#9ca3af', textTransform: 'uppercase' },
  logoutBtn: {
    padding: '6px 14px',
    background: 'rgba(255,255,255,0.1)',
    color: '#f87171',
    border: '1px solid rgba(248,113,113,0.3)',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 500,
  },
  main: {
    flex: 1,
    padding: '32px 24px',
    maxWidth: 1100,
    width: '100%',
    margin: '0 auto',
    boxSizing: 'border-box',
  },
  footer: {
    textAlign: 'center',
    padding: '16px 24px',
    fontSize: 12,
    color: '#9ca3af',
    borderTop: '1px solid #e5e7eb',
    background: '#fff',
  },
}
