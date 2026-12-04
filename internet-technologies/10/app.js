'use strict';

const express = require('express');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      year INTEGER,
      available INTEGER NOT NULL DEFAULT 1 CHECK(available IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS readers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id),
      reader_id INTEGER NOT NULL REFERENCES readers(id),
      issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      returned_at TEXT
    );
  `);
}

function seedDemoData(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM books').get().n === 0) {
    const insert = db.prepare(
      'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, 1)'
    );
    const books = [
      ['Мастер и Маргарита', 'Булгаков', 1940],
      ['Преступление и наказание', 'Достоевский', 1866],
      ['Война и мир', 'Толстой', 1869],
      ['Собачье сердце', 'Булгаков', 1925],
      ['Идиот', 'Достоевский', 1869],
      ['Анна Каренина', 'Толстой', 1877],
      ['Белая гвардия', 'Булгаков', 1925],
      ['Братья Карамазовы', 'Достоевский', 1880],
      ['Воскресение', 'Толстой', 1899],
      ['Герой нашего времени', 'Лермонтов', 1840],
      ['Мертвые души', 'Гоголь', 1842],
      ['Ревизор', 'Гоголь', 1836],
      ['Евгений Онегин', 'Пушкин', 1833],
      ['Капитанская дочка', 'Пушкин', 1836],
      ['Тихий Дон', 'Шолохов', 1928],
      ['Судьба человека', 'Шолохов', 1956],
      ['Двенадцать стульев', 'Ильф и Петров', 1928],
      ['Золотой теленок', 'Ильф и Петров', 1931],
      ['Собака на сене', 'Лопе де Вега', 1618],
      ['Гамлет', 'Шекспир', 1603],
      ['Король Лир', 'Шекспир', 1608],
      ['Ромео и Джульетта', 'Шекспир', 1597]
    ];
    for (const b of books) insert.run(b[0], b[1], b[2]);
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM readers').get().n === 0) {
    const insert = db.prepare('INSERT INTO readers (name) VALUES (?)');
    insert.run('Анна Смирнова');
    insert.run('Борис Козлов');
    insert.run('Вера Орлова');
    insert.run('Дмитрий Лебедев');
  }
}

function createDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  createSchema(db);
  seedDemoData(db);
  return db;
}

class DomainError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function runInTransaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch (rollbackError) {
      console.error('Ошибка отката:', rollbackError);
    }
    throw error;
  }
}

function makeLoanOperations(db) {
  const getBook = db.prepare('SELECT * FROM books WHERE id = ?');
  const getReader = db.prepare('SELECT * FROM readers WHERE id = ?');
  const getLoan = db.prepare('SELECT * FROM loans WHERE id = ?');

  function issueBookTx(bookId, readerId) {
    return runInTransaction(db, () => {
      const book = getBook.get(bookId);
      if (!book) throw new DomainError('BOOK_NOT_FOUND');

      const reader = getReader.get(readerId);
      if (!reader) throw new DomainError('READER_NOT_FOUND');

      const updated = db.prepare(
        'UPDATE books SET available = 0 WHERE id = ? AND available = 1'
      ).run(bookId);
      if (updated.changes !== 1) throw new DomainError('BOOK_UNAVAILABLE');

      const log = db.prepare(
        'INSERT INTO loans (book_id, reader_id) VALUES (?, ?)'
      ).run(bookId, readerId);

      return {
        id: Number(log.lastInsertRowid),
        bookId,
        bookTitle: book.title,
        readerId,
        readerName: reader.name
      };
    });
  }

  function returnBookTx(loanId) {
    return runInTransaction(db, () => {
      const loan = getLoan.get(loanId);
      if (!loan) throw new DomainError('LOAN_NOT_FOUND');
      if (loan.returned_at !== null) throw new DomainError('ALREADY_RETURNED');

      const closed = db.prepare(
        'UPDATE loans SET returned_at = CURRENT_TIMESTAMP WHERE id = ? AND returned_at IS NULL'
      ).run(loanId);
      if (closed.changes !== 1) throw new DomainError('ALREADY_RETURNED');

      const restored = db.prepare(
        'UPDATE books SET available = 1 WHERE id = ?'
      ).run(loan.book_id);
      if (restored.changes !== 1) throw new DomainError('BOOK_NOT_FOUND');

      return { id: loanId, bookId: loan.book_id, returned: true };
    });
  }

  return { issueBookTx, returnBookTx };
}

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  const loans = makeLoanOperations(db);

  app.get('/api/books', (req, res) => {
    try {
      const { q, available, sort, order, page = 1, limit = 5 } = req.query;

      const pageNum = Number(page);
      const limitNum = Number(limit);

      if (isNaN(pageNum) || pageNum < 1) {
        return res.status(400).json({ error: 'Параметр page должен быть положительным числом' });
      }
      if (isNaN(limitNum) || limitNum < 1 || limitNum > 50) {
        return res.status(400).json({ error: 'Параметр limit должен быть от 1 до 50' });
      }
      if (available !== undefined && available !== 'true' && available !== 'false') {
        return res.status(400).json({ error: 'Параметр available должен быть true или false' });
      }

      const allowedSortFields = ['id', 'title', 'author', 'year'];
      let sortField = 'id';
      let sortOrder = 'ASC';

      if (sort) {
        if (!allowedSortFields.includes(sort)) {
          return res.status(400).json({ error: 'Недопустимое поле сортировки' });
        }
        sortField = sort;
      }

      if (order) {
        const upperOrder = order.toUpperCase();
        if (upperOrder !== 'ASC' && upperOrder !== 'DESC') {
          return res.status(400).json({ error: 'Недопустимое направление сортировки' });
        }
        sortOrder = upperOrder;
      }

      let whereSql = ' WHERE 1=1';
      const params = [];

      if (q) {
        whereSql += ' AND (title LIKE ? OR author LIKE ?)';
        params.push(`%${q}%`, `%${q}%`);
      }
      if (available !== undefined) {
        whereSql += ' AND available = ?';
        params.push(available === 'true' ? 1 : 0);
      }

      const total = db.prepare(`SELECT COUNT(*) AS total FROM books ${whereSql}`).get(...params).total;

      const offset = (pageNum - 1) * limitNum;
      const items = db.prepare(
        `SELECT * FROM books ${whereSql} ORDER BY ${sortField} ${sortOrder} LIMIT ? OFFSET ?`
      ).all(...params, limitNum, offset).map(b => ({ ...b, available: Boolean(b.available) }));

      res.json({
        items,
        meta: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  app.get('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json({ ...book, available: Boolean(book.available) });
  });

  app.post('/api/books', (req, res) => {
    const title = String(req.body?.title ?? '').trim();
    const author = String(req.body?.author ?? '').trim();
    const year = req.body?.year !== undefined && req.body.year !== ''
      ? Number(req.body.year) : null;

    if (!title || !author) {
      return res.status(400).json({ error: 'Поля title и author обязательны' });
    }
    const result = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, 1)')
      .run(title, author, year);
    const newBook = db.prepare('SELECT * FROM books WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ ...newBook, available: Boolean(newBook.available) });
  });

  app.patch('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    if (!current) return res.status(404).json({ error: 'Book not found' });

    if (req.body?.available !== undefined) {
      return res.status(400).json({
        error: 'Доступность изменяется через операции выдачи и возврата'
      });
    }

    const title = req.body.title === undefined ? current.title : String(req.body.title).trim();
    const author = req.body.author === undefined ? current.author : String(req.body.author).trim();
    const year = req.body.year === undefined
      ? current.year
      : (req.body.year === '' || req.body.year === null ? null : Number(req.body.year));

    if (!title || !author) {
      return res.status(400).json({ error: 'Поля title и author не могут быть пустыми' });
    }

    db.prepare('UPDATE books SET title = ?, author = ?, year = ? WHERE id = ?')
      .run(title, author, year, id);

    const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    res.json({ ...updated, available: Boolean(updated.available) });
  });

  app.delete('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);

    const loanRows = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE book_id = ?').get(id).n;
    if (loanRows > 0) {
      return res.status(409).json({ error: 'У книги есть записи выдач; удаление запрещено' });
    }

    const result = db.prepare('DELETE FROM books WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Book not found' });
    res.status(204).end();
  });

  app.get('/api/readers', (req, res) => {
    res.json(db.prepare('SELECT id, name FROM readers ORDER BY name').all());
  });

  app.post('/api/loans', (req, res) => {
    const { bookId, readerId } = req.body ?? {};

    if (!isPositiveInteger(bookId) || !isPositiveInteger(readerId)) {
      return res.status(400).json({ error: 'Некорректные параметры' });
    }

    try {
      return res.status(201).json(loans.issueBookTx(bookId, readerId));
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === 'BOOK_NOT_FOUND') {
          return res.status(404).json({ error: 'Книга не найдена' });
        }
        if (error.code === 'READER_NOT_FOUND') {
          return res.status(404).json({ error: 'Читатель не найден' });
        }
        if (error.code === 'BOOK_UNAVAILABLE') {
          return res.status(409).json({ error: 'Книга не найдена или уже выдана' });
        }
      }
      console.error(error);
      return res.status(500).json({ error: 'Ошибка сервера' });
    }
  });

  app.post('/api/loans/:id/return', (req, res) => {
    const id = Number(req.params.id);
    if (!isPositiveInteger(id)) {
      return res.status(400).json({ error: 'Некорректные параметры' });
    }

    try {
      return res.json(loans.returnBookTx(id));
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === 'LOAN_NOT_FOUND') {
          return res.status(404).json({ error: 'Выдача не найдена' });
        }
        if (error.code === 'ALREADY_RETURNED') {
          return res.status(409).json({ error: 'Книга уже возвращена' });
        }
        if (error.code === 'BOOK_NOT_FOUND') {
          return res.status(404).json({ error: 'Книга не найдена' });
        }
      }
      console.error(error);
      return res.status(500).json({ error: 'Ошибка сервера' });
    }
  });

  app.get('/api/loans', (req, res) => {
    res.json(db.prepare(
      'SELECT l.id, l.book_id, b.title, l.reader_id, r.name AS reader_name, ' +
      'l.issued_at, l.returned_at ' +
      'FROM loans l ' +
      'JOIN books b ON b.id = l.book_id ' +
      'JOIN readers r ON r.id = l.reader_id ' +
      'ORDER BY l.id DESC LIMIT 50'
    ).all());
  });

  app.get('/api/stats', (req, res) => {
    const issuedCount = db.prepare('SELECT COUNT(*) AS n FROM books WHERE available = 0').get().n;
    const activeLoans = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE returned_at IS NULL').get().n;

    res.json({
      totalBooks: db.prepare('SELECT COUNT(*) AS n FROM books').get().n,
      issuedCount,
      activeLoans,
      consistent: issuedCount === activeLoans
    });
  });

  function snapshot() {
    return {
      books: db.prepare('SELECT id, title, available FROM books ORDER BY id').all(),
      loans: db.prepare('SELECT id, book_id, reader_id, returned_at FROM loans ORDER BY id').all(),
      issuedCount: db.prepare('SELECT COUNT(*) AS n FROM books WHERE available = 0').get().n,
      activeLoans: db.prepare('SELECT COUNT(*) AS n FROM loans WHERE returned_at IS NULL').get().n
    };
  }

  app.post('/api/demo-crash', (req, res) => {
    const { bookId = 1, readerId = 1 } = req.body ?? {};

    if (!isPositiveInteger(bookId) || !isPositiveInteger(readerId)) {
      return res.status(400).json({ error: 'Некорректные параметры' });
    }

    const before = snapshot();

    let crashError = null;
    try {
      runInTransaction(db, () => {
        const updated = db.prepare(
          'UPDATE books SET available = 0 WHERE id = ? AND available = 1'
        ).run(bookId);
        if (updated.changes !== 1) {
          throw new Error('Книга уже выдана или не найдена — выберите доступную книгу');
        }
        throw new Error('Имитация сбоя после первого SQL-запроса');
      });
    } catch (error) {
      crashError = error.message;
    }

    const after = snapshot();

    res.json({
      crashError,
      before,
      after,
      unchanged:
        before.issuedCount === after.issuedCount &&
        before.loans.length === after.loans.length &&
        before.books.every((b, i) => b.available === after.books[i].available)
    });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));

  return app;
}

module.exports = {
  createApp,
  createSchema,
  seedDemoData,
  createDb,
  isPositiveInteger,
  runInTransaction,
  makeLoanOperations,
  DomainError
};
