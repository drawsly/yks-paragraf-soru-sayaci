const timerElement = document.querySelector('#timer');
const timerPanel = document.querySelector('.timer-panel');
const statusElement = document.querySelector('#session-status');
const statusLabelElement = document.querySelector('#session-status .status-label');
const captionElement = document.querySelector('#timer-caption');
const sessionContext = document.querySelector('#session-context');
const topStartButton = document.querySelector('#start-session-button');
const workbenchStartButton = document.querySelector('#workbench-start-button');
const pauseButton = document.querySelector('#pause-button');
const pauseButtonLabel = document.querySelector('#pause-button-label');
const lapButton = document.querySelector('#lap-button');
const resetButton = document.querySelector('#reset-button');
const finishButton = document.querySelector('#finish-button');
const discardButton = document.querySelector('#discard-button');
const sessionNote = document.querySelector('#session-note');
const lapCount = document.querySelector('#lap-count');
const currentLapTime = document.querySelector('#current-lap-time');
const lapList = document.querySelector('#lap-list');
const lapDialog = document.querySelector('#lap-dialog');
const lapDialogContext = document.querySelector('#lap-dialog-context');
const lapDialogSummary = document.querySelector('#lap-dialog-summary');
const lapDialogList = document.querySelector('#lap-dialog-list');
const recordCount = document.querySelector('#record-count');
const recordsBody = document.querySelector('#records-body');
const emptyState = document.querySelector('#empty-state');
const notice = document.querySelector('#notice');
const bookForm = document.querySelector('#book-form');
const bookNameInput = document.querySelector('#book-name');
const addBookButton = document.querySelector('#add-book-button');
const booksDisclosure = document.querySelector('#books-disclosure');
const bookCount = document.querySelector('#book-count');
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
const averageSecondsElement = document.querySelector('#average-seconds');
const totalDurationElement = document.querySelector('#total-duration');
const totalQuestionsElement = document.querySelector('#total-questions');
const statisticsSessionCount = document.querySelector('#statistics-session-count');
const bookStatisticsBody = document.querySelector('#book-statistics-body');
const statisticsEmpty = document.querySelector('#statistics-empty');
const weeklyTotalElement = document.querySelector('#weekly-total');
const activityChart = document.querySelector('#activity-chart');
const activityEmpty = document.querySelector('#activity-empty');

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
  statusLabelElement.textContent = {
    idle: 'Hazır',
    running: 'Çalışıyor',
    paused: 'Duraklatıldı',
    complete: 'Tamamlandı',
  }[state];

  const isIdle = state === 'idle';
  const isRunning = state === 'running';
  const isPaused = state === 'paused';
  const isComplete = state === 'complete';

  topStartButton.disabled = !isIdle;
  topStartButton.querySelector('span').textContent = isIdle ? 'Paragrafa Başla' : 'Oturum açık';
  workbenchStartButton.hidden = !isIdle;
  pauseButton.hidden = isIdle || isComplete;
  pauseButtonLabel.textContent = isPaused ? 'Devam Et' : 'Duraklat';
  lapButton.hidden = isIdle || isComplete;
  lapButton.disabled = !isRunning;
  resetButton.hidden = !isPaused;
  finishButton.hidden = isIdle;
  finishButton.disabled = isIdle || isComplete;
  finishButton.textContent = isComplete ? 'Kaydı yeniden dene' : 'Bitir & Kaydet';
  discardButton.hidden = !isComplete;
  sessionNote.disabled = isIdle;
  captionElement.textContent = isRunning
    ? 'Süre akıyor. N ile soruyu tamamlayıp sonrakine geçin.'
    : isPaused
      ? 'Sayaç duraklatıldı; Devam Et veya R ile sıfırlayın.'
      : isComplete
        ? 'Süre tamamlandı; kayıt sunucuya ekleniyor.'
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
  sessionNote.value = '';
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

