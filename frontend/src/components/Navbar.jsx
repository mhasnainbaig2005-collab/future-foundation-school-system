import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Bell, User } from 'lucide-react';

export default function Navbar({ title }) {
  const { user } = useAuth();

  return (
    <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-8 shadow-sm">
      <div>
        <h1 className="text-xl font-bold text-gray-800">{title}</h1>
        <p className="text-xs text-gray-500">Future Foundation School System, Dhamial</p>
      </div>

      <div className="flex items-center gap-4">
        <button className="p-2 text-gray-500 hover:text-ffssBlue relative">
          <Bell size={20} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>

        <div className="flex items-center gap-3 border-l pl-4 border-gray-200">
          <div className="bg-blue-100 p-2 rounded-full text-ffssBlue">
            <User size={18} />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-gray-800">{user?.name || 'Authorized User'}</p>
            <p className="text-xs text-gray-500 capitalize">{user?.role || 'Portal User'}</p>
          </div>
        </div>
      </div>
    </header>
  );
}