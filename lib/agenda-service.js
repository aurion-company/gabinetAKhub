import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { readAgendaEvents, writeAgendaEvents } from '@/lib/agenda-ak-store';

const V2_CACHE_PATH = path.join(process.cwd(), '.cache', 'agenda-ak-v2.json');
const DB_RETRY_COOLDOWN_MS = 30_000;

let dbUnavailableUntil = 0;

export const DEFAULT_CALENDARS = [
  {
    id: 'cal-deputado',
    slug: 'deputado',
    name: 'Agenda do Deputado (AK)',
    color: '#0052CC',
    isDefault: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'cal-plenario',
    slug: 'plenario_cldf',
    name: 'Plenário & Comissões CLDF',
    color: '#0A224E',
    isDefault: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'cal-chefia',
    slug: 'chefia',
    name: 'Chefia de Gabinete',
    color: '#D97706',
    isDefault: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'cal-equipe',
    slug: 'equipe_ras',
    name: 'Agenda da Equipe / RAs',
    color: '#059669',
    isDefault: false,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'cal-recepcao',
    slug: 'recepcao',
    name: 'Recepção & Atendimento',
    color: '#2B7DE9',
    isDefault: false,
    isActive: true,
    sortOrder: 5,
  },
];

export const DEFAULT_CALENDAR_SETTINGS = {
  dailyNotifyEnabled: false,
  notifyHour: 7,
  notifyCalendarIds: [],
  notifyPhones: [],
  allowDragAndDrop: true,
  lastNotifiedDate: null,
};

export function getUserKeyFromSession(session) {
  return String(session?.email || session?.userId || 'default').toLowerCase().trim();
}

export function inferCalendarIdFromStatus(status = 'EVENTO') {
  const s = String(status || '').toUpperCase();
  if (s === 'PLENARIO' || s === 'COMISSAO') return 'cal-plenario';
  if (s === 'REUNIAO_EXTERNA') return 'cal-equipe';
  return 'cal-deputado';
}

function slugifyCalendarName(name) {
  return (
    String(name || 'agenda')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || `agenda_${Date.now()}`
  );
}

function canTryDb() {
  if (!prisma || !prisma.calendar || !prisma.calendarEvent) return false;
  return Date.now() >= dbUnavailableUntil;
}

function markDbUnavailable(err) {
  dbUnavailableUntil = Date.now() + DB_RETRY_COOLDOWN_MS;
  if (process.env.NODE_ENV !== 'production') {
    console.warn('[agenda-service] Postgres indisponível, usando fallback local (.cache):', err?.message || err);
  }
}

function readLocalV2Store() {
  try {
    if (fs.existsSync(V2_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(V2_CACHE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          calendars:
            Array.isArray(parsed.calendars) && parsed.calendars.length > 0
              ? parsed.calendars
              : [...DEFAULT_CALENDARS],
          events: Array.isArray(parsed.events) ? parsed.events : null,
          settingsByUser:
            parsed.settingsByUser && typeof parsed.settingsByUser === 'object'
              ? parsed.settingsByUser
              : {},
          googleIntegrationsByUser:
            parsed.googleIntegrationsByUser && typeof parsed.googleIntegrationsByUser === 'object'
              ? parsed.googleIntegrationsByUser
              : {},
          googleEventLinks: Array.isArray(parsed.googleEventLinks) ? parsed.googleEventLinks : [],
        };
      }
    }
  } catch {}

  const legacyEvents = readAgendaEvents().map((ev) => ({
    ...ev,
    calendarId: ev.calendarId || inferCalendarIdFromStatus(ev.status),
    startAt: ev.startDate || ev.startAt || new Date().toISOString(),
    endAt: ev.endDate || ev.endAt || new Date().toISOString(),
    allDay: Boolean(ev.allDay),
    googleSynced: Boolean(ev.googleSynced),
  }));

  const store = {
    calendars: [...DEFAULT_CALENDARS],
    events: legacyEvents,
    settingsByUser: {},
    googleIntegrationsByUser: {},
    googleEventLinks: [],
  };
  writeLocalV2Store(store);
  return store;
}

