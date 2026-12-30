import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { analyticsApi } from '../api/queries';
import Card from '../components/Card';
import MetricCard from '../components/MetricCard';
import Badge from '../components/Badge';
import LoadingState from '../components/LoadingState';
import Breadcrumbs from '../components/Breadcrumbs';

export function Analytics() {
  const { data: analyticsData, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: analyticsApi.get,
  });

  const analytics = analyticsData?.analytics || {};

  if (isLoading) return <LoadingState message="Loading analytics..." />;

  const {
    totalApplications = 0,
    interviewRate = 0,
    offerRate = 0,
    matchScoreEffectiveness = 0,
    topPerformingSkills = [],
    byStage = [],
    eligibilityBreakdown = {},
    recommendationNote = '',
  } = analytics;

  const handleExportReport = () => {
    const lines = [
      'CareerPilot AI — Placement Analytics Report',
      `Generated: ${new Date().toLocaleString()}`,
      '',
      `Total Tracked Drives: ${totalApplications}`,
      `Assessment / Interview Conversion Rate: ${Math.round(interviewRate)}%`,
      `Selection Rate: ${Math.round(offerRate)}%`,
      `Match Score Effectiveness: ${Math.round(matchScoreEffectiveness)}`,
      '',
      'Eligibility Breakdown:',
      `  Eligible: ${eligibilityBreakdown.eligible ?? 0}`,
      `  Needs Verification: ${eligibilityBreakdown.needsVerification ?? 0}`,
      `  Not Eligible: ${eligibilityBreakdown.notEligible ?? 0}`,
      '',
      'Pipeline Stages:',
      ...(byStage.length ? byStage.map((s) => `  ${s.stage}: ${s.count}`) : ['  None']),
      '',
      'Top Performing Skills:',
      ...(topPerformingSkills.length
        ? topPerformingSkills.map((s, i) => `  ${i + 1}. ${s.skill} (${s.count} positions)`)
        : ['  None recorded yet']),
      '',
      `Recommendation: ${recommendationNote || 'N/A'}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerpilot-placement-report-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs items={[{ label: 'Dashboard', href: '/' }, { label: 'Placement Analytics' }]} />

      <div>
        <h1 className="text-3xl font-black text-ink mb-1">Placement Analytics</h1>
        <p className="text-ink/60">Track your eligibility coverage, placement funnel, and selection conversion</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Tracked Drives" value={totalApplications} color="primary" icon={Users} />
        <MetricCard title="Interview / OA Rate" value={`${Math.round(interviewRate)}%`} color="info" icon={CheckCircle} />
        <MetricCard title="Selection Rate" value={`${Math.round(offerRate)}%`} color="success" icon={TrendingUp} />
        <MetricCard title="Avg Resume Fit" value={`${Math.round(matchScoreEffectiveness)}%`} color="warning" icon={AlertCircle} />
      </div>

      {/* Pipeline Funnel + Eligibility Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {byStage.length > 0 && (
          <Card>
            <h2 className="text-xl font-black text-ink mb-4">Placement Pipeline Funnel</h2>
            <div className="space-y-3">
              {byStage.map((item) => {
                const pct = totalApplications > 0 ? Math.round((item.count / totalApplications) * 100) : 0;
                return (
                  <div key={item.stage} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-ink">
                      <span>{item.stage}</span>
                      <span>{item.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-ink/10 rounded-full overflow-hidden">
                      <div className="h-full bg-moss rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Card>
          <h2 className="text-xl font-black text-ink mb-4">Drive Eligibility Breakdown</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-paper border border-ink/10">
              <p className="text-xs font-bold uppercase text-ink/55">Total Drives</p>
              <p className="text-2xl font-black text-ink mt-1">{eligibilityBreakdown.totalDrives ?? 0}</p>
            </div>
            <div className="p-3 rounded-lg bg-paper border border-ink/10">
              <p className="text-xs font-bold uppercase text-ink/55">College Cell Drives</p>
              <p className="text-2xl font-black text-moss mt-1">{eligibilityBreakdown.collegeDrives ?? 0}</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-bold uppercase text-emerald-700">Eligible</p>
              <p className="text-2xl font-black text-emerald-800 mt-1">{eligibilityBreakdown.eligible ?? 0}</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-xs font-bold uppercase text-amber-700">Needs Verification</p>
              <p className="text-2xl font-black text-amber-800 mt-1">{eligibilityBreakdown.needsVerification ?? 0}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Recommendation */}
      {recommendationNote && (
        <Card className="border-l-4 border-moss bg-moss/5">
          <h3 className="text-lg font-black text-ink mb-1">Next-Step Recommendation</h3>
          <p className="text-ink/75 leading-relaxed text-sm">{recommendationNote}</p>
        </Card>
      )}

      {/* Top Performing Skills */}
      {topPerformingSkills.length > 0 && (
        <Card>
          <h2 className="text-xl font-black text-ink mb-4">Top Performing Skills in Interviews</h2>
          <div className="space-y-3">
            {topPerformingSkills.map((skill, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-moss/10 flex items-center justify-center">
                    <span className="text-sm font-black text-moss">{idx + 1}</span>
                  </div>
                  <div>
                    <p className="font-bold text-ink">{skill.skill}</p>
                    <p className="text-xs text-ink/60">
                      Matched in {skill.count} interview/selected drive{skill.count > 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <Badge variant="success">{skill.count}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Export */}
      <Card className="text-center py-6">
        <p className="text-sm text-ink/60 mb-3">Export your placement analytics summary for your records</p>
        <button
          type="button"
          onClick={handleExportReport}
          className="px-6 py-2.5 bg-moss text-white font-bold rounded-lg hover:bg-moss/90 transition text-sm"
        >
          Export Report
        </button>
      </Card>
    </div>
  );
}
