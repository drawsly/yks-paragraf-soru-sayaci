const timerElement = document.querySelector('#timer');
const timerPanel = document.querySelector('.timer-panel');
const statusElement = document.querySelector('#session-status');
const captionElement = document.querySelector('#timer-caption');
const sessionContext = document.querySelector('#session-context');
const startButton = document.querySelector('#start-button');
const topStartButton = document.querySelector('#start-session-button');
const pauseButton = document.querySelector('#pause-button');
const lapButton = document.querySelector('#lap-button');
const resetButton = document.querySelector('#reset-button');
const finishButton = document.querySelector('#finish-button');
const lapCount = document.querySelector('#lap-count');
const currentLapTime = document.querySelector('#current-lap-time');
const lapList = document.querySelector('#lap-list');
const form = document.querySelector('#record-form');
const formHelp = document.querySelector('#form-help');
const saveButton = document.querySelector('#save-button');
const discardButton = document.querySelector('#discard-button');
const recordCount = document.querySelector('#record-count');
const recordsBody = document.querySelector('#records-body');
const emptyState = document.querySelector('#empty-state');
const notice = document.querySelector('#notice');
const bookForm = document.querySelector('#book-form');
const bookNameInput = document.querySelector('#book-name');
const addBookButton = document.querySelector('#add-book-button');
const booksList = document.querySelector('#books-list');
const booksEmpty = document.querySelector('#books-empty');
const startDialog = document.querySelector('#start-dialog');
const startSessionForm = document.querySelector('#start-session-form');
const sessionBookSelect = document.querySelector('#session-book');
const sessionTestNumber = document.querySelector('#session-test-number');
const dialogEmpty = document.querySelector('#dialog-empty');
const confirmStartButton = document.querySelector('#confirm-start');
const practiceView = document.querySelector('#practice-view');
const statisticsView = document.querySelector('#statistics-view');
const practiceTab = document.querySelector('#practice-tab');
const statisticsTab = document.querySelector('#statistics-tab');
const averageNetElement = document.querySelector('#average-net');
const averageSecondsElement = document.querySelector('#average-seconds');
const statisticsSessionCount = document.querySelector('#statistics-session-count');
const bookStatisticsBody = document.querySelector('#book-statistics-body');
const statisticsEmpty = document.querySelector('#statistics-empty');

const fields = {
  questionCount: form.elements.questionCount,
  correctCount: form.elements.correctCount,
  wrongCount: form.elements.wrongCount,
  source: form.elements.source,
  note: form.elements.note,
};

let state = 'idle';
let currentView = 'practice';
let accumulatedMs = 0;
let startedAt = 0;
let currentLapAccumulatedMs = 0;
let currentLapStartedAt = 0;
let intervalId = null;
let noticeTimeoutId = null;
let books = [];
let records = [];
let currentSession = null;
let lapTimes = [];

function elapsedMilliseconds() {
  return accumulatedMs + (state === 'running' ? Date.now() - startedAt : 0);
}

function currentLapMilliseconds() {
  return currentLapAccumulatedMs + (state === 'running' ? Date.now() - currentLapStartedAt : 0);
}