async function finishTimer() {
  if (!currentSession || !['running', 'paused', 'complete'].includes(state)) return;

  if (state !== 'complete') {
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
  }

  finishButton.disabled = true;
  finishButton.textContent = 'Kaydediliyor…';
  discardButton.disabled = true;
  sessionNote.disabled = true;
  captionElement.textContent = 'Süre tamamlandı; kayıt ekleniyor…';

  try {
    await request('/api/records', {
      method: 'POST',
      body: JSON.stringify({
        durationSeconds: Math.floor(accumulatedMs / 1000),
        note: sessionNote.value.trim(),
        lapTimes: [...lapTimes],
        ...currentSession,
      }),
    });
    resetSession();
    if (await loadRecords()) showNotice('Çalışma kaydedildi.', 'success');
  } catch (error) {
    finishButton.textContent = 'Kaydı yeniden dene';
    finishButton.disabled = false;
    discardButton.disabled = false;
    sessionNote.disabled = false;
    captionElement.textContent = 'Kayıt eklenemedi; yeniden deneyin veya oturumu atın.';
    showNotice(`Kayıt eklenemedi: ${error.message}`);
  }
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
  sessionNote.value = '';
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
  if (questions <= 0) return '—';
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(duration / questions);
}

function getQuestionCount(record) {
  if (Number.isSafeInteger(record.questionCount)) return record.questionCount;
  return Array.isArray(record.lapTimes) ? record.lapTimes.length : 0;
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function renderActivityChart() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return { date, key: localDateKey(date), seconds: 0, sessions: 0 };
  });
  const dayByKey = new Map(days.map((day) => [day.key, day]));

  for (const record of records) {
    const date = new Date(record.createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const day = dayByKey.get(localDateKey(date));
    if (!day) continue;
    day.seconds += record.durationSeconds;
    day.sessions += 1;
  }

  const peakSeconds = Math.max(1, ...days.map((day) => day.seconds));
  const totalSeconds = days.reduce((sum, day) => sum + day.seconds, 0);
  weeklyTotalElement.textContent = formatClock(totalSeconds);
  activityEmpty.hidden = days.some((day) => day.sessions > 0);
  activityChart.replaceChildren();

  for (const day of days) {
    const item = document.createElement('li');
    item.className = 'activity-day';
    if (day.key === localDateKey(today)) item.classList.add('is-today');
    if (day.seconds === 0) item.classList.add('is-empty');
    const weekday = document.createElement('span');
    weekday.className = 'activity-weekday';
    weekday.textContent = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' })
      .format(day.date)
      .replace('.', '');
    const value = document.createElement('span');
    value.className = 'activity-time';
    value.textContent = day.seconds === 0 ? '—' : formatClock(day.seconds);
    const track = document.createElement('div');
    track.className = 'activity-track';
    const fill = document.createElement('div');
    fill.className = 'activity-fill';
    fill.style.setProperty('--activity-level', String(day.seconds === 0 ? 0 : Math.max(0.04, day.seconds / peakSeconds)));
    track.append(fill);
    const dateLabel = document.createElement('time');
    dateLabel.className = 'activity-date';
    dateLabel.dateTime = day.key;
    dateLabel.textContent = String(day.date.getDate());
    item.setAttribute('aria-label', `${weekday.textContent} ${day.date.getDate()}: ${formatClock(day.seconds)}, ${day.sessions} oturum`);
    item.append(value, track, weekday, dateLabel);
    activityChart.append(item);
  }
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

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lap-open-button';
  button.textContent = `${times.length} tur`;
  button.setAttribute('aria-label', `${times.length} soru turunun sürelerini göster`);
  button.addEventListener('click', () => {
    const testLabel = record.testNumber ? ` · Test ${record.testNumber}` : '';
    lapDialogContext.textContent = `${getBookName(record)}${testLabel} · ${formatDate(record.createdAt)}`;

    const minSeconds = Math.min(...times);
    const maxSeconds = Math.max(...times);
    const avgSeconds = times.reduce((sum, s) => sum + s, 0) / times.length;
    lapDialogSummary.replaceChildren();
    for (const [label, value] of [
      ['Soru', String(times.length)],
      ['Ortalama', `${formatAverage(avgSeconds, 1)} sn`],
      ['En hızlı', formatClock(minSeconds)],
      ['En yavaş', formatClock(maxSeconds)],
    ]) {
      const chip = document.createElement('span');
      chip.className = 'lap-summary-chip';
      const strong = document.createElement('strong');
      strong.textContent = value;
      chip.append(`${label}: `, strong);
      lapDialogSummary.append(chip);
    }

    lapDialogList.replaceChildren();
    times.forEach((seconds, index) => {
      const item = document.createElement('li');
      if (times.length > 1) {
        if (seconds === minSeconds) item.className = 'lap-fastest';
        else if (seconds === maxSeconds) item.className = 'lap-slowest';
      }
      const label = document.createElement('span');
      label.textContent = `Soru ${index + 1}`;
      const time = document.createElement('time');
      time.textContent = formatClock(seconds);
      item.append(label, time);
      lapDialogList.append(item);
    });
    lapDialog.showModal();
  });
  cell.append(button);
  return cell;
}

