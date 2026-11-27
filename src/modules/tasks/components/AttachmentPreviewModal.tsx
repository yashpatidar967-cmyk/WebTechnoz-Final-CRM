import React, { useEffect, useState } from 'react';
import { Download, FileText, Loader2, AlertCircle, X } from 'lucide-react';
import { TaskAttachment } from '../types';
import { fetchTaskAttachmentBlob, TaskAuthIdentity } from '../services/taskService';
import { formatFileSize } from '../utils/taskDates';

interface AttachmentPreviewModalProps {
  attachment: TaskAttachment | null;
  identity: TaskAuthIdentity | null;
  onClose: () => void;
}

export const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
  attachment,
  identity,
  onClose,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment || !identity) return;
    let active = true;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(null);
    setObjectUrl(null);
    setTextPreview(null);

    fetchTaskAttachmentBlob(identity, attachment)
      .then(async ({ blob, objectUrl: url }) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setObjectUrl(url);

        if (
          attachment.mimeType === 'text/plain' ||
          attachment.mimeType === 'text/csv'
        ) {
          const txt = await blob.text();
          if (active) setTextPreview(txt.slice(0, 100000));
        }
        setLoading(false);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || 'Unable to load attachment preview.');
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attachment, identity]);

  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const isImage = attachment.mimeType.startsWith('image/');
  const isPdf = attachment.mimeType === 'application/pdf';
  const isText = attachment.mimeType === 'text/plain' || attachment.mimeType === 'text/csv';

  const handleDownload = () => {
    if (!objectUrl) return;
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = attachment.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
              {attachment.name}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {formatFileSize(attachment.size)} · {attachment.mimeType}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {objectUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview body */}
        <div className="flex-1 overflow-auto p-4 bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center min-h-[320px]">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-[#64748B] dark:text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
              <span className="text-xs font-medium">Loading secure file preview...</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center gap-2 text-center max-w-sm">
              <AlertCircle className="w-8 h-8 text-red-500" />
              <p className="text-sm font-medium text-[#0F172A] dark:text-white">{error}</p>
            </div>
          )}

          {!loading && !error && objectUrl && isImage && (
            <img
              src={objectUrl}
              alt={attachment.name}
              className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-sm"
            />
          )}

          {!loading && !error && objectUrl && isPdf && (
            <iframe
              src={objectUrl}
              title={attachment.name}
              className="w-full h-[70vh] rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white"
            />
          )}

          {!loading && !error && isText && textPreview !== null && (
            <pre className="w-full max-h-[70vh] overflow-auto p-4 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-xs font-mono text-[#0F172A] dark:text-[#E2E8F0] whitespace-pre-wrap break-words">
              {textPreview}
            </pre>
          )}

          {!loading && !error && objectUrl && !isImage && !isPdf && !isText && (
            <div className="flex flex-col items-center gap-3 text-center py-8">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#2563EB] dark:text-blue-400">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                  Preview not available for this file format
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                  Download the file to open it locally.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download {attachment.name}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
