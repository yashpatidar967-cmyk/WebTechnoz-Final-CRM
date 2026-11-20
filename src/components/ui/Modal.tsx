import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <div
      data-crm-modal-backdrop="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        data-crm-modal="true"
        className={`relative w-full ${maxWidthClasses[maxWidth]} bg-white dark:bg-[#1E293B] rounded-xl sm:rounded-2xl shadow-xl border border-[#E2E8F0] dark:border-[#334155] overflow-hidden z-10 flex flex-col max-h-[92dvh] sm:max-h-[90vh] animate-in fade-in zoom-in-95 duration-150`}
      >
        {/* Header */}
        <div
          data-crm-modal-header="true"
          className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between bg-white dark:bg-[#1E293B] shrink-0"
        >
          <div className="pr-2 min-w-0">
            <h3 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight leading-snug">{title}</h3>
            {description && (
              <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 line-clamp-2">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#253247] transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm sm:text-base text-[#0F172A] dark:text-[#F8FAFC]">
          {children}
        </div>
      </div>
    </div>
  );
};
