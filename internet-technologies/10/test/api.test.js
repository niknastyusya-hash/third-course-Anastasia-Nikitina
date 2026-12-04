'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp, createDb, runInTransaction } = require('../app');

async function startServer(t) {
  const db = createDb();
  const server = createApp(db).listen(0);
  await once(server, 'listening');

  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close(err => (err ? reject(err) : resolve())));
    db.close();
  });

  return { db, base: 'http://127.0.0.1:' + server.address().port };
}

async function api(base, method, path, body) {
  const response = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  let json = null;
  if (response.status !== 204) {
    try { json = await response.json(); } catch { json = null; }
  }
  return { status: response.status, json };
}

test('GET списка книг: 200, страница по умолчанию, meta с total и pages', async t => {
  const { base } = await startServer(t);

  const { status, json } = await api(base, 'GET', '/api/books');

  assert.equal(status, 200);
  assert.ok(Array.isArray(json.items));
  assert.equal(json.items.length, 5);          
  assert.equal(json.meta.total, 22);           
  assert.equal(json.meta.pages, 5);
});

test('GET несуществующей записи: 404', async t => {
  const { base } = await startServer(t);

  const { status, json } = await api(base, 'GET', '/api/books/99999');

  assert.equal(status, 404);
  assert.ok(json.error);
});

test('GET существующей записи: 200 с полями книги', async t => {
  const { base } = await startServer(t);

  const { status, json } = await api(base, 'GET', '/api/books/1');

  assert.equal(status, 200);
  assert.equal(json.id, 1);
  assert.equal(json.title, 'Мастер и Маргарита');
  assert.equal(json.author, 'Булгаков');
  assert.equal(json.year, 1940);
  assert.equal(json.available, true);
});

test('успешный POST: 201 и книга действительно в SQLite', async t => {
  const { base, db } = await startServer(t);

  const { status, json } = await api(base, 'POST', '/api/books', {
    title: 'Тестовая книга', author: 'Тестовый автор', year: 2020
  });

  assert.equal(status, 201);
  assert.ok(json.id);

  const row = db.prepare('SELECT title, author, year, available FROM books WHERE id = ?')
    .get(json.id);
  assert.ok(row, 'книга должна существовать в базе');
  assert.equal(row.title, 'Тестовая книга');
  assert.equal(row.available, 1);
});

test('невалидный POST (пустой title): 400, в базе ничего не появилось', async t => {
  const { base, db } = await startServer(t);

  const before = db.prepare('SELECT COUNT(*) AS n FROM books').get().n;
  const { status } = await api(base, 'POST', '/api/books', { title: '', author: 'Автор' });

  assert.equal(status, 400);
  const after = db.prepare('SELECT COUNT(*) AS n FROM books').get().n;
  assert.equal(after, before, 'количество книг не должно измениться');
});

test('успешный PATCH: 200 и изменения в SQLite', async t => {
  const { base, db } = await startServer(t);

  const { status, json } = await api(base, 'PATCH', '/api/books/1', {
    title: 'Новое название', author: 'Новый автор', year: 1950
  });

  assert.equal(status, 200);
  assert.equal(json.title, 'Новое название');

  const row = db.prepare('SELECT title, author, year FROM books WHERE id = 1').get();
  assert.equal(row.title, 'Новое название');
  assert.equal(row.author, 'Новый автор');
  assert.equal(row.year, 1950);
});

test('успешный DELETE: 204 и книга удалена из SQLite', async t => {
  const { base, db } = await startServer(t);

  const { status } = await api(base, 'DELETE', '/api/books/1');
  assert.equal(status, 204);

  const row = db.prepare('SELECT id FROM books WHERE id = 1').get();
  assert.equal(row, undefined, 'книги больше нет в базе');
});

test('DELETE книги с историей выдач: 409, книга остаётся', async t => {
  const { base, db } = await startServer(t);

  const issue = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 });
  assert.equal(issue.status, 201);

  const { status } = await api(base, 'DELETE', '/api/books/1');
  assert.equal(status, 409);

  const row = db.prepare('SELECT id FROM books WHERE id = 1').get();
  assert.ok(row, 'книга с историей выдач не удаляется');
});

test('фильтрация available=false: только выданные книги', async t => {
  const { base } = await startServer(t);

  assert.equal((await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 })).status, 201);
  assert.equal((await api(base, 'POST', '/api/loans', { bookId: 2, readerId: 2 })).status, 201);

  const { status, json } = await api(base, 'GET', '/api/books?available=false&limit=50');

  assert.equal(status, 200);
  assert.equal(json.meta.total, 2);
  assert.ok(json.items.every(b => b.available === false));
  assert.deepEqual(
    json.items.map(b => b.id).sort((a, b) => a - b), [1, 2]
  );
});

test('сортировка по году по убыванию: последовательность не возрастает', async t => {
  const { base } = await startServer(t);

  const { status, json } = await api(base, 'GET', '/api/books?sort=year&order=desc&limit=50');

  assert.equal(status, 200);
  const years = json.items.map(b => b.year);
  for (let i = 1; i < years.length; i++) {
    assert.ok(years[i - 1] >= years[i], `нарушен порядок: ${years[i - 1]} < ${years[i]}`);
  }
});