function formatClock(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function renderTimer() {
  const totalSeconds = Math.floor(elapsedMilliseconds() / 1000);
  timerElement.textContent = formatClock(totalSeconds);
  timerElement.dataset.hasHours = String(totalSeconds >= 3600);
  currentLapTime.textContent = formatClock(Math.floor(currentLapMilliseconds() / 1000));
}

function renderLapTimes() {
  lapCount.textContent = String(lapTimes.length);
  lapList.replaceChildren();
  const firstVisibleIndex = Math.max(0, lapTimes.length - 6);
  lapTimes.slice(firstVisibleIndex).forEach((seconds, index) => {
    const item = document.createElement('li');
    item.textContent = `Soru ${firstVisibleIndex + index + 1} · ${formatClock(seconds)}`;
    lapList.append(item);
  });
}

function setState(nextState) {
  state = nextState;
  timerPanel.dataset.state = state;
  statusElement.dataset.state = state;
  statusElement.textContent = {
    idle: 'Hazır',
    running: 'Çalışıyor',
    paused: 'Duraklatıldı',
    complete: 'Tamamlandı',
  }[state];

  const isIdle = state === 'idle';
  const isRunning = state === 'running';
  const isPaused = state === 'paused';
  const isComplete = state === 'complete';

  startButton.hidden = !isIdle;
  topStartButton.disabled = !isIdle;
  pauseButton.hidden = isIdle || isComplete;
  pauseButton.textContent = isPaused ? 'Devam Et' : 'Duraklat';
  lapButton.hidden = isIdle || isComplete;
  lapButton.disabled = !isRunning;
  resetButton.hidden = !isPaused;
  finishButton.disabled = isIdle || isComplete;
  finishButton.hidden = isComplete;
  for (const field of Object.values(fields)) field.disabled = !isComplete;
  saveButton.disabled = !isComplete;
  discardButton.hidden = !isComplete;
  formHelp.textContent = isComplete
    ? `${lapTimes.length} soru süresi kaydedildi. Doğru ve yanlış sayılarının toplamı soru sayısını aşamaz.`
    : 'Süreyi bitirdikten sonra sonuçları girin.';
  captionElement.textContent = isRunning
    ? 'Süre akıyor. N ile soruyu tamamlayıp sonrakine geçin.'
    : isPaused
      ? 'Sayaç duraklatıldı; Devam Et veya R ile sıfırlayın.'
      : isComplete
        ? 'Süre durdu. Sonuçları girip kaydı ekleyin.'
        : 'Hazır olduğunuzda oturumu başlatın.';
  sessionContext.textContent = currentSession
    ? `${currentSession.bookName} · Test ${currentSession.testNumber}`
    : 'Kitap ve test seçerek başlayın.';
}

function resumeTimer() {
  const now = Date.now();
  startedAt = now;
  currentLapStartedAt = now;
  setState('running');
  renderTimer();
  intervalId = window.setInterval(renderTimer, 200);
}

function beginSession(session) {
  currentSession = session;
  accumulatedMs = 0;
  currentLapAccumulatedMs = 0;
  lapTimes = [];
  form.reset();
  renderLapTimes();
  resumeTimer();
}

function pauseTimer() {
  const now = Date.now();
  accumulatedMs += now - startedAt;
  currentLapAccumulatedMs += now - currentLapStartedAt;
  window.clearInterval(intervalId);
  intervalId = null;
  setState('paused');
  renderTimer();
}

function recordLap() {
  if (state !== 'running') return;
  const now = Date.now();
  currentLapAccumulatedMs += now - currentLapStartedAt;
  lapTimes.push(Math.floor(currentLapAccumulatedMs / 1000));
  currentLapAccumulatedMs = 0;
  currentLapStartedAt = now;
  renderTimer();
  renderLapTimes();
  captionElement.textContent = `${lapTimes.length}. soru ${formatClock(lapTimes.at(-1))} olarak kaydedildi.`;
}

function finishTimer() {
  const now = Date.now();
  if (state === 'running') {
    accumulatedMs += now - startedAt;
    currentLapAccumulatedMs += now - currentLapStartedAt;
    window.clearInterval(intervalId);
    intervalId = null;
  }
  if (currentLapAccumulatedMs > 0) {
    lapTimes.push(Math.floor(currentLapAccumulatedMs / 1000));
    currentLapAccumulatedMs = 0;
  }
  setState('complete');
  renderTimer();
  renderLapTimes();
  if (lapTimes.length > 0) fields.questionCount.value = String(lapTimes.length);
  fields.questionCount.focus();
}

function resetSession() {
  window.clearInterval(intervalId);
  intervalId = null;
  accumulatedMs = 0;
  startedAt = 0;
  currentLapAccumulatedMs = 0;
  currentLapStartedAt = 0;
  currentSession = null;
  lapTimes = [];
  form.reset();
  renderLapTimes();
  renderTimer();
  setState('idle');
}

function confirmReset() {
  if (state !== 'paused') return;
  if (window.confirm('Sayaç ve kaydedilmemiş soru süreleri sıfırlansın mı?')) resetSession();
}

function showNotice(message, kind = 'error') {
  window.clearTimeout(noticeTimeoutId);
  notice.textContent = message;
  notice.dataset.kind = kind;
  notice.hidden = false;
  noticeTimeoutId = window.setTimeout(() => {
    notice.hidden = true;
  }, 6000);
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || `İstek başarısız oldu (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

function formatDate(value) {
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatAverage(duration, questions) {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(duration / questions);
}

function formatNumber(value, digits = 2) {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(Object.is(value, -0) ? 0 : value);
}

function formatNet(correct, wrong, digits = 2) {
  return formatNumber(correct - wrong / 4, digits);
}

function createCell(text, className = '') {
  const cell = document.createElement('td');
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function getBookName(record) {
  if (record.bookName) return record.bookName;
  return books.find((book) => book.id === record.bookId)?.name || 'Kitap belirtilmedi';
}

function createLapCell(record) {
  const cell = document.createElement('td');
  const times = Array.isArray(record.lapTimes) ? record.lapTimes : [];
  if (times.length === 0) {
    cell.textContent = '—';
    return cell;
  }

  const details = document.createElement('details');
  details.className = 'lap-details';
  const summary = document.createElement('summary');
  summary.textContent = `${times.length} tur`;
  const list = document.createElement('ol');
  list.className = 'lap-detail-list';
  times.forEach((seconds, index) => {
    const item = document.createElement('li');
    item.textContent = `Soru ${index + 1}: ${formatClock(seconds)}`;
    list.append(item);
  });
  details.append(summary, list);
  cell.append(details);
  return cell;
}

function renderRecords() {
  recordsBody.replaceChildren();
  recordCount.textContent = `${records.length} kayıt`;
  emptyState.hidden = records.length !== 0;

  for (const record of records) {
    const row = document.createElement('tr');
    const testLabel = record.testNumber ? ` · Test ${record.testNumber}` : '';
    row.append(
      createCell(formatDate(record.createdAt)),
      createCell(`${getBookName(record)}${testLabel}`, 'session-cell'),
      createCell(formatClock(record.durationSeconds), 'numeric'),
      createCell(String(record.questionCount), 'numeric'),
      createCell(formatAverage(record.durationSeconds, record.questionCount), 'numeric'),
      createCell(String(record.correctCount), 'numeric'),
      createCell(String(record.wrongCount), 'numeric'),
      createCell(formatNet(record.correctCount, record.wrongCount), 'numeric'),
      createLapCell(record),
      createCell([record.source, record.note].filter(Boolean).join(' · ') || '—', 'note-cell'),
    );

    const actionCell = document.createElement('td');
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-button';
    deleteButton.textContent = 'Sil';
    deleteButton.setAttribute('aria-label', `${formatDate(record.createdAt)} tarihli kaydı sil`);
    deleteButton.addEventListener('click', () => deleteRecord(record));
    actionCell.append(deleteButton);
    row.append(actionCell);
    recordsBody.append(row);
  }
}

function renderBookStatistics() {
  bookStatisticsBody.replaceChildren();
  const groups = new Map();
  for (const record of records) {
    const name = getBookName(record);
    const key = record.bookId || `legacy:${name}`;
    const group = groups.get(key) || { name, sessions: 0, questions: 0, seconds: 0, net: 0 };
    group.sessions += 1;
    group.questions += record.questionCount;
    group.seconds += record.durationSeconds;
    group.net += record.correctCount - record.wrongCount / 4;
    groups.set(key, group);
  }

  const sortedGroups = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  statisticsEmpty.hidden = sortedGroups.length !== 0;
  for (const group of sortedGroups) {
    const row = document.createElement('tr');
    row.append(
      createCell(group.name),
      createCell(String(group.sessions), 'numeric'),
      createCell(String(group.questions), 'numeric'),
      createCell(formatNet(group.net / group.sessions), 'numeric'),
      createCell(formatAverage(group.seconds, group.questions), 'numeric'),
    );
    bookStatisticsBody.append(row);
  }
}

function renderStatistics() {
  statisticsSessionCount.textContent = String(records.length);
  if (records.length === 0) {
    averageNetElement.textContent = '—';
    averageSecondsElement.textContent = '—';
    renderBookStatistics();
    return;
  }

  const totalNet = records.reduce((sum, record) => sum + record.correctCount - record.wrongCount / 4, 0);
  const totalSeconds = records.reduce((sum, record) => sum + record.durationSeconds, 0);
  const totalQuestions = records.reduce((sum, record) => sum + record.questionCount, 0);
  averageNetElement.textContent = formatNumber(totalNet / records.length);
  averageSecondsElement.textContent = totalQuestions > 0 ? `${formatAverage(totalSeconds, totalQuestions)} sn` : '—';
  renderBookStatistics();
}

async function loadRecords() {
  try {
    records = await request('/api/records');
    renderRecords();
    renderStatistics();
    return true;
  } catch (error) {
    recordCount.textContent = 'Kayıtlar yüklenemedi';
    showNotice(`Geçmiş yüklenemedi: ${error.message}`);
    return false;
  }
}

function populateBookSelect() {
  const previousId = sessionBookSelect.value;
  sessionBookSelect.replaceChildren(new Option('Kitap seçin', ''));
  for (const book of books) {
    sessionBookSelect.add(new Option(book.name, book.id));
  }
  if (books.some((book) => book.id === previousId)) sessionBookSelect.value = previousId;
  sessionBookSelect.disabled = books.length === 0;
  confirmStartButton.disabled = books.length === 0 || !sessionBookSelect.value;
  dialogEmpty.hidden = books.length !== 0;
}

function renderBooks() {
  booksList.replaceChildren();
  booksEmpty.hidden = books.length !== 0;
  for (const book of books) {
    const item = document.createElement('li');
    item.className = 'book-item';
    const name = document.createElement('span');
    name.textContent = book.name;
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'book-delete';
    deleteButton.textContent = 'Sil';
    deleteButton.setAttribute('aria-label', `${book.name} kitabını sil`);
    deleteButton.addEventListener('click', () => deleteBook(book));
    item.append(name, deleteButton);
    booksList.append(item);
  }
  populateBookSelect();
}

async function loadBooks() {
  try {
    books = await request('/api/books');
    renderBooks();
    renderStatistics();
    return true;
  } catch (error) {
    showNotice(`Kitaplık yüklenemedi: ${error.message}`);
    return false;
  }
}

async function openStartDialog() {
  if (state !== 'idle') {
    showNotice('Yeni oturum başlatmadan önce mevcut oturumu bitirin veya sıfırlayın.');
    return;
  }
  if (!await loadBooks()) return;
  populateBookSelect();
  sessionTestNumber.value = '1';
  startDialog.showModal();
}

async function deleteBook(book) {
  if (!window.confirm(`“${book.name}” kitabı kitaplıktan silinsin mi? Eski oturum kayıtları korunur.`)) return;
  try {
    await request(`/api/books/${encodeURIComponent(book.id)}`, { method: 'DELETE' });
    await loadBooks();
    showNotice('Kitap kitaplıktan silindi; eski oturumlar korundu.', 'success');
  } catch (error) {
    showNotice(`Kitap silinemedi: ${error.message}`);
  }
}

async function deleteRecord(record) {
  const date = formatDate(record.createdAt);
  if (!window.confirm(`${date} tarihli çalışma kaydı silinsin mi?`)) return;

  try {
    await request(`/api/records/${encodeURIComponent(record.id)}`, { method: 'DELETE' });
    if (await loadRecords()) showNotice('Kayıt silindi.', 'success');
  } catch (error) {
    showNotice(`Kayıt silinemedi: ${error.message}`);
  }
}

function switchView(view) {
  currentView = view;
  const showPractice = view === 'practice';
  practiceView.hidden = !showPractice;
  statisticsView.hidden = showPractice;
  practiceTab.toggleAttribute('aria-current', showPractice);
  statisticsTab.toggleAttribute('aria-current', !showPractice);
  if (!showPractice) renderStatistics();
}

startButton.addEventListener('click', openStartDialog);
topStartButton.addEventListener('click', openStartDialog);
pauseButton.addEventListener('click', () => {
  if (state === 'running') pauseTimer();
  else if (state === 'paused') resumeTimer();
});
lapButton.addEventListener('click', recordLap);
resetButton.addEventListener('click', confirmReset);
finishButton.addEventListener('click', finishTimer);
discardButton.addEventListener('click', () => {
  form.reset();
  resetSession();
});

document.querySelector('#close-start-dialog').addEventListener('click', () => startDialog.close());
document.querySelector('#cancel-start').addEventListener('click', () => startDialog.close());
document.querySelector('#add-book-from-dialog').addEventListener('click', () => {
  startDialog.close();
  bookNameInput.focus();
  bookNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

sessionBookSelect.addEventListener('change', () => {
  confirmStartButton.disabled = !sessionBookSelect.value;
});

startSessionForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const book = books.find((entry) => entry.id === sessionBookSelect.value);
  const testNumber = Number(sessionTestNumber.value);
  if (!book || !Number.isSafeInteger(testNumber) || testNumber < 1 || testNumber > 10000) {
    showNotice('Başlamak için kitap ve 1–10000 arasında bir test numarası seçin.');
    return;
  }
  startDialog.close();
  beginSession({ bookId: book.id, bookName: book.name, testNumber });
});

bookForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = bookNameInput.value.trim();
  if (!name) {
    bookNameInput.focus();
    return;
  }

  addBookButton.disabled = true;
  addBookButton.textContent = 'Ekleniyor…';
  try {
    await request('/api/books', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    bookForm.reset();
    await loadBooks();
    showNotice('Kitap kitaplığa eklendi.', 'success');
  } catch (error) {
    showNotice(`Kitap eklenemedi: ${error.message}`);
  } finally {
    addBookButton.disabled = false;
    addBookButton.textContent = 'Yeni Ekle';
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state !== 'complete' || !currentSession) return;

  const questionCount = Number(fields.questionCount.value);
  const correctCount = Number(fields.correctCount.value);
  const wrongCount = Number(fields.wrongCount.value);
  if (correctCount + wrongCount > questionCount) {
    showNotice('Doğru ve yanlış sayılarının toplamı soru sayısını aşamaz.');
    fields.correctCount.focus();
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = 'Kaydediliyor…';
  const payload = {
    durationSeconds: Math.floor(accumulatedMs / 1000),
    questionCount,
    correctCount,
    wrongCount,
    source: fields.source.value.trim(),
    note: fields.note.value.trim(),
    lapTimes: [...lapTimes],
    ...currentSession,
  };

  try {
    await request('/api/records', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    form.reset();
    resetSession();
    if (await loadRecords()) showNotice('Çalışma kaydedildi.', 'success');
  } catch (error) {
    showNotice(`Kayıt eklenemedi: ${error.message}`);
  } finally {
    saveButton.textContent = 'Kaydı ekle';
    saveButton.disabled = state !== 'complete';
  }
});

practiceTab.addEventListener('click', () => switchView('practice'));
statisticsTab.addEventListener('click', () => switchView('statistics'));

function isTypingTarget(target) {
  return target instanceof Element
    && Boolean(target.closest('input, textarea, select, button, a, [contenteditable=""], [contenteditable="true"], [role="textbox"]'));
}

document.addEventListener('keydown', (event) => {
  if (event.repeat) {
    if (event.code === 'Space' && !startDialog.open && !isTypingTarget(event.target)) event.preventDefault();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || startDialog.open || isTypingTarget(event.target)) return;

  if (event.code === 'Space') {
    event.preventDefault();
    if (state === 'idle') openStartDialog();
    else if (state === 'running') pauseTimer();
    else if (state === 'paused') resumeTimer();
  } else if (event.key.toLowerCase() === 'n' && state === 'running') {
    event.preventDefault();
    recordLap();
  } else if (event.key.toLowerCase() === 'r' && state === 'paused') {
    event.preventDefault();
    confirmReset();
  }
});

setState('idle');
renderLapTimes();
renderTimer();
switchView(currentView);
loadRecords();
loadBooks();
