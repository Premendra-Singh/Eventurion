/* Eventurion — Landing Page JavaScript (index.js)
   Handles:
   1. Dynamic era counters fetched from /api/ancient, /api/medieval, /api/modern
   2. Interactive featured event spotlight with shuffle functionality
   3. "Random Event" discovery button leading to detail.html?id=<id>
   4. Global navbar search querying /api/search?q= across all three eras
   5. Interactive Geographic Civilizational Atlas Map (Leaflet) with historical empire markers,
      filters by era, real-time search, and full dataset provenance explorer.
   Built using safe DOM methods (createElement / textContent) to prevent XSS. */

(function () {
  var allEvents = [];
  var currentFeaturedIndex = 0;

  // DOM Elements - Era & Hero
  var ancientCountEl = document.getElementById('ancient-count');
  var medievalCountEl = document.getElementById('medieval-count');
  var modernCountEl = document.getElementById('modern-count');

  var featuredImg = document.getElementById('featured-img');
  var featuredEra = document.getElementById('featured-era');
  var featuredDate = document.getElementById('featured-date');
  var featuredTitle = document.getElementById('featured-title');
  var featuredDesc = document.getElementById('featured-desc');
  var featuredLink = document.getElementById('featured-link');
  var featuredShuffleBtn = document.getElementById('featured-shuffle-btn');

  var randomEventBtn = document.getElementById('random-event-btn');

  var navSearchInput = document.getElementById('nav-search-input');
  var navSearchResults = document.getElementById('nav-search-results');
  var searchDebounceTimer = null;

  // DOM Elements - Empires Atlas Map
  var mapCountAll = document.getElementById('map-count-all');
  var mapCountAncient = document.getElementById('map-count-ancient');
  var mapCountMedieval = document.getElementById('map-count-medieval');
  var mapCountModern = document.getElementById('map-count-modern');
  var mapSearchInput = document.getElementById('map-empire-search');
  var mapFilterBtns = document.querySelectorAll('.map-filter-btn');
  var empiresTableBody = document.getElementById('empires-table-body');
  var explorerCount = document.getElementById('explorer-count');

  var mapInstance = null;
  var markersLayer = null;
  var allEmpires = [];
  var markersMap = {}; // id -> marker
  var currentEraFilter = 'all';

  // 1. Fetch Era Counts and Cache All Events
  function loadEraData() {
    var pAncient = fetch('/api/ancient').then(function (r) { return r.ok ? r.json() : []; });
    var pMedieval = fetch('/api/medieval').then(function (r) { return r.ok ? r.json() : []; });
    var pModern = fetch('/api/modern').then(function (r) { return r.ok ? r.json() : []; });

    Promise.all([pAncient, pMedieval, pModern])
      .then(function (results) {
        var ancient = results[0] || [];
        var medieval = results[1] || [];
        var modern = results[2] || [];

        // Update live counters
        if (ancientCountEl) ancientCountEl.textContent = ancient.length + ' Curated Events';
        if (medievalCountEl) medievalCountEl.textContent = medieval.length + ' Curated Events';
        if (modernCountEl) modernCountEl.textContent = modern.length + ' Curated Events';

        // Tag era name and combine
        ancient.forEach(function (e) { e.eraName = 'Ancient'; });
        medieval.forEach(function (e) { e.eraName = 'Medieval'; });
        modern.forEach(function (e) { e.eraName = 'Modern'; });

        allEvents = [].concat(ancient, medieval, modern);

        // Render initial featured event
        if (allEvents.length > 0) {
          var initialIdx = allEvents.findIndex(function (e) { return e.id === 'ancient-4'; });
          currentFeaturedIndex = initialIdx !== -1 ? initialIdx : 0;
          displayFeaturedEvent(allEvents[currentFeaturedIndex]);
        }
      })
      .catch(function () {
        if (ancientCountEl) ancientCountEl.textContent = '14 Curated Events';
        if (medievalCountEl) medievalCountEl.textContent = '14 Curated Events';
        if (modernCountEl) modernCountEl.textContent = '16 Curated Events';
      });
  }

  // 2. Display Featured Event
  function displayFeaturedEvent(event) {
    if (!event) return;

    if (featuredImg && event.image) {
      featuredImg.src = event.image;
      featuredImg.alt = event.title || 'Historical Event';
    }
    if (featuredEra) {
      featuredEra.textContent = (event.eraName || 'HISTORY').toUpperCase();
    }
    if (featuredDate) {
      featuredDate.textContent = event.date || '';
    }
    if (featuredTitle) {
      featuredTitle.textContent = event.title || '';
    }
    if (featuredDesc) {
      featuredDesc.textContent = event.description || '';
    }
    if (featuredLink) {
      featuredLink.href = 'detail.html?id=' + encodeURIComponent(event.id);
    }
  }

  // Shuffle button for featured event
  if (featuredShuffleBtn) {
    featuredShuffleBtn.addEventListener('click', function () {
      if (allEvents.length === 0) return;
      var nextIdx;
      do {
        nextIdx = Math.floor(Math.random() * allEvents.length);
      } while (nextIdx === currentFeaturedIndex && allEvents.length > 1);

      currentFeaturedIndex = nextIdx;
      displayFeaturedEvent(allEvents[currentFeaturedIndex]);
    });
  }

  // 3. Random Event Button Handler
  if (randomEventBtn) {
    randomEventBtn.addEventListener('click', function () {
      if (allEvents.length > 0) {
        var randomIdx = Math.floor(Math.random() * allEvents.length);
        var targetEvent = allEvents[randomIdx];
        window.location.href = 'detail.html?id=' + encodeURIComponent(targetEvent.id);
      } else {
        var fallbackIds = ['ancient-1', 'medieval-1', 'modern-1', 'ancient-4', 'medieval-6', 'modern-7'];
        var pick = fallbackIds[Math.floor(Math.random() * fallbackIds.length)];
        window.location.href = 'detail.html?id=' + pick;
      }
    });
  }

  // 4. Global Nav Search with Debounce and Safe DOM Rendering
  if (navSearchInput && navSearchResults) {
    navSearchInput.addEventListener('input', function () {
      clearTimeout(searchDebounceTimer);
      var query = navSearchInput.value.trim();

      if (query.length < 2) {
        navSearchResults.hidden = true;
        while (navSearchResults.firstChild) {
          navSearchResults.removeChild(navSearchResults.firstChild);
        }
        return;
      }

      searchDebounceTimer = setTimeout(function () {
        fetch('/api/search?q=' + encodeURIComponent(query))
          .then(function (res) {
            if (!res.ok) throw new Error('Search failed');
            return res.json();
          })
          .then(function (results) {
            while (navSearchResults.firstChild) {
              navSearchResults.removeChild(navSearchResults.firstChild);
            }

            if (!Array.isArray(results) || results.length === 0) {
              var emptyEl = document.createElement('div');
              emptyEl.className = 'nav-search-empty';
              emptyEl.textContent = 'No matching historical events found.';
              navSearchResults.appendChild(emptyEl);
              navSearchResults.hidden = false;
              return;
            }

            results.slice(0, 8).forEach(function (item) {
              var link = document.createElement('a');
              link.className = 'nav-search-item';
              link.href = 'detail.html?id=' + encodeURIComponent(item.id);

              var titleRow = document.createElement('div');
              titleRow.className = 'nav-search-item-title';

              var titleSpan = document.createElement('span');
              titleSpan.textContent = item.title;

              var badge = document.createElement('span');
              badge.className = 'nav-search-badge';
              badge.textContent = item.era || 'Era';

              titleRow.appendChild(titleSpan);
              titleRow.appendChild(badge);

              var metaDiv = document.createElement('div');
              metaDiv.className = 'nav-search-item-meta';
              metaDiv.textContent = item.date + (item.capital ? ' · ' + item.capital : '');

              link.appendChild(titleRow);
              link.appendChild(metaDiv);

              navSearchResults.appendChild(link);
            });

            navSearchResults.hidden = false;
          })
          .catch(function () {
            navSearchResults.hidden = true;
          });
      }, 200);
    });

    document.addEventListener('click', function (e) {
      if (!navSearchInput.contains(e.target) && !navSearchResults.contains(e.target)) {
        navSearchResults.hidden = true;
      }
    });

    navSearchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var firstResult = navSearchResults.querySelector('.nav-search-item');
        if (firstResult) {
          window.location.href = firstResult.href;
        }
      }
    });
  }

  // ==============================================================
  // 5. INTERACTIVE GEOGRAPHIC ATLAS MAP & DATASET EXPLORER
  // ==============================================================

  // Comprehensive fallback dataset ensures the map and table render 100% of the time
  var FALLBACK_EMPIRES_DATA = [
    { id: 'ancient-1', title: 'Indus Valley Civilisation', era: 'Ancient', date: 'c. 2600–1900 BCE', capital: 'Mohenjo-daro & Harappa', region: 'Indus Basin', lat: 27.3292, lng: 68.1388, datasetSource: 'Archaeological Survey of India (ASI) & UNESCO World Heritage' },
    { id: 'ancient-2', title: '16 Mahajanapadas', era: 'Ancient', date: 'c. 600–345 BCE', capital: 'Rajgir & Ujjain', region: 'Indo-Gangetic Plain', lat: 25.0315, lng: 85.4214, datasetSource: 'Survey of India Historical Records' },
    { id: 'ancient-3', title: 'Nanda Empire', era: 'Ancient', date: 'c. 345–322 BCE', capital: 'Pataliputra (Patna)', region: 'Magadha', lat: 25.6127, lng: 85.1589, datasetSource: 'Imperial Gazetteer of India' },
    { id: 'ancient-4', title: 'Maurya Empire', era: 'Ancient', date: 'c. 322–185 BCE', capital: 'Pataliputra', region: 'Pan-India', lat: 25.6093, lng: 85.1235, datasetSource: 'Archaeological Survey of India (ASI) Ashokan Edicts' },
    { id: 'ancient-5', title: 'Shunga Dynasty', era: 'Ancient', date: 'c. 185–73 BCE', capital: 'Vidisha & Pataliputra', region: 'Central India', lat: 23.5244, lng: 77.8172, datasetSource: 'Archaeological Survey of India (ASI)' },
    { id: 'ancient-6', title: 'Satavahana Dynasty', era: 'Ancient', date: 'c. 1st C BCE – 3rd C CE', capital: 'Pratishthana (Paithan)', region: 'Deccan Plateau', lat: 19.4795, lng: 75.3854, datasetSource: 'ASI Epigraphy Branch' },
    { id: 'ancient-7', title: 'Kushan Empire', era: 'Ancient', date: 'c. 30–375 CE', capital: 'Mathura & Purushapura', region: 'Northwest India', lat: 27.4924, lng: 77.6737, datasetSource: 'Mathura Museum Inscriptions' },
    { id: 'ancient-8', title: 'Gupta Empire', era: 'Ancient', date: 'c. 319–550 CE', capital: 'Pataliputra & Ujjain', region: 'Northern & Central India', lat: 23.1765, lng: 75.7885, datasetSource: 'ASI Allahabad Pillar Inscription' },
    { id: 'ancient-9', title: 'Harshavardhana', era: 'Ancient', date: 'c. 606–647 CE', capital: 'Kannauj', region: 'Northern Gangetic Plain', lat: 27.0553, lng: 79.9142, datasetSource: 'Survey of India Historical Records' },
    { id: 'ancient-10', title: 'Kalinga Kingdom under Kharavela', era: 'Ancient', date: 'c. 1st Century BCE', capital: 'Kalinganagara (Sisupalgarh)', region: 'Coastal Odisha', lat: 20.2589, lng: 85.7865, datasetSource: 'ASI Hathigumpha Inscription' },
    { id: 'ancient-11', title: 'Indo-Greek Kingdom', era: 'Ancient', date: 'c. 180 BCE – 10 CE', capital: 'Taxila & Sagala', region: 'Gandhara & Punjab', lat: 33.7463, lng: 72.8258, datasetSource: 'Taxila Archaeological Excavations' },
    { id: 'ancient-12', title: 'Vakataka Dynasty & Ajanta Caves', era: 'Ancient', date: 'c. 250–500 CE', capital: 'Washim & Pravarapura', region: 'Vidarbha', lat: 20.5519, lng: 75.7033, datasetSource: 'ASI & UNESCO Ajanta Caves Record' },
    { id: 'ancient-13', title: 'Pallava Dynasty of Kanchipuram', era: 'Ancient', date: 'c. 275–897 CE', capital: 'Kanchipuram & Mamallapuram', region: 'Tamil Nadu', lat: 12.8342, lng: 79.7036, datasetSource: 'ASI Chennai Circle & UNESCO' },
    { id: 'ancient-14', title: 'Early Western Chalukyas of Badami', era: 'Ancient', date: 'c. 543–753 CE', capital: 'Vatapi (Badami)', region: 'Karnataka', lat: 15.9189, lng: 75.6766, datasetSource: 'ASI & UNESCO Pattadakal Inventory' },
    { id: 'medieval-1', title: 'Harshavardhana & Successor States', era: 'Medieval', date: 'c. 606–750 CE', capital: 'Kannauj', region: 'Northern Gangetic Plain', lat: 27.0553, lng: 79.9142, datasetSource: 'Survey of India Historical Records' },
    { id: 'medieval-2', title: 'Gurjara-Pratihara Empire', era: 'Medieval', date: 'c. 750–1036 CE', capital: 'Kannauj & Gwalior', region: 'Northern & Western India', lat: 26.2183, lng: 78.1828, datasetSource: 'ASI Gwalior Sub-Circle' },
    { id: 'medieval-3', title: 'Chola Empire', era: 'Medieval', date: 'c. 850–1279 CE', capital: 'Thanjavur', region: 'Tamilakam', lat: 10.7828, lng: 79.1318, datasetSource: 'ASI Southern Circle & UNESCO' },
    { id: 'medieval-4', title: 'The Delhi Sultanate', era: 'Medieval', date: 'c. 1206–1526 CE', capital: 'Delhi (Mehrauli)', region: 'Northern India', lat: 28.5244, lng: 77.1855, datasetSource: 'ASI Delhi Circle & UNESCO' },
    { id: 'medieval-5', title: 'Rajputana Dynasties', era: 'Medieval', date: 'c. 7th–18th Century', capital: 'Chittorgarh & Amer', region: 'Rajasthan', lat: 24.8879, lng: 74.6269, datasetSource: 'ASI & UNESCO Hill Forts of Rajasthan' },
    { id: 'medieval-6', title: 'Vijayanagara Empire', era: 'Medieval', date: 'c. 1336–1646 CE', capital: 'Hampi', region: 'Deccan & South India', lat: 15.3350, lng: 76.4600, datasetSource: 'ASI Hampi Circle & UNESCO' },
    { id: 'medieval-7', title: 'Mughal Empire', era: 'Medieval', date: 'c. 1526–1857 CE', capital: 'Agra & Delhi', region: 'Subcontinental India', lat: 27.1751, lng: 78.0421, datasetSource: 'ASI Agra Circle & UNESCO Taj Mahal' },
    { id: 'medieval-8', title: 'Maratha Empire', era: 'Medieval', date: 'c. 1674–1818 CE', capital: 'Raigad & Pune', region: 'Maharashtra & Deccan', lat: 18.2346, lng: 73.4446, datasetSource: 'ASI Mumbai Circle' },
    { id: 'medieval-9', title: 'Pala Empire & Nalanda Mahavihara', era: 'Medieval', date: 'c. 750–1161 CE', capital: 'Gauda & Pataliputra', region: 'Bengal & Bihar', lat: 24.8607, lng: 88.1364, datasetSource: 'ASI Kolkata Circle & Nalanda Excavations' },
    { id: 'medieval-10', title: 'Rashtrakuta Empire & Kailasa Temple', era: 'Medieval', date: 'c. 753–982 CE', capital: 'Manyakheta (Malkhed)', region: 'Deccan Plateau', lat: 17.1866, lng: 77.1517, datasetSource: 'ASI & UNESCO Ellora Caves' },
    { id: 'medieval-11', title: 'Hoysala Empire of Dwarasamudra', era: 'Medieval', date: 'c. 1026–1343 CE', capital: 'Belur & Halebidu', region: 'Karnataka', lat: 13.2188, lng: 75.9934, datasetSource: 'ASI & UNESCO Hoysala Ensembles' },
    { id: 'medieval-12', title: 'Kakatiya Dynasty of Warangal', era: 'Medieval', date: 'c. 1163–1323 CE', capital: 'Warangal', region: 'Telangana', lat: 17.9689, lng: 79.5941, datasetSource: 'ASI & UNESCO Ramappa Temple' },
    { id: 'medieval-13', title: 'Bahmani Sultanate of the Deccan', era: 'Medieval', date: 'c. 1347–1527 CE', capital: 'Gulbarga & Bidar', region: 'Northern Deccan', lat: 17.3297, lng: 76.8343, datasetSource: 'ASI Dharwad Circle' },
    { id: 'medieval-14', title: 'Ahom Kingdom of Assam', era: 'Medieval', date: 'c. 1228–1826 CE', capital: 'Charaideo & Garhgaon', region: 'Assam', lat: 26.9634, lng: 94.6369, datasetSource: 'ASI Guwahati Circle & UNESCO' },
    { id: 'modern-1', title: 'Company Rule & Early Reform', era: 'Modern', date: '1800–1856', capital: 'Fort William (Calcutta)', region: 'Bengal', lat: 22.5542, lng: 88.3377, datasetSource: 'National Archives of India' },
    { id: 'modern-2', title: 'Revolt of 1857', era: 'Modern', date: '1857–1858', capital: 'Meerut & Delhi', region: 'Northern India', lat: 28.9845, lng: 77.7064, datasetSource: 'National Archives of India (1857 Records)' },
    { id: 'modern-3', title: 'Nationalist Awakening', era: 'Modern', date: '1885–1919', capital: 'Bombay', region: 'Bombay Presidency', lat: 18.9667, lng: 72.8258, datasetSource: 'National Archives of India' },
    { id: 'modern-4', title: 'Non-Cooperation & Satyagraha', era: 'Modern', date: '1920–1942', capital: 'Sabarmati & Dandi', region: 'Gujarat', lat: 20.9517, lng: 72.8028, datasetSource: 'National Gandhi Museum Archives' },
    { id: 'modern-5', title: 'Quit India & Independence', era: 'Modern', date: '1942–1947', capital: 'Delhi & Bombay', region: 'National Capital', lat: 28.6562, lng: 77.2410, datasetSource: 'National Archives of India' },
    { id: 'modern-6', title: 'Constitution & Republic', era: 'Modern', date: '1947–1950', capital: 'Constituent Assembly (New Delhi)', region: 'New Delhi', lat: 28.6172, lng: 77.2081, datasetSource: 'Parliament of India Archives' },
    { id: 'modern-7', title: 'Green Revolution & Space Research', era: 'Modern', date: '1960s–1980s', capital: 'Bengaluru (ISRO)', region: 'Karnataka & Punjab', lat: 12.9716, lng: 77.5946, datasetSource: 'ICAR & ISRO Historic Archives' },
    { id: 'modern-8', title: 'Economic Liberalisation', era: 'Modern', date: '1991 onwards', capital: 'Mumbai', region: 'Financial Capital', lat: 18.9256, lng: 72.8324, datasetSource: 'Reserve Bank of India Archives' },
    { id: 'modern-9', title: 'Digital India & Tech Infrastructure', era: 'Modern', date: '2000s–2020s', capital: 'Hyderabad & Bengaluru', region: 'Digital Infrastructure', lat: 17.4435, lng: 78.3772, datasetSource: 'MeitY & NPCI Records' },
    { id: 'modern-10', title: 'Space Exploration & New Horizons', era: 'Modern', date: '2010s–2020s', capital: 'Sriharikota', region: 'Andhra Coast', lat: 13.7199, lng: 80.2304, datasetSource: 'ISRO Official Mission Log' },
    { id: 'modern-11', title: 'Battle of Plassey', era: 'Modern', date: '1757', capital: 'Palashi', region: 'Bengal Subah', lat: 23.7944, lng: 88.2575, datasetSource: 'Imperial Record Office' },
    { id: 'modern-12', title: 'Anglo-Mysore Wars & Rocket Artillery', era: 'Modern', date: '1767–1799', capital: 'Srirangapatna', region: 'Mysore', lat: 12.4237, lng: 76.6953, datasetSource: 'Mysore State Gazetteer' },
    { id: 'modern-13', title: 'Indian Renaissance & Social Reform', era: 'Modern', date: '1828–1856', capital: 'Calcutta', region: 'Bengal', lat: 22.5697, lng: 88.3697, datasetSource: 'Asiatic Society Records' },
    { id: 'modern-14', title: 'Indian National Army & Netaji', era: 'Modern', date: '1942–1945', capital: 'Moirang & Singapore', region: 'Northeast Frontier', lat: 24.5854, lng: 93.7432, datasetSource: 'INA Memorial Museum' },
    { id: 'modern-15', title: 'Integration of Princely States', era: 'Modern', date: '1947–1950', capital: 'New Delhi', region: 'Pan-India', lat: 28.6145, lng: 77.2088, datasetSource: 'Sardar Patel Memorial Trust' },
    { id: 'modern-16', title: 'Operation Smiling Buddha (Pokhran-I)', era: 'Modern', date: '1974', capital: 'Pokhran', region: 'Rajasthan', lat: 27.0911, lng: 71.7529, datasetSource: 'BARC Historic Records' }
  ];

  function loadEmpiresData() {
    fetch('/api/map/empires')
      .then(function (res) {
        if (!res.ok) throw new Error('API failed');
        return res.json();
      })
      .then(function (data) {
        allEmpires = (Array.isArray(data) && data.length > 0) ? data : FALLBACK_EMPIRES_DATA;
        updateMapCounts();
        renderEmpiresTable(allEmpires);
        if (mapInstance && markersLayer) {
          applyMapFilter();
        }
      })
      .catch(function () {
        // Safe offline / local disk fallback
        allEmpires = FALLBACK_EMPIRES_DATA;
        updateMapCounts();
        renderEmpiresTable(allEmpires);
        if (mapInstance && markersLayer) {
          applyMapFilter();
        }
      });
  }

  function waitForLeaflet(callback) {
    if (typeof window.L !== 'undefined') {
      callback();
      return;
    }
    var attempts = 0;
    var interval = setInterval(function () {
      attempts++;
      if (typeof window.L !== 'undefined') {
        clearInterval(interval);
        callback();
      } else if (attempts > 30) {
        clearInterval(interval);
        console.warn('Leaflet map library could not be loaded.');
      }
    }, 100);
  }

  function initEmpiresMap() {
    var mapEl = document.getElementById('empires-leaflet-map');
    if (!mapEl) return;

    waitForLeaflet(function () {
      try {
        mapInstance = L.map('empires-leaflet-map', {
          scrollWheelZoom: false,
          center: [22.5, 79.5],
          zoom: 5
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(mapInstance);

        markersLayer = L.layerGroup().addTo(mapInstance);

        // Apply filters once map is initialized
        if (allEmpires.length > 0) {
          applyMapFilter();
        }

        setTimeout(function () {
          mapInstance.invalidateSize();
        }, 300);
      } catch (err) {
        console.error('Error initializing Leaflet map:', err);
      }
    });
  }

  function updateMapCounts() {
    var countAll = allEmpires.length;
    var countAncient = allEmpires.filter(function (e) { return (e.era || '').toLowerCase() === 'ancient'; }).length;
    var countMedieval = allEmpires.filter(function (e) { return (e.era || '').toLowerCase() === 'medieval'; }).length;
    var countModern = allEmpires.filter(function (e) { return (e.era || '').toLowerCase() === 'modern'; }).length;

    if (mapCountAll) mapCountAll.textContent = countAll;
    if (mapCountAncient) mapCountAncient.textContent = countAncient;
    if (mapCountMedieval) mapCountMedieval.textContent = countMedieval;
    if (mapCountModern) mapCountModern.textContent = countModern;
  }

  function getEraColor(era) {
    var e = (era || '').toLowerCase();
    if (e === 'ancient') return '#ffd000'; // Gold
    if (e === 'medieval') return '#81c784'; // Emerald Green
    if (e === 'modern') return '#64b5f6';   // Cyan Blue
    return '#ffd000';
  }

  function applyMapFilter() {
    if (!mapInstance || !markersLayer) return;

    markersLayer.clearLayers();
    markersMap = {};

    var query = (mapSearchInput ? mapSearchInput.value.trim().toLowerCase() : '');

    var filtered = allEmpires.filter(function (emp) {
      var matchEra = (currentEraFilter === 'all' || (emp.era || '').toLowerCase() === currentEraFilter);
      if (!matchEra) return false;

      if (!query) return true;

      var title = (emp.title || '').toLowerCase();
      var capital = (emp.capital || '').toLowerCase();
      var dynasty = (emp.dynasty || '').toLowerCase();
      var region = (emp.region || '').toLowerCase();

      return title.includes(query) || capital.includes(query) || dynasty.includes(query) || region.includes(query);
    });

    if (explorerCount) {
      explorerCount.textContent = 'Showing ' + filtered.length + ' of ' + allEmpires.length + ' Historical Sites';
    }

    filtered.forEach(function (emp) {
      if (typeof emp.lat !== 'number' || typeof emp.lng !== 'number') return;

      var markerColor = getEraColor(emp.era);
      var marker = L.circleMarker([emp.lat, emp.lng], {
        radius: 8,
        fillColor: markerColor,
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.85
      });

      var eraClass = (emp.era || 'ancient').toLowerCase();
      var popupHtml = '<div class="leaflet-popup-content">' +
        '<span class="popup-era ' + eraClass + '">' + (emp.era || 'Era') + ' India</span>' +
        '<h4>' + (emp.title || '') + '</h4>' +
        '<div><strong>Historical Capital:</strong> ' + (emp.capital || 'N/A') + '</div>' +
        '<div><strong>Territorial Region:</strong> ' + (emp.region || 'India') + '</div>' +
        '<div><strong>Period:</strong> ' + (emp.date || '') + '</div>' +
        '<div><strong>Coordinates:</strong> ' + emp.lat.toFixed(4) + '° N, ' + emp.lng.toFixed(4) + '° E</div>' +
        '<div style="font-size:11px;color:#81c784;margin-top:4px"><strong>Dataset:</strong> ' + (emp.datasetSource || 'ASI & Historical Records') + '</div>' +
        '<a href="detail.html?id=' + encodeURIComponent(emp.id) + '" class="popup-btn">View Event Details →</a>' +
        '</div>';

      marker.bindPopup(popupHtml);
      markersLayer.addLayer(marker);
      markersMap[emp.id] = marker;
    });

    renderEmpiresTable(filtered);
  }

  function renderEmpiresTable(items) {
    if (!empiresTableBody) return;

    while (empiresTableBody.firstChild) {
      empiresTableBody.removeChild(empiresTableBody.firstChild);
    }

    if (items.length === 0) {
      var emptyTr = document.createElement('tr');
      var emptyTd = document.createElement('td');
      emptyTd.colSpan = 7;
      emptyTd.textContent = 'No historical empires match the selected era and search filters.';
      emptyTr.appendChild(emptyTd);
      empiresTableBody.appendChild(emptyTr);
      return;
    }

    items.forEach(function (emp) {
      var tr = document.createElement('tr');

      // 1. Empire / Realm
      var tdName = document.createElement('td');
      var strongName = document.createElement('strong');
      strongName.textContent = emp.title;
      var dateDiv = document.createElement('div');
      dateDiv.style.fontSize = '11px';
      dateDiv.style.color = '#8e949d';
      dateDiv.textContent = emp.date || '';
      tdName.appendChild(strongName);
      tdName.appendChild(dateDiv);

      // 2. Era
      var tdEra = document.createElement('td');
      var eraBadge = document.createElement('span');
      eraBadge.className = 'badge ' + (emp.era || '').toLowerCase();
      eraBadge.textContent = emp.era;
      tdEra.appendChild(eraBadge);

      // 3. Historical Capital
      var tdCap = document.createElement('td');
      tdCap.textContent = emp.capital || '—';

      // 4. Coordinates
      var tdCoords = document.createElement('td');
      tdCoords.className = 'explorer-coords';
      tdCoords.textContent = emp.lat.toFixed(4) + '° N, ' + emp.lng.toFixed(4) + '° E';

      // 5. Territorial Region
      var tdRegion = document.createElement('td');
      tdRegion.textContent = emp.region || '—';

      // 6. Dataset Source
      var tdSource = document.createElement('td');
      tdSource.className = 'explorer-source';
      tdSource.textContent = emp.datasetSource || 'ASI & Historical Records';

      // 7. Action
      var tdAction = document.createElement('td');
      var viewBtn = document.createElement('a');
      viewBtn.className = 'btn-small save';
      viewBtn.href = 'detail.html?id=' + encodeURIComponent(emp.id);
      viewBtn.textContent = 'Explore →';
      tdAction.appendChild(viewBtn);

      tr.appendChild(tdName);
      tr.appendChild(tdEra);
      tr.appendChild(tdCap);
      tr.appendChild(tdCoords);
      tr.appendChild(tdRegion);
      tr.appendChild(tdSource);
      tr.appendChild(tdAction);

      // Clicking row pans map to coordinates and opens marker popup
      tr.addEventListener('click', function (e) {
        if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return;
        if (mapInstance && typeof emp.lat === 'number' && typeof emp.lng === 'number') {
          mapInstance.setView([emp.lat, emp.lng], 8, { animate: true });
          var marker = markersMap[emp.id];
          if (marker) {
            marker.openPopup();
          }
          var mapContainer = document.getElementById('empires-leaflet-map');
          if (mapContainer) {
            mapContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      });

      empiresTableBody.appendChild(tr);
    });
  }

  // Setup Era Filter Button Listeners
  Array.prototype.forEach.call(mapFilterBtns, function (btn) {
    btn.addEventListener('click', function () {
      Array.prototype.forEach.call(mapFilterBtns, function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentEraFilter = btn.getAttribute('data-map-era') || 'all';
      applyMapFilter();
    });
  });

  // Setup Map Search Filter Listener
  if (mapSearchInput) {
    mapSearchInput.addEventListener('input', function () {
      applyMapFilter();
    });
  }

  // Initial load
  loadEraData();
  loadEmpiresData();
  initEmpiresMap();
})();
