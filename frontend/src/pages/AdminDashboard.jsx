import { useState } from 'react';
import { LayoutDashboard, CalendarDays, Receipt, Users, UserPlus, UserCheck, FileText, ClipboardCheck, ClipboardList, Megaphone, ShieldCheck, Link2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCollection } from '../services/db';
import AppShell from '../components/AppShell';
import Overview from '../components/admin/Overview';
import Timetable from '../components/admin/Timetable';
import Fees from '../components/admin/Fees';
import People from '../components/admin/People';
import AccessRequests from '../components/admin/AccessRequests';
import Announcements from '../components/admin/Announcements';
import DataSafety from '../components/admin/DataSafety';
import PeriodTimes from '../components/admin/PeriodTimes';
import ParentLinks from '../components/admin/ParentLinks';
import UserAccounts from '../components/admin/UserAccounts';
import HomeworkDiary from '../components/HomeworkDiary';
import StaffAttendance from '../components/admin/StaffAttendance';
import MonthlyReports from '../components/MonthlyReports';
import ExamSchedules from '../components/admin/ExamSchedules'; // NEW IMPORT

const NAV = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: '7-Period Timetable', icon: CalendarDays },
  { id: 'exams', label: 'Exam Date Sheets', icon: FileText }, // NEW NAV ITEM
  { id: 'diary', label: 'Homework Diary', icon: ClipboardList },
  { id: 'fees', label: 'Fee Vouchers', icon: Receipt },
  { id: 'people', label: 'Staff & Students', icon: Users },
  { id: 'staffatt', label: 'Staff Attendance', icon: UserCheck },
  { id: 'reports', label: 'Academic Reports', icon: FileText },
  { id: 'announce', label: 'Announcements', icon: Megaphone },
  { id: 'requests', label: 'Access Requests', icon: UserPlus },
  { id: 'links', label: 'Parents & Children', icon: Link2 },
  { id: 'accounts', label: 'Users & Access', icon: Lock, ownerOnly: true },
  { id: 'safety', label: 'Data & Activity', icon: ShieldCheck, ownerOnly: true },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const reqs = useCollection('accessRequests');
  const pendingCount = reqs.data.filter((r) => r.status === 'pending').length;
  const [tab, setTab] = useState('overview');

  const isOwner = user?.role === 'admin';
  const nav = NAV.filter((n) => !n.ownerOnly || isOwner).map((n) => (n.id === 'requests' ? { ...n, badge: pendingCount } : n));
  
  const view = {
    overview: <Overview go={setTab} user={user} />,
    timetable: <><PeriodTimes /><Timetable /></>,
    exams: <ExamSchedules />, // NEW VIEW
    diary: <HomeworkDiary />,
    fees: <Fees />,
    people: <People />,
    staffatt: <StaffAttendance />,
    reports: <MonthlyReports />,
    announce: <Announcements />,
    requests: <AccessRequests />,
    links: <ParentLinks />,
    accounts: isOwner ? <UserAccounts /> : null,
    safety: isOwner ? <DataSafety /> : null,
  }[tab];

  return (
    <AppShell
      eyebrow={user?.role === 'admin' ? 'Admin Control Center' : 'Management Portal'}
      nav={nav}
      active={tab}
      onNavigate={setTab}
      footer={[{ to: '/teacher', label: 'Attendance & Grading', icon: ClipboardCheck }]}
    >
      {view}
    </AppShell>
  );
}