const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createApp, initializeRecordsFile } = require('../server');

test('records are validated, persisted, listed, and deleted without losing concurrent writes', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'paragraf-sayaci-'));
  const recordsFile = path.join(directory, 'records.json');
  const booksFile = path.join(directory, 'books.json');
  await initializeRecordsFile(recordsFile);
  await initializeRecordsFile(booksFile);

  const server = createApp({ recordsFile, booksFile }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(directory, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const initial = await fetch(`${baseUrl}/api/records`);
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await initial.json(), []);
  assert.deepEqual(await (await fetch(`${baseUrl}/api/books`)).json(), []);

  const createdBookResponse = await fetch(`${baseUrl}/api/books`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Paragraf Yolu' }),
  });
  assert.equal(createdBookResponse.status, 201);
  const book = await createdBookResponse.json();
  assert.ok(book.id && book.createdAt);

  const duplicateBook = await fetch(`${baseUrl}/api/books`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: ' paragraf yolu ' }),
  });
  assert.equal(duplicateBook.status, 409);
  assert.equal(JSON.parse(await fs.readFile(booksFile, 'utf8')).length, 1);

  const invalid = await fetch(`${baseUrl}/api/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      durationSeconds: 30,
      questionCount: 3,
      correctCount: 2,
      wrongCount: 2,
      lapTimes: [12, -1],
    }),
  });
  assert.equal(invalid.status, 400);

  const payloads = Array.from({ length: 8 }, (_, index) => ({
    durationSeconds: 120 + index,
    ...(index === 0
      ? { note: 'Ana düşünce sorularına dikkat' }
      : { questionCount: 10, correctCount: 7, wrongCount: 2, source: `Yayın ${index}`, note: '' }),
    bookId: book.id,
    bookName: book.name,
    testNumber: index + 1,
    lapTimes: [12 + index, 18],
  }));
  const createdResponses = await Promise.all(payloads.map((payload) => fetch(`${baseUrl}/api/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })));
  assert.ok(createdResponses.every((response) => response.status === 201));
  const created = await Promise.all(createdResponses.map((response) => response.json()));
  const persisted = JSON.parse(await fs.readFile(recordsFile, 'utf8'));
  assert.equal(persisted.length, payloads.length);
  assert.ok(created.every((record) => record.id && record.createdAt));
  assert.deepEqual(created[0].lapTimes, payloads[0].lapTimes);
  assert.equal(created[0].questionCount, payloads[0].lapTimes.length);
  assert.equal(Object.hasOwn(created[0], 'correctCount'), false);
  assert.equal(Object.hasOwn(created[0], 'wrongCount'), false);
  assert.equal(Object.hasOwn(created[0], 'source'), false);
  assert.equal(created[0].note, payloads[0].note);
  assert.equal(created[0].bookName, book.name);
  assert.equal(created[0].testNumber, 1);

  const listing = await fetch(`${baseUrl}/api/records`);
  assert.equal((await listing.json()).length, payloads.length);

  const deleted = await fetch(`${baseUrl}/api/records/${created[0].id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  const missing = await fetch(`${baseUrl}/api/records/${created[0].id}`, { method: 'DELETE' });
  assert.equal(missing.status, 404);
  assert.equal(JSON.parse(await fs.readFile(recordsFile, 'utf8')).length, payloads.length - 1);

  const deleteBook = await fetch(`${baseUrl}/api/books/${book.id}`, { method: 'DELETE' });
  assert.equal(deleteBook.status, 204);
  assert.deepEqual(await (await fetch(`${baseUrl}/api/books`)).json(), []);
  const savedRecords = await (await fetch(`${baseUrl}/api/records`)).json();
  assert.ok(savedRecords.every((record) => record.bookName === book.name));
});

test('legacy records without lapTimes remain readable and new old-client requests get an empty lap list', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'paragraf-sayaci-legacy-'));
  const recordsFile = path.join(directory, 'records.json');
  const booksFile = path.join(directory, 'books.json');
  const legacyRecord = {
    id: 'legacy-record',
    createdAt: '2025-01-01T10:00:00.000Z',
    durationSeconds: 90,
    questionCount: 5,
    correctCount: 4,
    wrongCount: 1,
    source: '',
    note: '',
  };
  await fs.writeFile(recordsFile, `${JSON.stringify([legacyRecord])}\n`);
  await initializeRecordsFile(booksFile);

  const server = createApp({ recordsFile, booksFile }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(directory, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const listResponse = await fetch(`${baseUrl}/api/records`);
  const listedRecords = await listResponse.json();
  assert.deepEqual(listedRecords, [legacyRecord]);
  assert.equal(Object.hasOwn(listedRecords[0], 'lapTimes'), false);

  const oldClientResponse = await fetch(`${baseUrl}/api/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      durationSeconds: 30,
      questionCount: 2,
      correctCount: 2,
      wrongCount: 0,
    }),
  });
  assert.equal(oldClientResponse.status, 201);
  assert.deepEqual((await oldClientResponse.json()).lapTimes, []);
});
