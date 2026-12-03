import React, { useEffect, useState } from 'react';
import { Lock, Pencil, Search, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

const JOURNAL_CATEGORIES = ['Reflection', 'Gratitude', 'Clarity', 'Milestone', 'Unplugging'];

interface JournalEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  gratitudeItems: string[];
  entry_date: string;
  aiReflection: {
    keyThemes: string[];
    gentlePerspective: string;
    reflectionPrompt: string;
    source: string;
    notice: string | null;
  } | null;
}

export function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterFrom, setFilterFrom] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Reflection');
  const [tagsInput, setTagsInput] = useState('');
  const [gratitudeInput, setGratitudeInput] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reflectingId, setReflectingId] = useState<string | null>(null);
  const [confirmAiId, setConfirmAiId] = useState<string | null>(null);

  const loadEntries = async (opts?: { s?: string; cat?: string; from?: string }) => {
    setLoading(true);
    const params = new URLSearchParams();
    const s = opts?.s ?? search;
    const cat = opts?.cat ?? filterCategory;
    const from = opts?.from ?? filterFrom;
    if (s) params.set('search', s);
    if (cat) params.set('category', cat);
    if (from) params.set('from', from);

    try {
      const data = await apiRequest<{ entries: JournalEntry[] }>(
        `/api/journal${params.toString() ? `?${params.toString()}` : ''}`
      );
      setEntries(data.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load journal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('Reflection');
    setTagsInput('');
    setGratitudeInput('');
    setEntryDate(new Date().toISOString().slice(0, 10));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const gratitudeItems = gratitudeInput
      .split('\n')
      .map((g) => g.trim())
      .filter(Boolean);

    try {
      const payload = { title, content, category, tags, gratitudeItems, entryDate };
      if (editingId) {
        await apiRequest(`/api/journal/${editingId}`, { method: 'PATCH', body: payload });
      } else {
        await apiRequest('/api/journal', { method: 'POST', body: payload });
      }
      resetForm();
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setCategory(entry.category);
    setTagsInput(entry.tags.join(', '));
    setGratitudeInput(entry.gratitudeItems.join('\n'));
    setEntryDate(entry.entry_date);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/journal/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      await loadEntries();
    } catch {
      // ignore
    }
  };

  const handleExplicitAiReflect = async (id: string) => {
    setReflectingId(id);
    setConfirmAiId(null);
    try {
      await apiRequest(`/api/journal/${id}/reflect`, {
        method: 'POST',
        body: { explicitConsent: true },
      });
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reflection.');
    } finally {
      setReflectingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-[#1F2330]">Private Journal</h1>
        <p className="text-sm text-[#5A6072] mt-1 flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[#3D7A68] shrink-0" />
          <span>
            Stored privately in your account. Journal text is never sent to external AI unless you
            explicitly opt in on an individual entry.
          </span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editor */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-[#1F2330]">
              {editingId ? 'Edit entry' : 'New private entry'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#5A6072] hover:underline"
              >
                Cancel
              </button>
            )}
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-3.5 py-2.5 text-xs text-[#8F3A28]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="A brief headline for this reflection"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1F2330]"
              >
                {JOURNAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Date</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1F2330]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Reflection</label>
            <textarea
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely without editing yourself…"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">
              Gratitude notes (optional, one per line)
            </label>
            <textarea
              rows={2}
              value={gratitudeInput}
              onChange={(e) => setGratitudeInput(e.target.value)}
              placeholder="Quiet morning coffee&#10;Finished a tough assignment on time"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">
              Tags (optional, comma-separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="career, rest, boundaries"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
          >
            {saving ? 'Saving…' : editingId ? 'Update Entry' : 'Save Private Entry'}
          </button>
        </form>

        {/* Entries & Filters */}
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-[#8A90A2] absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  loadEntries({ s: e.target.value });
                }}
                placeholder="Search title, text, tags…"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] pl-9 pr-3 py-2 text-xs text-[#1F2330]"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                loadEntries({ cat: e.target.value });
              }}
              className="rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1F2330]"
            >
              <option value="">All categories</option>
              {JOURNAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => {
                setFilterFrom(e.target.value);
                loadEntries({ from: e.target.value });
              }}
              aria-label="Filter from date"
              className="rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1F2330]"
            />
          </div>

          <div className="rounded-xl border border-[#E5E3EE] bg-white p-6">
            {loading ? (
              <p className="text-sm text-[#676D80]">Loading entries…</p>
            ) : entries.length === 0 ? (
              <div className="rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] p-8 text-center">
                <p className="text-sm font-medium text-[#1F2330]">No journal entries found</p>
                <p className="text-xs text-[#676D80] mt-1">
                  Write your first private entry on the left. Nothing here is shared publicly.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEAF3]">
                {entries.map((entry) => (
                  <article key={entry.id} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-mono text-xs text-[#676D80] tabular-nums">
                          {entry.entry_date} · {entry.category}
                          {entry.tags.length > 0 ? ` · ${entry.tags.join(', ')}` : ''}
                        </p>
                        <h3 className="font-display text-xl text-[#1F2330] mt-1">{entry.title}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(entry)}
                          aria-label="Edit journal entry"
                          className="p-1.5 rounded text-[#676D80] hover:bg-[#F3F2F8] hover:text-[#1F2330]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          aria-label="Delete journal entry"
                          className="p-1.5 rounded text-[#8A90A2] hover:bg-[#FDF5F3] hover:text-[#8F3A28]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-[#3A4052] leading-relaxed whitespace-pre-line">
                      {entry.content}
                    </p>

                    {entry.gratitudeItems.length > 0 && (
                      <div className="pt-2">
                        <p className="text-xs font-medium text-[#3D7A68] mb-1">Gratitude</p>
                        <ul className="list-disc pl-4 text-xs text-[#4E5466] space-y-0.5">
                          {entry.gratitudeItems.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Explicit Opt-In AI Reflection */}
                    {entry.aiReflection ? (
                      <div className="mt-3 rounded-lg bg-[#F3F2F8] p-4 space-y-1.5">
                        <p className="text-[11px] text-[#5A6072]">
                          Opt-in reflection ({entry.aiReflection.source === 'gemini' ? 'Gemini AI' : 'Offline guide'})
                        </p>
                        <p className="text-xs text-[#1F2330] leading-relaxed">
                          {entry.aiReflection.gentlePerspective}
                        </p>
                        <p className="text-xs font-medium text-[#4C5B8B]">
                          Prompt: {entry.aiReflection.reflectionPrompt}
                        </p>
                      </div>
                    ) : confirmAiId === entry.id ? (
                      <div className="mt-3 rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] p-3.5 text-xs space-y-2">
                        <p className="text-[#2F364C]">
                          Privacy confirmation: Sending this entry will share its text with the
                          configured Gemini AI provider to generate a brief reflection.
                        </p>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleExplicitAiReflect(entry.id)}
                            className="rounded-md bg-[#4C5B8B] px-3 py-1.5 font-medium text-white hover:bg-[#3C4973]"
                          >
                            Confirm & Reflect
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAiId(null)}
                            className="text-[#5A6072] hover:underline"
                          >
                            Keep strictly local
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={reflectingId === entry.id}
                          onClick={() => setConfirmAiId(entry.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C5B8B] hover:underline disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>
                            {reflectingId === entry.id
                              ? 'Generating reflection…'
                              : 'Opt in to AI reflection for this entry'}
                          </span>
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
