chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ leads: [], isExtracting: false });
});

// Listen for messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveLead') {
    chrome.storage.local.get(['leads'], (result) => {
      const leads = result.leads || [];
      
      // Check for duplicates
      const isDuplicate = leads.some(l => l.name === request.lead.name && l.address === request.lead.address);
      
      if (!isDuplicate) {
        leads.push(request.lead);
        chrome.storage.local.set({ leads: leads }, () => {
          // Notify popup to update count
          chrome.runtime.sendMessage({ action: 'updateCount' });
        });
      }
    });
  }
});
