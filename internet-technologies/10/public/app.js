'use strict';

const API_URL = '/api/books';

let state = {
  search: '',
  available: '',
  sortField: 'id',
  sortOrder: 'asc',
  page: 1,
  limit: 5
};

const searchInput = document.querySelector('#search-input');
const filterAvailable = document.querySelector('#filter-available');
const sortSelect = document.querySelector('#sort-select');
const limitSelect = document.querySelector('#limit-select');
const messageEl = document.querySelector('#message');
const listEl = document.querySelector('#book-list');
const paginationEl = document.querySelector('#pagination');
const prevBtn = document.querySelector('#prev-btn');
const nextBtn = document.querySelector('#next-btn');
const pageInfo = document.querySelector('#page-info');

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let msg = `HTTP ${response.status}`;
    try { const data = await response.json(); if (data.error) msg = data.error; } catch (e) {}
    throw new Error(msg);
  }
  if (response.status === 204) return null;
  return response.json();
}

function showMessage(text, ok) {
  messageEl.textContent = text;
  messageEl.className = 'message ' + (ok ? 'ok' : 'error');
}

async function loadBooks() {
  try {
    const params = new URLSearchParams();
    if (state.search) params.append('q', state.search);
    if (state.available !== '') params.append('available', state.available);
    params.append('sort', state.sortField);
    params.append('order', state.sortOrder);
    params.append('page', state.page);
    params.append('limit', state.limit);

    const data = await request(`${API_URL}?${params.toString()}`);
    messageEl.textContent = '';
    messageEl.className = 'message';
    renderList(data.items);
    renderPagination(data.meta);

  } catch (e) {
    showMessage(`Ошибка: ${e.message}`, false);
    listEl.innerHTML = '';
    paginationEl.hidden = true;
  }
}

