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
      <h1 className="text-2xl font-bold text-slate-800">
        {user.role === 'parent' ? 'Espace Parent' : 'Espace Élève'}
      </h1>

      {user.role === 'parent' && (
        <div className="mt-5">
          <div className="flex gap-2 flex-wrap items-center">
            {children.map((c) => (
              <button key={c.id} onClick={() => setActiveId(c.id)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border ${activeId === c.id ? 'bg-violet-600 text-white border-violet-600' : 'border-slate-300 text-slate-600'}`}>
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

function ChildSpace({ studentId, isSelf, childInfo }) {
  const [courses, setCourses] = useState([]);
  const [results, setResults] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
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

  return (
    <div className="mt-6 grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h2 className="font-bold text-slate-800 mb-3">Mes cours</h2>
          <div className="space-y-3">
            {courses.map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleCourse(c.id)}>
                  <div>
                    <div className="font-semibold text-slate-800">{c.title}</div>
                    <div className="text-xs text-slate-500">{c.subject} · {c.teacher_name} {c.establishment_name ? `· ${c.establishment_name}` : '· Cours particulier'}</div>
                  </div>
                  <span className="text-slate-400 text-sm">{expanded === c.id ? '▲' : '▼'}</span>
                </div>
                {expanded === c.id && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <div className="text-xs font-semibold text-slate-500 mb-2">Supports</div>
                    <ul className="text-sm space-y-1">
                      {(supportsByCourse[c.id] || []).map((s) => (
                        <li key={s.id}><a href={s.file_path || s.link_url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">{s.title}</a></li>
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

        <div>
          <h2 className="font-bold text-slate-800 mb-3">Résultats</h2>
          {avg && <div className="text-sm text-slate-500 mb-2">Moyenne générale : <span className="font-semibold text-slate-800">{avg}/20</span></div>}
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
        <div>
          <h2 className="font-bold text-slate-800 mb-3">Annonces de l'établissement</h2>
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="card p-3">
                <div className="font-semibold text-sm text-slate-800">{a.title}</div>
                <p className="text-xs text-slate-500 mt-1">{a.body}</p>
              </div>
            ))}
            {announcements.length === 0 && <p className="text-slate-400 text-sm">Aucune annonce.</p>}
          </div>
        </div>
        <Link to="/professeurs" className="block card p-4 text-center text-violet-700 font-medium hover:bg-violet-50">
          🔎 Trouver un professeur particulier
        </Link>
      </div>
    </div>
  );
}
