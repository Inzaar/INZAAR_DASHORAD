import React, { useEffect, useState } from 'react';
import api from '@/api/axiosInstance';
import { Loader2, RefreshCw } from 'lucide-react';

export default function DriveVideoPlayer({ lectureId, source, enrollmentId, userId, onLoading, ...videoProps }) {
  const [attempt, setAttempt] = useState(0);
  const [playback, setPlayback] = useState(null);
  useEffect(() => {
    const abort = new AbortController();
    setPlayback(null);
    onLoading?.(true);
    api.post('/lectures/' + lectureId + '/playback', { enrollmentId, userId }, { signal: abort.signal })
      .then(({ data }) => {
        if (!abort.signal.aborted) setPlayback({ lectureId, source, url: api.getUri({ url: data.data.path }) });
      })
      .catch(error => {
        if (!abort.signal.aborted) {
          setPlayback({ lectureId, source, error: error.response?.data?.message || 'Video could not be loaded. Please retry.' });
          onLoading?.(false);
        }
      });
    return () => abort.abort();
  }, [lectureId, source, enrollmentId, userId, attempt, onLoading]);
  const current = playback?.lectureId === lectureId && playback?.source === source ? playback : null;
  if (current?.error) return <div role="alert" className="w-full h-full min-h-48 bg-slate-950 text-white flex flex-col items-center justify-center gap-4 p-6 text-center">
    <p className="max-w-xl text-sm">{current.error}</p>
    <button type="button" onClick={() => setAttempt(n => n + 1)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2"><RefreshCw size={16} />Retry video</button>
  </div>;
  if (!current?.url) return <div role="status" className="flex h-full w-full min-h-48 items-center justify-center gap-3 bg-black text-white"><Loader2 className="animate-spin" />Loading lecture video…</div>;
  return <video {...videoProps} src={current.url} onError={() => {
    setPlayback({ lectureId, source, error: 'Video playback was interrupted or this format is unavailable. Please retry, or ask the course admin to upload a supported video.' });
    onLoading?.(false);
    videoProps.onPause?.();
  }} />;
}
