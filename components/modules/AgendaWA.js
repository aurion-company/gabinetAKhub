'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Phone,
  Plus,
  Printer,
  Repeat,
  Send,
  Settings,
  Settings2,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import AgendaSettingsModal from '@/components/agenda/AgendaSettingsModal';
import AgendaPrintShareModal from '@/components/agenda/AgendaPrintShareModal';
import AgendaGoogleModal from '@/components/agenda/AgendaGoogleModal';
import AgendaBulkDeleteModal from '@/components/agenda/AgendaBulkDeleteModal';
import CenteredModalPortal from '@/components/ui/CenteredModalPortal';
import TeamRecipientTicker from '@/components/ui/TeamRecipientTicker';

const DAYS_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const QUICK_TIME_SLOTS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '14:00',
  '14:30',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
];

const CLDF_COMMISSIONS = [
  'CEOF — Economia, Orçamento e Finanças',
  'CCJ — Constituição e Justiça',
  'CAS — Assuntos Sociais',
  'CDESCTMAT — Desenvolvimento Econômico, Ciência e Tecnologia',
  'CESC — Educação, Saúde e Cultura',
  'CSEG — Segurança',
  'CFGTC — Fiscalização, Governança e Transparência',
  'CTM — Transporte e Mobilidade',
  'Outra Comissão CLDF',
];

const STATUS_META = {
  URGENTE: {
    key: 'URGENTE',
    label: 'Urgente',
    dot: '#DC2626',
    bg: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
    color: '#FFFFFF',
    subColor: 'rgba(255,255,255,0.88)',
    border: '1px solid rgba(255,255,255,0.24)',
    shadow: '0 10px 22px rgba(220, 38, 38, 0.24)',
    badgeBg: 'rgba(255,255,255,0.20)',
    badgeColor: '#FFFFFF',
  },
  IMPORTANTE: {
    key: 'IMPORTANTE',
    label: 'Importante',
    dot: '#D97706',
    bg: 'linear-gradient(135deg, #FEF08A 0%, #FFD600 100%)',
    color: '#0A224E',
    subColor: 'rgba(10, 34, 78, 0.80)',
    border: '1px solid rgba(217, 119, 6, 0.35)',
    shadow: '0 10px 22px rgba(255, 214, 0, 0.24)',
    badgeBg: 'rgba(10, 34, 78, 0.12)',
    badgeColor: '#0A224E',
  },
  EVENTO: {
    key: 'EVENTO',
    label: 'Evento',
    dot: '#2B7DE9',
    bg: 'linear-gradient(135deg, #2B7DE9 0%, #3B82F6 100%)',
    color: '#FFFFFF',
    subColor: 'rgba(255,255,255,0.88)',
    border: '1px solid rgba(255,255,255,0.24)',
    shadow: '0 10px 22px rgba(43, 125, 233, 0.24)',
    badgeBg: 'rgba(255,255,255,0.20)',
    badgeColor: '#FFFFFF',
  },
  REUNIAO_EXTERNA: {
    key: 'REUNIAO_EXTERNA',
    label: 'Reunião Externa',
    dot: '#059669',
    bg: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
    color: '#FFFFFF',
    subColor: 'rgba(255,255,255,0.88)',
    border: '1px solid rgba(255,255,255,0.24)',
    shadow: '0 10px 22px rgba(5, 150, 105, 0.22)',
    badgeBg: 'rgba(255,255,255,0.20)',
    badgeColor: '#FFFFFF',
  },
  PLENARIO: {
    key: 'PLENARIO',
    label: 'Plenário CLDF',
    dot: '#0A224E',
    bg: 'linear-gradient(135deg, #0A224E 0%, #163A7A 100%)',
    color: '#FFFFFF',
    subColor: 'rgba(255,255,255,0.84)',
    border: '1px solid rgba(255, 214, 0, 0.45)',
    shadow: '0 10px 24px rgba(10, 34, 78, 0.26)',
    badgeBg: 'rgba(255, 214, 0, 0.22)',
    badgeColor: '#FFD600',
  },
  COMISSAO: {
    key: 'COMISSAO',
    label: 'Comissão CLDF',
    dot: '#0052CC',
    bg: 'linear-gradient(135deg, #0052CC 0%, #1D4ED8 100%)',
    color: '#FFFFFF',
    subColor: 'rgba(255,255,255,0.86)',
    border: '1px solid rgba(255,255,255,0.24)',
    shadow: '0 10px 22px rgba(0, 82, 204, 0.24)',
    badgeBg: 'rgba(255,255,255,0.20)',
    badgeColor: '#FFFFFF',
  },
};

