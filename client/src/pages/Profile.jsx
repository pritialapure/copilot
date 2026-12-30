import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Plus,
  Save,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { profileApi } from '../api/queries';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Field from '../components/Field';
import Tabs from '../components/Tabs';
import ProgressBar from '../components/ProgressBar';
import LoadingState from '../components/LoadingState';
import ResumeUploadCard from '../components/ResumeUploadCard';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import Breadcrumbs from '../components/Breadcrumbs';
import { formatDate } from '../utils/format';

const BRANCH_OPTIONS = [
  'Computer Science (CS)',
  'Information Technology (IT)',
  'CS - AI',
  'CS - AIML',
  'CS - AI&DS',
  'CS - Regional',
  'E&TC',
  'Mechanical',
  'Civil',
  'Electrical',
  'MCA',
  'Other',
];

const DEGREE_OPTIONS = ['BE/BTech', 'ME/MTech', 'MCA', 'BCA', 'BSc/MSc', 'Other'];

const PLACEMENT_STATUS_OPTIONS = [
  { value: 'UNPLACED', label: 'Unplaced (No active offer)' },
  { value: 'INTERNSHIP_OFFER', label: 'Has Internship Offer (Open to FTE)' },
  { value: 'PLACED_FTE', label: 'Placed (Full-Time Offer)' },
];

const EMPTY_FORM = {
  fullName: '',
  prn: '',
  collegeEmail: '',
  phone: '',
  collegeName: '',
  dateOfBirth: '',
  gender: '',
  degree: '',
  branch: '',
  graduationYear: '',
  cgpa: '',
  tenthPercent: '',
  twelfthPercent: '',
  diplomaPercent: '',
  aggregatePercent: '',
  activeBacklogs: '',
  totalBacklogs: '',
  placementStatus: 'UNPLACED',
  skills: [],
  technicalAchievements: [],
  personalAchievements: [],
  certifications: [],
  projects: [],
  internships: [],
  education: [],
  links: {
    github: '',
    leetcode: '',
    hackerrank: '',
    linkedin: '',
    portfolio: '',
  },
  codingStats: {
    leetcodeSolvedCount: '',
    codechefRating: '',
    codechefUrl: '',
    hackerrankStars: '',
    hackerearthRating: '',
    hackerearthUrl: '',
    cocubesScore: '',
  },
  preferences: {
    roles: [],
    location: '',
    workMode: '',
    stipendRange: '',
  },
};

function profileToForm(profile) {
  if (!profile) return EMPTY_FORM;
  return {
    fullName: profile.fullName || '',
    prn: profile.prn || '',
    collegeEmail: profile.collegeEmail || '',
    phone: profile.phone || '',
    collegeName: profile.collegeName || '',
    dateOfBirth: profile.dateOfBirth || '',
    gender: profile.gender || '',
    degree: profile.degree || '',
    branch: profile.branch || '',
    graduationYear: profile.graduationYear ?? '',
    cgpa: profile.cgpa ?? '',
    tenthPercent: profile.tenthPercent ?? '',
    twelfthPercent: profile.twelfthPercent ?? '',
    diplomaPercent: profile.diplomaPercent ?? '',
    aggregatePercent: profile.aggregatePercent ?? '',
    activeBacklogs: profile.activeBacklogs ?? '',
    totalBacklogs: profile.totalBacklogs ?? '',
    placementStatus: profile.placementStatus || 'UNPLACED',
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    technicalAchievements: Array.isArray(profile.technicalAchievements) ? profile.technicalAchievements : [],
    personalAchievements: Array.isArray(profile.personalAchievements) ? profile.personalAchievements : [],
    certifications: Array.isArray(profile.certifications) ? profile.certifications : [],
    projects: Array.isArray(profile.projects)
      ? profile.projects.map((p) =>
          typeof p === 'string'
            ? { id: crypto.randomUUID?.() || String(Math.random()), title: p, description: '', techStack: [], highlights: [], link: '' }
            : { id: p.id || String(Math.random()), title: p.title || '', description: p.description || '', techStack: p.techStack || [], highlights: p.highlights || [], link: p.link || '' }
        )
      : [],
    internships: Array.isArray(profile.internships)
      ? profile.internships.map((i) => ({
          id: i.id || String(Math.random()),
          company: i.company || '',
          role: i.role || '',
          duration: i.duration || '',
          description: i.description || '',
          highlights: i.highlights || [],
        }))
      : [],
    education: Array.isArray(profile.education) ? profile.education : [],
    links: {
      github: profile.links?.github || '',
      leetcode: profile.links?.leetcode || '',
      hackerrank: profile.links?.hackerrank || '',
      linkedin: profile.links?.linkedin || '',
      portfolio: profile.links?.portfolio || '',
    },
    codingStats: {
      leetcodeSolvedCount: profile.codingStats?.leetcodeSolvedCount ?? '',
      codechefRating: profile.codingStats?.codechefRating ?? '',
      codechefUrl: profile.codingStats?.codechefUrl || '',
      hackerrankStars: profile.codingStats?.hackerrankStars ?? '',
      hackerearthRating: profile.codingStats?.hackerearthRating ?? '',
      hackerearthUrl: profile.codingStats?.hackerearthUrl || '',
      cocubesScore: profile.codingStats?.cocubesScore ?? '',
    },
    preferences: {
      roles: Array.isArray(profile.preferences?.roles) ? profile.preferences.roles : [],
      location: profile.preferences?.location || '',
      workMode: profile.preferences?.workMode || '',
      stipendRange: profile.preferences?.stipendRange || '',
    },
  };
}

