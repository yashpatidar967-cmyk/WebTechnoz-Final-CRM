import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  Eye,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import {
  TaskAttachment,
  TaskFormPayload,
  TaskItem,
  TaskResourceLink,
} from '../types';
import {
  addDaysToDateString,
  formatFileSize,
  getTodayKolkataDate,
  validateHttpUrl,
} from '../utils/taskDates';
import {
  ALLOWED_ATTACHMENT_ACCEPT,
  deleteTaskAttachmentFile,
  fetchTaskAttachmentBlob,
  TaskAuthIdentity,
  uploadTaskAttachmentFile,
} from '../services/taskService';

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: TaskFormPayload) => Promise<void>;
  editingTask?: TaskItem | null;
  identity: TaskAuthIdentity | null;
  onPreviewAttachment: (att: TaskAttachment) => void;
}

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingTask,
  identity,
  onPreviewAttachment,
}) => {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => getTodayKolkataDate());
  const [resourceLinks, setResourceLinks] = useState<TaskResourceLink[]>([]);
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);

  // Inline link entry state
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  // Attachment & form state
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Track newly uploaded attachment IDs during this modal session so Cancel cleans up orphans
  const newlyUploadedIdsRef = useRef<string[]>([]);

  const todayStr = getTodayKolkataDate();
  const quickDates = [
    { label: 'Today', value: todayStr },
    { label: 'Tomorrow', value: addDaysToDateString(todayStr, 1) },
  ];

  useEffect(() => {
    if (!isOpen) return;
    newlyUploadedIdsRef.current = [];
    setFormError(null);
    setUploadError(null);
    setLinkError(null);
    setShowLinkInput(false);
    setNewLinkUrl('');
    setNewLinkLabel('');

    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setDueDate(editingTask.dueDate || getTodayKolkataDate());
      setResourceLinks(editingTask.resourceLinks || []);
      setAttachments(editingTask.attachments || []);
    } else {
      setTitle('');
      setDescription('');
      setDueDate(getTodayKolkataDate());
      setResourceLinks([]);
      setAttachments([]);
    }

    const timer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingTask]);

  const handleCancel = () => {
    // Clean up any unsaved uploaded attachments from this modal session
    if (identity && newlyUploadedIdsRef.current.length > 0) {
      for (const attId of newlyUploadedIdsRef.current) {
        void deleteTaskAttachmentFile(identity, attId);
      }
      newlyUploadedIdsRef.current = [];
    }
    onClose();
  };

  const handleAddLink = () => {
    const check = validateHttpUrl(newLinkUrl);
    if (!check.valid || !check.url) {
      setLinkError(check.error || 'Please enter a valid URL.');
      return;
    }
    if (resourceLinks.length >= 20) {
      setLinkError('Maximum of 20 links per task.');
      return;
    }
    const cleanLabel = newLinkLabel.trim().slice(0, 120);
    const link: TaskResourceLink = cleanLabel
      ? { id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, url: check.url, label: cleanLabel }
      : { id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, url: check.url };

    setResourceLinks((prev) => [...prev, link]);
    setNewLinkUrl('');
    setNewLinkLabel('');
    setLinkError(null);
    setShowLinkInput(false);
  };

  const handleRemoveLink = (id: string) => {
    setResourceLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || !identity) return;

    if (attachments.length + files.length > 15) {
      setUploadError('A task can contain at most 15 file attachments.');
      return;
    }

    setUploadError(null);
    setUploadingFiles(true);

    const uploaded: TaskAttachment[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const att = await uploadTaskAttachmentFile(identity, file);
        uploaded.push(att);
        newlyUploadedIdsRef.current.push(att.id);
      } catch (err: any) {
        errors.push(err?.message || `Failed to upload ${file.name}.`);
      }
    }

    if (uploaded.length > 0) {
      setAttachments((prev) => [...prev, ...uploaded]);
    }
    if (errors.length > 0) {
      setUploadError(errors[0]);
    }
    setUploadingFiles(false);
  };

  const handleRemoveAttachment = (att: TaskAttachment) => {
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
    if (identity && newlyUploadedIdsRef.current.includes(att.id)) {
      newlyUploadedIdsRef.current = newlyUploadedIdsRef.current.filter((id) => id !== att.id);
      void deleteTaskAttachmentFile(identity, att.id);
    }
  };

  const handleDownloadAttachment = async (att: TaskAttachment) => {
    if (!identity) return;
    try {
      const { objectUrl } = await fetchTaskAttachmentBlob(identity, att);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = att.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err: any) {
      setUploadError(err?.message || 'Unable to download attachment.');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter a task title.');
      titleInputRef.current?.focus();
      return;
    }
    if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setFormError('Please select a valid due date.');
      return;
    }

    // If user typed a URL in the open link box but forgot to click Add, validate & include it automatically
    let finalLinks = [...resourceLinks];
    if (showLinkInput && newLinkUrl.trim()) {
      const check = validateHttpUrl(newLinkUrl);
      if (!check.valid || !check.url) {
        setLinkError(check.error || 'Please enter a valid URL.');
        return;
      }
      const cleanLabel = newLinkLabel.trim().slice(0, 120);
      finalLinks.push(
        cleanLabel
          ? { id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, url: check.url, label: cleanLabel }
          : { id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, url: check.url }
      );
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: trimmedTitle,
        description,
        dueDate,
        priority: editingTask?.priority || 'Medium',
        resourceLinks: finalLinks,
        attachments,
      });
      newlyUploadedIdsRef.current = [];
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !submitting && !uploadingFiles) {
      e.preventDefault();
      void handleFormSubmit(e as unknown as React.FormEvent);
    }
  };

  const renderFileIcon = (mime: string) => {
    if (mime.startsWith('image/')) return <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) {
      return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    }
    return <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCancel}
      title={editingTask ? 'Edit Task' : 'Create New Task'}
      maxWidth="lg"
    >
      <form onSubmit={handleFormSubmit} onKeyDown={handleKeyDown} className="space-y-4">
        {formError && (
          <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* 1. Task Title (Mandatory) */}
        <div>
          <label
            htmlFor="task-title-input"
            className="block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1.5"
          >
            Task Title <span className="text-red-500">*</span>
          </label>
          <input
            ref={titleInputRef}
            id="task-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
            maxLength={200}
            required
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent"
          />
        </div>

        {/* 2. Description (Optional, multiline) */}
        <div>
          <label
            htmlFor="task-desc-input"
            className="block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1.5"
          >
            Description
          </label>
          <textarea
            id="task-desc-input"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter additional task details..."
            maxLength={5000}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent resize-y"
          />
        </div>

        {/* 3. Due Date (Mandatory) */}
        <div>
          <label
            htmlFor="task-due-date"
            className="block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1.5"
          >
            Due Date <span className="text-red-500">*</span>
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative sm:w-52 shrink-0">
              <Calendar className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent"
              />
            </div>
            {/* Quick Date Selection Options */}
            <div className="flex flex-wrap gap-1.5">
              {quickDates.map((opt) => {
                const isActive = dueDate === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setDueDate(opt.value)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#2563EB] text-[#2563EB] dark:text-blue-300'
                        : 'bg-[#F8FAFC] dark:bg-[#0F172A] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#94A3B8] hover:border-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5. Resource Links (Optional) */}
        <div className="pt-1 border-t border-[#F1F5F9] dark:border-[#334155]/70">
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              <Link2 className="w-3.5 h-3.5 text-[#64748B]" />
              Resource Links
            </span>
            {!showLinkInput && (
              <button
                type="button"
                onClick={() => {
                  setShowLinkInput(true);
                  setLinkError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            )}
          </div>

          {resourceLinks.length > 0 && (
            <ul className="space-y-1.5 mb-2">
              {resourceLinks.map((link) => (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-xs"
                >
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-blue-400 hover:underline truncate min-w-0"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{link.label || link.url}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemoveLink(link.id)}
                    className="p-1 rounded text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                    aria-label="Remove link"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showLinkInput && (
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="url"
                  value={newLinkUrl}
                  onChange={(e) => {
                    setNewLinkUrl(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder="https://example.com/resource"
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <input
                  type="text"
                  value={newLinkLabel}
                  onChange={(e) => setNewLinkLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder="Label (optional)"
                  maxLength={120}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              {linkError && <p className="text-[11px] text-red-600 dark:text-red-400">{linkError}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowLinkInput(false);
                    setNewLinkUrl('');
                    setNewLinkLabel('');
                    setLinkError(null);
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 6. File Attachments (Optional, Compact) */}
        <div className="pt-1 border-t border-[#F1F5F9] dark:border-[#334155]/70">
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              <Paperclip className="w-3.5 h-3.5 text-[#64748B]" />
              File Attachments
            </span>
            <button
              type="button"
              disabled={uploadingFiles}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
            >
              {uploadingFiles ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Files</span>
                </>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ALLOWED_ATTACHMENT_ACCEPT}
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-2">
            Images, PDFs, Documents, and Spreadsheets (max 5 MB per file)
          </p>

          {uploadError && (
            <div className="mb-2 px-2.5 py-1.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-[11px] text-red-700 dark:text-red-300">
              {uploadError}
            </div>
          )}

          {attachments.length > 0 && (
            <ul className="space-y-1.5">
              {attachments.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {renderFileIcon(att.mimeType)}
                    <span className="truncate font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {att.name}
                    </span>
                    <span className="text-[11px] text-[#94A3B8] shrink-0">
                      {formatFileSize(att.size)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {att.previewable && (
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(att)}
                        className="p-1 rounded text-[#64748B] hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer"
                        title="Preview"
                        aria-label={`Preview ${att.name}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDownloadAttachment(att)}
                      className="p-1 rounded text-[#64748B] hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer"
                      title="Download"
                      aria-label={`Download ${att.name}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att)}
                      className="p-1 rounded text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      title="Remove"
                      aria-label={`Remove ${att.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Modal Actions: Cancel + Create Task */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={submitting}
            disabled={uploadingFiles}
          >
            {editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
