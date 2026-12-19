import { PresentationThemeId } from './types'

export interface PresentationTheme {
  id: PresentationThemeId
  name: string
  description: string
  isDark: boolean
  /** Hex colors WITHOUT # for PptxGenJS compatibility, plus # helpers */
  colors: {
    background: string
    surface: string
    surfaceAlt: string
    primary: string
    secondary: string
    accent: string
    textPrimary: string
    textSecondary: string
    textMuted: string
    border: string
    titleSlideBg: string
    titleSlideText: string
  }
  chartPalette: string[]
  fontHeading: string
  fontBody: string
}

export const PRESENTATION_THEMES: Record<PresentationThemeId, PresentationTheme> = {
  corporate: {
    id: 'corporate',
    name: 'Corporate Forest',
    description: 'Metron signature executive theme with crisp white slides and deep forest green accents.',
    isDark: false,
    colors: {
      background: '#FFFFFF',
      surface: '#F4F7F4',
      surfaceAlt: '#EAF5EE',
      primary: '#0D361C',
      secondary: '#107C41',
      accent: '#20B26B',
      textPrimary: '#0D1F14',
      textSecondary: '#3F4E45',
      textMuted: '#6B7280',
      border: '#DCE5DF',
      titleSlideBg: '#0D361C',
      titleSlideText: '#FFFFFF',
    },
    chartPalette: ['#107C41', '#0D361C', '#20B26B', '#0EA5E9', '#F59E0B', '#6366F1'],
    fontHeading: 'Segoe UI',
    fontBody: 'Segoe UI',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimalist Slate',
    description: 'Clean Swiss-inspired typography with generous whitespace and subtle slate borders.',
    isDark: false,
    colors: {
      background: '#FAFAFA',
      surface: '#FFFFFF',
      surfaceAlt: '#F4F4F5',
      primary: '#18181B',
      secondary: '#3F3F46',
      accent: '#0F766E',
      textPrimary: '#09090B',
      textSecondary: '#52525B',
      textMuted: '#71717A',
      border: '#E4E4E7',
      titleSlideBg: '#18181B',
      titleSlideText: '#FAFAFA',
    },
    chartPalette: ['#18181B', '#0F766E', '#52525B', '#0284C7', '#D97706', '#7C3AED'],
    fontHeading: 'Arial',
    fontBody: 'Arial',
  },
  modern: {
    id: 'modern',
    name: 'Modern Indigo',
    description: 'Contemporary SaaS aesthetic with crisp contrast and vibrant indigo-violet highlights.',
    isDark: false,
    colors: {
      background: '#FFFFFF',
      surface: '#F8FAFC',
      surfaceAlt: '#EEF2FF',
      primary: '#1E1B4B',
      secondary: '#4F46E5',
      accent: '#06B6D4',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      border: '#E2E8F0',
      titleSlideBg: '#1E1B4B',
      titleSlideText: '#FFFFFF',
    },
    chartPalette: ['#4F46E5', '#06B6D4', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'],
    fontHeading: 'Segoe UI',
    fontBody: 'Segoe UI',
  },
  academic: {
    id: 'academic',
    name: 'Academic Classic',
    description: 'Structured research & policy presentation style with navy, warm ivory, and burgundy.',
    isDark: false,
    colors: {
      background: '#FDFCF8',
      surface: '#F5F3EC',
      surfaceAlt: '#EAE6DA',
      primary: '#1E3A5F',
      secondary: '#8C2D19',
      accent: '#B45309',
      textPrimary: '#1C1917',
      textSecondary: '#44403C',
      textMuted: '#78716C',
      border: '#D6D3C9',
      titleSlideBg: '#1E3A5F',
      titleSlideText: '#FDFCF8',
    },
    chartPalette: ['#1E3A5F', '#8C2D19', '#B45309', '#2E6F40', '#475569', '#6D28D9'],
    fontHeading: 'Georgia',
    fontBody: 'Calibri',
  },
  analytics: {
    id: 'analytics',
    name: 'Business Analytics',
    description: 'High-clarity BI dashboard aesthetic optimized for KPIs, tables, and multi-series charts.',
    isDark: false,
    colors: {
      background: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF6FF',
      primary: '#0F172A',
      secondary: '#0284C7',
      accent: '#10B981',
      textPrimary: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#64748B',
      border: '#CBD5E1',
      titleSlideBg: '#0F172A',
      titleSlideText: '#F8FAFC',
    },
    chartPalette: ['#0284C7', '#10B981', '#F59E0B', '#6366F1', '#EF4444', '#14B8A6'],
    fontHeading: 'Segoe UI',
    fontBody: 'Segoe UI',
  },
  dark: {
    id: 'dark',
    name: 'Obsidian Dark',
    description: 'Sleek dark-mode keynote theme with emerald & cyan luminous accents.',
    isDark: true,
    colors: {
      background: '#0B1115',
      surface: '#131C22',
      surfaceAlt: '#19262E',
      primary: '#10B981',
      secondary: '#38BDF8',
      accent: '#34D399',
      textPrimary: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      border: '#26353F',
      titleSlideBg: '#06190C',
      titleSlideText: '#F8FAFC',
    },
    chartPalette: ['#34D399', '#38BDF8', '#A78BFA', '#FBBF24', '#F87171', '#2DD4BF'],
    fontHeading: 'Segoe UI',
    fontBody: 'Segoe UI',
  },
  light: {
    id: 'light',
    name: 'Airy Light',
    description: 'Bright, approachable daylight palette with soft mint-teal accents.',
    isDark: false,
    colors: {
      background: '#FFFFFF',
      surface: '#F7FAF9',
      surfaceAlt: '#E6F4F1',
      primary: '#0D9488',
      secondary: '#14B8A6',
      accent: '#F59E0B',
      textPrimary: '#134E4A',
      textSecondary: '#374151',
      textMuted: '#6B7280',
      border: '#D1EAE5',
      titleSlideBg: '#0F766E',
      titleSlideText: '#FFFFFF',
    },
    chartPalette: ['#0D9488', '#0284C7', '#F59E0B', '#6366F1', '#10B981', '#EC4899'],
    fontHeading: 'Segoe UI',
    fontBody: 'Segoe UI',
  },
}

export function getTheme(themeId?: PresentationThemeId): PresentationTheme {
  return PRESENTATION_THEMES[themeId || 'corporate'] || PRESENTATION_THEMES.corporate
}

export function listThemes(): PresentationTheme[] {
  return Object.values(PRESENTATION_THEMES)
}
