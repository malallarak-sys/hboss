import { useEffect, useRef, useState } from 'react';
import api from '../lib/api';

export default function StudentProfileModal({ studentId, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', level: '', class_name: '' });
  const [docTitle, setDocTitle] = useState('');
  const photoInputRef = useRef(null);
  const docFileRef = useRef(null);

  function load() {
    api.get(`/establishment/students/${studentId}`).then((r) => {
      setData(r.data);
      setForm({ name: r.data.name || '', phone: r.data.phone || '', level: r.data.level || '', class_name: r.data.class_name || '' });
    });
  }

  useEffect(() => { load(); }, [studentId]);

  async function saveInfo(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/students/${studentId}`, form);
      setEditing(false); load(); onChanged?.();
      setMsg('Informations mises à jour.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function uploadPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setMsg('');
    try {
      await api.post(`/establishment/students/${studentId}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      load();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur lors de l\'envoi de la photo'); }
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  async function uploadDocument(e) {
    e.preventDefault();
    const file = docFileRef.current?.files?.[0];
    if (!file) { setMsg('Choisis un fichier à joindre.'); return; }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', docTitle || file.name);
    setMsg('');
    try {
      await api.post(`/establishment/students/${studentId}/documents`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setDocTitle('');
      if (docFileRef.current) docFileRef.current.value = '';
      load();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur lors de l\'envoi du document'); }
  }

  async function removeDocument(docId) {
    await api.delete(`/establishment/students/documents/${docId}`);
    load();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center bg-navy-dark/60 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-3xl my-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-navy">Fiche élève</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">&times;</button>
        </div>

        {!data ? (
          <div className="p-8 text-center text-slate-400 text-sm">Chargement…</div>
        ) : (
          <div className="p-6 space-y-6">
            {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2">{msg}</div>}

            {/* Header: photo + identity */}
            <div className="flex items-start gap-5">
              <div className="relative shrink-0">
                {data.avatar_url ? (
                  <img src={data.avatar_url} alt={data.name} className="w-20 h-20 rounded-full object-cover border border-slate-200" />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-brand-light2 text-brand-dark flex items-center justify-center text-2xl font-bold">
                    {(data.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => photoInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-navy text-white text-xs flex items-center justify-center shadow hover:bg-navy-light"
                  title="Changer la photo"
                >
                  ✎
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={uploadPhoto} />
              </div>

              <div className="flex-1">
                {!editing ? (
                  <>
                    <div className="text-xl font-bold text-navy">{data.name}</div>
                    <div className="text-sm text-slate-500">{data.email}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {data.level && <span className="px-2 py-1 rounded-full bg-brand-light text-brand-dark">{data.level}</span>}
                      {data.class_name && <span className="px-2 py-1 rounded-full bg-navy-light/10 text-navy">{data.class_name}</span>}
                      {data.phone && <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-600">{data.phone}</span>}
                    </div>
                    <button onClick={() => setEditing(true)} className="mt-3 text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                      Modifier les informations
                    </button>
                  </>
                ) : (
                  <form onSubmit={saveInfo} className="grid md:grid-cols-2 gap-2">
                    <input placeholder="Nom complet" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Téléphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Niveau (ex: Terminale)" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <input placeholder="Classe (ex: Tle S1)" value={form.class_name} onChange={(e) => setForm({ ...form, class_name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                    <div className="flex gap-2 md:col-span-2">
                      <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                      <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Cours inscrits */}
            {data.courses?.length > 0 && (
              <div>
                <div className="font-semibold text-slate-700 text-sm mb-2">Cours inscrits</div>
                <div className="flex flex-wrap gap-2">
                  {data.courses.map((c) => (
                    <span key={c.id} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{c.title} · {c.teacher_name}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Écolage */}
            {data.tuition?.length > 0 && (
              <div>
                <div className="font-semibold text-slate-700 text-sm mb-2">Écolage</div>
                <div className="card divide-y divide-slate-100">
                  {data.tuition.map((t) => {
                    const label = t.status === 'paid' ? 'Payé' : t.status === 'partial' ? 'Partiel' : 'Impayé';
                    const color = t.status === 'paid' ? 'bg-green-50 text-green-700' : t.status === 'partial' ? 'bg-sun/20 text-navy' : 'bg-red-50 text-red-600';
                    return (
                      <div key={t.id} className="p-3 flex items-center justify-between text-sm">
                        <div>
                          <div className="text-navy">{t.period}</div>
                          <div className="text-xs text-slate-500">{t.amount_paid}/{t.amount_due} Ar {t.due_date && `· échéance ${t.due_date}`}</div>
                        </div>
                        <span className={`text-xs px-2.5 py-1 rounded-full ${color}`}>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Résultats */}
            <div>
              <div className="font-semibold text-slate-700 text-sm mb-2">Résultats scolaires</div>
              <div className="card divide-y divide-slate-100">
                {data.results.map((r) => (
                  <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                    <div>{r.subject} <span className="text-slate-400">({r.period || '—'})</span></div>
                    <div className="font-semibold text-navy">{r.grade}/{r.max_grade}</div>
                  </div>
                ))}
                {data.results.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun résultat saisi pour cet élève.</p>}
              </div>
            </div>

            {/* Dossiers / pièces jointes */}
            <div>
              <div className="font-semibold text-slate-700 text-sm mb-2">Dossiers de l'élève</div>
              <form onSubmit={uploadDocument} className="flex flex-col sm:flex-row gap-2 mb-3">
                <input placeholder="Titre du document (optionnel)" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm flex-1" />
                <input ref={docFileRef} type="file" className="text-sm flex-1" />
                <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark whitespace-nowrap">Joindre</button>
              </form>
              <div className="card divide-y divide-slate-100">
                {data.documents.map((d) => (
                  <div key={d.id} className="p-3 flex items-center justify-between text-sm">
                    <a href={d.file_path} target="_blank" rel="noreferrer" className="text-brand-dark hover:underline truncate">
                      {d.title} <span className="text-slate-400">({d.file_type})</span>
                    </a>
                    <button onClick={() => removeDocument(d.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 shrink-0">Supprimer</button>
                  </div>
                ))}
                {data.documents.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun document joint pour cet élève.</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
