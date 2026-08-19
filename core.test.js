'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('./core.js');

const sample = [
  { id: 1, title: 'Fix auth button', body: 'Users cannot LOGIN on safari', labels: ['bug'], status: 'open' },
  { id: 2, title: 'Docs', body: 'Write README', labels: ['docs'], status: 'done' },
  { id: 3, title: 'Dark mode', body: 'Follow system theme', labels: ['feature'], status: 'open' },
];

test('search is case-insensitive and includes body', function () {
  const found = core.searchIssues(sample, 'login');
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 1);
});

test('empty search returns all issues', function () {
  assert.equal(core.searchIssues(sample, '').length, 3);
  assert.equal(core.searchIssues(sample, null).length, 3);
});

test('status filter all returns every status', function () {
  const found = core.filterByStatus(sample, 'all');
  assert.equal(found.length, 3);
});

test('status filter open returns only open', function () {
  const found = core.filterByStatus(sample, 'open');
  assert.equal(found.length, 2);
});

test('applyFilters can combine query and status', function () {
  const found = core.applyFilters(sample, { query: 'dark', status: 'open' });
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 3);
});

test('parseLabels splits, trims and ignores empty items', function () {
  const parsed = core.parseLabels(' bug, ui, , backend ,');
  assert.deepEqual(parsed, ['bug', 'ui', 'backend']);
});

test('filterByLabel returns issues that include the label', function () {
  const found = core.filterByLabel(sample, 'bug');
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 1);
});

test('toggleStatus flips open to done and back', function () {
  const openIssue = { id: 1, title: 'A', body: '', labels: [], status: 'open' };
  const doneIssue = { id: 2, title: 'B', body: '', labels: [], status: 'done' };

  assert.equal(core.toggleStatus(openIssue).status, 'done');
  assert.equal(core.toggleStatus(doneIssue).status, 'open');
});

test('serializeFilters and parseFiltersFromSearch roundtrip', function () {
  const filters = { query: 'login', status: 'open', label: 'ui' };
  const qs = core.serializeFilters(filters);
  const parsed = core.parseFiltersFromSearch(qs);
  assert.equal(parsed.query, 'login');
  assert.equal(parsed.status, 'open');
  assert.equal(parsed.label, 'ui');
});

test('saveState and loadState roundtrip', function () {
  const state = {
    issues: [
      { id: 1, title: 'A', body: 'B', labels: ['x'], status: 'open' },
    ],
  };
  const saved = core.saveState(state);
  const loaded = core.loadState(saved);

  assert.deepEqual(loaded, state);
});

test('createIssue rejects empty title and does not modify list', function () {
  let items = [];
  items = core.createIssue(items, { title: 'First', body: 'x', labels: [] });
  const beforeLen = items.length;
  items = core.createIssue(items, { title: '', body: 'bad', labels: [] });
  assert.equal(items.length, beforeLen);
});

test('createIssue does not reuse deleted ids (ids keep incrementing)', function () {
  let items = [];
  // create 6 issues -> ids 1..6
  for (let i = 1; i <= 6; i++) {
    items = core.createIssue(items, { title: 't' + i, body: '', labels: [] });
  }
  // delete 4,5,6
  items = core.deleteIssue(items, 4);
  items = core.deleteIssue(items, 5);
  items = core.deleteIssue(items, 6);
  // create new issue -> should get id 7 (not reuse 4/5/6)
  items = core.createIssue(items, { title: 'new', body: '', labels: [] });
  assert.equal(items[items.length - 1].id, 7);
});

test('deleteIssue leaves list unchanged when id is missing', function () {
  const items = [
    { id: 1, title: 'A', body: '', labels: [], status: 'open' },
    { id: 2, title: 'B', body: '', labels: [], status: 'done' },
  ];

  const next = core.deleteIssue(items, 99);
  assert.deepEqual(next, items);
});
