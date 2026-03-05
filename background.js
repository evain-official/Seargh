// Background service worker for Multi-Search Pro

// Search engine URLs
const searchEngines = {
  google: 'https://www.google.com/search?q=',
  bing: 'https://www.bing.com/search?q=',
  duckduckgo: 'https://duckduckgo.com/?q=',
  yandex: 'https://yandex.com/search/?text=',
  yahoo: 'https://search.yahoo.com/search?p=',
  baidu: 'https://www.baidu.com/s?wd=',
  youtube: 'https://www.youtube.com/results?search_query=',
  github: 'https://github.com/search?q=',
  stackoverflow: 'https://stackoverflow.com/search?q=',
  reddit: 'https://www.reddit.com/search?q=',
  twitter: 'https://twitter.com/search?q=',
  wikipedia: 'https://en.wikipedia.org/wiki/Special:Search?search='
};

// Create context menus on installation
chrome.runtime.onInstalled.addListener(() => {
  // Parent menu
  chrome.contextMenus.create({
    id: 'multiSearchPro',
    title: 'Search with Multi-Search Pro',
    contexts: ['selection']
  });

  // Create submenu for each search engine
  Object.keys(searchEngines).forEach(engine => {
    const engineNames = {
      google: 'Google',
      bing: 'Bing',
      duckduckgo: 'DuckDuckGo',
      yandex: 'Yandex',
      yahoo: 'Yahoo',
      baidu: 'Baidu',
      youtube: 'YouTube',
      github: 'GitHub',
      stackoverflow: 'Stack Overflow',
      reddit: 'Reddit',
      twitter: 'X (Twitter)',
      wikipedia: 'Wikipedia'
    };

    chrome.contextMenus.create({
      id: `search-${engine}`,
      parentId: 'multiSearchPro',
      title: `Search on ${engineNames[engine]}`,
      contexts: ['selection']
    });
  });

  // Separator
  chrome.contextMenus.create({
    id: 'separator',
    parentId: 'multiSearchPro',
    type: 'separator',
    contexts: ['selection']
  });

  // Search on all popular engines
  chrome.contextMenus.create({
    id: 'search-popular',
    parentId: 'multiSearchPro',
    title: 'Search on Popular Engines',
    contexts: ['selection']
  });

  // Search on all engines
  chrome.contextMenus.create({
    id: 'search-all',
    parentId: 'multiSearchPro',
    title: 'Search on All Engines',
    contexts: ['selection']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  const query = info.selectionText;

  if (info.menuItemId.startsWith('search-')) {
    const engine = info.menuItemId.replace('search-', '');

    if (engine === 'popular') {
      // Search on popular engines
      const popularEngines = ['google', 'bing', 'duckduckgo', 'youtube'];
      popularEngines.forEach((eng, index) => {
        const url = searchEngines[eng] + encodeURIComponent(query);
        chrome.tabs.create({ url, active: index === 0 });
      });
    } else if (engine === 'all') {
      // Search on all engines
      Object.keys(searchEngines).forEach((eng, index) => {
        const url = searchEngines[eng] + encodeURIComponent(query);
        chrome.tabs.create({ url, active: index === 0 });
      });
    } else {
      // Search on specific engine
      const url = searchEngines[engine] + encodeURIComponent(query);
      chrome.tabs.create({ url });
    }

    // Save to history
    saveContextSearchToHistory(query, engine);
  }
});

// Save context menu search to history
function saveContextSearchToHistory(query, engine) {
  chrome.storage.local.get(['searchHistory', 'saveHistory'], (result) => {
    if (result.saveHistory === false) return;

    let history = result.searchHistory || [];
    
    const historyItem = {
      query,
      engines: engine === 'popular' 
        ? ['google', 'bing', 'duckduckgo', 'youtube']
        : engine === 'all'
        ? Object.keys(searchEngines)
        : [engine],
      timestamp: new Date().toISOString(),
      source: 'context-menu'
    };

    history.unshift(historyItem);
    
    // Keep only last 50 items
    if (history.length > 50) {
      history = history.slice(0, 50);
    }

    chrome.storage.local.set({ searchHistory: history });
  });
}

// Listen for keyboard shortcuts
chrome.commands.onCommand.addListener((command) => {
  if (command === '_execute_action') {
    // This will open the popup
    chrome.action.openPopup();
  }
});

// Set default settings on first install
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      openInNewTab: true,
      saveHistory: true,
      defaultEngine: 'google',
      theme: 'default'
    });
  }
});
