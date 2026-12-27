import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Users, Calendar, DollarSign, BookOpen, LogOut, LayoutDashboard, CheckSquare, FileText } from 'lucide-react';

export default function Sidebar({ role }) {
  const { logout } = useAuth();

  const getNavLinks = () => {
    if (role === 'admin') {
      return [
        { name: 'Dashboard', icon: <LayoutDashboard size={20} />, href: '/admin' },
        { name: '7-Period Timetable', icon: <Calendar size={20} />, href: '#' },
        { name: 'Fee Vouchers', icon: <DollarSign size={20} />, href: '#' },
        { name: 'Staff & Students', icon: <Users size={20} />, href: '#' },
      ];
    } else if (role === 'teacher') {
      return [
        { name: 'Daily Attendance', icon: <CheckSquare size={20} />, href: '/teacher' },
        { name: 'Exam Grading', icon: <BookOpen size={20} />, href: '#' },
        { name: 'My Timetable', icon: <Calendar size={20} />, href: '#' },
      ];
    } else {
      return [
        { name: 'Report Cards', icon: <FileText size={20} />, href: '/parent' },
        { name: 'Fee Status', icon: <DollarSign size={20} />, href: '#' },
        { name: 'Attendance History', icon: <Calendar size={20} />, href: '#' },
      ];
    }
  };

  return (
    <aside className="w-64 bg-ffssBlue text-white flex flex-col h-screen sticky top-0">
      <div className="p-6 text-xl font-bold border-b border-blue-800 tracking-wide">
        FFSS Portal
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {getNavLinks().map((link, index) => (
          <a
            key={index}
            href={link.href}
            className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-blue-900 text-blue-100 font-medium transition duration-200"
          >
            {link.icon}
            {link.name}
          </a>
        ))}
      </nav>

      <div className="p-4 border-t border-blue-800">
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition duration-200"
        >
          <LogOut size={18} /> Logout
        </button>
      </div>
    </aside>
  );
}