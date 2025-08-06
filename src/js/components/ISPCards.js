/**
 * ISPCards Component
 * 
 * Modern card-based display for ISP speed comparisons with responsive layout,
 * loading states, progressive data loading, and smooth animations.
 */

import { getAverageSpeeds, errorHandling } from '../utils/api.js';
import { fadeIn, fadeOut, staggerAnimation, animateValue, easing, getAnimationDuration } from '../utils/animations.js';
import { dom, format, string, validate, utils } from '../utils/helpers.js';
import imageLoader from '../utils/imageLoader.js';
import { screenReader, focusManager, keyboardNavigator, AriaHelper } from '../utils/accessibility.js';

export class ISPCards {
  constructor(container, options = {}) {
    console.log('ISPCards: Constructor called with container:', container);
    
    if (!container) {
      console.error('ISPCards: No container provided to constructor');
      throw new Error('ISPCards requires a valid container element');
    }
    
    this.container = container;
    this.options = {
      maxCards: 6,
      animationDelay: 100,
      animationDuration: 300,
      showEmptyState: true,
      enableProgressBars: true,
      onCardClick: null,
      onError: null,
      onLoadingStart: null,
      onLoadingEnd: null,
      ...options
    };

    // Component state
    this.state = {
      isLoading: false,
      hasError: false,
      errorMessage: '',
      cards: [],
      ispData: [],
      selectedLocation: null
    };

    // DOM elements
    this.elements = {};
    
    // Animation references
    this.animations = {};

    // ISP configuration with logos and display names
    this.ispConfig = {
      'mtn': {
        displayName: 'MTN',
        logo: 'mtn',
        color: '#ffcc00',
        type: 'Mobile Network'
      },
      'airtel': {
        displayName: 'Airtel',
        logo: 'airtel',
        color: '#ff0000',
        type: 'Mobile Network'
      },
      'glo': {
        displayName: 'Glo',
        logo: 'glo',
        color: '#00b04f',
        type: 'Mobile Network'
      },
      '9mobile': {
        displayName: '9mobile',
        logo: '9mobile',
        color: '#00a651',
        type: 'Mobile Network'
      }
    };

    // Initialize component
    this.init();
  }

  /**
   * Initialize the ISPCards component
   */
  init() {
    this.createElements();
    this.render();
  }

  /**
   * Create main container elements
   */
  createElements() {
    // Generate unique IDs for accessibility
    this.headingId = AriaHelper.generateId('isp-cards-heading');
    this.statusId = AriaHelper.generateId('isp-cards-status');

    // Main wrapper
    this.elements.wrapper = dom.createElement('div', {
      className: 'isp-cards-wrapper',
      role: 'region',
      'aria-labelledby': this.headingId
    });

    // Add heading for screen readers
    const heading = dom.createElement('h3', {
      id: this.headingId,
      className: 'sr-only'
    }, 'ISP Speed Comparison Cards');
    this.elements.wrapper.appendChild(heading);

    // Cards container with list layout
    this.elements.cardsContainer = dom.createElement('div', {
      className: 'isp-cards-grid',
      role: 'list',
      'aria-labelledby': this.headingId
    });

    // Status container for screen readers
    this.elements.statusContainer = dom.createElement('div', {
      id: this.statusId,
      className: 'sr-only',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true'
    });

    // Error container
    this.elements.errorContainer = dom.createElement('div', {
      className: 'isp-cards-error',
      style: 'display: none;',
      role: 'alert'
    });

    // Assemble wrapper
    this.elements.wrapper.appendChild(this.elements.cardsContainer);
    this.elements.wrapper.appendChild(this.elements.statusContainer);
    this.elements.wrapper.appendChild(this.elements.errorContainer);

    // Add to container
    this.container.appendChild(this.elements.wrapper);
  }

  /**
   * Render the component based on current state
   */
  render() {
    if (this.state.isLoading) {
      this.renderLoadingCards();
    } else if (this.state.hasError) {
      this.renderErrorState();
    } else if (this.state.ispData.length === 0) {
      if (this.options.showEmptyState) {
        this.renderEmptyState();
      }
    } else {
      this.renderCards();
    }
  }

