import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import { ChatProvider } from './context/ChatContext';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import FindPartners from './pages/FindPartners';
import Profile from './pages/Profile';
import SignIn from './pages/SignIn';
import CodeEditor from './pages/CodeEditor';
import Notifications from './pages/Notifications';
import Chats from './pages/Chats';
import ProjectGitHub from './pages/ProjectGitHub';

// Route that requires authentication; redirects to "/" (Sign In landing page) if not logged in
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', color: 'hsl(var(--muted))' }}>
        Loading DevSync...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Route only for guests; redirects authenticated users to "/" (Dashboard)
const PublicOnlyRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Default Landing Page: Shows Sign In for new/unauthenticated visitors, Dashboard for logged-in users
const LandingPage = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 100px)', color: 'hsl(var(--muted))' }}>
        Loading DevSync...
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  return <SignIn />;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <ChatProvider>
            <Router>
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
            <Navbar />
            <main style={{ flex: 1 }}>
              <Routes>
                {/* Default landing page: Sign in for new users, Dashboard for authenticated users */}
                <Route path="/" element={<LandingPage />} />

                {/* Explicit auth routes */}
                <Route
                  path="/signin"
                  element={
                    <PublicOnlyRoute>
                      <SignIn />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/login"
                  element={
                    <PublicOnlyRoute>
                      <SignIn />
                    </PublicOnlyRoute>
                  }
                />

                {/* Protected application routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/partners"
                  element={
                    <ProtectedRoute>
                      <FindPartners />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/editor"
                  element={
                    <ProtectedRoute>
                      <CodeEditor />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/editor/:projectId"
                  element={
                    <ProtectedRoute>
                      <CodeEditor />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <Notifications />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/chats"
                  element={
                    <ProtectedRoute>
                      <Chats />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/projects/:projectId/github"
                  element={
                    <ProtectedRoute>
                      <ProjectGitHub />
                    </ProtectedRoute>
                  }
                />

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </Router>
          </ChatProvider>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
