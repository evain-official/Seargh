// Import engines from popup
const BUILTIN_ENGINES = {
  google: { name: 'Google', url: 'https://google.com/search?q=%s' },
  bing: { name: 'Bing', url: 'https://bing.com/search?q=%s' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
  yahoo: { name: 'Yahoo', url: 'https://search.yahoo.com/search?p=%s' },
  yandex: { name: 'Yandex', url: 'https://yandex.com/search/?text=%s' },
  baidu: { name: 'Baidu', url: 'https://baidu.com/s?wd=%s' },
  brave: { name: 'Brave', url: 'https://search.brave.com/search?q=%s' },
  startpage: { name: 'Startpage', url: 'https://startpage.com/do/search?q=%s' },
  ecosia: { name: 'Ecosia', url: 'https://ecosia.org/search?q=%s' },
  qwant: { name: 'Qwant', url: 'https://qwant.com/?q=%s' },
  youtube: { name: 'YouTube', url: 'https://youtube.com/results?search_query=%s' },
  github: { name: 'GitHub', url: 'https://github.com/search?q=%s' },
  stackoverflow: { name: 'Stack Overflow', url: 'https://stackoverflow.com/search?q=%s' },
  reddit: { name: 'Reddit', url: 'https://reddit.com/search?q=%s' },
  twitter: { name: 'Twitter/X', url: 'https://twitter.com/search?q=%s' },
  wikipedia: { name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search=%s' },
  amazon: { name: 'Amazon', url: 'https://amazon.com/s?k=%s' },
  ebay: { name: 'eBay', url: 'https://ebay.com/sch/i.html?_nkw=%s' },
  imdb: { name: 'IMDb', url: 'https://imdb.com/find?q=%s' },
  wolfram: { name: 'Wolfram Alpha', url: 'https://wolframalpha.com/input?i=%s' },
  maps: { name: 'Google Maps', url: 'https://google.com/maps/search/%s' },
  images: { name: 'Google Images', url: 'https://google.com/search?tbm=isch&q=%s' },
  news: { name: 'Google News', url: 'https://news.google.com/search?q=%s' },
  scholar: { name: 'Google Scholar', url: 'https://scholar.google.com/scholar?q=%s' },
  perplexity: { name: 'Perplexity', url: 'https://perplexity.ai/search?q=%s' },
  phind: { name: 'Phind', url: 'https://phind.com/search?q=%s' },
  quora: { name: 'Quora', url: 'https://quora.com/search?q=%s' },
  medium: { name: 'Medium', url: 'https://medium.com/search?q=%s' },
  linkedin: { name: 'LinkedIn', url: 'https://linkedin.com/search/results/all/?keywords=%s' },
  pinterest: { name: 'Pinterest', url: 'https://pinterest.com/search/pins/?q=%s' }
};

const SHORTCUTS = {
  first10: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  next6: ['q', 'w', 'e', 'r', 't', 'y']
};

let allEngines = {};
let activeEngines = [];
let customEngines = {};
let searchHistory = [];

// Initialize
async function init() {
  await loadData();
  setupNavigation();
  setupEventListeners();
  renderAllSections();
}

// Load data
async function loadData() {
  const data = await chrome.storage.local.get(['activeEngines', 'customEngines', 'searchHistory']);
  
  customEngines = data.customEngines || {};
  allEngines = { ...BUILTIN_ENGINES, ...customEngines };
  activeEngines = (data.activeEngines || Object.keys(BUILTIN_ENGINES).slice(0, 16)).slice(0, 16);
  searchHistory = data.searchHistory || [];
}

// Setup navigation
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const sections = document.querySelectorAll('.section');
  
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const sectionId = item.dataset.section;
      
      navItems.forEach(n => n.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      
      item.classList.add('active');
      document.getElementById(`${sectionId}-section`).classList.add('active');
    });
  });
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById('selectAllBtn').addEventListener('click', selectAllEngines);
  document.getElementById('deselectAllBtn').addEventListener('click', deselectAllEngines);
  document.getElementById('resetEnginesBtn').addEventListener('click', resetEngines);
  document.getElementById('addCustomBtn').addEventListener('click', addCustomEngine);
  document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);
  document.getElementById('exportSettingsBtn').addEventListener('click', exportSettings);
  document.getElementById('importSettingsBtn').addEventListener('click', importSettings);
  document.getElementById('resetAllBtn').addEventListener('click', resetAll);
}