export default function Profile() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('academics');
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Inputs for adding chips/list items
  const [skillInput, setSkillInput] = useState('');
  const [techAchInput, setTechAchInput] = useState('');
  const [personalAchInput, setPersonalAchInput] = useState('');
  const [certInput, setCertInput] = useState('');
  const [educationInput, setEducationInput] = useState('');
  const [rolesText, setRolesText] = useState('');

  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: profileApi.get,
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['profile-history'],
    queryFn: profileApi.history,
  });

  const profile = profileData?.profile;
  const history = historyData?.history || [];

  useEffect(() => {
    if (profile) {
      const next = profileToForm(profile);
      setForm(next);
      setRolesText(next.preferences.roles.join(', '));
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: (payload) => profileApi.update(payload),
    onSuccess: () => {
      setError('');
      setSavedNotice('Student profile saved. Eligibility, application prep, and resume tools will use these details.');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      setTimeout(() => setSavedNotice(''), 4000);
    },
    onError: (err) => {
      setSavedNotice('');
      setError(err.response?.data?.message || 'Failed to save student profile');
    },
  });

  const setDefaultResumeMutation = useMutation({
    mutationFn: (resumeId) => profileApi.setDefaultResume(resumeId),
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['resume-versions'] });
    },
    onError: (err) => setError(err.response?.data?.message || 'Could not switch default resume'),
  });

  const deleteResumeMutation = useMutation({
    mutationFn: (resumeId) => profileApi.deleteResume(resumeId),
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['resume-versions'] });
    },
    onError: (err) => setError(err.response?.data?.message || 'Could not delete resume'),
  });

  const readiness = useMemo(() => {
    const checks = [
      { label: 'Full Name', done: Boolean(form.fullName.trim()) },
      { label: 'PRN Number', done: Boolean(form.prn.trim()) },
      { label: 'College Email', done: Boolean(form.collegeEmail.trim()) },
      { label: 'Phone', done: Boolean(form.phone.trim()) },
      { label: 'Degree & Branch', done: Boolean(form.degree && form.branch) },
      { label: 'Graduation Year', done: form.graduationYear !== '' && form.graduationYear !== null },
      { label: 'CGPA', done: form.cgpa !== '' && form.cgpa !== null },
      { label: 'Active Backlogs', done: form.activeBacklogs !== '' && form.activeBacklogs !== null },
      { label: 'Technical Skills', done: form.skills.length > 0 },
      { label: 'Coding / LinkedIn Links', done: Boolean(form.links.github || form.links.linkedin || form.links.leetcode) },
      { label: 'Base Resume PDF', done: Boolean(profile?.resumeText && profile.resumeText.length > 30) },
    ];
    const completed = checks.filter((c) => c.done).length;
    const missing = checks.filter((c) => !c.done).map((c) => c.label);
    return {
      percent: Math.round((completed / checks.length) * 100),
      completed,
      total: checks.length,
      missing,
    };
  }, [form, profile]);

  const handleSave = (e) => {
    if (e) e.preventDefault();
    const payload = {
      ...form,
      graduationYear: form.graduationYear === '' ? null : Number(form.graduationYear),
      cgpa: form.cgpa === '' ? null : Number(form.cgpa),
      tenthPercent: form.tenthPercent === '' ? null : Number(form.tenthPercent),
      twelfthPercent: form.twelfthPercent === '' ? null : Number(form.twelfthPercent),
      diplomaPercent: form.diplomaPercent === '' ? null : Number(form.diplomaPercent),
      aggregatePercent: form.aggregatePercent === '' ? null : Number(form.aggregatePercent),
      activeBacklogs: form.activeBacklogs === '' ? null : Number(form.activeBacklogs),
      totalBacklogs: form.totalBacklogs === '' ? null : Number(form.totalBacklogs),
      codingStats: {
        leetcodeSolvedCount: form.codingStats.leetcodeSolvedCount === '' ? null : Number(form.codingStats.leetcodeSolvedCount),
        codechefRating: form.codingStats.codechefRating === '' ? null : Number(form.codingStats.codechefRating),
        codechefUrl: form.codingStats.codechefUrl || '',
        hackerrankStars: form.codingStats.hackerrankStars === '' ? null : Number(form.codingStats.hackerrankStars),
        hackerearthRating: form.codingStats.hackerearthRating === '' ? null : Number(form.codingStats.hackerearthRating),
        hackerearthUrl: form.codingStats.hackerearthUrl || '',
        cocubesScore: form.codingStats.cocubesScore === '' ? null : Number(form.codingStats.cocubesScore),
      },
      preferences: {
        ...form.preferences,
        roles: rolesText.split(',').map((r) => r.trim()).filter(Boolean),
      },
    };
    saveMutation.mutate(payload);
  };

  const addSkill = () => {
    const tokens = skillInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (!tokens.length) return;
    setForm((prev) => ({
      ...prev,
      skills: [...new Set([...prev.skills, ...tokens])],
    }));
    setSkillInput('');
  };

  const addProject = () => {
    setForm((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        { id: `${Date.now()}`, title: '', description: '', techStack: [], highlights: [], link: '' },
      ],
    }));
  };

  const updateProject = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      projects: prev.projects.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const addInternship = () => {
    setForm((prev) => ({
      ...prev,
      internships: [
        ...prev.internships,
        { id: `${Date.now()}`, company: '', role: '', duration: '', description: '', highlights: [] },
      ],
    }));
  };

  const updateInternship = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      internships: prev.internships.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  if (profileLoading) return <LoadingState message="Loading student profile..." />;

  const savedResumes = Array.isArray(profile?.resumes) ? profile.resumes : [];
  const tabs = [
    { id: 'academics', label: 'Personal & Academics', icon: GraduationCap },
    { id: 'links', label: 'Profile Links', icon: Link2 },
    { id: 'skills', label: 'Skills & Achievements', icon: Award },
    { id: 'experience', label: 'Projects & Internships', icon: Briefcase },
    { id: 'resumes', label: `Resume Vault (${savedResumes.length})`, icon: FileText },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <Breadcrumbs items={[{ label: 'Dashboard', href: '/' }, { label: 'Student Profile' }]} />

      {error && <ErrorBanner message={error} onClose={() => setError('')} />}
      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/10 px-4 py-3 text-sm font-semibold text-moss">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Header + Save Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink mb-1">Smart Student Profile</h1>
          <p className="text-ink/60">
            Single source of truth for eligibility checks, resume tailoring, and placement form autofill
          </p>
        </div>
        {activeTab !== 'resumes' && (
          <Button
            onClick={handleSave}
            isLoading={saveMutation.isPending}
            icon={Save}
            size="lg"
          >
            Save Profile
          </Button>
        )}
      </div>

      {/* Placement Readiness Card */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-moss/10 text-moss grid place-items-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-ink">
                Placement Readiness: {readiness.percent}%
              </h2>
              <p className="text-xs text-ink/60">
                {readiness.completed} of {readiness.total} core placement fields completed
              </p>
            </div>
          </div>
          {readiness.missing.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {readiness.missing.slice(0, 4).map((item) => (
                <Badge key={item} variant="warning" className="text-xs">
                  Missing: {item}
                </Badge>
              ))}
              {readiness.missing.length > 4 && (
                <Badge variant="neutral" className="text-xs">
                  +{readiness.missing.length - 4} more
                </Badge>
              )}
            </div>
          )}
        </div>
        <ProgressBar progress={readiness.percent} color="moss" />
      </Card>

      {/* Tabs Navigation */}
      <div className="overflow-x-auto">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
      </div>

      {/* TAB 1: PERSONAL & ACADEMICS */}
      {activeTab === 'academics' && (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <h2 className="text-xl font-black text-ink mb-4">Student Identity & Contact</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
              <Field
                label="Full Name"
                placeholder="e.g., Aarav Sharma"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
              <Field
                label="PRN Number"
                placeholder="e.g., 72210456K"
                value={form.prn}
                onChange={(e) => setForm({ ...form, prn: e.target.value })}
              />
              <Field
                label="College Email"
                type="email"
                placeholder="e.g., aarav.sharma23@pccoepune.org"
                value={form.collegeEmail}
                onChange={(e) => setForm({ ...form, collegeEmail: e.target.value })}
              />
              <Field
                label="Phone Number"
                placeholder="e.g., 7263871741"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Field
                label="College Name"
                placeholder="e.g., Pimpri Chinchwad Education Trust's PCCOE&R, Pune"
                value={form.collegeName}
                onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-4">
                <Field
                  label="Date of Birth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-ink/20 bg-white text-ink"
                  >
                    <option value="">Select</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-black text-ink mb-4">Academic Details & Placement Status</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Degree</label>
                <select
                  value={DEGREE_OPTIONS.includes(form.degree) ? form.degree : form.degree ? 'Other' : ''}
                  onChange={(e) => setForm({ ...form, degree: e.target.value === 'Other' ? '' : e.target.value })}
                  className="w-full px-4 py-2 rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
                >
                  <option value="">Select degree</option>
                  {DEGREE_OPTIONS.map((deg) => (
                    <option key={deg} value={deg}>{deg}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Branch / Specialization</label>
                <select
                  value={BRANCH_OPTIONS.includes(form.branch) ? form.branch : form.branch ? 'Other' : ''}
                  onChange={(e) => setForm({ ...form, branch: e.target.value === 'Other' ? '' : e.target.value })}
                  className="w-full px-4 py-2 rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
                >
                  <option value="">Select branch</option>
                  {BRANCH_OPTIONS.map((br) => (
                    <option key={br} value={br}>{br}</option>
                  ))}
                </select>
                {(!BRANCH_OPTIONS.includes(form.branch) || form.branch === '') && (
                  <input
                    type="text"
                    placeholder="Or type exact branch (e.g., CS-AIML)"
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                    className="mt-2 w-full px-3 py-1.5 text-sm rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20"
                  />
                )}
              </div>

              <Field
                label="Graduation Year (Batch)"
                type="number"
                min="2020"
                max="2035"
                placeholder="e.g., 2027"
                value={form.graduationYear}
                onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
              />

              <Field
                label="Current CGPA (out of 10)"
                type="number"
                step="0.01"
                min="0"
                max="10"
                placeholder="e.g., 8.45"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
              />

              <Field
                label="Active Backlogs"
                type="number"
                min="0"
                max="50"
                placeholder="0"
                value={form.activeBacklogs}
                onChange={(e) => setForm({ ...form, activeBacklogs: e.target.value })}
              />

              <Field
                label="Total / History Backlogs"
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={form.totalBacklogs}
                onChange={(e) => setForm({ ...form, totalBacklogs: e.target.value })}
              />
              <Field
                label="10th Percentage (%)"
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="e.g., 92.4"
                value={form.tenthPercent}
                onChange={(e) => setForm({ ...form, tenthPercent: e.target.value })}
              />
              <Field
                label="12th Percentage (%)"
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="e.g., 82.83"
                value={form.twelfthPercent}
                onChange={(e) => setForm({ ...form, twelfthPercent: e.target.value })}
              />
              <Field
                label="Diploma Percentage (if applicable)"
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Leave blank if 12th"
                value={form.diplomaPercent}
                onChange={(e) => setForm({ ...form, diplomaPercent: e.target.value })}
              />
              <Field
                label="BE/BTech Aggregate %"
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="e.g., 85.2"
                value={form.aggregatePercent}
                onChange={(e) => setForm({ ...form, aggregatePercent: e.target.value })}
              />
            </div>

            <div className="mt-4 pt-4 border-t border-ink/10">
              <label className="block text-sm font-semibold text-ink mb-2">Current Campus Placement Status</label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {PLACEMENT_STATUS_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition ${
                      form.placementStatus === opt.value
                        ? 'border-moss bg-moss/10 text-ink'
                        : 'border-ink/15 bg-white text-ink/70 hover:bg-ink/5'
                    }`}
                  >
                    <input
                      type="radio"
                      name="placementStatus"
                      value={opt.value}
                      checked={form.placementStatus === opt.value}
                      onChange={(e) => setForm({ ...form, placementStatus: e.target.value })}
                      className="accent-moss"
                    />
                    <span className="text-sm font-semibold">{opt.label}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-ink/50 mt-2">
                Used to evaluate placement-cell rules like "Only unplaced students" or "Students without an internship offer".
              </p>
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-black text-ink mb-4">Role & Location Preferences</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
              <Field
                label="Target Roles (comma-separated)"
                placeholder="e.g., Associate SDE, Backend Engineer, Full Stack"
                value={rolesText}
                onChange={(e) => setRolesText(e.target.value)}
              />
              <Field
                label="Preferred Locations"
                placeholder="e.g., Pune, Bengaluru, Noida, Remote"
                value={form.preferences.location}
                onChange={(e) =>
                  setForm({ ...form, preferences: { ...form.preferences, location: e.target.value } })
                }
              />
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Preferred Work Mode</label>
                <div className="flex gap-4 pt-1">
                  {['On-site', 'Hybrid', 'Remote'].map((mode) => (
                    <label key={mode} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="workMode"
                        value={mode}
                        checked={form.preferences.workMode === mode}
                        onChange={(e) =>
                          setForm({ ...form, preferences: { ...form.preferences, workMode: e.target.value } })
                        }
                      />
                      <span className="text-sm font-semibold text-ink">{mode}</span>
                    </label>
                  ))}
                </div>
              </div>
              <Field
                label="Expected Stipend / Package (optional)"
                placeholder="e.g., 20,000/month or 7+ LPA"
                value={form.preferences.stipendRange}
                onChange={(e) =>
                  setForm({ ...form, preferences: { ...form.preferences, stipendRange: e.target.value } })
                }
              />
            </div>
          </Card>
        </form>
      )}

      {/* TAB 2: PROFILE LINKS */}
      {activeTab === 'links' && (
        <Card>
          <h2 className="text-xl font-black text-ink mb-1">Coding & Professional Profile Links</h2>
          <p className="text-sm text-ink/60 mb-6">
            Saved once and ready to autofill or copy into every college placement Google Form.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { key: 'github', label: 'GitHub URL', placeholder: 'https://github.com/username' },
              { key: 'leetcode', label: 'LeetCode URL', placeholder: 'https://leetcode.com/u/username' },
              { key: 'hackerrank', label: 'HackerRank URL', placeholder: 'https://www.hackerrank.com/profile/username' },
              { key: 'linkedin', label: 'LinkedIn URL', placeholder: 'https://www.linkedin.com/in/username' },
              { key: 'portfolio', label: 'Portfolio / Personal Website URL', placeholder: 'https://yourportfolio.dev' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block text-sm font-semibold text-ink mb-2">{item.label}</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder={item.placeholder}
                    value={form.links[item.key] || ''}
                    onChange={(e) =>
                      setForm({ ...form, links: { ...form.links, [item.key]: e.target.value } })
                    }
                    className="flex-1 px-4 py-2 rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
                  />
                  {form.links[item.key] && (
                    <a
                      href={form.links[item.key]}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 rounded-md border border-ink/20 text-ink/70 hover:text-moss hover:border-moss transition grid place-items-center"
                      title={`Open ${item.label}`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-ink/10">
            <h3 className="text-lg font-black text-ink mb-1">Coding Platform Stats & Scores</h3>
            <p className="text-xs text-ink/60 mb-4">
              Used directly by placement Google Forms (e.g., LeetCode solved count, CodeChef/HackerRank/HackerEarth ratings).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field
                label="LeetCode Problems Solved"
                type="number"
                min="0"
                placeholder="e.g., 150"
                value={form.codingStats.leetcodeSolvedCount}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, leetcodeSolvedCount: e.target.value } })
                }
              />
              <Field
                label="HackerRank Star Rating (0–5)"
                type="number"
                min="0"
                max="5"
                placeholder="0"
                value={form.codingStats.hackerrankStars}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, hackerrankStars: e.target.value } })
                }
              />
              <Field
                label="CodeChef Star Rating (0–7)"
                type="number"
                min="0"
                max="7"
                placeholder="0"
                value={form.codingStats.codechefRating}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, codechefRating: e.target.value } })
                }
              />
              <Field
                label="CodeChef Profile URL"
                placeholder="https://www.codechef.com/users/..."
                value={form.codingStats.codechefUrl}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, codechefUrl: e.target.value } })
                }
              />
              <Field
                label="HackerEarth Rating (0–5)"
                type="number"
                min="0"
                max="5"
                placeholder="0"
                value={form.codingStats.hackerearthRating}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, hackerearthRating: e.target.value } })
                }
              />
              <Field
                label="HackerEarth Profile URL"
                placeholder="https://www.hackerearth.com/@..."
                value={form.codingStats.hackerearthUrl}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, hackerearthUrl: e.target.value } })
                }
              />
              <Field
                label="CoCubes Score (Out of 800)"
                type="number"
                min="0"
                max="800"
                placeholder="Optional"
                value={form.codingStats.cocubesScore}
                onChange={(e) =>
                  setForm({ ...form, codingStats: { ...form.codingStats, cocubesScore: e.target.value } })
                }
              />
            </div>
          </div>
        </Card>
      )}

      {/* TAB 3: SKILLS & ACHIEVEMENTS */}
      {activeTab === 'skills' && (
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Code2 className="w-5 h-5 text-moss" />
                <h2 className="text-xl font-black text-ink">Technical Skills</h2>
              </div>
              <Badge variant="success">{form.skills.length} skills</Badge>
            </div>
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                placeholder="Add skills (comma-separated, e.g., Java, Spring Boot, React, SQL)"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                className="flex-1 px-4 py-2 rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
              />
              <Button type="button" onClick={addSkill} icon={Plus}>Add</Button>
            </div>
            {form.skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {form.skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-moss/10 text-moss text-sm font-semibold"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, skills: prev.skills.filter((_, i) => i !== idx) }))
                      }
                      className="hover:text-coral transition"
                      aria-label={`Remove ${skill}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink/50">No technical skills added yet. Add skills or upload a resume PDF.</p>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Technical Achievements */}
            <Card>
              <h2 className="text-xl font-black text-ink mb-1">Technical Achievements</h2>
              <p className="text-xs text-ink/60 mb-4">Hackathons, LeetCode rating, certifications, open-source PRs</p>
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  placeholder="e.g., SIH 2025 Finalist / 500+ LeetCode problems"
                  value={techAchInput}
                  onChange={(e) => setTechAchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && techAchInput.trim()) {
                      e.preventDefault();
                      setForm((prev) => ({
                        ...prev,
                        technicalAchievements: [...prev.technicalAchievements, techAchInput.trim()],
                      }));
                      setTechAchInput('');
                    }
                  }}
                  className="flex-1 px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!techAchInput.trim()) return;
                    setForm((prev) => ({
                      ...prev,
                      technicalAchievements: [...prev.technicalAchievements, techAchInput.trim()],
                    }));
                    setTechAchInput('');
                  }}
                >
                  Add
                </Button>
              </div>
              <div className="space-y-2">
                {form.technicalAchievements.map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-ink/5 border border-ink/10">
                    <span className="text-sm text-ink">{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          technicalAchievements: prev.technicalAchievements.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-ink/40 hover:text-coral shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {!form.technicalAchievements.length && (
                  <p className="text-xs text-ink/50">No technical achievements recorded yet.</p>
                )}
              </div>
            </Card>

            {/* Personal Achievements */}
            <Card>
              <h2 className="text-xl font-black text-ink mb-1">Personal & Extra-Curricular Achievements</h2>
              <p className="text-xs text-ink/60 mb-4">Club leadership, volunteering, sports, scholarships</p>
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  placeholder="e.g., Technical Lead at ACM Student Chapter"
                  value={personalAchInput}
                  onChange={(e) => setPersonalAchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && personalAchInput.trim()) {
                      e.preventDefault();
                      setForm((prev) => ({
                        ...prev,
                        personalAchievements: [...prev.personalAchievements, personalAchInput.trim()],
                      }));
                      setPersonalAchInput('');
                    }
                  }}
                  className="flex-1 px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!personalAchInput.trim()) return;
                    setForm((prev) => ({
                      ...prev,
                      personalAchievements: [...prev.personalAchievements, personalAchInput.trim()],
                    }));
                    setPersonalAchInput('');
                  }}
                >
                  Add
                </Button>
              </div>
              <div className="space-y-2">
                {form.personalAchievements.map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-ink/5 border border-ink/10">
                    <span className="text-sm text-ink">{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          personalAchievements: prev.personalAchievements.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-ink/40 hover:text-coral shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {!form.personalAchievements.length && (
                  <p className="text-xs text-ink/50">No personal achievements recorded yet.</p>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="text-xl font-black text-ink mb-1">Certifications & Technical Courses</h2>
            <p className="text-xs text-ink/60 mb-4">Courses, workshops, and verified certificates (e.g., CCBP 4.0, Java, AWS, HackerRank)</p>
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                placeholder="e.g., NXTWAVE - CCBP 4.0 Academy Certified: SQL, GenAI, MCP"
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && certInput.trim()) {
                    e.preventDefault();
                    setForm((prev) => ({ ...prev, certifications: [...prev.certifications, certInput.trim()] }));
                    setCertInput('');
                  }
                }}
                className="flex-1 px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!certInput.trim()) return;
                  setForm((prev) => ({ ...prev, certifications: [...prev.certifications, certInput.trim()] }));
                  setCertInput('');
                }}
              >
                Add
              </Button>
            </div>
            <div className="space-y-2">
              {form.certifications.map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-ink/5 border border-ink/10">
                  <span className="text-sm text-ink">{item}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, certifications: prev.certifications.filter((_, i) => i !== idx) }))
                    }
                    className="text-ink/40 hover:text-coral shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {!form.certifications.length && (
                <p className="text-xs text-ink/50">No certifications added yet.</p>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: PROJECTS & INTERNSHIPS */}
      {activeTab === 'experience' && (
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-black text-ink">Projects</h2>
                <p className="text-xs text-ink/60">Used for AI resume tailoring and application answer prep</p>
              </div>
              <Button type="button" size="sm" icon={Plus} onClick={addProject}>Add Project</Button>
            </div>
            <div className="space-y-4">
              {form.projects.map((proj, idx) => (
                <div key={proj.id || idx} className="p-4 rounded-lg border border-ink/15 bg-paper/60 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="text"
                      placeholder="Project Title"
                      value={proj.title}
                      onChange={(e) => updateProject(idx, { title: e.target.value })}
                      className="flex-1 px-3 py-2 text-sm font-bold rounded-md border border-ink/20 bg-white text-ink"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, projects: prev.projects.filter((_, i) => i !== idx) }))
                      }
                      className="text-ink/40 hover:text-coral p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Tech Stack (comma-separated, e.g., React, Node.js, MongoDB)"
                      value={(proj.techStack || []).join(', ')}
                      onChange={(e) =>
                        updateProject(idx, {
                          techStack: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                    />
                    <input
                      type="url"
                      placeholder="GitHub / Live Link (optional)"
                      value={proj.link || ''}
                      onChange={(e) => updateProject(idx, { link: e.target.value })}
                      className="px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="What problem did it solve, and what measurable impact did you achieve?"
                    value={proj.description || ''}
                    onChange={(e) => updateProject(idx, { description: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                  />
                </div>
              ))}
              {!form.projects.length && (
                <p className="text-sm text-ink/50">No projects added yet. Click "Add Project" to start.</p>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-black text-ink">Internships & Work Experience</h2>
                <p className="text-xs text-ink/60">Past internships, industry training, or research roles</p>
              </div>
              <Button type="button" size="sm" icon={Plus} onClick={addInternship}>Add Internship</Button>
            </div>
            <div className="space-y-4">
              {form.internships.map((item, idx) => (
                <div key={item.id || idx} className="p-4 rounded-lg border border-ink/15 bg-paper/60 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                    <input
                      type="text"
                      placeholder="Company / Organization"
                      value={item.company}
                      onChange={(e) => updateInternship(idx, { company: e.target.value })}
                      className="px-3 py-2 text-sm font-bold rounded-md border border-ink/20 bg-white text-ink"
                    />
                    <input
                      type="text"
                      placeholder="Role (e.g., Backend Intern)"
                      value={item.role}
                      onChange={(e) => updateInternship(idx, { role: e.target.value })}
                      className="px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Duration (e.g., Jun–Aug 2026)"
                        value={item.duration}
                        onChange={(e) => updateInternship(idx, { duration: e.target.value })}
                        className="flex-1 px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            internships: prev.internships.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-ink/40 hover:text-coral p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Key responsibilities, technologies used, and outcomes"
                    value={item.description || ''}
                    onChange={(e) => updateInternship(idx, { description: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
                  />
                </div>
              ))}
              {!form.internships.length && (
                <p className="text-sm text-ink/50">No internships added yet.</p>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-black text-ink mb-2">Education History</h2>
            <p className="text-xs text-ink/60 mb-4">College, HSC (12th), SSC (10th) details</p>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                placeholder="e.g., B.E. Computer Engineering, PCCOE Pune (2023–2027) — CGPA 8.6"
                value={educationInput}
                onChange={(e) => setEducationInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && educationInput.trim()) {
                    e.preventDefault();
                    setForm((prev) => ({ ...prev, education: [...prev.education, educationInput.trim()] }));
                    setEducationInput('');
                  }
                }}
                className="flex-1 px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!educationInput.trim()) return;
                  setForm((prev) => ({ ...prev, education: [...prev.education, educationInput.trim()] }));
                  setEducationInput('');
                }}
              >
                Add
              </Button>
            </div>
            <div className="space-y-2">
              {form.education.map((edu, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-ink/5 border border-ink/10">
                  <span className="text-sm text-ink">{edu}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, education: prev.education.filter((_, i) => i !== idx) }))
                    }
                    className="text-ink/40 hover:text-coral"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: RESUME VAULT */}
      {activeTab === 'resumes' && (
        <div className="space-y-6">
          <ResumeUploadCard profile={profile} />

          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-black text-ink">Saved Resume Documents</h2>
                <p className="text-xs text-ink/60">
                  Switch your active base resume or keep role-specific resume PDFs ready
                </p>
              </div>
              {history.length > 0 && (
                <Button onClick={() => setShowHistoryModal(true)} variant="secondary" size="sm">
                  Archive ({history.length})
                </Button>
              )}
            </div>

            {savedResumes.length > 0 ? (
              <div className="space-y-3">
                {savedResumes.map((doc) => (
                  <div
                    key={doc._id}
                    className={`p-4 rounded-lg border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      doc.isDefault ? 'border-moss bg-moss/5' : 'border-ink/15 bg-white'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-ink">{doc.label}</p>
                        {doc.isDefault && <Badge variant="success">Active Default</Badge>}
                        <span className="text-xs text-ink/50">{doc.fileName}</span>
                      </div>
                      <p className="text-xs text-ink/60">
                        Uploaded {formatDate(doc.uploadedAt)} • {doc.skills?.length || 0} skills detected
                      </p>
                      {doc.summary && (
                        <p className="text-xs text-ink/70 line-clamp-2">{doc.summary}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!doc.isDefault && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          icon={Star}
                          isLoading={setDefaultResumeMutation.isPending}
                          onClick={() => setDefaultResumeMutation.mutate(doc._id)}
                        >
                          Set Default
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        isLoading={deleteResumeMutation.isPending}
                        onClick={() => deleteResumeMutation.mutate(doc._id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink/60">
                No resume PDFs uploaded yet. Upload your base resume above to unlock matching and AI tailoring.
              </p>
            )}
          </Card>
        </div>
      )}

      {/* History Modal */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Superseded Resume Archive"
        size="lg"
      >
        {historyLoading ? (
          <LoadingState message="Loading history..." />
        ) : history.length > 0 ? (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {history.map((resume, idx) => (
              <div key={idx} className="p-4 border border-ink/10 rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-bold text-ink">{resume.label}</p>
                    <p className="text-xs text-ink/60">Replaced on {formatDate(resume.supersededAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-ink">{resume.matchCount} matches</p>
                    <p className="text-xs text-ink/60">{resume.highMatchCount} high match</p>
                  </div>
                </div>
                <p className="text-sm text-ink/70 mb-3">{resume.summary}</p>
                <div className="flex flex-wrap gap-1">
                  {resume.skills?.slice(0, 8).map((skill, sidx) => (
                    <Badge key={sidx} variant="primary" className="text-xs">{skill}</Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-ink/60">No resume history found</p>
        )}
      </Modal>
    </div>
  );
}
