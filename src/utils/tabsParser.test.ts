import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeHtmlEntities,
  filterCoursesByCompany,
  filterHeavyVehicleCourses,
  formatCourseDateParts,
  formatSlotStatus,
  isCourseUpcomingNow,
  parseManualImport,
  parseNorwegianDateToIso,
  parseTabsHtml,
  processCourses,
  sanitizeGroupedCourses,
  sanitizeLocation,
  selectSpotlightCourses,
} from './tabsParser.ts';

test('parseNorwegianDateToIso handles TABSweb dates and ISO dates', () => {
  assert.equal(parseNorwegianDateToIso('Tir, 05.01.27'), '2027-01-05');
  assert.equal(parseNorwegianDateToIso('Ons, 13.01.2027'), '2027-01-13');
  assert.equal(parseNorwegianDateToIso('2027-03-10'), '2027-03-10');
  assert.equal(parseNorwegianDateToIso('invalid'), null);
});

test('sanitizeLocation removes long legal company names and E18 driving notes', () => {
  assert.equal(
    sanitizeLocation('Centrum Bærland Trafikkskole, Snorres gate 14, 3110 Tønsberg'),
    'Snorres gate 14, 3110 Tønsberg',
  );
  assert.equal(
    sanitizeLocation('Bob Trafikkskole avd. Tønsberg AS, Snorresgate 14, 3110 Tønsberg'),
    'Snorres gate 14, 3110 Tønsberg',
  );
  assert.equal(
    sanitizeLocation(
      'BOB Tungbil, Borgeskogsvingen 3, 3160 Stokke(Avkjøring 39 fra E18,følg skilt Borgeskogen)',
    ),
    'Borgeskogsvingen 3, 3160 Stokke',
  );
});

test('formatSlotStatus maps Fullt, 1-2, and 3+ correctly', () => {
  assert.deepEqual(formatSlotStatus('Fullt'), {
    slots: 'Fullt',
    statusLabel: 'Fullt',
    statusTone: 'full',
    isFull: true,
  });
  assert.deepEqual(formatSlotStatus('1'), {
    slots: '1',
    statusLabel: '1 plass',
    statusTone: 'low',
    isFull: false,
  });
  assert.deepEqual(formatSlotStatus('2'), {
    slots: '2',
    statusLabel: '2 plasser',
    statusTone: 'low',
    isFull: false,
  });
  assert.deepEqual(formatSlotStatus('3'), {
    slots: '3',
    statusLabel: '3 plasser',
    statusTone: 'open',
    isFull: false,
  });
  assert.deepEqual(formatSlotStatus('3+'), {
    slots: '3+',
    statusLabel: '3+ plasser',
    statusTone: 'open',
    isFull: false,
  });
});

test('parseTabsHtml extracts rows, entities, slots, and sanitized locations', () => {
  const sampleHtml = `
    <table><tbody>
      <tr class="tabs-course-course-row">
        <td>C1</td>
        <td class="tabs-course-date-cell">
          <span class="tabs-course-date">Tir,&nbsp;05.01.27</span>
          <span class="tabs-course-time">kl.&nbsp;13:30&nbsp;-&nbsp;15:45</span>
        </td>
        <td class="tabs-course-name-cell">
          <span class="sr-only">Kurs: </span> Grunnkurs &quot;tungbil&quot;
          <p class="text-muted">BOB Tungbil, Borgeskogsvingen 3, 3160 Stokke</p>
        </td>
        <td class="tabs-course-price-cell"><span class="sr-only">Pris: </span>1 900 kr</td>
        <td class="tabs-course-booking-cell">
          <a class="tabs-course-booking-btn">Påmelding <span class="tabs-course-free-slots">3+</span></a>
        </td>
      </tr>
      <tr class="tabs-course-course-row">
        <td>TG</td>
        <td class="tabs-course-date-cell">
          <span class="tabs-course-date">Man,&nbsp;11.01.27</span>
          <span class="tabs-course-time">kl.&nbsp;18:15&nbsp;-&nbsp;20:30</span>
        </td>
        <td class="tabs-course-name-cell">
          Trafikant i mørket
          <p>Centrum Bærland Trafikkskole, Snorres gate 14, 3110 Tønsberg</p>
        </td>
        <td class="tabs-course-price-cell">2 000 kr</td>
        <td class="tabs-course-booking-cell">
          <button class="tabs-course-booking-btn-disabled">Fullt</button>
        </td>
      </tr>
    </tbody></table>
  `;

  const parsed = parseTabsHtml(sampleHtml, 'BOB');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].title, 'Grunnkurs "tungbil"');
  assert.equal(parsed[0].date, '2027-01-05');
  assert.equal(parsed[0].time, '13:30 – 15:45');
  assert.equal(parsed[0].location, 'Borgeskogsvingen 3, 3160 Stokke');
  assert.equal(parsed[1].slots, 'Fullt');
  assert.equal(parsed[1].location, 'Snorres gate 14, 3110 Tønsberg');
});