// Render all sections
function renderAllSections() {
  renderEnginesSection();
  renderCustomSection();
  renderHistorySection();
  renderShortcutsSection();
}

// Render engines section
function renderEnginesSection() {
  const grid = document.getElementById('enginesGrid');
  const engineKeys = Object.keys(allEngines);
  
  grid.innerHTML = engineKeys.map((key, index) => {
    const engine = allEngines[key];
    const isActive = activeEngines.includes(key);
    const isDisabled = !isActive && activeEngines.length >= 16;
    const shortcut = index < 10 ? SHORTCUTS.first10[index] : 
                     index < 16 ? SHORTCUTS.next6[index - 10] : '';
    
    return `
      <div class="engine-card ${isActive ? 'active' : ''} ${isDisabled ? 'disabled' : ''}" data-engine="${key}">
        <div class="engine-header">
          <span class="engine-name">${engine.name}</span>
          <input type="checkbox" class="engine-check" ${isActive ? 'checked' : ''} ${isDisabled ? 'disabled' : ''}>
        </div>
        ${shortcut ? `<div style="font-size:11px;color:#8b949e;margin-top:4px;">Shortcut: ${shortcut.toUpperCase()}</div>` : ''}
        <div class="engine-url">${engine.url}</div>
      </div>
    `;
  }).join('');
  
  // Update stats
  document.getElementById('activeCount').textContent = activeEngines.length;
  document.getElementById('availableCount').textContent = engineKeys.length;
  
  // Add click listeners
  document.querySelectorAll('.engine-card').forEach(card => {
    const checkbox = card.querySelector('.engine-check');
    
    card.addEventListener('click', (e) => {
      if (e.target === checkbox || card.classList.contains('disabled')) return;
      checkbox.checked = !checkbox.checked;
      toggleEngine(card.dataset.engine, checkbox.checked);
    });
    
    checkbox.addEventListener('change', (e) => {
      toggleEngine(card.dataset.engine, e.target.checked);
    });
  });
}

// Toggle engine
async function toggleEngine(key, isActive) {
  if (isActive) {
    if (activeEngines.length < 16 && !activeEngines.includes(key)) {
      activeEngines.push(key);
    }
  } else {
    activeEngines = activeEngines.filter(k => k !== key);
  }
  
  await chrome.storage.local.set({ activeEngines });
  renderEnginesSection();
  showToast(`Engine ${isActive ? 'activated' : 'deactivated'}`);
}

// Select all engines
async function selectAllEngines() {
  const engineKeys = Object.keys(allEngines).slice(0, 16);
  activeEngines = engineKeys;
  await chrome.storage.local.set({ activeEngines });
  renderEnginesSection();
  showToast('Selected first 16 engines');
}

// Deselect all engines
async function deselectAllEngines() {
  activeEngines = [];
  await chrome.storage.local.set({ activeEngines });
  renderEnginesSection();
  showToast('All engines deselected');
}

// Reset engines
async function resetEngines() {
  if (!confirm('Reset to default engines?')) return;
  activeEngines = Object.keys(BUILTIN_ENGINES).slice(0, 16);
  await chrome.storage.local.set({ activeEngines });
  renderEnginesSection();
  showToast('Engines reset to default');
}

// Render custom section
function renderCustomSection() {
  const list = document.getElementById('customEnginesList');
  const customKeys = Object.keys(customEngines);
  
  if (customKeys.length === 0) {
    list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔧</div><div class="empty-state-text">No custom engines yet. Add one above!</div></div>';
    return;
  }
  
  list.innerHTML = customKeys.map(key => {
    const engine = customEngines[key];
    return `
      <div class="custom-item">
        <div class="custom-info">
          <div class="custom-name">${engine.name}</div>
          <div class="custom-url">${engine.url}</div>
        </div>
        <button class="delete-btn" data-key="${key}">Delete</button>
      </div>
    `;
  }).join('');
  
  // Add delete listeners
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteCustomEngine(btn.dataset.key));
  });
}

