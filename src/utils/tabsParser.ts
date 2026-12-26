import { HIDDEN_COURSE_CLASSES } from '../config/courseFilter.ts';
import type { Company, GroupedCourse, RawCourse, StatusTone } from '../types/course.ts';

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&ndash;': '–',
  '&mdash;': '—',
  '&aelig;': 'æ',
  '&AElig;': 'Æ',
  '&oslash;': 'ø',
  '&Oslash;': 'Ø',
  '&aring;': 'å',
  '&Aring;': 'Å',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&[a-zA-Z]+;|&#\d+;|&#x[0-9a-fA-F]+;/g, (entity) => {
      if (entity in HTML_ENTITIES) return HTML_ENTITIES[entity];
      if (entity.startsWith('&#x') || entity.startsWith('&#X')) {
        const code = Number.parseInt(entity.slice(3, -1), 16);
        return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : entity;
      }
      if (entity.startsWith('&#')) {
        const code = Number.parseInt(entity.slice(2, -1), 10);
        return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : entity;
      }
      return entity;
    })
    .replace(/\u00a0/g, ' ');
}

export function stripHtml(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes long legal company names and verbose driving directions from
 * TABSweb location strings so only clean street/city addresses appear.
 */
export function sanitizeLocation(raw: string): string {
  if (!raw) return '';
  let clean = decodeHtmlEntities(raw).split('(')[0].trim();

  clean = clean
    .replace(/^Centrum\s+Bærland\s+Trafikkskole(\s+AS)?,?\s*/i, '')
    .replace(/^Centrum\s+Trafikkskoler(\s+AS)?,?\s*/i, '')
    .replace(/^Bob\s+Trafikkskole\s+avd\.?\s*Tønsberg(\s+AS)?,?\s*/i, '')
    .replace(/^BOB\s+Trafikkskole(\s+AS)?,?\s*/i, '')
    .replace(/^BOB\s+Tungbil,?\s*/i, '')
    .replace(/Snorresgate/gi, 'Snorres gate')
    .replace(/\s+/g, ' ')
    .replace(/,\s*$/, '')
    .trim();

  return clean;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

/**
 * Parses Norwegian TABSweb date strings like "Tir, 05.01.27" or "05.01.2027"
 * into ISO YYYY-MM-DD format, rejecting impossible calendar dates like Feb 31.
 */
export function parseNorwegianDateToIso(dateRaw: string): string | null {
  if (typeof dateRaw !== 'string') return null;
  const trimmed = dateRaw.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const y = Number.parseInt(isoMatch[1], 10);
    const m = Number.parseInt(isoMatch[2], 10);
    const d = Number.parseInt(isoMatch[3], 10);
    return isValidCalendarDate(y, m, d) ? trimmed : null;
  }

  const match = trimmed.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if (!match) return null;

  const dayNum = Number.parseInt(match[1], 10);
  const monthNum = Number.parseInt(match[2], 10);
  const yearStr = match[3].length === 2 ? `20${match[3]}` : match[3];
  const yearNum = Number.parseInt(yearStr, 10);
  if (!isValidCalendarDate(yearNum, monthNum, dayNum)) return null;

  const day = String(dayNum).padStart(2, '0');
  const month = String(monthNum).padStart(2, '0');
  return `${yearNum}-${month}-${day}`;
}

export function normalizeTimeRange(timeRaw: string): string {
  return decodeHtmlEntities(timeRaw)
    .replace(/^kl\.?\s*/i, '')
    .replace(/\s*-\s*/g, ' – ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatSlotStatus(slotsRaw: string): {
  slots: string;
  statusLabel: string;
  statusTone: StatusTone;
  isFull: boolean;
} {
  const normalized = (slotsRaw || '').trim();
  const lower = normalized.toLowerCase();

  if (
    lower === 'fullt' ||
    lower === '0' ||
    lower.includes('fullt') ||
    lower.includes('utsolgt')
  ) {
    return {
      slots: 'Fullt',
      statusLabel: 'Fullt',
      statusTone: 'full',
      isFull: true,
    };
  }

  if (normalized.includes('+')) {
    const numMatch = normalized.match(/\d+/);
    const num = numMatch ? numMatch[0] : '3';
    return {
      slots: `${num}+`,
      statusLabel: `${num}+ plasser`,
      statusTone: 'open',
      isFull: false,
    };
  }

  const numMatch = normalized.match(/\d+/);
  if (numMatch) {
    const count = Number.parseInt(numMatch[0], 10);
    if (count <= 0) {
      return {
        slots: 'Fullt',
        statusLabel: 'Fullt',
        statusTone: 'full',
        isFull: true,
      };
    }
    if (count === 1) {
      return {
        slots: '1',
        statusLabel: '1 plass',
        statusTone: 'low',
        isFull: false,
      };
    }
    if (count === 2) {
      return {
        slots: '2',
        statusLabel: '2 plasser',
        statusTone: 'low',
        isFull: false,
      };
    }
    return {
      slots: String(count),
      statusLabel: `${count} plasser`,
      statusTone: 'open',
      isFull: false,
    };
  }

  return {
    slots: '3+',
    statusLabel: '3+ plasser',
    statusTone: 'open',
    isFull: false,
  };
}

/**
 * Parses a TABSweb kursoversikt HTML document for a given company ("BOB" or "Centrum").
 */
export function parseTabsHtml(html: string, company: Company): RawCourse[] {
  const rows = [
    ...html.matchAll(
      /<tr[^>]*class="[^"]*tabs-course-course-row[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi,
    ),
  ];

  const courses: RawCourse[] = [];

  for (const match of rows) {
    const tr = match[0];
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => x[1]);
    if (tds.length < 4) continue;

    const courseClass = stripHtml(tds[0] || '');
    const dateTd = tds[1] || '';
    const dateRaw = stripHtml(
      dateTd.match(/tabs-course-date[^>]*>([\s\S]*?)<\/span>/i)?.[1] || dateTd,
    );
    const timeRaw = stripHtml(
      dateTd.match(/tabs-course-time[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '',
    );

    const isoDate = parseNorwegianDateToIso(dateRaw);
    if (!isoDate) continue;

    const nameTd = tds[2] || '';
    const locMatch = nameTd.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const location = sanitizeLocation(locMatch ? stripHtml(locMatch[1]) : '');
    const title = stripHtml(
      nameTd
        .replace(/<p[^>]*>[\s\S]*?<\/p>/gi, '')
        .replace(/<span[^>]*class="[^"]*sr-only[^"]*"[^>]*>[\s\S]*?<\/span>/gi, ''),
    );

    if (!title) continue;

    const price = stripHtml(
      (tds[3] || '').replace(
        /<span[^>]*class="[^"]*sr-only[^"]*"[^>]*>[\s\S]*?<\/span>/gi,
        '',
      ),
    );

    const bookingTd = tds[4] || '';
    const slotsMatch = bookingTd.match(/tabs-course-free-slots[^>]*>([\s\S]*?)<\/span>/i);
    const isFull =
      /\bfullt\b/i.test(bookingTd) ||
      /tabs-course-booking-btn-disabled/i.test(bookingTd);
    const slots = isFull ? 'Fullt' : slotsMatch ? stripHtml(slotsMatch[1]) : '3+';

    courses.push({
      company,
      date: isoDate,
      time: normalizeTimeRange(timeRaw),
      title,
      location,
      price,
      slots,
      courseClass,
    });
  }

  return courses;
}

const CLASS_ORDER = [
  'TG',
  'B',
  'BAut',
  'B96',
  'BE',
  'A1',
  'A2',
  'A',
  'C1',
  'C',
  'C1E',
  'CE',
  'D1',
  'D',
  'D1E',
  'DE',
  'YDG',
  'YDP',
  'EYDG',
  'EYDP',
];

function sortClasses(classes: string[]): string[] {
  return [...classes].sort((a, b) => {
    const ia = CLASS_ORDER.indexOf(a);
    const ib = CLASS_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'nb');
  });
}

function slotRank(slots: string): number {
  const info = formatSlotStatus(slots);
  if (info.isFull) return 0;
  if (info.slots.includes('+')) return 99;
  const n = Number.parseInt(info.slots, 10);
  return Number.isFinite(n) ? n : 10;
}

/**
 * Returns local calendar date string YYYY-MM-DD for a given Date.
 */
export function getLocalIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parsePriceNumber(priceStr: string): number | null {
  const digits = priceStr.replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) ? num : null;
}

function formatPriceRange(prices: string[]): string {
  const unique = [...new Set(prices.map((p) => p.trim()).filter(Boolean))];
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];

  const nums = unique
    .map(parsePriceNumber)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);

  if (nums.length >= 2 && nums[0] !== nums[nums.length - 1]) {
    const low = nums[0].toLocaleString('nb-NO').replace(/\u00a0/g, ' ');
    return `Fra ${low} kr`;
  }
  return unique[0];
}

