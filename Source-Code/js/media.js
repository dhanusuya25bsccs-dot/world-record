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

  function pickFile(mediaType) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = acceptFor(mediaType);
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

  global.SkillStreakMedia = {
    acceptFor: acceptFor,
    pickFile: pickFile,
    fileToDataUrl: fileToDataUrl
  };
})(window);
