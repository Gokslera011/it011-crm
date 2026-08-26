/**
 * Minimalni skup design tokena za Phase 0.
 *
 * 07-UI-UX-SPECIFICATION.md par. 71 trazi centralno definisane tokene
 * i zabranjuje hardcode-ovanje proizvoljnih vrednosti po komponentama.
 *
 * Puna paleta, tipografska skala i semanticke boje definisu se u M2,
 * nakon odobrenog design system predloga.
 */

export interface DesignTokens {
  readonly spacing: Readonly<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string>>;
  readonly radius: Readonly<Record<'sm' | 'md' | 'lg', string>>;
  readonly fontFamily: Readonly<Record<'sans' | 'mono', string>>;
}

export const designTokens: DesignTokens = {
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
  },
  radius: {
    sm: '4px',
    md: '6px',
    lg: '10px',
  },
  fontFamily: {
    sans: "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif",
    mono: "'JetBrains Mono', 'Cascadia Mono', ui-monospace, monospace",
  },
};
