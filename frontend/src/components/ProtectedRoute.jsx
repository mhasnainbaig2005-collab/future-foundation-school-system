import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Where each role's own portal lives
const HOME = { admin: '/admin', principal: '/admin', teacher: '/teacher', parent: '/parent' };

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-600 font-medium">
        Loading FFSS Portal...
      </div>
    );
  }

  // Not signed in -> login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Signed in but no role yet (registration / waiting for approval) -> login page handles it
  if (user.role === 'pending') {
    return <Navigate to="/login" replace />;
  }

  // Signed in with a role that isn't allowed here.
  // Show a message instead of redirecting, so this can never turn into a redirect loop.
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = HOME[user.role];
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-gray-50 px-4 text-center">
        <p className="text-lg font-semibold text-gray-800">You don't have access to this page.</p>
        <p className="text-sm text-gray-500">Signed in as {user.email} ({user.role})</p>
        <div className="mt-2 flex gap-3">
          {home && (
            <Link to={home} className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              Go to my portal
            </Link>
          )}
          <button onClick={logout} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return children;
}
