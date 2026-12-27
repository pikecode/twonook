// A permission sheet may outlive its dialog. Only its original request may use the stream.
export async function requestRecordingStream(
  signal: AbortSignal,
  acquire: () => Promise<MediaStream> = () => navigator.mediaDevices.getUserMedia({ audio: true })
): Promise<MediaStream | null> {
  if (signal.aborted) return null;
  const stream = await acquire();
  if (!signal.aborted) return stream;
  stream.getTracks().forEach((track) => track.stop());
  return null;
}

export function releaseRecorder(recorder: MediaRecorder | null, stream: MediaStream | null) {
  if (recorder) {
    recorder.onstop = null;
    recorder.onerror = null;
    recorder.ondataavailable = null;
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        /* Tracks still need releasing. */
      }
    }
  }
  stream?.getTracks().forEach((track) => track.stop());
}
