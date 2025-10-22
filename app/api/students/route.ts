import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, students, classes } from '@/db';
import { eq, and, like, desc, asc, sql, count } from 'drizzle-orm';
import { createStudentSchema, studentQuerySchema } from '@/lib/schemas/attendance';

// GET /api/students - List students with pagination and filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = studentQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    const {
      page = 1,
      limit = 20,
      search,
      classId,
      gradeLevel,
      isActive,
      sortBy = 'name',
      sortOrder = 'asc'
    } = query;

    // Build the base query
    let baseQuery = db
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
      .leftJoin(classes, eq(students.classId, classes.id));

    // Apply filters
    const conditions = [];

    if (search) {
      conditions.push(
        sql`(${students.name} ILIKE ${'%' + search + '%'} OR ${students.studentNumber} ILIKE ${'%' + search + '%'} OR ${students.nisn} ILIKE ${'%' + search + '%'} OR ${students.email} ILIKE ${'%' + search + '%'})`
      );
    }

    if (classId) {
      conditions.push(eq(students.classId, classId));
    }

    if (gradeLevel) {
      conditions.push(eq(classes.gradeLevel, gradeLevel));
    }

    if (isActive !== undefined) {
      conditions.push(eq(students.isActive, isActive));
    }

    // Apply all conditions
    if (conditions.length > 0) {
      baseQuery = baseQuery.where(and(...conditions));
    }

    // Apply sorting
    const orderDirection = sortOrder === 'desc' ? desc : asc;
    let orderBy;

    switch (sortBy) {
      case 'studentNumber':
        orderBy = orderDirection(students.studentNumber);
        break;
      case 'className':
        orderBy = orderDirection(classes.name);
        break;
      case 'createdAt':
        orderBy = orderDirection(students.createdAt);
        break;
      case 'name':
      default:
        orderBy = orderDirection(students.name);
        break;
    }

    baseQuery = baseQuery.orderBy(orderBy);

    // Get total count for pagination
    const countQuery = db
      .select({ count: count() })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id));

    if (conditions.length > 0) {
      countQuery.where(and(...conditions));
    }

    const [totalResult] = await countQuery;
    const total = totalResult.count;

    // Apply pagination
    const offset = (page - 1) * limit;
    const studentsData = await baseQuery.limit(limit).offset(offset);

    return NextResponse.json({
      success: true,
      data: studentsData,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrevious: page > 1,
      },
    });

  } catch (error) {
    console.error('Error fetching students:', error);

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

// POST /api/students - Create a new student
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = createStudentSchema.parse(body);

    // Check if student number already exists
    const existingStudent = await db
      .select()
      .from(students)
      .where(eq(students.studentNumber, validatedData.studentNumber))
      .limit(1);

    if (existingStudent.length > 0) {
      return NextResponse.json(
        { error: 'Student number already exists' },
        { status: 409 }
      );
    }

    // Check if NISN already exists (if provided)
    if (validatedData.nisn) {
      const existingNisn = await db
        .select()
        .from(students)
        .where(eq(students.nisn, validatedData.nisn))
        .limit(1);

      if (existingNisn.length > 0) {
        return NextResponse.json(
          { error: 'NISN already exists' },
          { status: 409 }
        );
      }
    }

    // Check if email already exists (if provided)
    if (validatedData.email) {
      const existingEmail = await db
        .select()
        .from(students)
        .where(eq(students.email, validatedData.email))
        .limit(1);

      if (existingEmail.length > 0) {
        return NextResponse.json(
          { error: 'Email already exists' },
          { status: 409 }
        );
      }
    }

    // Verify class exists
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

    // Create the student
    const [newStudent] = await db.insert(students).values({
      ...validatedData,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    // Return the student with class information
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
      .where(eq(students.id, newStudent.id));

    return NextResponse.json({
      success: true,
      message: 'Student created successfully',
      data: studentWithClass,
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating student:', error);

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