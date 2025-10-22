import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, classes, students } from '@/db';
import { eq, like, desc, asc, sql, count } from 'drizzle-orm';
import { createClassSchema, classQuerySchema } from '@/lib/schemas/attendance';

// GET /api/classes - List classes with pagination and filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = classQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    const {
      page = 1,
      limit = 20,
      search,
      gradeLevel,
      sortBy = 'name',
      sortOrder = 'asc'
    } = query;

    // Build the base query with student count
    let baseQuery = db
      .select({
        id: classes.id,
        name: classes.name,
        gradeLevel: classes.gradeLevel,
        description: classes.description,
        createdAt: classes.createdAt,
        updatedAt: classes.updatedAt,
        studentCount: count(students.id),
        activeStudents: count(students.id).where(eq(students.isActive, 'true')),
      })
      .from(classes)
      .leftJoin(students, eq(classes.id, students.classId))
      .groupBy(classes.id, classes.name, classes.gradeLevel, classes.description, classes.createdAt, classes.updatedAt);

    // Apply filters
    const conditions = [];

    if (search) {
      conditions.push(
        sql`(${classes.name} ILIKE ${'%' + search + '%'} OR ${classes.description} ILIKE ${'%' + search + '%'})`
      );
    }

    if (gradeLevel) {
      conditions.push(eq(classes.gradeLevel, gradeLevel));
    }

    // Apply all conditions
    if (conditions.length > 0) {
      baseQuery = baseQuery.where(and(...conditions));
    }

    // Apply sorting
    const orderDirection = sortOrder === 'desc' ? desc : asc;
    let orderBy;

    switch (sortBy) {
      case 'gradeLevel':
        orderBy = orderDirection(classes.gradeLevel);
        break;
      case 'createdAt':
        orderBy = orderDirection(classes.createdAt);
        break;
      case 'name':
      default:
        orderBy = orderDirection(classes.name);
        break;
    }

    baseQuery = baseQuery.orderBy(orderBy);

    // Get total count for pagination
    const countQuery = db
      .select({ count: count() })
      .from(classes);

    if (conditions.length > 0) {
      countQuery.where(and(...conditions));
    }

    const [totalResult] = await countQuery;
    const total = totalResult.count;

    // Apply pagination
    const offset = (page - 1) * limit;
    const classesData = await baseQuery.limit(limit).offset(offset);

    return NextResponse.json({
      success: true,
      data: classesData,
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
    console.error('Error fetching classes:', error);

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

// POST /api/classes - Create a new class
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = createClassSchema.parse(body);

    // Check if class name already exists
    const existingClass = await db
      .select()
      .from(classes)
      .where(eq(classes.name, validatedData.name))
      .limit(1);

    if (existingClass.length > 0) {
      return NextResponse.json(
        { error: 'Class name already exists' },
        { status: 409 }
      );
    }

    // Create the class
    const [newClass] = await db.insert(classes).values({
      ...validatedData,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    return NextResponse.json({
      success: true,
      message: 'Class created successfully',
      data: newClass,
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating class:', error);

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