const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');

const DEFAULT_DATA_FILE = path.join(__dirname, 'data', 'records.json');
const DEFAULT_BOOKS_FILE = path.join(__dirname, 'data', 'books.json');
const MAX_NOTE_LENGTH = 500;
const MAX_SOURCE_LENGTH = 120;
const MAX_BOOK_NAME_LENGTH = 120;
const MAX_LAP_COUNT = 1000;

function createJsonStore(filePath) {
  let mutationQueue = Promise.resolve();

  async function read() {
    const content = await fs.readFile(filePath, 'utf8');
    const entries = JSON.parse(content);
    if (!Array.isArray(entries)) {
      throw new Error(`JSON dosyası bir dizi olmalıdır: ${path.basename(filePath)}`);
    }
    return entries;
  }

  function mutate(update) {
    const mutation = mutationQueue.then(async () => {
      const entries = await read();
      const { value, changed = true } = update(entries);
      if (!changed) return value;
      const temporaryFile = `${filePath}.${process.pid}.tmp`;
      await fs.writeFile(temporaryFile, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
      await fs.rename(temporaryFile, filePath);
      return value;
    });
    mutationQueue = mutation.then(() => {}, () => {});
    return mutation;
  }

  return { read, mutate };
}

function validateBook(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Geçerli bir kitap adı gönderin.';
  }
  if (typeof input.name !== 'string' || !input.name.trim()) {
    return 'Kitap adı boş olamaz.';
  }
  if (input.name.trim().length > MAX_BOOK_NAME_LENGTH) {
    return `Kitap adı en fazla ${MAX_BOOK_NAME_LENGTH} karakter olabilir.`;
  }
  return null;
}

function validateRecord(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Geçerli bir kayıt gönderin.';
  }

  const { durationSeconds } = input;
  if (input.lapTimes !== undefined && (
    !Array.isArray(input.lapTimes)
    || input.lapTimes.length > MAX_LAP_COUNT
    || !input.lapTimes.every((seconds) => Number.isSafeInteger(seconds) && seconds >= 0)
  )) {
    return `Tur süreleri sıfır veya daha büyük tam sayı saniyelerden oluşmalı (en fazla ${MAX_LAP_COUNT} tur).`;
  }
  const lapTimes = input.lapTimes || [];
  const questionCount = input.questionCount === undefined ? lapTimes.length : input.questionCount;
  const hasQuestionCount = input.questionCount !== undefined;
  const hasCorrectCount = input.correctCount !== undefined;
  const hasWrongCount = input.wrongCount !== undefined;

  if (!Number.isSafeInteger(questionCount) || questionCount < 0 || (hasQuestionCount && questionCount < 1)) {
    return 'Soru sayısı sıfır veya daha büyük olmalı; elle girildiğinde en az 1 olmalıdır.';
  }
  if (hasCorrectCount !== hasWrongCount) {
    return 'Doğru ve yanlış sayıları birlikte gönderilmelidir.';
  }
  if (hasCorrectCount) {
    if (![input.correctCount, input.wrongCount].every((value) => Number.isSafeInteger(value) && value >= 0)) {
      return 'Doğru ve yanlış sayıları sıfır veya daha büyük tam sayı olmalıdır.';
    }
    if (questionCount < 1) {
      return 'Sonuç girildiğinde soru sayısı en az 1 olmalıdır.';
    }
    if (input.correctCount + input.wrongCount > questionCount) {
      return 'Doğru ve yanlış sayılarının toplamı soru sayısını aşamaz.';
    }
  }
  if (!Number.isSafeInteger(durationSeconds) || durationSeconds < 0) {
    return 'Süre sıfır veya daha büyük tam sayı saniye olmalıdır.';
  }

  const hasBookMetadata = ['bookId', 'bookName', 'testNumber'].some((field) => input[field] !== undefined);
  if (hasBookMetadata) {
    if (typeof input.bookId !== 'string' || !input.bookId.trim() || input.bookId.length > 100) {
      return 'Kayıt için geçerli bir kitap seçin.';
    }
    if (typeof input.bookName !== 'string' || !input.bookName.trim() || input.bookName.length > MAX_BOOK_NAME_LENGTH) {
      return 'Kayıt için geçerli bir kitap adı gönderin.';
    }
    if (!Number.isSafeInteger(input.testNumber) || input.testNumber < 1) {
      return 'Test numarası en az 1 olan bir tam sayı olmalıdır.';
    }
  }

  for (const [field, label, maxLength] of [
    ['source', 'Kaynak', MAX_SOURCE_LENGTH],
    ['note', 'Not', MAX_NOTE_LENGTH],
  ]) {
    if (input[field] !== undefined && typeof input[field] !== 'string') {
      return `${label} metin olmalıdır.`;
    }
    if (typeof input[field] === 'string' && input[field].length > maxLength) {
      return `${label} en fazla ${maxLength} karakter olabilir.`;
    }
  }

  return null;
}

