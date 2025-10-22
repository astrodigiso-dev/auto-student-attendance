import { format, parseISO, startOfDay, endOfDay, differenceInMinutes } from 'date-fns';
import { attendanceRecords, attendanceSummaries } from '@/db';
import { eq, and, gte, lte, desc, sql } from 'drizzle-orm';
import { db } from '@/db';

// Re-export the types that were defined in the schema file
export type {
  Student,
  AttendanceSummary,
  NewAttendanceRecord,
  NewAttendanceSummary
} from '@/db';

export interface AttendanceStats {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  halfDayDays: number;
  attendancePercentage: number;
  averageMinutes: number;
}

export interface DailyAttendanceRecord {
  date: string;
  checkInTime?: Date;
  checkOutTime?: Date;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'early_departure';
  totalMinutes?: number;
  notes?: string;
}

// Working hours configuration
export const WORKING_HOURS = {
  start: { hour: 7, minute: 0 }, // 7:00 AM
  end: { hour: 15, minute: 0 },  // 3:00 PM
  lateThreshold: { hour: 7, minute: 0 }, // Late after 7:00 AM
  earlyDepartureThreshold: { hour: 12, minute: 0 }, // Early departure before 12:00 PM
  halfDayThreshold: 240, // 4 hours in minutes
};

/**
 * Calculate working minutes for a day
 */
export const calculateWorkingMinutes = (
  checkInTime: Date,
  checkOutTime: Date
): number => {
  return differenceInMinutes(checkOutTime, checkInTime);
};

/**
 * Determine attendance status based on check-in/out times
 */
export const determineAttendanceStatus = (
  checkInTime?: Date,
  checkOutTime?: Date,
  totalMinutes?: number
): 'present' | 'absent' | 'late' | 'half_day' | 'early_departure' => {
  if (!checkInTime) {
    return 'absent';
  }

  const isLate = checkInTime.getHours() > WORKING_HOURS.lateThreshold.hour ||
    (checkInTime.getHours() === WORKING_HOURS.lateThreshold.hour &&
     checkInTime.getMinutes() > WORKING_HOURS.lateThreshold.minute);

  const isEarlyDeparture = checkOutTime &&
    (checkOutTime.getHours() < WORKING_HOURS.earlyDepartureThreshold.hour ||
     (checkOutTime.getHours() === WORKING_HOURS.earlyDepartureThreshold.hour &&
      checkOutTime.getMinutes() < WORKING_HOURS.earlyDepartureThreshold.minute));

  const isHalfDay = totalMinutes && totalMinutes < WORKING_HOURS.halfDayThreshold;

  if (isHalfDay) return 'half_day';
  if (isEarlyDeparture) return 'early_departure';
  if (isLate) return 'late';
  return 'present';
};

/**
 * Get attendance records for a specific date range for a student
 */
export const getStudentAttendanceInRange = async (
  studentId: number,
  startDate: string,
  endDate: string
): Promise<DailyAttendanceRecord[]> => {
  const summaries = await db
    .select()
    .from(attendanceSummaries)
    .where(
      and(
        eq(attendanceSummaries.studentId, studentId),
        gte(attendanceSummaries.date, startDate),
        lte(attendanceSummaries.date, endDate)
      )
    )
    .orderBy(attendanceSummaries.date);

  return summaries.map(summary => ({
    date: summary.date,
    checkInTime: summary.checkInTime || undefined,
    checkOutTime: summary.checkOutTime || undefined,
    status: summary.status as DailyAttendanceRecord['status'],
    totalMinutes: summary.totalMinutes || undefined,
    notes: summary.notes || undefined,
  }));
};

/**
 * Calculate attendance statistics for a period
 */
