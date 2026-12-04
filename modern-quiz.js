/**
 * Eventurion — Modern India History Quiz & Leaderboard
 * Handles quiz interaction, score submission, real-time leaderboard rendering,
 * and full question management CRUD (with inline edit Save/Cancel and confirm() before delete).
 */
(() => {
  // Elements
  const progressEl = document.getElementById('quiz-progress');
  const questionTextEl = document.getElementById('quiz-question-text');
  const optionsListEl = document.getElementById('quiz-options-list');
  const feedbackEl = document.getElementById('quiz-feedback');
  const nextBtn = document.getElementById('quiz-next-btn');

  const questionBox = document.getElementById('quiz-question-box');
  const resultsBox = document.getElementById('quiz-results-box');
  const finalScoreEl = document.getElementById('quiz-final-score');
  const retryBtn = document.getElementById('quiz-retry-btn');

  const scoreForm = document.getElementById('quiz-score-form');
  const playerNameInput = document.getElementById('player-name-input');
  const scoreStatusEl = document.getElementById('quiz-score-status');

  const leaderboardBody = document.getElementById('leaderboard-body');

  const toggleAdminBtn = document.getElementById('quiz-toggle-admin-btn');
  const adminPanel = document.getElementById('quiz-admin-panel');
  const newQuestionForm = document.getElementById('new-question-form');
  const qInput = document.getElementById('q-input');
  const optInputs = [
    document.getElementById('opt-0'),
    document.getElementById('opt-1'),
    document.getElementById('opt-2'),
    document.getElementById('opt-3')
  ];
  const ansSelect = document.getElementById('ans-select');
  const qFormStatus = document.getElementById('q-form-status');
  const adminQuestionsList = document.getElementById('quiz-admin-questions-list');

  let questions = [];
  let currentIndex = 0;
  let currentScore = 0;
  let hasAnsweredCurrent = false;

  // Load questions from API
  const loadQuestions = async () => {
    try {
      const res = await fetch('/api/modern/quiz');
      if (!res.ok) throw new Error('Failed to load quiz');
      questions = await res.json();
      startQuiz();
      renderAdminQuestions();
    } catch (err) {
      if (progressEl) progressEl.textContent = 'Could not load quiz questions.';
    }
  };

  // Start / Reset Quiz
  const startQuiz = () => {
    currentIndex = 0;
    currentScore = 0;
    hasAnsweredCurrent = false;

    if (!questions || questions.length === 0) {
      progressEl.textContent = 'No quiz questions available yet.';
      return;
    }

    questionBox.hidden = false;
    resultsBox.hidden = true;
    displayQuestion();
  };

  // Display active question
  const displayQuestion = () => {
    hasAnsweredCurrent = false;
    feedbackEl.hidden = true;
    nextBtn.style.display = 'none';

    const q = questions[currentIndex];
    progressEl.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
    questionTextEl.textContent = q.question;

    while (optionsListEl.firstChild) {
      optionsListEl.removeChild(optionsListEl.firstChild);
    }

    q.options.forEach((optText, optIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt-btn';
      btn.textContent = `${['A', 'B', 'C', 'D'][optIdx]}. ${optText}`;

      btn.addEventListener('click', () => handleOptionSelect(optIdx, btn));
      optionsListEl.appendChild(btn);
    });
  };

  // Handle option click
  const handleOptionSelect = (selectedIdx, chosenBtn) => {
    if (hasAnsweredCurrent) return;
    hasAnsweredCurrent = true;

    const q = questions[currentIndex];
    const isCorrect = selectedIdx === q.answer;

    const allButtons = optionsListEl.querySelectorAll('.quiz-opt-btn');
    allButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.answer) {
        btn.classList.add('correct');
      } else if (idx === selectedIdx && !isCorrect) {
        btn.classList.add('wrong');
      }
    });

    if (isCorrect) {
      currentScore++;
      feedbackEl.textContent = '✓ Correct! Well done.';
      feedbackEl.className = 'quiz-feedback correct';
    } else {
      feedbackEl.textContent = `✗ Incorrect. The correct answer was: ${q.options[q.answer]}`;
      feedbackEl.className = 'quiz-feedback wrong';
    }
    feedbackEl.hidden = false;
    nextBtn.style.display = 'inline-block';
  };

  // Next button click
  nextBtn.addEventListener('click', () => {
    currentIndex++;
    if (currentIndex < questions.length) {
      displayQuestion();
    } else {
      finishQuiz();
    }
  });

  // Finish quiz & show results
  const finishQuiz = () => {
    questionBox.hidden = true;
    resultsBox.hidden = false;
    finalScoreEl.textContent = `You scored ${currentScore} out of ${questions.length}!`;
    scoreStatusEl.textContent = '';
  };

  retryBtn.addEventListener('click', startQuiz);

  // Submit score form
  scoreForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = playerNameInput.value.trim();
    if (name.length < 2) return;

    scoreStatusEl.textContent = 'Submitting score…';
    scoreStatusEl.className = 'form-status';

    try {
      const res = await fetch('/api/modern/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, score: currentScore })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit score');

      scoreStatusEl.textContent = 'Score recorded to Leaderboard!';
      scoreStatusEl.className = 'form-status success';
      scoreForm.reset();
      loadLeaderboard();
    } catch (err) {
      scoreStatusEl.textContent = err.message;
      scoreStatusEl.className = 'form-status error';
    }
  });

  // Load and render top 10 leaderboard
  const loadLeaderboard = async () => {
    try {
      const res = await fetch('/api/modern/scores/top');
      if (!res.ok) throw new Error();
      const scores = await res.json();

      while (leaderboardBody.firstChild) {
        leaderboardBody.removeChild(leaderboardBody.firstChild);
      }

      if (!scores || scores.length === 0) {
        const row = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 4;
        td.textContent = 'No scores recorded yet. Be the first to play!';
        row.appendChild(td);
        leaderboardBody.appendChild(row);
        return;
      }

      scores.forEach((s, idx) => {
        const tr = document.createElement('tr');

        const rankTd = document.createElement('td');
        rankTd.textContent = `#${idx + 1}`;

        const nameTd = document.createElement('td');
        nameTd.textContent = s.name;

        const scoreTd = document.createElement('td');
        scoreTd.textContent = `${s.score} pts`;

        const dateTd = document.createElement('td');
        dateTd.textContent = new Date(s.createdAt).toLocaleDateString();

        tr.appendChild(rankTd);
        tr.appendChild(nameTd);
        tr.appendChild(scoreTd);
        tr.appendChild(dateTd);
        leaderboardBody.appendChild(tr);
      });
    } catch (err) {
      while (leaderboardBody.firstChild) leaderboardBody.removeChild(leaderboardBody.firstChild);
      const row = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = 'Leaderboard temporarily unavailable.';
      row.appendChild(td);
      leaderboardBody.appendChild(row);
    }
  };

  // Toggle question admin panel
  toggleAdminBtn.addEventListener('click', () => {
    adminPanel.hidden = !adminPanel.hidden;
    toggleAdminBtn.textContent = adminPanel.hidden ? '⚙️ Manage Quiz Questions (CRUD)' : '✕ Close Question Manager';
  });

  // Create new question (POST /api/modern/quiz)
  newQuestionForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = qInput.value.trim();
    const options = optInputs.map(input => input.value.trim());
    const answer = parseInt(ansSelect.value, 10);

    qFormStatus.textContent = 'Creating question…';
    qFormStatus.className = 'form-status';

    try {
      const res = await fetch('/api/modern/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, options, answer })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create question');

      qFormStatus.textContent = 'Question created successfully!';
      qFormStatus.className = 'form-status success';
      newQuestionForm.reset();
      loadQuestions();
    } catch (err) {
      qFormStatus.textContent = err.message;
      qFormStatus.className = 'form-status error';
    }
  });

  // Render questions in admin panel with Edit (Save/Cancel) & Delete with confirm()
  const renderAdminQuestions = () => {
    while (adminQuestionsList.firstChild) {
      adminQuestionsList.removeChild(adminQuestionsList.firstChild);
    }

    questions.forEach((q) => {
      const card = document.createElement('div');
      card.className = 'crud-card';

      const header = document.createElement('div');
      header.className = 'crud-card-header';
      const author = document.createElement('span');
      author.className = 'crud-card-author';
      author.textContent = `Q: ${q.question}`;
      header.appendChild(author);

      const body = document.createElement('p');
      body.className = 'crud-card-body';
      body.textContent = `Options: 1) ${q.options[0]} | 2) ${q.options[1]} | 3) ${q.options[2]} | 4) ${q.options[3]}\nCorrect: Option ${q.answer + 1} (${q.options[q.answer]})`;

      const actions = document.createElement('div');
      actions.className = 'crud-card-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-small';
      editBtn.textContent = 'Edit Question';

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-small danger';
      deleteBtn.textContent = 'Delete';

      // Inline Edit with Save and Cancel
      editBtn.addEventListener('click', () => {
        body.hidden = true;
        actions.hidden = true;

        const editWrap = document.createElement('div');

        const editQInput = document.createElement('input');
        editQInput.className = 'inline-edit-area';
        editQInput.style.minHeight = 'auto';
        editQInput.value = q.question;

        const editOptInputs = q.options.map((opt, i) => {
          const inp = document.createElement('input');
          inp.style.width = '100%';
          inp.style.margin = '4px 0';
          inp.style.padding = '8px';
          inp.style.background = '#101820';
          inp.style.color = '#fff';
          inp.style.border = '1px solid #444';
          inp.value = opt;
          return inp;
        });

        editWrap.appendChild(editQInput);
        editOptInputs.forEach(inp => editWrap.appendChild(inp));

        const editActions = document.createElement('div');
        editActions.className = 'crud-card-actions';
        editActions.style.marginTop = '8px';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-small save';
        saveBtn.textContent = 'Save';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-small';
        cancelBtn.textContent = 'Cancel';

        editActions.appendChild(saveBtn);
        editActions.appendChild(cancelBtn);
        editWrap.appendChild(editActions);

        card.appendChild(editWrap);

        cancelBtn.addEventListener('click', () => {
          editWrap.remove();
          body.hidden = false;
          actions.hidden = false;
        });

        saveBtn.addEventListener('click', async () => {
          const updatedQ = editQInput.value.trim();
          const updatedOpts = editOptInputs.map(inp => inp.value.trim());

          if (updatedQ.length < 5 || updatedOpts.some(o => o.length === 0)) {
            alert('Please provide a valid question and 4 non-empty options.');
            return;
          }

          try {
            const putRes = await fetch(`/api/modern/quiz/${q._id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ question: updatedQ, options: updatedOpts })
            });
            if (!putRes.ok) throw new Error('Update failed');
            q.question = updatedQ;
            q.options = updatedOpts;
            editWrap.remove();
            body.hidden = false;
            actions.hidden = false;
            loadQuestions();
          } catch (err) {
            alert('Could not update question.');
          }
        });
      });

      // Confirm before delete
      deleteBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to delete this quiz question?')) {
          try {
            const delRes = await fetch(`/api/modern/quiz/${q._id}`, { method: 'DELETE' });
            if (!delRes.ok) throw new Error();
            loadQuestions();
          } catch (err) {
            alert('Could not delete question.');
          }
        }
      });

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      card.appendChild(header);
      card.appendChild(body);
      card.appendChild(actions);
      adminQuestionsList.appendChild(card);
    });
  };

  // Init
  loadQuestions();
  loadLeaderboard();
})();
