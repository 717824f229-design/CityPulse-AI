import React, { useEffect, useState } from 'react';
import { complaintApi } from '../../services/complaintApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import IncidentTimeline from '../../components/IncidentTimeline.jsx';
import { ArrowLeft, Star, Send, CheckCircle2, Clock, MapPin, Building2, ShieldCheck, AlertCircle } from 'lucide-react';

export default function ReportDetailPage({ complaintId, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Feedback form state
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [issueResolved, setIssueResolved] = useState(true);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  const loadDetails = async () => {
    try {
      const res = await complaintApi.getComplaintById(complaintId);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load report details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (complaintId) loadDetails();
  }, [complaintId]);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setSubmittingFeedback(true);
    try {
      await complaintApi.submitFeedback(complaintId, {
        rating,
        comment: feedbackComment,
        issue_resolved: issueResolved
      });
      setFeedbackSuccess(true);
      await loadDetails();
    } catch (err) {
      alert(err.message || 'Could not submit feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-xs text-slate-500">Loading complaint record from database...</div>;
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-400">{error || 'Report not found.'}</p>
        <button onClick={() => onNavigate('/citizen/reports')} className="text-xs text-cyan-400">
          Back to My Reports
        </button>
      </div>
    );
  }

  const { complaint, timeline, resolution } = data;
  let mediaList = [];
  try {
    mediaList = JSON.parse(complaint.media_urls || '[]');
  } catch (e) {
    mediaList = [];
  }

  // Parse after-fix photos from resolution
  let afterFixPhotos = [];
  if (resolution?.after_fix_photo_url) {
    afterFixPhotos.push(resolution.after_fix_photo_url);
  }
  if (resolution?.evidence_urls) {
    try {
      const parsedUrls = JSON.parse(resolution.evidence_urls);
      if (Array.isArray(parsedUrls)) {
        for (const u of parsedUrls) {
          if (u && !afterFixPhotos.includes(u)) afterFixPhotos.push(u);
        }
      }
    } catch (e) {
      // ignore
    }
  }

  // Reopen state
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const handleReopen = async (e) => {
    e.preventDefault();
    if (!reopenReason.trim()) {
      alert('Please state why this issue is not resolved.');
      return;
    }
    setReopening(true);
    try {
      await complaintApi.reopenComplaint(complaintId, { reason: reopenReason });
      setShowReopenModal(false);
      setReopenReason('');
      await loadDetails();
    } catch (err) {
      alert(err.message || 'Failed to reopen report.');
    } finally {
      setReopening(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => onNavigate('/citizen/reports')}
        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to My Reports</span>
      </button>

      {/* Header Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-cyan-400">Complaint #{complaint.id}</span>
              <StatusBadge status={complaint.status} />
              {complaint.incident_priority && <PriorityBadge priority={complaint.incident_priority} score={complaint.priority_score} />}
            </div>
            <h1 className="text-lg font-bold text-slate-100">{complaint.category}</h1>
          </div>

          <div className="text-right text-xs text-slate-400 font-mono">
            <div>Submitted: {new Date(complaint.created_at).toLocaleString()}</div>
            {complaint.incident_code && (
              <div className="text-indigo-400 font-bold mt-0.5">Incident: {complaint.incident_code}</div>
            )}
          </div>
        </div>

        {/* Information Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3">
            <div>
              <span className="text-slate-400 block mb-0.5">Your Report Description:</span>
              <p className="text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800/80 leading-relaxed">
                {complaint.original_text}
              </p>
            </div>

            {complaint.detected_language && complaint.detected_language !== 'en' && (
              <div>
                <span className="text-slate-400 block mb-0.5">Meaning in English:</span>
                <p className="text-slate-300 bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 italic">
                  {complaint.normalized_text}
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 text-slate-300">
              <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{complaint.location_name || 'Location recorded'} ({complaint.latitude}, {complaint.longitude})</span>
            </div>

            {complaint.department_name && (
              <div className="flex items-center gap-2 text-slate-300">
                <Building2 className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Handling Department: <strong className="text-white">{complaint.department_name}</strong></span>
              </div>
            )}
          </div>

          <div>
            {mediaList.length > 0 ? (
              <div className="space-y-2">
                <span className="text-slate-400 block">Your Photo / Evidence Before Fix:</span>
                <div className="grid grid-cols-2 gap-2">
                  {mediaList.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt="Before fix evidence"
                      className="w-full h-32 rounded-lg object-cover border border-slate-800"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center p-6 border border-dashed border-slate-800 rounded-xl text-slate-500 text-center">
                No photo was attached when this report was submitted.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reopened Banner */}
      {complaint.status === 'REOPENED' && (
        <div className="p-4 bg-amber-950/40 border border-amber-800 rounded-2xl flex items-center gap-3 text-xs text-amber-200">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <strong className="block font-bold text-amber-300 text-sm">Complaint Reopened</strong>
            <span>You have reopened this complaint. The Department Head and Worker have been alerted to perform follow-up repair work.</span>
          </div>
        </div>
      )}

      {/* Resolution & AFTER-FIX PHOTO Section */}
      {(complaint.status === 'RESOLVED' || complaint.status === 'MONITORING' || complaint.status === 'CLOSED' || resolution) && (
        <div className="bg-slate-900 border border-emerald-900/60 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-base">
              <CheckCircle2 className="w-6 h-6" />
              <span>Issue Resolved by Department Worker</span>
            </div>
            {resolution?.created_at && (
              <span className="text-xs text-slate-400 font-mono">
                Completed on {new Date(resolution.created_at).toLocaleString()}
              </span>
            )}
          </div>

          {/* Worker's After-Fix Details & Photo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-3">
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Assigned Worker:</span>
                  <strong className="text-slate-100 font-semibold">{resolution?.worker_name || complaint.assigned_worker_name || 'Department Worker'}</strong>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Repair Type:</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                    {resolution?.repair_type || 'Standard Repair'}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-300 font-bold block mb-1">Worker's Fix Notes:</span>
                <p className="text-slate-200 bg-slate-950 p-3.5 rounded-xl border border-slate-800/80 leading-relaxed font-sans">
                  {resolution?.resolution_summary || 'The physical repair was carried out and completed on site.'}
                </p>
              </div>

              {/* Reopen Action Button */}
              {complaint.status !== 'REOPENED' && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReopenModal(true)}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-800/50 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    <span>Problem Still Exists? Reopen Report</span>
                  </button>
                </div>
              )}
            </div>

            {/* AFTER-FIX PHOTO (VERIFIED PROOF) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-200 font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Worker's After-Fix Photo</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Verified Proof
                </span>
              </div>

              {afterFixPhotos.length > 0 ? (
                <div className="space-y-2">
                  {afterFixPhotos.map((photoUrl, idx) => (
                    <div key={idx} className="relative group overflow-hidden rounded-xl border-2 border-emerald-700/50 bg-slate-950">
                      <img
                        src={photoUrl}
                        alt="Worker After-Fix Photo"
                        className="w-full h-52 object-cover transition duration-300 group-hover:scale-102"
                      />
                      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-black/80 backdrop-blur-sm text-[10px] font-bold text-emerald-300 border border-emerald-600">
                        AFTER-FIX PHOTO
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-44 flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-800 rounded-xl text-slate-500 text-center">
                  <AlertCircle className="w-6 h-6 text-slate-600 mb-1" />
                  <span>No after-fix photo attached yet.</span>
                </div>
              )}
            </div>
          </div>

          {/* Citizen Feedback Form */}
          <div className="pt-4 border-t border-slate-800/80">
            {complaint.feedback_rating ? (
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5 text-xs">
                <span className="text-slate-400 font-semibold block">Your Submitted Feedback:</span>
                <div className="flex items-center gap-1.5 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < complaint.feedback_rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`}
                    />
                  ))}
                  <span className="text-slate-300 ml-2 font-bold">{complaint.feedback_rating}/5 Star Rating</span>
                </div>
                {complaint.feedback_comment && (
                  <p className="text-slate-300 italic pt-1">"{complaint.feedback_comment}"</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                <span className="text-xs font-bold text-slate-200 block">
                  Rate the resolution quality:
                </span>

                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 text-amber-400 hover:scale-110 transition"
                      title={`${star} Star`}
                    >
                      <Star className={`w-6 h-6 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`} />
                    </button>
                  ))}
                  <span className="text-xs font-semibold text-slate-400 ml-2">{rating} out of 5 stars</span>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={issueResolved}
                      onChange={(e) => setIssueResolved(e.target.checked)}
                      className="rounded bg-slate-950 border-slate-800 text-cyan-500 focus:ring-0"
                    />
                    <span>I confirm the physical issue on the ground has been completely resolved.</span>
                  </label>
                </div>

                <div>
                  <textarea
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Optional feedback regarding the worker's fix..."
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingFeedback}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-lg transition"
                >
                  {submittingFeedback ? 'Submitting...' : 'Submit Citizen Feedback'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Incident Status Timeline */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span>Incident Audit Timeline</span>
        </h2>
        <IncidentTimeline history={timeline} />
      </div>

      {/* Reopen Modal */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span>Reopen Civic Complaint</span>
              </h3>
              <button onClick={() => setShowReopenModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              If the problem was not fixed properly, or the issue recurred immediately, describe what is still wrong. The Department Head and Worker will be notified to return and complete the repair.
            </p>

            <form onSubmit={handleReopen} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Reason for Reopening *
                </label>
                <textarea
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="e.g. The leak started again; the road patch is already peeling off..."
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowReopenModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reopening}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg shadow transition"
                >
                  {reopening ? 'Reopening...' : 'Confirm & Reopen Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
