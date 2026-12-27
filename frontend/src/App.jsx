import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import TeacherPortal from './pages/TeacherPortal';
import ParentPortal from './pages/ParentPortal';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={
          <ProtectedRoute allowedRoles={['admin', 'principal']}>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/teacher" element={
        <ProtectedRoute allowedRoles={['teacher', 'admin', 'principal']}>
              <TeacherPortal />
            </ProtectedRoute>
          } />
          <Route path="/parent" element={
            <ProtectedRoute allowedRoles={['parent']}>
              <ParentPortal />
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}