import { Appointment, Client, AppointmentStatus } from './types';

// Helper to calculate end date-time (defaulting to 1 hour after start)
export function getEndDateTime(dateStr: string, timeStr: string): string {
  try {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const dateObj = new Date(`${dateStr}T${timeStr}:00`);
    if (isNaN(dateObj.getTime())) {
      throw new Error("Invalid Date");
    }
    dateObj.setHours(hours + 1);
    
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const min = String(dateObj.getMinutes()).padStart(2, '0');
    
    return `${yyyy}-${mm}-${dd}T${hh}:${min}:00`;
  } catch (err) {
    // Safety fallback
    return `${dateStr}T23:59:00`;
  }
}

// Convert a Google Calendar ISO string to date (YYYY-MM-DD) and time (HH:MM)
export function parseGoogleDateTime(dateTimeStr: string): { date: string; time: string } {
  const fallbackDate = new Date().toISOString().split('T')[0];
  try {
    const dt = new Date(dateTimeStr);
    if (isNaN(dt.getTime())) {
      return { date: fallbackDate, time: '12:00' };
    }
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return {
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${min}`
    };
  } catch (err) {
    return { date: fallbackDate, time: '12:00' };
  }
}

/**
 * Creates/Inserts a new event on Google Calendar
 */
export async function createGoogleCalendarEvent(
  accessToken: string,
  app: Appointment
): Promise<string | null> {
  try {
    const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const body = {
      summary: `[LifeOS] ${app.clientName} - ${app.description}`,
      description: `Agendado pelo LifeOS Pro\nLocal: ${app.local}\nValor estimado: R$ ${app.valueEstimated.toFixed(2)}\nStatus: ${app.status}`,
      location: app.local,
      start: {
        dateTime: `${app.date}T${app.time}:00`,
        timeZone: localTimeZone,
      },
      end: {
        dateTime: getEndDateTime(app.date, app.time),
        timeZone: localTimeZone,
      }
    };

    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      console.error('Failed to create calendar event:', await res.text());
      return null;
    }

    const data = await res.json();
    return data.id || null;
  } catch (err) {
    console.error('Error creating Google Calendar event:', err);
    return null;
  }
}

/**
 * Updates an existing event on Google Calendar (or inserts if not existing)
 */
export async function updateGoogleCalendarEvent(
  accessToken: string,
  app: Appointment
): Promise<boolean> {
  if (!app.googleEventId) {
    return false;
  }

  try {
    const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const body = {
      summary: `[LifeOS] ${app.clientName} - ${app.description}`,
      description: `Agendado pelo LifeOS Pro\nLocal: ${app.local}\nValor estimado: R$ ${app.valueEstimated.toFixed(2)}\nStatus: ${app.status}`,
      location: app.local,
      start: {
        dateTime: `${app.date}T${app.time}:00`,
        timeZone: localTimeZone,
      },
      end: {
        dateTime: getEndDateTime(app.date, app.time),
        timeZone: localTimeZone,
      }
    };

    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${app.googleEventId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      console.warn('Update failed, or event was deleted. Will attempt to re-insert.', await res.text());
      return false;
    }

    return true;
  } catch (err) {
    console.error('Error updating Google Calendar event:', err);
    return false;
  }
}

/**
 * Deletes an event from Google Calendar
 */
export async function deleteGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string
): Promise<boolean> {
  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      }
    });

    if (res.status === 410 || res.status === 404) {
      // Already deleted on calendar
      return true;
    }

    return res.ok;
  } catch (err) {
    console.error('Error deleting Google Calendar event:', err);
    return false;
  }
}

/**
 * Sync from Google Calendar: Fetch events from primary calendar, evaluate conflicts with
 * existing appointments, and return new appointments to be appended to local storage.
 */
export async function syncFromGoogleCalendar(
  accessToken: string,
  existingAppointments: Appointment[],
  clients: Client[]
): Promise<{ imported: Appointment[]; errors: string[] }> {
  const imported: Appointment[] = [];
  const errors: string[] = [];

  try {
    // We fetch events within a range to keep it super quick (current date minus 15 days to plus 60 days)
    const timeMin = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?orderBy=startTime&singleEvents=true&timeMin=${encodeURIComponent(timeMin)}&maxResults=100`;

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      const txt = await res.text();
      errors.push(`Falha ao ler eventos do Google: ${txt}`);
      return { imported, errors };
    }

    const data = await res.json();
    const events = data.items || [];

    for (const event of events) {
      // Skip if this event was created by LifeOS to avoid echoing
      // If it has our googleEventId registered locally, skip it
      const alreadyHasEvent = existingAppointments.some(
        app => app.googleEventId === event.id || (event.summary && event.summary.startsWith('[LifeOS]'))
      );
      if (alreadyHasEvent) {
        continue;
      }

      // Skip all-day events (they don't have start.dateTime)
      const startDateTime = event.start?.dateTime;
      if (!startDateTime) {
        continue;
      }

      const { date, time } = parseGoogleDateTime(startDateTime);

      // Check for calendar conflicts: is there any existing LifeOS Pro appointment at the exactly same date & time?
      const isConflict = existingAppointments.some(
        app => app.date === date && app.time === time && app.status !== 'Cancelado'
      );

      if (isConflict) {
        // Yes, conflict! Skip import to avoid overlapping
        continue;
      }

      // Attempt to intelligently map event title/notes to our active Clients
      let matchedClientId = clients[0]?.id || 'client-default';
      let matchedClientName = 'Cliente Importado';
      const eventSummary = event.summary || 'Trabalho do Google Calendar';

      // Look if any client name matches part of the title
      for (const client of clients) {
        if (eventSummary.toLowerCase().includes(client.name.toLowerCase())) {
          matchedClientId = client.id;
          matchedClientName = client.name;
          break;
        }
      }

      // Formulate a LifeOS Appointment payload
      const loc = event.location || 'Consultar no Google Calendar';
      const desc = event.description || eventSummary;
      
      const newApp: Appointment = {
        id: `app-gcal-${event.id}`,
        clientId: matchedClientId,
        clientName: matchedClientName,
        date: date,
        time: time,
        local: loc,
        description: desc.length > 100 ? desc.substring(0, 97) + '...' : desc,
        valueEstimated: 120.00, // Default average visit value
        status: 'Agendado',
        googleEventId: event.id // Maintain the binding link
      };

      imported.push(newApp);
    }
  } catch (err: any) {
    console.error('Error in syncFromGoogleCalendar:', err);
    errors.push(err.message || String(err));
  }

  return { imported, errors };
}
