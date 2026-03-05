// 30+ Search engines
const BUILTIN_ENGINES = {
  google: { name: 'Google', url: 'https://google.com/search?q=%s' },
  bing: { name: 'Bing', url: 'https://bing.com/search?q=%s' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
  yahoo: { name: 'Yahoo', url: 'https://search.yahoo.com/search?p=%s' },
  yandex: { name: 'Yandex', url: 'https://yandex.com/search/?text=%s' },
  baidu: { name: 'Baidu', url: 'https://baidu.com/s?wd=%s' },
  brave: { name: 'Brave', url: 'https://search.brave.com/search?q=%s' },
  startpage: { name: 'Startpage', url: 'https://startpage.com/do/search?q=%s' },
  ecosia: { name: 'Ecosia', url: 'https://ecosia.org/search?q=%s' }
};

const SHORTCUTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

let allEngines = {};
let activeEngines = [];
let searchHistory = [];
let searchFrequency = {};
let suggestions = [];
let activeSuggestionIndex = -1;
let debounceTimer = null;
let isLoading = false;

// DOM Elements
const searchInput = document.getElementById('searchInput');
const suggestionsDiv = document.getElementById('suggestions');
const enginesList = document.getElementById('enginesList');
const noEnginesWarning = document.getElementById('noEnginesWarning');
const openSettingsBtn = document.getElementById('openSettings');

// Initialize
async function init() {
  const data = await chrome.storage.local.get([
    'activeEngines', 
    'customEngines', 
    'searchHistory',
    'searchFrequency'
  ]);
  
  allEngines = { ...BUILTIN_ENGINES, ...(data.customEngines || {}) };
  activeEngines = (data.activeEngines || Object.keys(BUILTIN_ENGINES).slice(0, 9)).slice(0, 9);
  searchHistory = data.searchHistory || [];
  searchFrequency = data.searchFrequency || {};
  
  renderEngines();
  setupListeners();
}

// Render engines
function renderEngines() {
  const engineKeys = Object.keys(allEngines);
  const displayEngines = engineKeys.slice(0, 9);
  
  enginesList.innerHTML = displayEngines.map((key, index) => {
    const engine = allEngines[key];
    const isActive = activeEngines.includes(key);
    const shortcut = SHORTCUTS[index] || '';
    
    return `
      <div class="engine-item ${isActive ? 'selected' : ''}" data-engine="${key}">
        <input type="checkbox" class="engine-checkbox" ${isActive ? 'checked' : ''}>
        <span class="engine-name">${engine.name}</span>
        ${shortcut ? `<span class="engine-shortcut">${shortcut}</span>` : ''}
      </div>
    `;
  }).join('');
  
  noEnginesWarning.style.display = activeEngines.length === 0 ? 'block' : 'none';
  
  document.querySelectorAll('.engine-item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.classList.contains('engine-checkbox')) return;
      const checkbox = item.querySelector('.engine-checkbox');
      checkbox.checked = !checkbox.checked;
      toggleEngine(item.dataset.engine, checkbox.checked);
    });
    
    item.querySelector('.engine-checkbox').addEventListener('change', (e) => {
      toggleEngine(item.dataset.engine, e.target.checked);
    });
  });
}

// Toggle engine
async function toggleEngine(engineKey, isActive) {
  if (isActive) {
    if (!activeEngines.includes(engineKey)) {
      activeEngines.push(engineKey);
    }
  } else {
    activeEngines = activeEngines.filter(k => k !== engineKey);
  }
  
  await chrome.storage.local.set({ activeEngines });
  renderEngines();
}

