/* SkillStreak — media capture, picking and preview helpers */
(function (global) {
  'use strict';

  const ACCEPT_MAP = {
    photo: 'image/*',
    audio: 'audio/*',
    video: 'video/*'
  };

  function acceptFor(mediaType) {
    return ACCEPT_MAP[mediaType] || '';
  }

  function pickFile(mediaType, capture) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = acceptFor(mediaType);
      if (capture) input.setAttribute('capture', capture);
      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        if (file) resolve(file);
        else reject(new Error('No file selected.'));
      }, { once: true });
      input.click();
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('Could not read the selected file.')); };
      reader.readAsDataURL(file);
    });
  }

  function canRecord(mediaType) {
    return Boolean(
      global.navigator && global.navigator.mediaDevices &&
      typeof global.navigator.mediaDevices.getUserMedia === 'function' &&
      typeof global.MediaRecorder !== 'undefined'
    );
  }

  function startRecording(mediaType) {
    if (!canRecord(mediaType)) {
      return Promise.reject(new Error('Live recording is not supported in this browser. Use file upload instead.'));
    }
    const constraints = mediaType === 'audio' ? { audio: true } : { audio: true, video: true };
    return global.navigator.mediaDevices.getUserMedia(constraints).then(stream => {
      const mimeCandidates = mediaType === 'audio'
        ? ['audio/webm', 'audio/mp4', 'audio/ogg']
        : ['video/webm', 'video/mp4'];
      const mimeType = mimeCandidates.find(type => global.MediaRecorder.isTypeSupported(type)) || '';
      const options = mimeType ? { mimeType: mimeType } : {};
      const recorder = new global.MediaRecorder(stream, options);
      const chunks = [];
      recorder.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };

      let stopped = false;
      return {
        stop: function () {
          return new Promise((resolve, reject) => {
            if (stopped) { reject(new Error('Recording already stopped.')); return; }
            stopped = true;
            recorder.onstop = function () {
              stream.getTracks().forEach(track => track.stop());
              const ext = mediaType === 'audio' ? 'webm' : 'webm';
              const blob = new Blob(chunks, { type: recorder.mimeType || (mediaType === 'audio' ? 'audio/webm' : 'video/webm') });
              resolve({ blob: blob, name: 'recording-' + Date.now() + '.' + ext });
            };
            recorder.onerror = function () {
              stream.getTracks().forEach(track => track.stop());
              reject(new Error('Recording failed.'));
            };
            recorder.stop();
          });
        },
        cancel: function () {
          stopped = true;
          if (recorder.state !== 'inactive') recorder.stop();
          stream.getTracks().forEach(track => track.stop());
        }
      };
    });
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  global.SkillStreakMedia = {
    acceptFor: acceptFor,
    pickFile: pickFile,
    fileToDataUrl: fileToDataUrl,
    canRecord: canRecord,
    startRecording: startRecording,
    formatSize: formatSize
  };
})(window);
