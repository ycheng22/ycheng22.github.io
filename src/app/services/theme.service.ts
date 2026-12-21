import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';
const THEME_COLOR: Record<Theme, string> = { light: '#ffffff', dark: '#0f172a' };

// Light/dark theme. The inline script in index.html applies the saved or system theme
// before first paint; this service starts from that state. Until the user picks a theme
// with toggle(), it follows the system setting live.
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly themeSignal = signal<Theme>(
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  readonly theme = this.themeSignal.asReadonly();

  constructor() {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener('change', (e) => {
      if (this.savedTheme() === null) {
        this.apply(e.matches ? 'dark' : 'light');
      }
    });
  }

  toggle(): void {
    const next: Theme = this.themeSignal() === 'dark' ? 'light' : 'dark';
    this.apply(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode / blocked): the choice lasts for this page view only
    }
  }

  private apply(theme: Theme): void {
    this.themeSignal.set(theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  }

  private savedTheme(): Theme | null {
    try {
      const t = localStorage.getItem(STORAGE_KEY);
      return t === 'light' || t === 'dark' ? t : null;
    } catch {
      return null;
    }
  }
}
