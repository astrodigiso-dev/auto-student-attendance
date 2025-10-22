import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, students, classes, attendanceRecords, attendanceSummaries } from '@/db';
import { eq, and, count, desc } from 'drizzle-orm';
import { updateStudentSchema } from '@/lib/schemas/attendance';
import { format } from 'date-fns';

// GET /api/students/[id] - Get a single student by ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const studentId = parseInt(params.id);

    if (isNaN(studentId)) {
      return NextResponse.json(
        { error: 'Invalid student ID' },
        { status: 400 }
      );
    }

    const [student] = await db
      .select({
        id: students.id,
        studentNumber: students.studentNumber,
        name: students.name,
        nisn: students.nisn,
        email: students.email,
        phone: students.phone,
        address: students.address,
        isActive: students.isActive,
        classId: students.classId,
        className: classes.name,
        gradeLevel: classes.gradeLevel,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(eq(students.id, studentId))
      .limit(1);

    if (!student) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    // Get attendance statistics
    const [attendanceStats] = await db
      .select({
        totalRecords: count(attendanceRecords.id),
        lastAttendance: attendanceRecords.timestamp,
      })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, studentId));

    // Get attendance summary for current month
    const currentMonth = format(new Date(), 'yyyy-MM');
    const monthlySummary = await db
      .select({
        totalDays: count(),
        presentDays: count(attendanceSummaries.id).where(
          sql`${attendanceSummaries.status} IN ('present', 'late', 'half_day', 'early_departure')`
        ),
        absentDays: count(attendanceSummaries.id).where(
          eq(attendanceSummaries.status, 'absent')
        ),
        lateDays: count(attendanceSummaries.id).where(
          eq(attendanceSummaries.status, 'late')
        ),
      })
      .from(attendanceSummaries)
      .where(
        and(
          eq(attendanceSummaries.studentId, studentId),
          sql`${attendanceSummaries.date} LIKE ${currentMonth + '%'}`
        )
      );

    return NextResponse.json({
      success: true,
      data: {
        ...student,
        statistics: {
          totalRecords: attendanceStats.totalRecords || 0,
          lastAttendance: attendanceStats.lastAttendance,
          currentMonth: monthlySummary[0] || {
            totalDays: 0,
            presentDays: 0,
            absentDays: 0,
            lateDays: 0,
          },
        },
      },
    });

  } catch (error) {
    console.error('Error fetching student:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/students/[id] - Update a student
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const studentId = parseInt(params.id);

    if (isNaN(studentId)) {
      return NextResponse.json(
        { error: 'Invalid student ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = updateStudentSchema.parse(body);

    // Check if student exists
    const existingStudent = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    if (existingStudent.length === 0) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    // Check if student number conflicts (if being changed)
    if (validatedData.studentNumber && validatedData.studentNumber !== existingStudent[0].studentNumber) {
      const conflictStudent = await db
        .select()
        .from(students)
        .where(and(
          eq(students.studentNumber, validatedData.studentNumber),
          sql`${students.id} != ${studentId}`
        ))
        .limit(1);

      if (conflictStudent.length > 0) {
        return NextResponse.json(
          { error: 'Student number already exists' },
          { status: 409 }
        );
      }
    }

    // Check if NISN conflicts (if being changed)
    if (validatedData.nisn && validatedData.nisn !== existingStudent[0].nisn) {
      const conflictNisn = await db
        .select()
        .from(students)
        .where(and(
          eq(students.nisn, validatedData.nisn),
          sql`${students.id} != ${studentId}`
        ))
        .limit(1);

      if (conflictNisn.length > 0) {
        return NextResponse.json(
          { error: 'NISN already exists' },
          { status: 409 }
        );
      }
    }

    // Check if email conflicts (if being changed)
    if (validatedData.email && validatedData.email !== existingStudent[0].email) {
      const conflictEmail = await db
        .select()
        .from(students)
        .where(and(
          eq(students.email, validatedData.email),
          sql`${students.id} != ${studentId}`
        ))
        .limit(1);

      if (conflictEmail.length > 0) {
        return NextResponse.json(
          { error: 'Email already exists' },
          { status: 409 }
        );
      }
    }

    // Verify class exists (if being changed)
    if (validatedData.classId) {
      const existingClass = await db
        .select()
        .from(classes)
        .where(eq(classes.id, validatedData.classId))
        .limit(1);

      if (existingClass.length === 0) {
        return NextResponse.json(
          { error: 'Class not found' },
          { status: 404 }
        );
      }
    }

    // Update the student
    const [updatedStudent] = await db
      .update(students)
      .set({
        ...validatedData,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId))
      .returning();

    // Return the updated student with class information
    const [studentWithClass] = await db
      .select({
        id: students.id,
        studentNumber: students.studentNumber,
        name: students.name,
        nisn: students.nisn,
        email: students.email,
        phone: students.phone,
        address: students.address,
        isActive: students.isActive,
        classId: students.classId,
        className: classes.name,
        gradeLevel: classes.gradeLevel,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(eq(students.id, studentId));

    return NextResponse.json({
      success: true,
      message: 'Student updated successfully',
      data: studentWithClass,
    });

  } catch (error) {
    console.error('Error updating student:', error);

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

// DELETE /api/students/[id] - Soft delete a student (set isActive to false)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const studentId = parseInt(params.id);

    if (isNaN(studentId)) {
      return NextResponse.json(
        { error: 'Invalid student ID' },
        { status: 400 }
      );
    }

    // Check if student exists
    const existingStudent = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    if (existingStudent.length === 0) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    // Soft delete by setting isActive to false
    await db
      .update(students)
      .set({
        isActive: 'false',
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId));

    return NextResponse.json({
      success: true,
      message: 'Student deleted successfully',
      data: {
        id: studentId,
        deleted: true,
      },
    });

  } catch (error) {
    console.error('Error deleting student:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}