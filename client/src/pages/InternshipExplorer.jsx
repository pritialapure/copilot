import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  MailPlus,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applicationApi, internshipApi, useInternships } from '../api/queries';
import client from '../api/client';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Field from '../components/Field';
import Breadcrumbs from '../components/Breadcrumbs';
import { cx, formatDate, getMatchScoreColor, truncate } from '../utils/format';

const DRIVE_TYPE_LABELS = {
  INTERNSHIP: 'Internship',
  INTERNSHIP_PPO: 'Internship + PPO',
  FTE: 'Full-Time',
  TRAINEE: 'Trainee',
  UNKNOWN: 'Placement Drive',
};

const QUICK_FILTERS = [
  { id: 'all', label: 'All Drives' },
  { id: 'eligible', label: 'Eligible' },
  { id: 'needs_verification', label: 'Needs Verification' },
  { id: 'not_eligible', label: 'Not Eligible' },
  { id: 'college', label: 'College Placement' },
  { id: 'upcoming', label: 'Upcoming Deadlines' },
  { id: 'applied', label: 'Applied' },
  { id: 'completed', label: 'Completed / Closed' },
];

const ELIGIBILITY_BADGE = {
  ELIGIBLE: { label: 'Eligible', variant: 'success' },
  NOT_ELIGIBLE: { label: 'Not Eligible', variant: 'danger' },
  NEEDS_VERIFICATION: { label: 'Needs Verification', variant: 'warning' },
};

function getDeadlineMeta(deadline) {
  if (!deadline) return { text: 'Deadline not specified', urgent: false, passed: false, daysLeft: null };
  const date = new Date(deadline);
  if (isNaN(date.getTime())) return { text: 'Deadline not specified', urgent: false, passed: false, daysLeft: null };
  const diffMs = date.getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs < 0) return { text: `Closed (${formatDate(date)})`, urgent: false, passed: true, daysLeft };
  if (daysLeft <= 3) return { text: `Due in ${daysLeft}d (${formatDate(date)})`, urgent: true, passed: false, daysLeft };
  return { text: formatDate(date), urgent: false, passed: false, daysLeft };
}

