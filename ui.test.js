'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = require('./core.js');
const uiSource = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

function createElement(tagName) {
  const listeners = Object.create(null);

  return {
    tagName: String(tagName || 'div').toUpperCase(),
    children: [],
    attributes: {},
    value: '',
    textContent: '',
    className: '',
    focused: false,
    appendChild: function (child) {
      this.children.push(child);
      return child;
    },
    setAttribute: function (name, value) {
      this.attributes[name] = String(value);
    },
    addEventListener: function (type, handler) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(handler);
    },
    dispatchEvent: function (event) {
      const handlers = listeners[event.type] || [];
      const nextEvent = Object.assign({ target: this }, event);
      handlers.forEach(function (handler) {
        handler.call(this, nextEvent);
      }, this);
    },
    closest: function () {
      return null;
    },
    querySelector: function () {
      return null;
    },
    focus: function () {
      this.focused = true;
    },
    reset: function () {},
  };
}

function createSandbox(options) {
  const searchEl = createElement('input');
  const statusEl = createElement('select');
  const labelEl = createElement('input');
  const listEl = createElement('div');
  const formEl = createElement('form');
  const titleEl = createElement('input');
  const bodyEl = createElement('textarea');
  const labelsEl = createElement('input');
  const replaceStateCalls = [];
  const storage = new Map();

  searchEl.value = '';
  statusEl.value = 'all';
  labelEl.value = '';

  if (options && options.savedState) {
    storage.set('issue-board', options.savedState);
  }

  formEl.querySelector = function (selector) {
    if (selector === '[name="title"]') {
      return titleEl;
    }
    return null;
  };

  formEl.reset = function () {
    titleEl.value = '';
    bodyEl.value = '';
    labelsEl.value = '';
  };

  const elements = {
    search: searchEl,
    status: statusEl,
    label: labelEl,
    list: listEl,
    create: formEl,
  };

  const document = {
    getElementById: function (id) {
      return elements[id] || null;
    },
    createElement: function (tagName) {
      const element = createElement(tagName);

      Object.defineProperty(element, 'innerHTML', {
        configurable: true,
        enumerable: true,
        get: function () {
          return this._innerHTML || '';
        },
        set: function (value) {
          this._innerHTML = String(value);
          if (this._innerHTML !== '') {
            throw new Error('Unexpected HTML injection');
          }
        },
      });

      return element;
    },
  };

  Object.defineProperty(listEl, 'innerHTML', {
    configurable: true,
    enumerable: true,
    get: function () {
      return this._innerHTML || '';
    },
    set: function (value) {
      this._innerHTML = String(value);
      if (this._innerHTML !== '') {
        throw new Error('Unexpected HTML injection');
      }
      this.children = [];
    },
  });

  const localStorage = {
    getItem: function (key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem: function (key, value) {
      storage.set(key, String(value));
    },
  };

  const history = {
    replaceState: function () {
      replaceStateCalls.push(Array.prototype.slice.call(arguments));
    },
  };

  const context = {
    console: console,
    document: document,
    localStorage: localStorage,
    history: history,
    location: { search: options && options.search ? options.search : '' },
    FormData: class FormData {
      constructor(form) {
        this.form = form;
      }

      get(name) {
        if (name === 'title') return titleEl.value;
        if (name === 'body') return bodyEl.value;
        if (name === 'labels') return labelsEl.value;
        return null;
      }
    },
    alert: function () {},
    window: null,
    ...core,
  };

  context.window = context;
  vm.runInNewContext(uiSource, context, { filename: 'ui.js' });

  return {
    searchEl: searchEl,
    statusEl: statusEl,
    labelEl: labelEl,
    listEl: listEl,
    replaceStateCalls: replaceStateCalls,
  };
}

test('ui restores filters from location search on load', function () {
  const sandbox = createSandbox({ search: '?q=login&status=open&label=bug' });

  assert.equal(sandbox.searchEl.value, 'login');
  assert.equal(sandbox.statusEl.value, 'open');
  assert.equal(sandbox.labelEl.value, 'bug');
});

test('ui renders content safely without interpreting html', function () {
  const maliciousIssue = {
    id: 1,
    title: '<img src=x onerror=alert(1)>',
    body: '<script>alert(1)</script>',
    labels: ['<svg onload=alert(1)>'],
    status: 'open',
  };
  const sandbox = createSandbox({ savedState: core.saveState({ issues: [maliciousIssue] }) });

  assert.equal(sandbox.listEl.children.length, 1);
  const article = sandbox.listEl.children[0];

  assert.equal(article.children[0].textContent, maliciousIssue.title);
  assert.equal(article.children[1].textContent, maliciousIssue.body);
  assert.equal(article.children[2].children[0].textContent, maliciousIssue.labels[0]);
});

test('ui syncs filter changes back to the URL', function () {
  const sandbox = createSandbox({ search: '?status=open&label=bug' });

  sandbox.searchEl.value = 'login';
  sandbox.searchEl.dispatchEvent({ type: 'input' });

  assert.equal(sandbox.replaceStateCalls.length, 1);
  assert.equal(sandbox.replaceStateCalls[0][2], '?q=login&status=open&label=bug');
});