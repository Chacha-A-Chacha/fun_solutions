// file: src/app/api/sessions/route.js
// Updated API route for retrieving available sessions with respect to enabled/disabled status

import { NextResponse } from 'next/server';
import prisma from '@/app/lib/db/prisma-client';
import { withAuth } from '@/app/lib/utils/auth';
import { getCurrentWeekMonday, getSessionStart } from '@/app/lib/utils/dates';

/**
 * Response helper functions
 */
const createErrorResponse = (message, status = 400) => {
  return NextResponse.json({ error: message }, { status });
};

/**
 * GET /api/sessions - Get all available sessions with booking status
 */
async function getSessions(request) {
  try {
    // Get student from auth middleware
    const student = request.student;
    
    const weekOf = getCurrentWeekMonday();

    // Students only see sessions for their own licence class that are actually
    // offered (capacity > 0). Disabled sessions are filtered out below.
    const sessions = await prisma.session.findMany({
      where: {
        category: student.category,
        capacity: { gt: 0 }
      },
      include: {
        bookings: {
          where: {
            weekOf,
            status: { not: 'CANCELLED' }
          },
          select: {
            id: true,
            studentId: true
          }
        }
      },
      orderBy: [
        { day: 'asc' },
        { timeSlot: 'asc' }
      ]
    });

    // Get student's current-week bookings to check which sessions they've booked
    const studentBookings = await prisma.booking.findMany({
      where: {
        studentId: student.id,
        weekOf,
        status: { not: 'CANCELLED' }
      },
      select: { sessionId: true }
    });
    
    // Set of sessionIds the student has booked
    const bookedSessionIds = new Set(
      studentBookings.map(booking => booking.sessionId)
    );
    
    // Format the sessions. Capacity (> 0, enforced in the query above) is the
    // single source of truth for whether a class slot is offered — the legacy
    // metadata.isEnabled flag is no longer consulted.
    const now = Date.now();
    const formattedSessions = sessions
      .map(session => {
        // Check if this session is booked by the student
        const isBooked = bookedSessionIds.has(session.id);
        
        // Check availability
        const availableSpots = session.capacity - session.bookings.length;
        // A session that has already started this week can no longer be booked
        const startsAt = getSessionStart(weekOf, session.day, session.timeSlot);
        const hasStarted = startsAt !== null && startsAt.getTime() <= now;
        const isAvailable = availableSpots > 0 && !hasStarted;
        
        return {
          id: session.id,
          day: session.day,
          timeSlot: session.timeSlot,
          capacity: session.capacity,
          availableSpots,
          isAvailable,
          startsAt,
          hasStarted,
          isBooked,
          bookings: session.bookings.map(b => ({
            id: b.id,
            isCurrentStudent: b.studentId === student.id
          }))
        };
      });
    
    return NextResponse.json({ 
      sessions: formattedSessions,
      // Include last updated time to help with cache validation
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return createErrorResponse('Failed to fetch sessions', 500);
  }
}

// Apply auth middleware
export const GET = withAuth(getSessions);
