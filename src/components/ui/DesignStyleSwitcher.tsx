import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutGrid,
  Layers,
  Sparkles,
  Box,
  Check,
  ChevronDown,
  Palette,
} from 'lucide-react';
import { useTheme, DesignStyle, DESIGN_STYLES } from '../../context/ThemeContext';

interface DesignStyleSwitcherProps {
  variant?: 'header' | 'panel' | 'drawer';
  className?: string;
}

const STYLE_ICONS: Record<DesignStyle, React.FC<{ className?: string }>> = {
  default: Layers,
  glass: Sparkles,
  neumorphism: Box,
  bento: LayoutGrid,
};

/** Miniature visual swatch illustrating each design concept */
const StylePreviewSwatch: React.FC<{ styleId: DesignStyle; isDark: boolean }> = ({
  styleId,
  isDark,
}) => {
  if (styleId === 'glass') {
    return (
      <div
        className={`w-10 h-7 rounded-lg p-1 flex items-center gap-1 overflow-hidden shrink-0 border ${
          isDark
            ? 'bg-gradient-to-br from-blue-600/40 via-slate-900 to-cyan-500/35 border-white/20'
            : 'bg-gradient-to-br from-sky-200 via-indigo-100 to-cyan-100 border-white/80'
        }`}
      >
        <div
          className={`w-3.5 h-full rounded-[4px] border ${
            isDark
              ? 'bg-white/15 border-white/25 backdrop-blur-xs'
              : 'bg-white/65 border-white/90 backdrop-blur-xs'
          }`}
        />
        <div className="flex-1 h-full flex flex-col gap-0.5">
          <div
            className={`flex-1 rounded-[3px] border ${
              isDark ? 'bg-white/15 border-white/20' : 'bg-white/60 border-white/85'
            }`}
          />
          <div
            className={`h-1.5 rounded-[2px] ${
              isDark ? 'bg-blue-400/50' : 'bg-blue-500/45'
            }`}
          />
        </div>
      </div>
    );
  }

  if (styleId === 'neumorphism') {
    return (
      <div
        className="w-10 h-7 rounded-lg p-1.5 flex items-center gap-1 shrink-0"
        style={{
          backgroundColor: isDark ? '#171F2E' : '#E6ECF4',
          boxShadow: isDark
            ? 'inset 2px 2px 4px rgba(5,8,15,0.8), inset -2px -2px 4px rgba(45,58,82,0.45)'
            : 'inset 2px 2px 4px rgba(163,177,198,0.55), inset -2px -2px 4px rgba(255,255,255,0.9)',
        }}
      >
        <div
          className="w-3.5 h-full rounded-[4px]"
          style={{
            backgroundColor: isDark ? '#171F2E' : '#E6ECF4',
            boxShadow: isDark
              ? '2px 2px 4px rgba(5,8,15,0.85), -1.5px -1.5px 3px rgba(45,58,82,0.5)'
              : '2px 2px 4px rgba(163,177,198,0.6), -1.5px -1.5px 3px rgba(255,255,255,0.95)',
          }}
        />
        <div
          className="flex-1 h-full rounded-[4px]"
          style={{
            backgroundColor: isDark ? '#171F2E' : '#E6ECF4',
            boxShadow: isDark
              ? '2px 2px 4px rgba(5,8,15,0.85), -1.5px -1.5px 3px rgba(45,58,82,0.5)'
              : '2px 2px 4px rgba(163,177,198,0.6), -1.5px -1.5px 3px rgba(255,255,255,0.95)',
          }}
        />
      </div>
    );
  }

  if (styleId === 'bento') {
    return (
      <div
        className={`w-10 h-7 rounded-lg p-1 grid grid-cols-3 grid-rows-2 gap-0.5 shrink-0 border ${
          isDark
            ? 'bg-[#070B14] border-slate-700/80'
            : 'bg-[#EEF1F6] border-slate-300/80'
        }`}
      >
        <div
          className={`row-span-2 rounded-[4px] ${
            isDark ? 'bg-blue-500/35 border border-blue-400/35' : 'bg-blue-500/20 border border-blue-400/40'
          }`}
        />
        <div
          className={`col-span-2 rounded-[3px] ${
            isDark ? 'bg-[#151E30] border border-slate-700' : 'bg-white border border-slate-200'
          }`}
        />
        <div
          className={`rounded-[3px] ${
            isDark ? 'bg-[#151E30] border border-slate-700' : 'bg-white border border-slate-200'
          }`}
        />
        <div
          className={`rounded-[3px] ${
            isDark ? 'bg-[#151E30] border border-slate-700' : 'bg-white border border-slate-200'
          }`}
        />
      </div>
    );
  }

  // Default classic swatch
  return (
    <div
      className={`w-10 h-7 rounded-lg p-1 flex items-center gap-1 shrink-0 border ${
        isDark
          ? 'bg-[#0B1220] border-[#334155]'
          : 'bg-[#F8FAFC] border-[#CBD5E1]'
      }`}
    >
      <div
        className={`w-2.5 h-full rounded-[3px] ${
          isDark ? 'bg-[#1E293B]' : 'bg-white border border-[#E2E8F0]'
        }`}
      />
      <div className="flex-1 h-full flex flex-col gap-0.5">
        <div
          className={`h-2 rounded-[2px] ${
            isDark ? 'bg-[#1E293B]' : 'bg-white border border-[#E2E8F0]'
          }`}
        />
        <div
          className={`flex-1 rounded-[2px] ${
            isDark ? 'bg-[#1E293B]' : 'bg-white border border-[#E2E8F0]'
          }`}
        />
      </div>
    </div>
  );
};