function writeLocalV2Store(store) {
  try {
    const dir = path.dirname(V2_CACHE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      V2_CACHE_PATH,
      JSON.stringify({ ...store, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('[agenda-service] erro ao salvar cache v2:', err?.message);
  }
}

function getLocalEvents(store) {
  if (Array.isArray(store.events)) return store.events;
  const legacyEvents = readAgendaEvents().map((ev) => ({
    ...ev,
    calendarId: ev.calendarId || inferCalendarIdFromStatus(ev.status),
    startAt: ev.startDate || ev.startAt || new Date().toISOString(),
    endAt: ev.endDate || ev.endAt || new Date().toISOString(),
    allDay: Boolean(ev.allDay),
    googleSynced: Boolean(ev.googleSynced),
  }));
  store.events = legacyEvents;
  writeLocalV2Store(store);
  return legacyEvents;
}

function mirrorEventsToLegacyCache(events) {
  try {
    writeAgendaEvents(events.map((e) => toClientEvent(e, DEFAULT_CALENDARS)));
  } catch {}
}

export function toClientEvent(ev, calendars = DEFAULT_CALENDARS) {
  const calendarId = ev.calendarId || inferCalendarIdFromStatus(ev.status);
  const cal = ev.calendar || calendars.find((c) => c.id === calendarId) || calendars[0] || DEFAULT_CALENDARS[0];
  const startIso = ev.startAt
    ? new Date(ev.startAt).toISOString()
    : ev.startDate
      ? new Date(ev.startDate).toISOString()
      : new Date().toISOString();
  const endIso = ev.endAt
    ? new Date(ev.endAt).toISOString()
    : ev.endDate
      ? new Date(ev.endDate).toISOString()
      : startIso;

  return {
    id: ev.id,
    calendarId,
    calendarName: cal?.name || 'Agenda do Deputado (AK)',
    calendarColor: cal?.color || '#0052CC',
    title: ev.title || 'Compromisso',
    description: ev.description || '',
    location: ev.location || 'Brasília — DF',
    status: ev.status || 'EVENTO',
    commission: ev.commission || '',
    startDate: startIso,
    endDate: endIso,
    startAt: startIso,
    endAt: endIso,
    allDay: Boolean(ev.allDay),
    hostName: ev.hostName || '',
    hostPhone: ev.hostPhone || '',
    participants: Array.isArray(ev.participants) ? ev.participants : ['AK', 'BR'],
    notificationsLog: Array.isArray(ev.notificationsLog) ? ev.notificationsLog : [],
    googleSynced: Boolean(ev.googleSynced),
    createdById: ev.createdById || ev.createdBy || null,
    updatedBy: ev.updatedBy || null,
    createdAt: ev.createdAt ? new Date(ev.createdAt).toISOString() : undefined,
    updatedAt: ev.updatedAt ? new Date(ev.updatedAt).toISOString() : undefined,
  };
}

function buildRangeBounds(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00-03:00`);
  const end = new Date(`${endDate}T23:59:59.999-03:00`);
  return { start, end };
}

async function ensureDefaultCalendarsInDb() {
  const existingCount = await prisma.calendar.count();
  if (existingCount > 0) return;

  for (const cal of DEFAULT_CALENDARS) {
    await prisma.calendar.upsert({
      where: { slug: cal.slug },
      update: {},
      create: cal,
    });
  }
}

async function ensureSeedEventsInDb() {
  await ensureDefaultCalendarsInDb();
  const count = await prisma.calendarEvent.count();
  if (count > 0) return;

  const legacy = readAgendaEvents();
  if (!legacy || legacy.length === 0) return;

  const dbCals = await prisma.calendar.findMany();
  const calIdSet = new Set(dbCals.map((c) => c.id));
  const fallbackCalId = dbCals.find((c) => c.isDefault)?.id || dbCals[0]?.id;

  for (const ev of legacy) {
    const inferred = ev.calendarId || inferCalendarIdFromStatus(ev.status);
    const calendarId = calIdSet.has(inferred) ? inferred : fallbackCalId;
    if (!calendarId) continue;

    await prisma.calendarEvent
      .upsert({
        where: { id: ev.id },
        update: {},
        create: {
          id: ev.id,
          calendarId,
          title: ev.title || 'Compromisso',
          description: ev.description || '',
          location: ev.location || 'Brasília — DF',
          status: ev.status || 'EVENTO',
          commission: ev.commission || '',
          startAt: new Date(ev.startDate || ev.startAt || Date.now()),
          endAt: new Date(ev.endDate || ev.endAt || Date.now()),
          allDay: Boolean(ev.allDay),
          hostName: ev.hostName || '',
          hostPhone: ev.hostPhone || '',
          participants: Array.isArray(ev.participants) ? ev.participants : ['AK', 'BR'],
          notificationsLog: Array.isArray(ev.notificationsLog) ? ev.notificationsLog : [],
          createdById: ev.createdBy || null,
          googleSynced: Boolean(ev.googleSynced),
        },
      })
      .catch(() => {});
  }
}

export async function listCalendars() {
  if (canTryDb()) {
    try {
      await ensureDefaultCalendarsInDb();
      const rows = await prisma.calendar.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
      return rows;
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const store = readLocalV2Store();
  return store.calendars
    .filter((c) => c.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}

export async function createCalendar({ name, color = '#0052CC' }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Nome da agenda é obrigatório.');
  const cleanColor = /^#[0-9a-fA-F]{6}$/.test(String(color || '').trim())
    ? String(color).trim()
    : '#0052CC';
  const baseSlug = slugifyCalendarName(cleanName);

  if (canTryDb()) {
    try {
      await ensureDefaultCalendarsInDb();
      const count = await prisma.calendar.count();
      const uniqueSlug = (await prisma.calendar.findUnique({ where: { slug: baseSlug } }))
        ? `${baseSlug}_${Date.now().toString().slice(-4)}`
        : baseSlug;
      return await prisma.calendar.create({
        data: {
          slug: uniqueSlug,
          name: cleanName,
          color: cleanColor,
          isDefault: false,
          isActive: true,
          sortOrder: count + 1,
        },
      });
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const slug = store.calendars.some((c) => c.slug === baseSlug)
    ? `${baseSlug}_${Date.now().toString().slice(-4)}`
    : baseSlug;
  const created = {
    id: `cal-${slug}`,
    slug,
    name: cleanName,
    color: cleanColor,
    isDefault: false,
    isActive: true,
    sortOrder: store.calendars.length + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.calendars.push(created);
  writeLocalV2Store(store);
  return created;
}

export async function listAgendaEvents({ calendarId, startDate, endDate } = {}) {
  if (canTryDb()) {
    try {
      await ensureSeedEventsInDb();
      const where = {};
      if (calendarId && calendarId !== 'all') where.calendarId = calendarId;
      if (startDate || endDate) {
        where.startAt = {};
        if (startDate) where.startAt.gte = new Date(startDate);
        if (endDate) where.startAt.lte = new Date(endDate);
      }
      const rows = await prisma.calendarEvent.findMany({
        where,
        include: { calendar: true },
        orderBy: { startAt: 'asc' },
      });
      const normalized = rows.map((r) => toClientEvent(r));
      if (!calendarId && !startDate && !endDate) {
        mirrorEventsToLegacyCache(normalized);
      }
      return normalized;
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const events = getLocalEvents(store);
  let filtered = events;
  if (calendarId && calendarId !== 'all') {
    filtered = filtered.filter((e) => (e.calendarId || inferCalendarIdFromStatus(e.status)) === calendarId);
  }
  if (startDate) {
    const startMs = new Date(startDate).getTime();
    filtered = filtered.filter((e) => new Date(e.startAt || e.startDate).getTime() >= startMs);
  }
  if (endDate) {
    const endMs = new Date(endDate).getTime();
    filtered = filtered.filter((e) => new Date(e.startAt || e.startDate).getTime() <= endMs);
  }
  return filtered
    .map((e) => toClientEvent(e, store.calendars))
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}

export async function createAgendaEvent(data, session) {
  const startAt = data.startDate || data.startAt ? new Date(data.startDate || data.startAt) : new Date();
  const endAt =
    data.endDate || data.endAt
      ? new Date(data.endDate || data.endAt)
      : new Date(startAt.getTime() + 60 * 60 * 1000);
  const status = String(data.status || 'EVENTO').toUpperCase();
  const requestedCalId = data.calendarId || inferCalendarIdFromStatus(status);
  const id = data.id || `ak-ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdById = session?.email || session?.userId || 'sistema';

  if (canTryDb()) {
    try {
      await ensureDefaultCalendarsInDb();
      const calExists = await prisma.calendar.findUnique({ where: { id: requestedCalId } });
      const fallbackCal =
        calExists ||
        (await prisma.calendar.findFirst({ where: { isDefault: true } })) ||
        (await prisma.calendar.findFirst());

      const created = await prisma.calendarEvent.create({
        data: {
          id,
          calendarId: fallbackCal.id,
          title: String(data.title || 'Compromisso').trim(),
          description: String(data.description || '').trim(),
          location: String(data.location || 'Brasília — DF').trim(),
          status,
          commission: String(data.commission || '').trim(),
          startAt,
          endAt,
          allDay: Boolean(data.allDay),
          hostName: String(data.hostName || '').trim(),
          hostPhone: String(data.hostPhone || '').replace(/\D/g, ''),
          participants:
            Array.isArray(data.participants) && data.participants.length > 0
              ? data.participants
              : ['AK', 'BR'],
          notificationsLog: Array.isArray(data.notificationsLog) ? data.notificationsLog : [],
          createdById,
          updatedBy: createdById,
          googleSynced: false,
        },
        include: { calendar: true },
      });
      const all = await listAgendaEvents();
      mirrorEventsToLegacyCache(all);
      return toClientEvent(created);
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const events = getLocalEvents(store);
  const calExists = store.calendars.some((c) => c.id === requestedCalId);
  const finalCalId = calExists ? requestedCalId : store.calendars[0]?.id || 'cal-deputado';
  const nowIso = new Date().toISOString();

  const newEvent = {
    id,
    calendarId: finalCalId,
    title: String(data.title || 'Compromisso').trim(),
    description: String(data.description || '').trim(),
    location: String(data.location || 'Brasília — DF').trim(),
    status,
    commission: String(data.commission || '').trim(),
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    startDate: startAt.toISOString(),
    endDate: endAt.toISOString(),
    allDay: Boolean(data.allDay),
    hostName: String(data.hostName || '').trim(),
    hostPhone: String(data.hostPhone || '').replace(/\D/g, ''),
    participants:
      Array.isArray(data.participants) && data.participants.length > 0
        ? data.participants
        : ['AK', 'BR'],
    notificationsLog: Array.isArray(data.notificationsLog) ? data.notificationsLog : [],
    createdById,
    updatedBy: createdById,
    googleSynced: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.events = [...events.filter((e) => e.id !== id), newEvent];
  writeLocalV2Store(store);
  mirrorEventsToLegacyCache(store.events);
  return toClientEvent(newEvent, store.calendars);
}

export async function updateAgendaEvent(id, data, session) {
  const updatedBy = session?.email || session?.userId || 'sistema';

  if (canTryDb()) {
    try {
      await ensureSeedEventsInDb();
      const existing = await prisma.calendarEvent.findUnique({ where: { id } });
      if (!existing) {
        return await createAgendaEvent({ ...data, id }, session);
      }

      const nextStatus = data.status ? String(data.status).toUpperCase() : existing.status;
      let nextCalendarId = data.calendarId || existing.calendarId;
      if (data.calendarId) {
        const cal = await prisma.calendar.findUnique({ where: { id: data.calendarId } });
        if (!cal) nextCalendarId = existing.calendarId;
      }

      const updated = await prisma.calendarEvent.update({
        where: { id },
        data: {
          calendarId: nextCalendarId,
          title: data.title !== undefined ? String(data.title).trim() : existing.title,
          description:
            data.description !== undefined ? String(data.description).trim() : existing.description,
          location:
            data.location !== undefined
              ? String(data.location || 'Brasília — DF').trim()
              : existing.location,
          status: nextStatus,
          commission:
            data.commission !== undefined ? String(data.commission).trim() : existing.commission,
          startAt:
            data.startDate || data.startAt
              ? new Date(data.startDate || data.startAt)
              : existing.startAt,
          endAt:
            data.endDate || data.endAt ? new Date(data.endDate || data.endAt) : existing.endAt,
          allDay: data.allDay !== undefined ? Boolean(data.allDay) : existing.allDay,
          hostName: data.hostName !== undefined ? String(data.hostName).trim() : existing.hostName,
          hostPhone:
            data.hostPhone !== undefined
              ? String(data.hostPhone).replace(/\D/g, '')
              : existing.hostPhone,
          participants: Array.isArray(data.participants) ? data.participants : existing.participants,
          notificationsLog: Array.isArray(data.notificationsLog)
            ? data.notificationsLog
            : existing.notificationsLog,
          googleSynced:
            data.googleSynced !== undefined ? Boolean(data.googleSynced) : existing.googleSynced,
          updatedBy,
        },
        include: { calendar: true },
      });
      const all = await listAgendaEvents();
      mirrorEventsToLegacyCache(all);
      return toClientEvent(updated);
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const events = getLocalEvents(store);
  const idx = events.findIndex((e) => e.id === id);
  if (idx < 0) {
    return createAgendaEvent({ ...data, id }, session);
  }

  const existing = events[idx];
  const startIso =
    data.startDate || data.startAt
      ? new Date(data.startDate || data.startAt).toISOString()
      : existing.startAt || existing.startDate;
  const endIso =
    data.endDate || data.endAt
      ? new Date(data.endDate || data.endAt).toISOString()
      : existing.endAt || existing.endDate;

  const updated = {
    ...existing,
    id,
    calendarId: data.calendarId || existing.calendarId || inferCalendarIdFromStatus(existing.status),
    title: data.title !== undefined ? String(data.title).trim() : existing.title,
    description:
      data.description !== undefined ? String(data.description).trim() : existing.description,
    location:
      data.location !== undefined
        ? String(data.location || 'Brasília — DF').trim()
        : existing.location,
    status: data.status ? String(data.status).toUpperCase() : existing.status,
    commission: data.commission !== undefined ? String(data.commission).trim() : existing.commission,
    startAt: startIso,
    endAt: endIso,
    startDate: startIso,
    endDate: endIso,
    allDay: data.allDay !== undefined ? Boolean(data.allDay) : Boolean(existing.allDay),
    hostName: data.hostName !== undefined ? String(data.hostName).trim() : existing.hostName,
    hostPhone:
      data.hostPhone !== undefined
        ? String(data.hostPhone).replace(/\D/g, '')
        : existing.hostPhone,
    participants: Array.isArray(data.participants) ? data.participants : existing.participants,
    notificationsLog: Array.isArray(data.notificationsLog)
      ? data.notificationsLog
      : existing.notificationsLog || [],
    googleSynced:
      data.googleSynced !== undefined ? Boolean(data.googleSynced) : Boolean(existing.googleSynced),
    updatedBy,
    updatedAt: new Date().toISOString(),
  };

  store.events[idx] = updated;
  writeLocalV2Store(store);
  mirrorEventsToLegacyCache(store.events);
  return toClientEvent(updated, store.calendars);
}

export async function deleteAgendaEvent(id) {
  if (canTryDb()) {
    try {
      await prisma.calendarEvent.delete({ where: { id } }).catch(() => {});
      const all = await listAgendaEvents();
      mirrorEventsToLegacyCache(all);
      return { deletedId: id };
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const events = getLocalEvents(store);
  store.events = events.filter((e) => e.id !== id);
  store.googleEventLinks = (store.googleEventLinks || []).filter((l) => l.eventId !== id);
  writeLocalV2Store(store);
  mirrorEventsToLegacyCache(store.events);
  return { deletedId: id };
}

export async function previewBulkDeleteEvents({ startDate, endDate, calendarId }) {
  const { start, end } = buildRangeBounds(startDate, endDate);
  const items = await listAgendaEvents({
    calendarId: calendarId && calendarId !== 'all' ? calendarId : undefined,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  });
  return {
    count: items.length,
    ids: items.map((i) => i.id),
    sample: items.slice(0, 6).map((i) => ({
      id: i.id,
      title: i.title,
      startDate: i.startDate,
      calendarName: i.calendarName,
      status: i.status,
    })),
  };
}

export async function bulkDeleteAgendaEvents({ startDate, endDate, calendarId }) {
  const preview = await previewBulkDeleteEvents({ startDate, endDate, calendarId });
  if (preview.ids.length === 0) {
    return { deletedCount: 0, deletedIds: [] };
  }

  if (canTryDb()) {
    try {
      const { start, end } = buildRangeBounds(startDate, endDate);
      const where = {
        startAt: { gte: start, lte: end },
      };
      if (calendarId && calendarId !== 'all') where.calendarId = calendarId;
      const res = await prisma.calendarEvent.deleteMany({ where });
      const all = await listAgendaEvents();
      mirrorEventsToLegacyCache(all);
      return { deletedCount: res.count, deletedIds: preview.ids };
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const idSet = new Set(preview.ids);
  const store = readLocalV2Store();
  const events = getLocalEvents(store);
  store.events = events.filter((e) => !idSet.has(e.id));
  store.googleEventLinks = (store.googleEventLinks || []).filter((l) => !idSet.has(l.eventId));
  writeLocalV2Store(store);
  mirrorEventsToLegacyCache(store.events);
  return { deletedCount: preview.ids.length, deletedIds: preview.ids };
}

export async function getCalendarSettings(userKey) {
  const key = String(userKey || 'default').toLowerCase().trim();
  if (canTryDb()) {
    try {
      const row = await prisma.calendarSettings.findUnique({ where: { userId: key } });
      if (row) {
        return {
          ...DEFAULT_CALENDAR_SETTINGS,
          ...row,
          notifyCalendarIds: Array.isArray(row.notifyCalendarIds) ? row.notifyCalendarIds : [],
          notifyPhones: Array.isArray(row.notifyPhones) ? row.notifyPhones : [],
        };
      }
      return { userId: key, ...DEFAULT_CALENDAR_SETTINGS };
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const saved = store.settingsByUser[key];
  return saved ? { ...DEFAULT_CALENDAR_SETTINGS, ...saved, userId: key } : { userId: key, ...DEFAULT_CALENDAR_SETTINGS };
}

export async function saveCalendarSettings(userKey, input) {
  const key = String(userKey || 'default').toLowerCase().trim();
  const data = {
    dailyNotifyEnabled: Boolean(input.dailyNotifyEnabled),
    notifyHour: Math.min(23, Math.max(0, Number.isFinite(Number(input.notifyHour)) ? Number(input.notifyHour) : 7)),
    notifyCalendarIds: Array.isArray(input.notifyCalendarIds)
      ? Array.from(new Set(input.notifyCalendarIds.map((v) => String(v).trim()).filter(Boolean)))
      : [],
    notifyPhones: Array.isArray(input.notifyPhones)
      ? Array.from(new Set(input.notifyPhones.map((v) => String(v).replace(/\D/g, '')).filter((v) => v.length >= 10)))
      : [],
    allowDragAndDrop: input.allowDragAndDrop !== undefined ? Boolean(input.allowDragAndDrop) : true,
  };

  if (canTryDb()) {
    try {
      const saved = await prisma.calendarSettings.upsert({
        where: { userId: key },
        update: data,
        create: { userId: key, ...data },
      });
      return saved;
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const prev = store.settingsByUser[key] || {};
  const merged = {
    ...DEFAULT_CALENDAR_SETTINGS,
    ...prev,
    ...data,
    userId: key,
    updatedAt: new Date().toISOString(),
  };
  store.settingsByUser[key] = merged;
  writeLocalV2Store(store);
  return merged;
}

export async function listAllEnabledDailySettings(currentHourBrt, todayKeyBrt, force = false) {
  if (canTryDb()) {
    try {
      const where = { dailyNotifyEnabled: true };
      if (!force) {
        where.notifyHour = currentHourBrt;
        where.NOT = { lastNotifiedDate: todayKeyBrt };
      }
      return await prisma.calendarSettings.findMany({ where });
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  return Object.entries(store.settingsByUser)
    .map(([userId, cfg]) => ({ ...DEFAULT_CALENDAR_SETTINGS, ...cfg, userId }))
    .filter((cfg) => {
      if (!cfg.dailyNotifyEnabled) return false;
      if (!force) {
        if (Number(cfg.notifyHour) !== Number(currentHourBrt)) return false;
        if (cfg.lastNotifiedDate === todayKeyBrt) return false;
      }
      return true;
    });
}

export async function markDailyNotified(userKey, todayKeyBrt) {
  const key = String(userKey || 'default').toLowerCase().trim();
  if (canTryDb()) {
    try {
      await prisma.calendarSettings.update({
        where: { userId: key },
        data: { lastNotifiedDate: todayKeyBrt },
      });
      return;
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  if (store.settingsByUser[key]) {
    store.settingsByUser[key].lastNotifiedDate = todayKeyBrt;
    store.settingsByUser[key].updatedAt = new Date().toISOString();
    writeLocalV2Store(store);
  }
}

export async function getGoogleIntegration(userKey) {
  const key = String(userKey || 'default').toLowerCase().trim();
  if (canTryDb()) {
    try {
      return await prisma.googleCalendarIntegration.findUnique({ where: { userId: key } });
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const store = readLocalV2Store();
  return store.googleIntegrationsByUser[key] || null;
}

export async function listActiveGoogleIntegrations() {
  if (canTryDb()) {
    try {
      return await prisma.googleCalendarIntegration.findMany({ where: { isEnabled: true } });
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const store = readLocalV2Store();
  return Object.values(store.googleIntegrationsByUser).filter((i) => i && i.isEnabled !== false);
}

export async function saveGoogleIntegration(userKey, data) {
  const key = String(userKey || 'default').toLowerCase().trim();
  if (canTryDb()) {
    try {
      return await prisma.googleCalendarIntegration.upsert({
        where: { userId: key },
        update: {
          ...data,
          tokenExpiresAt: data.tokenExpiresAt ? new Date(data.tokenExpiresAt) : null,
          lastPushAt: data.lastPushAt ? new Date(data.lastPushAt) : undefined,
        },
        create: {
          userId: key,
          googleEmail: data.googleEmail || null,
          targetCalendarId: data.targetCalendarId || null,
          calendarSummary: data.calendarSummary || 'Agenda do Mandato — André AK',
          accessTokenEnc: data.accessTokenEnc,
          refreshTokenEnc: data.refreshTokenEnc || null,
          tokenExpiresAt: data.tokenExpiresAt ? new Date(data.tokenExpiresAt) : null,
          oauthScope: data.oauthScope || null,
          isEnabled: data.isEnabled !== false,
          lastPushAt: data.lastPushAt ? new Date(data.lastPushAt) : null,
          lastPushError: data.lastPushError || null,
        },
      });
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const prev = store.googleIntegrationsByUser[key] || {
    id: `gint-${Date.now()}`,
    userId: key,
    createdAt: new Date().toISOString(),
  };
  const next = {
    ...prev,
    ...data,
    userId: key,
    updatedAt: new Date().toISOString(),
  };
  store.googleIntegrationsByUser[key] = next;
  writeLocalV2Store(store);
  return next;
}

export async function deleteGoogleIntegration(userKey) {
  const key = String(userKey || 'default').toLowerCase().trim();
  if (canTryDb()) {
    try {
      await prisma.googleCalendarIntegration.delete({ where: { userId: key } }).catch(() => {});
      return;
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const store = readLocalV2Store();
  const existing = store.googleIntegrationsByUser[key];
  if (existing) {
    store.googleEventLinks = (store.googleEventLinks || []).filter(
      (l) => l.integrationId !== existing.id
    );
    delete store.googleIntegrationsByUser[key];
    writeLocalV2Store(store);
  }
}

export async function getGoogleEventLinks(eventIds) {
  const ids = Array.isArray(eventIds) ? eventIds.filter(Boolean) : [];
  if (ids.length === 0) return [];
  if (canTryDb()) {
    try {
      return await prisma.googleEventLink.findMany({
        where: { eventId: { in: ids } },
        include: { integration: true },
      });
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const idSet = new Set(ids);
  const store = readLocalV2Store();
  const ints = Object.values(store.googleIntegrationsByUser);
  return (store.googleEventLinks || [])
    .filter((l) => idSet.has(l.eventId))
    .map((l) => ({
      ...l,
      integration: ints.find((i) => i.id === l.integrationId) || null,
    }))
    .filter((l) => l.integration);
}

export async function getGoogleEventLink(integrationId, eventId) {
  if (canTryDb()) {
    try {
      return await prisma.googleEventLink.findUnique({
        where: { integrationId_eventId: { integrationId, eventId } },
      });
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const store = readLocalV2Store();
  return (
    (store.googleEventLinks || []).find(
      (l) => l.integrationId === integrationId && l.eventId === eventId
    ) || null
  );
}

export async function upsertGoogleEventLink({ integrationId, eventId, googleEventId }) {
  if (canTryDb()) {
    try {
      const link = await prisma.googleEventLink.upsert({
        where: { integrationId_eventId: { integrationId, eventId } },
        update: { googleEventId, lastSyncedAt: new Date() },
        create: { integrationId, eventId, googleEventId, lastSyncedAt: new Date() },
      });
      await prisma.calendarEvent
        .update({ where: { id: eventId }, data: { googleSynced: true } })
        .catch(() => {});
      return link;
    } catch (err) {
      markDbUnavailable(err);
    }
  }

  const store = readLocalV2Store();
  const links = store.googleEventLinks || [];
  const idx = links.findIndex((l) => l.integrationId === integrationId && l.eventId === eventId);
  const entry = {
    id: idx >= 0 ? links[idx].id : `glink-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    integrationId,
    eventId,
    googleEventId,
    lastSyncedAt: new Date().toISOString(),
  };
  if (idx >= 0) links[idx] = entry;
  else links.push(entry);
  store.googleEventLinks = links;
  if (Array.isArray(store.events)) {
    store.events = store.events.map((e) => (e.id === eventId ? { ...e, googleSynced: true } : e));
  }
  writeLocalV2Store(store);
  return entry;
}

export async function deleteGoogleEventLinks(eventIds) {
  const ids = Array.isArray(eventIds) ? eventIds.filter(Boolean) : [];
  if (ids.length === 0) return;
  if (canTryDb()) {
    try {
      await prisma.googleEventLink.deleteMany({ where: { eventId: { in: ids } } });
      return;
    } catch (err) {
      markDbUnavailable(err);
    }
  }
  const idSet = new Set(ids);
  const store = readLocalV2Store();
  store.googleEventLinks = (store.googleEventLinks || []).filter((l) => !idSet.has(l.eventId));
  writeLocalV2Store(store);
}

export function buildRecurringPlenaryForPeriod(startDate, endDate, existingEvents = []) {
  const existingIds = new Set(existingEvents.map((e) => e.id));
  const generated = [];
  const cursor = new Date(`${startDate}T12:00:00-03:00`);
  const end = new Date(`${endDate}T12:00:00-03:00`);

  while (cursor <= end) {
    const dow = cursor.getDay(); // 2 = Ter, 3 = Qua, 4 = Qui
    if (dow === 2 || dow === 3 || dow === 4) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      const id = `plenario-${key}`;
      if (!existingIds.has(id)) {
        generated.push({
          id,
          isRecurringPlenary: true,
          calendarId: 'cal-plenario',
          calendarName: 'Plenário & Comissões CLDF',
          calendarColor: '#0A224E',
          title: 'Sessão Ordinária — Plenário CLDF',
          status: 'PLENARIO',
          commission: '',
          location: 'Plenário da Câmara Legislativa do DF',
          description: 'Sessão ordinária semanal do Plenário da CLDF (Terça, Quarta e Quinta-feira).',
          startDate: new Date(`${key}T15:00:00-03:00`).toISOString(),
          endDate: new Date(`${key}T18:00:00-03:00`).toISOString(),
          startAt: new Date(`${key}T15:00:00-03:00`).toISOString(),
          endAt: new Date(`${key}T18:00:00-03:00`).toISOString(),
          hostName: 'Cerimonial / Mesa Diretora CLDF',
          hostPhone: '5561999531555',
          participants: ['AK', 'FB', 'BR'],
          notificationsLog: [],
        });
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return generated;
}

export function formatAgendaWhatsAppText({ periodLabel, calendarLabel, events }) {
  const lines = [
    '*AGENDA DO MANDATO — DEP. ANDRÉ KUBITSCHEK*',
    `📅 *${periodLabel}*`,
  ];
  if (calendarLabel && calendarLabel !== 'Todas as agendas') {
    lines.push(`🗂️ Agenda: ${calendarLabel}`);
  }
  lines.push('');

  if (!Array.isArray(events) || events.length === 0) {
    lines.push('Nenhum compromisso registrado para este período.');
    return lines.join('\n');
  }

  const byDay = new Map();
  for (const ev of events) {
    const dt = new Date(ev.startDate || ev.startAt);
    const dayKey = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
    }).format(dt);
    if (!byDay.has(dayKey)) byDay.set(dayKey, []);
    byDay.get(dayKey).push(ev);
  }

  const fmtTime = (iso) =>
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));

  for (const [dayLabel, list] of byDay.entries()) {
    const capitalized = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
    lines.push(`*${capitalized}*`);
    for (const ev of list) {
      lines.push(`⏰ ${fmtTime(ev.startDate || ev.startAt)} - ${fmtTime(ev.endDate || ev.endAt)} | *${ev.title}*`);
      if (ev.location) lines.push(`📍 ${ev.location}`);
      if (ev.commission && ev.status === 'COMISSAO') lines.push(`🏛️ ${ev.commission}`);
      if (ev.hostName) lines.push(`👤 Recepção: ${ev.hostName}`);
      lines.push('');
    }
  }

  lines.push('_Enviado pelo Gabinete AK_');
  return lines.join('\n').trim();
}