/**
 * Filters past courses (date >= todayIso), groups identical multi-class entries
 * on the same company/date/time/title/location, and sorts chronologically.
 */
export function processCourses(
  rawCourses: RawCourse[],
  todayIso: string = getLocalIsoDate(),
): GroupedCourse[] {
  const grouped = new Map<string, GroupedCourse & { _prices: string[] }>();

  for (const item of rawCourses) {
    const isoDate = parseNorwegianDateToIso(item.date);
    if (!isoDate || isoDate < todayIso) continue;

    const company: Company = item.company === 'Centrum' ? 'Centrum' : 'BOB';
    const cleanTime = normalizeTimeRange(item.time || '');
    const cleanTitle = decodeHtmlEntities(item.title || '').replace(/\s+/g, ' ').trim();
    const cleanLocation = sanitizeLocation(item.location || '');
    const cleanPrice = decodeHtmlEntities(item.price || '').replace(/\s+/g, ' ').trim();

    if (!cleanTitle) continue;

    const incomingClasses = (
      item.classes && item.classes.length > 0
        ? item.classes
        : item.courseClass
          ? [item.courseClass]
          : []
    )
      .map((c) => c.trim())
      .filter(Boolean);

    const key = [
      company,
      isoDate,
      cleanTime.toLowerCase(),
      cleanTitle.toLowerCase(),
      cleanLocation.toLowerCase(),
    ].join('|');

    const statusInfo = formatSlotStatus(item.slots);
    const existing = grouped.get(key);

    if (!existing) {
      grouped.set(key, {
        id: key,
        company,
        date: isoDate,
        time: cleanTime,
        title: cleanTitle,
        location: cleanLocation,
        price: cleanPrice,
        _prices: cleanPrice ? [cleanPrice] : [],
        classes: sortClasses([...new Set(incomingClasses)]),
        slots: statusInfo.slots,
        statusLabel: statusInfo.statusLabel,
        statusTone: statusInfo.statusTone,
        isFull: statusInfo.isFull,
      });
    } else {
      const mergedClasses = sortClasses([
        ...new Set([...existing.classes, ...incomingClasses]),
      ]);
      existing.classes = mergedClasses;
      if (cleanPrice) {
        existing._prices.push(cleanPrice);
        existing.price = formatPriceRange(existing._prices);
      }
      // If any grouped class entry has more open slots, reflect the open availability
      if (slotRank(item.slots) > slotRank(existing.slots)) {
        existing.slots = statusInfo.slots;
        existing.statusLabel = statusInfo.statusLabel;
        existing.statusTone = statusInfo.statusTone;
        existing.isFull = statusInfo.isFull;
      }
    }
  }

  return [...grouped.values()]
    .map(({ _prices: _ignored, ...course }) => course)
    .sort(compareCoursesChronologically);
}

