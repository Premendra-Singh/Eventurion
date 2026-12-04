/* Eventurion — Feedback page JavaScript only.
   Character counters, browser validation, API submission, status messages,
   and dynamic loading of the 5 most recent feedback items. */
(function () {
  var textareas = document.querySelectorAll('form textarea');
  Array.prototype.forEach.call(textareas, function (textarea) {
    var counter = document.createElement('small');
    counter.className = 'character-count';
    function updateCounter() {
      var max = textarea.maxLength > 0 ? ' / ' + textarea.maxLength : '';
      counter.textContent = textarea.value.length + max + ' characters';
      if (textarea.minLength > 0 && textarea.value.length < textarea.minLength) {
        counter.classList.add('needs-more-text');
      } else {
        counter.classList.remove('needs-more-text');
      }
    }
    textarea.parentNode.appendChild(counter);
    updateCounter();
    textarea.addEventListener('input', updateCounter);
  });

  // Recent Feedback Loader
  var feedbackListContainer = document.getElementById('recent-feedback-list');

  function renderStars(rating) {
    var stars = '';
    var num = parseInt(rating, 10) || 0;
    for (var i = 1; i <= 5; i++) {
      stars += i <= num ? '★' : '☆';
    }
    return stars;
  }

  function loadRecentFeedback() {
    if (!feedbackListContainer) return;

    fetch('/api/feedback')
      .then(function (res) {
        if (!res.ok) throw new Error('Could not load feedback');
        return res.json();
      })
      .then(function (items) {
        while (feedbackListContainer.firstChild) {
          feedbackListContainer.removeChild(feedbackListContainer.firstChild);
        }

        if (!Array.isArray(items) || items.length === 0) {
          var emptyMsg = document.createElement('div');
          emptyMsg.className = 'feedback-empty';
          emptyMsg.textContent = 'No feedback submitted yet. Be the first to share your experience above!';
          feedbackListContainer.appendChild(emptyMsg);
          return;
        }

        items.forEach(function (fb) {
          var card = document.createElement('div');
          card.className = 'feedback-card';

          var header = document.createElement('div');
          header.className = 'feedback-card-header';

          var nameEl = document.createElement('div');
          nameEl.className = 'feedback-card-name';
          nameEl.textContent = fb.name || 'Anonymous Visitor';

          var starsEl = document.createElement('div');
          starsEl.className = 'feedback-card-stars';
          starsEl.textContent = renderStars(fb.rating);
          starsEl.title = (fb.rating || 5) + ' out of 5 stars';

          header.appendChild(nameEl);
          header.appendChild(starsEl);

          var msgEl = document.createElement('div');
          msgEl.className = 'feedback-card-message';
          msgEl.textContent = fb.message || '';

          var dateEl = document.createElement('div');
          dateEl.className = 'feedback-card-date';
          if (fb.submittedAt) {
            var d = new Date(fb.submittedAt);
            dateEl.textContent = isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
          } else {
            dateEl.textContent = 'Recent';
          }

          card.appendChild(header);
          card.appendChild(msgEl);
          card.appendChild(dateEl);

          feedbackListContainer.appendChild(card);
        });
      })
      .catch(function () {
        while (feedbackListContainer.firstChild) {
          feedbackListContainer.removeChild(feedbackListContainer.firstChild);
        }
        var errorMsg = document.createElement('div');
        errorMsg.className = 'feedback-empty';
        errorMsg.textContent = 'Unable to connect to live feedback API. Start the server (npm start) to view recent feedback.';
        feedbackListContainer.appendChild(errorMsg);
      });
  }

  // Load recent feedback on start
  loadRecentFeedback();

  var forms = document.querySelectorAll('form[data-api-form]');
  Array.prototype.forEach.call(forms, function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var status = form.querySelector('[data-form-status]');
      var button = form.querySelector('button[type="submit"]');
      if (!form.reportValidity()) return;

      var endpoint = form.getAttribute('data-api-form');
      var payload = {};
      new FormData(form).forEach(function (value, key) { payload[key] = value; });
      if (status) {
        status.textContent = 'Submitting…';
        status.classList.remove('success', 'error');
      }
      if (button) button.disabled = true;

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.json().then(function (result) {
          if (!response.ok) throw new Error(result.error || 'Submission failed.');
          return result;
        });
      }).then(function (result) {
        if (status) {
          status.textContent = result.message + ' Reference: ' + result.recordId;
          status.classList.add('success');
        }
        form.reset();
        Array.prototype.forEach.call(form.querySelectorAll('textarea'), function (field) {
          var counter = field.parentNode.querySelector('.character-count');
          if (counter) {
            counter.textContent = '0' + (field.maxLength > 0 ? ' / ' + field.maxLength : '') + ' characters';
            counter.classList.remove('needs-more-text');
          }
        });

        // If feedback was submitted, reload the recent feedback list
        if (endpoint === '/api/feedback') {
          loadRecentFeedback();
        }
      }).catch(function (error) {
        if (status) {
          status.textContent = error.message + ' Make sure the Eventurion server is running.';
          status.classList.add('error');
        }
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  });
})();
