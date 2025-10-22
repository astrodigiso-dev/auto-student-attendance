import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, attendanceSummaries, students, classes } from '@/db';
import { eq, and, gte, lte, sql, desc, asc, count } from 'drizzle-orm';
import { format, startOfMonth, endOfMonth, getDaysInMonth, isWeekend } from 'date-fns';
import {
  monthlyReportQuerySchema,
  getSchoolDays,
  calculateAttendanceStats
} from '@/lib/schemas/attendance';

// GET /api/reports/monthly - Generate monthly attendance report
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = monthlyReportQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    const {
      year = new Date().getFullYear(),
      month = new Date().getMonth() + 1, // JS months are 0-based
      classId,
      gradeLevel,
      export: exportFormat
    } = query;

    // Build date strings for the specified month
    const monthStr = month.toString().padStart(2, '0');
    const startDate = `${year}-${monthStr}-01`;
    const endDate = format(endOfMonth(new Date(year, month - 1)), 'yyyy-MM-dd');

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

    // Get school days for the month (excluding weekends)
    const schoolDays = getSchoolDays(startDate, endDate);
    const totalSchoolDays = schoolDays.length;

    // Get attendance summaries for all students in the specified month
    const attendanceRecords = await db
      .select({
        studentId: attendanceSummaries.studentId,
        date: attendanceSummaries.date,
        checkInTime: attendanceSummaries.checkInTime,
        checkOutTime: attendanceSummaries.checkOutTime,
        status: attendanceSummaries.status,
        totalMinutes: attendanceSummaries.totalMinutes,
        notes: attendanceSummaries.notes,
      })
      .from(attendanceSummaries)
      .where(
        and(
          gte(attendanceSummaries.date, startDate),
          lte(attendanceSummaries.date, endDate)
        )
      );

    // Group attendance records by student
    const attendanceByStudent = new Map();
    attendanceRecords.forEach(record => {
      if (!attendanceByStudent.has(record.studentId)) {
        attendanceByStudent.set(record.studentId, []);
      }
      attendanceByStudent.get(record.studentId).push(record);
    });

    // Calculate statistics for each student
    const monthlyReport = allStudents.map(student => {
      const studentAttendance = attendanceByStudent.get(student.id) || [];

      // Calculate daily attendance statistics
      const stats = calculateAttendanceStats(studentAttendance.map(record => ({
        date: record.date,
        checkInTime: record.checkInTime || undefined,
        checkOutTime: record.checkOutTime || undefined,
        status: record.status as any,
        totalMinutes: record.totalMinutes || undefined,
        notes: record.notes || undefined,
      })));

      // Get detailed daily breakdown
      const dailyBreakdown = [];
      for (const schoolDay of schoolDays) {
        const dayRecord = studentAttendance.find(record => record.date === schoolDay);
        dailyBreakdown.push({
          date: schoolDay,
          status: dayRecord?.status || 'absent',
          checkInTime: dayRecord?.checkInTime,
          checkOutTime: dayRecord?.checkOutTime,
          totalMinutes: dayRecord?.totalMinutes || 0,
        });
      }

      return {
        id: student.id,
        studentNumber: student.studentNumber,
        name: student.name,
        classId: student.classId,
        className: student.className,
        gradeLevel: student.gradeLevel,
        statistics: {
          totalSchoolDays,
          totalDays: stats.totalDays,
          presentDays: stats.presentDays,
          absentDays: stats.absentDays,
          lateDays: stats.lateDays,
          halfDayDays: stats.halfDayDays,
          attendancePercentage: stats.attendancePercentage,
          averageMinutes: stats.averageMinutes,
          totalAbsentDays: totalSchoolDays - stats.presentDays,
        },
        dailyBreakdown,
      };
    });

    // Calculate overall statistics
    const overallStats = {
      totalStudents: allStudents.length,
      totalSchoolDays,
      averageAttendancePercentage: monthlyReport.length > 0
        ? Math.round(monthlyReport.reduce((sum, student) => sum + student.statistics.attendancePercentage, 0) / monthlyReport.length)
        : 0,
      totalPresentDays: monthlyReport.reduce((sum, student) => sum + student.statistics.presentDays, 0),
      totalAbsentDays: monthlyReport.reduce((sum, student) => sum + student.statistics.absentDays, 0),
      totalLateDays: monthlyReport.reduce((sum, student) => sum + student.statistics.lateDays, 0),
      totalHalfDays: monthlyReport.reduce((sum, student) => sum + student.statistics.halfDayDays, 0),
    };

    // Generate monthly trend data (day by day attendance)
    const monthlyTrend = schoolDays.map(date => {
      const dateAttendance = attendanceRecords.filter(record => record.date === date);
      const presentCount = dateAttendance.filter(record =>
        ['present', 'late', 'half_day', 'early_departure'].includes(record.status)
      ).length;

      return {
        date,
        present: presentCount,
        absent: allStudents.length - presentCount,
        attendancePercentage: allStudents.length > 0 ? Math.round((presentCount / allStudents.length) * 100) : 0,
      };
    });

    // Handle export requests
    if (exportFormat) {
      if (exportFormat === 'csv') {
        const csvData = generateMonthlyReportCSV(year, month, monthlyReport, overallStats);
        return new NextResponse(csvData, {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': `attachment; filename="attendance_report_${year}_${monthStr}.csv"`,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        year,
        month,
        monthName: format(new Date(year, month - 1), 'MMMM yyyy'),
        startDate,
        endDate,
        students: monthlyReport,
        overallStatistics: overallStats,
        monthlyTrend,
        filters: {
          classId,
          gradeLevel,
        },
      },
    });

  } catch (error) {
    console.error('Error generating monthly report:', error);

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

// Generate CSV for monthly report
function generateMonthlyReportCSV(year: number, month: number, students: any[], overallStats: any): string {
  const monthStr = month.toString().padStart(2, '0');

  const headers = [
    'Student Number',
    'Name',
    'Class',
    'Grade Level',
    'Total School Days',
    'Present Days',
    'Absent Days',
    'Late Days',
    'Half Day Days',
    'Attendance %',
    'Average Minutes'
  ];

  const rows = students.map(student => [
    student.studentNumber,
    student.name,
    student.className || 'No Class',
    student.gradeLevel || 'N/A',
    student.statistics.totalSchoolDays,
    student.statistics.presentDays,
    student.statistics.absentDays,
    student.statistics.lateDays,
    student.statistics.halfDayDays,
    `${student.statistics.attendancePercentage}%`,
    student.statistics.averageMinutes || 0
  ]);

  // Add summary rows at the end
  rows.push(['', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['MONTHLY SUMMARY', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Students', overallStats.totalStudents, '', '', '', '', '', '', '', '', '']);
  rows.push(['Total School Days', overallStats.totalSchoolDays, '', '', '', '', '', '', '', '', '']);
  rows.push(['Average Attendance %', `${overallStats.averageAttendancePercentage}%`, '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Present Days', overallStats.totalPresentDays, '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Absent Days', overallStats.totalAbsentDays, '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Late Days', overallStats.totalLateDays, '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Half Days', overallStats.totalHalfDays, '', '', '', '', '', '', '', '', '']);

  return [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
}

// POST /api/reports/monthly - Trigger monthly report generation (for automated processes)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month } = body;

    const reportYear = year || new Date().getFullYear();
    const reportMonth = month || new Date().getMonth() + 1;

    // In a real implementation, this might:
    // 1. Process raw attendance records for the month
    // 2. Generate summaries
    // 3. Create detailed breakdowns
    // 4. Send notifications to parents about monthly performance
    // 5. Update statistics
    // 6. Cache the report

    return NextResponse.json({
      success: true,
      message: 'Monthly report generation started',
      data: {
        year: reportYear,
        month: reportMonth,
        estimatedCompletion: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
        jobId: `monthly_report_${reportYear}_${reportMonth}_${Date.now()}`,
      },
    });

  } catch (error) {
    console.error('Error starting monthly report generation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}