import { useEffect, useRef } from 'react';
import api from '../lib/api';

const FONT_SIZES = [
  { label: 'Petit', value: '2' },
  { label: 'Normal', value: '3' },
  { label: 'Grand', value: '5' },
  { label: 'Très grand', value: '7' },
];
const FONT_FAMILIES = ['Segoe UI', 'Georgia', 'Verdana', 'Trebuchet MS', 'Courier New', 'Comic Sans MS'];

// Lightweight rich-text editor (contentEditable + document.execCommand) with
// bold/italic/underline, font family & size, text color, alignment, bullet
// list and inline image insertion. `onChange` receives the current HTML.
export default function RichTextEditor({ value, onChange, uploadUrl, placeholder }) {
  const ref = useRef(null);
  const initialized = useRef(false);
  const savedRange = useRef(null);

  useEffect(() => {
    if (ref.current && !initialized.current) {
      ref.current.innerHTML = value || '';
      initialized.current = true;
    }
  }, [value]);

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && ref.current && ref.current.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0);
    }
  }

  function restoreSelection() {
    if (savedRange.current) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  }

  function exec(cmd, arg) {
    document.execCommand('styleWithCSS', false, true);
    restoreSelection();
    ref.current.focus();
    document.execCommand(cmd, false, arg);
    saveSelection();
    onChange(ref.current.innerHTML);
  }

  async function insertImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post(uploadUrl, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      document.execCommand('styleWithCSS', false, true);
      restoreSelection();
      ref.current.focus();
      document.execCommand('insertImage', false, r.data.url);
      saveSelection();
      onChange(ref.current.innerHTML);
    } catch {
      alert("Erreur lors de l'ajout de l'image");
    }
  }

  return (
    <div className="border border-slate-300 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 bg-slate-50 border-b border-slate-200 px-2 py-1.5">
        <ToolBtn onClick={() => exec('bold')} title="Gras"><b>G</b></ToolBtn>
        <ToolBtn onClick={() => exec('italic')} title="Italique"><i>I</i></ToolBtn>
        <ToolBtn onClick={() => exec('underline')} title="Souligné"><u>S</u></ToolBtn>
        <select
          onMouseDown={saveSelection}
          onChange={(e) => { if (e.target.value) exec('fontName', e.target.value); e.target.value = ''; }}
          className="text-xs border border-slate-200 rounded px-1 py-1 bg-white"
          defaultValue=""
          title="Police"
        >
          <option value="" disabled>Police…</option>
          {FONT_FAMILIES.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
        </select>
        <select
          onMouseDown={saveSelection}
          onChange={(e) => { if (e.target.value) exec('fontSize', e.target.value); e.target.value = ''; }}
          className="text-xs border border-slate-200 rounded px-1 py-1 bg-white"
          defaultValue=""
          title="Taille du texte"
        >
          <option value="" disabled>Taille…</option>
          {FONT_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <input
          type="color"
          onMouseDown={saveSelection}
          onChange={(e) => exec('foreColor', e.target.value)}
          title="Couleur du texte"
          className="w-7 h-7 border border-slate-200 rounded cursor-pointer bg-white"
        />
        <ToolBtn onClick={() => exec('justifyLeft')} title="Aligner à gauche">⯇</ToolBtn>
        <ToolBtn onClick={() => exec('justifyCenter')} title="Centrer">≡</ToolBtn>
        <ToolBtn onClick={() => exec('insertUnorderedList')} title="Liste à puces">•</ToolBtn>
        <label className="text-xs px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer" title="Insérer une image" onMouseDown={saveSelection}>
          🖼️ Image
          <input type="file" accept="image/*" onChange={insertImage} className="hidden" />
        </label>
      </div>
      <div
        ref={ref}
        contentEditable
        onInput={() => onChange(ref.current.innerHTML)}
        onMouseUp={saveSelection}
        onKeyUp={saveSelection}
        className="rich-content px-3 py-2 min-h-[120px] text-sm focus:outline-none"
        data-placeholder={placeholder}
      />
    </div>
  );
}

function ToolBtn({ onClick, title, children }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={title}
      className="text-xs w-7 h-7 flex items-center justify-center rounded bg-white border border-slate-200 hover:bg-slate-100"
    >
      {children}
    </button>
  );
}