function getWeekStart(baseDate) {
  const d = new Date(baseDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateBr(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function extractTime(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatHourRange(startIso, endIso) {
  return `${extractTime(startIso)} - ${extractTime(endIso)}`;
}

function addMinutesToTime(timeStr, minsToAdd = 60) {
  const [h, m] = String(timeStr || '10:00').split(':').map((n) => parseInt(n, 10) || 0);
  const total = Math.min(23 * 60 + 30, h * 60 + m + minsToAdd);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function buildRecurringPlenaryEvents(datesList, existingEvents) {
  const existingIds = new Set(existingEvents.map((e) => e.id));
  const generated = [];

  for (const dt of datesList) {
    if (!dt) continue;
    const dow = dt.getDay(); // 2 = Terça, 3 = Quarta, 4 = Quinta
    if (dow !== 2 && dow !== 3 && dow !== 4) continue;
    const key = formatDateKey(dt);
    const id = `plenario-${key}`;
    if (existingIds.has(id)) continue;

    const start = new Date(dt);
    start.setHours(15, 0, 0, 0);
    const end = new Date(dt);
    end.setHours(18, 0, 0, 0);

    generated.push({
      id,
      isRecurringPlenary: true,
      title: 'Sessão Ordinária — Plenário CLDF',
      status: 'PLENARIO',
      commission: '',
      location: 'Plenário da Câmara Legislativa do DF',
      description: 'Sessão ordinária semanal do Plenário da CLDF (Terça, Quarta e Quinta-feira).',
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      hostName: 'Cerimonial / Mesa Diretora CLDF',
      hostPhone: '5561999531555',
      participants: ['AK', 'FB', 'BR'],
      notificationsLog: [],
    });
  }
  return generated;
}

function renderTemplateMessage(template, data) {
  const base =
    template ||
    'Olá {{responsavel}}, aqui é da Recepção do Gabinete do Deputado Distrital André Kubitschek. Confirmamos a agenda "{{titulo}}" no dia {{data}} às {{horario}}, em {{local}}.';
  return base
    .replace(/\{\{responsavel\}\}/gi, data.hostName || 'Responsável')
    .replace(/\{\{titulo\}\}/gi, data.title || 'Agenda com o Deputado André Kubitschek')
    .replace(/\{\{data\}\}/gi, formatDateBr(data.date))
    .replace(/\{\{horario\}\}/gi, data.startTime || '10:00')
    .replace(/\{\{local\}\}/gi, data.location || 'Brasília — DF');
}

export default function AgendaWA() {
  const [events, setEvents] = useState([]);
  const [calendars, setCalendars] = useState([]);
  const [calendarFilter, setCalendarFilter] = useState('all');
  const [agendaSettings, setAgendaSettings] = useState({
    dailyNotifyEnabled: false,
    notifyHour: 7,
    notifyCalendarIds: [],
    notifyPhones: [],
    allowDragAndDrop: true,
  });
  const [googleStatus, setGoogleStatus] = useState({
    configuredEnv: false,
    connected: false,
    googleEmail: null,
  });
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [draggingEventId, setDraggingEventId] = useState(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState(null);
  const moreMenuRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [isMaster, setIsMaster] = useState(false);
  const [receptionSummary, setReceptionSummary] = useState({
    receptionPhone: '5561999531555',
    receptionLabel: 'Recepção Gabinete AK (Bruna)',
    provider: 'WHATSAPP_LINK',
    defaultTemplate: '',
    configured: true,
  });

  const [viewMode, setViewMode] = useState('Semanal'); // 'Diário' | 'Semanal' | 'Mensal'
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [miniMonthDate, setMiniMonthDate] = useState(() => new Date());
  const [hoveredSlotKey, setHoveredSlotKey] = useState(null);
  const [hoveredMiniDateKey, setHoveredMiniDateKey] = useState(null);

  // Modal de Edição / Criação / Visualização
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState('details'); // 'details' | 'reception'
  const [editingId, setEditingId] = useState(null);
  const [readOnlyEvent, setReadOnlyEvent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [formData, setFormData] = useState(() => ({
    calendarId: 'cal-deputado',
    title: '',
    status: 'EVENTO',
    commission: CLDF_COMMISSIONS[0],
    location: '',
    description: '',
    date: formatDateKey(new Date()),
    startTime: '10:00',
    endTime: '11:00',
    hostName: '',
    hostPhone: '',
    notificationsLog: [],
    recurrenceEnabled: false,
    recurrenceType: 'DIAS_SEQUENCIA', // DIAS_SEQUENCIA | DIAS_UTEIS | SEMANAL | MENSAL | ANUAL
    recurrenceEndMode: 'UNTIL_DATE', // UNTIL_DATE | COUNT
    recurrenceEndDate: formatDateKey(addDays(new Date(), 4)),
    recurrenceCount: 5,
    recurrenceWeekdays: [new Date().getDay()],
  }));
  const [receptionMessage, setReceptionMessage] = useState('');
  const [receptionSelectedUserIds, setReceptionSelectedUserIds] = useState([]);
  const [receptionSelectedUsers, setReceptionSelectedUsers] = useState([]);

  // Modal de Configuração do WhatsApp da Recepção (Admin Master)
  const [receptionModalOpen, setReceptionModalOpen] = useState(false);
  const [receptionForm, setReceptionForm] = useState({
    receptionPhone: '5561999531555',
    receptionLabel: 'Recepção Gabinete AK (Bruna)',
    provider: 'WHATSAPP_LINK',
    apiUrl: '',
    instanceName: 'recepcao_ak',
    apiKey: '',
    defaultTemplate: '',
  });
  const [savingReception, setSavingReception] = useState(false);

  // Checklists laterais
  const [deputyChecklist, setDeputyChecklist] = useState([
    { id: 'dc-1', label: 'Plenário CLDF — Terça, Quarta e Quinta (15h)', done: false },
    { id: 'dc-2', label: 'Assinatura de indicações orçamentárias para Ceilândia', done: true },
    { id: 'dc-3', label: 'Reunião sobre projetos de Emprego & Juventude', done: false },
  ]);
  const [teamChecklist, setTeamChecklist] = useState([
    { id: 'tc-1', label: 'Bruna confirmar recepção das agendas externas', done: false },
    { id: 'tc-2', label: 'Alinhamento com lideranças comunitárias do Gama', done: true },
    { id: 'tc-3', label: 'Protocolar ofício de pavimentação no GDF', done: false },
  ]);
  const [addingTeamTask, setAddingTeamTask] = useState(false);
  const [newTeamTask, setNewTeamTask] = useState('');

  const showToast = useCallback((msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4500);
  }, []);

  const loadAgenda = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/agenda-ak', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setEvents(Array.isArray(data.events) ? data.events : []);
        if (Array.isArray(data.calendars)) setCalendars(data.calendars);
        if (data.settings) setAgendaSettings(data.settings);
        if (data.googleStatus) setGoogleStatus(data.googleStatus);
        setCanEdit(Boolean(data.canEdit));
        setIsMaster(Boolean(data.isMaster));
        if (data.receptionSummary) {
          setReceptionSummary(data.receptionSummary);
        }
      }
    } catch {
      // mantém estado local
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgenda();
  }, [loadAgenda]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const gState = params.get('google_agenda');
    if (gState === 'connected') {
      showToast('Google Agenda conectado (somente ida: Sistema → Google)!');
    } else if (gState === 'missing_env') {
      setGoogleModalOpen(true);
    } else if (gState === 'error') {
      showToast('Não foi possível concluir a integração com o Google Agenda.');
    }
  }, [showToast]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutsideClick = (ev) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(ev.target)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [moreMenuOpen]);

  const weekDays = useMemo(() => {
    const start = getWeekStart(selectedDate);
    return DAYS_SHORT.map((label, idx) => ({
      label,
      date: addDays(start, idx),
    }));
  }, [selectedDate]);

  const miniCalendarDays = useMemo(() => {
    const year = miniMonthDate.getFullYear();
    const month = miniMonthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    return cells;
  }, [miniMonthDate]);

  const monthGridDays = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    return cells;
  }, [selectedDate]);

  const displayEvents = useMemo(() => {
    const scopeDates = viewMode === 'Mensal' ? monthGridDays : weekDays.map((w) => w.date);
    const baseEvents =
      calendarFilter === 'all'
        ? events
        : events.filter((e) => (e.calendarId || 'cal-deputado') === calendarFilter);
    const includePlenary = calendarFilter === 'all' || calendarFilter === 'cal-plenario';
    const recurring = includePlenary ? buildRecurringPlenaryEvents(scopeDates, events) : [];
    return [...baseEvents, ...recurring];
  }, [events, viewMode, monthGridDays, weekDays, calendarFilter]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDays[0]?.date || selectedDate;
    const last = weekDays[weekDays.length - 1]?.date || selectedDate;
    return `${String(first.getDate()).padStart(2, '0')} – ${String(last.getDate()).padStart(2, '0')} ${MONTH_NAMES[last.getMonth()]} ${last.getFullYear()}`;
  }, [weekDays, selectedDate]);

  const todayCount = useMemo(
    () => displayEvents.filter((ev) => isSameDay(new Date(ev.startDate), selectedDate)).length,
    [displayEvents, selectedDate]
  );

  const urgentCount = useMemo(
    () => displayEvents.filter((ev) => ev.status === 'URGENTE' || ev.status === 'IMPORTANTE').length,
    [displayEvents]
  );

  const openNewSlotModal = (dateObj, startTime = '10:00') => {
    if (!canEdit) return;
    const baseDate = dateObj || selectedDate;
    const dateKey = formatDateKey(baseDate);
    const endTime = addMinutesToTime(startTime, 60);
    const nextForm = {
      calendarId: calendarFilter !== 'all' ? calendarFilter : calendars[0]?.id || 'cal-deputado',
      title: '',
      status: 'EVENTO',
      commission: CLDF_COMMISSIONS[0],
      location: '',
      description: '',
      date: dateKey,
      startTime,
      endTime,
      hostName: '',
      hostPhone: '',
      notificationsLog: [],
      recurrenceEnabled: false,
      recurrenceType: 'DIAS_SEQUENCIA',
      recurrenceEndMode: 'UNTIL_DATE',
      recurrenceEndDate: formatDateKey(addDays(baseDate, 4)),
      recurrenceCount: 5,
      recurrenceWeekdays: [baseDate.getDay()],
    };
    setEditingId(null);
    setFormData(nextForm);
    setReceptionSelectedUserIds([]);
    setReceptionSelectedUsers([]);
    setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, nextForm));
    setEditorTab('details');
    setEditorOpen(true);
  };

  const openEventModal = (ev) => {
    if (!canEdit) {
      setReadOnlyEvent(ev);
      return;
    }
    const startObj = new Date(ev.startDate);
    const dateKey = formatDateKey(startObj);
    const startTime = extractTime(ev.startDate);
    const endTime = extractTime(ev.endDate);
    const nextForm = {
      calendarId: ev.calendarId || calendars[0]?.id || 'cal-deputado',
      title: ev.title || '',
      status: STATUS_META[ev.status] ? ev.status : 'EVENTO',
      commission: ev.commission || CLDF_COMMISSIONS[0],
      location: ev.location || '',
      description: ev.description || '',
      date: dateKey,
      startTime,
      endTime,
      hostName: ev.hostName || '',
      hostPhone: ev.hostPhone || '',
      notificationsLog: Array.isArray(ev.notificationsLog) ? ev.notificationsLog : [],
      recurrenceEnabled: false,
      recurrenceType: 'DIAS_SEQUENCIA',
      recurrenceEndMode: 'UNTIL_DATE',
      recurrenceEndDate: formatDateKey(addDays(startObj, 4)),
      recurrenceCount: 5,
      recurrenceWeekdays: [startObj.getDay()],
    };
    setEditingId(ev.id);
    setFormData(nextForm);
    setReceptionSelectedUserIds([]);
    setReceptionSelectedUsers([]);
    setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, nextForm));
    setEditorTab('details');
    setEditorOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!canEdit || !formData.title.trim()) return;
    setSaving(true);

    const startIso = new Date(`${formData.date}T${formData.startTime}:00`).toISOString();
    const endIso = new Date(`${formData.date}T${formData.endTime}:00`).toISOString();
    const payload = {
      id: editingId || undefined,
      calendarId: formData.calendarId || calendars[0]?.id || 'cal-deputado',
      title: formData.title.trim(),
      status: formData.status,
      commission: formData.status === 'COMISSAO' ? formData.commission : '',
      location: formData.location.trim() || 'Brasília — DF',
      description: formData.description.trim(),
      startDate: startIso,
      endDate: endIso,
      hostName: formData.hostName.trim(),
      hostPhone: formData.hostPhone.replace(/\D/g, ''),
      recurrence:
        !editingId && formData.recurrenceEnabled
          ? {
              enabled: true,
              type: formData.recurrenceType,
              endMode: formData.recurrenceEndMode,
              endDate: formData.recurrenceEndDate,
              count: Number(formData.recurrenceCount) || 5,
              weekdays: formData.recurrenceWeekdays,
            }
          : { enabled: false },
    };

    try {
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch('/api/agenda-ak', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && (json?.event || Array.isArray(json?.events))) {
        const returnedList = Array.isArray(json.events) && json.events.length > 0 ? json.events : [json.event];
        setEvents((prev) => {
          const idSet = new Set(returnedList.map((item) => item.id));
          return [...prev.filter((item) => !idSet.has(item.id)), ...returnedList];
        });
        setEditingId(returnedList[0]?.id || null);
        setEditorOpen(false);
        showToast(
          editingId
            ? 'Compromisso atualizado na Agenda do AK!'
            : returnedList.length > 1
              ? `Agenda continuada criada: ${returnedList.length} compromissos adicionados!`
              : 'Compromisso adicionado na Agenda do AK!'
        );
      } else {
        showToast(json?.error || 'Não foi possível salvar o compromisso.');
      }
    } catch {
      showToast('Erro de conexão ao salvar compromisso.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!canEdit || !editingId) return;
    if (!window.confirm('Deseja realmente excluir este compromisso da Agenda do AK?')) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/agenda-ak?id=${encodeURIComponent(editingId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setEvents((prev) => prev.filter((item) => item.id !== editingId));
        setEditorOpen(false);
        showToast('Compromisso removido da Agenda do AK.');
      } else {
        const json = await res.json().catch(() => ({}));
        showToast(json?.error || 'Erro ao excluir compromisso.');
      }
    } catch {
      showToast('Erro de rede ao excluir compromisso.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectQuickTime = (slotTime) => {
    const nextEnd = addMinutesToTime(slotTime, 60);
    const updated = { ...formData, startTime: slotTime, endTime: nextEnd };
    setFormData(updated);
    setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, updated));
  };

  const handleSendReceptionMessage = async () => {
    if (!canEdit) return;
    const targets =
      receptionSelectedUsers.length > 0
        ? receptionSelectedUsers
            .filter((u) => u.phoneE164)
            .map((u) => ({ hostName: `${u.nome} (${u.setor})`, hostPhone: u.phoneE164 }))
        : formData.hostPhone.replace(/\D/g, '')
          ? [{ hostName: formData.hostName || 'Responsável', hostPhone: formData.hostPhone }]
          : [];

    if (targets.length === 0) {
      showToast('Selecione ao menos um contato da equipe ou informe o WhatsApp do responsável.');
      return;
    }

    setSendingMsg(true);
    try {
      const uniqueTargets = [];
      const seenPhones = new Set();
      for (const t of targets) {
        const clean = String(t.hostPhone || '').replace(/\D/g, '');
        if (!clean || seenPhones.has(clean)) continue;
        seenPhones.add(clean);
        uniqueTargets.push({ ...t, hostPhone: clean });
      }

      const newLogs = [];
      let lastNote = '';
      let openedCount = 0;

      for (const target of uniqueTargets) {
        const res = await fetch('/api/agenda-ak/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventId: editingId || '',
            hostName: target.hostName,
            hostPhone: target.hostPhone,
            date: formData.date,
            time: formData.startTime,
            message: receptionMessage,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.success) {
          if (json.logEntry) newLogs.push(json.logEntry);
          lastNote = json.providerNote || lastNote;
          if (!json.deliveredDirectly && json.whatsappUrl) {
            setTimeout(() => {
              window.open(json.whatsappUrl, '_blank', 'noopener,noreferrer');
            }, openedCount * 250);
            openedCount += 1;
          }
        }
      }

      if (newLogs.length > 0) {
        setFormData((prev) => ({
          ...prev,
          notificationsLog: [...newLogs, ...(prev.notificationsLog || [])],
        }));
        if (editingId) {
          setEvents((prev) =>
            prev.map((ev) =>
              ev.id === editingId
                ? { ...ev, notificationsLog: [...newLogs, ...(ev.notificationsLog || [])] }
                : ev
            )
          );
        }
      }

      showToast(
        uniqueTargets.length > 1
          ? `Mensagem da Recepção disparada para ${uniqueTargets.length} destinatário(s)!`
          : lastNote || 'Mensagem da Recepção enviada com sucesso!'
      );
    } catch {
      showToast('Falha ao comunicar com o servidor de mensagens.');
    } finally {
      setSendingMsg(false);
    }
  };

  const openReceptionConfigModal = async () => {
    if (!isMaster) return;
    try {
      const res = await fetch('/api/agenda-ak/reception-config', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.config) {
        setReceptionForm((prev) => ({ ...prev, ...json.config }));
      }
    } catch {}
    setReceptionModalOpen(true);
  };

  const handleSaveReceptionConfig = async (e) => {
    e.preventDefault();
    if (!isMaster) return;
    setSavingReception(true);
    try {
      const res = await fetch('/api/agenda-ak/reception-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(receptionForm),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.config) {
        setReceptionSummary({
          receptionPhone: json.config.receptionPhone,
          receptionLabel: json.config.receptionLabel,
          provider: json.config.provider,
          defaultTemplate: json.config.defaultTemplate,
          configured: Boolean(json.config.receptionPhone),
        });
        setReceptionModalOpen(false);
        showToast('Número WhatsApp da Recepção integrado com sucesso!');
      } else {
        showToast(json?.error || 'Erro ao salvar integração.');
      }
    } catch {
      showToast('Erro de rede ao salvar integração da recepção.');
    } finally {
      setSavingReception(false);
    }
  };

  const handleEventDropToSlot = async (targetDateObj, targetHour = null) => {
    setDragOverSlotKey(null);
    const evId = draggingEventId;
    setDraggingEventId(null);
    if (!canEdit || !agendaSettings.allowDragAndDrop || !evId) return;

    const moving = events.find((e) => e.id === evId);
    if (!moving || moving.isRecurringPlenary) return;

    const oldStart = new Date(moving.startDate);
    const oldEnd = new Date(moving.endDate);
    const durationMs = Math.max(30 * 60 * 1000, oldEnd.getTime() - oldStart.getTime());

    const nextStart = new Date(targetDateObj);
    if (targetHour !== null) {
      nextStart.setHours(targetHour, oldStart.getMinutes(), 0, 0);
    } else {
      nextStart.setHours(oldStart.getHours(), oldStart.getMinutes(), 0, 0);
    }
    const nextEnd = new Date(nextStart.getTime() + durationMs);

    const prevSnapshot = events;
    const optimistic = {
      ...moving,
      startDate: nextStart.toISOString(),
      endDate: nextEnd.toISOString(),
      startAt: nextStart.toISOString(),
      endAt: nextEnd.toISOString(),
    };
    setEvents((prev) => prev.map((item) => (item.id === evId ? optimistic : item)));

    try {
      const res = await fetch('/api/agenda-ak', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: evId,
          startDate: nextStart.toISOString(),
          endDate: nextEnd.toISOString(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.event) {
        setEvents((prev) => prev.map((item) => (item.id === evId ? json.event : item)));
        const dd = String(nextStart.getDate()).padStart(2, '0');
        const mm = String(nextStart.getMonth() + 1).padStart(2, '0');
        const hh = String(nextStart.getHours()).padStart(2, '0');
        const min = String(nextStart.getMinutes()).padStart(2, '0');
        showToast(`Compromisso reagendado para ${dd}/${mm} às ${hh}:${min}!`);
      } else {
        setEvents(prevSnapshot);
        showToast(json?.error || 'Não foi possível reagendar o compromisso.');
      }
    } catch {
      setEvents(prevSnapshot);
      showToast('Erro de rede ao reagendar compromisso.');
    }
  };

  const navigateStep = (direction) => {
    const delta = viewMode === 'Mensal' ? 30 * direction : viewMode === 'Diário' ? direction : 7 * direction;
    const next = addDays(selectedDate, delta);
    setSelectedDate(next);
    setMiniMonthDate(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  const visibleColumns =
    viewMode === 'Diário'
      ? [{ label: DAYS_SHORT[(selectedDate.getDay() + 6) % 7] || 'Hoje', date: selectedDate }]
      : weekDays;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(255, 255, 255, 0.92)',
          borderRadius: '28px',
          padding: '22px',
          boxShadow: '0 14px 40px rgba(10, 34, 78, 0.06)',
        }}
      >
        {/* TOP HEADER */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            marginBottom: '16px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-jakarta), sans-serif',
                  fontSize: '1.65rem',
                  fontWeight: 800,
                  letterSpacing: '-0.025em',
                  color: '#0A224E',
                }}
              >
                Agenda do AK
              </h1>
              {canEdit ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    color: '#065F46',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  <UserCheck size={13} /> Edição Liberada
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#EFF6FF',
                    border: '1px solid rgba(0, 82, 204, 0.18)',
                    color: '#0A224E',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  <Eye size={13} /> Somente Visualização
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.83rem', color: '#64748B', fontWeight: 500 }}>
              Plenário CLDF (Ter/Qua/Qui), Comissões, Reuniões Externas e Confirmação via Recepção (Bruna)
            </p>
          </div>

          {/* Segmented View Toggle */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px',
              borderRadius: '999px',
              background: '#EFF6FF',
              border: '1px solid rgba(0, 82, 204, 0.12)',
            }}
          >
            {['Diário', 'Semanal', 'Mensal'].map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 16px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: active ? '#0A224E' : 'transparent',
                    color: active ? '#FFFFFF' : '#475569',
                    boxShadow: active ? '0 4px 12px rgba(10, 34, 78, 0.18)' : 'none',
                  }}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          {/* Right KPIs + Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginRight: '4px' }}>
              <div>
                <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 600 }}>No Dia</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0A224E', fontVariantNumeric: 'tabular-nums' }}>
                  {todayCount} <span style={{ fontSize: '0.74rem', color: '#0052CC', fontWeight: 600 }}>agendas</span>
                </div>
              </div>
              <div style={{ width: '1px', height: '24px', background: 'rgba(10, 34, 78, 0.10)' }} />
              <div>
                <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 600 }}>Prioritárias</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#DC2626', fontVariantNumeric: 'tabular-nums' }}>
                  {urgentCount} <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>itens</span>
                </div>
              </div>
            </div>

            {isMaster && (
              <button
                type="button"
                onClick={openReceptionConfigModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  border: '1px solid rgba(0, 82, 204, 0.22)',
                  borderRadius: '999px',
                  padding: '9px 14px',
                  background: '#EFF6FF',
                  color: '#0A224E',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Settings2 size={15} color="#0052CC" />
                WhatsApp Recepção
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={() => openNewSlotModal(selectedDate, '10:00')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '10px 18px',
                  background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
                  color: '#FFFFFF',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 8px 20px rgba(0, 82, 204, 0.24)',
                }}
              >
                <Plus size={16} />
                Novo Compromisso
              </button>
            )}
          </div>
        </div>

        {/* COLOR STATUS LEGEND */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '10px 14px',
            borderRadius: '16px',
            background: '#F8FAFC',
            border: '1px solid rgba(10, 34, 78, 0.06)',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            {Object.values(STATUS_META).map((st) => (
              <span
                key={st.key}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  color: '#334155',
                }}
              >
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    background: st.dot,
                    boxShadow: st.key === 'PLENARIO' ? '0 0 0 2px #FFD600' : 'none',
                  }}
                />
                {st.label}
              </span>
            ))}
          </div>
          {canEdit && (
            <span style={{ fontSize: '0.72rem', color: '#0052CC', fontWeight: 600 }}>
              Clique em qualquer horário em branco para agendar
            </span>
          )}
        </div>

        {feedback && (
          <div
            style={{
              marginBottom: '14px',
              padding: '10px 14px',
              borderRadius: '14px',
              background: '#EFF6FF',
              border: '1px solid rgba(0, 82, 204, 0.22)',
              color: '#0A224E',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            {feedback}
          </div>
        )}

        {/* TWO-COLUMN SPATIAL LAYOUT */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(260px, 286px) minmax(0, 1fr)',
            gap: '18px',
            alignItems: 'start',
          }}
        >
          {/* LEFT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Mini-Calendário Mensal (#0A224E + #FFD600) */}
            <div
              style={{
                background: 'linear-gradient(160deg, #0A224E 0%, #10326E 100%)',
                borderRadius: '24px',
                padding: '18px',
                color: '#FFFFFF',
                boxShadow: '0 14px 28px rgba(10, 34, 78, 0.18)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>
                  {MONTH_NAMES[miniMonthDate.getMonth()]} {miniMonthDate.getFullYear()}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    aria-label="Mês anterior"
                    onClick={() => setMiniMonthDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.2)',
                      background: 'rgba(255,255,255,0.10)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Próximo mês"
                    onClick={() => setMiniMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.2)',
                      background: 'rgba(255,255,255,0.10)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: '4px',
                  textAlign: 'center',
                  fontSize: '0.68rem',
                  color: 'rgba(255,255,255,0.65)',
                  fontWeight: 600,
                  marginBottom: '6px',
                }}
              >
                {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div
                onMouseLeave={() => setHoveredMiniDateKey(null)}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center' }}
              >
                {miniCalendarDays.map((cellDate, idx) => {
                  if (!cellDate) return <div key={`empty-${idx}`} style={{ height: '28px' }} />;
                  const dateKey = formatDateKey(cellDate);
                  const isSelected = isSameDay(cellDate, selectedDate);
                  const isToday = isSameDay(cellDate, new Date());
                  const isHoveredMini = hoveredMiniDateKey === dateKey;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onMouseEnter={() => setHoveredMiniDateKey(dateKey)}
                      onFocus={() => setHoveredMiniDateKey(dateKey)}
                      onBlur={() => setHoveredMiniDateKey(null)}
                      onClick={() => setSelectedDate(cellDate)}
                      style={{
                        position: 'relative',
                        height: '28px',
                        width: '28px',
                        margin: '0 auto',
                        borderRadius: '999px',
                        border: isToday && !isSelected ? '1px solid rgba(255, 214, 0, 0.7)' : 'none',
                        background: isSelected ? '#FFD600' : 'transparent',
                        color: isSelected ? '#0A224E' : '#FFFFFF',
                        fontWeight: isSelected || isHoveredMini ? 800 : 500,
                        fontSize: '0.74rem',
                        fontVariantNumeric: 'tabular-nums',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'color 0.16s ease, transform 0.16s ease',
                        transform: isHoveredMini && !isSelected ? 'scale(1.08)' : 'scale(1)',
                      }}
                    >
                      {isHoveredMini && !isSelected && (
                        <motion.span
                          layoutId="akMiniCalHoverMask"
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: '999px',
                            background: 'rgba(255, 255, 255, 0.22)',
                            boxShadow: 'inset 0 0 0 1px rgba(255, 214, 0, 0.55), 0 4px 12px rgba(0, 0, 0, 0.22)',
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1 }}>{cellDate.getDate()}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card Canal da Recepção */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '24px',
                padding: '15px 17px',
                border: '1px solid rgba(10, 34, 78, 0.08)',
                boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0A224E' }}>Recepção & Confirmação</span>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: receptionSummary.configured ? '#ECFDF5' : '#FEF2F2',
                    color: receptionSummary.configured ? '#065F46' : '#991B1B',
                  }}
                >
                  {receptionSummary.configured ? 'Ativo' : 'Pendente'}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.4 }}>
                <div>
                  <strong>Responsável:</strong> Bruna (Recepção)
                </div>
                <div style={{ marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                  <strong>Canal:</strong> {receptionSummary.receptionPhone || 'Não integrado'}
                </div>
              </div>
            </div>

            {/* Card Agenda do Deputado */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '24px',
                padding: '16px 18px',
                border: '1px solid rgba(10, 34, 78, 0.08)',
                boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0A224E' }}>Agenda do Deputado</span>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0052CC', background: '#EFF6FF', padding: '3px 9px', borderRadius: '999px' }}>
                  CLDF
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {deputyChecklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      canEdit &&
                      setDeputyChecklist((prev) =>
                        prev.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i))
                      )
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '9px',
                      border: 'none',
                      background: 'transparent',
                      padding: '4px 0',
                      textAlign: 'left',
                      cursor: canEdit ? 'pointer' : 'default',
                    }}
                  >
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        minWidth: '18px',
                        borderRadius: '999px',
                        marginTop: '1px',
                        border: item.done ? 'none' : '1.5px solid #CBD5E1',
                        background: item.done ? '#0052CC' : '#FFFFFF',
                        color: '#FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {item.done && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span
                      style={{
                        fontSize: '0.78rem',
                        lineHeight: 1.35,
                        color: item.done ? '#94A3B8' : '#1E293B',
                        textDecoration: item.done ? 'line-through' : 'none',
                        fontWeight: 500,
                      }}
                    >
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Card Agenda da Equipe / RAs */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '24px',
                padding: '16px 18px',
                border: '1px solid rgba(10, 34, 78, 0.08)',
                boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0A224E' }}>Agenda da Equipe / RAs</span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setAddingTeamTask((v) => !v)}
                    style={{
                      border: 'none',
                      background: '#EFF6FF',
                      color: '#0052CC',
                      borderRadius: '999px',
                      padding: '4px 10px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    + Adicionar
                  </button>
                )}
              </div>

              {addingTeamTask && canEdit && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTeamTask.trim()) return;
                    setTeamChecklist((prev) => [...prev, { id: `tc-${Date.now()}`, label: newTeamTask.trim(), done: false }]);
                    setNewTeamTask('');
                    setAddingTeamTask(false);
                  }}
                  style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}
                >
                  <input
                    type="text"
                    value={newTeamTask}
                    onChange={(e) => setNewTeamTask(e.target.value)}
                    placeholder="Nova tarefa de equipe..."
                    style={{
                      flex: 1,
                      fontSize: '0.76rem',
                      padding: '7px 10px',
                      borderRadius: '12px',
                      border: '1px solid rgba(0, 82, 204, 0.25)',
                      outline: 'none',
                      color: '#0A224E',
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      border: 'none',
                      borderRadius: '12px',
                      padding: '0 10px',
                      background: '#0052CC',
                      color: '#FFFFFF',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    OK
                  </button>
                </form>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {teamChecklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      canEdit &&
                      setTeamChecklist((prev) =>
                        prev.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i))
                      )
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '9px',
                      border: 'none',
                      background: 'transparent',
                      padding: '4px 0',
                      textAlign: 'left',
                      cursor: canEdit ? 'pointer' : 'default',
                    }}
                  >
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        minWidth: '18px',
                        borderRadius: '999px',
                        marginTop: '1px',
                        border: item.done ? 'none' : '1.5px solid #CBD5E1',
                        background: item.done ? '#0A224E' : '#FFFFFF',
                        color: '#FFD600',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {item.done && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span
                      style={{
                        fontSize: '0.78rem',
                        lineHeight: 1.35,
                        color: item.done ? '#94A3B8' : '#1E293B',
                        textDecoration: item.done ? 'line-through' : 'none',
                        fontWeight: 500,
                      }}
                    >
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT AREA: GRID */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '26px',
              border: '1px solid rgba(10, 34, 78, 0.08)',
              boxShadow: '0 10px 30px rgba(10, 34, 78, 0.05)',
              overflow: 'hidden',
            }}
          >
            {/* Grid Top Bar */}
            <div
              className="ak-agenda-topbar"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 20px',
                background: 'linear-gradient(90deg, #EFF6FF 0%, #F8FAFC 100%)',
                borderBottom: '1px solid rgba(10, 34, 78, 0.07)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CalendarIcon size={16} color="#0052CC" />
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0A224E' }}>
                  {viewMode === 'Diário'
                    ? selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
                    : viewMode === 'Mensal'
                      ? `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`
                      : weekRangeLabel}
                </span>
                {loading && <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Carregando...</span>}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {calendars.length > 0 && (
                  <select
                    aria-label="Filtrar agenda"
                    value={calendarFilter}
                    onChange={(e) => setCalendarFilter(e.target.value)}
                    style={{
                      border: '1px solid rgba(0, 82, 204, 0.18)',
                      background: '#FFFFFF',
                      color: '#0A224E',
                      borderRadius: '999px',
                      padding: '5px 12px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all">Todas as agendas</option>
                    {calendars.map((cal) => (
                      <option key={cal.id} value={cal.id}>
                        {cal.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  title="Imprimir ou Compartilhar Agenda"
                  aria-label="Imprimir ou Compartilhar Agenda"
                  onClick={() => setPrintModalOpen(true)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '999px',
                    border: '1px solid rgba(10, 34, 78, 0.14)',
                    background: '#FFFFFF',
                    color: '#0A224E',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Printer size={15} />
                </button>

                <button
                  type="button"
                  title="Configurações da Agenda"
                  aria-label="Configurações da Agenda"
                  onClick={() => setSettingsModalOpen(true)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '999px',
                    border: agendaSettings.dailyNotifyEnabled
                      ? '1.5px solid #0052CC'
                      : '1px solid rgba(10, 34, 78, 0.14)',
                    background: agendaSettings.dailyNotifyEnabled ? '#EFF6FF' : '#FFFFFF',
                    color: agendaSettings.dailyNotifyEnabled ? '#0052CC' : '#0A224E',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Settings size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setSelectedDate(now);
                    setMiniMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                  }}
                  style={{
                    border: '1px solid rgba(0, 82, 204, 0.18)',
                    background: '#FFFFFF',
                    color: '#0A224E',
                    borderRadius: '999px',
                    padding: '5px 12px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  aria-label="Período anterior"
                  onClick={() => navigateStep(-1)}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '999px',
                    border: '1px solid rgba(10, 34, 78, 0.1)',
                    background: '#FFFFFF',
                    color: '#0A224E',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Próximo período"
                  onClick={() => navigateStep(1)}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '999px',
                    border: '1px solid rgba(10, 34, 78, 0.1)',
                    background: '#FFFFFF',
                    color: '#0A224E',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ChevronRight size={14} />
                </button>

                {/* Menu de Ações Rápidas (⋮) */}
                <div ref={moreMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    title="Mais opções"
                    aria-label="Mais opções"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '999px',
                      border: '1px solid rgba(10, 34, 78, 0.14)',
                      background: moreMenuOpen ? '#EFF6FF' : '#FFFFFF',
                      color: '#0A224E',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      position: 'relative',
                    }}
                  >
                    <MoreVertical size={15} />
                    {googleStatus?.connected && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                          width: '7px',
                          height: '7px',
                          borderRadius: '999px',
                          background: '#16A34A',
                          border: '1.5px solid #FFFFFF',
                        }}
                      />
                    )}
                  </button>

                  <AnimatePresence>
                    {moreMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: '38px',
                          minWidth: '240px',
                          background: '#FFFFFF',
                          borderRadius: '16px',
                          border: '1px solid rgba(10, 34, 78, 0.12)',
                          boxShadow: '0 16px 38px rgba(10, 34, 78, 0.18)',
                          padding: '6px',
                          zIndex: 60,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setGoogleModalOpen(true);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            border: 'none',
                            background: 'transparent',
                            color: '#0A224E',
                            padding: '10px 12px',
                            borderRadius: '12px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                              <rect x="3" y="4" width="18" height="17" rx="3" fill="#FFF" stroke="#CBD5E1" strokeWidth="1.2" />
                              <path d="M3 7C3 5.343 4.343 4 6 4H18C19.657 4 21 5.343 21 7V9H3V7Z" fill="#4285F4" />
                              <rect x="6" y="12" width="4" height="3" rx="0.6" fill="#34A853" />
                              <rect x="11" y="12" width="4" height="3" rx="0.6" fill="#FBBC05" />
                              <rect x="16" y="12" width="2.5" height="3" rx="0.6" fill="#EA4335" />
                            </svg>
                            Integrar com Google
                          </span>
                          {googleStatus?.connected && (
                            <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: '#16A34A' }} />
                          )}
                        </button>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setBulkDeleteModalOpen(true);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              border: 'none',
                              background: 'transparent',
                              color: '#DC2626',
                              padding: '10px 12px',
                              borderRadius: '12px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            <Trash2 size={15} color="#DC2626" />
                            Excluir eventos por período
                          </button>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {viewMode === 'Mensal' ? (
              <div style={{ padding: '16px' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    gap: '8px',
                    marginBottom: '8px',
                    textAlign: 'center',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#64748B',
                  }}
                >
                  {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px' }}>
                  {monthGridDays.map((cellDate, idx) => {
                    if (!cellDate) return <div key={`m-empty-${idx}`} style={{ minHeight: '92px' }} />;
                    const dayEvents = displayEvents.filter((ev) => isSameDay(new Date(ev.startDate), cellDate));
                    const active = isSameDay(cellDate, selectedDate);
                    const monthSlotKey = `m-${formatDateKey(cellDate)}`;
                    const isMonthDragOver = dragOverSlotKey === monthSlotKey;
                    return (
                      <div
                        key={formatDateKey(cellDate)}
                        onDragOver={(e) => {
                          if (canEdit && agendaSettings.allowDragAndDrop && draggingEventId) {
                            e.preventDefault();
                            if (dragOverSlotKey !== monthSlotKey) setDragOverSlotKey(monthSlotKey);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverSlotKey === monthSlotKey) setDragOverSlotKey(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleEventDropToSlot(cellDate, null);
                        }}
                        onClick={() => {
                          setSelectedDate(cellDate);
                          if (canEdit) openNewSlotModal(cellDate, '10:00');
                        }}
                        style={{
                          minHeight: '96px',
                          padding: '8px',
                          borderRadius: '16px',
                          background: isMonthDragOver
                            ? 'rgba(0, 82, 204, 0.14)'
                            : active
                              ? '#EFF6FF'
                              : '#F8FAFC',
                          border: isMonthDragOver
                            ? '1.5px dashed #0052CC'
                            : active
                              ? '1.5px solid #0052CC'
                              : '1px solid rgba(10, 34, 78, 0.06)',
                          cursor: canEdit ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0A224E' }}>{cellDate.getDate()}</span>
                          {canEdit && <Plus size={12} color="#94A3B8" />}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {dayEvents.slice(0, 3).map((ev) => {
                            const st = STATUS_META[ev.status] || STATUS_META.EVENTO;
                            const canDrag =
                              canEdit && agendaSettings.allowDragAndDrop && !ev.isRecurringPlenary;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                draggable={canDrag}
                                onDragStart={(e) => {
                                  if (!canDrag) return;
                                  e.stopPropagation();
                                  setDraggingEventId(ev.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                }}
                                onDragEnd={() => {
                                  setDraggingEventId(null);
                                  setDragOverSlotKey(null);
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEventModal(ev);
                                }}
                                style={{
                                  border: 'none',
                                  borderRadius: '8px',
                                  padding: '4px 6px',
                                  background: st.bg,
                                  color: st.color,
                                  fontSize: '0.67rem',
                                  fontWeight: 700,
                                  textAlign: 'left',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  cursor: canDrag ? 'grab' : 'pointer',
                                  opacity: draggingEventId === ev.id ? 0.55 : 1,
                                }}
                              >
                                {ev.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* WEEKLY / DAILY CLICKABLE GRID */
              <div style={{ overflowX: 'auto' }}>
                <div style={{ minWidth: viewMode === 'Diário' ? '480px' : '740px' }}>
                  {/* Day Headers */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `72px repeat(${visibleColumns.length}, minmax(0, 1fr))`,
                      borderBottom: '1px solid rgba(10, 34, 78, 0.07)',
                      background: '#FFFFFF',
                    }}
                  >
                    <div style={{ padding: '12px 10px', fontSize: '0.68rem', fontWeight: 700, color: '#94A3B8', textAlign: 'center' }}>
                      BRT
                    </div>
                    {visibleColumns.map((col) => {
                      const active = isSameDay(col.date, selectedDate);
                      return (
                        <button
                          key={formatDateKey(col.date)}
                          type="button"
                          onClick={() => setSelectedDate(col.date)}
                          style={{
                            border: 'none',
                            background: active ? '#EFF6FF' : 'transparent',
                            padding: '10px 8px',
                            cursor: 'pointer',
                            textAlign: 'center',
                            borderLeft: '1px solid rgba(10, 34, 78, 0.05)',
                          }}
                        >
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '28px',
                              height: '28px',
                              borderRadius: '999px',
                              background: active ? '#FFD600' : 'transparent',
                              color: '#0A224E',
                              fontSize: '0.88rem',
                              fontWeight: 800,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {String(col.date.getDate()).padStart(2, '0')}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>{col.label}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Hourly Rows */}
                  <div>
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: `72px repeat(${visibleColumns.length}, minmax(0, 1fr))`,
                          minHeight: '76px',
                          borderBottom: '1px solid rgba(10, 34, 78, 0.05)',
                        }}
                      >
                        <div
                          style={{
                            padding: '10px 8px',
                            fontSize: '0.72rem',
                            color: '#94A3B8',
                            fontWeight: 600,
                            textAlign: 'center',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {String(hour).padStart(2, '0')}:00
                        </div>

                        {visibleColumns.map((col) => {
                          const slotKey = `${formatDateKey(col.date)}-${hour}`;
                          const cellEvents = displayEvents.filter((ev) => {
                            const start = new Date(ev.startDate);
                            return isSameDay(start, col.date) && start.getHours() === hour;
                          });
                          const isHovered = hoveredSlotKey === slotKey && canEdit;
                          const isDragOver = dragOverSlotKey === slotKey;

                          return (
                            <div
                              key={slotKey}
                              className="ak-agenda-day-cell"
                              onMouseEnter={() => canEdit && setHoveredSlotKey(slotKey)}
                              onMouseLeave={() => setHoveredSlotKey(null)}
                              onDragOver={(e) => {
                                if (canEdit && agendaSettings.allowDragAndDrop && draggingEventId) {
                                  e.preventDefault();
                                  if (dragOverSlotKey !== slotKey) setDragOverSlotKey(slotKey);
                                }
                              }}
                              onDragLeave={() => {
                                if (dragOverSlotKey === slotKey) setDragOverSlotKey(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                handleEventDropToSlot(col.date, hour);
                              }}
                              onClick={() => {
                                if (canEdit) {
                                  openNewSlotModal(col.date, `${String(hour).padStart(2, '0')}:00`);
                                }
                              }}
                              style={{
                                borderLeft: '1px solid rgba(10, 34, 78, 0.05)',
                                padding: '6px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                position: 'relative',
                                background: isDragOver
                                  ? 'rgba(0, 82, 204, 0.14)'
                                  : isHovered && cellEvents.length === 0
                                    ? 'rgba(0, 82, 204, 0.04)'
                                    : 'transparent',
                                outline: isDragOver ? '1.5px dashed #0052CC' : 'none',
                                cursor: canEdit ? 'pointer' : 'default',
                                transition: 'background 0.15s ease',
                              }}
                            >
                              {cellEvents.length === 0 && isHovered && (
                                <div
                                  style={{
                                    margin: 'auto',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    background: '#EFF6FF',
                                    border: '1px dashed rgba(0, 82, 204, 0.35)',
                                    color: '#0052CC',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  <Plus size={12} /> Agendar {String(hour).padStart(2, '0')}h
                                </div>
                              )}

                              {cellEvents.map((ev) => {
                                const st = STATUS_META[ev.status] || STATUS_META.EVENTO;
                                const canDrag =
                                  canEdit && agendaSettings.allowDragAndDrop && !ev.isRecurringPlenary;
                                return (
                                  <motion.button
                                    key={ev.id}
                                    type="button"
                                    draggable={canDrag}
                                    onDragStart={(e) => {
                                      if (!canDrag) return;
                                      e.stopPropagation();
                                      setDraggingEventId(ev.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragEnd={() => {
                                      setDraggingEventId(null);
                                      setDragOverSlotKey(null);
                                    }}
                                    className="ak-agenda-event-card"
                                    whileHover={{ y: -2, scale: 1.01 }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEventModal(ev);
                                    }}
                                    style={{
                                      border: st.border,
                                      borderRadius: '16px',
                                      padding: '9px 10px',
                                      background: st.bg,
                                      color: st.color,
                                      boxShadow: st.shadow,
                                      textAlign: 'left',
                                      cursor: canDrag ? 'grab' : 'pointer',
                                      opacity: draggingEventId === ev.id ? 0.55 : 1,
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '4px',
                                    }}
                                  >
                                    <div style={{ fontSize: '0.76rem', fontWeight: 800, lineHeight: 1.2 }}>
                                      {ev.title}
                                    </div>
                                    {ev.status === 'COMISSAO' && ev.commission && (
                                      <div style={{ fontSize: '0.64rem', fontWeight: 700, color: st.subColor }}>
                                        {ev.commission}
                                      </div>
                                    )}
                                    <div style={{ fontSize: '0.67rem', fontWeight: 600, color: st.subColor, fontVariantNumeric: 'tabular-nums' }}>
                                      {formatHourRange(ev.startDate, ev.endDate)}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px', gap: '4px' }}>
                                      <span
                                        style={{
                                          fontSize: '0.61rem',
                                          fontWeight: 800,
                                          padding: '2px 7px',
                                          borderRadius: '999px',
                                          background: st.badgeBg,
                                          color: st.badgeColor,
                                        }}
                                      >
                                        {st.label}
                                      </span>
                                      {ev.hostName && (
                                        <span
                                          style={{
                                            fontSize: '0.61rem',
                                            color: st.subColor,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                            maxWidth: '90px',
                                          }}
                                        >
                                          {ev.hostName}
                                        </span>
                                      )}
                                    </div>
                                  </motion.button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL DE EDIÇÃO / CRIAÇÃO + SUBABA RECEPÇÃO (APPOINTMENTS) */}
      <CenteredModalPortal open={Boolean(editorOpen && canEdit)} onClose={() => setEditorOpen(false)}>
        <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '680px',
                maxHeight: '92vh',
                overflowY: 'auto',
                background: 'rgba(255, 255, 255, 0.98)',
                borderRadius: '28px',
                padding: '24px',
                border: '1px solid #FFFFFF',
                boxShadow: '0 24px 64px rgba(10, 34, 78, 0.24)',
              }}
            >
              {/* Modal Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 800, color: '#0A224E' }}>
                    {editingId ? 'Editar Compromisso — Agenda do AK' : '+ Novo Compromisso — Agenda do AK'}
                  </h3>
                  <div style={{ fontSize: '0.76rem', color: '#64748B', marginTop: '2px' }}>
                    {formatDateBr(formData.date)} • {formData.startTime} às {formData.endTime}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  style={{
                    border: 'none',
                    background: '#F1F5F9',
                    color: '#475569',
                    width: '34px',
                    height: '34px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Subabas: Detalhes | Recepção & Mensagem */}
              <div
                style={{
                  display: 'inline-flex',
                  gap: '6px',
                  padding: '4px',
                  borderRadius: '999px',
                  background: '#EFF6FF',
                  marginBottom: '18px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setEditorTab('details')}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 16px',
                    fontSize: '0.79rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: editorTab === 'details' ? '#0A224E' : 'transparent',
                    color: editorTab === 'details' ? '#FFFFFF' : '#475569',
                  }}
                >
                  1. Detalhes da Agenda
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, formData));
                    setEditorTab('reception');
                  }}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 16px',
                    fontSize: '0.79rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: editorTab === 'reception' ? '#0052CC' : 'transparent',
                    color: editorTab === 'reception' ? '#FFFFFF' : '#475569',
                  }}
                >
                  <MessageCircle size={14} />
                  2. Recepção &amp; Mensagem (Bruna)
                </button>
              </div>

              {editorTab === 'details' ? (
                <form onSubmit={handleSaveEvent} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                      Título do Compromisso
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Ex: Reunião com Lideranças / Sessão Plenário CLDF"
                      style={{
                        width: '100%',
                        padding: '10px 13px',
                        borderRadius: '14px',
                        border: '1px solid rgba(10, 34, 78, 0.16)',
                        fontSize: '0.84rem',
                        color: '#0A224E',
                      }}
                    />
                  </div>

                  {calendars.length > 0 && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        Agenda
                      </label>
                      <select
                        value={formData.calendarId}
                        onChange={(e) => setFormData((p) => ({ ...p, calendarId: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '14px',
                          border: '1px solid rgba(10, 34, 78, 0.16)',
                          background: '#FFFFFF',
                          fontSize: '0.83rem',
                          fontWeight: 600,
                          color: '#0A224E',
                        }}
                      >
                        {calendars.map((cal) => (
                          <option key={cal.id} value={cal.id}>
                            {cal.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Seletor visual de Status com cores */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '6px' }}>
                      Status / Classificação (define a cor do card)
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                      {Object.values(STATUS_META).map((st) => {
                        const selected = formData.status === st.key;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() => setFormData((p) => ({ ...p, status: st.key }))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '7px 12px',
                              borderRadius: '999px',
                              cursor: 'pointer',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              background: selected ? st.bg : '#F8FAFC',
                              color: selected ? st.color : '#334155',
                              border: selected ? '1.5px solid transparent' : '1px solid rgba(10, 34, 78, 0.14)',
                              boxShadow: selected ? st.shadow : 'none',
                            }}
                          >
                            <span
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '999px',
                                background: selected ? (st.color === '#FFFFFF' ? '#FFFFFF' : '#0A224E') : st.dot,
                              }}
                            />
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Campo Comissão CLDF (visível quando status === COMISSAO) */}
                  {formData.status === 'COMISSAO' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0052CC', marginBottom: '5px' }}>
                        Comissão da CLDF em que o Deputado estará
                      </label>
                      <select
                        value={formData.commission}
                        onChange={(e) => setFormData((p) => ({ ...p, commission: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '14px',
                          border: '1.5px solid rgba(0, 82, 204, 0.35)',
                          background: '#EFF6FF',
                          fontSize: '0.83rem',
                          fontWeight: 600,
                          color: '#0A224E',
                        }}
                      >
                        {CLDF_COMMISSIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        Data
                      </label>
                      <input
                        required
                        type="date"
                        value={formData.date}
                        onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.84rem', color: '#0A224E' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        Início
                      </label>
                      <input
                        required
                        type="time"
                        value={formData.startTime}
                        onChange={(e) => setFormData((p) => ({ ...p, startTime: e.target.value }))}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.84rem', color: '#0A224E' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        Fim
                      </label>
                      <input
                        required
                        type="time"
                        value={formData.endTime}
                        onChange={(e) => setFormData((p) => ({ ...p, endTime: e.target.value }))}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.84rem', color: '#0A224E' }}
                      />
                    </div>
                  </div>

                  {/* AGENDA CONTINUADA (VÁRIOS DIAS EM SEQUÊNCIA / SEMANA / MÊS / ANO) */}
                  {!editingId && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '16px',
                        background: formData.recurrenceEnabled ? '#EFF6FF' : '#F8FAFC',
                        border: formData.recurrenceEnabled
                          ? '1.5px solid rgba(0, 82, 204, 0.35)'
                          : '1px solid rgba(10, 34, 78, 0.10)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          cursor: 'pointer',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700, color: '#0A224E' }}>
                          <Repeat size={15} color="#0052CC" />
                          Agenda Continuada (vários dias em sequência / semana / mês / ano)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(formData.recurrenceEnabled)}
                          onChange={(e) =>
                            setFormData((p) => ({ ...p, recurrenceEnabled: e.target.checked }))
                          }
                          style={{ width: '17px', height: '17px', accentColor: '#0052CC', cursor: 'pointer' }}
                        />
                      </label>

                      {formData.recurrenceEnabled && (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                            <div>
                              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                                Frequência
                              </label>
                              <select
                                value={formData.recurrenceType}
                                onChange={(e) =>
                                  setFormData((p) => ({ ...p, recurrenceType: e.target.value }))
                                }
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  borderRadius: '11px',
                                  border: '1px solid rgba(10, 34, 78, 0.18)',
                                  background: '#FFFFFF',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  color: '#0A224E',
                                }}
                              >
                                <option value="DIAS_SEQUENCIA">Dias em sequência (todos os dias)</option>
                                <option value="DIAS_UTEIS">Dias úteis em sequência (Seg a Sex)</option>
                                <option value="SEMANAL">Semanal (escolher dias da semana)</option>
                                <option value="MENSAL">Mensal (mesmo dia todo mês)</option>
                                <option value="ANUAL">Anual (mesma data todo ano)</option>
                              </select>
                            </div>

                            <div>
                              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                                Duração
                              </label>
                              <select
                                value={formData.recurrenceEndMode}
                                onChange={(e) =>
                                  setFormData((p) => ({ ...p, recurrenceEndMode: e.target.value }))
                                }
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  borderRadius: '11px',
                                  border: '1px solid rgba(10, 34, 78, 0.18)',
                                  background: '#FFFFFF',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  color: '#0A224E',
                                }}
                              >
                                <option value="UNTIL_DATE">Até uma data final</option>
                                <option value="COUNT">Por quantidade de dias/vezes</option>
                              </select>
                            </div>
                          </div>

                          {formData.recurrenceType === 'SEMANAL' && (
                            <div>
                              <div style={{ fontSize: '0.71rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                                Dias da semana
                              </div>
                              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                {[
                                  { d: 1, l: 'Seg' },
                                  { d: 2, l: 'Ter' },
                                  { d: 3, l: 'Qua' },
                                  { d: 4, l: 'Qui' },
                                  { d: 5, l: 'Sex' },
                                  { d: 6, l: 'Sáb' },
                                  { d: 0, l: 'Dom' },
                                ].map((wk) => {
                                  const on = (formData.recurrenceWeekdays || []).includes(wk.d);
                                  return (
                                    <button
                                      key={wk.d}
                                      type="button"
                                      onClick={() =>
                                        setFormData((p) => {
                                          const curr = p.recurrenceWeekdays || [];
                                          const next = curr.includes(wk.d)
                                            ? curr.length > 1
                                              ? curr.filter((x) => x !== wk.d)
                                              : curr
                                            : [...curr, wk.d];
                                          return { ...p, recurrenceWeekdays: next };
                                        })
                                      }
                                      style={{
                                        border: on ? '1.5px solid #0052CC' : '1px solid rgba(10, 34, 78, 0.16)',
                                        background: on ? '#0052CC' : '#FFFFFF',
                                        color: on ? '#FFFFFF' : '#0A224E',
                                        borderRadius: '999px',
                                        padding: '4px 10px',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {wk.l}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {formData.recurrenceEndMode === 'UNTIL_DATE' ? (
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                              <div style={{ flex: 1, minWidth: '150px' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                                  Repetir até a data
                                </label>
                                <input
                                  type="date"
                                  required
                                  min={formData.date}
                                  value={formData.recurrenceEndDate}
                                  onChange={(e) =>
                                    setFormData((p) => ({ ...p, recurrenceEndDate: e.target.value }))
                                  }
                                  style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: '11px',
                                    border: '1px solid rgba(10, 34, 78, 0.18)',
                                    background: '#FFFFFF',
                                    fontSize: '0.8rem',
                                    color: '#0A224E',
                                  }}
                                />
                              </div>

                              {[
                                {
                                  label: 'Semana (+6d)',
                                  fn: () => {
                                    const b = new Date(`${formData.date}T12:00:00`);
                                    return formatDateKey(addDays(b, 6));
                                  },
                                },
                                {
                                  label: 'Fim do mês',
                                  fn: () => {
                                    const b = new Date(`${formData.date}T12:00:00`);
                                    return formatDateKey(new Date(b.getFullYear(), b.getMonth() + 1, 0));
                                  },
                                },
                                {
                                  label: 'Fim do ano',
                                  fn: () => {
                                    const b = new Date(`${formData.date}T12:00:00`);
                                    return `${b.getFullYear()}-12-31`;
                                  },
                                },
                              ].map((shortcut) => (
                                <button
                                  key={shortcut.label}
                                  type="button"
                                  onClick={() =>
                                    setFormData((p) => ({ ...p, recurrenceEndDate: shortcut.fn() }))
                                  }
                                  style={{
                                    border: '1px solid rgba(0, 82, 204, 0.25)',
                                    background: '#FFFFFF',
                                    color: '#0052CC',
                                    borderRadius: '999px',
                                    padding: '6px 10px',
                                    fontSize: '0.71rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {shortcut.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div>
                              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                                Quantidade de ocorrências (máx. 120)
                              </label>
                              <input
                                type="number"
                                min={2}
                                max={120}
                                value={formData.recurrenceCount}
                                onChange={(e) =>
                                  setFormData((p) => ({
                                    ...p,
                                    recurrenceCount: Math.min(120, Math.max(2, Number(e.target.value) || 2)),
                                  }))
                                }
                                style={{
                                  width: '140px',
                                  padding: '8px 10px',
                                  borderRadius: '11px',
                                  border: '1px solid rgba(10, 34, 78, 0.18)',
                                  background: '#FFFFFF',
                                  fontSize: '0.82rem',
                                  fontWeight: 700,
                                  color: '#0A224E',
                                }}
                              />
                            </div>
                          )}

                          <div style={{ fontSize: '0.72rem', color: '#1E3A8A', fontWeight: 600 }}>
                            Horário mantido em todas as datas: <strong>{formData.startTime} às {formData.endTime}</strong>
                            {formData.recurrenceEndMode === 'UNTIL_DATE' && formData.recurrenceEndDate
                              ? ` • De ${formatDateBr(formData.date)} até ${formatDateBr(formData.recurrenceEndDate)}`
                              : ` • ${formData.recurrenceCount} repetições a partir de ${formatDateBr(formData.date)}`}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Responsável por receber o deputado */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        Responsável por Receber o Deputado
                      </label>
                      <input
                        type="text"
                        value={formData.hostName}
                        onChange={(e) => setFormData((p) => ({ ...p, hostName: e.target.value }))}
                        placeholder="Ex: Maria (Presidente da Associação)"
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                        WhatsApp do Responsável (com DDD)
                      </label>
                      <input
                        type="text"
                        value={formData.hostPhone}
                        onChange={(e) => setFormData((p) => ({ ...p, hostPhone: e.target.value }))}
                        placeholder="Ex: 61999998888"
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                      Local / RA do Distrito Federal
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Ex: Câmara Legislativa do DF / Ceilândia / Taguatinga"
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                      Pauta / Observações
                    </label>
                    <textarea
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                      placeholder="Assuntos a tratar, lideranças presentes, orientações de protocolo..."
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '14px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E', resize: 'vertical' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                    {editingId ? (
                      <button
                        type="button"
                        onClick={handleDeleteEvent}
                        disabled={saving}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          border: '1px solid rgba(220, 38, 38, 0.28)',
                          background: '#FEF2F2',
                          color: '#DC2626',
                          borderRadius: '999px',
                          padding: '9px 15px',
                          fontSize: '0.79rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={14} /> Excluir
                      </button>
                    ) : (
                      <div />
                    )}

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setEditorOpen(false)}
                        style={{
                          border: '1px solid rgba(10, 34, 78, 0.14)',
                          background: '#FFFFFF',
                          color: '#475569',
                          borderRadius: '999px',
                          padding: '10px 18px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        style={{
                          border: 'none',
                          background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
                          color: '#FFFFFF',
                          borderRadius: '999px',
                          padding: '10px 20px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {saving ? 'Salvando...' : 'Salvar Compromisso'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                /* SUBABA 2: CONFIRMAÇÃO & MENSAGEM DA RECEPÇÃO (ESTILO APPOINTMENTS) */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Seletor rápido de data e pílulas de horário */}
                  <div
                    style={{
                      background: '#F8FAFC',
                      borderRadius: '20px',
                      padding: '16px',
                      border: '1px solid rgba(10, 34, 78, 0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0A224E' }}>
                        Confirmação de Horário — {formatDateBr(formData.date)}
                      </span>
                      <input
                        type="date"
                        value={formData.date}
                        onChange={(e) => {
                          const next = { ...formData, date: e.target.value };
                          setFormData(next);
                          setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, next));
                        }}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '999px',
                          border: '1px solid rgba(0, 82, 204, 0.22)',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          color: '#0A224E',
                          background: '#FFFFFF',
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: '8px' }}>
                      {QUICK_TIME_SLOTS.map((slot) => {
                        const active = formData.startTime === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => handleSelectQuickTime(slot)}
                            style={{
                              padding: '8px 6px',
                              borderRadius: '12px',
                              border: active ? '1.5px solid #0052CC' : '1px solid rgba(10, 34, 78, 0.10)',
                              background: active ? '#EFF6FF' : '#FFFFFF',
                              color: active ? '#0052CC' : '#334155',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              cursor: 'pointer',
                              boxShadow: active ? '0 4px 12px rgba(0, 82, 204, 0.14)' : 'none',
                            }}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card do Responsável + Número Oficial da Recepção */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      background: '#EFF6FF',
                      padding: '14px',
                      borderRadius: '18px',
                      border: '1px solid rgba(0, 82, 204, 0.14)',
                    }}
                  >
                    <div style={{ gridColumn: '1 / -1' }}>
                      <TeamRecipientTicker
                        mode="multi"
                        compact
                        selectedIds={receptionSelectedUserIds}
                        label="Selecionar destinatários da equipe (Nome e Setor)"
                        onChange={({ selectedIds: nextIds, selectedUsers, phones }) => {
                          setReceptionSelectedUserIds(nextIds);
                          setReceptionSelectedUsers(selectedUsers);
                          if (selectedUsers.length > 0) {
                            const namesSummary = selectedUsers.map((u) => u.nome).join(', ');
                            const next = {
                              ...formData,
                              hostName:
                                selectedUsers.length === 1
                                  ? `${selectedUsers[0].nome} (${selectedUsers[0].setor})`
                                  : namesSummary,
                              hostPhone: phones.join(', '),
                            };
                            setFormData(next);
                            setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, next));
                          }
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                        Responsável por Receber o Deputado
                      </label>
                      <input
                        type="text"
                        value={formData.hostName}
                        onChange={(e) => {
                          const next = { ...formData, hostName: e.target.value };
                          setFormData(next);
                          setReceptionMessage(renderTemplateMessage(receptionSummary.defaultTemplate, next));
                        }}
                        placeholder="Nome do contato local"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '11px', border: '1px solid rgba(10, 34, 78, 0.14)', background: '#FFFFFF', fontSize: '0.8rem', color: '#0A224E' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                        WhatsApp do Responsável
                      </label>
                      <input
                        type="text"
                        value={formData.hostPhone}
                        onChange={(e) => setFormData((p) => ({ ...p, hostPhone: e.target.value }))}
                        placeholder="5561999998888"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '11px', border: '1px solid rgba(10, 34, 78, 0.14)', background: '#FFFFFF', fontSize: '0.8rem', color: '#0A224E' }}
                      />
                    </div>
                    <div style={{ gridColumn: '1 / -1', fontSize: '0.73rem', color: '#1E3A8A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Phone size={13} color="#0052CC" />
                      <span>
                        Disparo vinculado ao número da Recepção: <strong>{receptionSummary.receptionLabel}</strong> ({receptionSummary.receptionPhone || 'Não integrado pelo Master Admin'})
                      </span>
                    </div>
                  </div>

                  {/* Caixa de Mensagem estilo Appointments com botão Send */}
                  <div
                    style={{
                      background: '#FFFFFF',
                      borderRadius: '20px',
                      padding: '14px',
                      border: '1.5px solid rgba(0, 82, 204, 0.24)',
                      boxShadow: '0 8px 24px rgba(0, 82, 204, 0.06)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A224E' }}>
                        Mensagem de Confirmação da Recepção
                      </span>
                      <span style={{ fontSize: '0.7rem', color: '#64748B', fontVariantNumeric: 'tabular-nums' }}>
                        {receptionMessage.length} caracteres
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      value={receptionMessage}
                      onChange={(e) => setReceptionMessage(e.target.value)}
                      style={{
                        width: '100%',
                        border: 'none',
                        outline: 'none',
                        fontSize: '0.83rem',
                        lineHeight: 1.5,
                        color: '#1E293B',
                        resize: 'vertical',
                        background: 'transparent',
                      }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #F1F5F9' }}>
                      <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                        Modo: <strong>{receptionSummary.provider === 'EVOLUTION_API' ? 'Disparo Automático (Evolution)' : receptionSummary.provider === 'WEBHOOK' ? 'Webhook Automático' : 'WhatsApp Direto'}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={sendingMsg}
                        onClick={handleSendReceptionMessage}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          border: 'none',
                          borderRadius: '999px',
                          padding: '10px 18px',
                          background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
                          color: '#FFFFFF',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 8px 20px rgba(0, 82, 204, 0.26)',
                        }}
                      >
                        <Send size={15} />
                        {sendingMsg ? 'Enviando...' : 'Enviar Mensagem'}
                      </button>
                    </div>
                  </div>

                  {/* Histórico de Mensagens Enviadas */}
                  {Array.isArray(formData.notificationsLog) && formData.notificationsLog.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0A224E' }}>
                        Histórico de Confirmações Enviadas
                      </div>
                      {formData.notificationsLog.slice(0, 4).map((log) => (
                        <div
                          key={log.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '14px',
                            background: '#F8FAFC',
                            border: '1px solid rgba(10, 34, 78, 0.08)',
                            fontSize: '0.75rem',
                            color: '#334155',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#0A224E', marginBottom: '3px' }}>
                            <span>Para: {log.hostName} ({log.toPhone})</span>
                            <span>{new Date(log.sentAt).toLocaleString('pt-BR')}</span>
                          </div>
                          <div style={{ color: '#475569' }}>{log.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
      </CenteredModalPortal>

      {/* MODAL SOMENTE VISUALIZAÇÃO (PARA QUEM NÃO TEM PERMISSÃO DE EDIÇÃO) */}
      <CenteredModalPortal open={Boolean(readOnlyEvent)} onClose={() => setReadOnlyEvent(null)}>
        {readOnlyEvent && (
          <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '460px',
                background: 'rgba(255, 255, 255, 0.97)',
                borderRadius: '26px',
                padding: '24px',
                border: '1px solid #FFFFFF',
                boxShadow: '0 24px 60px rgba(10, 34, 78, 0.22)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: '999px',
                      background: (STATUS_META[readOnlyEvent.status] || STATUS_META.EVENTO).bg,
                      color: (STATUS_META[readOnlyEvent.status] || STATUS_META.EVENTO).color,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      marginBottom: '8px',
                    }}
                  >
                    {(STATUS_META[readOnlyEvent.status] || STATUS_META.EVENTO).label}
                  </span>
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0A224E' }}>
                    {readOnlyEvent.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReadOnlyEvent(null)}
                  style={{
                    border: 'none',
                    background: '#F1F5F9',
                    color: '#475569',
                    width: '32px',
                    height: '32px',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', marginTop: '14px', fontSize: '0.84rem', color: '#334155' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={15} color="#0052CC" />
                  <span>{formatHourRange(readOnlyEvent.startDate, readOnlyEvent.endDate)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={15} color="#0052CC" />
                  <span>{readOnlyEvent.location || 'Brasília — DF'}</span>
                </div>
                {readOnlyEvent.commission && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={15} color="#0052CC" />
                    <span>{readOnlyEvent.commission}</span>
                  </div>
                )}
                {readOnlyEvent.description && (
                  <p style={{ margin: '6px 0 0', padding: '12px', borderRadius: '14px', background: '#F8FAFC', color: '#475569', lineHeight: 1.5 }}>
                    {readOnlyEvent.description}
                  </p>
                )}
              </div>

              <div
                style={{
                  marginTop: '16px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: '#EFF6FF',
                  fontSize: '0.74rem',
                  color: '#1E3A8A',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <Lock size={14} color="#0052CC" />
                <span>Apenas Bruna (Recepção), Fabiana (Chefe de Gabinete), o Deputado e o Admin Master podem editar esta agenda.</span>
              </div>
            </motion.div>
        )}
      </CenteredModalPortal>

      {/* MODAL INTEGRAÇÃO WHATSAPP DA RECEPÇÃO (EXCLUSIVO ADMIN MASTER) */}
      <CenteredModalPortal open={Boolean(receptionModalOpen && isMaster)} onClose={() => setReceptionModalOpen(false)}>
        <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveReceptionConfig}
              style={{
                width: '100%',
                maxWidth: '540px',
                background: 'rgba(255, 255, 255, 0.98)',
                borderRadius: '26px',
                padding: '24px',
                border: '1px solid #FFFFFF',
                boxShadow: '0 24px 64px rgba(10, 34, 78, 0.26)',
                display: 'flex',
                flexDirection: 'column',
                gap: '13px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0A224E' }}>
                    Integração WhatsApp da Recepção (Master Admin)
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                    Configure o número oficial da recepção que a Bruna utilizará para confirmar agendas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceptionModalOpen(false)}
                  style={{ border: 'none', background: '#F1F5F9', color: '#475569', width: '32px', height: '32px', borderRadius: '999px', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                    Número WhatsApp da Recepção (E.164)
                  </label>
                  <input
                    required
                    type="text"
                    value={receptionForm.receptionPhone}
                    onChange={(e) => setReceptionForm((p) => ({ ...p, receptionPhone: e.target.value }))}
                    placeholder="5561999531555"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                    Nome do Canal
                  </label>
                  <input
                    type="text"
                    value={receptionForm.receptionLabel}
                    onChange={(e) => setReceptionForm((p) => ({ ...p, receptionLabel: e.target.value }))}
                    placeholder="Recepção Gabinete AK (Bruna)"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                  Provedor de Disparo
                </label>
                <select
                  value={receptionForm.provider}
                  onChange={(e) => setReceptionForm((p) => ({ ...p, provider: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.83rem', color: '#0A224E', background: '#FFFFFF' }}
                >
                  <option value="WHATSAPP_LINK">WhatsApp Direto (abre conversa pronta)</option>
                  <option value="EVOLUTION_API">Evolution API (disparo automático direto)</option>
                  <option value="WEBHOOK">Webhook Activepieces / n8n</option>
                </select>
              </div>

              {receptionForm.provider !== 'WHATSAPP_LINK' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                      URL da API / Webhook
                    </label>
                    <input
                      type="url"
                      value={receptionForm.apiUrl}
                      onChange={(e) => setReceptionForm((p) => ({ ...p, apiUrl: e.target.value }))}
                      placeholder="https://evolution.seudominio.com.br ou webhook Activepieces"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.82rem', color: '#0A224E' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                      Instância (Evolution)
                    </label>
                    <input
                      type="text"
                      value={receptionForm.instanceName}
                      onChange={(e) => setReceptionForm((p) => ({ ...p, instanceName: e.target.value }))}
                      placeholder="recepcao_ak"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.82rem', color: '#0A224E' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                      API Key / Token
                    </label>
                    <input
                      type="password"
                      value={receptionForm.apiKey}
                      onChange={(e) => setReceptionForm((p) => ({ ...p, apiKey: e.target.value }))}
                      placeholder="••••••••••••"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.82rem', color: '#0A224E' }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                  Template Padrão de Confirmação
                </label>
                <textarea
                  rows={3}
                  value={receptionForm.defaultTemplate}
                  onChange={(e) => setReceptionForm((p) => ({ ...p, defaultTemplate: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '12px', border: '1px solid rgba(10, 34, 78, 0.16)', fontSize: '0.8rem', color: '#0A224E', resize: 'vertical' }}
                />
                <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '3px' }}>
                  Variáveis disponíveis: {'{{responsavel}}'}, {'{{titulo}}'}, {'{{data}}'}, {'{{horario}}'}, {'{{local}}'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setReceptionModalOpen(false)}
                  style={{ border: '1px solid rgba(10, 34, 78, 0.14)', background: '#FFFFFF', color: '#475569', borderRadius: '999px', padding: '9px 16px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingReception}
                  style={{ border: 'none', background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)', color: '#FFFFFF', borderRadius: '999px', padding: '9px 18px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  {savingReception ? 'Salvando...' : 'Salvar Integração'}
                </button>
              </div>
            </motion.form>
      </CenteredModalPortal>

      {/* NOVOS MODAIS: CONFIGURAÇÕES, IMPRIMIR/WHATSAPP, GOOGLE UNIDIRECIONAL E EXCLUIR POR PERÍODO */}
      <AgendaSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        calendars={calendars}
        initialSettings={agendaSettings}
        onSaved={(next) => setAgendaSettings(next)}
        onNotify={showToast}
      />

      <AgendaPrintShareModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        calendars={calendars}
        selectedDate={selectedDate}
        defaultViewMode={viewMode}
        onNotify={showToast}
      />

      <AgendaGoogleModal
        open={googleModalOpen}
        onClose={() => setGoogleModalOpen(false)}
        onStatusChange={(next) => setGoogleStatus(next)}
        onNotify={showToast}
      />

      <AgendaBulkDeleteModal
        open={bulkDeleteModalOpen}
        onClose={() => setBulkDeleteModalOpen(false)}
        calendars={calendars}
        onDeleted={loadAgenda}
        onNotify={showToast}
      />
    </div>
  );
}
