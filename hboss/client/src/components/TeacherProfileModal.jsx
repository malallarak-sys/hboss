import { useEffect, useState } from 'react';
import api from '../lib/api';

const TABS = ['Informations générales', 'Information scolaire'];

export default function TeacherProfileModal({ teacherId, onClose, onChanged }) {
  const [tab, setTab] = useState(TABS[0]);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');

  const [editingGeneral, setEditingGeneral] = useState(false);
  const [generalForm, setGeneralForm] = useState({ name: '', phone: '', address: '', city: '' });

  const [editingSchool, setEditingSchool] = useState(false);
  const [schoolForm, setSchoolForm] = useState({ teaching_subject: '' });

  function load() {
    api.get(`/establishment/teachers/${teacherId}`).then((r) => {
      setData(r.data);
      setGeneralForm({ name: r.data.name || '', phone: r.data.phone || '', address: r.data.address || '', city: r.data.city || '' });
      setSchoolForm({ teaching_subject: r.data.teaching_subject || '' });
    });
  }

  useEffect(() => { load(); }, [teacherId]);

  async function saveGeneral(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/teachers/${teacherId}`, generalForm);
      setEditingGeneral(false); load(); onChanged?.();
      setMsg('Informations mises à jour.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function saveSchool(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/teachers/${teacherId}`, schoolForm);
      setEditingSchool(false); load(); onChanged?.();
      setMsg('Informations mises à jour.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center bg-navy-dark/60 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-3xl my-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-navy">Fiche professeur</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">&times;</button>
        </div>

        {!data ? (
          <div className="p-8 text-center text-slate-400 text-sm">Chargement…</div>
        ) : (
          <div className="p-6 space-y-6">
            {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2">{msg}</div>}

            {/* Header: photo + identity */}
            <div className="flex items-start gap-5">
              <div className="shrink-0">
                {data.avatar_url ? (
                  <img src={data.avatar_url} alt={data.name} className="w-20 h-20 rounded-full object-cover border border-slate-200" />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-navy-light/20 text-navy flex items-center justify-center text-2xl font-bold">
                    {(data.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1">
                <div className="text-xl font-bold text-navy">{data.name}</div>
                <div className="text-sm text-slate-500">{data.email}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {data.teaching_subject && <span className="px-2 py-1 rounded-full bg-brand-light text-brand-dark">{data.teaching_subject}</span>}
                  {data.phone && <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-600">{data.phone}</span>}
                </div>
              </div>
            </div>

            {/* Onglets */}
            <div className="flex gap-2 border-b border-slate-200">
              {TABS.map((t) => (
                <button key={t} onClick={() => setTab(t)}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === t ? 'border-brand text-brand-dark' : 'border-transparent text-slate-500'}`}>
                  {t}
                </button>
              ))}
            </div>

            {tab === 'Informations générales' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="font-semibold text-slate-700 text-sm">Professeur</div>
                  {!editingGeneral && (
                    <button onClick={() => setEditingGeneral(true)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                      Modifier
                    </button>
                  )}
                </div>
                {!editingGeneral ? (
                  <div className="card p-4 grid sm:grid-cols-2 gap-3 text-sm">
                    <Field label="Nom complet" value={data.name} />
                    <Field label="Contact" value={data.phone || data.email} />
                    <Field label="Adresse" value={data.address} />
                    <Field label="Localisation" value={data.city} />
                  </div>
                ) : (
                  <form onSubmit={saveGeneral} className="card p-4 grid sm:grid-cols-2 gap-2">
                    <input placeholder="Nom complet" value={generalForm.name} onChange={(e) => setGeneralForm({ ...generalForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Contact (téléphone)" value={generalForm.phone} onChange={(e) => setGeneralForm({ ...generalForm, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Adresse" value={generalForm.address} onChange={(e) => setGeneralForm({ ...generalForm, address: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Localisation (ville)" value={generalForm.city} onChange={(e) => setGeneralForm({ ...generalForm, city: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <div className="sm:col-span-2 flex gap-2 pt-1">
                      <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                      <button type="button" onClick={() => setEditingGeneral(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {tab === 'Information scolaire' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-semibold text-slate-700 text-sm">Matière enseignée</div>
                    {!editingSchool && (
                      <button onClick={() => setEditingSchool(true)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                        Modifier
                      </button>
                    )}
                  </div>
                  {!editingSchool ? (
                    <div className="card p-4 text-sm">
                      <Field label="Matière" value={data.teaching_subject} />
                    </div>
                  ) : (
                    <form onSubmit={saveSchool} className="card p-4 flex gap-2 items-end">
                      <input placeholder="Matière" value={schoolForm.teaching_subject} onChange={(e) => setSchoolForm({ ...schoolForm, teaching_subject: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm flex-1" />
                      <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                      <button type="button" onClick={() => setEditingSchool(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                    </form>
                  )}
                </div>

                <div>
                  <div className="font-semibold text-slate-700 text-sm mb-2">Classes gérées</div>
                  <div className="flex flex-wrap gap-2">
                    {data.classes?.map((c) => (
                      <span key={c} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{c}</span>
                    ))}
                    {(!data.classes || data.classes.length === 0) && <p className="text-slate-400 text-sm">Aucune classe rattachée pour l'instant.</p>}
                  </div>
                </div>

                {data.courses?.length > 0 && (
                  <div>
                    <div className="font-semibold text-slate-700 text-sm mb-2">Cours</div>
                    <div className="flex flex-wrap gap-2">
                      {data.courses.map((c) => (
                        <span key={c.id} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{c.title} · {c.enrolled_count} élève(s)</span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="font-semibold text-slate-700 text-sm mb-2">Résultats des élèves</div>
                  <div className="card divide-y divide-slate-100">
                    {data.results?.map((r) => (
                      <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                        <div>{r.student_name} · {r.subject} <span className="text-slate-400">({r.course_title})</span></div>
                        <div className="font-semibold text-navy">{r.grade}/{r.max_grade}</div>
                      </div>
                    ))}
                    {(!data.results || data.results.length === 0) && (
                      <p className="text-slate-400 text-sm p-4">Aucun résultat lié aux cours de ce professeur pour l'instant.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-navy">{value || <span className="text-slate-300">—</span>}</div>
    </div>
  );
}