function renderRecords() {
  recordsBody.replaceChildren();
  recordCount.textContent = `${records.length} kayıt`;
  emptyState.hidden = records.length !== 0;

  for (const record of records) {
    const row = document.createElement('tr');
    const questionCount = getQuestionCount(record);

    const sessionCell = document.createElement('td');
    sessionCell.className = 'session-cell';
    sessionCell.textContent = getBookName(record);
    if (record.testNumber) {
      const badge = document.createElement('span');
      badge.className = 'test-badge';
      badge.textContent = `Test ${record.testNumber}`;
      sessionCell.append(badge);
    }

    row.append(
      createCell(formatDate(record.createdAt)),
      sessionCell,
      createCell(formatClock(record.durationSeconds), 'numeric'),
      createCell(String(questionCount), 'numeric'),
      createCell(formatAverage(record.durationSeconds, questionCount), 'numeric'),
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
    const group = groups.get(key) || { name, sessions: 0, questions: 0, seconds: 0, questionSeconds: 0 };
    group.sessions += 1;
    const questionCount = getQuestionCount(record);
    group.questions += questionCount;
    group.seconds += record.durationSeconds;
    if (questionCount > 0) group.questionSeconds += record.durationSeconds;
    groups.set(key, group);
  }

  const sortedGroups = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  statisticsEmpty.hidden = sortedGroups.length !== 0;
  const totalBookSeconds = sortedGroups.reduce((sum, group) => sum + group.seconds, 0);
  for (const group of sortedGroups) {
    const row = document.createElement('tr');
    const pct = totalBookSeconds > 0 ? Math.round((group.seconds / totalBookSeconds) * 100) : 0;
    const shareCell = document.createElement('td');
    shareCell.className = 'share-cell';
    const wrap = document.createElement('div');
    wrap.className = 'share-bar-wrap';
    const track = document.createElement('div');
    track.className = 'share-bar-track';
    const fill = document.createElement('div');
    fill.className = 'share-bar-fill';
    fill.style.width = `${pct}%`;
    track.append(fill);
    const pctLabel = document.createElement('span');
    pctLabel.className = 'share-bar-pct';
    pctLabel.textContent = `%${pct}`;
    wrap.append(track, pctLabel);
    shareCell.append(wrap);

    row.append(
      createCell(group.name, 'session-cell'),
      createCell(String(group.sessions), 'numeric'),
      createCell(String(group.questions), 'numeric'),
      createCell(formatClock(group.seconds), 'numeric'),
      createCell(formatAverage(group.questionSeconds, group.questions), 'numeric'),
      shareCell,
    );
    bookStatisticsBody.append(row);
  }
}

function renderStatistics() {
  statisticsSessionCount.textContent = String(records.length);
  const totalSeconds = records.reduce((sum, record) => sum + record.durationSeconds, 0);
  const allQuestions = records.reduce((sum, record) => sum + getQuestionCount(record), 0);
  const recordsWithQuestions = records.filter((record) => getQuestionCount(record) > 0);
  const totalQuestions = recordsWithQuestions.reduce((sum, record) => sum + getQuestionCount(record), 0);
  const questionSeconds = recordsWithQuestions.reduce((sum, record) => sum + record.durationSeconds, 0);
  totalDurationElement.textContent = formatClock(totalSeconds);
  totalQuestionsElement.textContent = String(allQuestions);
  averageSecondsElement.textContent = totalQuestions > 0 ? `${formatAverage(questionSeconds, totalQuestions)} sn` : '—';
  renderActivityChart();
  renderBookStatistics();
}

async function loadRecords() {
  try {
    records = await request('/api/records');
    renderRecords();
    renderStatistics();
    renderBooks();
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
  bookCount.textContent = `${books.length} kitap`;
  booksEmpty.hidden = books.length !== 0;
  for (const book of books) {
    const item = document.createElement('li');
    item.className = 'book-item';
    const name = document.createElement('span');
    name.textContent = book.name;
    const sessionCount = records.filter((r) => r.bookId === book.id || r.bookName === book.name).length;
    const badge = document.createElement('span');
    badge.className = 'book-session-badge';
    badge.textContent = `${sessionCount} oturum`;
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'book-delete';
    deleteButton.textContent = 'Sil';
    deleteButton.setAttribute('aria-label', `${book.name} kitabını sil`);
    deleteButton.addEventListener('click', () => deleteBook(book));
    item.append(name, badge, deleteButton);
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

function suggestNextTestNumber(bookId) {
  if (!bookId) return 1;
  const book = books.find((b) => b.id === bookId);
  const matching = records.filter((r) => (r.bookId === bookId || (book && r.bookName === book.name)) && Number.isSafeInteger(r.testNumber));
  if (matching.length === 0) return 1;
  return Math.min(10000, Math.max(...matching.map((r) => r.testNumber)) + 1);
}

async function openStartDialog() {
  if (state !== 'idle') {
    showNotice('Yeni oturum başlatmadan önce mevcut oturumu bitirin veya sıfırlayın.');
    return;
  }
  if (!await loadBooks()) return;
  populateBookSelect();
  sessionTestNumber.value = String(suggestNextTestNumber(sessionBookSelect.value));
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
  if (showPractice) practiceTab.setAttribute('aria-current', 'page');
  else practiceTab.removeAttribute('aria-current');
  if (!showPractice) statisticsTab.setAttribute('aria-current', 'page');
  else statisticsTab.removeAttribute('aria-current');
  if (!showPractice) renderStatistics();
}

topStartButton.addEventListener('click', openStartDialog);
workbenchStartButton.addEventListener('click', openStartDialog);
pauseButton.addEventListener('click', () => {
  if (state === 'running') pauseTimer();
  else if (state === 'paused') resumeTimer();
});
lapButton.addEventListener('click', recordLap);
resetButton.addEventListener('click', confirmReset);
finishButton.addEventListener('click', finishTimer);
discardButton.addEventListener('click', () => {
  if (state === 'complete' && window.confirm('Kaydedilemeyen oturum ve not silinsin mi?')) resetSession();
});

document.querySelector('#close-start-dialog').addEventListener('click', () => startDialog.close());
document.querySelector('#cancel-start').addEventListener('click', () => startDialog.close());
document.querySelector('#add-book-from-dialog').addEventListener('click', () => {
  startDialog.close();
  booksDisclosure.open = true;
  bookNameInput.focus();
  bookNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

sessionBookSelect.addEventListener('change', () => {
  confirmStartButton.disabled = !sessionBookSelect.value;
  sessionTestNumber.value = String(suggestNextTestNumber(sessionBookSelect.value));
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