test('processCourses filters past courses, groups multi-class entries, and sorts chronologically', () => {
  const raw = [
    {
      company: 'BOB' as const,
      date: '2026-12-01',
      time: '09:00 - 12:00',
      title: 'Past Course',
      location: 'Stokke',
      price: '1 000 kr',
      slots: '3+',
      courseClass: 'B',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-05',
      time: '13:30 - 15:45',
      title: 'Grunnkurs tyngre kjøretøy',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 900 kr',
      slots: '3+',
      courseClass: 'D',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-05',
      time: '13:30 - 15:45',
      title: 'Grunnkurs tyngre kjøretøy',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 900 kr',
      slots: '3+',
      courseClass: 'C1',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-05',
      time: '13:30 - 15:45',
      title: 'Grunnkurs tyngre kjøretøy',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 900 kr',
      slots: '3+',
      courseClass: 'C',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-05',
      time: '13:30 - 15:45',
      title: 'Grunnkurs tyngre kjøretøy',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 900 kr',
      slots: '3+',
      courseClass: 'D1',
    },
    {
      company: 'Centrum' as const,
      date: '2027-01-04',
      time: '16:00 - 18:30',
      title: 'Trafikalt grunnkurs',
      location: 'Snorres gate 14, 3110 Tønsberg',
      price: '2 200 kr',
      slots: 'Fullt',
      courseClass: 'TG',
    },
  ];

  const grouped = processCourses(raw, '2026-12-23');
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].company, 'Centrum');
  assert.equal(grouped[0].isFull, true);
  assert.equal(grouped[1].company, 'BOB');
  assert.deepEqual(grouped[1].classes, ['C1', 'C', 'D1', 'D']);

  const spotlight = selectSpotlightCourses(grouped, 3);
  assert.equal(spotlight.length, 1);
  assert.equal(spotlight[0].title, 'Grunnkurs tyngre kjøretøy');
});

test('parseManualImport supports JSON arrays, raw HTML auto-detection, and decodes entities', () => {
  const json = JSON.stringify([
    {
      company: 'Centrum',
      date: '2027-04-10',
      time: '16:00 - 18:30',
      title: 'Trafikalt grunnkurs',
      location: 'Snorres gate 14, 3110 Tønsberg',
      price: '2 200 kr',
      slots: '2',
      classes: ['TG'],
    },
  ]);
  const parsed = parseManualImport(json);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].company, 'Centrum');
  assert.equal(decodeHtmlEntities('A &amp; &quot;B&quot;'), 'A & "B"');
  assert.equal(formatCourseDateParts('2027-01-05').weekday, 'Tir');

  // Empty & malformed HTML returns empty array cleanly without throwing
  assert.deepEqual(parseTabsHtml('<div>Not a course table</div>', 'BOB'), []);
  assert.deepEqual(parseManualImport('   '), []);
});

test('processCourses merges multi-class entries with differing prices into Fra <lowest> kr', () => {
  const raw = [
    {
      company: 'BOB' as const,
      date: '2027-01-06',
      time: '14:15 - 16:15',
      title: 'Lastsikringskurs',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 500 kr',
      slots: '3+',
      courseClass: 'B96',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-06',
      time: '14:15 - 16:15',
      title: 'Lastsikringskurs',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '1 500 kr',
      slots: '3+',
      courseClass: 'BE',
    },
    {
      company: 'BOB' as const,
      date: '2027-01-06',
      time: '14:15 - 16:15',
      title: 'Lastsikringskurs',
      location: 'Borgeskogsvingen 3, 3160 Stokke',
      price: '2 000 kr',
      slots: '3+',
      courseClass: 'D1E',
    },
  ];

  const grouped = processCourses(raw, '2026-12-23');
  assert.equal(grouped.length, 1);
  assert.deepEqual(grouped[0].classes, ['B96', 'BE', 'D1E']);
  assert.equal(grouped[0].price, 'Fra 1 500 kr');
});

