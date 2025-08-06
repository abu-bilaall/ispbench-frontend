/**
 * LocationSearch Demo/Test Component
 * 
 * Simple demo to test the LocationSearch component functionality
 */

import LocationSearch from './LocationSearch.js';

export function createLocationSearchDemo() {
  // Create demo container
  const demoContainer = document.createElement('div');
  demoContainer.className = 'location-search-demo';
  demoContainer.style.cssText = `
    max-width: 500px;
    margin: 2rem auto;
    padding: 2rem;
    background: var(--bg-card);
    border-radius: var(--radius-xl);
    border: 1px solid var(--bg-tertiary);
  `;

  // Demo title
  const title = document.createElement('h2');
  title.textContent = 'LocationSearch Component Demo';
  title.style.cssText = `
    color: var(--text-primary);
    margin-bottom: 1.5rem;
    text-align: center;
  `;

  // Search container
  const searchContainer = document.createElement('div');
  searchContainer.style.marginBottom = '2rem';

  // Results display
  const resultsContainer = document.createElement('div');
  resultsContainer.className = 'demo-results';
  resultsContainer.style.cssText = `
    padding: 1rem;
    background: var(--bg-secondary);
    border-radius: var(--radius-lg);
    border: 1px solid var(--bg-tertiary);
    min-height: 100px;
    display: none;
  `;

  const resultsTitle = document.createElement('h3');
  resultsTitle.textContent = 'Selected Location:';
  resultsTitle.style.cssText = `
    color: var(--text-primary);
    margin-bottom: 1rem;
    font-size: 1.1rem;
  `;

  const resultsContent = document.createElement('div');
  resultsContent.className = 'results-content';

  resultsContainer.appendChild(resultsTitle);
  resultsContainer.appendChild(resultsContent);

  // Assemble demo
  demoContainer.appendChild(title);
  demoContainer.appendChild(searchContainer);
  demoContainer.appendChild(resultsContainer);

  // Initialize LocationSearch component
  const locationSearch = new LocationSearch(searchContainer, {
    placeholder: 'Search for a FUTA location (e.g. SEET, SAAT, SOC)',
    showCoordinates: true,
    onLocationSelect: (location, speedData) => {
      displayResults(location, speedData);
    },
    onError: (error, location) => {
      displayError(error, location);
    },
    onLoadingStart: () => {
      showLoading();
    },
    onLoadingEnd: () => {
      hideLoading();
    }
  });

  function displayResults(location, speedData) {
    resultsContainer.style.display = 'block';
    
    let html = `
      <div style="margin-bottom: 1rem;">
        <strong style="color: var(--primary-green);">${location.name}</strong><br>
        <span style="color: var(--text-muted); font-size: 0.9rem;">
          ${location.shortName} • ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}
        </span>
      </div>
    `;

    if (speedData && Array.isArray(speedData)) {
      html += `
        <div style="margin-top: 1rem;">
          <h4 style="color: var(--text-primary); margin-bottom: 0.5rem;">Speed Data:</h4>
          <div style="display: grid; gap: 0.5rem;">
      `;

      speedData.forEach(isp => {
        const downloadSpeed = isp.average_download === 'Not Enough Data' 
          ? 'N/A' 
          : `${isp.average_download.toFixed(2)} Mbps`;
        const uploadSpeed = isp.average_upload === 'Not Enough Data' 
          ? 'N/A' 
          : `${isp.average_upload.toFixed(2)} Mbps`;

        html += `
          <div style="
            padding: 0.75rem;
            background: var(--bg-primary);
            border-radius: var(--radius-md);
            border: 1px solid var(--bg-tertiary);
            display: flex;
            justify-content: space-between;
            align-items: center;
          ">
            <span style="color: var(--text-primary); font-weight: 500;">${isp.ispinfo}</span>
            <div style="color: var(--text-muted); font-size: 0.9rem;">
              ↓ ${downloadSpeed} • ↑ ${uploadSpeed}
            </div>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    }

    resultsContent.innerHTML = html;
  }

  function displayError(error, location) {
    resultsContainer.style.display = 'block';
    
    resultsContent.innerHTML = `
      <div style="
        padding: 1rem;
        background: rgba(244, 67, 54, 0.1);
        border: 1px solid var(--error);
        border-radius: var(--radius-md);
        color: var(--error);
      ">
        <strong>Error loading data for ${location ? location.name : 'selected location'}</strong><br>
        <span style="font-size: 0.9rem;">${error.message || 'Unknown error occurred'}</span>
      </div>
    `;
  }

  function showLoading() {
    if (resultsContainer.style.display === 'none') {
      resultsContainer.style.display = 'block';
    }
    
    resultsContent.innerHTML = `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1rem;
        padding: 2rem;
        color: var(--text-muted);
      ">
        <div style="
          width: 20px;
          height: 20px;
          border: 2px solid var(--bg-tertiary);
          border-top: 2px solid var(--primary-green);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        "></div>
        <span>Loading speed data...</span>
      </div>
    `;
  }

  function hideLoading() {
    // Loading state will be replaced by results or error
  }

  return {
    element: demoContainer,
    locationSearch: locationSearch,
    destroy: () => {
      locationSearch.destroy();
      if (demoContainer.parentNode) {
        demoContainer.parentNode.removeChild(demoContainer);
      }
    }
  };
}

export default createLocationSearchDemo;