export const calculateAttendanceStats = (
  records: DailyAttendanceRecord[]
): AttendanceStats => {
  const totalDays = records.length;
  const presentDays = records.filter(r =>
    ['present', 'late', 'half_day', 'early_departure'].includes(r.status)
  ).length;
  const absentDays = records.filter(r => r.status === 'absent').length;
  const lateDays = records.filter(r => r.status === 'late').length;
  const halfDayDays = records.filter(r => r.status === 'half_day').length;

  const totalMinutes = records.reduce((sum, r) => sum + (r.totalMinutes || 0), 0);
  const averageMinutes = totalDays > 0 ? Math.round(totalMinutes / presentDays) : 0;
  const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  return {
    totalDays,
    presentDays,
    absentDays,
    lateDays,
    halfDayDays,
    attendancePercentage,
    averageMinutes,
  };
};

/**
 * Generate date range array
 */
export const generateDateRange = (
  startDate: string,
  endDate: string
): string[] => {
  const start = parseISO(startDate);
  const end = parseISO(endDate);
  const dates: string[] = [];

  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    dates.push(format(new Date(date), 'yyyy-MM-dd'));
  }

  return dates;
};

/**
 * Get school days (weekdays, excluding weekends) for a date range
 */
export const getSchoolDays = (startDate: string, endDate: string): string[] => {
  const allDates = generateDateRange(startDate, endDate);
  return allDates.filter(date => {
    const day = parseISO(date);
    const dayOfWeek = day.getDay();
    // Exclude Saturday (6) and Sunday (0)
    return dayOfWeek !== 0 && dayOfWeek !== 6;
  });
};

/**
 * Get missing attendance days (days where student should have attendance but doesn't)
 */
export const getMissingAttendanceDays = async (
  studentId: number,
  startDate: string,
  endDate: string
): Promise<string[]> => {
  const schoolDays = getSchoolDays(startDate, endDate);
  const existingRecords = await db
    .select({ date: attendanceSummaries.date })
    .from(attendanceSummaries)
    .where(
      and(
        eq(attendanceSummaries.studentId, studentId),
        gte(attendanceSummaries.date, startDate),
        lte(attendanceSummaries.date, endDate)
      )
    );

  const existingDates = new Set(existingRecords.map(r => r.date));

  return schoolDays.filter(date => !existingDates.has(date));
};

/**
 * Format time for display
 */
export const formatTime = (date: Date): string => {
  return format(date, 'HH:mm:ss');
};

/**
 * Format date for display
 */
export const formatDate = (dateString: string): string => {
  return format(parseISO(dateString), 'dd MMMM yyyy');
};

/**
 * Get semester date ranges for current academic year
 */
export const getSemesterRanges = () => {
  const currentYear = new Date().getFullYear();

  // Assuming academic year starts in July
  const academicYear = new Date().getMonth() >= 6 ? currentYear : currentYear - 1;

  return [
    {
      name: 'Semester 1',
      startDate: `${academicYear}-07-01`,
      endDate: `${academicYear}-12-31`,
    },
    {
      name: 'Semester 2',
      startDate: `${academicYear + 1}-01-01`,
      endDate: `${academicYear + 1}-06-30`,
    },
  ];
};

/**
 * Get current semester based on today's date
 */
export const getCurrentSemester = () => {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const ranges = getSemesterRanges();

  if (currentMonth >= 6) { // July onwards
    return ranges[0]; // Semester 1
  } else {
    return ranges[1]; // Semester 2
  }
};

/**
 * Validate attendance data consistency
 */
export const validateAttendanceData = async (studentId: number): Promise<{
  inconsistencies: Array<{ date: string; issue: string }>;
  totalInconsistent: number;
}> => {
  const records = await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.studentId, studentId))
    .orderBy(attendanceRecords.timestamp);

  const inconsistencies: Array<{ date: string; issue: string }> = [];

  for (let i = 0; i < records.length - 1; i++) {
    const current = records[i];
    const next = records[i + 1];

    // Check for consecutive IN or OUT records
    if (current.status === next.status) {
      inconsistencies.push({
        date: current.date,
        issue: `Consecutive ${current.status} records found`,
      });
    }

    // Check for OUT without corresponding IN
    if (current.status === 'OUT' && i === 0) {
      inconsistencies.push({
        date: current.date,
        issue: 'OUT record without corresponding IN',
      });
    }
  }

  return {
    inconsistencies,
    totalInconsistent: inconsistencies.length,
  };
};