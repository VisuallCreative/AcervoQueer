export type ContentWarningType = 'none' | 'plus18' | 'strong_scenes' | 'both';

export const CONTENT_WARNING_OPTIONS: ReadonlyArray<{
  value: ContentWarningType;
  label: string;
}> = [
  { value: 'none', label: 'Sem aviso' },
  { value: 'plus18', label: '+18 (conteúdo adulto)' },
  { value: 'strong_scenes', label: 'Cenas fortes / sensíveis' },
  { value: 'both', label: '+18 e cenas fortes' },
];

export function normalizeContentWarning(raw: unknown): ContentWarningType {
  if (raw === 'plus18' || raw === 'strong_scenes' || raw === 'both') {
    return raw;
  }
  return 'none';
}

export function hasContentWarning(warning?: ContentWarningType | null): boolean {
  return warning === 'plus18' || warning === 'strong_scenes' || warning === 'both';
}

export function getContentWarningBadge(warning?: ContentWarningType | null): string | null {
  switch (warning) {
    case 'plus18':
      return '+18';
    case 'strong_scenes':
      return 'Cenas fortes';
    case 'both':
      return '+18 · Cenas fortes';
    default:
      return null;
  }
}

export function getContentWarningTitle(warning?: ContentWarningType | null): string {
  switch (warning) {
    case 'plus18':
      return 'Aviso de conteúdo: +18';
    case 'strong_scenes':
      return 'Aviso de cenas fortes';
    case 'both':
      return 'Aviso de conteúdo: +18 e cenas fortes';
    default:
      return '';
  }
}

export function getContentWarningDescription(
  warning?: ContentWarningType | null,
  customNote?: string
): string {
  const cleanNote = (customNote || '').trim();
  if (cleanNote) return cleanNote;
  switch (warning) {
    case 'plus18':
      return 'Esta obra é indicada para maiores de 18 anos.';
    case 'strong_scenes':
      return 'Esta obra pode conter cenas fortes ou temas sensíveis.';
    case 'both':
      return 'Obra indicada para maiores de 18 anos, podendo conter cenas fortes ou temas sensíveis.';
    default:
      return '';
  }
}
