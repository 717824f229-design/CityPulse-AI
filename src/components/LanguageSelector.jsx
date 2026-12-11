import React from 'react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { Globe } from 'lucide-react';

export default function LanguageSelector() {
  const { language, setLanguage, supportedLanguages } = useLanguage();

  return (
    <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300">
      <Globe className="w-3.5 h-3.5 text-cyan-400" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        className="bg-transparent border-none text-xs text-slate-200 focus:outline-none cursor-pointer pr-1"
        aria-label="Select Language"
      >
        {supportedLanguages.map((l) => (
          <option key={l.code} value={l.code} className="bg-slate-900 text-slate-200">
            {l.native} ({l.code.toUpperCase()})
          </option>
        ))}
      </select>
    </div>
  );
}
