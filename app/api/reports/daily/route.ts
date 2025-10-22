import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, attendanceSummaries, students, classes, attendanceRecords } from '@/db';
import { eq, and, gte, lte, sql, desc, asc, isNull } from 'drizzle-orm';
import { format, parseISO, startOfDay, endOfDay } from 'date-fns';
import {
  dailyReportQuerySchema,
  getCurrentSemester,
  getSchoolDays,
  determineAttendanceStatus
} from '@/lib/schemas/attendance';

// GET /api/reports/daily - Generate daily attendance report
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = dailyReportQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    // Default to today if no date provided
    const reportDate = query.date || format(new Date(), 'yyyy-MM-dd');
    const reportDateObj = parseISO(reportDate);

    const {
      classId,
      gradeLevel,
      export: exportFormat
    } = query;

    // Get all active students (with optional class/grade filtering)
    let studentsQuery = db
      .select({
        id: students.id,
        studentNumber: students.studentNumber,
        name: students.name,
        classId: students.classId,
        className: classes.name,
        gradeLevel: classes.gradeLevel,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(eq(students.isActive, 'true'));

    // Apply filters
    const conditions = [];
    if (classId) {
      conditions.push(eq(students.classId, classId));
    }
    if (gradeLevel) {
      conditions.push(eq(classes.gradeLevel, gradeLevel));
    }

    if (conditions.length > 0) {
      studentsQuery = studentsQuery.where(and(...conditions));
    }

    const allStudents = await studentsQuery.orderBy(
      asc(classes.gradeLevel),
      asc(classes.name),
      asc(students.name)
    );

    // Get attendance records for the specific date
    const attendanceRecords = await db
      .select({
        studentId: attendanceSummaries.studentId,
        checkInTime: attendanceSummaries.checkInTime,
        checkOutTime: attendanceSummaries.checkOutTime,
        status: attendanceSummaries.status,
        totalMinutes: attendanceSummaries.totalMinutes,
        notes: attendanceSummaries.notes,
      })
      .from(attendanceSummaries)
      .where(eq(attendanceSummaries.date, reportDate));

    // Create attendance lookup map
    const attendanceMap = new Map();
    attendanceRecords.forEach(record => {
      attendanceMap.set(record.studentId, record);
    });

    // Combine student data with attendance data
    const dailyReport = allStudents.map(student => {
      const attendance = attendanceMap.get(student.id) || {};

      // Determine status if no record exists
      let finalStatus = attendance.status;
      if (!attendance.status) {
        // Check if it's a school day (weekday)
        const dayOfWeek = reportDateObj.getDay();
        const isSchoolDay = dayOfWeek !== 0 && dayOfWeek !== 6; // Not Saturday or Sunday

        if (isSchoolDay) {
          // Check if current time is after school hours - mark as absent if no record
          const now = new Date();
          const schoolEndTime = endOfDay(reportDateObj);
          schoolEndTime.setHours(15, 30, 0, 0); // 3:30 PM

          if (now > schoolEndTime) {
            finalStatus = 'absent';
          } else {
            finalStatus = 'not_recorded';
          }
        } else {
          finalStatus = 'weekend';
        }
      }

      return {
        id: student.id,
        studentNumber: student.studentNumber,
        name: student.name,
        classId: student.classId,
        className: student.className,
        gradeLevel: student.gradeLevel,
        checkInTime: attendance.checkInTime,
        checkOutTime: attendance.checkOutTime,
        status: finalStatus,
        totalMinutes: attendance.totalMinutes,
        notes: attendance.notes,
        // Additional calculated fields
        lateMinutes: attendance.checkInTime && attendance.checkInTime.getHours() > 7
          ? (attendance.checkInTime.getHours() - 7) * 60 + attendance.checkInTime.getMinutes()
          : 0,
        isLate: finalStatus === 'late',
        isEarlyDeparture: attendance.checkOutTime && attendance.checkOutTime.getHours() < 12,
        isHalfDay: attendance.totalMinutes && attendance.totalMinutes < 240,
      };
    });

    // Calculate summary statistics
    const stats = {
      totalStudents: allStudents.length,
      present: dailyReport.filter(r => ['present', 'late', 'half_day', 'early_departure'].includes(r.status)).length,
      absent: dailyReport.filter(r => r.status === 'absent').length,
      late: dailyReport.filter(r => r.status === 'late').length,
      halfDay: dailyReport.filter(r => r.status === 'half_day').length,
      earlyDeparture: dailyReport.filter(r => r.status === 'early_departure').length,
      notRecorded: dailyReport.filter(r => r.status === 'not_recorded').length,
      weekend: dailyReport.filter(r => r.status === 'weekend').length,
      attendancePercentage: allStudents.length > 0
        ? Math.round((dailyReport.filter(r => ['present', 'late', 'half_day', 'early_departure'].includes(r.status)).length / allStudents.length) * 100)
        : 0,
    };

    // Handle export requests
    if (exportFormat) {
      if (exportFormat === 'csv') {
        const csvData = generateDailyReportCSV(reportDate, dailyReport, stats);
        return new NextResponse(csvData, {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': `attachment; filename="attendance_report_${reportDate}.csv"`,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        reportDate,
        dateObj: reportDateObj,
        students: dailyReport,
        statistics: stats,
        filters: {
          classId,
          gradeLevel,
        },
      },
    });

  } catch (error) {
    console.error('Error generating daily report:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Generate CSV for daily report
function generateDailyReportCSV(date: string, students: any[], stats: any): string {
  const headers = [
    'Student Number',
    'Name',
    'Class',
    'Grade Level',
    'Check In Time',
    'Check Out Time',
    'Status',
    'Total Minutes',
    'Late (minutes)',
    'Notes'
  ];

  const rows = students.map(student => [
    student.studentNumber,
    student.name,
    student.className || 'No Class',
    student.gradeLevel || 'N/A',
    student.checkInTime ? format(new Date(student.checkInTime), 'HH:mm:ss') : '',
    student.checkOutTime ? format(new Date(student.checkOutTime), 'HH:mm:ss') : '',
    student.status,
    student.totalMinutes || 0,
    student.lateMinutes || 0,
    student.notes || ''
  ]);

  // Add summary rows at the end
  rows.push(['', '', '', '', '', '', '', '', '', '']);
  rows.push(['SUMMARY STATISTICS', '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Students', stats.totalStudents, '', '', '', '', '', '', '', '']);
  rows.push(['Present', stats.present, '', '', '', '', '', '', '', '']);
  rows.push(['Absent', stats.absent, '', '', '', '', '', '', '', '']);
  rows.push(['Late', stats.late, '', '', '', '', '', '', '', '']);
  rows.push(['Half Day', stats.halfDay, '', '', '', '', '', '', '', '']);
  rows.push(['Early Departure', stats.earlyDeparture, '', '', '', '', '', '', '', '']);
  rows.push(['Not Recorded', stats.notRecorded, '', '', '', '', '', '', '', '']);
  rows.push(['Weekend', stats.weekend, '', '', '', '', '', '', '', '']);
  rows.push(['Attendance %', `${stats.attendancePercentage}%`, '', '', '', '', '', '', '', '']);

  return [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
}

// POST /api/reports/daily - Trigger daily report generation (for automated processes)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { date, generateForAllClasses } = body;

    const reportDate = date || format(new Date(), 'yyyy-MM-dd');

    // In a real implementation, this might:
    // 1. Process raw attendance records for the day
    // 2. Generate summaries
    // 3. Send notifications to parents
    // 4. Update statistics
    // 5. Cache the report

    return NextResponse.json({
      success: true,
      message: 'Daily report generation started',
      data: {
        reportDate,
        estimatedCompletion: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 minutes
        jobId: `daily_report_${reportDate}_${Date.now()}`,
      },
    });

  } catch (error) {
    console.error('Error starting daily report generation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}