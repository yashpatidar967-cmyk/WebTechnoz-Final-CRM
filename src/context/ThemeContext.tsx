import React, { createContext, useContext, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
export type DesignStyle = 'default' | 'glass' | 'neumorphism' | 'bento';

export const DESIGN_STYLES: ReadonlyArray<{
  id: DesignStyle;
  name: string;
  shortName: string;
  tagline: string;
}> = [
  {
    id: 'default',
    name: 'Default Classic',
    shortName: 'Default',
    tagline: 'Clean standard CRM layout',
  },
  {
    id: 'glass',
    name: 'Glassmorphism',
    shortName: 'Glass',
    tagline: 'Frosted translucent depth',
  },
  {
    id: 'neumorphism',
    name: 'Neumorphism',
    shortName: 'Soft UI',
    tagline: 'Tactile sculpted surfaces',
  },
  {
    id: 'bento',
    name: 'Bento Grid',
    shortName: 'Bento',
    tagline: 'Modular asymmetric tiles',
  },
];

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  designStyle: DesignStyle;
  setDesignStyle: (style: DesignStyle) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
  designStyle: 'default',
  setDesignStyle: () => {},
});

const VALID_DESIGNS: DesignStyle[] = ['default', 'glass', 'neumorphism', 'bento'];

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wt_theme') as Theme | null;
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [designStyle, setDesignStyleState] = useState<DesignStyle>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wt_design_style') as DesignStyle | null;
      if (saved && VALID_DESIGNS.includes(saved)) return saved;
    }
    return 'default';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('wt_theme', theme);
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-design', designStyle);
    VALID_DESIGNS.forEach((d) => root.classList.remove(`design-${d}`));
    root.classList.add(`design-${designStyle}`);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wt_design_style', designStyle);
    }
  }, [designStyle]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const setDesignStyle = (newStyle: DesignStyle) => {
    if (VALID_DESIGNS.includes(newStyle)) {
      setDesignStyleState(newStyle);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme,
        designStyle,
        setDesignStyle,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
