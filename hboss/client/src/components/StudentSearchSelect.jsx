import { useState } from 'react';

// Reusable search-based student picker (used in Résultats and Écolage forms).
// Filters by name or matricule, click to select. Controlled via value/onChange
// with the selected student's id.
export default function StudentSearchSelect({ students, value, onChange, placeholder }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selected = students.find((s) => s.id === value);
  const selectedTag = selected && (selected.matricule || selected.registration_number);

  const matches = query.trim()
    ? students.filter((s) => {
        const q = query.trim().toLowerCase();
        return (s.name || '').toLowerCase().includes(q)
          || (s.matricule || '').toLowerCase().includes(q)
          || (s.registration_number || '').toLowerCase().includes(q);
      }).slice(0, 8)
    : students.slice(0, 8);

  return (
    <div className="relative">
      <input
        type="text"
        placeholder={placeholder || "Rechercher un élève (nom, matricule ou n° d'inscription)…"}
        value={open ? query : (selected ? `${selected.name}${selectedTag ? ' · ' + selectedTag : ''}` : query)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); if (value) onChange(''); }}
        onFocus={() => { setOpen(true); setQuery(''); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="border border-slate-300 rounded-lg px-3 py-2 w-full"
      />
      {open && (
        <div className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg">
          {matches.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-400">Aucun élève trouvé</div>
          )}
          {matches.map((s) => (
            <div
              key={s.id}
              onMouseDown={() => { onChange(s.id); setQuery(''); setOpen(false); }}
              className="px-3 py-2 text-sm hover:bg-brand-light cursor-pointer flex items-center justify-between gap-2"
            >
              <span>{s.name}</span>
              {(s.matricule || s.registration_number) && (
                <span className="text-xs text-slate-400">{[s.matricule, s.registration_number].filter(Boolean).join(' · ')}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
