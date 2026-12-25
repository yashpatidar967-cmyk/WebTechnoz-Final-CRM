import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  X,
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  File,
  CheckCircle2,
  AlertCircle,
  Tag,
  Briefcase,
  Calendar,
  Layers,
  ArrowUpRight,
  Search,
  Filter,
} from 'lucide-react';
import { CRMResource, DocumentCategory } from '../../types';
import { getCRMResources, createCRMResource, deleteCRMResource } from '../../services/db';
import { Button } from './Button';

interface ResourceManagerProps {
  ownerType: 'prospect' | 'client';
  ownerId: string;
  ownerName: string;
  servicesList?: { id?: string; name: string; group?: string }[];
  defaultService?: string;
  onActivityLogged?: (note: string) => void;
  className?: string;
}

const CATEGORY_CONFIG: Record<
  DocumentCategory,
  { label: string; bg: string; text: string; border: string }
> = {
  quotation: {
    label: 'Quotation',
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800/40',
  },
  requirement_brief: {
    label: 'Requirement Brief',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800/40',
  },
  contract_agreement: {
    label: 'Contract / Agreement',
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/40',
  },
  seo_audit: {
    label: 'SEO Audit / Report',
    bg: 'bg-cyan-50 dark:bg-cyan-900/20',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-800/40',
  },
  scope_of_work: {
    label: 'Scope of Work',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/40',
  },
  design_asset: {
    label: 'Design Asset',
    bg: 'bg-pink-50 dark:bg-pink-900/20',
    text: 'text-pink-700 dark:text-pink-300',
    border: 'border-pink-200 dark:border-pink-800/40',
  },
  invoice_receipt: {
    label: 'Invoice / Receipt',
    bg: 'bg-indigo-50 dark:bg-indigo-900/20',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800/40',
  },
  credential_access: {
    label: 'Credentials / Access Doc',
    bg: 'bg-teal-50 dark:bg-teal-900/20',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-800/40',
  },
  other: {
    label: 'Other Resource',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
  },
};

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function getFileIcon(fileName: string, fileType?: string) {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (fileType?.includes('pdf') || ext === 'pdf') {
    return <FileText className="w-5 h-5 text-red-500" />;
  }
  if (fileType?.includes('image') || ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext || '')) {
    return <ImageIcon className="w-5 h-5 text-blue-500" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext || '')) {
    return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />;
  }
  if (['doc', 'docx', 'txt'].includes(ext || '')) {
    return <FileText className="w-5 h-5 text-indigo-500" />;
  }
  if (['json', 'html', 'js', 'ts'].includes(ext || '')) {
    return <FileCode className="w-5 h-5 text-amber-500" />;
  }
  return <File className="w-5 h-5 text-slate-500" />;
}

