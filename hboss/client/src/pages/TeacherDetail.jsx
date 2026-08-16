import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext.jsx';

export default function TeacherDetail() {
  const { id } = useParams();
  const [t, setT] = useState(null);
  const { user } = useAuth();
  const [msg, setMsg] = useState('');

  useEffect(() => { api.get(`/public/teachers/${id}`).then((r) => setT(r.data)); }, [id]);

  async function enroll(courseId) {
    if (!user || user.role !== 'student') { setMsg("Connecte-toi avec un compte élève pour t'inscrire."); return; }
    try {
      const r = await api.post(`/student/courses/${courseId}/enroll`);
      if (r.data.pending) {
        setMsg(r.data.message || 'Demande d\'achat envoyée. Le professeur confirmera après réception du paiement.');
      } else {
        setMsg('Inscription réussie ! Retrouve ce cours dans ton espace élève.');
      }
    } catch (e) {
      setMsg(e.response?.data?.error || 'Erreur lors de l\'inscription');
    }
  }

  if (!t) return <div className="p-10 text-center text-slate-500">Chargement…</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-navy">{t.name}</h1>
        <span className="text-amber-500 font-semibold">★ {t.avg_rating?.toFixed?.(1) ?? '—'} ({t.rating_count || 0} avis)</span>
      </div>
      <div className="text-brand font-medium mt-1">{t.subjects}</div>
      <p className="text-slate-600 mt-4">{t.bio}</p>
      <div className="mt-3 text-sm text-slate-500">
        {t.diploma && <div>🎓 {t.diploma}</div>}
        {t.hourly_rate && <div>💰 {t.hourly_rate} Ar / heure</div>}
      </div>

      {msg && <div className="mt-4 text-sm bg-brand-light text-brand-dark border border-brand-light2 rounded-lg px-3 py-2">{msg}</div>}

      <h2 className="text-xl font-bold text-navy mt-10 mb-3">Cours particuliers proposés</h2>
      <div className="grid md:grid-cols-2 gap-3">
        {t.courses?.map((c) => (
          <div key={c.id} className="card p-4">
            <div className="font-semibold text-navy">{c.title}</div>
            <div className="text-sm text-brand">{c.subject} · {c.level}</div>
            <p className="text-sm text-slate-500 mt-1">{c.description}</p>
            <div className="flex items-center justify-between mt-3">
              {c.price ? <div className="text-sm font-semibold">{c.price} Ar</div> : <div className="text-sm font-semibold text-green-700">Gratuit</div>}
              <button onClick={() => enroll(c.id)} className="text-sm px-3 py-1.5 rounded-lg bg-brand text-white hover:bg-brand-dark">
                {c.price ? 'Acheter' : "S'inscrire"}
              </button>
            </div>
          </div>
        ))}
        {(!t.courses || t.courses.length === 0) && <p className="text-slate-400 text-sm">Aucun cours publié pour le moment.</p>}
      </div>

      <h2 className="text-xl font-bold text-navy mt-10 mb-3">Avis</h2>
      <div className="space-y-3">
        {t.reviews?.map((r) => (
          <div key={r.id} className="card p-4">
            <div className="text-amber-500 text-sm">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
            <p className="text-sm text-slate-600 mt-1">{r.comment}</p>
            <div className="text-xs text-slate-400 mt-1">— {r.author_name}</div>
          </div>
        ))}
        {(!t.reviews || t.reviews.length === 0) && <p className="text-slate-400 text-sm">Aucun avis pour le moment.</p>}
      </div>
    </div>
  );
}
