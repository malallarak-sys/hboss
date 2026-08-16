import { useEffect, useState } from 'react';
import api from '../../lib/api';
import StudentProfileModal from '../../components/StudentProfileModal';
import Accounting from './Accounting';

const TABS = ['Performance', 'Personnel', 'Élèves', 'Résultats', 'Comptabilité', 'Annonces', 'Profil public'];

export default function EstablishmentDashboard() {
  const [tab, setTab] = useState(TABS[0]);
  const [dashboard, setDashboard] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [openStudentId, setOpenStudentId] = useState(null);
  const [results, setResults] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [me, setMe] = useState(null);
  const [msg, setMsg] = useState('');

  const [teacherForm, setTeacherForm] = useState({ email: '', name: '', password: '', subject: '' });
  const [studentForm, setStudentForm] = useState({ email: '', name: '', password: '', level: '', class_name: '' });
  const [resultForm, setResultForm] = useState({ student_id: '', subject: '', grade: '', period: '' });
  const [annForm, setAnnForm] = useState({ title: '', body: '' });

  function loadDashboard() { api.get('/establishment/dashboard').then((r) => setDashboard(r.data)); }
  function loadTeachers() { api.get('/establishment/teachers').then((r) => setTeachers(r.data)); }
  function loadStudents() { api.get('/establishment/students').then((r) => setStudents(r.data)); }
  function loadResults() { api.get('/establishment/results').then((r) => setResults(r.data)); }
  function loadAnnouncements() { api.get('/establishment/announcements').then((r) => setAnnouncements(r.data)); }
  function loadMe() { api.get('/establishment/me').then((r) => setMe(r.data)); }

  useEffect(() => { loadDashboard(); loadTeachers(); loadStudents(); loadMe(); }, []);
  useEffect(() => {
    if (tab === 'Résultats') loadResults();
    if (tab === 'Annonces') loadAnnouncements();
  }, [tab]);

  async function addTeacher(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/teachers', teacherForm);
      setTeacherForm({ email: '', name: '', password: '', subject: '' });
      loadTeachers(); loadDashboard();
      setMsg('Professeur ajouté.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeTeacher(id) { await api.delete(`/establishment/teachers/${id}`); loadTeachers(); loadDashboard(); }

  async function addStudent(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/students', studentForm);
      setStudentForm({ email: '', name: '', password: '', level: '', class_name: '' });
      loadStudents(); loadDashboard();
      setMsg('Élève ajouté.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeStudent(id) { await api.delete(`/establishment/students/${id}`); loadStudents(); loadDashboard(); }

  async function addResult(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/results', resultForm);
      setResultForm({ student_id: '', subject: '', grade: '', period: '' });
      loadResults(); loadDashboard();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function addAnnouncement(e) {
    e.preventDefault();
    await api.post('/establishment/announcements', annForm);
    setAnnForm({ title: '', body: '' });
    loadAnnouncements();
  }

  async function updateProfile(e) {
    e.preventDefault();
    await api.patch('/establishment/me', me);
    setMsg('Profil mis à jour.');
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-navy">Espace Établissement</h1>
      <div className="flex gap-2 mt-5 border-b border-slate-200 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === t ? 'border-brand text-brand-dark' : 'border-transparent text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>
      {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2 mt-4">{msg}</div>}

      {tab === 'Performance' && dashboard && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Élèves" value={dashboard.studentCount} />
            <Stat label="Professeurs" value={dashboard.teacherCount} />
            <Stat label="Cours" value={dashboard.courseCount} />
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3">Moyenne par matière</div>
              <div className="space-y-2">
                {dashboard.avgBySubject.map((r) => <Bar key={r.subject} label={r.subject} value={r.average} count={r.count} />)}
                {dashboard.avgBySubject.length === 0 && <p className="text-slate-400 text-sm">Aucun résultat saisi.</p>}
              </div>
            </div>
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3">Moyenne par classe</div>
              <div className="space-y-2">
                {dashboard.avgByClass.map((r) => <Bar key={r.class_name} label={r.class_name} value={r.average} count={r.count} />)}
                {dashboard.avgByClass.length === 0 && <p className="text-slate-400 text-sm">Aucun résultat saisi.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'Personnel' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addTeacher} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter / rattacher un professeur</div>
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Email du professeur" value={teacherForm.email} onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Matière enseignée" value={teacherForm.subject} onChange={(e) => setTeacherForm({ ...teacherForm, subject: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Nom (si nouveau compte)" value={teacherForm.name} onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Mot de passe (si nouveau compte)" type="password" value={teacherForm.password} onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {teachers.map((t) => (
              <div key={t.id} className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-medium text-navy text-sm">{t.name} <span className="text-xs text-brand">· {t.teaching_subject}</span></div>
                  <div className="text-xs text-slate-500">{t.email}</div>
                </div>
                <button onClick={() => removeTeacher(t.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Retirer</button>
              </div>
            ))}
            {teachers.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun professeur rattaché.</p>}
          </div>
        </div>
      )}

      {tab === 'Élèves' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addStudent} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Inscrire un élève</div>
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Email de l'élève" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Niveau (ex: Terminale)" value={studentForm.level} onChange={(e) => setStudentForm({ ...studentForm, level: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Classe (ex: Tle S1)" value={studentForm.class_name} onChange={(e) => setStudentForm({ ...studentForm, class_name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Nom (si nouveau compte)" value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Mot de passe (si nouveau compte)" type="password" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Inscrire</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {students.map((s) => (
              <div key={s.id} className="p-3 flex items-center justify-between">
                <div>
                  <button onClick={() => setOpenStudentId(s.id)} className="font-medium text-navy text-sm hover:text-brand-dark hover:underline text-left">
                    {s.name}
                  </button>
                  <span className="text-xs text-brand"> · {s.class_name}</span>
                  <div className="text-xs text-slate-500">{s.email}</div>
                </div>
                <button onClick={() => removeStudent(s.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Retirer</button>
              </div>
            ))}
            {students.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun élève inscrit.</p>}
          </div>
        </div>
      )}

      {openStudentId && (
        <StudentProfileModal
          studentId={openStudentId}
          onClose={() => setOpenStudentId(null)}
          onChanged={() => { loadStudents(); loadDashboard(); }}
        />
      )}

      {tab === 'Résultats' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addResult} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Saisir un résultat</div>
            <div className="grid md:grid-cols-4 gap-3">
              <select value={resultForm.student_id} onChange={(e) => setResultForm({ ...resultForm, student_id: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required>
                <option value="">Élève…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input placeholder="Matière" value={resultForm.subject} onChange={(e) => setResultForm({ ...resultForm, subject: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Note /20" type="number" step="0.5" value={resultForm.grade} onChange={(e) => setResultForm({ ...resultForm, grade: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Période" value={resultForm.period} onChange={(e) => setResultForm({ ...resultForm, period: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Enregistrer</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {results.map((r) => (
              <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                <div>{r.student_name} · {r.subject} <span className="text-slate-400">({r.period})</span></div>
                <div className="font-semibold">{r.grade}/{r.max_grade}</div>
              </div>
            ))}
            {results.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun résultat saisi.</p>}
          </div>
        </div>
      )}

      {tab === 'Comptabilité' && <Accounting teachers={teachers} students={students} />}

      {tab === 'Annonces' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addAnnouncement} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Publier une annonce</div>
            <input placeholder="Titre" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full mb-3" required />
            <textarea placeholder="Message" value={annForm.body} onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" rows={3} />
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Publier</button>
          </form>
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="card p-4">
                <div className="font-semibold text-navy">{a.title}</div>
                <p className="text-sm text-slate-500 mt-1">{a.body}</p>
              </div>
            ))}
            {announcements.length === 0 && <p className="text-slate-400 text-sm">Aucune annonce.</p>}
          </div>
        </div>
      )}

      {tab === 'Profil public' && me && (
        <form onSubmit={updateProfile} className="mt-6 card p-4 max-w-2xl space-y-3">
          <div className="font-semibold text-slate-700">Fiche vitrine (visible sur la page d'accueil)</div>
          <input placeholder="Nom" value={me.name || ''} onChange={(e) => setMe({ ...me, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" />
          <textarea placeholder="Description" value={me.description || ''} onChange={(e) => setMe({ ...me, description: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" rows={3} />
          <div className="grid md:grid-cols-2 gap-3">
            <input placeholder="Ville" value={me.city || ''} onChange={(e) => setMe({ ...me, city: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input placeholder="Adresse" value={me.address || ''} onChange={(e) => setMe({ ...me, address: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input placeholder="Téléphone" value={me.phone || ''} onChange={(e) => setMe({ ...me, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input placeholder="Site web" value={me.website || ''} onChange={(e) => setMe({ ...me, website: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
          </div>
          <div className="text-xs text-slate-400">Statut : {me.status === 'approved' ? 'Validé, visible publiquement' : me.status === 'pending' ? 'En attente de validation par l\'administrateur' : 'Suspendu'}</div>
          <button className="px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Enregistrer</button>
        </form>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-2xl font-extrabold text-navy">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}

function Bar({ label, value, count }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span>{label} <span className="text-slate-400">({count})</span></span>
        <span className="font-semibold text-slate-700">{value}/20</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full bg-brand-light0" style={{ width: `${Math.min(100, (value / 20) * 100)}%` }} />
      </div>
    </div>
  );
}
