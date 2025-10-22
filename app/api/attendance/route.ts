import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, students, attendanceRecords, attendanceSummaries } from '@/db';
import { eq, and, gte, lte, desc, sql } from 'drizzle-orm';
import { format, parseISO, startOfDay, endOfDay } from 'date-fns';

// Validation schema for attendance scan requests
const attendanceScanSchema = z.object({
  studentNumber: z.string().min(1, "Student number is required"),
  deviceLocation: z.string().optional(),
  timestamp: z.string().datetime().optional(), // Optional timestamp for batch processing
});

// Helper function to determine if timestamp is within working hours
const isWithinWorkingHours = (date: Date): boolean => {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const timeInMinutes = hour * 60 + minute;

  // School hours: 6:00 AM to 15:00 PM (3 PM)
  const schoolStart = 6 * 60; // 6:00 AM
  const schoolEnd = 15 * 60;  // 3:00 PM

  return timeInMinutes >= schoolStart && timeInMinutes <= schoolEnd;
};

// Helper function to determine late status
const isLate = (checkInTime: Date): boolean => {
  const hour = checkInTime.getHours();
  const minute = checkInTime.getMinutes();
  const timeInMinutes = hour * 60 + minute;

  // Late after 7:00 AM
  const lateThreshold = 7 * 60; // 7:00 AM

  return timeInMinutes > lateThreshold;
};

// Helper function to detect duplicate scans (within 5 minutes)
const isDuplicateScan = async (
  studentId: number,
  timestamp: Date,
  status: string
): Promise<boolean> => {
  const fiveMinutesAgo = new Date(timestamp.getTime() - 5 * 60 * 1000);

  const existingRecord = await db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.studentId, studentId),
        eq(attendanceRecords.status, status as 'IN' | 'OUT'),
        gte(attendanceRecords.timestamp, fiveMinutesAgo)
      )
    )
    .limit(1);

  return existingRecord.length > 0;
};