/**
 * Chronological course comparator (date, then time). On identical date/time slots,
 * lists Centrum before BOB so shared courses subtly lead with Centrum.
 */
export function compareCoursesChronologically(
  a: Pick<GroupedCourse, 'date' | 'time' | 'company' | 'title'>,
  b: Pick<GroupedCourse, 'date' | 'time' | 'company' | 'title'>,
): number {
  const dateDiff = a.date.localeCompare(b.date);
  if (dateDiff !== 0) return dateDiff;
  const timeDiff = a.time.localeCompare(b.time);
  if (timeDiff !== 0) return timeDiff;
  if (a.company !== b.company) return a.company === 'Centrum' ? -1 : 1;
  return a.title.localeCompare(b.title, 'nb');
}

/**
 * Normalized set of certificate codes hidden from the signage screen.
 * Configured in src/config/courseFilter.ts (HIDDEN_COURSE_CLASSES).
 */
export const HEAVY_VEHICLE_CLASSES = new Set(
  HIDDEN_COURSE_CLASSES.map((cls) => cls.trim().toUpperCase()),
);

/**
 * Filters out courses that only belong to heavy-vehicle / YSK certificates
 * (C1, C, C1E, CE, D1, D, D1E, DE, YDG, YDP, EYDG, EYDP) and strips heavy
 * certificate tags from mixed courses (e.g. "B96 · BE · D1E" -> "B96 · BE").
 */