function createApp({
  recordsFile = process.env.DATA_FILE || DEFAULT_DATA_FILE,
  booksFile = process.env.BOOKS_FILE || DEFAULT_BOOKS_FILE,
} = {}) {
  const app = express();
  const recordsStore = createJsonStore(recordsFile);
  const booksStore = createJsonStore(booksFile);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/records', async (_request, response, next) => {
    try {
      const records = await recordsStore.read();
      records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      response.json(records);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/records', async (request, response, next) => {
    const validationError = validateRecord(request.body);
    if (validationError) {
      response.status(400).json({ error: validationError });
      return;
    }

    try {
      const record = await recordsStore.mutate((records) => {
        const nextRecord = {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          durationSeconds: request.body.durationSeconds,
          questionCount: request.body.questionCount ?? request.body.lapTimes?.length ?? 0,
          note: (request.body.note || '').trim(),
          lapTimes: request.body.lapTimes || [],
        };
        if (request.body.source !== undefined) nextRecord.source = request.body.source.trim();
        if (request.body.correctCount !== undefined) {
          nextRecord.correctCount = request.body.correctCount;
          nextRecord.wrongCount = request.body.wrongCount;
        }
        if (request.body.bookId !== undefined) {
          nextRecord.bookId = request.body.bookId;
          nextRecord.bookName = request.body.bookName.trim();
          nextRecord.testNumber = request.body.testNumber;
        }
        records.push(nextRecord);
        return { value: nextRecord };
      });
      response.status(201).json(record);
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/records/:id', async (request, response, next) => {
    try {
      const deleted = await recordsStore.mutate((records) => {
        const remaining = records.filter((record) => record.id !== request.params.id);
        if (remaining.length === records.length) return { value: false, changed: false };
        records.splice(0, records.length, ...remaining);
        return { value: true };
      });
      if (!deleted) {
        response.status(404).json({ error: 'Kayıt bulunamadı.' });
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/books', async (_request, response, next) => {
    try {
      const books = await booksStore.read();
      books.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      response.json(books);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/books', async (request, response, next) => {
    const validationError = validateBook(request.body);
    if (validationError) {
      response.status(400).json({ error: validationError });
      return;
    }

    try {
      const result = await booksStore.mutate((books) => {
        const name = request.body.name.trim();
        const duplicate = books.some((book) => book.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'));
        if (duplicate) return { value: { duplicate: true }, changed: false };

        const book = {
          id: crypto.randomUUID(),
          name,
          createdAt: new Date().toISOString(),
        };
        books.push(book);
        return { value: { book } };
      });
      if (result.duplicate) {
        response.status(409).json({ error: 'Bu kitap zaten listede.' });
        return;
      }
      response.status(201).json(result.book);
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/books/:id', async (request, response, next) => {
    try {
      const deleted = await booksStore.mutate((books) => {
        const remaining = books.filter((book) => book.id !== request.params.id);
        if (remaining.length === books.length) return { value: false, changed: false };
        books.splice(0, books.length, ...remaining);
        return { value: true };
      });
      if (!deleted) {
        response.status(404).json({ error: 'Kitap bulunamadı.' });
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API adresi bulunamadı.' });
  });
  app.use((error, _request, response, _next) => {
    console.error('İstek işlenemedi:', error);
    if (response.headersSent) return;
    if (error instanceof SyntaxError && 'body' in error) {
      response.status(400).json({ error: 'İstek gövdesi geçerli JSON değil.' });
      return;
    }
    response.status(500).json({ error: 'Sunucu hatası. Kayıt dosyasını ve sunucu günlüklerini kontrol edin.' });
  });

  return app;
}

async function initializeRecordsFile(filePath = process.env.DATA_FILE || DEFAULT_DATA_FILE) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.access(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.writeFile(filePath, '[]\n', { flag: 'wx' });
  }
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  Promise.all([
    initializeRecordsFile(process.env.DATA_FILE || DEFAULT_DATA_FILE),
    initializeRecordsFile(process.env.BOOKS_FILE || DEFAULT_BOOKS_FILE),
  ])
    .then(() => {
      createApp().listen(port, '0.0.0.0', () => {
        console.log(`Paragraf sayacı http://localhost:${port} adresinde hazır.`);
      });
    })
    .catch((error) => {
      console.error('Kayıt dosyası başlatılamadı:', error);
      process.exitCode = 1;
    });
}

module.exports = { createApp, initializeRecordsFile, validateBook, validateRecord };
