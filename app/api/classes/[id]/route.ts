import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, classes, students, attendanceSummaries } from '@/db';
import { eq, and, count, desc, sql } from 'drizzle-orm';
import { updateClassSchema } from '@/lib/schemas/attendance';

// GET /api/classes/[id] - Get a single class by ID with detailed information
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const classId = parseInt(params.id);

    if (isNaN(classId)) {
      return NextResponse.json(
        { error: 'Invalid class ID' },
        { status: 400 }
      );
    }

    const [classData] = await db
      .select()
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);

    if (!classData) {
      return NextResponse.json(
        { error: 'Class not found' },
        { status: 404 }
      );
    }

    // Get student statistics
    const [studentStats] = await db
      .select({
        totalStudents: count(students.id),
        activeStudents: count(students.id).where(eq(students.isActive, 'true')),
      })
      .from(students)
      .where(eq(students.classId, classId));

    // Get students in this class
    const classStudents = await db
      .select({
        id: students.id,
        studentNumber: students.studentNumber,
        name: students.name,
        nisn: students.nisn,
        email: students.email,
        phone: students.phone,
        isActive: students.isActive,
        createdAt: students.createdAt,
      })
      .from(students)
      .where(eq(students.classId, classId))
      .orderBy(students.name);

    // Get attendance statistics for current month
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const [monthlyStats] = await db
      .select({
        totalAttendanceRecords: count(attendanceSummaries.id),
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
      .innerJoin(students, eq(attendanceSummaries.studentId, students.id))
      .where(
        and(
          eq(students.classId, classId),
          sql`${attendanceSummaries.date} LIKE ${currentMonth + '%'}`
        )
      );

    return NextResponse.json({
      success: true,
      data: {
        ...classData,
        statistics: {
          totalStudents: studentStats.totalStudents || 0,
          activeStudents: studentStats.activeStudents || 0,
          currentMonth: {
            totalAttendanceRecords: monthlyStats.totalAttendanceRecords || 0,
            presentDays: monthlyStats.presentDays || 0,
            absentDays: monthlyStats.absentDays || 0,
            lateDays: monthlyStats.lateDays || 0,
          },
        },
        students: classStudents,
      },
    });

  } catch (error) {
    console.error('Error fetching class:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/classes/[id] - Update a class
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const classId = parseInt(params.id);

    if (isNaN(classId)) {
      return NextResponse.json(
        { error: 'Invalid class ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = updateClassSchema.parse(body);

    // Check if class exists
    const existingClass = await db
      .select()
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);

    if (existingClass.length === 0) {
      return NextResponse.json(
        { error: 'Class not found' },
        { status: 404 }
      );
    }

    // Check if class name conflicts (if being changed)
    if (validatedData.name && validatedData.name !== existingClass[0].name) {
      const conflictClass = await db
        .select()
        .from(classes)
        .where(and(
          eq(classes.name, validatedData.name),
          sql`${classes.id} != ${classId}`
        ))
        .limit(1);

      if (conflictClass.length > 0) {
        return NextResponse.json(
          { error: 'Class name already exists' },
          { status: 409 }
        );
      }
    }

    // Update the class
    const [updatedClass] = await db
      .update(classes)
      .set({
        ...validatedData,
        updatedAt: new Date(),
      })
      .where(eq(classes.id, classId))
      .returning();

    return NextResponse.json({
      success: true,
      message: 'Class updated successfully',
      data: updatedClass,
    });

  } catch (error) {
    console.error('Error updating class:', error);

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

// DELETE /api/classes/[id] - Delete a class (only if no students are enrolled)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const classId = parseInt(params.id);

    if (isNaN(classId)) {
      return NextResponse.json(
        { error: 'Invalid class ID' },
        { status: 400 }
      );
    }

    // Check if class exists
    const existingClass = await db
      .select()
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);

    if (existingClass.length === 0) {
      return NextResponse.json(
        { error: 'Class not found' },
        { status: 404 }
      );
    }

    // Check if there are any students in this class
    const [studentCount] = await db
      .select({ count: count() })
      .from(students)
      .where(eq(students.classId, classId));

    if (studentCount.count > 0) {
      return NextResponse.json(
        {
          error: 'Cannot delete class',
          message: `Class has ${studentCount.count} student(s). Please move or delete all students first.`,
          studentCount: studentCount.count,
        },
        { status: 409 }
      );
    }

    // Delete the class
    await db
      .delete(classes)
      .where(eq(classes.id, classId));

    return NextResponse.json({
      success: true,
      message: 'Class deleted successfully',
      data: {
        id: classId,
        deleted: true,
      },
    });

  } catch (error) {
    console.error('Error deleting class:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}