export function filterHeavyVehicleCourses(
  courses: GroupedCourse[],
  includeHeavyCourses = false,
): GroupedCourse[] {
  if (includeHeavyCourses) return courses;

  const filtered: GroupedCourse[] = [];
  for (const course of courses) {
    if (course.classes.length === 0) {
      filtered.push(course);
      continue;
    }

    const remainingClasses = course.classes.filter(
      (cls) => !HEAVY_VEHICLE_CLASSES.has(cls.trim().toUpperCase()),
    );
    if (remainingClasses.length === 0) {
      continue;
    }

    if (remainingClasses.length === course.classes.length) {
      filtered.push(course);
    } else {
      filtered.push({ ...course, classes: remainingClasses });
    }
  }

  return filtered;
}

/**
 * Filters courses based on which driving schools are toggled visible on screen.
 */
export function filterCoursesByCompany(
  courses: GroupedCourse[],
  showCentrum: boolean,
  showBob: boolean,
): GroupedCourse[] {
  if (showCentrum && showBob) return courses;
  return courses.filter(
    (c) => (c.company === 'Centrum' && showCentrum) || (c.company === 'BOB' && showBob),
  );
}

/**
 * Returns true if the course has not yet taken place relative to `now`
 * (filters out past calendar dates and today's courses whose end/start time has passed).
 */
export function isCourseUpcomingNow(
  course: Pick<GroupedCourse, 'date' | 'time'>,
  now: Date = new Date(),
): boolean {
  const todayIso = getLocalIsoDate(now);
  if (course.date < todayIso) return false;
  if (course.date > todayIso) return true;

  const timeMatches = [...(course.time || '').matchAll(/\b(\d{1,2}):(\d{2})\b/g)];
  if (timeMatches.length === 0) return true;

  // Use end time when a range like "09:00 – 12:00" is given, otherwise start time
  const cutoffMatch = timeMatches[timeMatches.length - 1];
  const hours = Number.parseInt(cutoffMatch[1], 10);
  const minutes = Number.parseInt(cutoffMatch[2], 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return true;

  const cutoffTotalMinutes = hours * 60 + minutes;
  const nowTotalMinutes = now.getHours() * 60 + now.getMinutes();
  return nowTotalMinutes < cutoffTotalMinutes;
}

/**
 * Selects up to N upcoming open courses (strictly excluding "Fullt") in strict
 * chronological order, ensuring both Centrum and BOB are represented whenever
 * both schools have open courses and at least 2 spotlight slots are shown.
 */
export function selectSpotlightCourses(
  courses: GroupedCourse[],
  limit = 3,
): GroupedCourse[] {
  const cap = Math.max(0, limit);
  if (cap === 0) return [];

  const open = courses.filter((c) => !c.isFull);
  if (open.length === 0) return [];

  const selected = open.slice(0, cap);
  if (cap >= 2 && selected.length === cap) {
    if (!selected.some((c) => c.company === 'Centrum')) {
      const firstOpenCentrum = open.find((c) => c.company === 'Centrum');
      if (firstOpenCentrum) {
        selected[cap - 1] = firstOpenCentrum;
      }
    } else if (!selected.some((c) => c.company === 'BOB')) {
      const firstOpenBob = open.find((c) => c.company === 'BOB');
      if (firstOpenBob) {
        selected[cap - 1] = firstOpenBob;
      }
    }
  }

  return selected.sort(compareCoursesChronologically);
}

/**
 * Formats an ISO date (YYYY-MM-DD) into Norwegian weekday, day, month, and short date.
 */
const NORWEGIAN_WEEKDAYS_SHORT = ['Søn', 'Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør'];
const NORWEGIAN_MONTHS_SHORT = [
  'jan',
  'feb',
  'mar',
  'apr',
  'mai',
  'jun',
  'jul',
  'aug',
  'sep',
  'okt',
  'nov',
  'des',
];

export function formatCourseDateParts(isoDate: string): {
  weekday: string;
  dayNum: string;
  monthShort: string;
  shortDate: string;
  fullShort: string;
} {
  const parts = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return {
      weekday: '',
      dayNum: isoDate,
      monthShort: '',
      shortDate: isoDate,
      fullShort: isoDate,
    };
  }
  const [year, month, day] = parts;
  const dt = new Date(year, month - 1, day);
  const weekday = NORWEGIAN_WEEKDAYS_SHORT[dt.getDay()] || '';
  const dayNum = String(day).padStart(2, '0');
  const monthShort = NORWEGIAN_MONTHS_SHORT[month - 1] || '';
  const monthNum = String(month).padStart(2, '0');
  const yrShort = String(year).slice(-2);

  return {
    weekday,
    dayNum,
    monthShort,
    shortDate: `${day}. ${monthShort}`,
    fullShort: `${weekday} ${dayNum}.${monthNum}.${yrShort}`,
  };
}

