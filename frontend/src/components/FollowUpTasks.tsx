import React, { useState } from 'react';
import { ClipboardCheck, CheckCircle2, Circle, Plus } from 'lucide-react';
import type { FollowUpTask, Language, Plot } from '../types';
import { t } from '../i18n';

interface FollowUpTasksProps {
  lang: Language;
  plots: Plot[];
  tasks: FollowUpTask[];
  onCreateTask: (payload: {
    plot_id?: string | null;
    title: string;
    description: string;
    due_date: string;
  }) => Promise<void>;
  onToggleTask: (task: FollowUpTask) => Promise<void>;
}

export const FollowUpTasks: React.FC<FollowUpTasksProps> = ({
  lang,
  plots,
  tasks,
  onCreateTask,
  onToggleTask,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [plotId, setPlotId] = useState(plots[0]?.id || '');
  const [showForm, setShowForm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      plot_id: plotId || null,
      title: title.trim(),
      description: description.trim(),
      due_date: dueDate,
    });
    setTitle('');
    setDescription('');
    setShowForm(false);
  };

  const pending = tasks.filter((tItem) => tItem.status === 'pending');
  const completed = tasks.filter((tItem) => tItem.status === 'completed');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332] flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'পরবর্তী কাজ (ফলো-আপ)', 'Follow-up Tasks')}</span>
          </h1>
          <p className="text-sm text-[#596054]">
            {t(
              lang,
              'চিকিৎসার কার্যকারিতা যাচাই ও বৃষ্টির পর মাঠ পর্যবেক্ষণের সময়সূচি।',
              'Track scheduled field inspections, post-rain checks, and treatment follow-ups.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-12 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>{t(lang, 'নতুন ফলো-আপ যোগ করুন', 'Add Follow-up')}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#DCD4C0] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 shadow-sm"
        >
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="task-title" className="text-sm font-semibold">
              {t(lang, 'কাজের শিরোনাম', 'Task Title')} *
            </label>
            <input
              id="task-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                lang,
                'যেমন: ১০ দিন পর পাতার দাগ পরীক্ষা করুন',
                'e.g. Check leaf spots after 10 days'
              )}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-due" className="text-sm font-semibold">
              {t(lang, 'নির্ধারিত তারিখ', 'Due Date')} *
            </label>
            <input
              id="task-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-plot" className="text-sm font-semibold">
              {t(lang, 'জমি', 'Plot')}
            </label>
            <select
              id="task-plot"
              value={plotId}
              onChange={(e) => setPlotId(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              <option value="">{t(lang, 'সাধারণ জমি', 'General Farm')}</option>
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="task-desc" className="text-sm font-semibold">
              {t(lang, 'নোট (ঐচ্ছিক)', 'Notes (optional)')}
            </label>
            <input
              id="task-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="min-h-11 px-5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-sm"
            >
              {t(lang, 'তালিকায় যোগ করুন', 'Save Task')}
            </button>
          </div>
        </form>
      )}

      {/* Pending */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#1B4332]">
          {t(lang, `বাকি কাজ (${pending.length})`, `Pending (${pending.length})`)}
        </h2>
        {pending.length === 0 ? (
          <p className="rounded-2xl bg-white border border-[#DCD4C0] p-5 text-sm text-[#596054]">
            {t(lang, 'কোনো বাকি ফলো-আপ কাজ নেই।', 'No pending follow-up tasks.')}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {pending.map((task) => (
              <li
                key={task.id}
                className="rounded-2xl bg-white border border-[#DCD4C0] p-4 flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1">
                  <p className="font-bold text-[#1F241D]">{task.title}</p>
                  {task.description && <p className="text-xs text-[#596054]">{task.description}</p>}
                  <p className="text-xs font-semibold text-[#2D6A4F]">
                    {task.plot_name} • {t(lang, 'তারিখ:', 'Due:')} {task.due_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTask(task)}
                  className="min-h-11 px-4 rounded-xl bg-[#E8F3EC] hover:bg-[#D8F3DC] text-[#1B4332] font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <Circle className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'সম্পন্ন চিহ্ন দিন', 'Complete')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Completed */}
      {completed.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#596054]">
            {t(lang, `সম্পন্ন কাজ (${completed.length})`, `Completed (${completed.length})`)}
          </h2>
          <ul className="space-y-2">
            {completed.map((task) => (
              <li
                key={task.id}
                className="rounded-2xl bg-[#FAF7F0] border border-[#E5DEC9] p-4 flex items-center justify-between gap-3 opacity-80"
              >
                <div>
                  <p className="font-semibold line-through text-[#596054]">{task.title}</p>
                  <p className="text-xs text-[#596054]">
                    {task.plot_name} • {task.due_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTask(task)}
                  className="min-h-10 px-3 rounded-xl bg-white border border-[#DCD4C0] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
                  <span>{t(lang, 'পুনরায় খুলুন', 'Reopen')}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