test('пагинация: правильные total/pages, страницы не пересекаются', async t => {
  const { base } = await startServer(t);

  const page1 = await api(base, 'GET', '/api/books?page=1&limit=5');
  const page2 = await api(base, 'GET', '/api/books?page=2&limit=5');

  assert.equal(page1.status, 200);
  assert.equal(page2.status, 200);

  assert.equal(page1.json.items.length, 5);
  assert.equal(page2.json.items.length, 5);
  assert.equal(page1.json.meta.total, 22);
  assert.equal(page1.json.meta.pages, 5);
  assert.equal(page2.json.meta.page, 2);

  const ids1 = new Set(page1.json.items.map(b => b.id));
  for (const id of page2.json.items.map(b => b.id)) {
    assert.ok(!ids1.has(id), `ID ${id} встречается на обеих страницах`);
  }
});

test('невалидные query-параметры: 400 (page=0, limit=99999, sort=unknown)', async t => {
  const { base } = await startServer(t);

  const badPage = await api(base, 'GET', '/api/books?page=0');
  assert.equal(badPage.status, 400);

  const badLimit = await api(base, 'GET', '/api/books?limit=99999');
  assert.equal(badLimit.status, 400);

  const badSort = await api(base, 'GET', '/api/books?sort=unknown');
  assert.equal(badSort.status, 400);

  const badAvailable = await api(base, 'GET', '/api/books?available=maybe');
  assert.equal(badAvailable.status, 400);
});

test('успешная транзакция выдачи: 201, available=0 в базе, запись в журнале', async t => {
  const { base, db } = await startServer(t);

  const { status, json } = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 });

  assert.equal(status, 201);
  assert.equal(json.bookTitle, 'Мастер и Маргарита');

  const book = db.prepare('SELECT available FROM books WHERE id = 1').get();
  assert.equal(book.available, 0, 'книга помечена выданной');

  const loan = db.prepare('SELECT id, book_id, reader_id, returned_at FROM loans WHERE book_id = 1').get();
  assert.ok(loan, 'запись выдачи существует');
  assert.equal(loan.reader_id, 1);
  assert.equal(loan.returned_at, null);

  const stats = await api(base, 'GET', '/api/stats');
  assert.equal(stats.json.consistent, true);
});

test('повторная выдача уже выданной книги: 409 и БЕЗ частичных изменений', async t => {
  const { base, db } = await startServer(t);

  const first = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 });
  assert.equal(first.status, 201);

  const beforeLoans = db.prepare('SELECT COUNT(*) AS n FROM loans').get().n;

  const second = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 2 });
  assert.equal(second.status, 409);

  const afterLoans = db.prepare('SELECT COUNT(*) AS n FROM loans').get().n;
  assert.equal(afterLoans, beforeLoans, 'журнал не изменился');

  const book = db.prepare('SELECT available FROM books WHERE id = 1').get();
  assert.equal(book.available, 0);
});

test('невалидные параметры выдачи: 400 (bookId=-5), ничего не изменилось', async t => {
  const { base, db } = await startServer(t);

  const beforeLoans = db.prepare('SELECT COUNT(*) AS n FROM loans').get().n;

  const { status } = await api(base, 'POST', '/api/loans', { bookId: -5, readerId: 1 });
  assert.equal(status, 400);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM loans').get().n, beforeLoans);
});

test('несуществующий читатель: 404, транзакция не оставила изменений', async t => {
  const { base, db } = await startServer(t);

  const { status } = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 99999 });
  assert.equal(status, 404);

  const book = db.prepare('SELECT available FROM books WHERE id = 1').get();
  assert.equal(book.available, 1, 'книга не была помечена выданной');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM loans').get().n, 0);
});

test('успешный возврат: 200, журнал закрыт, available=1', async t => {
  const { base, db } = await startServer(t);

  const issue = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 });
  const loanId = issue.json.id;

  const { status, json } = await api(base, 'POST', `/api/loans/${loanId}/return`);
  assert.equal(status, 200);
  assert.equal(json.returned, true);

  const loan = db.prepare('SELECT returned_at FROM loans WHERE id = ?').get(loanId);
  assert.ok(loan.returned_at, 'returned_at заполнено');

  const book = db.prepare('SELECT available FROM books WHERE id = 1').get();
  assert.equal(book.available, 1, 'книга снова доступна');
});

test('повторный возврат той же записи: 409, состояние не изменилось', async t => {
  const { base, db } = await startServer(t);

  const issue = await api(base, 'POST', '/api/loans', { bookId: 1, readerId: 1 });
  const loanId = issue.json.id;

  assert.equal((await api(base, 'POST', `/api/loans/${loanId}/return`)).status, 200);
  const { status } = await api(base, 'POST', `/api/loans/${loanId}/return`);
  assert.equal(status, 409);

  const book = db.prepare('SELECT available FROM books WHERE id = 1').get();
  assert.equal(book.available, 1);
});

test('сбой внутри реальной транзакции: полный rollback, журнал не изменился', () => {
  const db = createDb();
  try {
    assert.throws(() => {
      runInTransaction(db, () => {
        db.prepare('UPDATE books SET available = 0 WHERE id = 2 AND available = 1').run();
        throw new Error('имитация сбоя после первого SQL-запроса');
      });
    }, /имитация сбоя/);

    const book = db.prepare('SELECT available FROM books WHERE id = 2').get();
    assert.equal(book.available, 1, 'первый UPDATE полностью откатился');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM loans').get().n, 0,
      'журнал не изменился');
  } finally {
    db.close();
  }
});
