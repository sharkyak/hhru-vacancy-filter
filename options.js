function byLine(text) {
  return text
    .split(/\r?\n/g)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function toText(list) {
  return (Array.isArray(list) ? list : []).join("\n");
}

function setStatus(msg, ok = true) {
  const status = document.getElementById('status');
  status.textContent = msg;
  status.className = 'status ' + (ok ? 'ok' : 'err');
}

document.addEventListener('DOMContentLoaded', () => {
  const textarea = document.getElementById('list');
  const saveBtn = document.getElementById('save');

  chrome.storage.sync.get({ blockedEmployers: [] }, (res) => {
    textarea.value = toText(res.blockedEmployers);
  });

  saveBtn.addEventListener('click', () => {
    const list = byLine(textarea.value);
    chrome.storage.sync.set({ blockedEmployers: list }, () => {
      if (chrome.runtime.lastError) {
        setStatus('Ошибка сохранения: ' + chrome.runtime.lastError.message, false);
      } else {
        setStatus('Сохранено');
        setTimeout(() => setStatus(''), 1200);
      }
    });
  });
});

