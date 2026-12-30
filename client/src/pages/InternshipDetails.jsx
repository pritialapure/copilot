import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  ExternalLink as ExternalLinkIcon,
  FileText,
  Mail,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Upload,
  XCircle,
} from 'lucide-react';
import client from '../api/client';
import { applicationMaterialApi, internshipApi, profileApi } from '../api/queries';
import ApplicationAssistantPanel from '../components/ApplicationAssistantPanel';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Field from '../components/Field';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import Breadcrumbs from '../components/Breadcrumbs';
import { cx, formatDate, truncate } from '../utils/format';

const PLACEMENT_RESTRICTION_LABELS = {
  NONE: 'Open to all eligible students',
  UNPLACED_ONLY: 'Only unplaced students can apply',
  NO_INTERNSHIP_OFFER: 'Only students without an internship offer can apply',
  UNKNOWN: 'Verify placement restriction in email',
};

function toDateInputValue(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 16);
}

export function InternshipDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState('');
  const [verifiedBanner, setVerifiedBanner] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');
  const [generatingResume, setGeneratingResume] = useState(false);
  const [approvingResume, setApprovingResume] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [selectedBaseResumeId, setSelectedBaseResumeId] = useState('');
  const [customJdText, setCustomJdText] = useState('');
  const [jdNotice, setJdNotice] = useState('');
  const [editingContent, setEditingContent] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [showEmailRef, setShowEmailRef] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyForm, setVerifyForm] = useState(null);
  const jdFileInputRef = useRef(null);

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: profileApi.get,
  });

  const { data: driveData, isLoading: driveLoading } = useQuery({
    queryKey: ['internship', id],
    queryFn: async () => {
      const res = await internshipApi.get(id);
      return res.drive || res.internship;
    },
    enabled: !!id,
  });

  const { data: resumeVersions, isLoading: versionsLoading } = useQuery({
    queryKey: ['resume-versions', id],
    queryFn: async () => {
      const res = await applicationMaterialApi.list(id);
      return res.resumeVersions || [];
    },
    enabled: !!id,
  });

  const { data: skillGap } = useQuery({
    queryKey: ['skill-gap', id],
    queryFn: async () => {
      try {
        const res = await client.get(`/skill-gap/${id}`);
        return res.data.skillGap;
      } catch {
        return null;
      }
    },
    enabled: !!id,
  });

  const drive = driveData;
  const studentProfile = profileData?.profile;
  const savedBaseResumes = Array.isArray(studentProfile?.resumes) ? studentProfile.resumes : [];
  const driveVersions = Array.isArray(resumeVersions) ? resumeVersions : [];
  const resumeVersion =
    driveVersions.find((v) => v._id === selectedVersionId) ||
    driveVersions[0] ||
    null;

  useEffect(() => {
    if (resumeVersion) {
      setDraftContent(resumeVersion.content || '');
      setEditingContent(false);
    }
  }, [resumeVersion?._id]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) window.URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  useEffect(() => {
    if (drive && showVerifyModal) {
      setVerifyForm({
        company: drive.company || '',
        title: drive.title || '',
        rolesText: (drive.roles || []).join(', '),
        driveType: drive.driveType || 'INTERNSHIP',
        location: drive.location || '',
        workMode: drive.workMode || '',
        packageOrStipend: drive.packageOrStipend || '',
        duration: drive.duration || '',
        deadline: toDateInputValue(drive.deadline),
        applyLink: drive.applyLink || '',
        jdLink: drive.jdLink || '',
        degreesText: (drive.eligibility?.degrees || []).join(', '),
        branchesText: (drive.eligibility?.branches || []).join(', '),
        graduationYearsText: (drive.eligibility?.graduationYears || []).join(', '),
        minCgpa: drive.eligibility?.minCgpa ?? '',
        maxActiveBacklogs: drive.eligibility?.maxActiveBacklogs ?? '',
        placementRestriction: drive.eligibility?.placementRestriction || 'NONE',
        bondPeriod: drive.bondDetails?.period || '',
        bondAmount: drive.bondDetails?.amount || '',
        roundsText: (drive.selectionRounds || []).map((r) => r.name).join('\n'),
      });
    }
  }, [drive, showVerifyModal]);

  const verifyMutation = useMutation({
    mutationFn: (payload) => internshipApi.verify(id, payload),
    onSuccess: () => {
      setShowVerifyModal(false);
      setError('');
      setVerifiedBanner('Drive details verified and saved.');
      queryClient.invalidateQueries({ queryKey: ['internship', id] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      setTimeout(() => setVerifiedBanner(''), 4000);
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Failed to verify drive');
    },
  });

  const handleSaveVerification = () => {
    if (!verifyForm) return;
    verifyMutation.mutate({
      company: verifyForm.company,
      title: verifyForm.title,
      roles: verifyForm.rolesText.split(',').map((s) => s.trim()).filter(Boolean),
      driveType: verifyForm.driveType,
      location: verifyForm.location,
      workMode: verifyForm.workMode,
      packageOrStipend: verifyForm.packageOrStipend,
      duration: verifyForm.duration,
      deadline: verifyForm.deadline || null,
      applyLink: verifyForm.applyLink,
      jdLink: verifyForm.jdLink,
      bondDetails: {
        period: verifyForm.bondPeriod,
        amount: verifyForm.bondAmount,
      },
      eligibility: {
        degrees: verifyForm.degreesText.split(',').map((s) => s.trim()).filter(Boolean),
        branches: verifyForm.branchesText.split(',').map((s) => s.trim()).filter(Boolean),
        graduationYears: verifyForm.graduationYearsText
          .split(',')
          .map((s) => Number(s.trim()))
          .filter(Number.isFinite),
        minCgpa: verifyForm.minCgpa === '' ? null : Number(verifyForm.minCgpa),
        maxActiveBacklogs: verifyForm.maxActiveBacklogs === '' ? null : Number(verifyForm.maxActiveBacklogs),
        placementRestriction: verifyForm.placementRestriction,
      },
      selectionRounds: verifyForm.roundsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name })),
      verificationStatus: 'VERIFIED',
    });
  };

  const handleDownloadPdf = async () => {
    if (!resumeVersion) return;
    setDownloadingPdf(true);
    try {
      const blob = await applicationMaterialApi.fetchPdfBlob(resumeVersion._id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `careerpilot-${drive?.company?.toLowerCase().replace(/\s+/g, '-')}-v${resumeVersion.versionNumber || 1}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePreviewPdf = async () => {
    if (!resumeVersion) return;
    setPreviewingPdf(true);
    setError('');
    try {
      const blob = await applicationMaterialApi.fetchPdfBlob(resumeVersion._id);
      if (pdfPreviewUrl) window.URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(window.URL.createObjectURL(blob));
    } catch {
      setError('Failed to load PDF preview');
    } finally {
      setPreviewingPdf(false);
    }
  };

  const handleJdPdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setJdNotice('');
    try {
      const res = await applicationMaterialApi.parseJdPdf(file, id, true);
      setCustomJdText(res.jdText || '');
      setJdNotice(`Extracted JD text and ${res.skillsExtracted?.length || 0} skills from "${file.name}".`);
      queryClient.invalidateQueries({ queryKey: ['internship', id] });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to parse JD PDF');
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerateResume = async () => {
    setGeneratingResume(true);
    setError('');
    try {
      const res = await applicationMaterialApi.generate({
        internshipId: id,
        baseResumeId: selectedBaseResumeId,
        jdText: customJdText,
      });
      if (res?.resumeVersion?._id) {
        setSelectedVersionId(res.resumeVersion._id);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['resume-versions', id] }),
        queryClient.invalidateQueries({ queryKey: ['applications'] }),
      ]);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate resume');
    } finally {
      setGeneratingResume(false);
    }
  };

  const handleSaveEditedContent = async () => {
    if (!resumeVersion) return;
    setSavingDraft(true);
    setError('');
    try {
      await applicationMaterialApi.update(resumeVersion._id, { content: draftContent });
      setEditingContent(false);
      await queryClient.invalidateQueries({ queryKey: ['resume-versions', id] });
    } catch {
      setError('Failed to save resume edits');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApproveResume = async () => {
    if (!resumeVersion) return;
    setApprovingResume(true);
    setError('');
    try {
      await applicationMaterialApi.approve(resumeVersion._id);
      await queryClient.invalidateQueries({ queryKey: ['resume-versions', id] });
    } catch {
      setError('Failed to approve resume');
    } finally {
      setApprovingResume(false);
    }
  };

  if (driveLoading || versionsLoading) return <LoadingState message="Loading placement drive..." />;

  if (!drive) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-coral mx-auto mb-4" />
          <h2 className="text-xl font-black mb-2">Placement drive not found</h2>
          <p className="text-ink/60 mb-6">The requested placement drive does not exist.</p>
          <Button onClick={() => navigate('/internships')} variant="primary" className="w-full">
            Back to Placement Drives
          </Button>
        </Card>
      </div>
    );
  }

  const matchedSkills = drive.match?.matchedSkills || [];
  const missingSkills = drive.match?.missingSkills || [];
  const matchScore = drive.match?.score || 0;
  const hasEmailRef = Boolean(drive.emailReference?.subject || drive.emailReference?.rawText);

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs
        items={[
          { label: 'Dashboard', href: '/' },
          { label: 'Placement Drives', href: '/internships' },
          { label: `${drive.company} — ${drive.title}` },
        ]}
      />

      {error && <ErrorBanner message={error} onClose={() => setError('')} />}
      {verifiedBanner && (
        <div className="flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/10 px-4 py-3 text-sm font-semibold text-moss">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{verifiedBanner}</span>
        </div>
      )}

      {/* Verification Banner */}
      {drive.verificationStatus === 'NEEDS_REVIEW' && (
        <Card className="border-l-4 border-gold bg-gold/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-gold shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-ink">Verify Extracted Placement Details</p>
                <p className="text-sm text-ink/70">
                  Some fields from the placement email could not be confirmed automatically
                  {drive.missingFields?.length ? ` (Missing: ${drive.missingFields.join(', ')})` : ''}.
                  Check the original email or JD and confirm before applying.
                </p>
              </div>
            </div>
            <Button onClick={() => setShowVerifyModal(true)} variant="primary" size="sm" icon={Edit3}>
              Review & Verify
            </Button>
          </div>
        </Card>
      )}

      {/* Header Card */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-6">
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-moss">{drive.company}</span>
              <Badge variant="neutral">{drive.driveType || 'INTERNSHIP'}</Badge>
              <Badge variant={drive.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                {drive.verificationStatus === 'VERIFIED' ? 'Verified' : 'Needs Review'}
              </Badge>
            </div>
            <h1 className="text-3xl font-black text-ink">
              {drive.roles?.length > 1 ? drive.roles.join(' / ') : drive.title}
            </h1>
            <p className="text-ink/65 max-w-2xl">{truncate(drive.description, 240)}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button onClick={() => setShowVerifyModal(true)} variant="secondary" size="sm" icon={Edit3}>
              Edit / Verify
            </Button>
            <div
              className={cx(
                'px-5 py-3 rounded-lg font-black text-center',
                matchScore >= 80 ? 'bg-emerald-100 text-emerald-700' :
                matchScore >= 60 ? 'bg-blue-100 text-blue-700' :
                'bg-amber-100 text-amber-700'
              )}
            >
              <p className="text-2xl">{matchScore}%</p>
              <p className="text-xs font-semibold">Resume Fit</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-ink/10">
          <div>
            <p className="text-xs font-bold uppercase text-ink/55 mb-1">Package / Stipend</p>
            <p className="font-semibold text-ink text-sm">{drive.packageOrStipend || 'Not specified'}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-ink/55 mb-1">Location & Mode</p>
            <p className="font-semibold text-ink text-sm">
              {drive.location || 'Not specified'}{drive.workMode ? ` (${drive.workMode})` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-ink/55 mb-1">Duration</p>
            <p className="font-semibold text-ink text-sm">{drive.duration || 'Not specified'}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-ink/55 mb-1">Deadline</p>
            <p className="font-semibold text-ink text-sm">{formatDate(drive.deadline)}</p>
          </div>
        </div>

        {(drive.applyLink || drive.jdLink) && (
          <div className="flex flex-wrap gap-3 pt-4 mt-4 border-t border-ink/10">
            {drive.applyLink && (
              <Button
                onClick={() => window.open(drive.applyLink, '_blank')}
                variant="primary"
                size="sm"
                icon={ExternalLinkIcon}
              >
                Open Application / Google Form
              </Button>
            )}
            {drive.jdLink && (
              <Button
                onClick={() => window.open(drive.jdLink, '_blank')}
                variant="secondary"
                size="sm"
                icon={FileText}
              >
                View Job Description (Drive)
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Eligibility Check Verdict */}
      {drive.eligibilityCheck && (
        <Card
          className={cx(
            'border-l-4',
            drive.eligibilityCheck.status === 'ELIGIBLE'
              ? 'border-moss bg-moss/5'
              : drive.eligibilityCheck.status === 'NOT_ELIGIBLE'
                ? 'border-coral bg-coral/5'
                : 'border-gold bg-gold/5'
          )}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              {drive.eligibilityCheck.status === 'ELIGIBLE' ? (
                <CheckCircle2 className="w-6 h-6 text-moss shrink-0" />
              ) : drive.eligibilityCheck.status === 'NOT_ELIGIBLE' ? (
                <XCircle className="w-6 h-6 text-coral shrink-0" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-gold shrink-0" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-ink">Eligibility Check</h2>
                  <Badge
                    variant={
                      drive.eligibilityCheck.status === 'ELIGIBLE'
                        ? 'success'
                        : drive.eligibilityCheck.status === 'NOT_ELIGIBLE'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {drive.eligibilityCheck.status === 'ELIGIBLE'
                      ? 'Eligible'
                      : drive.eligibilityCheck.status === 'NOT_ELIGIBLE'
                        ? 'Not Eligible'
                        : 'Needs Verification'}
                  </Badge>
                </div>
                <p className="text-sm text-ink/75 mt-1">{drive.eligibilityCheck.summary}</p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button onClick={() => navigate('/profile')} variant="secondary" size="sm">
                Update Profile
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {drive.eligibilityCheck.reasons?.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-ink/10 text-xs"
              >
                {item.status === 'PASS' ? (
                  <CheckCircle2 className="w-4 h-4 text-moss shrink-0 mt-0.5" />
                ) : item.status === 'FAIL' ? (
                  <XCircle className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-bold text-ink">{item.criterion}</p>
                  <p className="text-ink/70 mt-0.5">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Eligibility Criteria & Bond */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-xl font-black text-ink mb-4">Extracted Eligibility Criteria</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Eligible Degrees</p>
              <p className="font-semibold text-ink">
                {drive.eligibility?.degrees?.length ? drive.eligibility.degrees.join(', ') : 'Not specified'}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Eligible Batch</p>
              <p className="font-semibold text-ink">
                {drive.eligibility?.graduationYears?.length ? drive.eligibility.graduationYears.join(', ') : 'Not specified'}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Eligible Branches</p>
              {drive.eligibility?.branches?.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {drive.eligibility.branches.map((b) => (
                    <Badge key={b} variant="primary">{b}</Badge>
                  ))}
                </div>
              ) : (
                <p className="font-semibold text-ink">{drive.eligibility?.branchNotes || 'Not specified'}</p>
              )}
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Minimum CGPA</p>
              <p className="font-semibold text-ink">
                {drive.eligibility?.minCgpa !== null && drive.eligibility?.minCgpa !== undefined
                  ? drive.eligibility.minCgpa
                  : 'Not specified in email'}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Active Backlogs Allowed</p>
              <p className="font-semibold text-ink">
                {drive.eligibility?.maxActiveBacklogs !== null && drive.eligibility?.maxActiveBacklogs !== undefined
                  ? drive.eligibility.maxActiveBacklogs
                  : 'Not specified in email'}
              </p>
            </div>
            <div className="col-span-2 pt-2 border-t border-ink/10">
              <p className="text-xs font-bold uppercase text-ink/50 mb-1">Placement Policy</p>
              <p className="font-semibold text-ink">
                {PLACEMENT_RESTRICTION_LABELS[drive.eligibility?.placementRestriction || 'NONE']}
              </p>
            </div>
          </div>
        </Card>

        {/* Selection Process & Bond */}
        <Card>
          <h2 className="text-xl font-black text-ink mb-4">Selection Process & Terms</h2>
          {drive.selectionRounds?.length > 0 ? (
            <div className="space-y-2 mb-4">
              {drive.selectionRounds.map((round, idx) => (
                <div key={idx} className="flex items-center gap-3 p-2.5 rounded-lg bg-paper border border-ink/10">
                  <span className="w-6 h-6 rounded-full bg-moss text-white text-xs font-black grid place-items-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-ink">{round.name}</p>
                    {(round.mode || round.scheduledAt) && (
                      <p className="text-xs text-ink/60">
                        {round.mode}{round.scheduledAt ? ` • ${formatDate(round.scheduledAt)}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink/60 mb-4">Selection rounds not specified in the email.</p>
          )}

          {(drive.bondDetails?.period || drive.bondDetails?.amount || drive.bondDetails?.rawText) && (
            <div className="p-3 rounded-lg bg-coral/5 border border-coral/20 text-xs space-y-1">
              <p className="font-black text-coral uppercase">Service / Bond Agreement</p>
              {drive.bondDetails.period && <p className="text-ink"><strong>Period:</strong> {drive.bondDetails.period}</p>}
              {drive.bondDetails.amount && <p className="text-ink"><strong>Amount:</strong> {drive.bondDetails.amount}</p>}
              {!drive.bondDetails.period && !drive.bondDetails.amount && (
                <p className="text-ink whitespace-pre-wrap">{drive.bondDetails.rawText}</p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Original Email Reference */}
      {hasEmailRef && (
        <Card>
          <button
            type="button"
            onClick={() => setShowEmailRef((v) => !v)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <Mail className="w-5 h-5 text-moss" />
              <div>
                <h2 className="text-lg font-black text-ink">Original Placement Email Reference</h2>
                <p className="text-xs text-ink/60">
                  {drive.emailReference?.sender ? `From: ${drive.emailReference.sender}` : 'Preserved email text for verification'}
                </p>
              </div>
            </div>
            {showEmailRef ? <ChevronUp className="w-5 h-5 text-ink/60" /> : <ChevronDown className="w-5 h-5 text-ink/60" />}
          </button>

          {showEmailRef && (
            <div className="mt-4 pt-4 border-t border-ink/10 space-y-2 text-sm">
              {drive.emailReference?.subject && (
                <p className="font-bold text-ink">Subject: {drive.emailReference.subject}</p>
              )}
              {drive.emailReference?.receivedAt && (
                <p className="text-xs text-ink/55">Received: {formatDate(drive.emailReference.receivedAt)}</p>
              )}
              <pre className="p-4 rounded-lg bg-paper border border-ink/10 text-xs text-ink/80 whitespace-pre-wrap font-sans max-h-96 overflow-y-auto">
                {drive.emailReference?.rawText || drive.description}
              </pre>
            </div>
          )}
        </Card>
      )}

      {/* Skills Match */}
      <Card>
        <h2 className="text-xl font-black text-ink mb-4">Skills Match</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 rounded-full bg-emerald-600" />
              <p className="font-bold text-ink">Matched Skills ({matchedSkills.length})</p>
            </div>
            {matchedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {matchedSkills.map((skill, idx) => (
                  <Badge key={idx} variant="success">{skill}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink/60">No matched skills calculated yet</p>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 rounded-full bg-coral" />
              <p className="font-bold text-ink">Missing Skills ({missingSkills.length})</p>
            </div>
            {missingSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {missingSkills.map((skill, idx) => (
                  <Badge key={idx} variant="danger">{skill}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink/60">All listed skills covered!</p>
            )}
          </div>
        </div>
      </Card>

      {/* Skill Gaps */}
      {skillGap && (
        <Card>
          <h2 className="text-xl font-black text-ink mb-4">Skill Development Plan</h2>
          <div className="space-y-4">
            {skillGap.priorities?.map((priority, idx) => (
              <div key={idx} className="border border-ink/10 rounded-lg p-4">
                <div className="flex items-start justify-between mb-2">
                  <p className="font-bold text-ink">{priority.skill}</p>
                  <Badge variant={priority.priority === 'High' ? 'danger' : 'warning'}>
                    {priority.priority} Priority
                  </Badge>
                </div>
                <p className="text-sm text-ink/60 mb-3">{priority.suggestedAction}</p>
                <div className="bg-ink/5 rounded p-3 text-xs text-ink/70">
                  <p className="font-semibold mb-1">Mini Project:</p>
                  <p>{priority.miniProject}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* AI Resume Tailoring Studio */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-black text-ink">AI Resume Tailoring</h2>
            <p className="text-xs text-ink/60">
              Analyzes the JD against your verified profile — prioritizes relevant projects without fabricating skills.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={jdFileInputRef}
              type="file"
              accept=".pdf"
              onChange={handleJdPdfUpload}
              className="hidden"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Upload}
              onClick={() => jdFileInputRef.current?.click()}
            >
              Upload JD PDF
            </Button>
            <Button
              onClick={handleGenerateResume}
              isLoading={generatingResume}
              variant="primary"
              size="sm"
              icon={resumeVersion ? Plus : Sparkles}
            >
              {resumeVersion ? 'Generate New Version' : 'Generate Tailored Resume'}
            </Button>
          </div>
        </div>

        {jdNotice && (
          <div className="mb-4 rounded-lg border border-moss/30 bg-moss/10 px-3 py-2 text-xs font-semibold text-moss">
            {jdNotice}
          </div>
        )}

        {/* Base Resume + Optional JD override */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 p-4 rounded-lg bg-paper border border-ink/10">
          <div>
            <label className="block text-xs font-bold uppercase text-ink/60 mb-1.5">
              Base Resume from Vault
            </label>
            <select
              value={selectedBaseResumeId}
              onChange={(e) => setSelectedBaseResumeId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
            >
              <option value="">Default / Active Profile Resume</option>
              {savedBaseResumes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.label}{r.isDefault ? ' (Default)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-ink/60 mb-1.5">
              Job Description Override (optional — defaults to drive description)
            </label>
            <textarea
              rows={2}
              value={customJdText}
              onChange={(e) => setCustomJdText(e.target.value)}
              placeholder="Paste full JD text or upload JD PDF above for deeper skill matching..."
              className="w-full px-3 py-1.5 text-xs rounded-md border border-ink/20 bg-white text-ink"
            />
          </div>
        </div>

        {resumeVersion ? (
          <div className="space-y-4">
            {/* Version Switcher */}
            {driveVersions.length > 1 && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs font-bold uppercase text-ink/55">Versions for this drive:</span>
                {driveVersions.map((ver) => (
                  <button
                    key={ver._id}
                    type="button"
                    onClick={() => setSelectedVersionId(ver._id)}
                    className={cx(
                      'px-3 py-1 rounded-full text-xs font-bold transition border',
                      ver._id === resumeVersion._id
                        ? 'bg-moss text-white border-moss'
                        : 'bg-white text-ink/70 border-ink/20 hover:border-moss'
                    )}
                  >
                    v{ver.versionNumber || 1} ({ver.baseResumeLabel || 'Resume'})
                    {ver.approved ? ' ✓' : ''}
                  </button>
                ))}
              </div>
            )}

            <div className="bg-moss/5 border border-moss/25 rounded-lg p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="success">Version {resumeVersion.versionNumber || 1}</Badge>
                  <span className="text-xs font-semibold text-ink/60">
                    Based on: {resumeVersion.baseResumeLabel || 'Active Resume'}
                  </span>
                </div>
                {resumeVersion.approved && <Badge variant="success">Approved for Submission</Badge>}
              </div>

              {/* JD Comparison Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold uppercase text-ink/60 mb-1.5">JD Matched Skills ({resumeVersion.matchedSkills?.length || 0})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {resumeVersion.matchedSkills?.length ? (
                      resumeVersion.matchedSkills.map((s) => <Badge key={s} variant="success">{s}</Badge>)
                    ) : (
                      <span className="text-ink/50">None detected</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-bold uppercase text-ink/60 mb-1.5">Unmatched JD Skills ({resumeVersion.missingSkills?.length || 0})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {resumeVersion.missingSkills?.length ? (
                      resumeVersion.missingSkills.map((s) => <Badge key={s} variant="danger">{s}</Badge>)
                    ) : (
                      <span className="text-emerald-700 font-semibold">All required JD skills covered!</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Suggestions & Changes */}
              {(resumeVersion.suggestions?.length > 0 || resumeVersion.changeSummary?.length > 0) && (
                <div className="bg-white rounded-md border border-ink/10 p-3 space-y-1.5">
                  <p className="text-xs font-bold uppercase text-ink/60">Tailoring Notes & Suggestions (No Fabrication)</p>
                  <ul className="text-xs text-ink/80 space-y-1 ml-4 list-disc">
                    {(resumeVersion.suggestions?.length ? resumeVersion.suggestions : resumeVersion.changeSummary).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Resume Preview / Inline Editor */}
              {editingContent ? (
                <div className="space-y-2">
                  <textarea
                    rows={14}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    className="w-full p-3 text-xs font-mono rounded-md border border-ink/20 bg-white text-ink"
                  />
                  <div className="flex gap-2">
                    <Button onClick={handleSaveEditedContent} isLoading={savingDraft} size="sm" icon={Save}>
                      Save Edits
                    </Button>
                    <Button
                      onClick={() => {
                        setDraftContent(resumeVersion.content || '');
                        setEditingContent(false);
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <pre className="p-3 rounded-md bg-white border border-ink/10 text-xs text-ink/85 whitespace-pre-wrap font-mono max-h-64 overflow-y-auto">
                  {resumeVersion.content}
                </pre>
              )}

              {/* Actions */}
              <div className="flex gap-2 flex-wrap">
                <Button
                  onClick={handlePreviewPdf}
                  isLoading={previewingPdf}
                  variant="secondary"
                  size="sm"
                  icon={Eye}
                >
                  Preview PDF
                </Button>
                <Button
                  onClick={handleDownloadPdf}
                  isLoading={downloadingPdf}
                  variant="primary"
                  size="sm"
                  icon={Download}
                >
                  Download PDF
                </Button>
                <Button
                  onClick={() => setEditingContent(true)}
                  variant="secondary"
                  size="sm"
                  icon={Edit3}
                >
                  Edit Text
                </Button>
                <Button
                  onClick={handleApproveResume}
                  isLoading={approvingResume}
                  disabled={resumeVersion.approved}
                  variant={resumeVersion.approved ? 'secondary' : 'primary'}
                  size="sm"
                  icon={ThumbsUp}
                >
                  {resumeVersion.approved ? 'Approved ✓' : 'Approve Version'}
                </Button>
                {drive.applyLink && (
                  <Button
                    onClick={() => window.open(drive.applyLink, '_blank')}
                    variant="gold"
                    size="sm"
                  >
                    Open Application Form
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-ink/5 border border-ink/15 rounded-lg p-4 text-sm text-ink/70">
            Click <strong>Generate Tailored Resume</strong> above to analyze this JD against your Student Profile and create a role-specific PDF.
          </div>
        )}
      </Card>

      {/* PDF Preview Modal */}
      <Modal
        isOpen={Boolean(pdfPreviewUrl)}
        onClose={() => {
          if (pdfPreviewUrl) window.URL.revokeObjectURL(pdfPreviewUrl);
          setPdfPreviewUrl('');
        }}
        title={`Resume PDF Preview — ${drive.company}`}
        size="xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                if (pdfPreviewUrl) window.URL.revokeObjectURL(pdfPreviewUrl);
                setPdfPreviewUrl('');
              }}
            >
              Close
            </Button>
            <Button variant="primary" icon={Download} onClick={handleDownloadPdf}>
              Download PDF
            </Button>
          </>
        }
      >
        {pdfPreviewUrl && (
          <iframe
            src={pdfPreviewUrl}
            title="Tailored Resume PDF Preview"
            className="w-full h-[70vh] rounded-md border border-ink/15"
          />
        )}
      </Modal>

      {/* Smart Application Assistant */}
      <ApplicationAssistantPanel drive={drive} />

      {/* Full Description */}
      <Card>
        <h2 className="text-xl font-black text-ink mb-4">Full Description</h2>
        <p className="text-ink/75 whitespace-pre-wrap leading-relaxed text-sm">{drive.description}</p>
      </Card>

      {/* Verify / Edit Drive Modal */}
      <Modal
        isOpen={showVerifyModal && Boolean(verifyForm)}
        onClose={() => setShowVerifyModal(false)}
        title="Review & Verify Placement Drive"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowVerifyModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              icon={CheckCircle2}
              isLoading={verifyMutation.isPending}
              onClick={handleSaveVerification}
            >
              Verify & Save
            </Button>
          </>
        }
      >
        {verifyForm && (
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Company Name"
                value={verifyForm.company}
                onChange={(e) => setVerifyForm({ ...verifyForm, company: e.target.value })}
              />
              <Field
                label="Primary Role / Title"
                value={verifyForm.title}
                onChange={(e) => setVerifyForm({ ...verifyForm, title: e.target.value })}
              />
              <Field
                label="Eligible Branches (comma-separated)"
                value={verifyForm.branchesText}
                onChange={(e) => setVerifyForm({ ...verifyForm, branchesText: e.target.value })}
              />
              <Field
                label="Eligible Batch (e.g. 2027)"
                value={verifyForm.graduationYearsText}
                onChange={(e) => setVerifyForm({ ...verifyForm, graduationYearsText: e.target.value })}
              />
              <Field
                label="Minimum CGPA (blank if none)"
                type="number"
                step="0.01"
                value={verifyForm.minCgpa}
                onChange={(e) => setVerifyForm({ ...verifyForm, minCgpa: e.target.value })}
              />
              <Field
                label="Max Active Backlogs (blank if none)"
                type="number"
                value={verifyForm.maxActiveBacklogs}
                onChange={(e) => setVerifyForm({ ...verifyForm, maxActiveBacklogs: e.target.value })}
              />
              <Field
                label="Package / Stipend"
                value={verifyForm.packageOrStipend}
                onChange={(e) => setVerifyForm({ ...verifyForm, packageOrStipend: e.target.value })}
              />
              <Field
                label="Deadline"
                type="datetime-local"
                value={verifyForm.deadline}
                onChange={(e) => setVerifyForm({ ...verifyForm, deadline: e.target.value })}
              />
              <Field
                label="Location"
                value={verifyForm.location}
                onChange={(e) => setVerifyForm({ ...verifyForm, location: e.target.value })}
              />
              <Field
                label="Work Mode"
                value={verifyForm.workMode}
                onChange={(e) => setVerifyForm({ ...verifyForm, workMode: e.target.value })}
              />
            </div>

            <Field
              label="Registration / Google Form Link"
              value={verifyForm.applyLink}
              onChange={(e) => setVerifyForm({ ...verifyForm, applyLink: e.target.value })}
            />
            <Field
              label="JD Link (Google Drive / PDF)"
              value={verifyForm.jdLink}
              onChange={(e) => setVerifyForm({ ...verifyForm, jdLink: e.target.value })}
            />

            <div>
              <label className="block text-sm font-semibold text-ink mb-2">Placement Restriction</label>
              <select
                value={verifyForm.placementRestriction}
                onChange={(e) => setVerifyForm({ ...verifyForm, placementRestriction: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink text-sm"
              >
                <option value="NONE">Open to all eligible students</option>
                <option value="UNPLACED_ONLY">Only unplaced students can apply</option>
                <option value="NO_INTERNSHIP_OFFER">Only students without an internship offer</option>
                <option value="UNKNOWN">Unclear / Verify manually</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Bond Period"
                value={verifyForm.bondPeriod}
                onChange={(e) => setVerifyForm({ ...verifyForm, bondPeriod: e.target.value })}
              />
              <Field
                label="Bond Amount"
                value={verifyForm.bondAmount}
                onChange={(e) => setVerifyForm({ ...verifyForm, bondAmount: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-2">
                Selection Rounds (one per line)
              </label>
              <textarea
                rows={4}
                value={verifyForm.roundsText}
                onChange={(e) => setVerifyForm({ ...verifyForm, roundsText: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