test('decodeHtmlEntities safely ignores out-of-range Unicode code points without throwing', () => {
  assert.equal(decodeHtmlEntities('Test &#9999999999; og &#x110000; ok'), 'Test &#9999999999; og &#x110000; ok');
  assert.equal(decodeHtmlEntities('Valid &#65; &#x42;'), 'Valid A B');
});

test('parseNorwegianDateToIso rejects impossible calendar dates like Feb 31 while accepting leap day', () => {
  assert.equal(parseNorwegianDateToIso('2027-02-31'), null);
  assert.equal(parseNorwegianDateToIso('31.02.27'), null);
  assert.equal(parseNorwegianDateToIso('31.04.27'), null);
  assert.equal(parseNorwegianDateToIso('29.02.27'), null);
  assert.equal(parseNorwegianDateToIso('29.02.28'), '2028-02-29');
});

test('sanitizeGroupedCourses drops null/corrupt entries and normalizes partial records safely', () => {
  const sanitized = sanitizeGroupedCourses([
    null,
    undefined,
    42,
    { bad: true },
    { date: '2027-02-31', title: 'Impossible date' },
    {
      company: 'Centrum',
      date: '2027-06-15',
      title: 'Trafikant i mørket',
      classes: ['TG', 123, null],
      slots: '2',
    },
  ]);

  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].company, 'Centrum');
  assert.equal(sanitized[0].date, '2027-06-15');
  assert.deepEqual(sanitized[0].classes, ['TG']);
  assert.equal(sanitized[0].statusLabel, '2 plasser');
  assert.equal(sanitized[0].statusTone, 'low');
  assert.equal(sanitized[0].isFull, false);
});

test('filterHeavyVehicleCourses hides C1/C/D1/D/EYDG/EYDP/YDG/YDP courses and strips D1E from mixed trailer courses', () => {
  const sample = processCourses(
    [
      {
        company: 'BOB',
        date: '2027-01-05',
        time: '13:30 - 15:45',
        title: 'Grunnkurs tyngre kjøretøy',
        location: 'Stokke',
        price: '1 900 kr',
        slots: '3+',
        classes: ['C1', 'C', 'D1', 'D'],
      },
      {
        company: 'BOB',
        date: '2027-01-06',
        time: '14:15 - 16:15',
        title: 'Lastsikringskurs',
        location: 'Stokke',
        price: '1 500 kr',
        slots: '3+',
        classes: ['B96', 'BE', 'D1E'],
      },
      {
        company: 'BOB',
        date: '2027-01-18',
        time: '08:00 - 16:00',
        title: 'Modul 1-5 YSK Godstransport',
        location: 'Stokke',
        price: '39 500 kr',
        slots: '3',
        classes: ['YDG'],
      },
      {
        company: 'BOB',
        date: '2027-01-18',
        time: '08:00 - 16:00',
        title: 'Modul 1-5 YSK Persontransport',
        location: 'Stokke',
        price: '39 500 kr',
        slots: '2',
        classes: ['YDP'],
      },
      {
        company: 'BOB',
        date: '2027-01-25',
        time: '08:00 - 16:00',
        title: 'Full etterutdanning godstransport',
        location: 'Stokke',
        price: '10 000 kr',
        slots: '1',
        classes: ['EYDG'],
      },
      {
        company: 'BOB',
        date: '2027-01-25',
        time: '08:00 - 16:00',
        title: 'Full Etterutdanning Persontransport',
        location: 'Stokke',
        price: '10 500 kr',
        slots: 'Fullt',
        classes: ['EYDP'],
      },
      {
        company: 'Centrum',
        date: '2027-01-12',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        classes: ['TG'],
      },
    ],
    '2026-12-26',
  );

  const filtered = filterHeavyVehicleCourses(sample, false);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].title, 'Lastsikringskurs');
  assert.deepEqual(filtered[0].classes, ['B96', 'BE']);
  assert.equal(filtered[1].title, 'Trafikalt grunnkurs');
  assert.deepEqual(filtered[1].classes, ['TG']);

  // Opt-in override restores all courses
  assert.equal(filterHeavyVehicleCourses(sample, true).length, sample.length);
});

