import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FileUp,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { assistantApi } from '../api/queries';
import Card from './Card';
import Badge from './Badge';
import Button from './Button';
import ErrorBanner from './ErrorBanner';

const STATUS_BADGE = {
  READY: { label: 'Ready', variant: 'success' },
  NEEDS_PROFILE_DATA: { label: 'Needs Profile Info', variant: 'warning' },
  MANUAL_UPLOAD: { label: 'Manual Upload', variant: 'info' },
  USER_CHOICE: { label: 'Your Choice', variant: 'neutral' },
};

export default function ApplicationAssistantPanel({ drive }) {
  const queryClient = useQueryClient();
  const [formText, setFormText] = useState('');
  const [mappedFields, setMappedFields] = useState([]);
  const [summary, setSummary] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [reviewedChecked, setReviewedChecked] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const { data: packetData } = useQuery({
    queryKey: ['assistant-packet', drive?._id],
    queryFn: () => assistantApi.getProfilePacket(drive?._id || ''),
    enabled: Boolean(drive?._id),
  });

  const prepareMutation = useMutation({
    mutationFn: (payload) => assistantApi.prepare(payload),
    onSuccess: (data, variables) => {
      setError('');
      setMappedFields(data.mappedFields || []);
      setSummary(data.summary || null);
      if (variables?.saveDraft) {
        setSavedNotice('Reviewed answers saved to your application tracker.');
        queryClient.invalidateQueries({ queryKey: ['applications'] });
        queryClient.invalidateQueries({ queryKey: ['internship', drive?._id] });
        setTimeout(() => setSavedNotice(''), 4000);
      }
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Could not map form questions');
    },
  });

  const handleCopy = async (key, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      setError('Clipboard copy was blocked by the browser.');
    }
  };

  const packet = packetData?.packet;
  const quickCopyItems = packet
    ? [
        { key: 'fullName', label: 'Full Name', value: packet.identity.fullName },
        { key: 'prn', label: 'PRN Number', value: packet.identity.prn },
        { key: 'collegeEmail', label: 'College Email', value: packet.identity.collegeEmail },
        { key: 'mobile10', label: 'Mobile (10 digits)', value: packet.identity.mobile10Digit },
        { key: 'collegeName', label: 'College Name', value: packet.identity.collegeName },
        { key: 'branch', label: 'Branch / Specialization', value: packet.academics.branch },
        { key: 'cgpa', label: 'CGPA', value: packet.academics.cgpa },
        { key: 'aggregate', label: 'Aggregate %', value: packet.academics.aggregatePercent },
        { key: 'tenth', label: '10th %', value: packet.academics.tenthPercent },
        { key: 'twelfth', label: '12th %', value: packet.academics.twelfthPercent },
        { key: 'github', label: 'GitHub', value: packet.links.github },
        { key: 'leetcode', label: 'LeetCode URL', value: packet.links.leetcode },
        { key: 'leetcodeCount', label: 'LeetCode Solved', value: packet.codingStats.leetcodeSolvedCount },
        { key: 'hackerrank', label: 'HackerRank URL', value: packet.links.hackerrank },
        { key: 'linkedin', label: 'LinkedIn', value: packet.links.linkedin },
        { key: 'portfolio', label: 'Portfolio', value: packet.links.portfolio },
      ]
    : [];

  const narrativeItems = packet
    ? [
        { key: 'skills', label: 'Skills (JD-Prioritized)', value: packet.narratives.skills },
        { key: 'projects', label: 'Projects Summary', value: packet.narratives.projects },
        { key: 'techAch', label: 'Technical Achievements', value: packet.narratives.technicalAchievements },
        { key: 'persAch', label: 'Personal Achievements', value: packet.narratives.personalAchievements },
        { key: 'certs', label: 'Certifications & Courses', value: packet.narratives.certifications },
      ]
    : [];

  const handleMapForm = () => {
    setReviewedChecked(false);
    prepareMutation.mutate({ driveId: drive?._id, formText, saveDraft: false });
  };

  const handleSaveAndOpen = () => {
    prepareMutation.mutate({
      driveId: drive?._id,
      formText,
      questions: mappedFields.map((m) => ({ question: m.question, required: m.required })),
      reviewedAnswers: mappedFields,
      saveDraft: true,
    });
    if (drive?.applyLink) {
      window.open(drive.applyLink, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-moss/10 text-moss grid place-items-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-ink">Smart Application Assistant</h2>
            <p className="text-xs text-ink/60">
              One-click copy packet and Google Form question mapper. You always review before submitting.
            </p>
          </div>
        </div>
        {packet?.recommendedResume && (
          <Badge variant={packet.recommendedResume.approved ? 'success' : 'warning'}>
            Resume v{packet.recommendedResume.versionNumber}{' '}
            {packet.recommendedResume.approved ? 'Approved' : 'Unapproved'}
          </Badge>
        )}
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError('')} />}
      {savedNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/10 px-4 py-2.5 text-xs font-semibold text-moss">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Quick-Copy Profile Packet */}
      {packet && (
        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {quickCopyItems.map((item) => {
              const hasVal = item.value !== '' && item.value !== null && item.value !== undefined;
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-paper border border-ink/10"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-ink/50">{item.label}</p>
                    <p className="text-xs font-semibold text-ink truncate">
                      {hasVal ? String(item.value) : 'Not set'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!hasVal}
                    onClick={() => handleCopy(item.key, item.value)}
                    className="p-1.5 rounded-md text-ink/60 hover:text-moss hover:bg-moss/10 disabled:opacity-30 shrink-0 transition"
                    title={`Copy ${item.label}`}
                  >
                    {copiedKey === item.key ? (
                      <Check className="w-3.5 h-3.5 text-moss" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {narrativeItems.map((item) => (
              <div key={item.key} className="p-3 rounded-lg bg-paper border border-ink/10">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-bold uppercase text-ink/60">{item.label}</p>
                  <button
                    type="button"
                    disabled={!item.value}
                    onClick={() => handleCopy(item.key, item.value)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-moss hover:underline disabled:opacity-30"
                  >
                    {copiedKey === item.key ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === item.key ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs text-ink/80 whitespace-pre-wrap line-clamp-3">
                  {item.value || 'Not added in Student Profile yet.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Google Form Question Mapper */}
      <div className="pt-5 border-t border-ink/10 space-y-4">
        <div>
          <h3 className="text-sm font-black text-ink mb-1">Map Google Form Questions</h3>
          <p className="text-xs text-ink/60">
            Open the Google Form, copy its questions (`Ctrl+A` → `Ctrl+C`), and paste below to auto-map every field from your profile.
          </p>
        </div>

        <textarea
          rows={5}
          value={formText}
          onChange={(e) => setFormText(e.target.value)}
          placeholder="Paste Google Form questions here (e.g., University PRN Number, Mobile Number - 10 digits only, Project information, LeetCode Score, Updated Resume...)"
          className="w-full px-3 py-2 text-xs rounded-lg border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={handleMapForm}
            isLoading={prepareMutation.isPending}
            disabled={!formText.trim()}
            icon={Sparkles}
            size="sm"
          >
            Map Form Fields
          </Button>
          {summary && (
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <Badge variant="success">{summary.readyCount} Ready</Badge>
              {summary.needsProfileCount > 0 && (
                <Badge variant="warning">{summary.needsProfileCount} Missing in Profile</Badge>
              )}
              {summary.manualUploadCount > 0 && (
                <Badge variant="info">{summary.manualUploadCount} File Uploads</Badge>
              )}
              {summary.userChoiceCount > 0 && (
                <Badge variant="neutral">{summary.userChoiceCount} Your Choice</Badge>
              )}
            </div>
          )}
        </div>

        {mappedFields.length > 0 && (
          <div className="space-y-3 pt-2">
            {mappedFields.map((field, idx) => {
              const badgeMeta = STATUS_BADGE[field.status] || STATUS_BADGE.USER_CHOICE;
              return (
                <div key={idx} className="p-3 rounded-lg border border-ink/15 bg-paper/70 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-black text-ink">
                      {field.question}
                      {field.required && <span className="text-coral ml-1">*</span>}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-ink/50">{field.source}</span>
                      <Badge variant={badgeMeta.variant} className="text-[10px]">
                        {badgeMeta.label}
                      </Badge>
                    </div>
                  </div>

                  {field.fieldType === 'FILE_UPLOAD' ? (
                    <div className="flex items-center gap-2 text-xs text-ink/75 bg-white px-3 py-2 rounded border border-ink/10">
                      <FileUp className="w-4 h-4 text-moss shrink-0" />
                      <span>{field.note || field.suggestedValue}</span>
                    </div>
                  ) : (
                    <div className="flex gap-2 items-start">
                      <textarea
                        rows={field.suggestedValue.includes('\n') ? 3 : 1}
                        value={field.suggestedValue}
                        onChange={(e) =>
                          setMappedFields((prev) =>
                            prev.map((m, i) => (i === idx ? { ...m, suggestedValue: e.target.value } : m))
                          )
                        }
                        placeholder={field.note || 'Enter response...'}
                        className="flex-1 px-2.5 py-1.5 text-xs rounded border border-ink/20 bg-white text-ink"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={!field.suggestedValue}
                        onClick={() => handleCopy(`field-${idx}`, field.suggestedValue)}
                      >
                        {copiedKey === `field-${idx}` ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  )}

                  {field.note && field.fieldType !== 'FILE_UPLOAD' && (
                    <p className="text-[11px] text-ink/60">{field.note}</p>
                  )}
                </div>
              );
            })}

            {/* Mandatory Review Before Submission */}
            <div className="p-4 rounded-lg border border-moss/30 bg-moss/5 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={reviewedChecked}
                  onChange={(e) => setReviewedChecked(e.target.checked)}
                  className="mt-0.5 accent-moss"
                />
                <span>
                  I have reviewed all mapped answers, verified any missing fields, and confirmed my tailored resume PDF before submitting the form.
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={drive?.applyLink ? ExternalLink : ShieldCheck}
                  disabled={!reviewedChecked}
                  isLoading={prepareMutation.isPending}
                  onClick={handleSaveAndOpen}
                >
                  {drive?.applyLink ? 'Save Review & Open Google Form' : 'Save Reviewed Answers'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
