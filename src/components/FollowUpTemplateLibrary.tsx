import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_FOLLOW_UP_TEMPLATES,
  FOLLOW_UP_TEMPLATE_CATEGORIES,
  loadCustomEmailTemplates,
  renderFollowUpTemplate,
  saveCustomEmailTemplates,
  type FollowUpEmailTemplate,
  type FollowUpTemplateCategory,
  type FollowUpTemplateContext,
} from '../data/followUpEmailTemplates';

interface FollowUpTemplateLibraryProps {
  context: FollowUpTemplateContext;
  currentSubject: string;
  currentBody: string;
  isThreadLocked?: boolean;
  defaultCategory?: FollowUpTemplateCategory;
  compact?: boolean;
  onApplyTemplate: (rendered: {
    templateId: string;
    templateTitle: string;
    category: FollowUpTemplateCategory;
    subject: string;
    body: string;
  }) => void;
  onNotify?: (message: string) => void;
}

export const FollowUpTemplateLibrary: React.FC<FollowUpTemplateLibraryProps> = ({
  context,
  currentSubject,
  currentBody,
  isThreadLocked = false,
  defaultCategory = 'Initial Outreach',
  compact = false,
  onApplyTemplate,
  onNotify,
}) => {
  const [expanded, setExpanded] = useState(!compact);
  const [activeCategory, setActiveCategory] =
    useState<FollowUpTemplateCategory>(defaultCategory);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<FollowUpEmailTemplate[]>(() =>
    loadCustomEmailTemplates()
  );
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');

  const allTemplates = useMemo(
    () => [...customTemplates, ...DEFAULT_FOLLOW_UP_TEMPLATES],
    [customTemplates]
  );

  const visibleTemplates = useMemo(
    () => allTemplates.filter((t) => t.category === activeCategory),
    [allTemplates, activeCategory]
  );

  const countByCategory = useMemo(() => {
    const counts: Record<FollowUpTemplateCategory, number> = {
      'Initial Outreach': 0,
      'Budget Discussion': 0,
      'Site Visit Scheduled': 0,
    };
    for (const tpl of allTemplates) {
      counts[tpl.category] = (counts[tpl.category] ?? 0) + 1;
    }
    return counts;
  }, [allTemplates]);

  const handleSelectTemplate = (template: FollowUpEmailTemplate) => {
    const rendered = renderFollowUpTemplate(template, context);
    setAppliedTemplateId(template.id);
    onApplyTemplate({
      templateId: template.id,
      templateTitle: template.title,
      category: template.category,
      subject: rendered.subject,
      body: rendered.body,
    });
    onNotify?.(
      isThreadLocked
        ? `Applied "${template.title}" body (locked thread subject preserved).`
        : `Applied "${template.title}" template. Customize below before sending.`
    );
  };

  const handleSaveCurrentAsTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    const cleanBody = currentBody.trim();
    if (!cleanTitle || !cleanBody) return;

    const created: FollowUpEmailTemplate = {
      id: `custom-${Date.now()}`,
      category: activeCategory,
      title: cleanTitle.slice(0, 80),
      summary:
        newSummary.trim().slice(0, 120) ||
        `Custom ${activeCategory} template saved from follow-up composer.`,
      subjectTemplate: currentSubject.trim() || `${context.companyName} Follow-Up`,
      bodyTemplate: cleanBody,
      isCustom: true,
    };

    const next = [created, ...customTemplates];
    setCustomTemplates(next);
    saveCustomEmailTemplates(next);
    setAppliedTemplateId(created.id);
    setNewTitle('');
    setNewSummary('');
    setShowSaveForm(false);
    onNotify?.(`Saved "${created.title}" to ${activeCategory} templates.`);
  };

  const handleDeleteCustomTemplate = (id: string, title: string) => {
    const next = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(next);
    saveCustomEmailTemplates(next);
    if (appliedTemplateId === id) setAppliedTemplateId(null);
    onNotify?.(`Removed custom template "${title}".`);
  };

  return (
    <div className="rounded-lg dark:rounded-xs border border-red-100 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0E0E0E] overflow-hidden">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-[#121212] border-b border-red-100/80 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white shrink-0" />
          <span className="text-xs font-bold text-neutral-900 dark:text-white dark:font-mono-tabular dark:uppercase dark:tracking-wider truncate">
            Follow-Up Email Templates ({allTemplates.length})
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            setShowSaveForm((prev) => !prev);
          }}
          className="text-[11px] font-semibold text-[#B91C1C] dark:text-zinc-200 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5" />
          <span>{showSaveForm ? 'Cancel Save' : 'Save Draft as Template'}</span>
        </button>
      </div>

      {expanded && (
        <div className="p-3 space-y-3">
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FOLLOW_UP_TEMPLATE_CATEGORIES.map((category) => {
              const isActive = category === activeCategory;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`px-2.5 py-1.5 rounded-md dark:rounded-xs text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                      : 'bg-white dark:bg-[#070707] border border-neutral-200 dark:border-zinc-800 text-neutral-700 dark:text-zinc-300 hover:border-red-200 dark:hover:border-zinc-600'
                  }`}
                >
                  {category}{' '}
                  <span
                    className={`font-mono-tabular ${
                      isActive
                        ? 'text-red-100 dark:text-zinc-700'
                        : 'text-neutral-400 dark:text-zinc-500'
                    }`}
                  >
                    ({countByCategory[category]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Save Custom Template Form */}
          {showSaveForm && (
            <form
              onSubmit={handleSaveCurrentAsTemplate}
              className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-white dark:bg-[#070707] p-3 space-y-2"
            >
              <div className="text-[11px] font-bold text-neutral-800 dark:text-white dark:font-mono-tabular dark:uppercase">
                Save Current Draft under “{activeCategory}”
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Template name (e.g., Roofing CFO Follow-Up)"
                  className="w-full rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#0E0E0E] px-2.5 py-1.5 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                />
                <input
                  type="text"
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Short description (optional)"
                  className="w-full rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#0E0E0E] px-2.5 py-1.5 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveForm(false)}
                  className="px-2.5 py-1 rounded dark:rounded-xs text-[11px] font-semibold text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  Save Template
                </button>
              </div>
            </form>
          )}

          {/* Template Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {visibleTemplates.map((tpl) => {
              const isApplied = appliedTemplateId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className={`rounded-lg dark:rounded-xs border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                    isApplied
                      ? 'border-[#B91C1C] bg-red-50/70 dark:border-white dark:bg-[#171717]'
                      : 'border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#070707] hover:border-red-200 dark:hover:border-zinc-600'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="text-xs font-bold text-neutral-900 dark:text-white leading-snug">
                        {tpl.title}
                      </div>
                      {tpl.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomTemplate(tpl.id, tpl.title)}
                          aria-label={`Delete custom template ${tpl.title}`}
                          className="text-neutral-400 hover:text-[#B91C1C] dark:hover:text-white shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
                      {tpl.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`w-full min-h-[30px] px-2.5 py-1 rounded dark:rounded-xs text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      isApplied
                        ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                        : 'border border-neutral-300 dark:border-zinc-700 text-neutral-800 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 dark:hover:border-white'
                    }`}
                  >
                    {isApplied && <Check className="w-3 h-3" />}
                    <span>{isApplied ? 'Applied (Customize Below)' : 'Use Template'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-zinc-500">
            Selecting a template fills in {context.companyName}, {context.county} County, audit findings, and pricing details automatically. Edit freely below before sending.
            {isThreadLocked ? ' Existing Gmail thread subject remains locked.' : ''}
          </div>
        </div>
      )}
    </div>
  );
};