export const ResourceManager: React.FC<ResourceManagerProps> = ({
  ownerType,
  ownerId,
  ownerName,
  servicesList = [],
  defaultService = '',
  onActivityLogged,
  className = '',
}) => {
  const [resources, setResources] = useState<CRMResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Upload Form State
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('quotation');
  const [serviceCategory, setServiceCategory] = useState(defaultService || '');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchResources = async () => {
    try {
      setLoading(true);
      const filter = ownerType === 'prospect' ? { prospectId: ownerId } : { clientId: ownerId };
      const data = await getCRMResources(filter);
      setResources(data);
    } catch (err) {
      console.error('Failed to fetch resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
    if (defaultService) {
      setServiceCategory(defaultService);
    }
  }, [ownerId, ownerType, defaultService]);

  const ALLOWED_RESOURCE_EXTENSIONS = new Set([
    'png', 'jpg', 'jpeg', 'webp', 'gif', 'pdf', 'doc', 'docx', 'txt', 'rtf', 'xls', 'xlsx', 'csv',
  ]);
  const ALLOWED_RESOURCE_MIMES = new Set([
    'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain', 'application/rtf', 'text/rtf',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
  ]);
  const ALLOWED_ACCEPT_ATTR = '.png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.txt,.rtf,.xls,.xlsx,.csv';
  const SAFE_DOWNLOAD_DATA_PREFIXES = [
    'data:image/png;', 'data:image/jpeg;', 'data:image/webp;', 'data:image/gif;',
    'data:application/pdf;', 'data:application/msword;',
    'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;',
    'data:text/plain;', 'data:application/rtf;', 'data:text/rtf;',
    'data:application/vnd.ms-excel;',
    'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;',
    'data:text/csv;',
  ];

  const handleFileSelect = (file: File) => {
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB max upload size
    if (file.size > MAX_FILE_SIZE) {
      setUploadError(`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed upload size is 10 MB.`);
      setUploadFile(null);
      return;
    }
    const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() || '' : '';
    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_RESOURCE_EXTENSIONS.has(ext) || (mime && !ALLOWED_RESOURCE_MIMES.has(mime))) {
      setUploadError(
        'Unsupported or unsafe file type. Allowed formats: PNG, JPG, WEBP, GIF, PDF, DOC, DOCX, TXT, RTF, XLS, XLSX, CSV.'
      );
      setUploadFile(null);
      return;
    }
    setUploadFile(file);
    setUploadError(null);
    if (!docTitle.trim()) {
      // Auto-populate document title from clean file name
      const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      const formatted = nameWithoutExt.replace(/[_-]+/g, ' ');
      setDocTitle(formatted);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setUploadError('Please select a file to upload.');
      return;
    }
    if (!docTitle.trim()) {
      setUploadError('Please enter a document title.');
      return;
    }

    try {
      setIsSubmitting(true);
      setUploadError(null);

      // Read file into Base64 Data URL for persistent storage
      const reader = new FileReader();
      const fileDataPromise = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
      });
      reader.readAsDataURL(uploadFile);
      const fileData = await fileDataPromise;

      const newResource = await createCRMResource({
        name: uploadFile.name,
        title: docTitle.trim(),
        category,
        serviceCategory: serviceCategory.trim() || undefined,
        prospectId: ownerType === 'prospect' ? ownerId : undefined,
        prospectName: ownerType === 'prospect' ? ownerName : undefined,
        clientId: ownerType === 'client' ? ownerId : undefined,
        clientName: ownerType === 'client' ? ownerName : undefined,
        fileSize: uploadFile.size,
        fileType: uploadFile.type || 'application/octet-stream',
        fileData,
        notes: notes.trim() || undefined,
        uploadedAt: new Date().toISOString(),
      });

      // Activity logging
      const categoryLabel = CATEGORY_CONFIG[category]?.label || category;
      const logMsg = `Uploaded document "${docTitle.trim()}" (${categoryLabel}) for ${
        serviceCategory ? `Service: ${serviceCategory}` : 'Account'
      }`;
      onActivityLogged?.(logMsg);

      // Reset form
      setUploadFile(null);
      setDocTitle('');
      setCategory('quotation');
      setNotes('');
      setIsUploadOpen(false);
      await fetchResources();
    } catch (err: any) {
      console.error('Failed to upload document:', err);
      setUploadError(err.message || 'Failed to upload document. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (resourceId: string, resourceTitle: string) => {
    try {
      setDeletingId(resourceId);
      await deleteCRMResource(resourceId);
      setResources((prev) => prev.filter((r) => r.id !== resourceId));
      onActivityLogged?.(`Deleted document "${resourceTitle}"`);
    } catch (err) {
      console.error('Failed to delete document:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = (resource: CRMResource) => {
    if (!resource.fileData) return;
    const raw = resource.fileData.trim();
    const lower = raw.toLowerCase();
    const isSafeHttp = /^https?:\/\//i.test(raw);
    const isSafeData = SAFE_DOWNLOAD_DATA_PREFIXES.some((prefix) => lower.startsWith(prefix));
    if (!isSafeHttp && !isSafeData) {
      setUploadError('Blocked download of potentially unsafe file data.');
      return;
    }
    const link = document.createElement('a');
    link.href = raw;
    link.rel = 'noopener noreferrer';
    link.download = (resource.name || `${resource.title}.pdf`).replace(/[\/\\:*?"<>|]/g, '_');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered resources
  const filteredResources = resources.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.serviceCategory && r.serviceCategory.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (r.notes && r.notes.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = categoryFilter === 'all' || r.category === categoryFilter;
    const matchesService =
      serviceFilter === 'all' ||
      (serviceFilter === 'general' && !r.serviceCategory) ||
      r.serviceCategory === serviceFilter;

    return matchesSearch && matchesCategory && matchesService;
  });

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              Documents & Resources
              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {resources.length}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {ownerType === 'prospect'
                ? 'Attach quotations, briefs, or scoping files for this prospect.'
                : 'Manage agreements, audits, and service documents for this client.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <Button
            size="sm"
            onClick={() => {
              setUploadFile(null);
              setDocTitle('');
              setUploadError(null);
              setServiceCategory(defaultService || '');
              setIsUploadOpen(true);
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 shadow-2xs bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Upload className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span>Upload Document</span>
          </Button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      {resources.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search documents by title, name, or service..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 sm:px-2.5 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Document Types</option>
              {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.label}
                </option>
              ))}
            </select>

            {servicesList.length > 0 && (
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 sm:px-2.5 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="all">All Services</option>
                <option value="general">General / Account Level</option>
                {servicesList.map((s, idx) => (
                  <option key={s.id || idx} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Resources List / Empty State */}
      {loading ? (
        <div className="py-8 flex flex-col items-center justify-center text-slate-400">
          <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
          <p className="text-sm sm:text-xs">Loading documents...</p>
        </div>
      ) : resources.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-slate-700 rounded-xl px-4 py-5 text-center bg-slate-50/50 dark:bg-slate-900/30">
          <p className="text-sm sm:text-xs font-medium text-slate-600 dark:text-slate-300">
            No documents uploaded yet
          </p>
          <p className="text-xs sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
            Click "Upload Document" above to attach files.
          </p>
        </div>
      ) : filteredResources.length === 0 ? (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center bg-white dark:bg-slate-900 text-slate-500 text-sm sm:text-xs">
          No documents match your search or filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredResources.map((resource) => {
            const catInfo = CATEGORY_CONFIG[resource.category] || CATEGORY_CONFIG.other;
            const isFromProspect = ownerType === 'client' && Boolean(resource.prospectId);

            return (
              <div
                key={resource.id}
                className="group p-3.5 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 transition-all shadow-sm hover:shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0">
                        {getFileIcon(resource.name, resource.fileType)}
                      </div>
                      <div className="min-w-0">
                        <h4
                          className="text-sm sm:text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
                          title={resource.title}
                        >
                          {resource.title}
                        </h4>
                        <p className="text-xs sm:text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {resource.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownload(resource)}
                        title="Download File"
                        className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 sm:p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Are you sure you want to delete "${resource.title}"?`)) {
                            handleDelete(resource.id, resource.title);
                          }
                        }}
                        disabled={deletingId === resource.id}
                        title="Delete Document"
                        className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 sm:p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md border ${catInfo.bg} ${catInfo.text} ${catInfo.border}`}
                    >
                      <Tag className="w-2.5 h-2.5" />
                      {catInfo.label}
                    </span>

                    {resource.serviceCategory && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        <Briefcase className="w-2.5 h-2.5 text-blue-500" />
                        {resource.serviceCategory}
                      </span>
                    )}

                    {isFromProspect && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/50">
                        <ArrowUpRight className="w-2.5 h-2.5" />
                        From Prospect Stage
                      </span>
                    )}
                  </div>

                  {resource.notes && (
                    <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 bg-slate-50 dark:bg-slate-900/50 p-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      {resource.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400">
                  <span>{formatBytes(resource.fileSize)}</span>
                  <span>{new Date(resource.uploadedAt || resource.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh]">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    Upload Resource Document
                  </h3>
                  <p className="text-xs sm:text-[11px] text-slate-500 truncate">
                    Attaching to: <strong className="text-slate-700 dark:text-slate-300">{ownerName}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Close upload modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveResource} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-sm sm:text-xs">
              {uploadError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {/* Drag & Drop File Zone */}
              <div>
                <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  File Attachment <span className="text-red-500">*</span>
                </label>
                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                    dragActive
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/20'
                      : uploadFile
                      ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-900/10'
                      : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/50 dark:bg-slate-900/30'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED_ACCEPT_ATTR}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelect(e.target.files[0]);
                      }
                    }}
                  />
                  {uploadFile ? (
                    <div className="flex items-center justify-center gap-2 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <div className="text-left min-w-0">
                        <p className="font-semibold text-sm sm:text-xs truncate max-w-[200px] sm:max-w-xs">{uploadFile.name}</p>
                        <p className="text-xs sm:text-[10px] text-slate-500">{formatBytes(uploadFile.size)}</p>
                      </div>
                      <span className="text-xs sm:text-[10px] underline ml-2 text-slate-500 hover:text-slate-700 shrink-0">Change</span>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                      <p className="font-medium text-slate-700 dark:text-slate-300">
                        Click or drag file here to upload
                      </p>
                      <p className="text-xs sm:text-[10px] text-slate-400 mt-0.5">
                        PDF, DOC/DOCX, XLS/XLSX, CSV, TXT, PNG, JPG, WEBP, GIF (Up to 10 MB)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Document Title */}
              <div>
                <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Document Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Website Redesign Quotation v1, SEO Audit Report"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Category */}
                <div>
                  <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Document Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                      <option key={key} value={key}>
                        {config.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Service Tagging */}
                <div>
                  <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Associated Service
                  </label>
                  {servicesList.length > 0 ? (
                    <select
                      value={serviceCategory}
                      onChange={(e) => setServiceCategory(e.target.value)}
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="">General / Account Level</option>
                      {servicesList.map((s, idx) => (
                        <option key={s.id || idx} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. Website Development, SEO"
                      value={serviceCategory}
                      onChange={(e) => setServiceCategory(e.target.value)}
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Notes / Brief Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Approved proposal document sent on WhatsApp, includes SEO audit breakdown."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsUploadOpen(false)}
                  disabled={isSubmitting}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting || !uploadFile}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white min-w-[100px]"
                >
                  {isSubmitting ? 'Uploading...' : 'Save Document'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
