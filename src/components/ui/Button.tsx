import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  // CRITICAL RULE: Primary button MUST be #2563EB with hover #1D4ED8 and active #1E40AF. NEVER black/gray-900!
  const baseClasses = 'inline-flex items-center justify-center font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizeClasses = {
    sm: 'text-sm sm:text-xs px-3 py-2 sm:px-2.5 sm:py-1.5 gap-1.5 min-h-[42px] sm:min-h-[32px]',
    md: 'text-sm px-4 py-2.5 sm:py-2 gap-2 min-h-[44px] sm:min-h-[38px]',
    lg: 'text-base px-5 py-3 sm:py-2.5 gap-2.5 min-h-[48px] sm:min-h-[44px]',
  };

  const variantClasses = {
    // Primary: #2563EB with text white, hover #1D4ED8, active #1E40AF
    primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white shadow-xs focus:ring-[#2563EB]',
    // Secondary: White bg, subtle gray border, dark text, neutral hover
    secondary: 'bg-white dark:bg-[#1E293B] hover:bg-[#F8FAFC] dark:hover:bg-[#253247] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#334155] shadow-xs focus:ring-[#2563EB]',
    // Outline: Transparent bg, blue border, blue text
    outline: 'bg-transparent border border-[#2563EB] dark:border-blue-400 text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-[#1E3A5F]/50 focus:ring-[#2563EB]',
    // Danger: #DC2626 Danger red
    danger: 'bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-white shadow-xs focus:ring-[#DC2626]',
    // Ghost: Subtle hover
    ghost: 'bg-transparent hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] focus:ring-[#E2E8F0] dark:focus:ring-[#334155]',
  };

  return (
    <button
      data-crm-btn={variant}
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      <span>{children}</span>
    </button>
  );
};
