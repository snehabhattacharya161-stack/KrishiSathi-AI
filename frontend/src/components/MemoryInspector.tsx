import React, { useRef, useState } from 'react';
import { BrainCircuit, Search, Pencil, RefreshCw } from 'lucide-react';
import type { Language, MemoryInspectResponse, MemoryItem } from '../types';
import { t } from '../i18n';

interface MemoryInspectorProps {
  lang: Language;
  memoryData: MemoryInspectResponse | null;
  onRefresh: (query?: string) => Promise<void>;
  onCorrectMemory: (memoryId: number, correctedText: string) => Promise<void>;
}

export const MemoryInspector: React.FC<MemoryInspectorProps> = ({
  lang,
  memoryData,
  onRefresh,
  onCorrectMemory,
}) => {
  const [query, setQuery] = useState('');
  const [editingItem, setEditingItem] = useState<MemoryItem | null>(null);
  const [correctedText, setCorrectedText] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const openCorrectionModal = (item: MemoryItem) => {
    setEditingItem(item);
    setCorrectedText(item.text);
    dialogRef.current?.showModal();
  };

  const closeModal = () => {
    dialogRef.current?.close();
    setEditingItem(null);
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !correctedText.trim()) return;
    setSaving(true);
    try {
      await onCorrectMemory(editingItem.id, correctedText.trim());
      closeModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332] flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'কী মনে আছে? (স্মৃতি পরিদর্শন)', 'What Do You Remember?')}</span>
          </h1>
          <p className="text-sm text-[#596054]">
            {t(
              lang,
              'আপনার নিজস্ব Geniffy স্মৃতি স্পেসে সংরক্ষিত ফসল, রোগ ও চিকিৎসার তথ্য দেখুন এবং ভুল থাকলে সংশোধন করুন।',
              'Inspect facts stored in your isolated Geniffy space via context() and correct any entry with memories.correct().'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRefresh(query.trim() || undefined)}
          className="min-h-11 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'রিফ্রেশ', 'Refresh')}</span>
        </button>
      </div>

      {/* Query context() */}
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefresh(query.trim() || undefined);
          }}
          className="flex flex-wrap gap-2"
        >
          <label htmlFor="memory-cue-input" className="visually-hidden">
            {t(lang, 'স্মৃতিতে খুঁজুন', 'Search farm memory')}
          </label>
          <input
            id="memory-cue-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              lang,
              'স্মৃতি যাচাই করতে প্রশ্ন লিখুন (যেমন: আমার ধানের কী সমস্যা হয়েছিল?)',
              'Ask memory context() (e.g. What happened to my Aman paddy?)'
            )}
            className="min-h-12 flex-1 min-w-[220px] rounded-xl border border-[#B8B09C] bg-white px-4"
          />
          <button
            type="submit"
            className="min-h-12 px-5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold inline-flex items-center gap-2"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'যাচাই করুন', 'Inspect Context')}</span>
          </button>
        </form>
      </search>

      {memoryData && (
        <>
          {/* Space Status */}
          <div className="rounded-2xl bg-[#E8F3EC] border border-[#B7E4C7] p-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span>
              <strong>Space:</strong>{' '}
              <code className="bg-white px-2 py-0.5 rounded-md">{memoryData.space}</code>
            </span>
            <span>
              <strong>Mode:</strong>{' '}
              <code className="bg-white px-2 py-0.5 rounded-md">{memoryData.mode}</code>
            </span>
          </div>

          {memoryData.error && (
            <div role="alert" className="rounded-2xl bg-red-50 border border-red-300 p-4 text-sm text-red-900">
              {memoryData.error}
              {memoryData.request_id && (
                <span className="block text-xs mt-1 font-mono">
                  Request ID: {memoryData.request_id}
                </span>
              )}
            </div>
          )}

          {/* Geniffy context() Summary */}
          <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-2 shadow-sm">
            <h2 className="font-bold text-[#1B4332]">
              {t(lang, 'Geniffy স্মৃতি সারাংশ (context)', 'Geniffy Context Summary')}
            </h2>
            <pre className="whitespace-pre-wrap text-sm text-[#1F241D] bg-[#FAF7F0] rounded-xl p-4 border border-[#E5DEC9] font-sans leading-relaxed">
              {memoryData.context_summary || t(lang, 'কোনো স্মৃতি নেই।', 'No memory context recorded yet.')}
            </pre>
          </section>

          {/* Individual Memories with Correct button */}
          <section className="space-y-3">
            <h2 className="font-bold text-[#1B4332]">
              {t(
                lang,
                `সংরক্ষিত স্মৃতি তালিকা (${memoryData.memories.length})`,
                `Recorded Memories (${memoryData.memories.length})`
              )}
            </h2>
            {memoryData.memories.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#DCD4C0] p-6 text-sm text-[#596054]">
                {t(
                  lang,
                  'এখনও কোনো স্মৃতি সংরক্ষিত হয়নি। AI পরামর্শদাতা বা ফসলের ডায়েরিতে তথ্য যোগ করুন।',
                  'No individual memories saved yet. Talk to the AI Advisor or add a Crop Diary entry.'
                )}
              </div>
            ) : (
              <ul className="space-y-3">
                {memoryData.memories.map((mem) => (
                  <li
                    key={mem.id}
                    className="rounded-2xl bg-white border border-[#DCD4C0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#596054]">
                        <span className="font-mono bg-[#F0EADC] px-2 py-0.5 rounded">#{mem.id}</span>
                        <span>{mem.source_title || 'Farmer Memory'}</span>
                        {mem.said_at && <span>• {mem.said_at.slice(0, 10)}</span>}
                      </div>
                      <p className="text-sm sm:text-base text-[#1F241D]">{mem.text}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openCorrectionModal(mem)}
                      className="min-h-11 px-4 rounded-xl bg-[#F0EADC] hover:bg-[#E2D9C5] text-[#1B4332] font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'সংশোধন করুন', 'Correct')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Native <dialog> for memory correction */}
      <dialog ref={dialogRef} aria-labelledby="correct-dialog-title">
        <div className="bg-white p-6 rounded-2xl border border-[#DCD4C0] shadow-xl space-y-4 w-[min(92vw,30rem)]">
          <h1 id="correct-dialog-title" className="text-lg font-bold text-[#1B4332]">
            {t(lang, 'স্মৃতির তথ্য সংশোধন করুন', 'Correct Farm Memory')}
          </h1>
          <form onSubmit={handleCorrectSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="correct-memory-text" className="text-sm font-semibold">
                {t(lang, 'সঠিক তথ্য লিখুন', 'Updated factual statement')}
              </label>
              <textarea
                id="correct-memory-text"
                rows={4}
                required
                autoFocus
                value={correctedText}
                onChange={(e) => setCorrectedText(e.target.value)}
                className="rounded-xl border border-[#B8B09C] p-3 bg-[#FAF7F0]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="min-h-11 px-4 rounded-xl bg-[#F0EADC] font-semibold text-sm"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-11 px-5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-sm"
              >
                {saving ? t(lang, 'সংশোধন হচ্ছে...', 'Saving...') : t(lang, 'সংশোধন সংরক্ষণ', 'Save Correction')}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
};
