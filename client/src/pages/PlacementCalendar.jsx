import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import client from '../api/client';
import { eventApi, useEvents, useInternships } from '../api/queries';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Field from '../components/Field';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import Breadcrumbs from '../components/Breadcrumbs';
import { cx, formatDate } from '../utils/format';

const EVENT_TYPE_META = {
  DEADLINE: { label: 'Application Deadline', variant: 'danger', dot: 'bg-coral' },
  ASSESSMENT: { label: 'Online Assessment', variant: 'warning', dot: 'bg-gold' },
  TECH_INTERVIEW: { label: 'Technical Interview', variant: 'success', dot: 'bg-moss' },
  HR_INTERVIEW: { label: 'HR Interview', variant: 'info', dot: 'bg-blue-600' },
  PPT: { label: 'Company PPT', variant: 'neutral', dot: 'bg-ink' },
  ROUND: { label: 'Selection Round', variant: 'info', dot: 'bg-indigo-600' },
  RESULT: { label: 'Result / Announcement', variant: 'success', dot: 'bg-emerald-600' },
};

function dateKey(dateObj) {
  const d = new Date(dateObj);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function PlacementCalendar() {
  const queryClient = useQueryClient();
  const { data: events = [], isLoading } = useEvents();
  const { data: drives = [] } = useInternships();

  const [viewMode, setViewMode] = useState('agenda');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [cursorMonth, setCursorMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    internshipId: '',
    title: '',
    company: '',
    eventType: 'ASSESSMENT',
    scheduledAt: '',
    locationOrLink: '',
    notes: '',
  });

  const driveList = Array.isArray(drives) ? drives : [];

  const createMutation = useMutation({
    mutationFn: (payload) => eventApi.create(payload),
    onSuccess: () => {
      setShowModal(false);
      setError('');
      setForm({ internshipId: '', title: '', company: '', eventType: 'ASSESSMENT', scheduledAt: '', locationOrLink: '', notes: '' });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => setError(err.response?.data?.message || 'Failed to schedule event'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => eventApi.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => eventApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  const syncMutation = useMutation({
    mutationFn: () => eventApi.syncDrives(),
    onSuccess: (data) => {
      setNotice(`Synced ${data?.syncedCount || 0} upcoming drive event(s) to your calendar.`);
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setTimeout(() => setNotice(''), 4000);
    },
    onError: () => setError('Could not sync drive deadlines'),
  });

  const reminderMutation = useMutation({
    mutationFn: () => client.post('/notifications/check-reminders').then((r) => r.data),
    onSuccess: (data) => {
      setNotice(
        data?.createdCount
          ? `Created ${data.createdCount} new deadline/event reminder(s).`
          : 'All upcoming reminders within 48h are already up to date.'
      );
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setTimeout(() => setNotice(''), 4000);
    },
  });

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => typeFilter === 'ALL' || ev.eventType === typeFilter);
  }, [events, typeFilter]);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const ev of filteredEvents) {
      const key = dateKey(ev.scheduledAt);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    }
    return map;
  }, [filteredEvents]);

  const calendarDays = useMemo(() => {
    const year = cursorMonth.getFullYear();
    const month = cursorMonth.getMonth();
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [cursorMonth]);

  if (isLoading) return <LoadingState message="Loading placement calendar..." />;

  const upcomingEvents = filteredEvents.filter((e) => e.status !== 'CANCELLED' && new Date(e.scheduledAt).getTime() >= Date.now() - 86400000);
  const pastEvents = filteredEvents.filter((e) => new Date(e.scheduledAt).getTime() < Date.now() - 86400000);

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs items={[{ label: 'Dashboard', href: '/' }, { label: 'Placement Calendar' }]} />

      {error && <ErrorBanner message={error} onClose={() => setError('')} />}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/10 px-4 py-3 text-sm font-semibold text-moss">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink mb-1">Placement Calendar</h1>
          <p className="text-ink/60">
            Track registration deadlines, online assessments, interviews, company PPTs, and results
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowModal(true)} variant="primary" icon={Plus}>
            Add Event
          </Button>
          <Button onClick={() => syncMutation.mutate()} isLoading={syncMutation.isPending} variant="secondary" icon={RefreshCw}>
            Sync Drive Deadlines
          </Button>
          <Button onClick={() => reminderMutation.mutate()} isLoading={reminderMutation.isPending} variant="secondary" icon={BellRing}>
            Check Reminders
          </Button>
        </div>
      </div>

      {/* View & Filter Controls */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {[{ id: 'ALL', label: 'All Types' }, ...Object.entries(EVENT_TYPE_META).map(([id, m]) => ({ id, label: m.label }))].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={cx(
                  'px-3 py-1.5 rounded-full text-xs font-bold transition',
                  typeFilter === opt.id ? 'bg-moss text-white' : 'bg-ink/5 text-ink/70 hover:bg-ink/10'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1 bg-paper p-1 rounded-lg border border-ink/10 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={cx('px-3 py-1.5 rounded-md text-xs font-bold transition', viewMode === 'agenda' ? 'bg-white shadow-soft text-ink' : 'text-ink/60')}
            >
              Agenda Timeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={cx('px-3 py-1.5 rounded-md text-xs font-bold transition', viewMode === 'month' ? 'bg-white shadow-soft text-ink' : 'text-ink/60')}
            >
              Month Grid
            </button>
          </div>
        </div>
      </Card>

      {/* MONTH GRID VIEW */}
      {viewMode === 'month' ? (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-black text-ink">
              {cursorMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCursorMonth(new Date(cursorMonth.getFullYear(), cursorMonth.getMonth() - 1, 1))}
                icon={ChevronLeft}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCursorMonth(new Date(cursorMonth.getFullYear(), cursorMonth.getMonth() + 1, 1))}
                icon={ChevronRight}
              >
                Next
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase text-ink/50 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((dayObj, idx) => {
              if (!dayObj) return <div key={`empty-${idx}`} className="min-h-24 rounded-lg bg-paper/40" />;
              const key = dateKey(dayObj);
              const dayEvents = eventsByDay.get(key) || [];
              const isToday = key === dateKey(new Date());

              return (
                <div
                  key={key}
                  className={cx(
                    'min-h-24 p-2 rounded-lg border text-left space-y-1',
                    isToday ? 'border-moss bg-moss/5' : 'border-ink/10 bg-white'
                  )}
                >
                  <p className={cx('text-xs font-black', isToday ? 'text-moss' : 'text-ink/70')}>
                    {dayObj.getDate()}
                  </p>
                  {dayEvents.slice(0, 3).map((ev) => {
                    const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.ROUND;
                    return (
                      <div key={ev._id} className="flex items-center gap-1 text-[10px] font-semibold text-ink truncate bg-paper px-1.5 py-0.5 rounded">
                        <span className={cx('w-1.5 h-1.5 rounded-full shrink-0', meta.dot)} />
                        <span className="truncate">{ev.company ? `${ev.company}: ` : ''}{ev.title}</span>
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <p className="text-[10px] font-bold text-moss">+{dayEvents.length - 3} more</p>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        /* AGENDA VIEW */
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-black text-ink mb-4">Upcoming Schedule ({upcomingEvents.length})</h2>
            {upcomingEvents.length > 0 ? (
              <div className="space-y-3">
                {upcomingEvents.map((ev) => {
                  const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.ROUND;
                  const scheduled = new Date(ev.scheduledAt);
                  return (
                    <div
                      key={ev._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-ink/15 bg-paper/60"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          {ev.company && <span className="text-xs font-bold text-moss">{ev.company}</span>}
                          {ev.status === 'COMPLETED' && <Badge variant="success">Completed</Badge>}
                          {ev.derivedFromDrive && <Badge variant="neutral">Auto from Drive</Badge>}
                        </div>
                        <p className="font-black text-ink">{ev.title}</p>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-ink/60">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {scheduled.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          </span>
                          {ev.notes && <span>{ev.notes}</span>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {ev.internshipId && (
                          <Link
                            to={`/internships/${ev.internshipId}`}
                            className="px-3 py-1.5 text-xs font-bold rounded-md border border-ink/20 text-ink hover:bg-ink/5"
                          >
                            View Drive
                          </Link>
                        )}
                        {ev.locationOrLink && /^https?:\/\//i.test(ev.locationOrLink) && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={ExternalLink}
                            onClick={() => window.open(ev.locationOrLink, '_blank')}
                          >
                            Open Link
                          </Button>
                        )}
                        {!ev.derivedFromDrive && (
                          <>
                            {ev.status !== 'COMPLETED' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={CheckCircle2}
                                onClick={() => updateMutation.mutate({ id: ev._id, data: { status: 'COMPLETED' } })}
                              >
                                Done
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={Trash2}
                              onClick={() => deleteMutation.mutate(ev._id)}
                            >
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-ink/55 space-y-3">
                <CalendarIcon className="w-10 h-10 mx-auto text-ink/30" />
                <p className="text-sm font-semibold">No upcoming deadlines or interviews scheduled yet.</p>
                <Button size="sm" onClick={() => setShowModal(true)} icon={Plus}>
                  Schedule an Event
                </Button>
              </div>
            )}
          </Card>

          {pastEvents.length > 0 && (
            <Card>
              <h2 className="text-lg font-black text-ink mb-3">Past Events ({pastEvents.length})</h2>
              <div className="space-y-2">
                {pastEvents.slice(0, 10).map((ev) => (
                  <div key={ev._id} className="flex items-center justify-between p-3 rounded-lg bg-ink/5 text-xs">
                    <div>
                      <span className="font-bold text-ink">{ev.company ? `${ev.company} — ` : ''}{ev.title}</span>
                      <span className="text-ink/55 ml-2">{formatDate(ev.scheduledAt)}</span>
                    </div>
                    <Badge variant="neutral">{EVENT_TYPE_META[ev.eventType]?.label || ev.eventType}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Add Placement Event Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Schedule Placement Event"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              isLoading={createMutation.isPending}
              disabled={!form.title.trim() || !form.scheduledAt}
              onClick={() => createMutation.mutate(form)}
            >
              Save Event
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-ink mb-2">Event Type</label>
              <select
                value={form.eventType}
                onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
              >
                {Object.entries(EVENT_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink mb-2">Link to Placement Drive (optional)</label>
              <select
                value={form.internshipId}
                onChange={(e) => {
                  const selected = driveList.find((d) => d._id === e.target.value);
                  setForm({
                    ...form,
                    internshipId: e.target.value,
                    company: selected ? selected.company : form.company,
                  });
                }}
                className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
              >
                <option value="">None / Standalone Event</option>
                {driveList.map((d) => (
                  <option key={d._id} value={d._id}>{d.company} — {d.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Event Title"
              required
              placeholder="e.g., Hevo Data Online Coding Round"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Field
              label="Company"
              placeholder="e.g., Hevo Data"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Date & Time"
              type="datetime-local"
              required
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
            />
            <Field
              label="Meeting Link or Venue (optional)"
              placeholder="https://meet.google.com/... or Baner Office"
              value={form.locationOrLink}
              onChange={(e) => setForm({ ...form, locationOrLink: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Notes (optional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Preparation topics, reporting instructions, documents required..."
              className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