  /**
   * Load ISP speed data for a location
   * @param {Object} location - Location object with coordinates
   * @returns {Promise} Promise that resolves when data is loaded
   */
  async loadData(location) {
    if (!location || !validate.isValidCoordinates(location.latitude, location.longitude)) {
      this.showError('Invalid location provided');
      return;
    }

    this.state.selectedLocation = location;
    this.setLoading(true);

    // Announce loading to screen readers
    this.updateStatus(`Loading ISP speed data for ${location.name}...`);
    screenReader.announce(`Loading ISP speed comparison data for ${location.name}.`);

    try {
      const speedData = await getAverageSpeeds(location.latitude, location.longitude);
      this.displayData(speedData, location);
    } catch (error) {
      this.setLoading(false);
      const userMessage = errorHandling.getUserMessage(error);
      this.showError(userMessage);
      
      // Announce error to screen readers
      screenReader.announceUrgent(`Error loading ISP data: ${userMessage}`);
      
      if (this.options.onError) {
        this.options.onError(error, location);
      }
    }
  }

  /**
   * Display ISP speed data that has already been fetched
   * @param {Array} speedData - Array of ISP speed data
   * @param {Object} location - Location object
   */
  displayData(speedData, location) {
    console.log('ISPCards: displayData called with:', { speedData, location });
    
    if (!speedData || !Array.isArray(speedData)) {
      console.warn('ISPCards: Invalid speedData provided:', speedData);
      this.showError('Invalid speed data received');
      return;
    }

    this.state.selectedLocation = location;
    this.state.ispData = this.processSpeedData(speedData);
    this.state.hasError = false;
    this.state.errorMessage = '';
    
    console.log('ISPCards: Processed ISP data:', this.state.ispData);
    
    this.setLoading(false);
    this.render(); // Force immediate render
    
    // Animate cards after render
    setTimeout(() => {
      this.animateCardsEntry();
    }, 50);

    // Announce results to screen readers
    const cardCount = this.state.ispData.length;
    if (cardCount > 0) {
      this.updateStatus(`${cardCount} ISP speed comparison${cardCount === 1 ? '' : 's'} loaded for ${location.name}.`);
      screenReader.announce(`${cardCount} ISP speed comparison${cardCount === 1 ? '' : 's'} loaded. Use Tab to navigate between cards.`);
    } else {
      this.updateStatus(`No ISP data available for ${location.name}.`);
      screenReader.announce('No ISP speed data available for this location.');
    }
  }

  /**
   * Process raw speed data into standardized format
   * @param {Array} rawData - Raw speed data from API
   * @returns {Array} Processed ISP data
   */
  processSpeedData(rawData) {
    if (!Array.isArray(rawData)) {
      return [];
    }

    return rawData.map(item => {
      const ispName = this.extractISPName(item.ispinfo);
      const config = this.getISPConfig(ispName);

      return {
        id: utils.generateId('isp'),
        name: ispName,
        displayName: config.displayName,
        logo: config.logo,
        color: config.color,
        downloadSpeed: this.parseSpeedValue(item.average_download),
        uploadSpeed: this.parseSpeedValue(item.average_upload),
        hasDownloadData: this.hasValidSpeedData(item.average_download),
        hasUploadData: this.hasValidSpeedData(item.average_upload),
        rawData: item
      };
    }).slice(0, this.options.maxCards);
  }

