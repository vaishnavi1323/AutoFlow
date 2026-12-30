import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { Dashboard } from './pages/Dashboard';
import { MyWorkflows } from './pages/MyWorkflows';
import { WorkflowBuilder } from './pages/WorkflowBuilder';
import { ExecutionHistory } from './pages/ExecutionHistory';
import { DeadLetter } from './pages/DeadLetter';
import { Analytics } from './pages/Analytics';
import { Integrations } from './pages/Integrations';
import { Settings } from './pages/Settings';
import { Docs } from './pages/Docs';

function ThemedToaster() {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3500,
        style: isDark
          ? {
              fontSize: '12.5px',
              borderRadius: '10px',
              background: '#15171B',
              border: '1px solid rgba(234,232,222,0.14)',
              color: '#EAE8DE',
              boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
            }
          : {
              fontSize: '12.5px',
              borderRadius: '10px',
              background: '#FBFAF6',
              border: '1px solid rgba(32,36,33,0.16)',
              color: '#202421',
              boxShadow: '0 10px 26px rgba(32,36,33,0.1)',
            },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ThemedToaster />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/workflows" element={<ProtectedRoute><MyWorkflows /></ProtectedRoute>} />
            <Route path="/workflows/builder" element={<ProtectedRoute><WorkflowBuilder /></ProtectedRoute>} />
            <Route path="/workflows/new" element={<ProtectedRoute><WorkflowBuilder /></ProtectedRoute>} />
            <Route path="/workflows/:id" element={<ProtectedRoute><WorkflowBuilder /></ProtectedRoute>} />
            <Route path="/workflows/:id/executions" element={<ProtectedRoute><ExecutionHistory /></ProtectedRoute>} />
            <Route path="/executions" element={<ProtectedRoute><ExecutionHistory /></ProtectedRoute>} />
            <Route path="/dead-letter-queue" element={<ProtectedRoute><DeadLetter /></ProtectedRoute>} />
            <Route path="/dlq" element={<ProtectedRoute><DeadLetter /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/integrations" element={<ProtectedRoute><Integrations /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/docs" element={<ProtectedRoute><Docs /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