test('isCourseUpcomingNow excludes past dates and today courses whose time has passed', () => {
  const now = new Date(2027, 0, 10, 15, 0, 0); // 2027-01-10 15:00 local
  assert.equal(isCourseUpcomingNow({ date: '2027-01-09', time: '18:00 – 20:00' }, now), false);
  assert.equal(isCourseUpcomingNow({ date: '2027-01-10', time: '09:00 – 14:30' }, now), false);
  assert.equal(isCourseUpcomingNow({ date: '2027-01-10', time: '14:00 – 16:30' }, now), true);
  assert.equal(isCourseUpcomingNow({ date: '2027-01-10', time: '18:00 – 20:00' }, now), true);
  assert.equal(isCourseUpcomingNow({ date: '2027-01-11', time: '08:00 – 10:00' }, now), true);
});

test('processCourses places Centrum before BOB on identical date and time slots', () => {
  const grouped = processCourses(
    [
      {
        company: 'BOB',
        date: '2027-01-11',
        time: '18:15 - 20:30',
        title: 'Trafikant i mørket',
        location: 'Tønsberg',
        price: '2 000 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'Centrum',
        date: '2027-01-11',
        time: '18:15 - 20:30',
        title: 'Trafikant i mørket',
        location: 'Tønsberg',
        price: '2 000 kr',
        slots: '3+',
        courseClass: 'TG',
      },
    ],
    '2026-12-26',
  );

  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].company, 'Centrum');
  assert.equal(grouped[1].company, 'BOB');
});

test('selectSpotlightCourses guarantees Centrum representation while staying strictly chronological', () => {
  const courses = processCourses(
    [
      {
        company: 'BOB',
        date: '2027-01-06',
        time: '14:15 - 16:15',
        title: 'Lastsikringskurs',
        location: 'Stokke',
        price: '1 500 kr',
        slots: '3+',
        courseClass: 'BE',
      },
      {
        company: 'BOB',
        date: '2027-01-11',
        time: '18:15 - 20:30',
        title: 'Trafikant i mørket',
        location: 'Tønsberg',
        price: '2 000 kr',
        slots: '2',
        courseClass: 'TG',
      },
      {
        company: 'BOB',
        date: '2027-01-12',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'Centrum',
        date: '2027-03-02',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
    ],
    '2026-12-26',
  );

  const spotlight = selectSpotlightCourses(courses, 3);
  assert.equal(spotlight.length, 3);
  // Strict chronological order preserved (Jan 6 -> Jan 11 -> Mar 2)
  assert.deepEqual(
    spotlight.map((c) => `${c.company}:${c.date}`),
    ['BOB:2027-01-06', 'BOB:2027-01-11', 'Centrum:2027-03-02'],
  );
});

test('selectSpotlightCourses also includes BOB when Centrum has the 3 earliest open courses', () => {
  const courses = processCourses(
    [
      {
        company: 'Centrum',
        date: '2027-03-02',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'Centrum',
        date: '2027-03-09',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'Centrum',
        date: '2027-03-16',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'BOB',
        date: '2027-04-06',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
    ],
    '2026-12-26',
  );

  const spotlight = selectSpotlightCourses(courses, 3);
  assert.deepEqual(
    spotlight.map((c) => `${c.company}:${c.date}`),
    ['Centrum:2027-03-02', 'Centrum:2027-03-09', 'BOB:2027-04-06'],
  );
});

test('filterCoursesByCompany hides BOB or Centrum courses independently', () => {
  const courses = processCourses(
    [
      {
        company: 'Centrum',
        date: '2027-03-02',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
      {
        company: 'BOB',
        date: '2027-03-02',
        time: '16:00 - 18:30',
        title: 'Trafikalt grunnkurs',
        location: 'Tønsberg',
        price: '2 200 kr',
        slots: '3+',
        courseClass: 'TG',
      },
    ],
    '2026-12-26',
  );

  assert.equal(filterCoursesByCompany(courses, true, true).length, 2);
  assert.deepEqual(
    filterCoursesByCompany(courses, true, false).map((c) => c.company),
    ['Centrum'],
  );
  assert.deepEqual(
    filterCoursesByCompany(courses, false, true).map((c) => c.company),
    ['BOB'],
  );
});
