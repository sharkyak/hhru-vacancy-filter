const STORAGE_LEGACY_KEY = 'blockedEmployers';
const STORAGE_CHUNK_COUNT_KEY = 'blockedEmployersChunkCount';
const STORAGE_CHUNK_KEY_PREFIX = 'blockedEmployersChunk_';
const MAX_SYNC_ITEM_BYTES = 6000;
const textEncoder = new TextEncoder();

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

function encodeSize(value) {
  return textEncoder.encode(JSON.stringify(value)).length;
}

function chunkEmployers(list) {
  const chunks = [];
  let current = [];
  let currentSize = 2; // accounts for the surrounding [] in JSON

  for (const raw of list) {
    const item = typeof raw === 'string' ? raw : String(raw || '');
    if (!item) continue;

    const itemSize = encodeSize(item);
    if (itemSize + 2 > MAX_SYNC_ITEM_BYTES) {
      return {
        error: new Error('Одна из строк слишком длинная для синхронизации: ' + item.slice(0, 100)),
      };
    }

    const commaBytes = current.length === 0 ? 0 : 1;
    if (currentSize + commaBytes + itemSize > MAX_SYNC_ITEM_BYTES && current.length) {
      chunks.push(current);
      current = [];
      currentSize = 2;
    }

    const commaBytesAfterSplit = current.length === 0 ? 0 : 1;
    current.push(item);
    currentSize += commaBytesAfterSplit + itemSize;
  }

  if (current.length) {
    chunks.push(current);
  }

  return { chunks };
}

function loadBlockedEmployers(callback) {
  chrome.storage.sync.get(
    { [STORAGE_LEGACY_KEY]: [], [STORAGE_CHUNK_COUNT_KEY]: 0 },
    (res) => {
      if (chrome.runtime.lastError) {
        callback([], chrome.runtime.lastError);
        return;
      }

      const chunkCount = Number(res[STORAGE_CHUNK_COUNT_KEY]) || 0;
      if (chunkCount <= 0) {
        const legacy = Array.isArray(res[STORAGE_LEGACY_KEY]) ? res[STORAGE_LEGACY_KEY] : [];
        callback(legacy.map((item) => (typeof item === 'string' ? item : String(item || ''))));
        return;
      }

      const chunkKeys = Array.from({ length: chunkCount }, (_, idx) => STORAGE_CHUNK_KEY_PREFIX + idx);
      chrome.storage.sync.get(chunkKeys, (chunkRes) => {
        if (chrome.runtime.lastError) {
          callback([], chrome.runtime.lastError);
          return;
        }

        const aggregated = [];
        for (const key of chunkKeys) {
          const chunk = chunkRes[key];
          if (!Array.isArray(chunk)) continue;
          for (const raw of chunk) {
            const item = typeof raw === 'string' ? raw : String(raw || '');
            if (item) aggregated.push(item);
          }
        }
        callback(aggregated);
      });
    }
  );
}

function saveBlockedEmployers(list, onSuccess, onError) {
  const chunkResult = chunkEmployers(list);
  if (chunkResult.error) {
    onError(chunkResult.error);
    return;
  }

  chrome.storage.sync.get({ [STORAGE_CHUNK_COUNT_KEY]: 0 }, (res) => {
    if (chrome.runtime.lastError) {
      onError(chrome.runtime.lastError);
      return;
    }

    const previousCount = Number(res[STORAGE_CHUNK_COUNT_KEY]) || 0;
    const payload = { [STORAGE_CHUNK_COUNT_KEY]: chunkResult.chunks.length };
    chunkResult.chunks.forEach((chunk, idx) => {
      payload[STORAGE_CHUNK_KEY_PREFIX + idx] = chunk;
    });

    chrome.storage.sync.set(payload, () => {
      if (chrome.runtime.lastError) {
        onError(chrome.runtime.lastError);
        return;
      }

      const keysToRemove = [];
      for (let idx = chunkResult.chunks.length; idx < previousCount; idx += 1) {
        keysToRemove.push(STORAGE_CHUNK_KEY_PREFIX + idx);
      }
      keysToRemove.push(STORAGE_LEGACY_KEY);

      if (keysToRemove.length === 0) {
        onSuccess();
        return;
      }

      chrome.storage.sync.remove(keysToRemove, () => {
        if (chrome.runtime.lastError) {
          onError(chrome.runtime.lastError);
          return;
        }
        onSuccess();
      });
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const textarea = document.getElementById('list');
  const saveBtn = document.getElementById('save');

  loadBlockedEmployers((list, err) => {
    if (err) {
      setStatus('Ошибка загрузки: ' + err.message, false);
    }
    textarea.value = toText(list);
  });

  saveBtn.addEventListener('click', () => {
    const list = byLine(textarea.value);
    saveBlockedEmployers(
      list,
      () => {
        setStatus('Сохранено');
        setTimeout(() => setStatus(''), 1200);
      },
      (err) => {
        setStatus('Ошибка сохранения: ' + err.message, false);
      }
    );
  });
});
