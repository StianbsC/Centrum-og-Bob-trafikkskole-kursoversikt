export type Company = 'BOB' | 'Centrum';

export type StatusTone = 'full' | 'low' | 'open';

export interface RawCourse {
  company: Company;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Time range like "13:30 - 15:45" */
  time: string;
  title: string;
  location: string;
  price: string;
  /** Raw slot indicator: "Fullt", "1", "2", "3", "3+", or number */
  slots: string;
  /** Single class code or array of class codes */
  courseClass?: string;
  classes?: string[];
}

export interface GroupedCourse {
  id: string;
  company: Company;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Time range like "13:30 - 15:45" */
  time: string;
  title: string;
  location: string;
  price: string;
  classes: string[];
  /** Raw slots value ("Fullt", "1", "2", "3", "3+") */
  slots: string;
  /** Formatted Norwegian status label ("Fullt", "1 plass", "2 plasser", "3 plasser", "3+ plasser") */
  statusLabel: string;
  statusTone: StatusTone;
  isFull: boolean;
}

export interface CoursesPayload {
  courses: GroupedCourse[];
  fetchedAt: string;
  source: 'live' | 'fallback' | 'manual';
  warnings?: string[];
}

export type LayoutMode = 'wide-landscape' | 'compact-landscape' | 'portrait';

export interface ResponsiveMetrics {
  mode: LayoutMode;
  isPortrait: boolean;
  isWideLandscape: boolean;
  isCompactLandscape: boolean;
  hideSpotlight: boolean;
  spotlightCount: number;
  useCompactRowCard: boolean;
  targetRowHeight: number;
  rowGap: number;
}
