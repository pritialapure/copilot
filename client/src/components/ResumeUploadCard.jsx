import { FileText, Plus, CheckCircle2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useRef } from 'react';
import { profileApi } from '../api/queries';
import Button from './Button';
import ErrorBanner from './ErrorBanner';
import Card from './Card';
import Badge from './Badge';

export default function ResumeUploadCard({ profile }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [label, setLabel] = useState('');

  const uploadMutation = useMutation({
    mutationFn: ({ file, resumeLabel }) => profileApi.uploadResume(file, resumeLabel),
    onSuccess: (data) => {
      setError('');
      setLabel('');
      setSuccessMsg(`Saved "${data?.resume?.label || 'Resume'}" as active resume and enriched profile skills/links.`);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['profile-history'] });
      queryClient.invalidateQueries({ queryKey: ['internships'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['resume-versions'] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (err) => {
      setSuccessMsg('');
      setError(err.response?.data?.message || 'Failed to upload resume');
    }
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setError('Please upload a PDF file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be less than 5MB');
      return;
    }

    uploadMutation.mutate({ file, resumeLabel: label.trim() });
    e.target.value = '';
  };

  const hasResume = profile?.resumeText && profile.resumeText.length > 30;

  return (
    <Card>
      {error && <ErrorBanner message={error} onClose={() => setError('')} variant="error" />}
      {successMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/10 px-4 py-3 text-sm font-semibold text-moss">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-xl font-black text-ink mb-1">{hasResume ? 'Upload New Resume Version' : 'Upload Base Resume'}</h3>
          <p className="text-sm text-ink/60">
            Adds a PDF to your Resume Vault and updates extracted skills/links without overwriting your academic details.
          </p>
        </div>
        <div className="text-right shrink-0 ml-4">
          <p className="text-xs font-semibold text-ink/50">Max 5MB</p>
          <p className="text-xs text-ink/40">PDF only</p>
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-xs font-bold uppercase tracking-wider text-ink/60 mb-1.5">
          Resume Label (optional)
        </label>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g., SDE Backend Resume, Data Analyst Resume"
          className="w-full px-3 py-2 text-sm rounded-md border border-ink/20 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-moss/20 focus:border-moss"
        />
      </div>

      {/* Drop Zone */}
      <div
        className="border-2 border-dashed border-moss/30 hover:border-moss/60 bg-moss/5 hover:bg-moss/10 rounded-lg p-6 text-center transition cursor-pointer mb-4"
        onClick={() => fileInputRef.current?.click()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const file = e.dataTransfer.files?.[0];
          if (file) {
            handleFileChange({ target: { files: [file], value: '' } });
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <FileText className="w-10 h-10 text-moss/60 mx-auto mb-2" />
        <p className="text-sm font-semibold text-ink mb-1">Drop your PDF here or click to browse</p>
        <p className="text-xs text-ink/60">Supported format: PDF</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          className="hidden"
          disabled={uploadMutation.isPending}
        />
      </div>

      {/* Skills Display */}
      {hasResume && profile?.skills?.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink/60">Skills on Profile</h4>
            <Badge variant="success">{profile.skills.length}</Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.slice(0, 12).map((skill, idx) => (
              <Badge key={idx} variant="primary">{skill}</Badge>
            ))}
            {profile.skills.length > 12 && (
              <Badge variant="neutral">+{profile.skills.length - 12} more</Badge>
            )}
          </div>
        </div>
      )}

      {/* Action Button */}
      <Button
        onClick={() => fileInputRef.current?.click()}
        isLoading={uploadMutation.isPending}
        icon={uploadMutation.isPending ? undefined : Plus}
        size="md"
        className="w-full"
      >
        {uploadMutation.isPending ? 'Parsing & Saving...' : hasResume ? 'Upload Another Resume PDF' : 'Upload Resume PDF'}
      </Button>
    </Card>
  );
}
