// Report Date Methods
export const get_report_date_range = (
  date: string,
  period: 'daily' | 'monthly',
): { start: Date; end: Date } => {
  const start = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(start.getTime()) ||
    start.toISOString().slice(0, 10) !== date
  )
    throw new Error('Date must be a valid YYYY-MM-DD date.');

  const end = new Date(start);
  if (period === 'monthly') {
    start.setUTCDate(1);
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1);
  } else {
    end.setUTCDate(end.getUTCDate() + 1);
  }
  return { start, end };
};
