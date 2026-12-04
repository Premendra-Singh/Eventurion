/*
  Eventurion — Historical Detail Page Script
  Fetches /api/events/:id and renders historical details using safe DOM methods.
  Integrates Wikipedia API (for ancient/featured events) and Leaflet + Nominatim (for medieval events).
*/
(async function () {
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('id');

  const statusEl = document.getElementById('detail-status');
  const headerEl = document.getElementById('detail-header');
  const mainEl = document.getElementById('detail-main');
  const navBarEl = document.getElementById('detail-nav-bar');

  const titleEl = document.getElementById('detail-title');
  const dateEl = document.getElementById('detail-date');
  const eraEl = document.getElementById('detail-era');
  const descEl = document.getElementById('detail-description');
  const imageEl = document.getElementById('detail-image');
  const factsBox = document.getElementById('detail-facts-box');
  const factsList = document.getElementById('detail-facts-list');
  const backLink = document.getElementById('detail-back-link');
  const prevBtn = document.getElementById('detail-prev');
  const nextBtn = document.getElementById('detail-next');

  // External API containers
  const wikiBox = document.getElementById('detail-wiki-box');
  const wikiExtract = document.getElementById('detail-wiki-extract');
  const wikiLink = document.getElementById('detail-wiki-link');

  const mapBox = document.getElementById('detail-map-box');
  const mapSearchInput = document.getElementById('map-search-input');
  const mapSearchBtn = document.getElementById('map-search-btn');
  const mapSearchStatus = document.getElementById('map-search-status');

  const eraMaxCounts = {
    ancient: 14,
    medieval: 14,
    modern: 16
  };

  const eraPages = {
    ancient: 'ancient.html',
    medieval: 'medieval.html',
    modern: 'modern.html'
  };

  function showNotFound(message) {
    if (statusEl) {
      statusEl.textContent = message || 'Historical entry not found. Please select an event from our timeline.';
      statusEl.className = 'detail-status-banner error';
      statusEl.hidden = false;
    }
    if (headerEl) headerEl.hidden = true;
    if (mainEl) mainEl.hidden = true;
    if (navBarEl) navBarEl.hidden = true;
    if (mapBox) mapBox.hidden = true;
  }

  if (!eventId) {
    showNotFound('No historical event specified. Please browse our historical atlas to choose an event.');
    return;
  }

  if (statusEl) {
    statusEl.textContent = 'Loading historical details…';
    statusEl.className = 'detail-status-banner loading';
    statusEl.hidden = false;
  }

  try {
    const response = await fetch('/api/events/' + encodeURIComponent(eventId));
    if (!response.ok) {
      throw new Error('Historical event not found with ID: ' + eventId);
    }

    const event = await response.json();

    if (statusEl) statusEl.hidden = true;

    // Fill event text content safely
    document.title = 'Eventurion — ' + event.title;
    titleEl.textContent = event.title;
    dateEl.textContent = event.date || '';
    eraEl.textContent = (event.era || 'HISTORICAL').toUpperCase() + ' INDIA';
    descEl.textContent = event.description || 'No detailed description available.';

    if (event.image) {
      imageEl.src = event.image;
      imageEl.alt = event.title;
      imageEl.hidden = false;
    } else {
      imageEl.hidden = true;
    }

    // Key Facts
    while (factsList.firstChild) {
      factsList.removeChild(factsList.firstChild);
    }

    if (Array.isArray(event.keyFacts) && event.keyFacts.length > 0) {
      event.keyFacts.forEach(function (fact) {
        const li = document.createElement('li');
        li.textContent = fact;
        factsList.appendChild(li);
      });
      factsBox.hidden = false;
    } else {
      factsBox.hidden = true;
    }

    // Navigation and Back link
    const match = event.id.match(/^([a-z]+)-(\d+)$/i);
    if (match) {
      const prefix = match[1].toLowerCase();
      const currentIndex = parseInt(match[2], 10);
      const totalInEra = eraMaxCounts[prefix] || 0;
      const eraPage = eraPages[prefix] || 'index.html';

      backLink.href = eraPage + '#chapter-' + currentIndex;
      backLink.textContent = '← Back to ' + (event.era || 'Era') + ' India';

      if (currentIndex > 1) {
        prevBtn.href = 'detail.html?id=' + prefix + '-' + (currentIndex - 1);
        prevBtn.hidden = false;
      } else {
        prevBtn.hidden = true;
      }

      if (currentIndex < totalInEra) {
        nextBtn.href = 'detail.html?id=' + prefix + '-' + (currentIndex + 1);
        nextBtn.hidden = false;
      } else {
        nextBtn.hidden = true;
      }
    }

    // --- STAGE 5 EXTERNAL API 1: Wikipedia Summary API ---
    if (event.wikiTitle) {
      fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(event.wikiTitle))
        .then(function (res) {
          if (!res.ok) throw new Error('Wiki fetch error');
          return res.json();
        })
        .then(function (wikiData) {
          if (wikiData && wikiData.extract) {
            wikiExtract.textContent = wikiData.extract;
            if (wikiData.content_urls && wikiData.content_urls.desktop) {
              wikiLink.href = wikiData.content_urls.desktop.page;
              wikiLink.hidden = false;
            }
            wikiBox.hidden = false;
          }
        })
        .catch(function () {
          // Soft fail for Wikipedia preview
          wikiBox.hidden = true;
        });
    }

    // --- EXTERNAL API: Interactive Leaflet Map & Nominatim Place Search ---
    if (typeof event.lat === 'number' && typeof event.lng === 'number') {
      if (typeof window.L !== 'undefined') {
        mapBox.hidden = false;

        // Fill geographic metadata safely
        const capEl = document.getElementById('map-capital-val');
        const regEl = document.getElementById('map-region-val');
        const crdEl = document.getElementById('map-coords-val');
        const dtsEl = document.getElementById('map-dataset-val');

        if (capEl) capEl.textContent = event.capital || 'Historical Epicenter';
        if (regEl) regEl.textContent = event.region || 'Indian Subcontinent';
        if (crdEl) crdEl.textContent = event.lat.toFixed(4) + '° N, ' + event.lng.toFixed(4) + '° E';
        if (dtsEl) dtsEl.textContent = event.datasetSource || 'Archaeological Survey of India (ASI) & Historical Gazetteer';

        const map = L.map('detail-map').setView([event.lat, event.lng], 6);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        let activeMarker = L.circleMarker([event.lat, event.lng], {
          radius: 9,
          fillColor: '#ffd000',
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9
        }).addTo(map);
        const popupText = '<b>' + (event.title || '') + '</b><br>' +
          (event.capital ? 'Capital: ' + event.capital + '<br>' : '') +
          'Date: ' + (event.date || '') + '<br>' +
          '<small style="color:#d9b51f">' + (event.datasetSource || 'Source: ASI') + '</small>';
        activeMarker.bindPopup(popupText).openPopup();

        // Invalidate map size so tiles render cleanly after unhiding container
        setTimeout(function () {
          map.invalidateSize();
        }, 200);

        // Nominatim Geocoding Search Box
        async function searchLocation() {
          const place = mapSearchInput.value.trim();
          if (!place) return;

          mapSearchStatus.textContent = 'Searching OpenStreetMap for "' + place + '"…';
          mapSearchStatus.hidden = false;

          try {
            const nomUrl = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(place);
            const nRes = await fetch(nomUrl, { headers: { 'Accept': 'application/json' } });
            if (!nRes.ok) throw new Error('Geocoding request failed');

            const results = await nRes.json();
            if (!results || results.length === 0) {
              mapSearchStatus.textContent = 'No locations found for "' + place + '". Try a nearby city or region.';
              return;
            }

            const item = results[0];
            const newLat = parseFloat(item.lat);
            const newLng = parseFloat(item.lon);

            map.setView([newLat, newLng], 9);
            if (activeMarker) map.removeLayer(activeMarker);
            activeMarker = L.circleMarker([newLat, newLng], {
              radius: 9,
              fillColor: '#ffd000',
              color: '#ffffff',
              weight: 2,
              opacity: 1,
              fillOpacity: 0.9
            }).addTo(map);
            activeMarker.bindPopup('<b>' + item.display_name + '</b>').openPopup();

            mapSearchStatus.textContent = 'Found: ' + item.display_name;
          } catch (err) {
            mapSearchStatus.textContent = 'Unable to complete location search. Please try again.';
          }
        }

        mapSearchBtn.addEventListener('click', searchLocation);
        mapSearchInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            searchLocation();
          }
        });
      }
    }

    // --- STAGE 6: Ancient India Study Notes CRUD ---
    if (event.era === 'Ancient') {
      const notesPanel = document.getElementById('detail-notes-panel');
      const noteForm = document.getElementById('note-form');
      const noteInput = document.getElementById('note-text-input');
      const noteStatus = document.getElementById('note-form-status');
      const notesList = document.getElementById('notes-list');

      if (notesPanel) {
        notesPanel.hidden = false;

        const loadNotes = async () => {
          try {
            const res = await fetch('/api/ancient/notes?eventId=' + encodeURIComponent(event.id));
            if (!res.ok) throw new Error();
            const notes = await res.json();
            while (notesList.firstChild) notesList.removeChild(notesList.firstChild);

            if (!notes || notes.length === 0) {
              const empty = document.createElement('p');
              empty.className = 'crud-card-meta';
              empty.textContent = 'No study notes added yet for this civilization. Be the first to add one!';
              notesList.appendChild(empty);
              return;
            }

            notes.forEach(note => {
              const card = document.createElement('div');
              card.className = 'crud-card';

              const header = document.createElement('div');
              header.className = 'crud-card-header';
              const label = document.createElement('span');
              label.className = 'crud-card-author';
              label.textContent = '📝 Study Note';
              const meta = document.createElement('span');
              meta.className = 'crud-card-meta';
              meta.textContent = new Date(note.createdAt).toLocaleDateString();
              header.appendChild(label);
              header.appendChild(meta);

              const body = document.createElement('p');
              body.className = 'crud-card-body';
              body.textContent = note.text;

              const actions = document.createElement('div');
              actions.className = 'crud-card-actions';

              const editBtn = document.createElement('button');
              editBtn.className = 'btn-small';
              editBtn.textContent = 'Edit';

              const deleteBtn = document.createElement('button');
              deleteBtn.className = 'btn-small danger';
              deleteBtn.textContent = 'Delete';

              // Inline Edit with Save and Cancel
              editBtn.addEventListener('click', () => {
                const originalText = note.text;
                body.hidden = true;
                actions.hidden = true;

                const editArea = document.createElement('textarea');
                editArea.className = 'inline-edit-area';
                editArea.value = originalText;
                editArea.required = true;
                editArea.minLength = 3;
                editArea.maxLength = 500;

                const editActions = document.createElement('div');
                editActions.className = 'crud-card-actions';

                const saveBtn = document.createElement('button');
                saveBtn.className = 'btn-small save';
                saveBtn.textContent = 'Save';

                const cancelBtn = document.createElement('button');
                cancelBtn.className = 'btn-small';
                cancelBtn.textContent = 'Cancel';

                editActions.appendChild(saveBtn);
                editActions.appendChild(cancelBtn);

                card.appendChild(editArea);
                card.appendChild(editActions);

                cancelBtn.addEventListener('click', () => {
                  editArea.remove();
                  editActions.remove();
                  body.hidden = false;
                  actions.hidden = false;
                });

                saveBtn.addEventListener('click', async () => {
                  const newText = editArea.value.trim();
                  if (newText.length < 3 || newText.length > 500) {
                    alert('Note must be between 3 and 500 characters.');
                    return;
                  }
                  try {
                    const putRes = await fetch('/api/ancient/notes/' + note._id, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ text: newText })
                    });
                    if (!putRes.ok) throw new Error('Update failed');
                    note.text = newText;
                    body.textContent = newText;
                    editArea.remove();
                    editActions.remove();
                    body.hidden = false;
                    actions.hidden = false;
                  } catch (e) {
                    alert('Could not update study note.');
                  }
                });
              });

              // Confirm before delete
              deleteBtn.addEventListener('click', async () => {
                if (confirm('Are you sure you want to delete this study note?')) {
                  try {
                    const delRes = await fetch('/api/ancient/notes/' + note._id, { method: 'DELETE' });
                    if (!delRes.ok) throw new Error();
                    loadNotes();
                  } catch (e) {
                    alert('Could not delete study note.');
                  }
                }
              });

              actions.appendChild(editBtn);
              actions.appendChild(deleteBtn);

              card.appendChild(header);
              card.appendChild(body);
              card.appendChild(actions);
              notesList.appendChild(card);
            });
          } catch (e) {
            notesList.textContent = 'Could not load study notes.';
          }
        };

        noteForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const text = noteInput.value.trim();
          if (text.length < 3 || text.length > 500) return;

          noteStatus.textContent = 'Saving note…';
          noteStatus.className = 'form-status';

          try {
            const res = await fetch('/api/ancient/notes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ eventId: event.id, text })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to save note');

            noteStatus.textContent = 'Note saved successfully.';
            noteStatus.className = 'form-status success';
            noteInput.value = '';
            loadNotes();
          } catch (err) {
            noteStatus.textContent = err.message;
            noteStatus.className = 'form-status error';
          }
        });

        loadNotes();
      }
    }

    // --- STAGE 6: Medieval India Comments & Likes CRUD ---
    if (event.era === 'Medieval') {
      const commentsPanel = document.getElementById('detail-comments-panel');
      const commentForm = document.getElementById('comment-form');
      const nameInput = document.getElementById('comment-name-input');
      const commentInput = document.getElementById('comment-text-input');
      const commentStatus = document.getElementById('comment-form-status');
      const commentsList = document.getElementById('comments-list');

      if (commentsPanel) {
        commentsPanel.hidden = false;

        const loadComments = async () => {
          try {
            const res = await fetch('/api/medieval/comments?eventId=' + encodeURIComponent(event.id));
            if (!res.ok) throw new Error();
            const comments = await res.json();
            while (commentsList.firstChild) commentsList.removeChild(commentsList.firstChild);

            if (!comments || comments.length === 0) {
              const empty = document.createElement('p');
              empty.className = 'crud-card-meta';
              empty.textContent = 'No discussion comments yet for this medieval empire. Share your perspective!';
              commentsList.appendChild(empty);
              return;
            }

            comments.forEach(comm => {
              const card = document.createElement('div');
              card.className = 'crud-card';

              const header = document.createElement('div');
              header.className = 'crud-card-header';
              const author = document.createElement('span');
              author.className = 'crud-card-author';
              author.textContent = comm.name;
              const meta = document.createElement('span');
              meta.className = 'crud-card-meta';
              meta.textContent = new Date(comm.createdAt).toLocaleDateString();
              header.appendChild(author);
              header.appendChild(meta);

              const body = document.createElement('p');
              body.className = 'crud-card-body';
              body.textContent = comm.text;

              const actions = document.createElement('div');
              actions.className = 'crud-card-actions';

              // Like button with PATCH /api/medieval/comments/:id/like
              const likeBtn = document.createElement('button');
              likeBtn.className = 'btn-small like';
              likeBtn.textContent = '❤️ Like (' + (comm.likes || 0) + ')';

              likeBtn.addEventListener('click', async () => {
                try {
                  const lRes = await fetch('/api/medieval/comments/' + comm._id + '/like', { method: 'PATCH' });
                  if (!lRes.ok) throw new Error();
                  const lData = await lRes.json();
                  comm.likes = lData.likes;
                  likeBtn.textContent = '❤️ Like (' + lData.likes + ')';
                } catch (e) {
                  alert('Could not register like.');
                }
              });

              const editBtn = document.createElement('button');
              editBtn.className = 'btn-small';
              editBtn.textContent = 'Edit';

              const deleteBtn = document.createElement('button');
              deleteBtn.className = 'btn-small danger';
              deleteBtn.textContent = 'Delete';

              // Inline Edit with Save and Cancel
              editBtn.addEventListener('click', () => {
                const originalText = comm.text;
                body.hidden = true;
                actions.hidden = true;

                const editArea = document.createElement('textarea');
                editArea.className = 'inline-edit-area';
                editArea.value = originalText;
                editArea.required = true;
                editArea.minLength = 3;
                editArea.maxLength = 500;

                const editActions = document.createElement('div');
                editActions.className = 'crud-card-actions';

                const saveBtn = document.createElement('button');
                saveBtn.className = 'btn-small save';
                saveBtn.textContent = 'Save';

                const cancelBtn = document.createElement('button');
                cancelBtn.className = 'btn-small';
                cancelBtn.textContent = 'Cancel';

                editActions.appendChild(saveBtn);
                editActions.appendChild(cancelBtn);

                card.appendChild(editArea);
                card.appendChild(editActions);

                cancelBtn.addEventListener('click', () => {
                  editArea.remove();
                  editActions.remove();
                  body.hidden = false;
                  actions.hidden = false;
                });

                saveBtn.addEventListener('click', async () => {
                  const newText = editArea.value.trim();
                  if (newText.length < 3 || newText.length > 500) {
                    alert('Comment must be between 3 and 500 characters.');
                    return;
                  }
                  try {
                    const putRes = await fetch('/api/medieval/comments/' + comm._id, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ text: newText })
                    });
                    if (!putRes.ok) throw new Error('Update failed');
                    comm.text = newText;
                    body.textContent = newText;
                    editArea.remove();
                    editActions.remove();
                    body.hidden = false;
                    actions.hidden = false;
                  } catch (e) {
                    alert('Could not update comment.');
                  }
                });
              });

              // Confirm before delete
              deleteBtn.addEventListener('click', async () => {
                if (confirm('Are you sure you want to delete this comment?')) {
                  try {
                    const delRes = await fetch('/api/medieval/comments/' + comm._id, { method: 'DELETE' });
                    if (!delRes.ok) throw new Error();
                    loadComments();
                  } catch (e) {
                    alert('Could not delete comment.');
                  }
                }
              });

              actions.appendChild(likeBtn);
              actions.appendChild(editBtn);
              actions.appendChild(deleteBtn);

              card.appendChild(header);
              card.appendChild(body);
              card.appendChild(actions);
              commentsList.appendChild(card);
            });
          } catch (e) {
            commentsList.textContent = 'Could not load comments.';
          }
        };

        commentForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          const text = commentInput.value.trim();
          if (name.length < 2 || text.length < 3) return;

          commentStatus.textContent = 'Posting comment…';
          commentStatus.className = 'form-status';

          try {
            const res = await fetch('/api/medieval/comments', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ eventId: event.id, name, text })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to post comment');

            commentStatus.textContent = 'Comment posted successfully.';
            commentStatus.className = 'form-status success';
            nameInput.value = '';
            commentInput.value = '';
            loadComments();
          } catch (err) {
            commentStatus.textContent = err.message;
            commentStatus.className = 'form-status error';
          }
        });

        loadComments();
      }
    }
  } catch (err) {
    showNotFound(err.message || 'Unable to load event details. Please verify the Eventurion server is running.');
  }
})();