  /**
   * Extract ISP name from ispinfo string
   * @param {string} ispinfo - Raw ISP info string
   * @returns {string} Cleaned ISP name
   */
  extractISPName(ispinfo) {
    if (!ispinfo || typeof ispinfo !== 'string') {
      return 'Unknown ISP';
    }

    // Clean and normalize the input
    const trimmed = ispinfo.trim();
    console.log('ISPCards: Extracting ISP name from:', trimmed);

    // If it's already a simple ISP name (like "MTN", "Airtel"), return it directly
    if (trimmed && !trimmed.includes('.') && !trimmed.includes('-') && !trimmed.includes(',')) {
      console.log('ISPCards: Simple ISP name detected:', trimmed);
      return trimmed;
    }

    // Try to extract from JSON if it's a JSON string
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.processedString) {
        console.log('ISPCards: JSON format detected, using processedString:', parsed.processedString);
        return this.cleanISPName(parsed.processedString);
      }
    } catch (e) {
      // Not JSON, continue with string processing
    }

    // Clean up the string using simple rules
    const cleaned = this.cleanISPName(trimmed);
    console.log('ISPCards: Cleaned ISP name:', cleaned);
    return cleaned;
  }

  /**
   * Clean ISP name using simple rules
   * @param {string} name - Raw ISP name
   * @returns {string} Cleaned ISP name
   */
  cleanISPName(name) {
    if (!name) return 'Unknown ISP';

    return name
      .replace(/Communication\s*Limited/gi, '')
      .replace(/,\s*Nigeria/gi, '')
      .replace(/^\d+\.\d+\.\d+\.\d+\s*-\s*/, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Unknown ISP';
  }

  /**
   * Get ISP configuration by name
   * @param {string} ispName - ISP name
   * @returns {Object} ISP configuration
   */
  getISPConfig(ispName) {
    const normalizedName = ispName.toLowerCase();
    console.log('ISPCards: Getting config for ISP:', ispName, 'normalized:', normalizedName);
    
    // Check for exact matches first
    if (this.ispConfig[normalizedName]) {
      console.log('ISPCards: Found exact match for:', normalizedName);
      return this.ispConfig[normalizedName];
    }

    // Check for partial matches
    for (const [key, config] of Object.entries(this.ispConfig)) {
      if (normalizedName.includes(key) || key.includes(normalizedName)) {
        console.log('ISPCards: Found partial match:', key, 'for:', normalizedName);
        return config;
      }
    }

    // Default configuration for unknown ISPs
    console.log('ISPCards: Using default config for unknown ISP:', ispName);
    return {
      displayName: ispName.charAt(0).toUpperCase() + ispName.slice(1), // Simple capitalize
      logo: null,
      color: '#666666',
      type: 'Internet Service Provider'
    };
  }

  /**
   * Parse speed value from API response
   * @param {any} value - Speed value from API
   * @returns {number} Parsed speed value
   */
  parseSpeedValue(value) {
    if (value === 'Not Enough Data' || value === 'N/A' || value === null || value === undefined) {
      return 0;
    }
    
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Check if speed data is valid and available
   * @param {any} value - Speed value to check
   * @returns {boolean} True if data is valid
   */
  hasValidSpeedData(value) {
    return value !== 'Not Enough Data' && 
           value !== 'N/A' && 
           value !== null && 
           value !== undefined && 
           !isNaN(parseFloat(value)) && 
           parseFloat(value) > 0;
  }

  /**
   * Render loading cards with shimmer effects
   */
  renderLoadingCards() {
    dom.clearChildren(this.elements.cardsContainer);
    this.clearError();

    const loadingCount = Math.min(4, this.options.maxCards);
    
    for (let i = 0; i < loadingCount; i++) {
      const loadingCard = this.createLoadingCard();
      this.elements.cardsContainer.appendChild(loadingCard);
    }
  }

  /**
   * Show loading cards (for pull-to-refresh)
   */
  showLoadingCards() {
    this.renderLoadingCards();
  }

  /**
   * Hide loading cards
   */
  hideLoadingCards() {
    dom.clearChildren(this.elements.cardsContainer);
  }

  /**
   * Create a loading card with shimmer effect
   * @returns {HTMLElement} Loading card element
   */
  createLoadingCard() {
    const card = dom.createElement('div', {
      className: 'isp-card-simple card-loading'
    });

    const logo = dom.createElement('div', {
      className: 'isp-logo-simple loading-shimmer'
    });

    const name = dom.createElement('div', {
      className: 'isp-name-simple loading-shimmer'
    });

    const speed = dom.createElement('div', {
      className: 'isp-speed-simple loading-shimmer'
    });

    card.appendChild(logo);
    card.appendChild(name);
    card.appendChild(speed);

    return card;
  }

  /**
   * Render ISP cards with data
   */
  renderCards() {
    dom.clearChildren(this.elements.cardsContainer);
    this.clearError();

    this.state.cards = [];

    this.state.ispData.forEach((ispData, index) => {
      const card = this.createISPCard(ispData, index);
      this.state.cards.push(card);
      this.elements.cardsContainer.appendChild(card);
    });
  }

  /**
   * Create an ISP card element
   * @param {Object} ispData - ISP data object
   * @param {number} index - Card index for animation delay
   * @returns {HTMLElement} ISP card element
   */
  createISPCard(ispData, index) {
    console.log('ISPCards: Creating card for ISP:', ispData);
    
    const cardId = AriaHelper.generateId('isp-card');
    const card = dom.createElement('div', {
      id: cardId,
      className: 'isp-card-simple',
      dataset: { ispId: ispData.id },
      role: 'listitem'
    });

    // ISP logo
    const logoContainer = dom.createElement('div', {
      className: 'isp-logo-simple'
    });

    if (ispData.logo) {
      try {
        // Get the asset path first
        const logoSrc = imageLoader.getAssetPath(ispData.logo.toLowerCase(), 'svg');
        console.log('ISPCards: Creating logo for:', ispData.displayName, 'logo key:', ispData.logo, 'src:', logoSrc);
        
        // Create logo without lazy loading to ensure it shows immediately
        const logo = imageLoader.createImage({
          src: logoSrc,
          alt: `${ispData.displayName} logo`,
          className: 'isp-logo-img',
          lazy: false // Disable lazy loading for ISP logos
        });
        
        // Add error handling for the image
        logo.onerror = () => {
          console.warn('ISPCards: Logo failed to load for:', ispData.displayName, 'src:', logoSrc);
          // Replace with fallback
          const fallbackLogo = dom.createElement('div', {
            className: 'isp-logo-fallback-simple'
          }, ispData.displayName.charAt(0));
          logoContainer.replaceChild(fallbackLogo, logo);
        };
        
        logo.onload = () => {
          console.log('ISPCards: Logo loaded successfully for:', ispData.displayName);
        };
        
        logoContainer.appendChild(logo);
        console.log('ISPCards: Logo element created and appended for:', ispData.displayName);
      } catch (error) {
        console.warn('ISPCards: Failed to create logo, using fallback:', error);
        const fallbackLogo = dom.createElement('div', {
          className: 'isp-logo-fallback-simple'
        }, ispData.displayName.charAt(0));
        logoContainer.appendChild(fallbackLogo);
      }
    } else {
      console.log('ISPCards: No logo specified for:', ispData.displayName, 'using fallback');
      const fallbackLogo = dom.createElement('div', {
        className: 'isp-logo-fallback-simple'
      }, ispData.displayName.charAt(0));
      logoContainer.appendChild(fallbackLogo);
    }

    // ISP name
    const nameEl = dom.createElement('div', {
      className: 'isp-name-simple'
    }, ispData.displayName);

    // Speed data
    const speedContainer = dom.createElement('div', {
      className: 'isp-speed-simple'
    });

    if (ispData.hasDownloadData) {
      // Show download speed with down arrow
      const downloadEl = dom.createElement('div', {
        className: 'speed-value download'
      }, `${format.speed(ispData.downloadSpeed)} Mbps ↓`);
      speedContainer.appendChild(downloadEl);

      // Show upload speed with up arrow
      const uploadEl = dom.createElement('div', {
        className: 'speed-value upload'
      }, `${format.speed(ispData.uploadSpeed)} Mbps ↑`);
      speedContainer.appendChild(uploadEl);
    } else {
      // Show "N/A" for no data
      const noDataEl = dom.createElement('div', {
        className: 'speed-no-data'
      }, 'N/A');
      speedContainer.appendChild(noDataEl);
    }

    card.appendChild(logoContainer);
    card.appendChild(nameEl);
    card.appendChild(speedContainer);

    console.log('ISPCards: Card created successfully for:', ispData.displayName);
    return card;
  }







  /**
   * Render empty state when no data is available
   */
  renderEmptyState() {
    dom.clearChildren(this.elements.cardsContainer);
    this.clearError();

    const emptyCard = dom.createElement('div', {
      className: 'card-empty'
    });

    const icon = dom.createElement('div', {
      className: 'card-empty-icon'
    });
    icon.innerHTML = `
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
      </svg>
    `;

    const title = dom.createElement('h3', {
      className: 'card-empty-title'
    }, 'No Speed Data Available');

    const description = dom.createElement('p', {
      className: 'card-empty-description'
    }, 'Select a location to view ISP speed comparisons for that area.');

    emptyCard.appendChild(icon);
    emptyCard.appendChild(title);
    emptyCard.appendChild(description);

    this.elements.cardsContainer.appendChild(emptyCard);
  }

  /**
   * Render error state
   */
  renderErrorState() {
    dom.clearChildren(this.elements.cardsContainer);

    const errorContent = dom.createElement('div', {
      className: 'isp-cards-error-content'
    });

    const errorIcon = dom.createElement('div', {
      className: 'error-icon'
    });
    errorIcon.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor" width="24" height="24">
        <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
      </svg>
    `;

    const errorMessage = dom.createElement('p', {
      className: 'error-message'
    }, this.state.errorMessage);

    const retryButton = dom.createElement('button', {
      type: 'button',
      className: 'btn btn-secondary'
    }, 'Try Again');

    retryButton.addEventListener('click', () => {
      if (this.state.selectedLocation) {
        this.loadData(this.state.selectedLocation);
      }
    });

    errorContent.appendChild(errorIcon);
    errorContent.appendChild(errorMessage);
    errorContent.appendChild(retryButton);

    this.elements.errorContainer.appendChild(errorContent);
    dom.show(this.elements.errorContainer);
  }

  /**
   * Animate cards entry with staggered animation
   */
  animateCardsEntry() {
    console.log('ISPCards: animateCardsEntry called with cards:', this.state.cards.length);
    
    if (!this.state.cards.length) {
      console.log('ISPCards: No cards to animate');
      return;
    }

    // Cancel any existing card entry animations
    if (this.animations.cardsEntry && this.animations.cardsEntry.cancel) {
      this.animations.cardsEntry.cancel();
    }

    // For now, skip complex animations and just show cards immediately
    this.state.cards.forEach((card, index) => {
      card.style.opacity = '1';
      card.style.transform = '';
      console.log('ISPCards: Card', index, 'made visible');
    });

    console.log('ISPCards: All cards animated and visible');

    // TODO: Re-enable complex animations later
    /*
    // Set initial state for animation
    this.state.cards.forEach(card => {
      // Clear any existing transform/opacity values
      card.style.opacity = '0';
      card.style.transform = 'translateY(20px)';
    });

    // Animate cards with stagger
    this.animations.cardsEntry = staggerAnimation(
      this.state.cards,
      (card) => {
        return animateValue({
          from: 0,
          to: 1,
          duration: getAnimationDuration(this.options.animationDuration),
          easing: easing.easeOut,
          onUpdate: (value) => {
            card.style.opacity = value;
            card.style.transform = `translateY(${20 * (1 - value)}px)`;
          },
          onComplete: () => {
            card.style.transform = '';
          }
        });
      },
      this.options.animationDelay
    );
    */
  }



  /**
   * Set loading state
   * @param {boolean} isLoading - Loading state
   */
  setLoading(isLoading) {
    this.state.isLoading = isLoading;
    
    if (isLoading) {
      if (this.options.onLoadingStart) {
        this.options.onLoadingStart();
      }
    } else {
      if (this.options.onLoadingEnd) {
        this.options.onLoadingEnd();
      }
    }
  }

  /**
   * Show error message
   * @param {string} message - Error message
   */
  showError(message) {
    this.state.hasError = true;
    this.state.errorMessage = message;
    this.render();
  }

  /**
   * Update status for screen readers
   * @param {string} message - Status message
   */
  updateStatus(message) {
    if (this.elements.statusContainer) {
      this.elements.statusContainer.textContent = message;
    }
  }

  /**
   * Clear error state
   */
  clearError() {
    if (!this.state.hasError) return;

    this.state.hasError = false;
    this.state.errorMessage = '';
    dom.hide(this.elements.errorContainer);
    dom.clearChildren(this.elements.errorContainer);
  }

  /**
   * Update card data progressively
   * @param {string} ispId - ISP ID to update
   * @param {Object} newData - New speed data
   */
  updateCard(ispId, newData) {
    const cardElement = this.elements.cardsContainer.querySelector(`[data-isp-id="${ispId}"]`);
    if (!cardElement) return;

    // Find the ISP data
    const ispDataIndex = this.state.ispData.findIndex(data => data.id === ispId);
    if (ispDataIndex === -1) return;

    // Update the data
    this.state.ispData[ispDataIndex] = { ...this.state.ispData[ispDataIndex], ...newData };

    // Re-render the specific card
    const newCard = this.createISPCard(this.state.ispData[ispDataIndex], ispDataIndex);
    cardElement.parentNode.replaceChild(newCard, cardElement);
    
    // Update cards array
    this.state.cards[ispDataIndex] = newCard;

    // Animate the updated card
    fadeIn(newCard, getAnimationDuration(this.options.animationDuration));
  }

  /**
   * Get current ISP data
   * @returns {Array} Current ISP data array
   */
  getData() {
    return [...this.state.ispData];
  }

  /**
   * Clear all cards
   */
  clear() {
    this.state.ispData = [];
    this.state.cards = [];
    this.state.selectedLocation = null;
    this.clearError();
    this.render();
  }

  /**
   * Refresh ISP cards data (for pull-to-refresh functionality)
   */
  async refreshData() {
    try {
      console.log('ISPCards: Refreshing ISP data');
      
      // Show loading state for all cards
      this.showLoadingCards();
      
      // Clear current data
      this.state.ispData = [];
      this.state.isLoading = true;
      this.state.hasError = false;
      
      // If we have a selected location, refetch data for it
      if (this.state.selectedLocation) {
        // Simulate refresh delay
        await new Promise(resolve => setTimeout(resolve, 800));
        
        // This would typically refetch data from the API
        // For now, we'll just trigger the loading state and then show empty state
        this.state.isLoading = false;
        this.renderEmptyState();
      } else {
        // Just hide loading state if no location is selected
        this.state.isLoading = false;
        this.hideLoadingCards();
      }
      
      console.log('ISPCards: Data refreshed successfully');
    } catch (error) {
      console.error('ISPCards: Failed to refresh data', error);
      this.showError('Failed to refresh ISP data');
      this.state.isLoading = false;
      this.state.hasError = true;
    }
  }

  /**
   * Destroy the component and clean up resources
   */
  destroy() {
    // Cancel all animations
    Object.values(this.animations).forEach(animation => {
      if (animation && animation.cancel) {
        animation.cancel();
      }
    });

    // Remove event listeners
    this.state.cards.forEach(card => {
      const clickHandler = card.onclick;
      if (clickHandler) {
        card.removeEventListener('click', clickHandler);
      }
    });

    // Clear container
    if (this.elements.wrapper && this.elements.wrapper.parentNode) {
      this.elements.wrapper.parentNode.removeChild(this.elements.wrapper);
    }

    // Reset state
    this.state = {
      isLoading: false,
      hasError: false,
      errorMessage: '',
      cards: [],
      ispData: [],
      selectedLocation: null
    };
    this.elements = {};
    this.animations = {};
  }
}

export default ISPCards;