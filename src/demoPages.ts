import bakery from '../demo/pages/bakery.html?raw';
import newsletter from '../demo/pages/newsletter.html?raw';
import events from '../demo/pages/events.html?raw';
import type { DemoName } from './types';

export const DEMO_HTML: Record<DemoName, string> = { bakery, newsletter, events };
