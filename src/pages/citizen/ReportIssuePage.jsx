import React, { useState } from 'react';
import { complaintApi } from '../../services/complaintApi.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import LeafletMap from '../../components/LeafletMap.jsx';
import {
  Upload,
  MapPin,
  Send,
  AlertCircle,
  CheckCircle2,
  FileText,
  Mic,
  Video,
  Image as ImageIcon,
  Building2,
  Trash2
} from 'lucide-react';

const CIVIC_CATEGORIES = [
  'Water (Leaking pipe, low pressure, dirty water)',
  'Roads (Potholes, broken tar, bad surface)',
  'Traffic (Traffic jam, broken signals, blocked lane)',
  'Garbage (Uncollected trash, overflow bin, dirty pile)',
  'Electricity (Streetlight broken, hanging wires, sparks)',
  'Drainage (Blocked gutter, overflowing sewage, rainwater)',
  'Parks (Damaged bench, fallen tree branch, playground)'
];

export default function ReportIssuePage({ onNavigate }) {
  const { t } = useLanguage();

  const [category, setCategory] = useState(CIVIC_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [coords, setCoords] = useState({ latitude: 12.9716, longitude: 77.5946 });

  // Media attachments
  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [mimeType, setMimeType] = useState(null);

  const [voiceFile, setVoiceFile] = useState(null);
  const [voiceName, setVoiceName] = useState('');

  const [videoFile, setVideoFile] = useState(null);
  const [videoName, setVideoName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError('Image file must be under 10MB.');
      return;
    }

    setMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      const full = reader.result;
      setImagePreview(full);
      const base64Data = full.split(',')[1];
      setImageBase64(base64Data);
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoiceName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setVoiceFile(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setVideoFile(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleMapLocationSelect = (selected) => {
    setCoords(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!description.trim() || description.trim().length < 3) {
      setError('Please provide a short description of the issue (at least 3 characters).');
      return;
    }

    setLoading(true);
    try {
      const mediaUrls = [];
      if (imagePreview) mediaUrls.push(imagePreview);
      if (voiceFile) mediaUrls.push(voiceFile);
      if (videoFile) mediaUrls.push(videoFile);

      // Clean category to pass primary keyword
      const catKeyword = category.split(' ')[0];

      const response = await complaintApi.submitComplaint({
        category: catKeyword,
        description: description.trim(),
        location_name: locationName || 'Reported Location',
        latitude: coords.latitude,
        longitude: coords.longitude,
        media_urls: mediaUrls,
        image: imagePreview,
        image_base64: imageBase64,
        mime_type: mimeType,
        voice_url: voiceFile,
        video_url: videoFile
      });

      setResult(response);
    } catch (err) {
      setError(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    const { complaint, incident, isNewIncident, ai_triage } = result;
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-950/50">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-100">
              Report Successfully Submitted
            </h2>
            <p className="text-xs text-slate-400">
              Your complaint has been saved in the system and sent to the handling municipal department.
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-left space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Complaint Number:</span>
              <span className="font-mono text-cyan-400 font-bold">#{complaint.id}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Issue Type:</span>
              <span className="text-slate-200 font-bold">{complaint.category}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Incident Code:</span>
              <span className="font-mono text-indigo-400 font-bold">{incident?.incident_code}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Current Status:</span>
              <span className="text-emerald-400 font-bold uppercase">{complaint.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Department Status:</span>
              <span className="text-slate-300 font-semibold">
                {isNewIncident ? 'New Work Order Created & Department Head Notified' : 'Grouped with Active Issue in Same Area'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => onNavigate(`/citizen/reports/${complaint.id}`)}
              className="w-full sm:w-auto px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow transition"
            >
              View Report Details
            </button>
            <button
              onClick={() => {
                setResult(null);
                setDescription('');
                setLocationName('');
                setImagePreview(null);
                setImageBase64(null);
                setVoiceFile(null);
                setVoiceName('');
                setVideoFile(null);
                setVideoName('');
              }}
              className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition"
            >
              Report Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <FileText className="w-5 h-5 text-cyan-400" />
          <span>Report a Civic Issue</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Tell us what needs fixing in your neighborhood. We will send it directly to the right municipal department.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800/80 rounded-xl text-xs text-red-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Form Inputs */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                1. What kind of issue is this?
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                {CIVIC_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                2. Describe the problem * (Any language)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Example: Deep pothole on the left lane near the signal. Two scooters skidded today. Please repair urgently..."
                rows={4}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500 leading-relaxed"
                required
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                You can write in English, Tamil, Hindi, Telugu, Kannada, or Malayalam.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                3. Street Name, Landmark, or Area
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g. Near Bus Stand, 2nd Cross, MG Road"
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <MapPin className="absolute right-3 top-3 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>

            {/* Media Uploads Section */}
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-semibold text-slate-300">
                4. Attach Photo, Voice note, or Video (Optional)
              </label>

              {/* Photo Upload */}
              <div className="border border-dashed border-slate-800 rounded-xl p-3 bg-slate-900/40 hover:border-slate-700 transition">
                {imagePreview ? (
                  <div className="flex items-center justify-between gap-3">
                    <img
                      src={imagePreview}
                      alt="Uploaded preview"
                      className="h-16 w-20 rounded-lg object-cover border border-slate-800"
                    />
                    <div className="text-xs text-left flex-1 truncate">
                      <span className="text-slate-200 font-semibold block truncate">Photo attached</span>
                      <span className="text-[10px] text-emerald-400">Ready to upload</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setImagePreview(null);
                        setImageBase64(null);
                      }}
                      className="p-1.5 text-rose-400 hover:text-rose-300 rounded hover:bg-slate-800"
                      title="Remove Photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-800 text-cyan-400">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-medium text-cyan-400 hover:text-cyan-300 block">
                        Add a Photo
                      </span>
                      <span className="text-[10px] text-slate-400">PNG or JPG up to 10MB</span>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Voice and Video row */}
              <div className="grid grid-cols-2 gap-3">
                {/* Voice Note */}
                <div className="border border-dashed border-slate-800 rounded-xl p-2.5 bg-slate-900/40 text-center">
                  {voiceName ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate text-slate-200">{voiceName}</span>
                      <button
                        type="button"
                        onClick={() => { setVoiceFile(null); setVoiceName(''); }}
                        className="text-rose-400 hover:text-rose-300 ml-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex items-center justify-center gap-2">
                      <Mic className="w-4 h-4 text-purple-400" />
                      <span className="text-xs text-purple-300 font-medium">Add Voice Note</span>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleVoiceUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* Video */}
                <div className="border border-dashed border-slate-800 rounded-xl p-2.5 bg-slate-900/40 text-center">
                  {videoName ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate text-slate-200">{videoName}</span>
                      <button
                        type="button"
                        onClick={() => { setVideoFile(null); setVideoName(''); }}
                        className="text-rose-400 hover:text-rose-300 ml-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex items-center justify-center gap-2">
                      <Video className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs text-indigo-300 font-medium">Add Video Clip</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={handleVideoUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Map coordinate picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-300">
                5. Click on the map to pinpoint exact location
              </label>
              <div className="text-[11px] text-cyan-400 font-mono">
                {coords.latitude}, {coords.longitude}
              </div>
            </div>

            <LeafletMap
              height="380px"
              center={[coords.latitude, coords.longitude]}
              selectedLocation={coords}
              onLocationSelect={handleMapLocationSelect}
            />
            <p className="text-[11px] text-slate-400">
              Tip: Click anywhere on the map to move the pinpoint pin directly to the complaint spot.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Submit Report to Municipality</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