// Fetch suggestions
async function fetchSuggestions(query) {
  if (!query.trim()) {
    suggestions = [];
    renderSuggestions();
    return;
  }
  
  clearTimeout(debounceTimer);
  isLoading = true;
  renderSuggestions();
  
  debounceTimer = setTimeout(async () => {
    try {
      const queryLower = query.toLowerCase();
      const queryNormalized = normalizeText(query);
      
      // Get history matches
      const historyMatches = searchHistory
        .map(h => {
          const hLower = h.toLowerCase();
          const hNormalized = normalizeText(h);
          
          return {
            text: h,
            score: getMatchScore(h, hLower, hNormalized, query, queryLower, queryNormalized),
            source: 'history',
            icon: '🕒',
            timestamp: Date.now(),
            frequency: searchFrequency[h] || 0
          };
        })
        .filter(h => h.score > 0)
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return b.frequency - a.frequency;
        })
        .slice(0, 6);
      
      // Fetch DuckDuckGo
      let ddgSuggestions = [];
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        
        const response = await fetch(
          `https://api.duckduckgo.com/ac/?q=${encodeURIComponent(query)}&format=json`,
          { signal: controller.signal }
        );
        
        clearTimeout(timeoutId);
        const data = await response.json();
        
        ddgSuggestions = data
          .map(item => ({
            text: item.phrase,
            score: 50,
            source: 'duckduckgo',
            icon: '🔍',
            frequency: 0
          }))
          .slice(0, 8);
      } catch (error) {
        console.log('DDG failed, history only');
      }
      
      const combined = [...historyMatches];
      ddgSuggestions.forEach(s => {
        const sNormalized = normalizeText(s.text);
        if (!combined.some(h => normalizeText(h.text) === sNormalized)) {
          combined.push(s);
        }
      });
      
      suggestions = combined.slice(0, 8);
      activeSuggestionIndex = -1;
      isLoading = false;
      renderSuggestions();
      
    } catch (error) {
      console.error('Suggestions error:', error);
      isLoading = false;
      
      const queryNormalized = normalizeText(query);
      suggestions = searchHistory
        .filter(h => normalizeText(h).includes(queryNormalized))
        .slice(0, 8)
        .map(h => ({ 
          text: h, 
          source: 'history', 
          icon: '🕒',
          frequency: searchFrequency[h] || 0 
        }));
      
      renderSuggestions();
    }
  }, 150);
}

function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, '');
}

function getMatchScore(text, textLower, textNormalized, query, queryLower, queryNormalized) {
  if (text === query) return 1000;
  if (textNormalized === queryNormalized) return 900;
  if (textLower === queryLower) return 850;
  if (text.startsWith(query)) return 800;
  if (textLower.startsWith(queryLower)) return 600;
  
  const wordBoundaryRegex = new RegExp(`\\b${escapeRegex(queryLower)}`, 'i');
  if (wordBoundaryRegex.test(textLower)) return 500;
  if (textLower.includes(queryLower)) return 300;
  
  let textIndex = 0;
  let queryIndex = 0;
  let matches = 0;
  
  while (textIndex < textNormalized.length && queryIndex < queryNormalized.length) {
    if (textNormalized[textIndex] === queryNormalized[queryIndex]) {
      matches++;
      queryIndex++;
    }
    textIndex++;
  }
  
  if (matches === queryNormalized.length) {
    return 200 - (textNormalized.length - queryNormalized.length);
  }
  
  return 0;
}

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  
  const exactRegex = new RegExp(`(${escapeRegex(query)})`, 'gi');
  if (exactRegex.test(text)) {
    return escapeHtml(text).replace(exactRegex, '<mark>$1</mark>');
  }
  
  const queryWords = query.split(/\s+/).filter(w => w.length > 0);
  let result = escapeHtml(text);
  
  queryWords.forEach(word => {
    const wordRegex = new RegExp(`(${escapeRegex(word)})`, 'gi');
    result = result.replace(wordRegex, '<mark>$1</mark>');
  });
  
  return result;
}