// Helper function to create or update daily attendance summary
const updateAttendanceSummary = async (
  studentId: number,
  date: string,
  checkInTime?: Date,
  checkOutTime?: Date
): Promise<void> => {
  const existingSummary = await db
    .select()
    .from(attendanceSummaries)
    .where(
      and(
        eq(attendanceSummaries.studentId, studentId),
        eq(attendanceSummaries.date, date)
      )
    )
    .limit(1);

  let status = 'present';
  let totalMinutes = 0;
  let notes = '';

  if (checkInTime && checkOutTime) {
    totalMinutes = Math.round((checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60));

    // Determine status based on check-in time and total minutes
    if (isLate(checkInTime)) {
      status = 'late';
    }
    if (totalMinutes < 240) { // Less than 4 hours
      status = 'half_day';
    }
  } else if (checkInTime) {
    if (isLate(checkInTime)) {
      status = 'late';
    }
  }

  const summaryData = {
    checkInTime: checkInTime || null,
    checkOutTime: checkOutTime || null,
    status,
    totalMinutes,
    notes,
    updatedAt: new Date(),
  };

  if (existingSummary.length > 0) {
    await db
      .update(attendanceSummaries)
      .set(summaryData)
      .where(
        and(
          eq(attendanceSummaries.studentId, studentId),
          eq(attendanceSummaries.date, date)
        )
      );
  } else {
    await db.insert(attendanceSummaries).values({
      studentId,
      date,
      ...summaryData,
      createdAt: new Date(),
    });
  }
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { studentNumber, deviceLocation, timestamp: providedTimestamp } = attendanceScanSchema.parse(body);

    // Use provided timestamp or current time
    const timestamp = providedTimestamp ? parseISO(providedTimestamp) : new Date();

    // Validate timestamp is not in the future (allow 5-minute buffer for clock sync)
    const now = new Date();
    if (timestamp > new Date(now.getTime() + 5 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Timestamp cannot be in the future' },
        { status: 400 }
      );
    }

    // Find the student
    const student = await db
      .select()
      .from(students)
      .where(eq(students.studentNumber, studentNumber))
      .limit(1);

    if (student.length === 0) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    const [studentRecord] = student;

    // Check if student is active
    if (studentRecord.isActive !== 'true') {
      return NextResponse.json(
        { error: 'Student is not active' },
        { status: 403 }
      );
    }

    const today = format(timestamp, 'yyyy-MM-dd');
    const studentId = studentRecord.id;

    // Get the last attendance record for today to determine IN/OUT status
    const lastRecord = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, studentId),
          eq(attendanceRecords.date, today)
        )
      )
      .orderBy(desc(attendanceRecords.timestamp))
      .limit(1);

    let status: 'IN' | 'OUT';

    // Determine if this should be IN or OUT
    if (lastRecord.length === 0) {
      // First scan of the day - must be IN
      status = 'IN';
    } else {
      const lastScan = lastRecord[0];

      if (lastScan.status === 'IN') {
        // Last scan was IN, so this should be OUT
        status = 'OUT';
      } else {
        // Last scan was OUT, so this should be IN (multiple entries/exits possible)
        status = 'IN';
      }
    }

    // Check for duplicate scan
    const isDuplicate = await isDuplicateScan(studentId, timestamp, status);
    if (isDuplicate) {
      return NextResponse.json(
        {
          error: 'Duplicate scan detected',
          message: 'Please wait at least 5 minutes before scanning again',
          status: 'duplicate'
        },
        { status: 409 }
      );
    }

    // Create attendance record
    const [newRecord] = await db.insert(attendanceRecords).values({
      studentId,
      timestamp,
      date: today,
      status,
      deviceLocation: deviceLocation || 'Unknown',
      createdAt: new Date(),
    }).returning();

    // Update attendance summary
    if (status === 'IN') {
      await updateAttendanceSummary(studentId, today, timestamp, undefined);
    } else {
      // For OUT, get the corresponding IN time to update summary
      const todayRecords = await db
        .select()
        .from(attendanceRecords)
        .where(
          and(
            eq(attendanceRecords.studentId, studentId),
            eq(attendanceRecords.date, today),
            eq(attendanceRecords.status, 'IN')
          )
        )
        .orderBy(desc(attendanceRecords.timestamp))
        .limit(1);

      const checkInTime = todayRecords.length > 0 ? todayRecords[0].timestamp : undefined;
      await updateAttendanceSummary(studentId, today, checkInTime, timestamp);
    }

    // Return success response with relevant information
    return NextResponse.json({
      success: true,
      message: `Attendance recorded successfully: ${status}`,
      data: {
        id: newRecord.id,
        studentName: studentRecord.name,
        studentNumber: studentRecord.studentNumber,
        status,
        timestamp: newRecord.timestamp,
        date: today,
        deviceLocation: deviceLocation || 'Unknown',
      }
    });

  } catch (error) {
    console.error('Error processing attendance scan:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET endpoint for retrieving attendance records (for testing/admin purposes)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    const studentNumber = searchParams.get('studentNumber');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    let query = db
      .select({
        id: attendanceRecords.id,
        studentName: students.name,
        studentNumber: students.studentNumber,
        timestamp: attendanceRecords.timestamp,
        date: attendanceRecords.date,
        status: attendanceRecords.status,
        deviceLocation: attendanceRecords.deviceLocation,
        notes: attendanceRecords.notes,
      })
      .from(attendanceRecords)
      .leftJoin(students, eq(attendanceRecords.studentId, students.id))
      .orderBy(desc(attendanceRecords.timestamp))
      .limit(limit)
      .offset(offset);

    // Apply filters
    if (date) {
      query = query.where(eq(attendanceRecords.date, date));
    }

    if (studentNumber) {
      query = query.where(eq(students.studentNumber, studentNumber));
    }

    const records = await query;

    return NextResponse.json({
      success: true,
      data: records,
      pagination: {
        limit,
        offset,
        total: records.length,
      },
    });

  } catch (error) {
    console.error('Error retrieving attendance records:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}