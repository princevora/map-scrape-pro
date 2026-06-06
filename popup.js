document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const clearBtn = document.getElementById('clearBtn');
  const leadCountEl = document.getElementById('leadCount');
  const statusIndicator = document.querySelector('.status-indicator');
  const statusText = document.querySelector('.status-indicator span:last-child');

  // Initialize state
  updateUI();

  // Listen for messages from background/content
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateCount') {
      updateUI();
    }
    if (request.action === 'extractionStopped') {
      updateUI();
    }
  });

  startBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (activeTab.url && activeTab.url.includes('google.com/maps')) {
        chrome.storage.local.set({ isExtracting: true }, () => {
          updateUI();
          // Send message to content script to start
          chrome.tabs.sendMessage(activeTab.id, { action: 'startExtraction' });
        });
      } else {
        alert('Please open a Google Maps search page first.');
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ isExtracting: false }, () => {
      updateUI();
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'stopExtraction' });
      });
    });
  });

  exportCsvBtn.addEventListener('click', () => {
    chrome.storage.local.get(['leads'], (result) => {
      const leads = result.leads || [];
      if (leads.length === 0) return;

      const csvContent = generateCSV(leads);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      chrome.downloads.download({
        url: url,
        filename: 'mapscrape_leads.csv',
        saveAs: true
      });
    });
  });

  clearBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all extracted leads?')) {
      chrome.storage.local.set({ leads: [], isExtracting: false }, () => {
        updateUI();
      });
    }
  });

  function updateUI() {
    chrome.storage.local.get(['leads', 'isExtracting'], (result) => {
      const leads = result.leads || [];
      const isExtracting = result.isExtracting || false;

      leadCountEl.textContent = leads.length;
      
      // Update buttons
      if (isExtracting) {
        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
        exportCsvBtn.disabled = true;
        clearBtn.disabled = true;
        
        statusIndicator.classList.add('active');
        statusText.textContent = 'Extracting...';
      } else {
        startBtn.classList.remove('hidden');
        stopBtn.classList.add('hidden');
        
        exportCsvBtn.disabled = leads.length === 0;
        clearBtn.disabled = leads.length === 0;

        statusIndicator.classList.remove('active');
        statusText.textContent = 'Ready';
      }
    });
  }

  function generateCSV(data) {
    const headers = ['Name', 'Rating', 'Reviews', 'Category', 'Phone', 'Website', 'Address'];
    const rows = data.map(lead => [
      `"${(lead.name || '').replace(/"/g, '""')}"`,
      `"${lead.rating || ''}"`,
      `"${lead.reviews || ''}"`,
      `"${(lead.category || '').replace(/"/g, '""')}"`,
      `"${(lead.phone || '').replace(/"/g, '""')}"`,
      `"${(lead.website || '').replace(/"/g, '""')}"`,
      `"${(lead.address || '').replace(/"/g, '""')}"`
    ].join(','));
    
    return [headers.join(','), ...rows].join('\n');
  }
});