export const DesignStyleSwitcher: React.FC<DesignStyleSwitcherProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { designStyle, setDesignStyle, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activeMeta =
    DESIGN_STYLES.find((s) => s.id === designStyle) || DESIGN_STYLES[0];
  const ActiveIcon = STYLE_ICONS[designStyle];

  // 1. Settings full 4-card visual panel
  if (variant === 'panel') {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 ${className}`}>
        {DESIGN_STYLES.map((style) => {
          const isSelected = designStyle === style.id;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => setDesignStyle(style.id)}
              data-crm-style-option={style.id}
              data-selected={isSelected ? 'true' : 'false'}
              className={`group text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                isSelected
                  ? 'bg-[#EFF6FF] dark:bg-blue-500/15 border-[#2563EB] dark:border-blue-400 ring-2 ring-[#2563EB]/20'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#93C5FD] dark:hover:border-blue-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <StylePreviewSwatch styleId={style.id} isDark={isDark} />
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <div>
                <p
                  className={`text-xs font-bold leading-snug ${
                    isSelected
                      ? 'text-[#2563EB] dark:text-blue-300'
                      : 'text-[#0F172A] dark:text-[#F8FAFC]'
                  }`}
                >
                  {style.name}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
                  {style.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  // 2. Mobile drawer compact 2x2 switcher
  if (variant === 'drawer') {
    return (
      <div className={`space-y-2 ${className}`}>
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
            UI Design Concept
          </span>
          <span className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400">
            {activeMeta.shortName}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {DESIGN_STYLES.map((style) => {
            const Icon = STYLE_ICONS[style.id];
            const isSelected = designStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => setDesignStyle(style.id)}
                data-crm-style-option={style.id}
                data-selected={isSelected ? 'true' : 'false'}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer min-h-[38px] ${
                  isSelected
                    ? 'bg-[#EFF6FF] dark:bg-blue-500/20 border-[#2563EB] dark:border-blue-400 text-[#2563EB] dark:text-blue-300'
                    : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{style.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. Header compact trigger + floating design popover
  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Change CRM design style (current: ${activeMeta.name})`}
        title={`Design Concept: ${activeMeta.name}`}
        data-crm-design-trigger="true"
        className={`inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
          designStyle !== 'default'
            ? 'bg-[#EFF6FF] dark:bg-blue-500/15 border-[#BFDBFE] dark:border-blue-500/40 text-[#2563EB] dark:text-blue-300'
            : 'bg-[#F8FAFC] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white hover:border-[#CBD5E1] dark:hover:border-[#475569]'
        }`}
      >
        <ActiveIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
        <span className="hidden xl:inline">{activeMeta.shortName}</span>
        <ChevronDown
          className={`hidden sm:block w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          data-crm-dropdown="true"
          className="fixed right-3 top-[60px] sm:absolute sm:right-0 sm:top-full sm:mt-2 w-[276px] sm:w-[292px] bg-[#FFFFFF] dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-[#334155] p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-2 pt-1 pb-2 border-b border-[#F1F5F9] dark:border-[#334155] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                CRM Design Concept
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Transforms every module & component
              </p>
            </div>
            <Palette className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
          </div>

          <div className="mt-2 space-y-1">
            {DESIGN_STYLES.map((style) => {
              const isSelected = designStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setDesignStyle(style.id);
                    setOpen(false);
                  }}
                  data-crm-style-option={style.id}
                  data-selected={isSelected ? 'true' : 'false'}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#EFF6FF] dark:bg-blue-500/15 border-[#BFDBFE] dark:border-blue-500/40'
                      : 'border-transparent hover:bg-[#F8FAFC] dark:hover:bg-[#253247]/70'
                  }`}
                >
                  <StylePreviewSwatch styleId={style.id} isDark={isDark} />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold leading-tight truncate ${
                        isSelected
                          ? 'text-[#2563EB] dark:text-blue-300'
                          : 'text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {style.name}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                      {style.tagline}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
