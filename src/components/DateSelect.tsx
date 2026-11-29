'use client';

// Day / Month / Year menus for a date (yyyy-MM-dd). Easier than the browser's
// calendar for dates far in the past, like a date of birth: open "Year" and
// type 1990 to jump to it, or use the arrow keys. On phones each menu is a
// native scroll wheel. A hidden input submits the value with the form.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The range the ephemeris covers well; dates outside it are still shown if set.
const MIN_YEAR = 1800;
const MAX_YEAR = 2100;

const pad = (n: number) => String(n).padStart(2, '0');
const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

function parse(value: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return { year: 2000, month: 1, day: 1 };
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

type Props = {
  /** id of the Day menu, so a <label htmlFor> can point at the field. */
  id: string;
  /** id of the visible label, used to name the group for screen readers. */
  labelId: string;
  /** Form field name for the yyyy-MM-dd value. */
  name: string;
  value: string;
  onChange: (value: string) => void;
};

export default function DateSelect({ id, labelId, name, value, onChange }: Props) {
  const { year, month, day } = parse(value);
  const maxDay = daysInMonth(year, month);

  // Changing the month or year keeps the day valid (31 Mar -> Feb = 28/29 Feb).
  const update = (y: number, m: number, d: number) => {
    onChange(`${y}-${pad(m)}-${pad(Math.min(d, daysInMonth(y, m)))}`);
  };

  const years: number[] = [];
  for (let y = Math.min(MIN_YEAR, year); y <= Math.max(MAX_YEAR, year); y++) years.push(y);

  const selectStyle = { padding: '0.5rem 0.35rem', height: '38px', boxSizing: 'border-box' as const };

  return (
    <div role="group" aria-labelledby={labelId} style={{ display: 'flex', gap: '0.35rem' }}>
      <select
        id={id}
        aria-label="Day"
        value={Math.min(day, maxDay)}
        onChange={(e) => update(year, month, Number(e.target.value))}
        style={{ ...selectStyle, flex: '0 0 4.1rem' }}
      >
        {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <select
        aria-label="Month"
        value={month}
        onChange={(e) => update(year, Number(e.target.value), day)}
        style={{ ...selectStyle, flex: '1 1 4.6rem' }}
      >
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1} aria-label={MONTH_NAMES[i]}>{m}</option>
        ))}
      </select>
      <select
        aria-label="Year"
        value={year}
        onChange={(e) => update(Number(e.target.value), month, day)}
        style={{ ...selectStyle, flex: '0 0 5.3rem' }}
      >
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
