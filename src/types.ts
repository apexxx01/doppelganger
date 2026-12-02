import type { BestiaryEntry } from './core/bestiary';

export type DemoName = 'bakery' | 'newsletter' | 'events';

export type AppState =
  | { phase: 'idle' }
  | { phase: 'loading'; cleanHtml: string; label: string }
  | {
      phase: 'audited';
      cleanHtml: string;
      label: string;
      entries: BestiaryEntry[];
      selectedRuleId: string | null;
      sliderPosition: number;
    }
  | { phase: 'error'; message: string };