export default function InternshipExplorer() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: internships, isLoading, isError } = useInternships();

  const [searchTerm, setSearchTerm] = useState('');
  const [quickFilter, setQuickFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [applyingId, setApplyingId] = useState(null);

  // Import Placement Email Modal
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailForm, setEmailForm] = useState({ subject: '', sender: '', body: '' });

  const internshipList = useMemo(() => {
    if (Array.isArray(internships)) return internships;
    if (Array.isArray(internships?.internships)) return internships.internships;
    if (Array.isArray(internships?.data)) return internships.data;
    return [];
  }, [internships]);

  const parseEmailMutation = useMutation({
    mutationFn: (payload) => internshipApi.parseEmail(payload),
    onSuccess: (data) => {
      setError('');
      setShowEmailModal(false);
      setEmailForm({ subject: '', sender: '', body: '' });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      if (data?.drive?._id) {
        navigate(`/internships/${data.drive._id}`);
      }
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Failed to parse placement email');
    },
  });

  const handleSync = async () => {
    setSyncing(true);
    setError('');
    try {
      await queryClient.invalidateQueries({ queryKey: ['internships'] });
    } catch (err) {
      setError(err.response?.data?.message || 'Refresh failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleApply = async (drive) => {
    setError('');
    if (!drive?._id) return;
    if (!drive.applyLink) {
      navigate(`/internships/${drive._id}`);
      return;
    }

    setApplyingId(drive._id);
    const externalWindow = window.open('about:blank', '_blank');

    try {
      await applicationApi.create({
        internshipId: drive._id,
        status: 'APPLIED',
      });

      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      if (externalWindow) {
        externalWindow.opener = null;
        externalWindow.location.href = drive.applyLink;
      }
    } catch (err) {
      if (externalWindow) externalWindow.close();
      setError(err.response?.data?.message || 'Could not record application.');
    } finally {
      setApplyingId(null);
    }
  };

  const sources = [...new Set(internshipList.map((i) => i.source || 'Catalog'))];

  const eligibilityCounts = useMemo(() => ({
    eligible: internshipList.filter((d) => d.eligibilityCheck?.status === 'ELIGIBLE').length,
    needsVerification: internshipList.filter((d) => d.eligibilityCheck?.status === 'NEEDS_VERIFICATION').length,
    notEligible: internshipList.filter((d) => d.eligibilityCheck?.status === 'NOT_ELIGIBLE').length,
  }), [internshipList]);

  const filtered = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();
    const list = internshipList.filter((drive) => {
      const title = (drive?.title || '').toLowerCase();
      const company = (drive?.company || '').toLowerCase();
      const branches = (drive?.eligibility?.branches || []).join(' ').toLowerCase();
      const skills = (drive?.skillsRequired || []).join(' ').toLowerCase();
      const source = drive?.source || 'Catalog';

      const matchesSearch =
        !query ||
        title.includes(query) ||
        company.includes(query) ||
        branches.includes(query) ||
        skills.includes(query);

      const matchesSource = sourceFilter === 'all' || source === sourceFilter;
      if (!matchesSearch || !matchesSource) return false;

      const deadlineMeta = getDeadlineMeta(drive.deadline);
      const appStatus = drive.application?.status;
      const isCompleted =
        drive.driveStatus === 'COMPLETED' ||
        drive.driveStatus === 'CLOSED' ||
        deadlineMeta.passed ||
        ['OFFER', 'SELECTED', 'REJECTED'].includes(appStatus);

      switch (quickFilter) {
        case 'eligible':
          return drive.eligibilityCheck?.status === 'ELIGIBLE';
        case 'needs_verification':
          return drive.eligibilityCheck?.status === 'NEEDS_VERIFICATION' || drive.verificationStatus === 'NEEDS_REVIEW';
        case 'not_eligible':
          return drive.eligibilityCheck?.status === 'NOT_ELIGIBLE';
        case 'college':
          return source === 'College Placement Cell';
        case 'upcoming':
          return Boolean(drive.deadline) && !deadlineMeta.passed;
        case 'applied':
          return ['APPLIED', 'ASSESSMENT', 'INTERVIEW', 'OFFER', 'SELECTED'].includes(appStatus);
        case 'completed':
          return isCompleted;
        default:
          return true;
      }
    });

    const sorted = [...list];
    if (sortBy === 'deadline') {
      sorted.sort((a, b) => {
        const da = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    } else if (sortBy === 'score') {
      sorted.sort((a, b) => (b.match?.score || 0) - (a.match?.score || 0));
    } else {
      sorted.sort((a, b) => new Date(b.postedDate || 0) - new Date(a.postedDate || 0));
    }
    return sorted;
  }, [internshipList, searchTerm, sourceFilter, quickFilter, sortBy]);

  if (isLoading) return <LoadingState message="Loading placement drives..." />;

  if (isError) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-coral mx-auto mb-4" />
          <h2 className="text-xl font-black mb-2">Unable to load placement drives</h2>
          <p className="text-ink/60 mb-6">Please try again later.</p>
          <Button onClick={() => navigate('/')} variant="primary" className="w-full">
            Go Back
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs items={[{ label: 'Dashboard', href: '/' }, { label: 'Placement Drives' }]} />

      {error && <ErrorBanner message={error} onClose={() => setError('')} />}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink mb-1">Placement Drives</h1>
          <p className="text-ink/60">
            Track campus placement emails, verify criteria, check deadlines, and prepare applications
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => setShowEmailModal(true)}
            variant="primary"
            icon={MailPlus}
          >
            Import Placement Email
          </Button>
          <Button
            onClick={handleSync}
            isLoading={syncing}
            variant="secondary"
            icon={RefreshCw}
          >
            {syncing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Quick Filter Pills + Search */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {QUICK_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQuickFilter(f.id)}
                className={cx(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold transition',
                  quickFilter === f.id
                    ? 'bg-moss text-white shadow-soft'
                    : 'bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative md:col-span-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-ink/50" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search company, role, branch, skill..."
                className="w-full pl-9 pr-4 py-2 text-sm border border-ink/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-moss/30 focus:border-moss bg-white text-ink"
              />
            </div>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-ink/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-moss/30 bg-white text-ink"
            >
              <option value="all">All Sources</option>
              {sources.map((source) => (
                <option key={source} value={source}>{source}</option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-ink/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-moss/30 bg-white text-ink"
            >
              <option value="recent">Sort: Recently Posted</option>
              <option value="deadline">Sort: Upcoming Deadline</option>
              <option value="score">Sort: Resume Match Score</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-ink/10 text-sm">
            <p className="font-semibold text-ink">
              Showing <span className="text-moss font-black">{filtered.length}</span> placement drive{filtered.length !== 1 ? 's' : ''}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="text-emerald-700">{eligibilityCounts.eligible} Eligible</span>
              <span className="text-amber-700">{eligibilityCounts.needsVerification} Needs Verification</span>
              <span className="text-coral">{eligibilityCounts.notEligible} Not Eligible</span>
              {(quickFilter !== 'all' || sourceFilter !== 'all' || searchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickFilter('all');
                    setSourceFilter('all');
                    setSearchTerm('');
                  }}
                  className="text-moss hover:underline ml-2"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Drive Cards */}
      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((drive, index) => {
            const driveId = drive?._id || index;
            const deadlineMeta = getDeadlineMeta(drive.deadline);
            const branches = drive.eligibility?.branches || [];
            const minCgpa = drive.eligibility?.minCgpa;
            const maxBacklogs = drive.eligibility?.maxActiveBacklogs;
            const matchScore = drive.match?.score;
            const appStatus = drive.application?.status;
            const isApplying = applyingId === driveId;
            const eligMeta = ELIGIBILITY_BADGE[drive.eligibilityCheck?.status] || null;

            return (
              <Card key={driveId} hover className="transition-all hover:shadow-soft-lg">
                <div className="space-y-4">
                  {/* Top Row */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-moss">{drive.company}</span>
                        <Badge variant="neutral" className="text-[11px]">
                          {DRIVE_TYPE_LABELS[drive.driveType] || 'Placement Drive'}
                        </Badge>
                        {eligMeta && (
                          <Badge variant={eligMeta.variant} className="text-[11px]">
                            {eligMeta.label}
                          </Badge>
                        )}
                        {drive.verificationStatus === 'NEEDS_REVIEW' ? (
                          <Badge variant="warning" className="text-[11px]">
                            <ShieldAlert className="w-3 h-3 inline mr-1" />
                            Email Needs Review
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[11px]">
                            <CheckCircle2 className="w-3 h-3 inline mr-1" />
                            Verified
                          </Badge>
                        )}
                        {appStatus && (
                          <Badge variant="info" className="text-[11px]">
                            Status: {appStatus}
                          </Badge>
                        )}
                      </div>

                      <Link
                        to={`/internships/${driveId}`}
                        className="block text-xl font-black text-ink hover:text-moss transition"
                      >
                        {drive.roles?.length > 1 ? drive.roles.join(' / ') : drive.title}
                      </Link>
                      {drive.eligibilityCheck?.summary ? (
                        <p className="text-xs font-semibold text-ink/70">
                          {drive.eligibilityCheck.summary}
                        </p>
                      ) : (
                        <p className="text-sm text-ink/65 line-clamp-2">
                          {truncate(drive.description || 'No description provided.', 180)}
                        </p>
                      )}
                    </div>

                    {matchScore !== undefined && (
                      <div className={cx('px-4 py-2 rounded-lg font-black text-center shrink-0', getMatchScoreColor(matchScore))}>
                        <p className="text-xl">{matchScore}%</p>
                        <p className="text-[11px] font-semibold">Resume Fit</p>
                      </div>
                    )}
                  </div>

                  {/* Criteria Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-paper border border-ink/10 text-xs">
                    <div>
                      <p className="font-bold uppercase text-ink/50 mb-0.5">Eligible Branches</p>
                      <p className="font-semibold text-ink">
                        {branches.length ? branches.join(', ') : drive.eligibility?.branchNotes || 'Not specified'}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase text-ink/50 mb-0.5">CGPA / Backlogs</p>
                      <p className="font-semibold text-ink">
                        {minCgpa !== null && minCgpa !== undefined ? `CGPA ≥ ${minCgpa}` : 'CGPA: Not specified'}
                        {' · '}
                        {maxBacklogs !== null && maxBacklogs !== undefined ? `Backlogs ≤ ${maxBacklogs}` : 'Backlogs: N/S'}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase text-ink/50 mb-0.5">Package / Stipend</p>
                      <p className="font-semibold text-ink">
                        {drive.packageOrStipend || 'Not specified'}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase text-ink/50 mb-0.5">Deadline</p>
                      <p className={cx(
                        'font-semibold flex items-center gap-1',
                        deadlineMeta.urgent ? 'text-coral' : deadlineMeta.passed ? 'text-ink/50' : 'text-ink'
                      )}>
                        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        <span>{deadlineMeta.text}</span>
                      </p>
                    </div>
                  </div>

                  {/* Footer Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ink/10">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink/60">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {drive.location || 'Not specified'}{drive.workMode ? ` (${drive.workMode})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {drive.source || 'Catalog'}
                      </span>
                      {drive.selectionRounds?.length > 0 && (
                        <span className="font-semibold text-ink/70">
                          {drive.selectionRounds.length} Selection Rounds
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/internships/${driveId}`}
                        className="px-3.5 py-2 text-ink hover:bg-ink/5 text-xs font-bold rounded-lg transition border border-ink/20"
                      >
                        {drive.verificationStatus === 'NEEDS_REVIEW' ? 'Verify & View' : 'View Drive'}
                      </Link>
                      {drive.applyLink ? (
                        <Button
                          onClick={() => handleApply(drive)}
                          isLoading={isApplying}
                          variant="primary"
                          size="sm"
                          icon={ExternalLink}
                        >
                          {appStatus === 'APPLIED' ? 'Open Form Again' : 'Apply Form'}
                        </Button>
                      ) : (
                        <Button
                          onClick={() => navigate(`/internships/${driveId}`)}
                          variant="secondary"
                          size="sm"
                        >
                          Add Link / Review
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-ink/40 mx-auto mb-4" />
          <h3 className="text-lg font-black text-ink mb-2">No email placement drives found</h3>
          <p className="text-ink/60 mb-6">
            Drives sent via your n8n Gmail workflow appear here automatically, or click Import Placement Email to paste one.
          </p>
          <div className="flex justify-center gap-3">
            <Button onClick={() => setShowEmailModal(true)} variant="primary" icon={MailPlus}>
              Import Placement Email
            </Button>
            <Button
              onClick={() => {
                setSearchTerm('');
                setSourceFilter('all');
                setQuickFilter('all');
              }}
              variant="secondary"
            >
              Clear Filters
            </Button>
          </div>
        </Card>
      )}

      {/* Import Placement Email Modal */}
      <Modal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        title="Import & Parse Placement Email"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowEmailModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={MailPlus}
              isLoading={parseEmailMutation.isPending}
              onClick={() => parseEmailMutation.mutate({ ...emailForm, save: true })}
              disabled={!emailForm.subject.trim() && !emailForm.body.trim()}
            >
              Extract & Save Drive
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-ink/70">
            Paste the email subject and body from your college placement cell. Missing fields are never invented and will be flagged for verification.
          </p>
          <Field
            label="Email Subject"
            placeholder="e.g., Sakon Internship Drive for BE/BTech (CS/IT) 2027 Batch || Last date to register: 08-12-2026 at 11:00 AM"
            value={emailForm.subject}
            onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
          />
          <Field
            label="Sender (optional)"
            placeholder="e.g., Central Placement Cell <srawandale@gmail.com>"
            value={emailForm.sender}
            onChange={(e) => setEmailForm({ ...emailForm, sender: e.target.value })}
          />
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">Email Body</label>
            <textarea
              rows={8}
              value={emailForm.body}
              onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })}
              placeholder="Paste the full placement email text here..."
              className="w-full px-4 py-2.5 text-sm rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
