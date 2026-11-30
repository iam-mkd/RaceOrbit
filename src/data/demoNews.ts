/**
 * Fictional news for the prototype. Invented headlines about the demo
 * calendar; no real people, teams or events. Always shown labelled FICTIONAL.
 */
export interface NewsItem {
  id: string;
  headline: string;
  circuitId: string | null;
  fictional: true;
}

export const DEMO_NEWS: readonly NewsItem[] = [
  { id: 'n1', headline: 'Demo calendar adds a night session at Lusail', circuitId: 'lusail', fictional: true },
  { id: 'n2', headline: 'Fresh asphalt for the demo round at Suzuka', circuitId: 'suzuka', fictional: true },
  { id: 'n3', headline: 'Rain expected for the demo weekend at Spa-Francorchamps', circuitId: 'spa', fictional: true },
  { id: 'n4', headline: 'Rookie Noa Quillfeather tops a fictional test day', circuitId: null, fictional: true },
];
