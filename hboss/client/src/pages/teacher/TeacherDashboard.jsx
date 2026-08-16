import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../lib/api';

const TABS = ['Mes cours', 'Ventes', 'Sessions live', 'Profil'];
const ORDER_STATUS_LABELS = { pending: 'En attente', paid: 'Payé', cancelled: 'Annulé' };
const ORDER_STATUS_COLORS = { pending: 'bg-sun/20 text-navy', paid: 'bg-green-50 text-green-700', cancelled: 'bg-slate-100 text-slate-500' };

function fmtAr(n) {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n || 0));
}

export default function TeacherDashboard() {
  const [tab, setTab] = useState(TABS[0]);
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [me, setMe] = useState(null);
  const [msg, setMsg] = useState('');
  const [courseForm, setCourseForm] = useState({ title: '', subject: '', type: 'private', description: '', level: '', price: '' });
  const [expanded, setExpanded] = useState(null);

  function loadCourses() { api.get('/teacher/courses').then((r) => setCourses(r.data)); }
  function loadSessions() { api.get('/teacher/live-sessions').then((r) => setSessions(r.data)); }
  function loadOrders() { api.get('/teacher/orders').then((r) => setOrders(r.data)); }
  function loadMe() { api.get('/teacher/me').then((r) => setMe(r.data)); }

  useEffect(() => { loadCourses(); loadMe(); }, []);
  useEffect(() => { if (tab === 'Sessions live') loadSessions(); }, [tab]);
  useEffect(() => { if (tab === 'Ventes') loadOrders(); }, [tab]);

  async function confirmOrder(orderId, status) {
    await api.patch(`/teacher/orders/${orderId}`, { status });
    loadOrders(); loadCourses();
  }

  const revenue = orders.filter((o) => o.status === 'paid').reduce((sum, o) => sum + (o.amount || 0), 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending');

  async function createCourse(e) {
    e.preventDefault();
    await api.post('/teacher/courses', courseForm);
    setCourseForm({ title: '', subject: '', type: 'private', description: '', level: '', price: '' });
    loadCourses();
  }
  async function deleteCourse(id) {
    if (!confirm('Supprimer ce cours ?')) return;
    await api.delete(`/teacher/courses/${id}`);
    loadCourses();
  }
  async function updateMe(e) {
    e.preventDefault();
    await api.patch('/teacher/me', me);
    setMsg('Profil mis à jour.');
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-navy">Espace Professeur</h1>
      <div className="flex gap-2 mt-5 border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === t ? 'border-brand text-brand-dark' : 'border-transparent text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Mes cours' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={createCourse} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Créer un cours</div>
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Titre" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Matière" value={courseForm.subject} onChange={(e) => setCourseForm({ ...courseForm, subject: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <select value={courseForm.type} onChange={(e) => setCourseForm({ ...courseForm, type: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                <option value="private">Cours particulier</option>
                <option value="establishment">Cours d'établissement</option>
              </select>
              {courseForm.type === 'establishment' && (
                <select value={courseForm.establishment_id || ''} onChange={(e) => setCourseForm({ ...courseForm, establishment_id: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  <option value="">Établissement…</option>
                  {me?.establishments?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              )}
              <input placeholder="Niveau" value={courseForm.level} onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              {courseForm.type === 'private' && (
                <input placeholder="Tarif (Ar/heure)" type="number" value={courseForm.price} onChange={(e) => setCourseForm({ ...courseForm, price: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              )}
              <textarea placeholder="Description" value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 md:col-span-2" rows={2} />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Créer le cours</button>
          </form>

          <div className="space-y-3">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} expanded={expanded === c.id}
                onToggle={() => setExpanded(expanded === c.id ? null : c.id)}
                onDelete={() => deleteCourse(c.id)} onChanged={loadCourses} />
            ))}
            {courses.length === 0 && <p className="text-slate-400 text-sm">Aucun cours créé pour le moment.</p>}
          </div>
        </div>
      )}

      {tab === 'Ventes' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="card p-4">
              <div className="text-2xl font-extrabold text-green-700">{fmtAr(revenue)} Ar</div>
              <div className="text-xs text-slate-500 mt-1">Revenu encaissé</div>
            </div>
            <div className="card p-4">
              <div className="text-2xl font-extrabold text-navy">{pendingOrders.length}</div>
              <div className="text-xs text-slate-500 mt-1">Demandes en attente</div>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            H-BOSS n'encaisse pas de paiement en ligne pour l'instant : quand un élève achète un cours particulier payant,
            une demande apparaît ici. Confirme-la une fois le paiement reçu (mobile money, espèces, virement…) pour donner
            l'accès au cours.
          </p>
          <div className="card divide-y divide-slate-100">
            {orders.map((o) => (
              <div key={o.id} className="p-3 flex items-center justify-between flex-wrap gap-2 text-sm">
                <div>
                  <div className="font-medium text-navy">{o.student_name} <span className="text-xs text-slate-400">· {o.course_title}</span></div>
                  <div className="text-xs text-slate-500">{o.student_email} · {new Date(o.created_at).toLocaleDateString('fr-FR')}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{fmtAr(o.amount)} Ar</span>
                  <span className={`text-xs px-2.5 py-1 rounded-full ${ORDER_STATUS_COLORS[o.status]}`}>{ORDER_STATUS_LABELS[o.status]}</span>
                  {o.status === 'pending' && (
                    <>
                      <button onClick={() => confirmOrder(o.id, 'paid')} className="text-xs px-2.5 py-1 rounded-lg bg-green-600 text-white hover:bg-green-700">Confirmer le paiement</button>
                      <button onClick={() => confirmOrder(o.id, 'cancelled')} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Annuler</button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {orders.length === 0 && <p className="text-slate-400 text-sm p-4">Aucune vente pour le moment.</p>}
          </div>
        </div>
      )}

      {tab === 'Sessions live' && (
        <div className="mt-6 space-y-3">
          {sessions.map((s) => (
            <div key={s.id} className="card p-4 flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-semibold text-navy">{s.title}</div>
                <div className="text-xs text-slate-500">{s.course_title} · Code : <span className="font-mono">{s.room_code}</span></div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === 'live' ? 'bg-green-100 text-green-700' : s.status === 'ended' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700'}`}>{s.status}</span>
                <Link to={`/live/${s.room_code}`} className="text-xs px-3 py-1.5 rounded-lg bg-brand text-white hover:bg-brand-dark">Rejoindre</Link>
              </div>
            </div>
          ))}
          {sessions.length === 0 && <p className="text-slate-400 text-sm">Aucune session live planifiée. Crée-en une depuis un cours dans l'onglet "Mes cours".</p>}
        </div>
      )}

      {tab === 'Profil' && me && (
        <form onSubmit={updateMe} className="mt-6 card p-4 max-w-2xl space-y-3">
          {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2">{msg}</div>}
          <div className="font-semibold text-slate-700">Profil professionnel</div>
          <textarea placeholder="Description de votre parcours" value={me.bio || ''} onChange={(e) => setMe({ ...me, bio: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" rows={4} />
          <input placeholder="Matières enseignées (séparées par des virgules)" value={me.subjects || ''} onChange={(e) => setMe({ ...me, subjects: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" />
          <input placeholder="Diplômes" value={me.diploma || ''} onChange={(e) => setMe({ ...me, diploma: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" />
          <input placeholder="Tarif horaire (Ar)" type="number" value={me.hourly_rate || ''} onChange={(e) => setMe({ ...me, hourly_rate: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={!!me.independent} onChange={(e) => setMe({ ...me, independent: e.target.checked ? 1 : 0 })} />
            Proposer mes cours en tant que professeur indépendant (visible dans l'annuaire public)
          </label>
          <button className="px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Enregistrer</button>
        </form>
      )}
    </div>
  );
}

function CourseCard({ course, expanded, onToggle, onDelete, onChanged }) {
  const [students, setStudents] = useState([]);
  const [supports, setSupports] = useState([]);
  const [studentEmail, setStudentEmail] = useState('');
  const [supportTitle, setSupportTitle] = useState('');
  const [supportLink, setSupportLink] = useState('');
  const [file, setFile] = useState(null);
  const [liveTitle, setLiveTitle] = useState('');
  const [lastSession, setLastSession] = useState(null);

  useEffect(() => {
    if (expanded) {
      api.get(`/teacher/courses/${course.id}/students`).then((r) => setStudents(r.data));
      api.get(`/teacher/courses/${course.id}/supports`).then((r) => setSupports(r.data));
    }
  }, [expanded, course.id]);

  async function addStudent(e) {
    e.preventDefault();
    try {
      await api.post(`/teacher/courses/${course.id}/students`, { email: studentEmail });
      setStudentEmail('');
      api.get(`/teacher/courses/${course.id}/students`).then((r) => setStudents(r.data));
      onChanged();
    } catch (err) { alert(err.response?.data?.error || 'Erreur'); }
  }

  async function addSupport(e) {
    e.preventDefault();
    const form = new FormData();
    form.append('title', supportTitle);
    if (supportLink) form.append('link_url', supportLink);
    if (file) form.append('file', file);
    await api.post(`/teacher/courses/${course.id}/supports`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
    setSupportTitle(''); setSupportLink(''); setFile(null);
    api.get(`/teacher/courses/${course.id}/supports`).then((r) => setSupports(r.data));
  }

  async function createLive(e) {
    e.preventDefault();
    const { data } = await api.post(`/teacher/courses/${course.id}/live`, { title: liveTitle || course.title });
    setLastSession(data);
    setLiveTitle('');
  }

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between cursor-pointer" onClick={onToggle}>
        <div>
          <div className="font-semibold text-navy">{course.title}</div>
          <div className="text-xs text-slate-500">
            {course.subject} · {course.type === 'establishment' ? (course.establishment_name || 'Établissement') : 'Cours particulier'} · {course.enrolled_count} élève(s)
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="text-xs px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Supprimer</button>
          <span className="text-slate-400 text-sm">{expanded ? '▲' : '▼'}</span>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 grid md:grid-cols-3 gap-5 border-t border-slate-100 pt-4">
          <div>
            <div className="text-sm font-semibold text-slate-600 mb-2">Élèves inscrits</div>
            <form onSubmit={addStudent} className="flex gap-2 mb-2">
              <input placeholder="Email élève" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm flex-1" />
              <button className="text-xs px-2 py-1 rounded-lg bg-brand text-white">+</button>
            </form>
            <ul className="text-sm space-y-1">
              {students.map((s) => <li key={s.id} className="text-slate-600">{s.name}</li>)}
              {students.length === 0 && <li className="text-slate-400 text-xs">Aucun élève.</li>}
            </ul>
          </div>

          <div>
            <div className="text-sm font-semibold text-slate-600 mb-2">Supports pédagogiques</div>
            <form onSubmit={addSupport} className="space-y-2 mb-2">
              <input placeholder="Titre du support" value={supportTitle} onChange={(e) => setSupportTitle(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" required />
              <input type="file" onChange={(e) => setFile(e.target.files[0])} className="text-xs w-full" />
              <input placeholder="ou lien URL" value={supportLink} onChange={(e) => setSupportLink(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" />
              <button className="text-xs px-2 py-1 rounded-lg bg-brand text-white">Ajouter</button>
            </form>
            <ul className="text-sm space-y-1">
              {supports.map((s) => (
                <li key={s.id}>
                  <a href={s.file_path || s.link_url} target="_blank" rel="noreferrer" className="text-brand hover:underline">{s.title}</a>
                </li>
              ))}
              {supports.length === 0 && <li className="text-slate-400 text-xs">Aucun support.</li>}
            </ul>
          </div>

          <div>
            <div className="text-sm font-semibold text-slate-600 mb-2">Lancer un live</div>
            <form onSubmit={createLive} className="space-y-2">
              <input placeholder="Titre de la session" value={liveTitle} onChange={(e) => setLiveTitle(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" />
              <button className="text-xs px-2 py-1 rounded-lg bg-brand text-white">Créer la session</button>
            </form>
            {lastSession && (
              <a href={`/live/${lastSession.room_code}`} target="_blank" rel="noreferrer" className="block mt-2 text-xs text-white bg-green-600 hover:bg-green-700 rounded-lg px-2 py-1.5 text-center">
                Rejoindre le live ({lastSession.room_code})
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