function renderList(items) {
  listEl.replaceChildren();
  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'book-item';
    li.style.justifyContent = 'center';
    li.textContent = 'Ничего не найдено.';
    listEl.appendChild(li);
    return;
  }

  for (const book of items) {
    const li = document.createElement('li');
    li.className = 'book-item';

    const info = document.createElement('div');
    info.className = 'book-info';
    const titleEl = document.createElement('strong');
    titleEl.textContent = book.title;
    const subEl = document.createElement('span');
    subEl.textContent = `${book.author}, ${book.year || '—'} — ${book.available ? 'доступна' : 'выдана'}`;
    info.append(titleEl, subEl);

    const actions = document.createElement('div');
    actions.className = 'book-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'edit-btn';
    editBtn.textContent = 'Изменить';
    editBtn.addEventListener('click', async () => {

      const newTitle = prompt('Новое название:', book.title);
      if (newTitle === null || newTitle.trim() === '') return;
      const newAuthor = prompt('Новый автор:', book.author);
      if (newAuthor === null || newAuthor.trim() === '') return;
      const newYear = prompt('Новый год выпуска (можно оставить пустым):', book.year ?? '');
      if (newYear === null) return;

      try {
        await request(`${API_URL}/${book.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newTitle.trim(),
            author: newAuthor.trim(),
            year: newYear.trim() === '' ? '' : Number(newYear)
          })
        });
        showMessage('Книга обновлена', true);
        refreshAll();
      } catch (e) { showMessage(`Ошибка: ${e.message}`, false); }
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', async () => {
      if (!confirm('Удалить?')) return;
      try {
        await request(`${API_URL}/${book.id}`, { method: 'DELETE' });
        if (listEl.children.length === 1 && state.page > 1) {
          state.page--;
        }
        refreshAll();
      } catch (e) { showMessage(`Ошибка: ${e.message}`, false); }
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    li.appendChild(info);
    li.appendChild(actions);
    listEl.appendChild(li);
  }
}

function renderPagination(meta) {
  if (meta.pages <= 1) {
    paginationEl.hidden = true;
    return;
  }
  paginationEl.hidden = false;
  pageInfo.textContent = `Стр. ${meta.page} из ${meta.pages}`;
  prevBtn.disabled = meta.page <= 1;
  nextBtn.disabled = meta.page >= meta.pages;
}

const issueBookSelect = document.querySelector('#issue-book');
const issueReaderSelect = document.querySelector('#issue-reader');
const issueBtn = document.querySelector('#issue-btn');

async function loadReaders() {
  const readers = await request('/api/readers');
  issueReaderSelect.innerHTML = '';
  for (const r of readers) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.name;
    issueReaderSelect.appendChild(opt);
  }
}

async function loadIssueBooks() {
  const data = await request(`${API_URL}?available=true&limit=50&sort=title&order=asc`);

  issueBookSelect.innerHTML = '';
  for (const b of data.items) {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = `${b.title} (${b.author})`;
    issueBookSelect.appendChild(opt);
  }
  issueBtn.disabled = data.items.length === 0;
}

async function loadLoans() {
  const rows = await request('/api/loans');
  const tbody = document.querySelector('#loans-table tbody');
  tbody.innerHTML = '';

  for (const loan of rows) {
    const tr = document.createElement('tr');

    const idTd = document.createElement('td');
    idTd.textContent = loan.id;

    const titleTd = document.createElement('td');
    titleTd.textContent = loan.title;

    const readerTd = document.createElement('td');
    readerTd.textContent = loan.reader_name;

    const issuedTd = document.createElement('td');
    issuedTd.textContent = loan.issued_at;

    const returnedTd = document.createElement('td');
    if (loan.returned_at === null) {
      const badge = document.createElement('span');
      badge.className = 'badge-active';
      badge.textContent = 'на руках';
      returnedTd.appendChild(badge);
    } else {
      const badge = document.createElement('span');
      badge.className = 'badge-returned';
      badge.textContent = loan.returned_at;
      returnedTd.appendChild(badge);
    }

    const actionTd = document.createElement('td');
    if (loan.returned_at === null) {
      const returnBtn = document.createElement('button');
      returnBtn.className = 'return-btn';
      returnBtn.textContent = 'Вернуть';
      returnBtn.addEventListener('click', async () => {
        try {
          await request(`/api/loans/${loan.id}/return`, { method: 'POST' });
          showMessage(`Книга «${loan.title}» возвращена`, true);
        } catch (e) {
          showMessage(`Ошибка: ${e.message}`, false);
        }
        refreshAll();
      });
      actionTd.appendChild(returnBtn);
    }

    tr.append(idTd, titleTd, readerTd, issuedTd, returnedTd, actionTd);
    tbody.appendChild(tr);
  }
}

async function loadStats() {
  const stats = await request('/api/stats');
  document.querySelector('#stat-issued').textContent = stats.issuedCount;
  document.querySelector('#stat-active').textContent = stats.activeLoans;
  document.querySelector('#stat-total').textContent = stats.totalBooks;

  const statusEl = document.querySelector('#stat-status');
  if (stats.consistent) {
    statusEl.textContent = '— согласовано ✓';
    statusEl.className = 'status ok';
  } else {
    statusEl.textContent = '— ИНВАРИАНТ НАРУШЕН!';
    statusEl.className = 'status bad';
  }
}

issueBtn.addEventListener('click', async () => {
  if (!issueBookSelect.value || !issueReaderSelect.value) {
    showMessage('Выберите книгу и читателя', false);
    return;
  }
  try {
    const result = await request('/api/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId: Number(issueBookSelect.value),
        readerId: Number(issueReaderSelect.value)
      })
    });
    showMessage(`Выдача №${result.id} оформлена: «${result.bookTitle}» — ${result.readerName}`, true);
  } catch (e) {
    showMessage(`Ошибка: ${e.message}`, false);
  }

  refreshAll();
});

const crashBtn = document.querySelector('#crash-btn');
crashBtn.addEventListener('click', async () => {
  const out = document.querySelector('#crash-result');
  out.hidden = false;
  out.textContent = 'Выполняется...';

  try {
    const data = await request('/api/demo-crash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });

    const fmtState = (s) => {
      const booksLine = s.books
        .map(b => `${b.id}:${b.available ? '✓' : '✗'}`)
        .join(' ');
      return `Книги (id:доступность): ${booksLine}\n` +
        `Выданных книг: ${s.issuedCount}, активных выдач: ${s.activeLoans}, записей в журнале: ${s.loans.length}`;
    };

    out.textContent =
      `Ошибка имитации: ${data.crashError ?? '—'}\n\n` +
      'ДО сбоя:\n' + fmtState(data.before) + '\n\n' +
      'ПОСЛЕ сбоя (исключение после первого UPDATE):\n' +
      fmtState(data.after) + '\n\n' +
      (data.unchanged
        ? 'Состояние НЕ изменилось — транзакция полностью откатена.'
        : 'ВНИМАНИЕ: состояние изменилось — откат не сработал!');
  } catch (e) {
    out.textContent = 'Ошибка демо: ' + e.message;
  }

  refreshAll();
});

searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  state.page = 1;
  loadBooks();
});

filterAvailable.addEventListener('change', (e) => {
  state.available = e.target.value;
  state.page = 1;
  loadBooks();
});

sortSelect.addEventListener('change', (e) => {
  const [field, order] = e.target.value.split('-');
  state.sortField = field;
  state.sortOrder = order;
  state.page = 1;
  loadBooks();
});

limitSelect.addEventListener('change', (e) => {
  state.limit = Number(e.target.value);
  state.page = 1;
  loadBooks();
});

prevBtn.addEventListener('click', () => { state.page--; loadBooks(); });
nextBtn.addEventListener('click', () => { state.page++; loadBooks(); });

async function refreshAll() {
  await Promise.all([loadBooks(), loadLoans(), loadStats(), loadIssueBooks()]);
}

refreshAll();
loadReaders();
