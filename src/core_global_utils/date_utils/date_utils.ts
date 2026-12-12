import { DateFormatCustomService } from 'src/core/core_date_time/date_format/date_format_custom.service';
import { TimeZoneCustomService } from 'src/core/core_date_time/time_zone/time_zone_custom.service';
import {
  process_query_result,
  type FindQuery,
} from 'src/core_global_utils/prisma_utils/prisma_find_utils';
import moment from 'moment-timezone';

export const DB_D = 'YYYY-MM-DD';
export const DB_DT = 'YYYY-MM-DD HH:mm:ss';
export const DB_YEAR_AND_MONTH = 'YYYY-MM';

export const READ_D = 'DD MMM YYYY';
export const READ_DT = 'DD MMM YYYY hh:mm:ss a';
export const READ_MONTH_AND_YEAR = 'MMM YYYY';
export const READ_FULL_DAY = 'dddd';

export const formatDT = (
  date: Date | string,
  format: string,
  timeZoneIdentifier: string,
): string => {
  try {
    if (!date) return '';
    if (!format) return '';
    if (format === 'ISO')
      return moment
        .utc(date)
        .tz(timeZoneIdentifier || 'UTC')
        .format('YYYY-MM-DDTHH:mm:ss.SSSZ');
    if (timeZoneIdentifier) {
      return moment
        .utc(date)
        .tz(timeZoneIdentifier)
        .format(format)
        .toUpperCase();
    } else {
      return moment.utc(date).format(format).toUpperCase();
    }
  } catch {
    return '';
  }
};

export const formatD = (date: Date, format: string): string => {
  try {
    if (!date) return '';
    if (!format) return '';
    return moment.utc(date).format(format).toUpperCase();
  } catch {
    return '';
  }
};

export const getDurationSeconds = (
  start?: Date | null,
  end?: Date | null,
): number => {
  if (!start || !end) return 0;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.floor((e - s) / 1000);
};

export const convertSecondsTo_HH_MM_SS = (seconds: number): string => {
  try {
    if (seconds === null || seconds === undefined || isNaN(seconds)) {
      return '';
    }
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    const hourString = hours > 9 ? `${hours}` : `0${hours}`;
    const minuteString = minutes > 9 ? `${minutes}` : `0${minutes}`;
    const secondString =
      remainingSeconds > 9 ? `${remainingSeconds}` : `0${remainingSeconds}`;

    return `${hourString}:${minuteString}:${secondString}`;
  } catch {
    return '';
  }
};

export const convertSecondsTo_DD_HH_MM_SS = (seconds: number): string => {
  try {
    if (
      seconds === null ||
      seconds === undefined ||
      isNaN(seconds) ||
      seconds == 0
    ) {
      return '';
    }

    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    const dayString = days > 9 ? `${days}` : `0${days}`;
    const hourString = hours > 9 ? `${hours}` : `0${hours}`;
    const minuteString = minutes > 9 ? `${minutes}` : `0${minutes}`;
    const secondString =
      remainingSeconds > 9 ? `${remainingSeconds}` : `0${remainingSeconds}`;

    if (days > 0) {
      return `${dayString}:${hourString}:${minuteString}:${secondString}`;
    } else {
      return `${hourString}:${minuteString}:${secondString}`;
    }
  } catch {
    return '';
  }
};

export const convertSecondsTo_DD_HH_MM_with_name = (
  seconds: number,
): string => {
  try {
    if (
      seconds === null ||
      seconds === undefined ||
      isNaN(seconds) ||
      seconds == 0
    ) {
      return '';
    }

    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    const dayString = days > 9 ? `${days}` : `0${days}`;
    const hourString = hours > 9 ? `${hours}` : `0${hours}`;
    const minuteString = minutes > 9 ? `${minutes}` : `0${minutes}`;

    if (days > 0) {
      return `${dayString}D ${hourString}H ${minuteString}M`;
    } else {
      return `${hourString}H ${minuteString}M`;
    }
  } catch {
    return '';
  }
};

