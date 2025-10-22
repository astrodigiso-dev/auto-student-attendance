import { pgTable, text, timestamp, integer, serial, index, primaryKey } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Enum for attendance status
export const attendanceStatus = ['IN', 'OUT'] as const;

// Classes table - represents school classes/grades
export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g., "XII IPA 1", "XI IPS 2"
  gradeLevel: integer("grade_level").notNull(), // e.g., 10, 11, 12
  description: text("description"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
}, (table) => ({
  nameIdx: index("classes_name_idx").on(table.name),
  gradeLevelIdx: index("classes_grade_level_idx").on(table.gradeLevel),
}));

// Students table - contains student information
export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  studentNumber: text("student_number").notNull().unique(), // Student ID number for card scanning
  name: text("name").notNull(),
  classId: integer("class_id")
    .references(() => classes.id, { onDelete: "set null" })
    .notNull(),
  nisn: text("nisn").unique(), // National Student Identification Number (Indonesia)
  email: text("email").unique(),
  phone: text("phone"),
  address: text("address"),
  isActive: text("is_active", { enum: ['true', 'false'] })
    .default('true')
    .notNull(),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
}, (table) => ({
  studentNumberIdx: index("students_student_number_idx").on(table.studentNumber),
  nameIdx: index("students_name_idx").on(table.name),
  classIdIdx: index("students_class_id_idx").on(table.classId),
  nisnIdx: index("students_nisn_idx").on(table.nisn),
}));

// Attendance records table - tracks all check-in and check-out events
export const attendanceRecords = pgTable("attendance_records", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id")
    .references(() => students.id, { onDelete: "cascade" })
    .notNull(),
  timestamp: timestamp("timestamp")
    .$defaultFn(() => new Date())
    .notNull(),
  date: text("date").notNull(), // Format: YYYY-MM-DD for easy querying
  status: text("status", { enum: attendanceStatus })
    .notNull(),
  deviceLocation: text("device_location"), // e.g., "Main Gate", "Library", etc.
  notes: text("notes"), // Optional notes for special cases
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
}, (table) => ({
  studentDateIdx: index("attendance_student_date_idx").on(table.studentId, table.date),
  studentDateStatusIdx: index("attendance_student_date_status_idx").on(table.studentId, table.date, table.status),
  timestampIdx: index("attendance_timestamp_idx").on(table.timestamp),
  dateIdx: index("attendance_date_idx").on(table.date),
}));

// Attendance summary table - pre-calculated daily summaries for faster reporting
export const attendanceSummaries = pgTable("attendance_summaries", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id")
    .references(() => students.id, { onDelete: "cascade" })
    .notNull(),
  date: text("date").notNull(),
  checkInTime: timestamp("check_in_time"),
  checkOutTime: timestamp("check_out_time"),
  status: text("status", {
    enum: ['present', 'absent', 'late', 'half_day', 'early_departure']
  }).notNull().default('present'),
  totalMinutes: integer("total_minutes"), // Total minutes at school
  notes: text("notes"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => new Date())
    .notNull(),
}, (table) => ({
  studentDateUnique: primaryKey("attendance_summary_student_date_unique", table.studentId, table.date),
  studentIdx: index("attendance_summary_student_idx").on(table.studentId),
  dateIdx: index("attendance_summary_date_idx").on(table.date),
  statusIdx: index("attendance_summary_status_idx").on(table.status),
}));

// Export all table types
export type Class = typeof classes.$inferSelect;
export type NewClass = typeof classes.$inferInsert;
export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type NewAttendanceRecord = typeof attendanceRecords.$inferInsert;
export type AttendanceSummary = typeof attendanceSummaries.$inferSelect;
export type NewAttendanceSummary = typeof attendanceSummaries.$inferInsert;

// Export all tables
export {
  classes,
  students,
  attendanceRecords,
  attendanceSummaries,
};