/**
 * Certificate / class codes hidden from the display by default.
 * Edit this list to easily control which course types appear on the screen:
 *  - Remove a code (e.g. 'C1', 'C') to show those courses again.
 *  - Add a code to hide it.
 *  - Set to an empty array [] to show all courses.
 */
export const HIDDEN_COURSE_CLASSES: readonly string[] = [
  // Heavy vehicle (truck & bus)
  'C1',
  'C',
  'C1E',
  'CE',
  'D1',
  'D',
  'D1E',
  'DE',

  // Professional driver training (YSK / Etterutdanning)
  'YDG',
  'YDP',
  'EYDG',
  'EYDP',
];
