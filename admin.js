/* Eventurion — Administrator Dashboard JavaScript
   Handles moderation of user feedback and historical suggestions.
   Communicates with Express endpoints at /api/admin/feedback and /api/admin/suggestions.
   Uses safe DOM methods (createElement / textContent) to prevent XSS. */

(function () {
  // Application State
  var currentTab = 'feedback'; // 'feedback' or 'suggestions'
  var currentFilter = 'all';    // 'all', 'pending', 'approved', or 'rejected'
  var feedbackData = [];
  var suggestionsData = [];

  // DOM Elements
  var statTotalFb = document.getElementById('stat-total-fb');
  var statTotalSg = document.getElementById('stat-total-sg');
  var statPending = document.getElementById('stat-pending');
  var tabFeedbackBtn = document.getElementById('tab-feedback-btn');
  var tabSuggestionsBtn = document.getElementById('tab-suggestions-btn');
  var container = document.getElementById('admin-table-container');
  var filterButtons = document.querySelectorAll('.filter-btn');

  // Format date helper
  function formatDate(isoStr) {
    if (!isoStr) return 'N/A';
    var d = new Date(isoStr);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Update top statistics cards
  function updateStats() {
    if (statTotalFb) statTotalFb.textContent = feedbackData.length;
    if (statTotalSg) statTotalSg.textContent = suggestionsData.length;

    var pendingCount = 0;
    feedbackData.forEach(function (fb) {
      if ((fb.status || 'approved') === 'pending') pendingCount++;
    });
    suggestionsData.forEach(function (sg) {
      if ((sg.status || 'pending') === 'pending') pendingCount++;
    });

    if (statPending) statPending.textContent = pendingCount;
  }

  // Fetch all records from backend admin routes
  function loadData() {
    var fbPromise = fetch('/api/admin/feedback').then(function (res) {
      if (!res.ok) throw new Error('Failed to load feedback');
      return res.json();
    });

    var sgPromise = fetch('/api/admin/suggestions').then(function (res) {
      if (!res.ok) throw new Error('Failed to load suggestions');
      return res.json();
    });

    Promise.all([fbPromise, sgPromise])
      .then(function (results) {
        feedbackData = Array.isArray(results[0]) ? results[0] : [];
        suggestionsData = Array.isArray(results[1]) ? results[1] : [];
        updateStats();
        renderView();
      })
      .catch(function (err) {
        while (container.firstChild) {
          container.removeChild(container.firstChild);
        }
        var errBox = document.createElement('div');
        errBox.className = 'feedback-empty';
        errBox.textContent = 'Could not connect to administrator API. Ensure the Eventurion server is running (npm start).';
        container.appendChild(errBox);
      });
  }

  // Status update handler (Approve or Reject)
  function setStatus(type, id, newStatus) {
    fetch('/api/admin/' + type + '/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Status update failed');
        return res.json();
      })
      .then(function () {
        loadData();
      })
      .catch(function (err) {
        alert('Error: ' + err.message);
      });
  }

  // Delete submission handler with confirmation
  function deleteSubmission(type, id) {
    if (!confirm('Are you sure you want to permanently delete this submission?')) {
      return;
    }

    fetch('/api/admin/' + type + '/' + encodeURIComponent(id), {
      method: 'DELETE'
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Delete failed');
        return res.json();
      })
      .then(function () {
        loadData();
      })
      .catch(function (err) {
        alert('Error: ' + err.message);
      });
  }

  // Render view based on active tab and status filter
  function renderView() {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    var isFeedback = currentTab === 'feedback';
    var data = isFeedback ? feedbackData : suggestionsData;

    // Apply status filter
    if (currentFilter !== 'all') {
      data = data.filter(function (item) {
        var st = item.status || (isFeedback ? 'approved' : 'pending');
        return st === currentFilter;
      });
    }

    if (data.length === 0) {
      var emptyBox = document.createElement('div');
      emptyBox.className = 'feedback-empty';
      emptyBox.textContent = 'No ' + (isFeedback ? 'feedback' : 'suggestions') + ' matching the filter "' + currentFilter + '".';
      container.appendChild(emptyBox);
      return;
    }

    // Render Table
    var table = document.createElement('table');
    table.className = 'admin-table';

    var thead = document.createElement('thead');
    var headerRow = document.createElement('tr');

    var headers = isFeedback
      ? ['Date', 'Visitor', 'Rating', 'Message', 'Status', 'Actions']
      : ['Date', 'Contributor', 'Era / Topic', 'Details & Source', 'Status', 'Actions'];

    headers.forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');

    data.forEach(function (item) {
      var tr = document.createElement('tr');
      var id = item.id || item._id;
      var status = item.status || (isFeedback ? 'approved' : 'pending');

      // Date column
      var tdDate = document.createElement('td');
      tdDate.style.whiteSpace = 'nowrap';
      tdDate.textContent = formatDate(item.submittedAt);
      tr.appendChild(tdDate);

      // Person column
      var tdPerson = document.createElement('td');
      var nameSpan = document.createElement('strong');
      nameSpan.textContent = item.name || 'Anonymous';
      var emailDiv = document.createElement('div');
      emailDiv.style.fontSize = '11px';
      emailDiv.style.color = '#8e949d';
      emailDiv.textContent = item.email || '';
      tdPerson.appendChild(nameSpan);
      tdPerson.appendChild(emailDiv);
      tr.appendChild(tdPerson);

      if (isFeedback) {
        // Rating
        var tdRating = document.createElement('td');
        var ratingNum = parseInt(item.rating, 10) || 5;
        tdRating.textContent = '★'.repeat(ratingNum) + '☆'.repeat(5 - ratingNum);
        tdRating.style.color = '#ffd000';
        tr.appendChild(tdRating);

        // Message
        var tdMessage = document.createElement('td');
        tdMessage.textContent = item.message || '';
        tdMessage.style.maxWidth = '300px';
        tr.appendChild(tdMessage);
      } else {
        // Era & Topic
        var tdTopic = document.createElement('td');
        var eraBadge = document.createElement('span');
        eraBadge.className = 'badge';
        eraBadge.style.marginRight = '6px';
        eraBadge.style.background = 'rgba(217,181,31,0.15)';
        eraBadge.style.color = '#d9b51f';
        eraBadge.textContent = item.era || 'General';
        var titleSpan = document.createElement('strong');
        titleSpan.textContent = item.title || '';
        var dateSub = document.createElement('div');
        dateSub.style.fontSize = '11px';
        dateSub.style.color = '#aab0b8';
        dateSub.textContent = item.date ? 'Period: ' + item.date : '';
        tdTopic.appendChild(eraBadge);
        tdTopic.appendChild(titleSpan);
        if (item.date) tdTopic.appendChild(dateSub);
        tr.appendChild(tdTopic);

        // Details & Source
        var tdDetails = document.createElement('td');
        tdDetails.textContent = item.details || '';
        tdDetails.style.maxWidth = '320px';
        if (item.source) {
          var srcDiv = document.createElement('div');
          srcDiv.style.fontSize = '11px';
          srcDiv.style.color = '#81c784';
          srcDiv.style.marginTop = '4px';
          srcDiv.textContent = 'Source: ' + item.source;
          tdDetails.appendChild(srcDiv);
        }
        tr.appendChild(tdDetails);
      }

      // Status Badge
      var tdStatus = document.createElement('td');
      var badge = document.createElement('span');
      badge.className = 'badge ' + status;
      badge.textContent = status;
      tdStatus.appendChild(badge);
      tr.appendChild(tdStatus);

      // Actions Column
      var tdActions = document.createElement('td');
      tdActions.className = 'actions';

      var type = isFeedback ? 'feedback' : 'suggestions';

      // Approve button
      if (status !== 'approved') {
        var approveBtn = document.createElement('button');
        approveBtn.className = 'btn-small save';
        approveBtn.textContent = 'Approve';
        approveBtn.type = 'button';
        approveBtn.addEventListener('click', function () {
          setStatus(type, id, 'approved');
        });
        tdActions.appendChild(approveBtn);
      }

      // Reject button
      if (status !== 'rejected') {
        var rejectBtn = document.createElement('button');
        rejectBtn.className = 'btn-small';
        rejectBtn.textContent = 'Reject';
        rejectBtn.type = 'button';
        rejectBtn.addEventListener('click', function () {
          setStatus(type, id, 'rejected');
        });
        tdActions.appendChild(rejectBtn);
      }

      // Delete button
      var deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-small danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', function () {
        deleteSubmission(type, id);
      });
      tdActions.appendChild(deleteBtn);

      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    container.appendChild(table);
  }

  // Tab switching events
  tabFeedbackBtn.addEventListener('click', function () {
    currentTab = 'feedback';
    tabFeedbackBtn.classList.add('active');
    tabSuggestionsBtn.classList.remove('active');
    renderView();
  });

  tabSuggestionsBtn.addEventListener('click', function () {
    currentTab = 'suggestions';
    tabSuggestionsBtn.classList.add('active');
    tabFeedbackBtn.classList.remove('active');
    renderView();
  });

  // Filter button events
  Array.prototype.forEach.call(filterButtons, function (btn) {
    btn.addEventListener('click', function () {
      Array.prototype.forEach.call(filterButtons, function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-filter') || 'all';
      renderView();
    });
  });

  // Initial load
  loadData();
})();