function renderSuggestions() {
  if (isLoading) {
    suggestionsDiv.classList.add('visible');
    suggestionsDiv.innerHTML = '<div class="suggestions-loading">Loading...</div>';
    return;
  }
  
  if (suggestions.length === 0) {
    if (searchInput.value.trim().length > 0) {
      suggestionsDiv.classList.add('visible');
      suggestionsDiv.innerHTML = `
        <div class="suggestions-empty">
          <div class="suggestions-empty-icon">💡</div>
          Start typing to see suggestions
        </div>
      `;
    } else {
      suggestionsDiv.classList.remove('visible');
      suggestionsDiv.innerHTML = '';
    }
    return;
  }
  
  suggestionsDiv.classList.add('visible');
  const query = searchInput.value.trim();
  
  suggestionsDiv.innerHTML = suggestions.map((s, index) => {
    const isActive = index === activeSuggestionIndex;
    const timeAgo = s.timestamp && s.source === 'history' ? getTimeAgo(s.timestamp) : '';
    const frequencyBadge = s.frequency > 1 ? `<span class="suggestion-frequency">×${s.frequency}</span>` : '';
    
    return `
      <div class="suggestion-item ${isActive ? 'active' : ''}" data-index="${index}">
        <span class="suggestion-icon">${s.icon}</span>
        <div class="suggestion-content">
          <div class="suggestion-text">${highlightMatch(s.text, query)}</div>
          <div class="suggestion-meta">
            <span class="suggestion-source">${s.source}</span>
            ${timeAgo ? `<span class="suggestion-time">${timeAgo}</span>` : ''}
            ${frequencyBadge}
          </div>
        </div>
        ${isActive ? '<span class="suggestion-shortcut">↵</span>' : ''}
      </div>
    `;
  }).join('');
  
  document.querySelectorAll('.suggestion-item').forEach(item => {
    item.addEventListener('click', () => {
      selectSuggestion(parseInt(item.dataset.index));
    });
  });
  
  // Scroll active item into view
  if (activeSuggestionIndex >= 0) {
    const activeItem = suggestionsDiv.querySelector('.suggestion-item.active');
    if (activeItem) {
      activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

function selectSuggestion(index) {
  if (index >= 0 && index < suggestions.length) {
    searchInput.value = suggestions[index].text;
    suggestions = [];
    activeSuggestionIndex = -1;
    renderSuggestions();
    searchInput.focus();
  }
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  
  if (seconds < 60) return 'now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return `${Math.floor(seconds / 604800)}w`;
}

async function performSearch(query = null) {
  const searchQuery = (query || searchInput.value).trim();
  if (!searchQuery) return;
  
  if (activeEngines.length === 0) {
    noEnginesWarning.style.display = 'block';
    return;
  }
  
  searchFrequency[searchQuery] = (searchFrequency[searchQuery] || 0) + 1;
  
  const historyEntry = searchHistory.find(h => h === searchQuery);
  if (historyEntry) {
    searchHistory = [searchQuery, ...searchHistory.filter(h => h !== searchQuery)];
  } else {
    searchHistory.unshift(searchQuery);
  }
  
  searchHistory = searchHistory.slice(0, 100);
  
  await chrome.storage.local.set({ 
    searchHistory,
    searchFrequency 
  });
  
  activeEngines.forEach((key, index) => {
    const engine = allEngines[key];
    if (engine) {
      const url = engine.url.replace('%s', encodeURIComponent(searchQuery));
      chrome.tabs.create({ url, active: index === 0 });
    }
  });
  
  window.close();
}

function setupListeners() {
  searchInput.addEventListener('input', () => {
    fetchSuggestions(searchInput.value);
  });
  
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length > 0) {
        activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, suggestions.length - 1);
        renderSuggestions();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0 && activeSuggestionIndex > -1) {
        activeSuggestionIndex--;
        renderSuggestions();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeSuggestionIndex >= 0 && suggestions[activeSuggestionIndex]) {
        selectSuggestion(activeSuggestionIndex);
      } else {
        performSearch();
      }
    } else if (e.key === 'Escape') {
      if (suggestions.length > 0) {
        suggestions = [];
        activeSuggestionIndex = -1;
        renderSuggestions();
      } else {
        searchInput.value = '';
      }
    }
  });
  
  document.addEventListener('keydown', (e) => {
    const key = e.key;
    
    if (SHORTCUTS.includes(key) && document.activeElement !== searchInput) {
      e.preventDefault();
      const index = SHORTCUTS.indexOf(key);
      toggleEngineByIndex(index);
    }
  });
  
  openSettingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
  
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      suggestions = [];
      activeSuggestionIndex = -1;
      renderSuggestions();
    }
  });
}

function toggleEngineByIndex(index) {
  const engineKeys = Object.keys(allEngines).slice(0, 9);
  if (index < engineKeys.length) {
    const key = engineKeys[index];
    const isActive = activeEngines.includes(key);
    toggleEngine(key, !isActive);
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

init();
