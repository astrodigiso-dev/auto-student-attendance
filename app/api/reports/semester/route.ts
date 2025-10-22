import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, attendanceSummaries, students, classes } from '@/db';
import { eq, and, gte, lte, sql, asc, desc } from 'drizzle-orm';
import { format, parseISO, getMonth, getYear } from 'date-fns';
import {
  semesterReportQuerySchema,
  getSemesterRanges,
  getCurrentSemester,
  getSchoolDays,
  calculateAttendanceStats
} from '@/lib/schemas/attendance';

// GET /api/reports/semester - Generate semester attendance report
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = semesterReportQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    const {
      semester: requestedSemester,
      academicYear: requestedYear,
      classId,
      gradeLevel,
      export: exportFormat
    } = query;

    // Determine semester date ranges
    const currentYear = new Date().getFullYear();
    const academicYear = requestedYear || (getMonth(new Date()) >= 6 ? currentYear : currentYear - 1);
    const semesterRanges = getSemesterRanges();

    // Select the requested semester or current semester
    let selectedSemester;
    if (requestedSemester === 1) {
      selectedSemester = semesterRanges[0];
    } else if (requestedSemester === 2) {
      selectedSemester = semesterRanges[1];
    } else {
      selectedSemester = getCurrentSemester();
    }

    const { startDate, endDate, name: semesterName } = selectedSemester;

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

    // Get school days for the semester (excluding weekends)
    const schoolDays = getSchoolDays(startDate, endDate);
    const totalSchoolDays = schoolDays.length;

    // Get attendance summaries for all students in the semester
    const attendanceRecords = await db
      .select({
        studentId: attendanceSummaries.studentId,
        date: attendanceSummaries.date,
        status: attendanceSummaries.status,
        totalMinutes: attendanceSummaries.totalMinutes,
        checkInTime: attendanceSummaries.checkInTime,
        checkOutTime: attendanceSummaries.checkOutTime,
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

    // Calculate comprehensive statistics for each student
    const semesterReport = allStudents.map(student => {
      const studentAttendance = attendanceByStudent.get(student.id) || [];

      // Calculate attendance statistics
      const stats = calculateAttendanceStats(studentAttendance.map(record => ({
        date: record.date,
        checkInTime: record.checkInTime || undefined,
        checkOutTime: record.checkOutTime || undefined,
        status: record.status as any,
        totalMinutes: record.totalMinutes || undefined,
      })));

      // Group by month for monthly breakdown
      const monthlyBreakdown = new Map();
      studentAttendance.forEach(record => {
        const recordDate = parseISO(record.date);
        const monthKey = `${getYear(recordDate)}-${(getMonth(recordDate) + 1).toString().padStart(2, '0')}`;

        if (!monthlyBreakdown.has(monthKey)) {
          monthlyBreakdown.set(monthKey, {
            month: monthKey,
            records: [],
            stats: { presentDays: 0, absentDays: 0, lateDays: 0, halfDayDays: 0 }
          });
        }

        monthlyBreakdown.get(monthKey).records.push(record);
      });

      // Calculate monthly statistics
      monthlyBreakdown.forEach((monthData, monthKey) => {
        const monthStats = calculateAttendanceStats(monthData.records.map(record => ({
          date: record.date,
          checkInTime: record.checkInTime || undefined,
          checkOutTime: record.checkOutTime || undefined,
          status: record.status as any,
          totalMinutes: record.totalMinutes || undefined,
        })));

        monthData.stats = monthStats;
        monthData.schoolDays = getSchoolDays(
          `${monthKey}-01`,
          format(new Date(getYear(parseISO(`${monthKey}-01`)), getMonth(parseISO(`${monthKey}-01`))), 'yyyy-MM-dd')
        ).length;
      });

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
          // Additional semester-specific metrics
          attendanceGrade: getAttendanceGrade(stats.attendancePercentage),
          isEligibleForFinalExam: stats.attendancePercentage >= 75, // Common requirement
          warningLevel: getWarningLevel(stats.attendancePercentage),
        },
        monthlyBreakdown: Array.from(monthlyBreakdown.values()).sort((a, b) => a.month.localeCompare(b.month)),
      };
    });

    // Calculate overall statistics
    const overallStats = {
      totalStudents: allStudents.length,
      totalSchoolDays,
      averageAttendancePercentage: semesterReport.length > 0
        ? Math.round(semesterReport.reduce((sum, student) => sum + student.statistics.attendancePercentage, 0) / semesterReport.length)
        : 0,
      totalPresentDays: semesterReport.reduce((sum, student) => sum + student.statistics.presentDays, 0),
      totalAbsentDays: semesterReport.reduce((sum, student) => sum + student.statistics.absentDays, 0),
      totalLateDays: semesterReport.reduce((sum, student) => sum + student.statistics.lateDays, 0),
      totalHalfDays: semesterReport.reduce((sum, student) => sum + student.statistics.halfDayDays, 0),
      // Additional semester metrics
      studentsEligibleForFinalExam: semesterReport.filter(student => student.statistics.isEligibleForFinalExam).length,
      studentsNeedingAttention: semesterReport.filter(student => student.statistics.warningLevel !== 'good').length,
      excellentAttendanceStudents: semesterReport.filter(student => student.statistics.attendanceGrade === 'A').length,
    };

    // Generate semester trend data (month by month)
    const semesterMonths = new Set();
    semesterReport.forEach(student => {
      student.monthlyBreakdown.forEach(month => {
        semesterMonths.add(month.month);
      });
    });

    const semesterTrend = Array.from(semesterMonths).sort().map(month => {
      const monthAttendance = semesterReport.flatMap(student =>
        student.monthlyBreakdown.filter(m => m.month === month)
      );

      const totalPresent = monthAttendance.reduce((sum, m) => sum + m.stats.presentDays, 0);
      const totalDays = monthAttendance.reduce((sum, m) => sum + m.stats.totalDays, 0);

      return {
        month,
        present: totalPresent,
        absent: totalDays - totalPresent,
        attendancePercentage: totalDays > 0 ? Math.round((totalPresent / totalDays) * 100) : 0,
      };
    });

    // Handle export requests
    if (exportFormat) {
      if (exportFormat === 'csv') {
        const csvData = generateSemesterReportCSV(selectedSemester, semesterReport, overallStats);
        return new NextResponse(csvData, {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': `attachment; filename="semester_report_${academicYear}_${selectedSemester.name.replace(' ', '_')}.csv"`,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        semester: selectedSemester,
        academicYear,
        startDate,
        endDate,
        students: semesterReport,
        overallStatistics: overallStats,
        semesterTrend,
        filters: {
          classId,
          gradeLevel,
        },
      },
    });

  } catch (error) {
    console.error('Error generating semester report:', error);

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

// Helper function to calculate attendance grade
function getAttendanceGrade(percentage: number): string {
  if (percentage >= 95) return 'A';
  if (percentage >= 90) return 'A-';
  if (percentage >= 85) return 'B+';
  if (percentage >= 80) return 'B';
  if (percentage >= 75) return 'B-';
  if (percentage >= 70) return 'C+';
  if (percentage >= 65) return 'C';
  if (percentage >= 60) return 'C-';
  if (percentage >= 55) return 'D+';
  if (percentage >= 50) return 'D';
  return 'E';
}

// Helper function to determine warning level
function getWarningLevel(percentage: number): string {
  if (percentage >= 85) return 'good';
  if (percentage >= 75) return 'attention';
  if (percentage >= 65) return 'warning';
  return 'critical';
}

// Generate CSV for semester report
function generateSemesterReportCSV(semester: any, students: any[], overallStats: any): string {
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
    'Average Minutes',
    'Grade',
    'Final Exam Eligible',
    'Warning Level'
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
    student.statistics.averageMinutes || 0,
    student.statistics.attendanceGrade,
    student.statistics.isEligibleForFinalExam ? 'Yes' : 'No',
    student.statistics.warningLevel
  ]);

  // Add summary rows at the end
  rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['SEMESTER SUMMARY', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Semester', semester.name, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Academic Year', semester.startDate.substring(0, 4), '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Period', `${semester.startDate} to ${semester.endDate}`, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Total Students', overallStats.totalStudents, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Total School Days', overallStats.totalSchoolDays, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Average Attendance %', `${overallStats.averageAttendancePercentage}%`, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Students Eligible for Final Exam', overallStats.studentsEligibleForFinalExam, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Students Needing Attention', overallStats.studentsNeedingAttention, '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push(['Excellent Attendance (Grade A)', overallStats.excellentAttendanceStudents, '', '', '', '', '', '', '', '', '', '', '', '']);

  return [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
}

// POST /api/reports/semester - Trigger semester report generation (for automated processes)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { semester, academicYear } = body;

    // In a real implementation, this might:
    // 1. Process raw attendance records for the entire semester
    // 2. Generate comprehensive summaries
    // 3. Calculate semester grades and eligibility
    // 4. Create detailed monthly breakdowns
    // 5. Send notifications to parents about semester performance
    // 6. Update statistics and cache the report
    // 7. Generate printable report cards

    return NextResponse.json({
      success: true,
      message: 'Semester report generation started',
      data: {
        semester: semester || getCurrentSemester().name,
        academicYear: academicYear || new Date().getFullYear(),
        estimatedCompletion: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 minutes
        jobId: `semester_report_${academicYear || new Date().getFullYear()}_${semester || getCurrentSemester().name}_${Date.now()}`,
      },
    });

  } catch (error) {
    console.error('Error starting semester report generation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}