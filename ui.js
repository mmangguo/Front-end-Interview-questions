'use strict';

(function () {
  var STORAGE_KEY = 'issue-board';
  var searchEl = document.getElementById('search');
  var statusEl = document.getElementById('status');
  var labelEl = document.getElementById('label');
  var listEl = document.getElementById('list');
  var formEl = document.getElementById('create');

  var state = { issues: [] };

  function persist() {
    localStorage.setItem(STORAGE_KEY, saveState(state));
  }

  function currentFilters() {
    return {
      query: searchEl.value,
      status: statusEl.value,
      label: labelEl.value.trim(),
    };
  }

  function render() {
    var visible = applyFilters(state.issues, currentFilters());
    // render using DOM APIs to avoid injecting HTML (prevent XSS)
    listEl.innerHTML = '';
    visible.forEach(function (issue) {
      var article = document.createElement('article');
      article.className = 'issue ' + issue.status;
      article.setAttribute('data-id', issue.id);

      var titleEl = document.createElement('strong');
      titleEl.textContent = issue.title || '';
      article.appendChild(titleEl);

      var bodyEl = document.createElement('p');
      bodyEl.textContent = issue.body || '';
      article.appendChild(bodyEl);

      var labelsWrap = document.createElement('div');
      labelsWrap.className = 'labels';
      (issue.labels || []).forEach(function (name) {
        var span = document.createElement('span');
        span.textContent = name;
        labelsWrap.appendChild(span);
      });
      article.appendChild(labelsWrap);

      var meta = document.createElement('p');
      meta.className = 'muted';
      meta.textContent = '#' + issue.id + ' · ' + issue.status;
      article.appendChild(meta);

      var toggleBtn = document.createElement('button');
      toggleBtn.setAttribute('data-action', 'toggle');
      toggleBtn.textContent = '切换状态';
      article.appendChild(toggleBtn);

      var delBtn = document.createElement('button');
      delBtn.setAttribute('data-action', 'delete');
      delBtn.textContent = '删除';
      article.appendChild(delBtn);

      listEl.appendChild(article);
    });
  }

  function applyFiltersToUrl(filters) {
    try {
      var qs = serializeFilters(filters);
      history.replaceState(null, '', qs);
    } catch (e) {
      // ignore
    }
  }

  function onFiltersChange() {
    // update URL to reflect current filters, then re-render
    applyFiltersToUrl(currentFilters());
    render();
  }

  searchEl.addEventListener('input', onFiltersChange);
  statusEl.addEventListener('change', onFiltersChange);
  labelEl.addEventListener('input', onFiltersChange);

  formEl.addEventListener('submit', function (event) {
    event.preventDefault();
    var data = new FormData(formEl);
    var title = String(data.get('title') || '').trim();
    if (!title) {
      alert('标题不能为空');
      var titleInput = formEl.querySelector('[name="title"]');
      if (titleInput) titleInput.focus();
      return;
    }
    // compute next id to avoid reusing deleted ids across reloads
    var maxId = (state.issues || []).reduce(function (m, it) { return Math.max(m, Number(it.id) || 0); }, 0);
    state.lastAssignedId = Math.max(state.lastAssignedId || 0, maxId) + 1;
    state.issues = createIssue(state.issues, {
      id: state.lastAssignedId,
      title: title,
      body: data.get('body'),
      labels: parseLabels(data.get('labels')),
    });
    formEl.reset();
    persist();
    render();
  });

  listEl.addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (!button) {
      return;
    }
    var article = event.target.closest('[data-id]');
    var id = Number(article.getAttribute('data-id'));
    var action = button.getAttribute('data-action');
    if (action === 'delete') {
      state.issues = deleteIssue(state.issues, id);
    }
    if (action === 'toggle') {
      state.issues = state.issues.map(function (issue) {
        return issue.id === id ? toggleStatus(issue) : issue;
      });
    }
    persist();
    render();
  });

  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    state = loadState(saved);
    if (!state.issues) {
      state.issues = [];
    }
  } catch (err) {
    state = { issues: [] };
  }
  // apply filters from URL on load
  try {
    var initial = parseFiltersFromSearch(location.search);
    if (initial) {
      if (initial.query) searchEl.value = initial.query;
      if (initial.status) statusEl.value = initial.status;
      if (initial.label) labelEl.value = initial.label;
    }
  } catch (e) {
    // ignore
  }

  // helper for manual XSS testing: call `window.__addMaliciousTest()` in console
  window.__addMaliciousTest = function () {
    state.issues = createIssue(state.issues, {
      title: '<img src=x onerror=alert(1)>',
      body: '<script>alert(1)</script>',
      labels: [],
    });
    persist();
    render();
  };

  render();
})();