export const get_seconds_FS_in_utc_0 = (
  date_string: string,
  offset_seconds: number,
): number => {
  return Math.floor(new Date(date_string).getTime() / 1000) - offset_seconds;
};

// Start of week (Sunday)
export const getStartOfWeek = (date: Date): Date => {
  const day = date.getDay(); // Sunday = 0
  const diff = -day; // Backtrack to Sunday
  const start = new Date(date);
  start.setDate(date.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  return start;
};

// Start of month
export const getStartOfMonth = (date: Date): Date => {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
};

// Subtract days
export const subDays = (date: Date, days: number): Date => {
  return new Date(date.getTime() - days * 24 * 60 * 60 * 1000);
};

// Subtract months
export const subMonths = (date: Date, months: number): Date => {
  const newDate = new Date(date);
  newDate.setMonth(newDate.getMonth() - months);
  return newDate;
};

export const validateAndConvertDateRangeToUTC = (
  from_date: string,
  to_date: string,
  time_zone_identifier: string,
  max_days: number = 10 * 365,
): {
  status: boolean;
  error: string;
  from_date_utc: Date | null;
  to_date_utc: Date | null;
} => {
  try {
    const start = moment
      .tz(from_date, 'YYYY-MM-DD', time_zone_identifier)
      .startOf('day');
    const end = moment
      .tz(to_date, 'YYYY-MM-DD', time_zone_identifier)
      .endOf('day');

    if (end.isBefore(start, 'day')) {
      return {
        status: false,
        error: 'to_date must be greater than or equal to from_date',
        from_date_utc: null,
        to_date_utc: null,
      };
    }
    if (end.diff(start, 'days') > max_days) {
      return {
        status: false,
        error: `Date range should not exceed ${max_days} days`,
        from_date_utc: null,
        to_date_utc: null,
      };
    }
    return {
      status: true,
      error: '',
      from_date_utc: start.clone().utc().toDate(),
      to_date_utc: end.clone().utc().toDate(),
    };
  } catch {
    return {
      status: false,
      error: 'Invalid date range',
      from_date_utc: null,
      to_date_utc: null,
    };
  }
};

interface DateBoundaries {
  start_of_day_utc: Date;
  start_of_day_local: Date;
  end_of_day_utc: Date;
  end_of_day_local: Date;
  start_of_week_sunday_utc: Date;
  start_of_week_sunday_local: Date;
  end_of_week_sunday_utc: Date;
  end_of_week_sunday_local: Date;
  start_of_week_monday_utc: Date;
  start_of_week_monday_local: Date;
  end_of_week_monday_utc: Date;
  end_of_week_monday_local: Date;
  start_of_month_utc: Date;
  start_of_month_local: Date;
  end_of_month_utc: Date;
  end_of_month_local: Date;
  start_of_year_utc: Date;
  start_of_year_local: Date;
  end_of_year_utc: Date;
  end_of_year_local: Date;
}

export const getDateBoundaries = (
  utcDate: Date,
  timezoneIdentifier: string,
): DateBoundaries => {
  const localMoment = moment.utc(utcDate).tz(timezoneIdentifier);

  const boundary = (unit: moment.unitOfTime.StartOf) => {
    const start = localMoment.clone().startOf(unit);
    const end = localMoment.clone().endOf(unit);
    return { start, end };
  };

  const sundayMoment = localMoment.clone().locale('en');
  const week_sunday_start = sundayMoment.clone().startOf('week');
  const week_sunday_end = sundayMoment.clone().endOf('week');

  const mondayMoment = localMoment.clone().locale('en-gb');
  const week_monday_start = mondayMoment.clone().startOf('isoWeek');
  const week_monday_end = mondayMoment.clone().endOf('isoWeek');

  const { start: day_start, end: day_end } = boundary('day');
  const { start: month_start, end: month_end } = boundary('month');
  const { start: year_start, end: year_end } = boundary('year');

  return {
    start_of_day_utc: day_start.clone().utc().toDate(),
    start_of_day_local: day_start.toDate(),
    end_of_day_utc: day_end.clone().utc().toDate(),
    end_of_day_local: day_end.toDate(),

    start_of_week_sunday_utc: week_sunday_start.clone().utc().toDate(),
    start_of_week_sunday_local: week_sunday_start.toDate(),
    end_of_week_sunday_utc: week_sunday_end.clone().utc().toDate(),
    end_of_week_sunday_local: week_sunday_end.toDate(),

    start_of_week_monday_utc: week_monday_start.clone().utc().toDate(),
    start_of_week_monday_local: week_monday_start.toDate(),
    end_of_week_monday_utc: week_monday_end.clone().utc().toDate(),
    end_of_week_monday_local: week_monday_end.toDate(),

    start_of_month_utc: month_start.clone().utc().toDate(),
    start_of_month_local: month_start.toDate(),
    end_of_month_utc: month_end.clone().utc().toDate(),
    end_of_month_local: month_end.toDate(),

    start_of_year_utc: year_start.clone().utc().toDate(),
    start_of_year_local: year_start.toDate(),
    end_of_year_utc: year_end.clone().utc().toDate(),
    end_of_year_local: year_end.toDate(),
  };
};

export const getDateBoundariesFromString = (
  dateString: string,
  format: string,
  timezoneIdentifier: string,
): DateBoundaries => {
  const localMoment = moment.tz(dateString, format, timezoneIdentifier);

  const boundary = (unit: moment.unitOfTime.StartOf) => {
    const start = localMoment.clone().startOf(unit);
    const end = localMoment.clone().endOf(unit);
    return { start, end };
  };

  const sundayMoment = localMoment.clone().locale('en');
  const week_sunday_start = sundayMoment.clone().startOf('week');
  const week_sunday_end = sundayMoment.clone().endOf('week');

  const mondayMoment = localMoment.clone().locale('en-gb');
  const week_monday_start = mondayMoment.clone().startOf('isoWeek');
  const week_monday_end = mondayMoment.clone().endOf('isoWeek');

  const { start: day_start, end: day_end } = boundary('day');
  const { start: month_start, end: month_end } = boundary('month');
  const { start: year_start, end: year_end } = boundary('year');

  return {
    start_of_day_utc: day_start.clone().utc().toDate(),
    start_of_day_local: day_start.toDate(),
    end_of_day_utc: day_end.clone().utc().toDate(),
    end_of_day_local: day_end.toDate(),

    start_of_week_sunday_utc: week_sunday_start.clone().utc().toDate(),
    start_of_week_sunday_local: week_sunday_start.toDate(),
    end_of_week_sunday_utc: week_sunday_end.clone().utc().toDate(),
    end_of_week_sunday_local: week_sunday_end.toDate(),

    start_of_week_monday_utc: week_monday_start.clone().utc().toDate(),
    start_of_week_monday_local: week_monday_start.toDate(),
    end_of_week_monday_utc: week_monday_end.clone().utc().toDate(),
    end_of_week_monday_local: week_monday_end.toDate(),

    start_of_month_utc: month_start.clone().utc().toDate(),
    start_of_month_local: month_start.toDate(),
    end_of_month_utc: month_end.clone().utc().toDate(),
    end_of_month_local: month_end.toDate(),

    start_of_year_utc: year_start.clone().utc().toDate(),
    start_of_year_local: year_start.toDate(),
    end_of_year_utc: year_end.clone().utc().toDate(),
    end_of_year_local: year_end.toDate(),
  };
};

// Query Result Methods
export const format_find_rows = async (
  data: any[],
  query: FindQuery,
  format: DateFormatCustomService,
  timezone: TimeZoneCustomService,
) => {
  const [formats, timeZone] = await Promise.all([
    format.date_format_all(query.dto.date_format_id ?? ''),
    timezone.getTimeZoneIdentifier(query.dto.time_zone_id ?? ''),
  ]);
  return process_query_result({
    data,
    query,
    formats: { DB_D, DB_DT, DB_T: 'HH:mm:ss', ...formats },
    timeZone,
    formatDT,
  });
};
