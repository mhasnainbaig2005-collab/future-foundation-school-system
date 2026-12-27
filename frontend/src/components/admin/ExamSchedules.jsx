import { useState } from 'react';
import { Plus, Trash2, Save, Printer } from 'lucide-react';
import { useCollection, add, del } from '../../services/db';
import { GRADES, inp, btn, ghost, card, Head, Err, Empty } from './ui';
import { schedulePrint } from '../../utils/printWindow';

export default function ExamSchedules() {
  const { data, err, loading } = useCollection('examSchedules');
  const [grade, setGrade] = useState(GRADES[2]);
  const [examName, setExamName] = useState('Mid-Term 2026');
  const [rows, setRows] = useState([{ date: '', subject: '', time: '' }]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const addRow = () => setRows([...rows, { date: '', subject: '', time: '' }]);
  
  const updateRow = (index, field, value) => {
    const newRows = [...rows];
    newRows[index][field] = value;
    setRows(newRows);
  };

  const removeRow = (index) => {
    if (rows.length === 1) return;
    setRows(rows.filter((_, i) => i !== index));
  };

  const save = async () => {
    if (!examName.trim()) return setMsg('Please enter an exam name.');
    const validRows = rows.filter(r => r.date && r.subject);
    if (validRows.length === 0) return setMsg('Please add at least one date and subject.');

    setBusy(true);
    setMsg('');
    try {
      // Sort rows by date before saving
      validRows.sort((a, b) => new Date(a.date) - new Date(b.date));
      
      await add('examSchedules', {
        grade,
        examName: examName.trim(),
        schedule: validRows,
      });
      setMsg('Date sheet published successfully!');
      setRows([{ date: '', subject: '', time: '' }]); // Reset
    } catch (x) {
      setMsg(x.message);
    }
    setBusy(false);
  };

  const print = (schedule) => {
    const html = `
      <html><head><title>Date Sheet</title>
      <style>
        body { font-family: Arial; padding: 40px; }
        h1 { text-align: center; color: #0b1f4d; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
        th { background: #0b1f4d; color: white; }
      </style></head><body>
      <h1>${schedule.examName} - ${schedule.grade}</h1>
      <table>
        <tr><th>Date</th><th>Subject</th><th>Time</th></tr>
        ${schedule.schedule.map(s => `<tr><td>${new Date(s.date).toLocaleDateString('en-GB')}</td><td>${s.subject}</td><td>${s.time}</td></tr>`).join('')}
      </table>
      </body></html>
    `;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    schedulePrint(w);
  };

  return (
    <div>
      <Head title="Exam Date Sheets" sub="Create and publish exam schedules for classes." />
      <Err msg={err} />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Form */}
        <div className={`${card} p-5`}>
          <h3 className="font-semibold text-slate-900 mb-4">Create New Date Sheet</h3>
          <div className="grid gap-3 sm:grid-cols-2 mb-4">
            <div>
              <label className="text-xs font-semibold text-slate-500">Select Class</label>
              <select className={inp} value={grade} onChange={e => setGrade(e.target.value)}>
                {GRADES.map(g => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Exam Name</label>
              <input className={inp} value={examName} onChange={e => setExamName(e.target.value)} placeholder="e.g., Final Term 2026" />
            </div>
          </div>

          <div className="space-y-3 mb-4">
            {rows.map((row, i) => (
              <div key={i} className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 font-semibold uppercase">Date</label>
                  <input type="date" className={inp} value={row.date} onChange={e => updateRow(i, 'date', e.target.value)} />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 font-semibold uppercase">Subject</label>
                  <input className={inp} placeholder="Subject" value={row.subject} onChange={e => updateRow(i, 'subject', e.target.value)} />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 font-semibold uppercase">Time</label>
                  <input className={inp} placeholder="09:00 AM" value={row.time} onChange={e => updateRow(i, 'time', e.target.value)} />
                </div>
                <button className={`${ghost} mb-0.5`} onClick={() => removeRow(i)}><Trash2 size={16} className="text-red-500" /></button>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center">
            <button className={ghost} onClick={addRow}><Plus size={16} /> Add Row</button>
            <button className={btn} disabled={busy} onClick={save}><Save size={16} /> {busy ? 'Publishing...' : 'Publish Schedule'}</button>
          </div>
          {msg && <p className="mt-3 text-sm text-emerald-600 font-medium">{msg}</p>}
        </div>

        {/* Existing Schedules */}
        <div className={`${card} p-5`}>
          <h3 className="font-semibold text-slate-900 mb-4">Published Date Sheets</h3>
          {loading ? <Empty text="Loading..." /> : data.length === 0 ? <Empty text="No date sheets published yet." /> : (
            <ul className="space-y-3">
              {data.map(schedule => (
                <li key={schedule.id} className="p-3 border border-slate-100 rounded-xl flex items-center justify-between bg-slate-50/50">
                  <div>
                    <div className="font-semibold text-slate-800">{schedule.examName} <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full ml-2">{schedule.grade}</span></div>
                    <div className="text-xs text-slate-500">{schedule.schedule.length} subjects scheduled</div>
                  </div>
                  <div className="flex gap-2">
                    <button className={ghost} onClick={() => print(schedule)}><Printer size={16} /></button>
                    <button className={`${ghost} hover:!bg-red-50`} onClick={() => window.confirm('Delete this schedule?') && del('examSchedules', schedule.id)}><Trash2 size={16} className="text-red-500" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}