// Add custom engine
async function addCustomEngine() {
  const name = document.getElementById('customName').value.trim();
  const url = document.getElementById('customUrl').value.trim();
  
  if (!name || !url) {
    showToast('Please fill in both fields', 'error');
    return;
  }
  
  if (!url.includes('%s')) {
    showToast('URL must contain %s placeholder', 'error');
    return;
  }
  
  const key = name.toLowerCase().replace(/\s+/g, '-');
  customEngines[key] = { name, url };
  
  await chrome.storage.local.set({ customEngines });
  
  allEngines = { ...BUILTIN_ENGINES, ...customEngines };
  
  document.getElementById('customName').value = '';
  document.getElementById('customUrl').value = '';
  
  renderCustomSection();
  renderEnginesSection();
  showToast('Custom engine added!');
}

// Delete custom engine
async function deleteCustomEngine(key) {
  if (!confirm(`Delete "${customEngines[key].name}"?`)) return;
  
  delete customEngines[key];
  activeEngines = activeEngines.filter(k => k !== key);
  
  await chrome.storage.local.set({ customEngines, activeEngines });
  
  allEngines = { ...BUILTIN_ENGINES, ...customEngines };
  
  renderCustomSection();
  renderEnginesSection();
  showToast('Custom engine deleted');
}

// Render history section
function renderHistorySection() {
  const list = document.getElementById('historyList');
  const count = document.getElementById('historyCount');
  const size = document.getElementById('historySize');
  
  count.textContent = searchHistory.length;
  size.textContent = ((JSON.stringify(searchHistory).length / 1024).toFixed(2)) + ' KB';
  
  if (searchHistory.length === 0) {
    list.innerHTML = '<div class="history-empty">No search history yet. Start searching!</div>';
    return;
  }
  
  list.innerHTML = searchHistory.slice(0, 50).map(query => 
    `<div class="history-item">${escapeHtml(query)}</div>`
  ).join('');
}

// Clear history
async function clearHistory() {
  if (!confirm('Clear all search history?')) return;
  
  searchHistory = [];
  await chrome.storage.local.set({ searchHistory });
  renderHistorySection();
  showToast('History cleared');
}

// Render shortcuts section
function renderShortcutsSection() {
  const map = document.getElementById('shortcutsMap');
  const engineKeys = Object.keys(allEngines).slice(0, 16);
  
  map.innerHTML = engineKeys.map((key, index) => {
    const engine = allEngines[key];
    const shortcut = index < 10 ? SHORTCUTS.first10[index] : 
                     index < 16 ? SHORTCUTS.next6[index - 10] : '';
    
    return shortcut ? `
      <div class="shortcut-map-item">
        <div class="shortcut-map-key">${shortcut.toUpperCase()}</div>
        <div class="shortcut-map-name">${engine.name}</div>
      </div>
    ` : '';
  }).join('');
}

// Export settings
function exportSettings() {
  const data = {
    activeEngines,
    customEngines,
    version: '6.0.0'
  };
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'multi-search-settings.json';
  a.click();
  URL.revokeObjectURL(url);
  
  showToast('Settings exported!');
}

// Import settings
function importSettings() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json';
  
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (data.activeEngines) activeEngines = data.activeEngines;
      if (data.customEngines) customEngines = data.customEngines;
      
      await chrome.storage.local.set({ activeEngines, customEngines });
      
      allEngines = { ...BUILTIN_ENGINES, ...customEngines };
      
      renderAllSections();
      showToast('Settings imported!');
    } catch (error) {
      showToast('Import failed: Invalid file', 'error');
    }
  };
  
  input.click();
}

// Reset all
async function resetAll() {
  if (!confirm('Reset EVERYTHING? This will delete all custom engines and history!')) return;
  
  activeEngines = Object.keys(BUILTIN_ENGINES).slice(0, 16);
  customEngines = {};
  searchHistory = [];
  
  await chrome.storage.local.clear();
  await chrome.storage.local.set({ activeEngines });
  
  allEngines = { ...BUILTIN_ENGINES };
  
  renderAllSections();
  showToast('Everything reset!');
}

// Show toast
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.style.background = type === 'error' ? '#da3633' : '#238636';
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Listen for storage changes
chrome.storage.onChanged.addListener(() => {
  loadData().then(() => renderAllSections());
});

// Initialize
init();
