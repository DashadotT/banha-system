import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { EffectSizeProvider } from './context/EffectSizeContext';
import { ScoreModeProvider } from './context/ScoreModeContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import LiveMonitoring from './pages/LiveMonitoring';
import Recordings from './pages/Recordings';
import RecordingDetails from './pages/RecordingDetails';
import Assessments from './pages/Assessments';
import StatisticalAnalysis from './pages/StatisticalAnalysis';
import ArchivedRecords from './pages/ArchivedRecords';
import Settings from './pages/Settings';

export default function App() {
  return (
    <AuthProvider>
      <ScoreModeProvider>
      <EffectSizeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route
            path="/live-monitoring"
            element={
              <ProtectedRoute>
                <LiveMonitoring />
              </ProtectedRoute>
            }
          />
          <Route path="/recordings" element={<ProtectedRoute><Recordings /></ProtectedRoute>} />
          <Route
            path="/recordings/:id"
            element={
              <ProtectedRoute>
                <RecordingDetails />
              </ProtectedRoute>
            }
          />
          <Route path="/assessments" element={<ProtectedRoute><Assessments /></ProtectedRoute>} />
          <Route
            path="/statistical-analysis"
            element={
              <ProtectedRoute>
                <StatisticalAnalysis />
              </ProtectedRoute>
            }
          />
          <Route
            path="/archived-records"
            element={
              <ProtectedRoute>
                <ArchivedRecords />
              </ProtectedRoute>
            }
          />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      </EffectSizeProvider>
      </ScoreModeProvider>
    </AuthProvider>
  );
}