/**
 * Parses uploaded or pasted JSON or raw TABSweb HTML into RawCourse[].
 */
export function parseManualImport(
  content: string,
  defaultCompany: Company = 'BOB',
): RawCourse[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { courses?: unknown }).courses)
        ? (parsed as { courses: unknown[] }).courses
        : [];

    return list
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => {
        const companyRaw = String(item.company || defaultCompany).toLowerCase();
        const company: Company =
          companyRaw.includes('centrum') || companyRaw.includes('tut')
            ? 'Centrum'
            : 'BOB';
        return {
          company,
          date: String(item.date || ''),
          time: String(item.time || ''),
          title: String(item.title || ''),
          location: String(item.location || ''),
          price: String(item.price || ''),
          slots: String(item.slots ?? '3+'),
          courseClass: item.courseClass ? String(item.courseClass) : undefined,
          classes: Array.isArray(item.classes)
            ? item.classes.map((c) => String(c))
            : undefined,
        };
      });
  }

  // Detect company automatically from TABSweb HTML if present
  let inferredCompany = defaultCompany;
  if (/centrum|tut-tut/i.test(trimmed) && !/bobtrafikkskole/i.test(trimmed)) {
    inferredCompany = 'Centrum';
  } else if (/bobtrafikkskole|bob tungbil/i.test(trimmed)) {
    inferredCompany = 'BOB';
  }

  return parseTabsHtml(trimmed, inferredCompany);
}

/**
 * Runtime validator/sanitizer for pre-grouped course arrays coming from
 * untrusted boundaries (localStorage, /api/courses, or static courses.json).
 * Drops malformed entries so corrupt data can never crash the UI.
 */
export function sanitizeGroupedCourses(input: unknown): GroupedCourse[] {
  if (!Array.isArray(input)) return [];
  const valid: GroupedCourse[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const item = input[i];
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as Record<string, unknown>;

    const isoDate =
      typeof rec.date === 'string' ? parseNorwegianDateToIso(rec.date) : null;
    const title =
      typeof rec.title === 'string'
        ? decodeHtmlEntities(rec.title).replace(/\s+/g, ' ').trim()
        : '';
    if (!isoDate || !title) continue;

    const company: Company = rec.company === 'Centrum' ? 'Centrum' : 'BOB';
    const time =
      typeof rec.time === 'string' ? normalizeTimeRange(rec.time) : '';
    const location =
      typeof rec.location === 'string' ? sanitizeLocation(rec.location) : '';
    const price =
      typeof rec.price === 'string'
        ? decodeHtmlEntities(rec.price).replace(/\s+/g, ' ').trim()
        : '';
    const classes = Array.isArray(rec.classes)
      ? sortClasses([
          ...new Set(
            rec.classes
              .filter((c): c is string => typeof c === 'string')
              .map((c) => c.trim())
              .filter(Boolean),
          ),
        ])
      : [];

    const slotsRaw =
      typeof rec.slots === 'string'
        ? rec.slots
        : rec.isFull === true
          ? 'Fullt'
          : '3+';
    const slotInfo = formatSlotStatus(slotsRaw);

    const statusTone: StatusTone =
      rec.statusTone === 'full' || rec.statusTone === 'low' || rec.statusTone === 'open'
        ? rec.statusTone
        : slotInfo.statusTone;
    const isFull = typeof rec.isFull === 'boolean' ? rec.isFull : slotInfo.isFull;
    const statusLabel =
      typeof rec.statusLabel === 'string' && rec.statusLabel.trim()
        ? rec.statusLabel.trim()
        : slotInfo.statusLabel;

    let id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : `${company}|${isoDate}|${time.toLowerCase()}|${title.toLowerCase()}|${location.toLowerCase()}`;
    if (seenIds.has(id)) {
      id = `${id}#${i}`;
    }
    seenIds.add(id);

    valid.push({
      id,
      company,
      date: isoDate,
      time,
      title,
      location,
      price,
      classes,
      slots: slotInfo.slots,
      statusLabel,
      statusTone,
      isFull,
    });
  }

  return valid;
}

