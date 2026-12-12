/*
  One save path for every export.

  A browser gets the normal <a download>. The Android WebView drops that click,
  so the shell saves the bytes through MediaStore and shows its own toast.
  The call stays fire-and-forget: the page announces the file it handed over,
  and the shell reports a failure itself.
*/
function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function saveBlob(blob: Blob, filename: string): void {
  const shell = window.MotionLabShell;
  if (shell?.saveFile) {
    toBase64(blob)
      .then((base64) => shell.saveFile?.(filename, blob.type || 'application/octet-stream', base64))
      .catch(() => {
        /* the shell shows its own failure message */
      });
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
