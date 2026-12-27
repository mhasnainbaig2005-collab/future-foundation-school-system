import { revokeAccess } from '../../services/access';
import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { Plus, Trash2, Search, Edit2 } from 'lucide-react';
import { useCollection, add, upd, del } from '../../services/db';
import { GRADES, inp, btn, ghost, card, Head, Err, Empty, Skeleton } from './ui';

const CFG = {
  students: { label: 'Student', cols: [['name', 'Full name'], ['rollNo', 'Roll no'], ['grade', 'Class'], ['guardian', 'Guardian'], ['phone', 'Phone']] },
  teachers: { label: 'Staff member', cols: [['name', 'Full name'], ['subject', 'Subject'], ['phone', 'Phone'], ['email', 'Email']] },
};

export default function People() {
  const [kind, setKind] = useState('students');
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null); // Tracks if we are editing
  const [filterClass, setFilterClass] = useState('all'); // Tracks class dropdown
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const { data, err, loading } = useCollection(kind);
  const cfg = CFG[kind];

  const resetForm = () => {
    setForm({});
    setEditingId(null);
    setErrorMsg('');
  };

  const switchKind = (k) => { 
    setKind(k); 
    resetForm(); 
    setQ(''); 
    setFilterClass('all'); 
  };

  const handleEdit = (r) => {
    setForm(r);
    setEditingId(r.id);
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    setErrorMsg('');
    setBusy(true);
    
    try {
      // BUG FIX: Duplicate Check
      if (kind === 'students' && form.rollNo && form.grade) {
        const isDuplicate = data.some(s => 
          s.id !== editingId && 
          String(s.rollNo).trim() === String(form.rollNo).trim() && 
          s.grade === form.grade
        );
        
        if (isDuplicate) {
          setErrorMsg(`Error: Roll No ${form.rollNo} is already assigned to another student in ${form.grade}.`);
          setBusy(false);
          return;
        }
      }

      // BUG FIX: Edit or Add
      if (editingId) {
        await upd(kind, editingId, form);
      } else {
        await add(kind, form);
      }
      
      resetForm();
    } catch (x) { 
      setErrorMsg(friendly(x)); 
    }
    setBusy(false);
  };

  const remove = async (r) => {
    const staff = kind === 'teachers';
    if (!window.confirm(staff ? `Delete ${r.name}?\n\nThis also removes their login access to the portal.` : `Delete ${r.name}?`)) return;
    try {
      await del(kind, r.id);
      if (staff) await revokeAccess({ uid: r.uid, email: r.email }); 
      if (editingId === r.id) resetForm();
    } catch (x) { alert(friendly(x)); }
  };

  // Filter by text and class dropdown
  let rows = data.filter((r) => {
    const matchesText = cfg.cols.some(([k]) => String(r[k] || '').toLowerCase().includes(q.toLowerCase()));
    const matchesClass = kind === 'students' ? (filterClass === 'all' || r.grade === filterClass) : true;
    return matchesText && matchesClass;
  });

  // BUG FIX: Sorting by Class then Roll No
  if (kind === 'students') {
    rows = rows.sort((a, b) => {
      const gradeA = GRADES.indexOf(a.grade);
      const gradeB = GRADES.indexOf(b.grade);
      if (gradeA !== gradeB) return gradeA - gradeB;
      return String(a.rollNo || '').localeCompare(String(b.rollNo || ''), undefined, { numeric: true });
    });
  } else {
    rows = rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  const searchPlaceholder = kind === 'teachers' 
    ? 'Search staff by name, subject, etc...' 
    : filterClass === 'all' 
      ? 'Search students by name, class, etc...' 
      : 'Search by name, roll no...';

  return (
    <div>
      <Head title="Staff & Students" sub="Manage everyone enrolled or employed at the campus.">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['students', 'Students'], ['teachers', 'Staff']].map(([k, l]) => (
            <button key={k} onClick={() => switchKind(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${kind === k ? 'bg-[#0b1f4d] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}>{l}</button>
          ))}
        </div>
      </Head>
      <Err msg={err} />

      <form onSubmit={submit} className={`${card} mb-6 grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-6`}>
        {cfg.cols.map(([k, label]) => k === 'grade' ? (
          <select key={k} className={inp} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required>
            <option value="">Class</option>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        ) : (
          <input 
            key={k} 
            className={inp} 
            placeholder={label} 
            value={form[k] || ''} 
            onChange={(e) => setForm({ ...form, [k]: e.target.value })} 
            required={k === 'name' || (kind === 'students' && k === 'rollNo')}
          />
        ))}
        <div className="flex gap-2">
          <button className={`${btn} w-full`} disabled={busy}>
            {editingId ? 'Save Changes' : <><Plus size={16} /> Add {cfg.label.toLowerCase()}</>}
          </button>
          {editingId && (
            <button type="button" className={ghost} onClick={resetForm} title="Cancel Edit">
              Cancel
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="sm:col-span-2 lg:col-span-6 rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-sm font-medium text-red-700 animate-in fade-in">
            {errorMsg}
          </div>
        )}
      </form>

      <div className={card}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-1 items-center gap-2 w-full">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input 
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" 
              placeholder={searchPlaceholder}
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
            />
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            {kind === 'students' && (
              <select 
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 outline-none transition-colors focus:border-[#0b1f4d] hover:border-slate-300"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
              >
                <option value="all">All Classes</option>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            )}
            <span className="whitespace-nowrap text-xs font-medium text-slate-400">{rows.length} total</span>
          </div>
        </div>
        
        {loading ? (
          <div className="p-5 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <Empty text={`No ${kind} found`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>{cfg.cols.map(([k, l]) => <th key={k} className="px-5 py-3 font-semibold">{l}</th>)}<th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  // Dark mode safe hover
                  <tr key={r.id} className={`transition-colors duration-150 hover:bg-slate-500/10 ${editingId === r.id ? 'bg-blue-500/10' : ''}`}>
                    {cfg.cols.map(([k]) => <td key={k} className="px-5 py-3 text-slate-700 dark:text-slate-200">{r[k] || '—'}</td>)}
                    <td className="px-5 py-3 text-right">
                      <button className={`${ghost} hover:!bg-blue-500/10 hover:!text-blue-500`} onClick={() => handleEdit(r)} title="Edit Record">
                        <Edit2 size={14} />
                      </button>
                      <button className={`${ghost} hover:!bg-red-500/10 hover:!text-red-500`} onClick={() => remove(r)} title="Delete Record">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}