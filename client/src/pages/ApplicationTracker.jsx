import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { applicationApi, useInternships } from '../api/queries';
import Badge from '../components/Badge';
import Button from '../components/Button';
import LoadingState from '../components/LoadingState';
import Modal from '../components/Modal';
import Field from '../components/Field';
import Breadcrumbs from '../components/Breadcrumbs';
import { formatDate } from '../utils/format';

const STATUS_ORDER = [
  'ELIGIBLE',
  'TO_APPLY',
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'SELECTED',
  'REJECTED',
];

const STATUS_LABELS = {
  ELIGIBLE: 'Eligible',
  TO_APPLY: 'To Apply',
  APPLIED: 'Applied',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  SELECTED: 'Selected',
  REJECTED: 'Rejected',
};

export function ApplicationTracker() {
  const queryClient = useQueryClient();
  const [editingApp, setEditingApp] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTrack, setNewTrack] = useState({ internshipId: '', status: 'TO_APPLY', notes: '' });
  const [formData, setFormData] = useState({
    status: 'TO_APPLY',
    currentRound: '',
    nextActionDate: '',
    notes: '',
    resultNotes: '',
  });

  const { data: applicationsData, isLoading } = useQuery({
    queryKey: ['applications'],
    queryFn: applicationApi.list,
  });

  const { data: drives = [] } = useInternships();
  const driveList = Array.isArray(drives) ? drives : [];
  const applications = applicationsData?.applications || [];

  const createMutation = useMutation({
    mutationFn: (payload) => applicationApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setShowAddModal(false);
      setNewTrack({ internshipId: '', status: 'TO_APPLY', notes: '' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => applicationApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setEditingApp(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => applicationApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setDeletingId(null);
    },
  });

  const openEditModal = (app) => {
    setEditingApp(app);
    setFormData({
      status: app.status || 'TO_APPLY',
      currentRound: app.currentRound || '',
      nextActionDate: app.nextActionDate ? new Date(app.nextActionDate).toISOString().slice(0, 10) : '',
      notes: app.notes || '',
      resultNotes: app.resultNotes || '',
    });
  };

  const groupedByStatus = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = applications.filter((app) => app.status === status);
    return acc;
  }, {});

  if (isLoading) return <LoadingState message="Loading placement tracker..." />;

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs items={[{ label: 'Dashboard', href: '/' }, { label: 'Placement Tracker' }]} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-3xl font-black text-ink mb-1">Placement Tracker</h1>
          <p className="text-ink/60">
            Track drives across Eligible, To Apply, Applied, Assessment, Interview, and Selection Results
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-2xl font-black text-moss">{applications.length}</p>
            <p className="text-xs font-semibold text-ink/60">Tracked Drives</p>
          </div>
          <Button onClick={() => setShowAddModal(true)} icon={Plus}>
            Track Drive
          </Button>
        </div>
      </div>

      {/* 7-Stage Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {STATUS_ORDER.map((status) => {
          const apps = groupedByStatus[status];
          return (
            <div key={status} className="flex flex-col bg-white/60 rounded-lg border border-ink/10 p-3">
              <div className="mb-3">
                <h3 className="text-sm font-black text-ink mb-1.5 flex items-center justify-between">
                  <span>{STATUS_LABELS[status]}</span>
                  <Badge variant={status === 'SELECTED' ? 'success' : status === 'REJECTED' ? 'danger' : 'neutral'}>
                    {apps.length}
                  </Badge>
                </h3>
                <div className="h-1 bg-ink/10 rounded-full" />
              </div>

              <div className="space-y-2.5 flex-1">
                {apps.length > 0 ? (
                  apps.map((app) => (
                    <div
                      key={app._id}
                      className="bg-white rounded-lg border border-ink/10 p-2.5 shadow-soft hover:shadow-soft-lg transition space-y-2"
                    >
                      <div>
                        <Link
                          to={`/internships/${app.internshipId}`}
                          className="text-xs font-black text-ink hover:text-moss line-clamp-2"
                        >
                          {app.internship?.title || 'Placement Drive'}
                        </Link>
                        <p className="text-[11px] font-semibold text-ink/60">{app.internship?.company}</p>
                      </div>

                      {app.currentRound && (
                        <Badge variant="info" className="text-[10px]">{app.currentRound}</Badge>
                      )}

                      {app.nextActionDate && (
                        <div className="flex items-center gap-1 text-[11px] text-ink/60 bg-paper rounded px-2 py-1">
                          <Calendar className="w-3 h-3" />
                          <span>{formatDate(app.nextActionDate)}</span>
                        </div>
                      )}

                      {app.notes && (
                        <p className="text-[11px] text-ink/60 line-clamp-2 italic">"{app.notes}"</p>
                      )}

                      <select
                        value={app.status}
                        onChange={(e) =>
                          updateMutation.mutate({ id: app._id, data: { status: e.target.value } })
                        }
                        className="w-full px-2 py-1 text-[11px] font-bold rounded border border-ink/15 bg-paper text-ink"
                      >
                        {STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                        ))}
                      </select>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(app)}
                          className="flex-1 px-2 py-1 bg-moss/10 hover:bg-moss/20 text-moss text-[11px] font-bold rounded transition"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(app._id)}
                          className="px-2 py-1 bg-coral/10 hover:bg-coral/20 text-coral transition rounded"
                          aria-label="Delete tracked drive"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-ink/35">
                    <p className="text-[11px] font-semibold">Empty</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Track Drive Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Track Placement Drive"
        size="md"
        footer={
          <>
            <Button onClick={() => setShowAddModal(false)} variant="secondary">Cancel</Button>
            <Button
              onClick={() => createMutation.mutate(newTrack)}
              isLoading={createMutation.isPending}
              disabled={!newTrack.internshipId}
              variant="primary"
            >
              Add to Tracker
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Placement Drive</label>
            <select
              value={newTrack.internshipId}
              onChange={(e) => setNewTrack({ ...newTrack, internshipId: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
            >
              <option value="">Select a drive...</option>
              {driveList.map((d) => (
                <option key={d._id} value={d._id}>{d.company} — {d.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Initial Stage</label>
            <select
              value={newTrack.status}
              onChange={(e) => setNewTrack({ ...newTrack, status: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Notes (optional)</label>
            <textarea
              rows={3}
              value={newTrack.notes}
              onChange={(e) => setNewTrack({ ...newTrack, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
            />
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        title="Remove Tracked Drive"
        size="sm"
        footer={
          <>
            <Button onClick={() => setDeletingId(null)} variant="secondary">Cancel</Button>
            <Button
              onClick={() => deleteMutation.mutate(deletingId)}
              isLoading={deleteMutation.isPending}
              variant="danger"
            >
              Remove
            </Button>
          </>
        }
      >
        <p className="text-ink/70">Are you sure you want to remove this drive from your tracker?</p>
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={!!editingApp}
        onClose={() => setEditingApp(null)}
        title="Update Application Stage & Notes"
        size="md"
        footer={
          <>
            <Button onClick={() => setEditingApp(null)} variant="secondary">Cancel</Button>
            <Button
              onClick={() => updateMutation.mutate({ id: editingApp._id, data: formData })}
              isLoading={updateMutation.isPending}
              variant="primary"
            >
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Stage</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <Field
            label="Current Selection Round (optional)"
            placeholder="e.g., Round 2 — Machine Coding"
            value={formData.currentRound}
            onChange={(e) => setFormData({ ...formData, currentRound: e.target.value })}
          />
          <Field
            label="Next Action / Round Date"
            type="date"
            value={formData.nextActionDate}
            onChange={(e) => setFormData({ ...formData, nextActionDate: e.target.value })}
          />
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Add preparation notes, feedback, or reminders..."
              className="w-full px-3 py-2 text-sm border border-ink/20 rounded-lg bg-white text-ink"
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Result / Outcome Notes</label>
            <textarea
              value={formData.resultNotes}
              onChange={(e) => setFormData({ ...formData, resultNotes: e.target.value })}
              placeholder="Offer package, feedback, or outcome details..."
              className="w-full px-3 py-2 text-sm border border-ink/20 rounded-lg bg-white text-ink"
              rows={2}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
