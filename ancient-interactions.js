/*
  Eventurion — Ancient India page interactions
  This file belongs only to ancient.html.
  Features: dynamic card search, result count, no-results message,
  detail-link generation, and card selection using DOM events.
*/
(function () {
  var cardsContainer = document.querySelector('.cards');
  if (!cardsContainer) return;

  var cards = Array.prototype.slice.call(
    cardsContainer.querySelectorAll('.card')
  );
  if (cards.length === 0) return;

  // Build the search controls dynamically with DOM methods.
  var toolbar = document.createElement('div');
  toolbar.className = 'dom-card-tools';

  var searchLabel = document.createElement('label');
  searchLabel.textContent = 'Find a civilization or event';
  searchLabel.setAttribute('for', 'ancient-card-search');

  var searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.id = 'ancient-card-search';
  searchInput.placeholder = 'Search historical cards...';
  searchInput.setAttribute('aria-label', 'Search historical cards');

  var resultCount = document.createElement('span');
  resultCount.className = 'dom-result-count';

  toolbar.appendChild(searchLabel);
  toolbar.appendChild(searchInput);
  toolbar.appendChild(resultCount);
  cardsContainer.parentNode.insertBefore(toolbar, cardsContainer);

  // Generate detail-page URLs pointing to detail.html?id=ancient-N
  cards.forEach(function (card, index) {
    var link = card.querySelector('a');
    if (link) {
      var eventId = 'ancient-' + (index + 1);
      link.setAttribute('href', 'detail.html?id=' + encodeURIComponent(eventId));
    }
  });

  // Fetch Wikipedia summary on each card and show extract with 'Read more' link
  cards.forEach(function (card) {
    var wikiTitle = card.getAttribute('data-wiki');
    var contentBox = card.querySelector('.card-content');
    if (!wikiTitle || !contentBox) return;

    var wikiBox = document.createElement('div');
    wikiBox.className = 'card-wiki-box';

    var wikiHeading = document.createElement('strong');
    wikiHeading.className = 'card-wiki-heading';
    wikiHeading.textContent = 'Encyclopedic Summary (Wikipedia):';

    var wikiExtract = document.createElement('p');
    wikiExtract.className = 'card-wiki-extract';
    wikiExtract.textContent = 'Loading summary from Wikipedia…';

    var wikiLink = document.createElement('a');
    wikiLink.className = 'card-wiki-link';
    wikiLink.target = '_blank';
    wikiLink.rel = 'noopener';
    wikiLink.textContent = 'Read more on Wikipedia →';
    wikiLink.style.display = 'none';

    wikiBox.appendChild(wikiHeading);
    wikiBox.appendChild(wikiExtract);
    wikiBox.appendChild(wikiLink);
    contentBox.appendChild(wikiBox);

    fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(wikiTitle))
      .then(function (res) {
        if (!res.ok) throw new Error('Summary unavailable');
        return res.json();
      })
      .then(function (data) {
        if (data.extract) {
          wikiExtract.textContent = data.extract;
          if (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) {
            wikiLink.href = data.content_urls.desktop.page;
            wikiLink.style.display = 'inline-block';
          }
        } else {
          wikiBox.remove();
        }
      })
      .catch(function () {
        wikiExtract.textContent = 'Encyclopedic summary temporarily unavailable.';
      });
  });

  var emptyMessage = null;
  function filterCards() {
    var term = searchInput.value.trim().toLowerCase();
    var visible = 0;

    cards.forEach(function (card) {
      var matches = card.textContent.toLowerCase().indexOf(term) !== -1;
      card.hidden = !matches;
      if (matches) visible++;
    });

    resultCount.textContent = visible + ' historical ' +
      (visible === 1 ? 'entry' : 'entries');

    if (visible === 0 && !emptyMessage) {
      emptyMessage = document.createElement('p');
      emptyMessage.className = 'search-empty';
      emptyMessage.textContent = 'No historical entries match your search. Try another keyword.';
      cardsContainer.appendChild(emptyMessage);
    } else if (visible > 0 && emptyMessage) {
      emptyMessage.remove();
      emptyMessage = null;
    }
  }

  searchInput.addEventListener('input', filterCards);
  filterCards();

  // Event delegation: handle card selection from the parent container.
  cardsContainer.addEventListener('click', function (event) {
    if (event.target.closest('a')) return;
    var clickedCard = event.target.closest('.card');
    if (clickedCard && !clickedCard.hidden) {
      clickedCard.classList.toggle('card-selected');
    }
  });
})();
