import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileCheck2,
  Sparkles,
  Target,
  UserCheck,
} from 'lucide-react';
import { useDashboardSummary } from '../api/queries';
import { useAuthStore } from '../store/authStore';
import LoadingState from '../components/LoadingState';
import Button from '../components/Button';
import Card from '../components/Card';
import Badge from '../components/Badge';
import MetricCard from '../components/MetricCard';
import ProgressBar from '../components/ProgressBar';
import { formatDate } from '../utils/format';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { data: summary, isLoading, isError } = useDashboardSummary();

  if (isLoading) return <LoadingState message="Loading placement command center..." />;

  if (isError || !summary) {
    return (
      <div className="p-6">
        <Card className="max-w-lg">
          <h2 className="text-xl font-black text-coral">Unable to load dashboard</h2>
          <p className="text-sm text-ink/65 mt-1">Please refresh the page or check the API server.</p>
        </Card>
      </div>
    );
  }

  const { metrics = {}, profileCompleteness = {}, nextActions = [], lists = {} } = summary;
  const {
    eligibleDrives = [],
    upcomingDeadlines = [],
    upcomingSchedule = [],
    recentResults = [],
    newDrives = [],
  } = lists;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink">
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="text-sm text-ink/60 mt-1">
            Your placement command center — everything eligible, due soon, or scheduled next.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate('/internships')} variant="primary" icon={Compass}>
            Browse Drives
          </Button>
          <Button onClick={() => navigate('/calendar')} variant="secondary" icon={CalendarClock}>
            Calendar
          </Button>
        </div>
      </div>

      {/* WHAT DO I NEED TO DO NEXT? */}
      <Card className="border-l-4 border-moss bg-white">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-moss text-white grid place-items-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-ink">What do I need to do next?</h2>
              <p className="text-xs text-ink/60">
                Prioritized placement actions based on your profile, deadlines, and upcoming rounds
              </p>
            </div>
          </div>
          <Badge variant={nextActions.length ? 'warning' : 'success'}>
            {nextActions.length} action{nextActions.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        {nextActions.length > 0 ? (
          <div className="space-y-2.5">
            {nextActions.map((action) => (
              <div
                key={action.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-paper border border-ink/10 hover:border-moss/40 transition"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={action.priority === 'HIGH' ? 'danger' : 'warning'} className="text-[10px]">
                      {action.priority}
                    </Badge>
                    <p className="text-sm font-black text-ink">{action.title}</p>
                  </div>
                  <p className="text-xs text-ink/65">{action.description}</p>
                </div>
                <Button
                  size="sm"
                  variant={action.priority === 'HIGH' ? 'primary' : 'secondary'}
                  onClick={() => navigate(action.href)}
                  icon={ArrowRight}
                  className="shrink-0"
                >
                  {action.ctaLabel}
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-moss/5 border border-moss/20 text-sm font-semibold text-moss flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>You are caught up! No urgent placement actions right now.</span>
          </div>
        )}
      </Card>

      {/* Profile Readiness Banner (compact when < 100%) */}
      {profileCompleteness.percent < 100 && (
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-moss" />
              <p className="text-sm font-black text-ink">
                Smart Student Profile Completeness: {profileCompleteness.percent}%
              </p>
            </div>
            <Link to="/profile" className="text-xs font-bold text-moss hover:underline">
              Complete Profile →
            </Link>
          </div>
          <ProgressBar progress={profileCompleteness.percent} color="moss" />
        </Card>
      )}

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <MetricCard title="New Drives" value={metrics.newDrivesCount ?? 0} color="info" icon={Compass} />
        <MetricCard title="Eligible" value={metrics.eligibleDrivesCount ?? 0} color="success" icon={Target} />
        <MetricCard title="Deadlines (7d)" value={metrics.upcomingDeadlinesCount ?? 0} color="warning" icon={Clock} />
        <MetricCard title="Submitted" value={metrics.applicationsSubmittedCount ?? 0} color="primary" icon={ClipboardCheck} />
        <MetricCard title="Assessments" value={metrics.assessmentsCount ?? 0} color="warning" icon={FileCheck2} />
        <MetricCard title="Interviews" value={metrics.interviewsCount ?? 0} color="info" icon={CalendarClock} />
        <MetricCard title="Selected" value={metrics.selectedCount ?? 0} color="success" icon={Award} />
      </div>

      {/* Two-Column Action Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Eligible Opportunities */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-ink">Eligible Opportunities</h2>
              <p className="text-xs text-ink/60">Drives matching your branch, CGPA, backlogs, and placement status</p>
            </div>
            <Link to="/internships" className="text-xs font-bold text-moss hover:underline">
              View All →
            </Link>
          </div>

          {eligibleDrives.length > 0 ? (
            <div className="space-y-3">
              {eligibleDrives.map((drive) => (
                <div
                  key={drive._id}
                  onClick={() => navigate(`/internships/${drive._id}`)}
                  className="p-3.5 rounded-lg bg-paper border border-ink/10 hover:border-moss cursor-pointer transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-moss">{drive.company}</p>
                    <p className="font-black text-ink text-sm truncate">{drive.title}</p>
                    <p className="text-xs text-ink/60 mt-0.5">
                      {drive.packageOrStipend || drive.location || 'Details inside'}
                      {drive.deadline ? ` • Due ${formatDate(drive.deadline)}` : ''}
                    </p>
                  </div>
                  <Badge variant={drive.application ? 'info' : 'success'} className="shrink-0">
                    {drive.application?.status || 'Eligible'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-lg bg-paper text-sm text-ink/60">
              No verified eligible drives yet. Complete your Student Profile or verify ingested placement drives.
            </div>
          )}
        </Card>

        {/* Upcoming Deadlines */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-ink">Upcoming Deadlines</h2>
              <p className="text-xs text-ink/60">Open registrations sorted by soonest closing date</p>
            </div>
            <Link to="/calendar" className="text-xs font-bold text-moss hover:underline">
              Calendar →
            </Link>
          </div>

          {upcomingDeadlines.length > 0 ? (
            <div className="space-y-3">
              {upcomingDeadlines.map((drive) => (
                <div
                  key={drive._id}
                  onClick={() => navigate(`/internships/${drive._id}`)}
                  className="p-3.5 rounded-lg bg-paper border border-ink/10 hover:border-coral/40 cursor-pointer transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink/60">{drive.company}</p>
                    <p className="font-black text-ink text-sm truncate">{drive.title}</p>
                    <p className="text-xs text-coral font-semibold mt-0.5">
                      Closes: {new Date(drive.deadline).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                  </div>
                  <Badge variant={drive.isUrgent ? 'danger' : 'warning'} className="shrink-0">
                    {drive.isUrgent ? 'Closing Soon' : 'Upcoming'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-lg bg-paper text-sm text-ink/60">
              No pending open deadlines right now.
            </div>
          )}
        </Card>

        {/* Upcoming Assessments & Interviews */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-ink">Assessments & Interviews</h2>
              <p className="text-xs text-ink/60">Your upcoming scheduled tests, rounds, and PPTs</p>
            </div>
            <Link to="/calendar" className="text-xs font-bold text-moss hover:underline">
              Manage →
            </Link>
          </div>

          {upcomingSchedule.length > 0 ? (
            <div className="space-y-3">
              {upcomingSchedule.map((ev) => (
                <div key={ev._id} className="p-3.5 rounded-lg bg-paper border border-ink/10 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-moss">{ev.company || 'Placement Event'}</p>
                    <p className="font-black text-ink text-sm truncate">{ev.title}</p>
                    <p className="text-xs text-ink/60 mt-0.5">
                      {new Date(ev.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                  </div>
                  <Badge variant="info" className="shrink-0">{ev.eventType.replace('_', ' ')}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-lg bg-paper text-sm text-ink/60">
              No assessments or interviews scheduled yet. Add rounds in the Placement Calendar.
            </div>
          )}
        </Card>

        {/* New Placement Drives & Results */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-ink">
                {recentResults.length > 0 ? 'Selection Results & New Drives' : 'Latest Placement Drives'}
              </h2>
              <p className="text-xs text-ink/60">Recently added drives and application outcomes</p>
            </div>
            <Link to="/tracker" className="text-xs font-bold text-moss hover:underline">
              Tracker →
            </Link>
          </div>

          {recentResults.length > 0 && (
            <div className="space-y-2 mb-4">
              {recentResults.map((res) => (
                <div
                  key={res._id}
                  onClick={() => navigate(`/internships/${res.internshipId}`)}
                  className="p-3 rounded-lg border border-ink/10 bg-paper cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-black text-ink">{res.company} — {res.title}</p>
                    {res.resultNotes && <p className="text-xs text-ink/60">{res.resultNotes}</p>}
                  </div>
                  <Badge variant={res.status === 'SELECTED' ? 'success' : 'danger'}>
                    {res.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {newDrives.length > 0 ? (
            <div className="space-y-2.5">
              {newDrives.slice(0, 4).map((drive) => (
                <div
                  key={drive._id}
                  onClick={() => navigate(`/internships/${drive._id}`)}
                  className="p-3 rounded-lg bg-paper border border-ink/10 hover:border-ink/25 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink/60">{drive.company}</p>
                    <p className="text-sm font-black text-ink truncate">{drive.title}</p>
                  </div>
                  {drive.verificationStatus === 'NEEDS_REVIEW' ? (
                    <Badge variant="warning" className="shrink-0">
                      <AlertTriangle className="w-3 h-3 inline mr-1" />
                      Verify
                    </Badge>
                  ) : (
                    <Badge variant="neutral" className="shrink-0">{drive.source === 'College Placement Cell' ? 'College' : 'Catalog'}</Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink/60">No drives available yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
