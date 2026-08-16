import { useEffect, useRef, useState } from 'react';
import api from '../lib/api';

const TABS = ['Informations générales', 'Information scolaire'];
const PERIOD_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'trimestriel', label: 'Trimestriel' },
  { key: 'mensuel', label: 'Mensuel' },
  { key: 'global', label: 'Global' },
];
const PERIOD_TYPE_LABELS = { trimestriel: 'Trimestriel', mensuel: 'Mensuel', global: 'Global' };

export default function StudentProfileModal({ studentId, onClose, onChanged }) {
  const [tab, setTab] = useState(TABS[0]);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');

  const [editingGeneral, setEditingGeneral] = useState(false);
  const [generalForm, setGeneralForm] = useState({ name: '', phone: '' });

  const [editingSchool, setEditingSchool] = useState(false);
  const [schoolForm, setSchoolForm] = useState({ level: '', class_name: '', matricule: '' });

  const emptyContact = { relation: '', name: '', job: '', contact: '', address: '' };
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContact, setNewContact] = useState(emptyContact);
  const [editingContactId, setEditingContactId] = useState(null);
  const [editContact, setEditContact] = useState(emptyContact);

  const [docTitle, setDocTitle] = useState('');
  const photoInputRef = useRef(null);
  const docFileRef = useRef(null);
  const [resultsFilter, setResultsFilter] = useState('all');

  function load() {
    api.get(`/establishment/students/${studentId}`).then((r) => {
      setData(r.data);
      setGeneralForm({ name: r.data.name || '', phone: r.data.phone || '' });
      setSchoolForm({ level: r.data.level || '', class_name: r.data.class_name || '', matricule: r.data.matricule || '' });
    });
  }

  useEffect(() => { load(); }, [studentId]);

  async function saveGeneral(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/students/${studentId}`, generalForm);
      setEditingGeneral(false); load(); onChanged?.();
      setMsg('Informations mises à jour.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function saveSchool(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/students/${studentId}`, schoolForm);
      setEditingSchool(false); load(); onChanged?.();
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

  async function addContact(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post(`/establishment/students/${studentId}/contacts`, newContact);
      setNewContact(emptyContact); setShowAddContact(false); load();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  function startEditContact(c) {
    setEditingContactId(c.id);
    setEditContact({ relation: c.relation || '', name: c.name || '', job: c.job || '', contact: c.contact || '', address: c.address || '' });
  }

  async function saveContact(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.patch(`/establishment/students/contacts/${editingContactId}`, editContact);
      setEditingContactId(null); load();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function removeContact(contactId) {
    await api.delete(`/establishment/students/contacts/${contactId}`);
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

            {/* Header: photo + identity (toujours visible) */}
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
                <div className="text-xl font-bold text-navy">{data.name}</div>
                <div className="text-sm text-slate-500">{data.email}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {data.registration_number && <span className="px-2 py-1 rounded-full bg-navy text-white">N° {data.registration_number}</span>}
                  {data.matricule && <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-600">Matricule {data.matricule}</span>}
                  {data.level && <span className="px-2 py-1 rounded-full bg-brand-light text-brand-dark">{data.level}</span>}
                  {data.class_name && <span className="px-2 py-1 rounded-full bg-navy-light/10 text-navy">{data.class_name}</span>}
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
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-semibold text-slate-700 text-sm">Élève</div>
                    {!editingGeneral && (
                      <button onClick={() => setEditingGeneral(true)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                        Modifier
                      </button>
                    )}
                  </div>
                  {!editingGeneral ? (
                    <div className="card p-4 grid sm:grid-cols-2 gap-3 text-sm">
                      <Field label="Nom complet" value={data.name} />
                      <Field label="Email" value={data.email} />
                      <Field label="Téléphone" value={data.phone} />
                    </div>
                  ) : (
                    <form onSubmit={saveGeneral} className="card p-4 grid sm:grid-cols-2 gap-2">
                      <input placeholder="Nom complet" value={generalForm.name} onChange={(e) => setGeneralForm({ ...generalForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                      <input placeholder="Téléphone" value={generalForm.phone} onChange={(e) => setGeneralForm({ ...generalForm, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                      <div className="sm:col-span-2 flex gap-2 pt-1">
                        <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                        <button type="button" onClick={() => setEditingGeneral(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                      </div>
                    </form>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-semibold text-slate-700 text-sm">Parents / Tuteurs</div>
                    {!showAddContact && (
                      <button onClick={() => setShowAddContact(true)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                        + Ajouter un parent / tuteur
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {data.contacts?.map((c) => (
                      <div key={c.id} className="card p-4">
                        {editingContactId !== c.id ? (
                          <div className="flex items-start justify-between gap-3">
                            <div className="grid sm:grid-cols-2 gap-3 text-sm flex-1">
                              <Field label={c.relation || 'Relation'} value={c.name} />
                              <Field label="Métier" value={c.job} />
                              <Field label="Contact" value={c.contact} />
                              <Field label="Localisation" value={c.address} />
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button onClick={() => startEditContact(c)} className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">Modifier</button>
                              <button onClick={() => removeContact(c.id)} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
                            </div>
                          </div>
                        ) : (
                          <form onSubmit={saveContact} className="grid sm:grid-cols-2 gap-2">
                            <input placeholder="Relation (ex: Père, Mère, Tuteur)" value={editContact.relation} onChange={(e) => setEditContact({ ...editContact, relation: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <input placeholder="Nom" value={editContact.name} onChange={(e) => setEditContact({ ...editContact, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <input placeholder="Métier" value={editContact.job} onChange={(e) => setEditContact({ ...editContact, job: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <input placeholder="Contact (téléphone / email)" value={editContact.contact} onChange={(e) => setEditContact({ ...editContact, contact: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <input placeholder="Localisation" value={editContact.address} onChange={(e) => setEditContact({ ...editContact, address: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm sm:col-span-2" />
                            <div className="sm:col-span-2 flex gap-2 pt-1">
                              <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                              <button type="button" onClick={() => setEditingContactId(null)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                    {(!data.contacts || data.contacts.length === 0) && !showAddContact && (
                      <p className="text-slate-400 text-sm">Aucun parent / tuteur enregistré pour cet élève.</p>
                    )}

                    {showAddContact && (
                      <form onSubmit={addContact} className="card p-4 grid sm:grid-cols-2 gap-2">
                        <input placeholder="Relation (ex: Père, Mère, Tuteur)" value={newContact.relation} onChange={(e) => setNewContact({ ...newContact, relation: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                        <input placeholder="Nom" value={newContact.name} onChange={(e) => setNewContact({ ...newContact, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                        <input placeholder="Métier" value={newContact.job} onChange={(e) => setNewContact({ ...newContact, job: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                        <input placeholder="Contact (téléphone / email)" value={newContact.contact} onChange={(e) => setNewContact({ ...newContact, contact: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                        <input placeholder="Localisation" value={newContact.address} onChange={(e) => setNewContact({ ...newContact, address: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm sm:col-span-2" />
                        <div className="sm:col-span-2 flex gap-2 pt-1">
                          <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Ajouter</button>
                          <button type="button" onClick={() => { setShowAddContact(false); setNewContact(emptyContact); }} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'Information scolaire' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-semibold text-slate-700 text-sm">Scolarité</div>
                    {!editingSchool && (
                      <button onClick={() => setEditingSchool(true)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                        Modifier
                      </button>
                    )}
                  </div>
                  {!editingSchool ? (
                    <div className="card p-4 grid sm:grid-cols-4 gap-3 text-sm">
                      <Field label="N° d'inscription" value={data.registration_number} />
                      <Field label="Classe" value={data.class_name} />
                      <Field label="Niveau" value={data.level} />
                      <Field label="Matricule" value={data.matricule} />
                    </div>
                  ) : (
                    <form onSubmit={saveSchool} className="card p-4 grid sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-3 text-xs text-slate-400">
                        N° d'inscription : <span className="font-medium text-slate-500">{data.registration_number || '—'}</span> (généré automatiquement, non modifiable)
                      </div>
                      <input placeholder="Classe (ex: Tle S1)" value={schoolForm.class_name} onChange={(e) => setSchoolForm({ ...schoolForm, class_name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                      <input placeholder="Niveau (ex: Terminale)" value={schoolForm.level} onChange={(e) => setSchoolForm({ ...schoolForm, level: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                      <input placeholder="Matricule" value={schoolForm.matricule} onChange={(e) => setSchoolForm({ ...schoolForm, matricule: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                      <div className="sm:col-span-3 flex gap-2 pt-1">
                        <button className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark">Enregistrer</button>
                        <button type="button" onClick={() => setEditingSchool(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm">Annuler</button>
                      </div>
                    </form>
                  )}
                </div>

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
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <div className="font-semibold text-slate-700 text-sm">Résultats</div>
                    <div className="flex gap-1.5">
                      {PERIOD_FILTERS.map((f) => (
                        <button key={f.key} onClick={() => setResultsFilter(f.key)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${resultsFilter === f.key ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600'}`}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="card divide-y divide-slate-100">
                    {data.results
                      .filter((r) => resultsFilter === 'all' || (r.period_type || 'trimestriel') === resultsFilter)
                      .map((r) => (
                        <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                          <div>
                            {r.subject} <span className="text-slate-400">({r.period || '—'})</span>{' '}
                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">{PERIOD_TYPE_LABELS[r.period_type] || 'Trimestriel'}</span>
                          </div>
                          <div className="font-semibold text-navy">{r.grade}/{r.max_grade}</div>
                        </div>
                      ))}
                    {data.results.filter((r) => resultsFilter === 'all' || (r.period_type || 'trimestriel') === resultsFilter).length === 0 && (
                      <p className="text-slate-400 text-sm p-4">Aucun résultat pour ce filtre.</p>
                    )}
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
