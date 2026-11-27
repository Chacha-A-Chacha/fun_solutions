import { format, addDays, startOfWeek } from 'date-fns';
import { DAYS, DAY_NAMES, TIME_SLOT_NAMES, TIME_SLOT_START_HOURS, DAY_OFFSETS_FROM_MONDAY } from '../constants';

/**
 * Get a formatted string of the session time
 * @param {string} timeSlot - The time slot enum value
 * @returns {string} - Formatted time range
 */
export function formatTimeSlot(timeSlot) {
  return TIME_SLOT_NAMES[timeSlot] || 'Unknown Time';
}

/**
 * Get a formatted string of the day
 * @param {string} day - The day enum value
 * @returns {string} - Formatted day name
 */
export function formatDay(day) {
  return DAY_NAMES[day] || 'Unknown Day';
}

/**
 * Get a formatted string for a session (day and time)
 * @param {Object} session - The session object
 * @returns {string} - Formatted session string
 */
export function formatSession(session) {
  return `${formatDay(session.day)} ${formatTimeSlot(session.timeSlot)}`;
}

/**
 * Map day enumeration to JavaScript day of week (0-6, Sunday is 0)
 * @param {string} day - Day enum value
 * @returns {number} - JavaScript day of week
 */
export function mapDayToJsDay(day) {
  const mapping = {
    [DAYS.MONDAY]: 1,
    [DAYS.TUESDAY]: 2,
    [DAYS.WEDNESDAY]: 3,
    [DAYS.THURSDAY]: 4,
    [DAYS.FRIDAY]: 5,
    [DAYS.SATURDAY]: 6,
    [DAYS.SUNDAY]: 0
  };
  
  return mapping[day];
}

/**
 * Get the next date for a specific day
 * @param {string} day - Day enum value
 * @returns {Date} - The next date for that day
 */
export function getNextDateForDay(day) {
  const today = new Date();
  const dayOfWeek = mapDayToJsDay(day);
  
  const startOfCurrentWeek = startOfWeek(today);
  let targetDate = addDays(startOfCurrentWeek, dayOfWeek);
  
  // If the day has already passed this week, get next week's date
  if (targetDate < today) {
    targetDate = addDays(targetDate, 7);
  }
  
  return targetDate;
}

/**
 * Format a date object to a human-readable string
 * @param {Date} date - Date object
 * @returns {string} - Formatted date string
 */
export function formatDate(date) {
  return format(date, 'MMMM d, yyyy');
}

/**
 * Get Monday 00:00:00 UTC of the current week
 * @returns {Date}
 */
export function getCurrentWeekMonday() {
  const now = new Date();
  // After Sunday 14:00 UTC (5 PM EAT), treat as next week
  if (now.getUTCDay() === 0 && now.getUTCHours() >= 14) {
    return getWeekMondayFor(new Date(now.getTime() + 24 * 60 * 60 * 1000));
  }
  return getWeekMondayFor(now);
}

/**
 * Get Monday 00:00:00 UTC of the week containing the given date
 * @param {Date} date
 * @returns {Date}
 */
export function getWeekMondayFor(date) {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 0 ? -6 : 1 - day; // if Sunday, go back 6 days
  d.setUTCDate(d.getUTCDate() + diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Sessions run on East Africa Time (UTC+3, no daylight saving)
const EAT_UTC_OFFSET_HOURS = 3;

/**
 * Get the exact moment a session starts in a given booking week
 * @param {Date} weekOf - Any date in the booking week (normally its Monday 00:00 UTC)
 * @param {string} day - Day enum value
 * @param {string} timeSlot - Time slot enum value
 * @returns {Date|null} - Start time, or null for an unknown day/time slot
 */
export function getSessionStart(weekOf, day, timeSlot) {
  const dayOffset = DAY_OFFSETS_FROM_MONDAY[day];
  const startHour = TIME_SLOT_START_HOURS[timeSlot];
  if (dayOffset === undefined || startHour === undefined) return null;

  const start = getWeekMondayFor(weekOf);
  start.setUTCDate(start.getUTCDate() + dayOffset);
  start.setUTCHours(startHour - EAT_UTC_OFFSET_HOURS);
  return start;
}

/**
 * Whether a session in a given booking week has already started
 * @returns {boolean}
 */
export function hasSessionStarted(weekOf, day, timeSlot, now = new Date()) {
  const start = getSessionStart(weekOf, day, timeSlot);
  return start !== null && start.getTime() <= now.getTime();
}
