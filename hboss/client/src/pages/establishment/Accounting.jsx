import { useEffect, useState } from 'react';
import api from '../../lib/api';
import StudentSearchSelect from '../../components/StudentSearchSelect';

const SUB_TABS = ['Tableau de bord', 'Paie professeurs', 'Emploi du temps', 'Écolage élèves', 'Autres charges'];
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function fmt(n) {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n || 0));
}

export default function Accounting({ teachers, students }) {
  const [sub, setSub] = useState(SUB_TABS[0]);
  const [finance, setFinance] = useState(null);
  const [payroll, setPayroll] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [tuition, setTuition] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [msg, setMsg] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [customSubjectMode, setCustomSubjectMode] = useState(false);
  const [customClassMode, setCustomClassMode] = useState(false);

  const classNames = [...new Set((students || []).map((s) => s.class_name).filter(Boolean))].sort();

  const [payrollForm, setPayrollForm] = useState({ teacher_id: '', period: '', amount: '', status: 'pending', notes: '' });
  const [scheduleForm, setScheduleForm] = useState({ teacher_id: '', day_of_week: 'Lundi', start_time: '', end_time: '', subject: '', class_name: '' });
  const [tuitionForm, setTuitionForm] = useState({ student_id: '', period: '', amount_due: '', due_date: '' });
  const [expenseForm, setExpenseForm] = useState({ category: 'autre', label: '', amount: '', spent_at: '' });

  function loadFinance() { api.get('/establishment/finance').then((r) => setFinance(r.data)); }
  function loadPayroll() { api.get('/establishment/payroll').then((r) => setPayroll(r.data)); }
  function loadSchedule() { api.get('/establishment/schedule').then((r) => setSchedule(r.data)); }
  function loadTuition() { api.get('/establishment/tuition').then((r) => setTuition(r.data)); }
  function loadExpenses() { api.get('/establishment/expenses').then((r) => setExpenses(r.data)); }
  function loadSubjects() { api.get('/establishment/subjects').then((r) => setSubjects(r.data)); }

  useEffect(() => {
    if (sub === 'Tableau de bord') loadFinance();
    if (sub === 'Paie professeurs') loadPayroll();
    if (sub === 'Emploi du temps') { loadSchedule(); loadSubjects(); }
    if (sub === 'Écolage élèves') loadTuition();
    if (sub === 'Autres charges') loadExpenses();
  }, [sub]);

  async function addPayroll(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/payroll', payrollForm);
      setPayrollForm({ teacher_id: '', period: '', amount: '', status: 'pending', notes: '' });
      loadPayroll();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function markPayrollPaid(row) { await api.patch(`/establishment/payroll/${row.id}`, { status: row.status === 'paid' ? 'pending' : 'paid' }); loadPayroll(); }
  async function removePayroll(id) { await api.delete(`/establishment/payroll/${id}`); loadPayroll(); }

  async function addSchedule(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/schedule', scheduleForm);
      setScheduleForm({ teacher_id: '', day_of_week: 'Lundi', start_time: '', end_time: '', subject: '', class_name: '' });
      setCustomSubjectMode(false); setCustomClassMode(false);
      loadSchedule(); loadSubjects();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeSchedule(id) { await api.delete(`/establishment/schedule/${id}`); loadSchedule(); }

  async function addTuition(e) {
    e.preventDefault(); setMsg('');
    if (!tuitionForm.student_id) { setMsg('Sélectionnez un élève.'); return; }
    if (!tuitionForm.period) { setMsg('Sélectionnez une période (mois).'); return; }
    try {
      await api.post('/establishment/tuition', tuitionForm);
      setTuitionForm({ student_id: '', period: '', amount_due: '', due_date: '' });
      loadTuition();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function recordPayment(row) {
    const input = prompt(`Montant encaissé pour ${row.student_name} (${row.period}) — déjà payé : ${row.amount_paid} / ${row.amount_due}`, row.amount_due);
    if (input === null) return;
    const amount_paid = Number(input);
    if (Number.isNaN(amount_paid)) return;
    await api.patch(`/establishment/tuition/${row.id}`, { amount_paid });
    loadTuition();
  }
  async function removeTuition(id) { await api.delete(`/establishment/tuition/${id}`); loadTuition(); }

  async function addExpense(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/expenses', expenseForm);
      setExpenseForm({ category: 'autre', label: '', amount: '', spent_at: '' });
      loadExpenses();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeExpense(id) { await api.delete(`/establishment/expenses/${id}`); loadExpenses(); }

  const tuitionStatusLabel = { unpaid: 'Impayé', partial: 'Partiel', paid: 'Payé' };
  const tuitionStatusColor = { unpaid: 'bg-red-50 text-red-600', partial: 'bg-sun/20 text-navy', paid: 'bg-green-50 text-green-700' };

  return (
    <div className="mt-6">
      <div className="flex gap-2 mb-5 flex-wrap">
        {SUB_TABS.map((t) => (
          <button key={t} onClick={() => setSub(t)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${sub === t ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>
      {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2 mb-4">{msg}</div>}

      {sub === 'Tableau de bord' && finance && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <FinStat label="Revenu encaissé (écolage)" value={finance.revenue} positive />
            <FinStat label="Charges totales" value={finance.totalCharges} negative />
            <FinStat label="Solde net" value={finance.balance} positive={finance.balance >= 0} negative={finance.balance < 0} />
            <FinStat label="Écolage restant dû" value={finance.tuitionOutstanding} negative />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3 text-sm">Détail des charges</div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Salaires versés</span><span className="font-semibold">{fmt(finance.payrollPaid)} Ar</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Salaires en attente</span><span className="font-semibold text-sun-700">{fmt(finance.payrollPending)} Ar</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Autres charges</span><span className="font-semibold">{fmt(finance.otherExpenses)} Ar</span></div>
              </div>
            </div>
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3 text-sm">Écolage</div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Total dû</span><span className="font-semibold">{fmt(finance.tuitionDue)} Ar</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Total encaissé</span><span className="font-semibold text-green-700">{fmt(finance.revenue)} Ar</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Reste à percevoir</span><span className="font-semibold text-red-600">{fmt(finance.tuitionOutstanding)} Ar</span></div>
              </div>
            </div>
          </div>
          {finance.revenueByMonth.length > 0 && (
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3 text-sm">Revenu encaissé par mois</div>
              <div className="space-y-2">
                {finance.revenueByMonth.map((r) => (
                  <div key={r.month} className="flex items-center gap-3 text-xs">
                    <span className="w-16 text-slate-500">{r.month}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-brand" style={{ width: `${Math.min(100, (r.total / (finance.revenue || 1)) * 100)}%` }} />
                    </div>
                    <span className="w-24 text-right font-medium text-navy">{fmt(r.total)} Ar</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {sub === 'Paie professeurs' && (
        <div className="space-y-6">
          <form onSubmit={addPayroll} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter une paie</div>
            <div className="grid md:grid-cols-3 gap-3">
              <select value={payrollForm.teacher_id} onChange={(e) => setPayrollForm({ ...payrollForm, teacher_id: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required>
                <option value="">Professeur…</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input placeholder="Période (ex: Septembre 2026)" value={payrollForm.period} onChange={(e) => setPayrollForm({ ...payrollForm, period: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Montant (Ar)" type="number" value={payrollForm.amount} onChange={(e) => setPayrollForm({ ...payrollForm, amount: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <select value={payrollForm.status} onChange={(e) => setPayrollForm({ ...payrollForm, status: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                <option value="pending">En attente</option>
                <option value="paid">Payé</option>
              </select>
              <input placeholder="Note (optionnel)" value={payrollForm.notes} onChange={(e) => setPayrollForm({ ...payrollForm, notes: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 md:col-span-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {payroll.map((p) => (
              <div key={p.id} className="p-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-navy">{p.teacher_name} <span className="text-xs text-slate-400">· {p.period}</span></div>
                  {p.notes && <div className="text-xs text-slate-500">{p.notes}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{fmt(p.amount)} Ar</span>
                  <button onClick={() => markPayrollPaid(p)} className={`text-xs px-2.5 py-1 rounded-lg ${p.status === 'paid' ? 'bg-green-50 text-green-700' : 'bg-sun/20 text-navy'}`}>
                    {p.status === 'paid' ? 'Payé' : 'En attente'}
                  </button>
                  <button onClick={() => removePayroll(p.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
                </div>
              </div>
            ))}
            {payroll.length === 0 && <p className="text-slate-400 text-sm p-4">Aucune entrée de paie.</p>}
          </div>
        </div>
      )}

      {sub === 'Emploi du temps' && (
        <div className="space-y-6">
          <form onSubmit={addSchedule} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter un créneau</div>
            <div className="grid md:grid-cols-3 gap-3">
              <select value={scheduleForm.teacher_id} onChange={(e) => setScheduleForm({ ...scheduleForm, teacher_id: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required>
                <option value="">Professeur…</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select value={scheduleForm.day_of_week} onChange={(e) => setScheduleForm({ ...scheduleForm, day_of_week: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <div className="flex gap-2">
                <input placeholder="Début" type="time" value={scheduleForm.start_time} onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 flex-1" required />
                <input placeholder="Fin" type="time" value={scheduleForm.end_time} onChange={(e) => setScheduleForm({ ...scheduleForm, end_time: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 flex-1" required />
              </div>
              {!customSubjectMode ? (
                <select
                  value={subjects.includes(scheduleForm.subject) ? scheduleForm.subject : ''}
                  onChange={(e) => {
                    if (e.target.value === '__other__') { setCustomSubjectMode(true); setScheduleForm({ ...scheduleForm, subject: '' }); }
                    else setScheduleForm({ ...scheduleForm, subject: e.target.value });
                  }}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                >
                  <option value="">Matière…</option>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                  <option value="__other__">Autre…</option>
                </select>
              ) : (
                <div className="flex gap-1">
                  <input
                    placeholder="Nouvelle matière"
                    value={scheduleForm.subject}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, subject: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 flex-1 min-w-0"
                    autoFocus
                  />
                  <button type="button" onClick={() => { setCustomSubjectMode(false); setScheduleForm({ ...scheduleForm, subject: '' }); }} className="text-slate-400 hover:text-slate-600 px-1" title="Choisir dans la liste">&times;</button>
                </div>
              )}
              {!customClassMode ? (
                <select
                  value={classNames.includes(scheduleForm.class_name) ? scheduleForm.class_name : ''}
                  onChange={(e) => {
                    if (e.target.value === '__other__') { setCustomClassMode(true); setScheduleForm({ ...scheduleForm, class_name: '' }); }
                    else setScheduleForm({ ...scheduleForm, class_name: e.target.value });
                  }}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                >
                  <option value="">Classe…</option>
                  {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="__other__">Autre…</option>
                </select>
              ) : (
                <div className="flex gap-1">
                  <input
                    placeholder="Nouvelle classe"
                    value={scheduleForm.class_name}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, class_name: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 flex-1 min-w-0"
                    autoFocus
                  />
                  <button type="button" onClick={() => { setCustomClassMode(false); setScheduleForm({ ...scheduleForm, class_name: '' }); }} className="text-slate-400 hover:text-slate-600 px-1" title="Choisir dans la liste">&times;</button>
                </div>
              )}
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {schedule.map((s) => (
              <div key={s.id} className="p-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-navy">{s.teacher_name} <span className="text-xs text-brand">· {s.day_of_week}</span></div>
                  <div className="text-xs text-slate-500">{s.start_time} – {s.end_time} {s.subject && `· ${s.subject}`} {s.class_name && `· ${s.class_name}`}</div>
                </div>
                <button onClick={() => removeSchedule(s.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
              </div>
            ))}
            {schedule.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun créneau planifié.</p>}
          </div>
        </div>
      )}

      {sub === 'Écolage élèves' && (
        <div className="space-y-6">
          <form onSubmit={addTuition} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter une échéance d'écolage</div>
            <div className="grid md:grid-cols-4 gap-3">
              <StudentSearchSelect
                students={students}
                value={tuitionForm.student_id}
                onChange={(id) => setTuitionForm({ ...tuitionForm, student_id: id })}
              />
              <select value={tuitionForm.period} onChange={(e) => setTuitionForm({ ...tuitionForm, period: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                <option value="">Période (mois)…</option>
                {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <input placeholder="Montant dû (Ar)" type="number" value={tuitionForm.amount_due} onChange={(e) => setTuitionForm({ ...tuitionForm, amount_due: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Date limite" type="date" value={tuitionForm.due_date} onChange={(e) => setTuitionForm({ ...tuitionForm, due_date: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {tuition.map((t) => (
              <div key={t.id} className="p-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-navy">{t.student_name} <span className="text-xs text-slate-400">· {t.period}</span></div>
                  <div className="text-xs text-slate-500">{fmt(t.amount_paid)} / {fmt(t.amount_due)} Ar {t.due_date && `· échéance ${t.due_date}`}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full ${tuitionStatusColor[t.status]}`}>{tuitionStatusLabel[t.status]}</span>
                  <button onClick={() => recordPayment(t)} className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">Encaisser</button>
                  <button onClick={() => removeTuition(t.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
                </div>
              </div>
            ))}
            {tuition.length === 0 && <p className="text-slate-400 text-sm p-4">Aucune échéance d'écolage enregistrée.</p>}
          </div>
        </div>
      )}

      {sub === 'Autres charges' && (
        <div className="space-y-6">
          <form onSubmit={addExpense} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter une charge</div>
            <div className="grid md:grid-cols-4 gap-3">
              <select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                <option value="loyer">Loyer</option>
                <option value="fournitures">Fournitures</option>
                <option value="electricite">Électricité / eau</option>
                <option value="entretien">Entretien</option>
                <option value="autre">Autre</option>
              </select>
              <input placeholder="Libellé" value={expenseForm.label} onChange={(e) => setExpenseForm({ ...expenseForm, label: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Montant (Ar)" type="number" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Date" type="date" value={expenseForm.spent_at} onChange={(e) => setExpenseForm({ ...expenseForm, spent_at: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {expenses.map((e) => (
              <div key={e.id} className="p-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-navy">{e.label} <span className="text-xs text-slate-400">· {e.category}</span></div>
                  <div className="text-xs text-slate-500">{e.spent_at}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{fmt(e.amount)} Ar</span>
                  <button onClick={() => removeExpense(e.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
                </div>
              </div>
            ))}
            {expenses.length === 0 && <p className="text-slate-400 text-sm p-4">Aucune autre charge enregistrée.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function FinStat({ label, value, positive, negative }) {
  const color = positive ? 'text-green-700' : negative ? 'text-red-600' : 'text-navy';
  return (
    <div className="card p-4">
      <div className={`text-xl font-extrabold ${color}`}>{fmt(value)} Ar</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}
