let isExtracting = false;
let processedNames = new Set();

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startExtraction') {
    if (!isExtracting) {
      isExtracting = true;
      startScraping();
    }
  } else if (request.action === 'stopExtraction') {
    isExtracting = false;
  }
});

const delay = (ms) => new Promise(res => setTimeout(res, ms));

async function startScraping() {
  while (isExtracting) {
    // The feed container (Google maps search results sidebar)
    const feed = document.querySelector('div[role="feed"]');
    if (!feed) {
      console.log('MapScrape: Feed not found. Please ensure you have searched for something.');
      isExtracting = false;
      chrome.storage.local.set({ isExtracting: false });
      chrome.runtime.sendMessage({ action: 'extractionStopped' });
      return;
    }

    // Find all listing items in the feed
    const items = Array.from(feed.querySelectorAll('a[href*="/maps/place/"]'));

    for (const item of items) {
      if (!isExtracting) break;

      const name = item.getAttribute('aria-label');
      if (!name || processedNames.has(name)) continue;

      console.log(`MapScrape: Processing ${name}`);
      
      // Click the item to load details
      item.click();
      
      // Wait for the detail panel to load (adjust time if internet is slow)
      await delay(2500); 

      // Extract details
      const lead = extractDetails(name);
      if (lead) {
        processedNames.add(name);
        chrome.runtime.sendMessage({ action: 'saveLead', lead: lead });
      }

      await delay(1000); // small pause before next click
    }

    if (!isExtracting) break;

    // Scroll the feed to load more if we processed all visible ones
    feed.scrollBy(0, 800);
    console.log('MapScrape: Scrolling to load more...');
    
    // Check if we hit the end
    const endText = Array.from(feed.querySelectorAll('span')).find(s => s.textContent && s.textContent.includes("You've reached the end of the list"));
    if (endText) {
      console.log('MapScrape: Reached end of list.');
      isExtracting = false;
      chrome.storage.local.set({ isExtracting: false });
      chrome.runtime.sendMessage({ action: 'extractionStopped' });
      alert('MapScrape: Extraction complete! Reached the end of the list.');
      break;
    }

    // Wait for network request to load more items
    await delay(3000); 
  }
}

function extractDetails(name) {
  let rating = '';
  let reviews = '';
  const reviewEl = document.querySelector('div[aria-label*="stars"]');
  if (reviewEl) {
    const match = reviewEl.getAttribute('aria-label').match(/([\d\.]+)\sstars.*?([\d,]+)\sReviews/i);
    if (match) {
      rating = match[1];
      reviews = match[2];
    }
  }

  let category = '';
  const catBtn = document.querySelector('button[jsaction*="pane.rating.category"]');
  if (catBtn) {
    category = catBtn.textContent;
  }

  let address = '';
  const addrBtn = document.querySelector('button[data-item-id="address"]');
  if (addrBtn) {
    address = addrBtn.getAttribute('aria-label') ? addrBtn.getAttribute('aria-label').replace('Address: ', '') : addrBtn.textContent;
  }

  let phone = '';
  const phoneBtn = document.querySelector('button[data-item-id^="phone:tel:"]');
  if (phoneBtn) {
    phone = phoneBtn.getAttribute('aria-label') ? phoneBtn.getAttribute('aria-label').replace('Phone: ', '') : phoneBtn.textContent;
  }

  let website = '';
  const webBtn = document.querySelector('a[data-item-id="authority"]');
  if (webBtn) {
    website = webBtn.getAttribute('href');
  }

  return {
    name,
    rating,
    reviews,
    category,
    address,
    phone,
    website
  };
}
