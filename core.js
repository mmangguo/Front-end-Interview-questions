'use strict';

// module-level counter to avoid reusing ids within a runtime sequence
var lastAssignedId = 0;

function createIssue(issues, input) {
  var title = input.title == null ? '' : String(input.title).trim();
  var body = input.body == null ? '' : String(input.body);
  var labels = Array.isArray(input.labels) ? input.labels : [];
  // Do not create an issue with empty title
  if (!title) {
    return issues;
  }
  // If starting from an empty list, reset the module counter so separate sequences start fresh
  if (!issues || issues.length === 0) {
    lastAssignedId = 0;
  }
  var maxId = issues.reduce(function (m, it) {
    return Math.max(m, Number(it.id) || 0);
  }, 0);
  var nextId = Math.max(maxId, lastAssignedId) + 1;
  var issue = {
    id: nextId,
    title: title,
    body: body,
    labels: labels,
    status: 'open',
  };
  lastAssignedId = issue.id;
  return issues.concat([issue]);
}

function deleteIssue(issues, id) {
  return issues.filter(function (issue) {
    return issue.id !== id;
  });
}

function toggleStatus(issue) {
  return Object.assign({}, issue, {
    status: issue.status === 'open' ? 'done' : 'open',
  });
}

function searchIssues(issues, query) {
  if (!query) {
    return issues;
  }
  var q = String(query).toLowerCase();
  return issues.filter(function (issue) {
    var title = String(issue.title || '').toLowerCase();
    var body = String(issue.body || '').toLowerCase();
    return title.includes(q) || body.includes(q);
  });
}

function filterByStatus(issues, status) {
  if (!status || status === 'all') {
    return issues;
  }
  return issues.filter(function (issue) {
    return issue.status === status;
  });
}

function filterByLabel(issues, label) {
  if (!label) {
    return issues;
  }
  return issues.filter(function (issue) {
    var labels = issue.labels || [];
    return labels.indexOf(label) !== -1;
  });
}

function applyFilters(issues, filters) {
  filters = filters || {};
  var next = searchIssues(issues, filters.query);
  if (filters.status) {
    next = filterByStatus(next, filters.status);
  }
  if (filters.label) {
    next = filterByLabel(next, filters.label);
  }
  return next;
}

function parseLabels(raw) {
  if (!raw) {
    return [];
  }
  if (Array.isArray(raw)) {
    return raw
      .map(function (s) {
        return String(s || '').trim();
      })
      .filter(function (s) {
        return s.length > 0;
      });
  }
  return String(raw)
    .split(',')
    .map(function (s) {
      return s.trim();
    })
    .filter(function (s) {
      return s.length > 0;
    });
}

function loadState(raw) {
  if (!raw) {
    return { issues: [] };
  }
  return JSON.parse(raw);
}

function saveState(state) {
  return JSON.stringify(state);
}

function parseFiltersFromSearch(search) {
  if (!search) {
    return { query: '', status: 'all', label: '' };
  }
  var params;
  try {
    params = new URLSearchParams(search);
  } catch (e) {
    return { query: '', status: 'all', label: '' };
  }
  var q = params.get('q') || params.get('query') || '';
  var status = params.get('status') || 'all';
  var label = params.get('label') || '';
  return { query: q, status: status, label: label };
}

function serializeFilters(filters) {
  filters = filters || {};
  var params = new URLSearchParams();
  if (filters.query) params.set('q', String(filters.query));
  if (filters.status) params.set('status', String(filters.status));
  if (filters.label) params.set('label', String(filters.label));
  var s = params.toString();
  return s ? '?' + s : '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    createIssue,
    deleteIssue,
    toggleStatus,
    searchIssues,
    filterByStatus,
    filterByLabel,
    applyFilters,
    parseLabels,
    loadState,
    saveState,
    parseFiltersFromSearch,
    serializeFilters,
  };
}
