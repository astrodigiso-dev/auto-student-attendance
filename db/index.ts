import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as authSchema from './schema/auth';
import * as attendanceSchema from './schema/attendance';

export const db = drizzle(process.env.DATABASE_URL!, {
  schema: { ...authSchema, ...attendanceSchema },
});

// Re-export all schemas for easy access
export { authSchema, attendanceSchema };

// Export specific tables for convenience
export const { user, session, account, verification } = authSchema;
export const {
  classes,
  students,
  attendanceRecords,
  attendanceSummaries,
  type Class,
  type NewClass,
  type Student,
  type NewStudent,
  type AttendanceRecord,
  type NewAttendanceRecord,
  type AttendanceSummary,
  type NewAttendanceSummary
} = attendanceSchema;