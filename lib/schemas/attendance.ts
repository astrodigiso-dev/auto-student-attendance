import { z } from 'zod';
import { format, getMonth, getYear, parseISO, startOfMonth, endOfMonth, getDaysInMonth } from 'date-fns';

// Helper functions for attendance reporting
export const getSchoolDays = (startDate: string, endDate: string): string[] => {
  const start = parseISO(startDate);
  const end = parseISO(endDate);
  const dates: string[] = [];

  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const dayOfWeek = date.getDay();
    // Exclude Saturday (6) and Sunday (0)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      dates.push(format(new Date(date), 'yyyy-MM-dd'));
    }
  }

  return dates;
};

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

export interface AttendanceStats {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  halfDayDays: number;
  attendancePercentage: number;
  averageMinutes: number;
}

export const calculateAttendanceStats = (
  records: Array<{ date: string; status: string; totalMinutes?: number }>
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

export const determineAttendanceStatus = (
  checkInTime?: Date,
  checkOutTime?: Date,
  totalMinutes?: number
): 'present' | 'absent' | 'late' | 'half_day' | 'early_departure' => {
  if (!checkInTime) {
    return 'absent';
  }

  const isLate = checkInTime.getHours() > 7 || (checkInTime.getHours() === 7 && checkInTime.getMinutes() > 0);
  const isEarlyDeparture = checkOutTime && (checkOutTime.getHours() < 12 || (checkOutTime.getHours() === 12 && checkOutTime.getMinutes() < 0));
  const isHalfDay = totalMinutes && totalMinutes < 240; // Less than 4 hours

  if (isHalfDay) return 'half_day';
  if (isEarlyDeparture) return 'early_departure';
  if (isLate) return 'late';
  return 'present';
};

// Student validation schemas
export const createStudentSchema = z.object({
  studentNumber: z.string().min(1, "Student number is required").max(50),
  name: z.string().min(1, "Student name is required").max(100),
  classId: z.number().int().positive("Class ID must be a positive integer"),
  nisn: z.string().optional(),
  email: z.string().email("Invalid email format").optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  isActive: z.enum(['true', 'false']).default('true'),
});

export const updateStudentSchema = createStudentSchema.partial();

export const studentQuerySchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? Math.min(parseInt(val), 100) : 20),
  search: z.string().optional(),
  classId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  gradeLevel: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  isActive: z.enum(['true', 'false', '']).optional().transform(val => val === '' ? undefined : val),
  sortBy: z.enum(['name', 'studentNumber', 'className', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Class validation schemas
export const createClassSchema = z.object({
  name: z.string().min(1, "Class name is required").max(50),
  gradeLevel: z.number().int().min(1).max(13, "Grade level must be between 1 and 13"),
  description: z.string().optional(),
});

export const updateClassSchema = createClassSchema.partial();

export const classQuerySchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? Math.min(parseInt(val), 100) : 20),
  search: z.string().optional(),
  gradeLevel: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  sortBy: z.enum(['name', 'gradeLevel', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Attendance validation schemas
export const attendanceScanSchema = z.object({
  studentNumber: z.string().min(1, "Student number is required"),
  deviceLocation: z.string().optional(),
  timestamp: z.string().datetime().optional(),
});

export const attendanceQuerySchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? Math.min(parseInt(val), 100) : 50),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format").optional(),
  studentNumber: z.string().optional(),
  studentId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  classId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  status: z.enum(['IN', 'OUT']).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be in YYYY-MM-DD format").optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be in YYYY-MM-DD format").optional(),
});

// Report validation schemas
export const dailyReportQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format").optional(),
  classId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  gradeLevel: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  export: z.enum(['csv', 'excel']).optional(),
});

export const monthlyReportQuerySchema = z.object({
  year: z.string().transform(val => val ? parseInt(val) : new Date().getFullYear()),
  month: z.string().transform(val => val ? parseInt(val) : new Date().getMonth() + 1),
  classId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  gradeLevel: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  export: z.enum(['csv', 'excel']).optional(),
});

export const semesterReportQuerySchema = z.object({
  semester: z.enum(['1', '2']).transform(val => parseInt(val) as 1 | 2),
  academicYear: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  classId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  gradeLevel: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  export: z.enum(['csv', 'excel']).optional(),
});

// Export types for use in other files
export type CreateStudent = z.infer<typeof createStudentSchema>;
export type UpdateStudent = z.infer<typeof updateStudentSchema>;
export type StudentQuery = z.infer<typeof studentQuerySchema>;

export type CreateClass = z.infer<typeof createClassSchema>;
export type UpdateClass = z.infer<typeof updateClassSchema>;
export type ClassQuery = z.infer<typeof classQuerySchema>;

export type AttendanceScan = z.infer<typeof attendanceScanSchema>;
export type AttendanceQuery = z.infer<typeof attendanceQuerySchema>;

export type DailyReportQuery = z.infer<typeof dailyReportQuerySchema>;
export type MonthlyReportQuery = z.infer<typeof monthlyReportQuerySchema>;
export type SemesterReportQuery = z.infer<typeof semesterReportQuerySchema>;