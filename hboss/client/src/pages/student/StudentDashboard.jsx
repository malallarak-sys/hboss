import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../lib/api';
import { useAuth } from '../../lib/AuthContext.jsx';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [children, setChildren] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [linkEmail, setLinkEmail] = useState('');

  useEffect(() => {
    if (user.role === 'parent') {
      api.get('/student/children').then((r) => {
        setChildren(r.data);
        if (r.data.length) setActiveId(r.data[0].id);
      });
    } else {
      setActiveId('self');
    }
  }, [user.role]);

  async function linkChild(e) {
    e.preventDefault();
    try {
      await api.post('/student/children/link', { email: linkEmail });
      setLinkEmail('');
      const r = await api.get('/student/children');
      setChildren(r.data);
    } catch (err) { alert(err.response?.data?.error || 'Erreur'); }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-navy">
        {user.role === 'parent' ? 'Espace Parent' : 'Espace Élève'}
      </h1>

      {user.role === 'parent' && (
        <div className="mt-5">
          <div className="flex gap-2 flex-wrap items-center">
            {children.map((c) => (
              <button key={c.id} onClick={() => setActiveId(c.id)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border ${activeId === c.id ? 'bg-brand text-white border-brand' : 'border-slate-300 text-slate-600'}`}>
                {c.name}
              </button>
            ))}
            <form onSubmit={linkChild} className="flex gap-2 ml-2">
              <input placeholder="Email de l'enfant à rattacher" value={linkEmail} onChange={(e) => setLinkEmail(e.target.value)}
                className="border border-slate-300 rounded-lg px-2 py-1 text-sm" />
              <button className="text-xs px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300">Rattacher</button>
            </form>
          </div>
          {children.length === 0 && <p className="text-slate-400 text-sm mt-3">Aucun enfant rattaché pour le moment.</p>}
        </div>
      )}

      {activeId && (
        <ChildSpace
          studentId={user.role === 'parent' ? activeId : null}
          isSelf={user.role === 'student'}
          childInfo={children.find((c) => c.id === activeId)}
        />
      )}
    </div>
  );
}

const ORDER_STATUS_LABELS = { pending: 'En attente', paid: 'Confirmé', cancelled: 'Annulé' };
const ORDER_STATUS_COLORS = { pending: 'bg-sun/20 text-navy', paid: 'bg-green-50 text-green-700', cancelled: 'bg-slate-100 text-slate-500' };

function ChildSpace({ studentId, isSelf, childInfo }) {
  const [courses, setCourses] = useState([]);
  const [results, setResults] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [orders, setOrders] = useState([]);
  const [supportsByCourse, setSupportsByCourse] = useState({});
  const [expanded, setExpanded] = useState(null);
  const [selfId, setSelfId] = useState(null);

  useEffect(() => {
    async function load() {
      let sid = studentId;
      if (isSelf) {
        // resolve own student id via /student/children not applicable; use a lightweight endpoint via /auth/me + a dedicated call
        const r = await api.get('/student/me-id').catch(() => null);
        sid = r?.data?.id || null;
      }
      setSelfId(sid);
      if (!sid) return;
      api.get(`/student/${sid}/courses`).then((r) => setCourses(r.data));
      api.get(`/student/${sid}/results`).then((r) => setResults(r.data));
      api.get(`/student/${sid}/announcements`).then((r) => setAnnouncements(r.data));
      api.get(`/student/${sid}/orders`).then((r) => setOrders(r.data));
    }
    load();
  }, [studentId, isSelf]);

  async function toggleCourse(courseId) {
    if (expanded === courseId) { setExpanded(null); return; }
    setExpanded(courseId);
    if (!supportsByCourse[courseId]) {
      const r = await api.get(`/student/courses/${courseId}/supports`);
      setSupportsByCourse((s) => ({ ...s, [courseId]: r.data }));
    }
  }

  const avg = results.length ? (results.reduce((a, r) => a + (r.grade * 20 / r.max_grade), 0) / results.length).toFixed(1) : null;
  const isRecent = (createdAt) => createdAt && (Date.now() - new Date(createdAt).getTime()) < 3 * 24 * 3600 * 1000;

  return (
    <div className="mt-6 space-y-6">
      {announcements.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xl">📢</span>
            <h2 className="font-bold text-navy text-lg">Annonces de l'établissement</h2>
            {announcements.some((a) => isRecent(a.created_at)) && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand text-white animate-pulse">NOUVEAU</span>
            )}
          </div>
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className={`card p-5 border-l-4 ${isRecent(a.created_at) ? 'border-l-brand shadow-md' : 'border-l-navy-light'}`}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="font-bold text-navy text-base">{a.title}</div>
                  <div className="flex items-center gap-2">
                    {isRecent(a.created_at) && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-light text-brand-dark">NOUVEAU</span>
                    )}
                    <span className="text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString('fr-FR')}</span>
                  </div>
                </div>
                <div className="rich-content text-sm text-slate-600 mt-2" dangerouslySetInnerHTML={{ __html: a.body }} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h2 className="font-bold text-navy mb-3">Mes cours</h2>
          <div className="space-y-3">
            {courses.map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleCourse(c.id)}>
                  <div>
                    <div className="font-semibold text-navy">{c.title}</div>
                    <div className="text-xs text-slate-500">{c.subject} · {c.teacher_name} {c.establishment_name ? `· ${c.establishment_name}` : '· Cours particulier'}</div>
                  </div>
                  <span className="text-slate-400 text-sm">{expanded === c.id ? '▲' : '▼'}</span>
                </div>
                {expanded === c.id && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <div className="text-xs font-semibold text-slate-500 mb-2">Supports</div>
                    <ul className="text-sm space-y-1">
                      {(supportsByCourse[c.id] || []).map((s) => (
                        <li key={s.id}><a href={s.file_path || s.link_url} target="_blank" rel="noreferrer" className="text-brand hover:underline">{s.title}</a></li>
                      ))}
                      {(supportsByCourse[c.id] || []).length === 0 && <li className="text-slate-400 text-xs">Aucun support.</li>}
                    </ul>
                  </div>
                )}
              </div>
            ))}
            {courses.length === 0 && <p className="text-slate-400 text-sm">Aucun cours pour le moment.</p>}
          </div>
        </div>

        {orders.filter((o) => o.status !== 'paid').length > 0 && (
          <div>
            <h2 className="font-bold text-navy mb-3">Mes achats de cours</h2>
            <div className="card divide-y divide-slate-100">
              {orders.filter((o) => o.status !== 'paid').map((o) => (
                <div key={o.id} className="p-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-navy">{o.course_title}</div>
                    <div className="text-xs text-slate-500">{o.teacher_name} · {o.amount} Ar</div>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full ${ORDER_STATUS_COLORS[o.status]}`}>{ORDER_STATUS_LABELS[o.status]}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="font-bold text-navy mb-3">Résultats</h2>
          {avg && <div className="text-sm text-slate-500 mb-2">Moyenne générale : <span className="font-semibold text-navy">{avg}/20</span></div>}
          <div className="card divide-y divide-slate-100">
            {results.map((r) => (
              <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                <div>{r.subject} <span className="text-slate-400">({r.period})</span></div>
                <div className="font-semibold">{r.grade}/{r.max_grade}</div>
              </div>
            ))}
            {results.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun résultat.</p>}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <Link to="/professeurs" className="block card p-4 text-center text-brand-dark font-medium hover:bg-brand-light">
          🔎 Trouver un professeur particulier
        </Link>
      </div>
      </div>
    </div>
  );
}
