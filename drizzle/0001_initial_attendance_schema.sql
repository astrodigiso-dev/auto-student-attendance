-- Create classes table
CREATE TABLE IF NOT EXISTS "classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"grade_level" integer NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

-- Create indexes for classes
CREATE INDEX IF NOT EXISTS "classes_name_idx" ON "classes" ("name");
CREATE INDEX IF NOT EXISTS "classes_grade_level_idx" ON "classes" ("grade_level");

-- Create students table
CREATE TABLE IF NOT EXISTS "students" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_number" text NOT NULL,
	"name" text NOT NULL,
	"class_id" integer NOT NULL,
	"nisn" text,
	"email" text,
	"phone" text,
	"address" text,
	"is_active" text DEFAULT 'true' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "students_student_number_unique" UNIQUE("student_number"),
	CONSTRAINT "students_nisn_unique" UNIQUE("nisn"),
	CONSTRAINT "students_email_unique" UNIQUE("email")
);

-- Create indexes for students
CREATE INDEX IF NOT EXISTS "students_student_number_idx" ON "students" ("student_number");
CREATE INDEX IF NOT EXISTS "students_name_idx" ON "students" ("name");
CREATE INDEX IF NOT EXISTS "students_class_id_idx" ON "students" ("class_id");
CREATE INDEX IF NOT EXISTS "students_nisn_idx" ON "students" ("nisn");

-- Create attendance_records table
CREATE TABLE IF NOT EXISTS "attendance_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL,
	"date" text NOT NULL,
	"status" text NOT NULL,
	"device_location" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

-- Create indexes for attendance_records
CREATE INDEX IF NOT EXISTS "attendance_student_date_idx" ON "attendance_records" ("student_id", "date");
CREATE INDEX IF NOT EXISTS "attendance_student_date_status_idx" ON "attendance_records" ("student_id", "date", "status");
CREATE INDEX IF NOT EXISTS "attendance_timestamp_idx" ON "attendance_records" ("timestamp");
CREATE INDEX IF NOT EXISTS "attendance_date_idx" ON "attendance_records" ("date");

-- Create attendance_summaries table
CREATE TABLE IF NOT EXISTS "attendance_summaries" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"date" text NOT NULL,
	"check_in_time" timestamp,
	"check_out_time" timestamp,
	"status" text DEFAULT 'present' NOT NULL,
	"total_minutes" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_summary_student_date_unique" PRIMARY KEY("student_id", "date")
);

-- Create additional indexes for attendance_summaries
CREATE INDEX IF NOT EXISTS "attendance_summary_student_idx" ON "attendance_summaries" ("student_id");
CREATE INDEX IF NOT EXISTS "attendance_summary_date_idx" ON "attendance_summaries" ("date");
CREATE INDEX IF NOT EXISTS "attendance_summary_status_idx" ON "attendance_summaries" ("status");

-- Add foreign key constraints
DO $$
BEGIN
    -- Add foreign key for students.class_id -> classes.id
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'students_class_id_fkey') THEN
        ALTER TABLE "students" ADD CONSTRAINT "students_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE no action ON UPDATE no action;
    END IF;

    -- Add foreign key for attendance_records.student_id -> students.id
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'attendance_records_student_id_fkey') THEN
        ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE no action ON UPDATE no action;
    END IF;

    -- Add foreign key for attendance_summaries.student_id -> students.id
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'attendance_summaries_student_id_fkey') THEN
        ALTER TABLE "attendance_summaries" ADD CONSTRAINT "attendance_summaries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE no action ON UPDATE no action;
    END IF;
END $$;