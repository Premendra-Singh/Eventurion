/**
 * Eventurion — Modern India Historical Demographic Trends
 * Fetches World Bank indicators for India:
 * - SP.POP.TOTL: Total Population
 * - SE.ADT.LITR.ZS: Adult Literacy Rate (% of people ages 15+)
 * Renders an interactive Chart.js line chart with dual axes.
 * Highlights the active timeline year dynamically when the user scrubs or scrolls.
 */
(() => {
  const chartCanvas = document.getElementById('modern-stats-chart');
  const statusEl = document.getElementById('stats-status');
  const activeYearBadge = document.getElementById('stats-active-year-badge');
  const tlYearEl = document.getElementById('tl-year');

  if (!chartCanvas) return;

  // Helper to fetch indicator with automatic fallback to Express proxy if CORS/network blocks
  const fetchIndicator = async (code, proxyPath) => {
    try {
      const directUrl = `https://api.worldbank.org/v2/country/IND/indicator/${code}?format=json&per_page=70`;
      const res = await fetch(directUrl);
      if (!res.ok) throw new Error('Direct fetch failed');
      return await res.json();
    } catch (err) {
      // Fallback through Express proxy route
      const proxyRes = await fetch(proxyPath);
      return await proxyRes.json();
    }
  };

  let statsChart = null;
  let allYears = [];

  const initStats = async () => {
    try {
      if (statusEl) {
        statusEl.textContent = 'Fetching demographic indicators from World Bank API…';
        statusEl.hidden = false;
      }

      const [popDataRaw, litDataRaw] = await Promise.all([
        fetchIndicator('SP.POP.TOTL', '/api/modern/stats/population'),
        fetchIndicator('SE.ADT.LITR.ZS', '/api/modern/stats/literacy')
      ]);

      const popEntries = (popDataRaw && popDataRaw[1]) || [];
      const litEntries = (litDataRaw && litDataRaw[1]) || [];

      // Map: Year -> Population (in millions, rounded to 1 decimal place)
      const popMap = new Map();
      popEntries.forEach((item) => {
        if (item.value !== null && item.date) {
          const yr = parseInt(item.date, 10);
          popMap.set(yr, parseFloat((item.value / 1e6).toFixed(1)));
        }
      });

      // Map: Year -> Literacy Rate (%)
      const litMap = new Map();
      litEntries.forEach((item) => {
        if (item.value !== null && item.date) {
          const yr = parseInt(item.date, 10);
          litMap.set(yr, parseFloat(item.value.toFixed(1)));
        }
      });

      // Generate unified sorted array of years
      const yearSet = new Set([...popMap.keys(), ...litMap.keys()]);
      allYears = Array.from(yearSet).sort((a, b) => a - b);

      if (allYears.length === 0) {
        if (statusEl) statusEl.textContent = 'World Bank demographic data could not be parsed.';
        return;
      }

      if (statusEl) statusEl.hidden = true;

      const popValues = allYears.map((y) => (popMap.has(y) ? popMap.get(y) : null));
      const litValues = allYears.map((y) => (litMap.has(y) ? litMap.get(y) : null));

      if (typeof Chart === 'undefined') {
        if (statusEl) {
          statusEl.textContent = 'Chart library loading…';
          statusEl.hidden = false;
        }
        return;
      }

      const ctx = chartCanvas.getContext('2d');
      statsChart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: allYears,
          datasets: [
            {
              label: 'Total Population (Millions)',
              data: popValues,
              borderColor: '#ffd000',
              backgroundColor: 'rgba(255, 208, 0, 0.15)',
              tension: 0.3,
              yAxisID: 'yPop',
              pointRadius: 3,
              pointHoverRadius: 6,
              pointBackgroundColor: '#ffd000',
              fill: true
            },
            {
              label: 'Adult Literacy Rate (% of population 15+)',
              data: litValues,
              borderColor: '#00b4d8',
              backgroundColor: 'rgba(0, 180, 216, 0.15)',
              tension: 0.3,
              yAxisID: 'yLit',
              pointRadius: 4,
              pointHoverRadius: 7,
              pointBackgroundColor: '#00b4d8',
              spanGaps: true
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false
          },
          plugins: {
            legend: {
              labels: {
                color: '#f5f5f5',
                font: { family: 'Inter', size: 12 }
              }
            },
            tooltip: {
              backgroundColor: 'rgba(8, 11, 14, 0.9)',
              titleColor: '#ffd000',
              bodyColor: '#f5f5f5',
              borderColor: '#ffd000',
              borderWidth: 1
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(255, 255, 255, 0.08)' },
              ticks: { color: '#c9c6c2', maxTicksLimit: 14 }
            },
            yPop: {
              type: 'linear',
              position: 'left',
              title: { display: true, text: 'Population (Millions)', color: '#ffd000' },
              grid: { color: 'rgba(255, 255, 255, 0.08)' },
              ticks: { color: '#ffd000' }
            },
            yLit: {
              type: 'linear',
              position: 'right',
              title: { display: true, text: 'Literacy Rate (%)', color: '#00b4d8' },
              grid: { drawOnChartArea: false },
              ticks: { color: '#00b4d8', min: 0, max: 100 }
            }
          }
        }
      });

      // Highlight the active timeline year on the chart
      const highlightYear = (currentYear) => {
        if (!statsChart || allYears.length === 0) return;

        if (activeYearBadge) {
          while (activeYearBadge.firstChild) {
            activeYearBadge.removeChild(activeYearBadge.firstChild);
          }
          activeYearBadge.appendChild(document.createTextNode('Active Timeline Year: '));
          const badgeYear = document.createElement('span');
          badgeYear.textContent = String(currentYear);
          activeYearBadge.appendChild(badgeYear);
        }

        // Find index of closest recorded year in the chart
        let closestIdx = 0;
        let smallestDiff = Infinity;
        allYears.forEach((y, idx) => {
          const diff = Math.abs(y - currentYear);
          if (diff < smallestDiff) {
            smallestDiff = diff;
            closestIdx = idx;
          }
        });

        // Highlight matching data point
        statsChart.data.datasets.forEach((ds) => {
          ds.pointRadius = allYears.map((_, i) => (i === closestIdx ? 8 : (ds.yAxisID === 'yPop' ? 2 : 3)));
        });
        statsChart.update('none');
      };

      // Watch for changes to the active timeline year
      if (tlYearEl) {
        const observer = new MutationObserver(() => {
          const parsed = parseInt(tlYearEl.textContent, 10);
          if (!isNaN(parsed)) highlightYear(parsed);
        });
        observer.observe(tlYearEl, { childList: true, characterData: true, subtree: true });

        const initialYear = parseInt(tlYearEl.textContent, 10) || 1818;
        highlightYear(initialYear);
      }
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = 'Demographic data temporarily offline. Charts will reload when connected.';
        statusEl.hidden = false;
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStats);
  } else {
    initStats();
  }
})();
