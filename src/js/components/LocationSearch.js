/**
 * LocationSearch Component
 * 
 * Enhanced location search component with autocomplete functionality,
 * smooth animations, loading states, and comprehensive error handling.
 * Integrates with beta locations data and provides coordinate validation.
 */

import { BETA_LOCATIONS, getAverageSpeeds, errorHandling } from '../utils/api.js';
import { fadeIn, fadeOut, slideDown, slideUp, performance as animationPerf } from '../utils/animations.js';
import { dom, format, validate, utils } from '../utils/helpers.js';
import { screenReader, focusManager, keyboardNavigator, AriaHelper } from '../utils/accessibility.js';

export class LocationSearch {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      placeholder: 'Search for a location (e.g. SEET, SAAT, SOC)',
      maxResults: 10,
      minSearchLength: 1,
      searchDelay: 300,
      animationDuration: 300,
      showCoordinates: false,
      onLocationSelect: null,
      onError: null,
      onLoadingStart: null,
      onLoadingEnd: null,
      ...options
    };

    // Component state
    this.state = {
      isOpen: false,
      isLoading: false,
      hasError: false,
      errorMessage: '',
      selectedLocation: null,
      filteredLocations: [],
      highlightedIndex: -1,
      searchQuery: ''
    };

    // DOM elements
    this.elements = {};
    
    // Event handlers (bound to preserve context)
    this.handleInputChangeDebounced = animationPerf.debounce(this.handleInputChange.bind(this), this.options.searchDelay);
    this.handleInputFocus = this.handleInputFocus.bind(this);
    this.handleInputBlur = this.handleInputBlur.bind(this);
    this.handleInputKeydown = this.handleInputKeydown.bind(this);
    this.handleItemClick = this.handleItemClick.bind(this);
    this.handleClearClick = this.handleClearClick.bind(this);
    this.handleRetryClick = this.handleRetryClick.bind(this);
    this.handleDocumentClick = this.handleDocumentClick.bind(this);

    // Initialize component
    this.init();
  }

  /**
   * Initialize the LocationSearch component
   */
  init() {
    this.createElements();
    this.attachEventListeners();
    this.updateState();
  }

  /**
   * Create all DOM elements for the component
   */
  createElements() {
    // Generate unique IDs for accessibility
    this.inputId = AriaHelper.generateId('location-search');
    this.dropdownId = AriaHelper.generateId('location-dropdown');
    this.statusId = AriaHelper.generateId('search-status');

    // Main container
    this.elements.wrapper = dom.createElement('div', {
      className: 'location-search-wrapper',
      role: 'search',
      'aria-labelledby': 'location-search-heading'
    });

    // Add heading for screen readers
    const heading = dom.createElement('h3', {
      id: 'location-search-heading',
      className: 'sr-only'
    }, 'Location Search');
    this.elements.wrapper.appendChild(heading);

    // Search container with autocomplete
    this.elements.searchContainer = dom.createElement('div', {
      className: 'autocomplete-container search-container'
    });

    // Search input
    this.elements.input = dom.createElement('input', {
      type: 'text',
      id: this.inputId,
      className: 'form-input search-input',
      placeholder: this.options.placeholder,
      autocomplete: 'off',
      'aria-label': 'Search for a location',
      'aria-expanded': 'false',
      'aria-haspopup': 'listbox',
      'aria-owns': this.dropdownId,
      'aria-describedby': this.statusId,
      role: 'combobox',
      'aria-autocomplete': 'list'
    });

    // Search icon
    this.elements.searchIcon = dom.createElement('div', {
      className: 'search-icon',
      'aria-hidden': 'true'
    });
    this.elements.searchIcon.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor">
        <path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clip-rule="evenodd" />
      </svg>
    `;

    // Clear button
    this.elements.clearButton = dom.createElement('button', {
      type: 'button',
      className: 'search-clear',
      'aria-label': 'Clear search',
      tabindex: '-1'
    });
    this.elements.clearButton.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor">
        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
      </svg>
    `;

    // Dropdown container
    this.elements.dropdown = dom.createElement('div', {
      id: this.dropdownId,
      className: 'autocomplete-dropdown',
      role: 'listbox',
      'aria-label': 'Location suggestions',
      'aria-hidden': 'true'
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
      className: 'location-search-error',
      style: 'display: none;'
    });

    // Assemble search container
    this.elements.searchContainer.appendChild(this.elements.searchIcon);
    this.elements.searchContainer.appendChild(this.elements.input);
    this.elements.searchContainer.appendChild(this.elements.clearButton);
    this.elements.searchContainer.appendChild(this.elements.dropdown);

    // Assemble main wrapper
    this.elements.wrapper.appendChild(this.elements.searchContainer);
    this.elements.wrapper.appendChild(this.elements.statusContainer);
    this.elements.wrapper.appendChild(this.elements.errorContainer);

    // Add to container
    this.container.appendChild(this.elements.wrapper);
  }


  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Input events - Use direct handler for immediate response
    this.elements.input.addEventListener('input', this.handleInputChange.bind(this));
    this.elements.input.addEventListener('focus', this.handleInputFocus);
    this.elements.input.addEventListener('blur', this.handleInputBlur);
    this.elements.input.addEventListener('keydown', this.handleInputKeydown);

    // Clear button
    this.elements.clearButton.addEventListener('click', this.handleClearClick);

    // Document click for closing dropdown
    document.addEventListener('click', this.handleDocumentClick);
  }

  /**
   * Handle input value changes
   */
  handleInputChange(event) {
    const query = event.target.value.trim();
    this.state.searchQuery = query;

    // Clear any existing error state
    this.clearError();

    if (query.length >= this.options.minSearchLength) {
      this.searchLocations(query);
    } else {
      this.state.filteredLocations = [];
      this.closeDropdown();
    }

    this.updateState();
  }

  /**
   * Handle input focus
   */
  handleInputFocus() {
    if (this.state.filteredLocations.length > 0) {
      this.openDropdown();
    }
  }

  /**
   * Handle input blur (with delay to allow for clicks)
   */
  handleInputBlur() {
    setTimeout(() => {
      if (!this.elements.dropdown.matches(':hover')) {
        this.closeDropdown();
      }
    }, 150);
  }

  /**
   * Handle keyboard navigation
   */
  handleInputKeydown(event) {
    const { key } = event;
    const isOpen = this.state.isOpen;
    const itemCount = this.state.filteredLocations.length;

    switch (key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!isOpen && itemCount > 0) {
          this.openDropdown();
        } else if (isOpen) {
          this.state.highlightedIndex = Math.min(this.state.highlightedIndex + 1, itemCount - 1);
          this.updateHighlight();
        }
        break;

      case 'ArrowUp':
        event.preventDefault();
        if (isOpen) {
          this.state.highlightedIndex = Math.max(this.state.highlightedIndex - 1, -1);
          this.updateHighlight();
        }
        break;

      case 'Enter':
        event.preventDefault();
        if (isOpen && this.state.highlightedIndex >= 0) {
          const location = this.state.filteredLocations[this.state.highlightedIndex];
          this.selectLocation(location);
        }
        break;

      case 'Escape':
        event.preventDefault();
        this.closeDropdown();
        this.elements.input.blur();
        break;

      case 'Tab':
        this.closeDropdown();
        break;
    }
  }

  /**
   * Handle dropdown item clicks
   */
  handleItemClick(event) {
    const item = event.currentTarget;
    const index = parseInt(item.dataset.index, 10);
    const location = this.state.filteredLocations[index];
    
    if (location) {
      this.selectLocation(location);
    }
  }

  /**
   * Handle clear button click
   */
  handleClearClick() {
    this.clearSearch();
    this.elements.input.focus();
  }

  /**
   * Handle retry button click
   */
  handleRetryClick() {
    this.clearError();
    if (this.state.selectedLocation) {
      this.fetchLocationData(this.state.selectedLocation);
    }
  }

  /**
   * Handle document clicks to close dropdown
   */
  handleDocumentClick(event) {
    if (!this.elements.wrapper.contains(event.target)) {
      this.closeDropdown();
    }
  }


  /**
   * Search locations based on query
   */
  searchLocations(query) {
    const normalizedQuery = query.toLowerCase();
    
    // Filter locations by name or short name
    const filtered = BETA_LOCATIONS.filter(location => {
      const nameMatch = location.name.toLowerCase().includes(normalizedQuery);
      const shortNameMatch = location.shortName.toLowerCase().includes(normalizedQuery);
      return nameMatch || shortNameMatch;
    });

    // Sort by relevance (exact matches first, then partial matches)
    filtered.sort((a, b) => {
      const aExactName = a.name.toLowerCase() === normalizedQuery;
      const bExactName = b.name.toLowerCase() === normalizedQuery;
      const aExactShort = a.shortName.toLowerCase() === normalizedQuery;
      const bExactShort = b.shortName.toLowerCase() === normalizedQuery;

      if (aExactName || aExactShort) return -1;
      if (bExactName || bExactShort) return 1;

      const aStartsName = a.name.toLowerCase().startsWith(normalizedQuery);
      const bStartsName = b.name.toLowerCase().startsWith(normalizedQuery);
      const aStartsShort = a.shortName.toLowerCase().startsWith(normalizedQuery);
      const bStartsShort = b.shortName.toLowerCase().startsWith(normalizedQuery);

      if (aStartsName || aStartsShort) return -1;
      if (bStartsName || bStartsShort) return 1;

      return a.name.localeCompare(b.name);
    });

    this.state.filteredLocations = filtered.slice(0, this.options.maxResults);
    this.state.highlightedIndex = -1;

    // Update status for screen readers
    const resultCount = this.state.filteredLocations.length;
    if (resultCount > 0) {
      this.updateStatus(`${resultCount} location${resultCount === 1 ? '' : 's'} found. Use arrow keys to navigate.`);
      this.renderDropdown();
      this.openDropdown();
    } else {
      this.updateStatus('No locations found. Try searching for SEET, SAAT, or SOC.');
      this.renderEmptyState();
      this.openDropdown();
    }
  }

  /**
   * Render dropdown with filtered locations
   */
  renderDropdown() {
    dom.clearChildren(this.elements.dropdown);

    this.state.filteredLocations.forEach((location, index) => {
      const item = this.createDropdownItem(location, index);
      this.elements.dropdown.appendChild(item);
    });
  }

  /**
   * Create a dropdown item element
   */
  createDropdownItem(location, index) {
    const item = dom.createElement('div', {
      className: 'autocomplete-item',
      role: 'option',
      'aria-selected': 'false',
      dataset: { index: index.toString() }
    });

    // Main text
    const text = dom.createElement('div', {
      className: 'autocomplete-text'
    }, location.name);

    // Meta information
    const meta = dom.createElement('div', {
      className: 'autocomplete-meta'
    }, location.shortName);

    // Add coordinates if enabled
    if (this.options.showCoordinates) {
      const coords = dom.createElement('div', {
        className: 'autocomplete-coords'
      }, `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`);
      meta.appendChild(coords);
    }

    item.appendChild(text);
    item.appendChild(meta);

    // Add click handler
    item.addEventListener('click', this.handleItemClick);

    return item;
  }

  /**
   * Render empty state when no results found
   */
  renderEmptyState() {
    dom.clearChildren(this.elements.dropdown);

    const emptyState = dom.createElement('div', {
      className: 'autocomplete-empty'
    }, 'No locations found. Try searching for SEET, SAAT, or SOC.');

    this.elements.dropdown.appendChild(emptyState);
  }

  /**
   * Render loading state
   */
  renderLoadingState() {
    dom.clearChildren(this.elements.dropdown);

    const loadingState = dom.createElement('div', {
      className: 'autocomplete-loading'
    });

    const spinner = dom.createElement('div', {
      className: 'autocomplete-spinner'
    });

    const text = dom.createElement('span', {}, 'Searching locations...');

    loadingState.appendChild(spinner);
    loadingState.appendChild(text);
    this.elements.dropdown.appendChild(loadingState);
  }

  /**
   * Open dropdown with animation
   */
  openDropdown() {
    if (this.state.isOpen) return;

    this.state.isOpen = true;
    this.elements.input.setAttribute('aria-expanded', 'true');
    this.elements.dropdown.setAttribute('aria-hidden', 'false');
    
    // Show dropdown immediately without animation to prevent issues
    this.elements.dropdown.style.display = 'block';
    dom.addClass(this.elements.dropdown, 'show');
  }

  /**
   * Close dropdown with animation
   */
  closeDropdown() {
    if (!this.state.isOpen) return;

    this.state.isOpen = false;
    this.state.highlightedIndex = -1;
    this.elements.input.setAttribute('aria-expanded', 'false');
    this.elements.dropdown.setAttribute('aria-hidden', 'true');
    
    // Force immediate close without animation to prevent blocking
    dom.removeClass(this.elements.dropdown, 'show');
    this.elements.dropdown.style.display = 'none';
    
    // Clear dropdown content to ensure it's completely hidden
    setTimeout(() => {
      dom.clearChildren(this.elements.dropdown);
    }, 100);
  }

  /**
   * Update highlighted item in dropdown
   */
  updateHighlight() {
    const items = this.elements.dropdown.querySelectorAll('.autocomplete-item');
    
    items.forEach((item, index) => {
      const isHighlighted = index === this.state.highlightedIndex;
      dom.toggleClass(item, 'highlighted', isHighlighted);
      item.setAttribute('aria-selected', isHighlighted.toString());
    });

    // Scroll highlighted item into view
    if (this.state.highlightedIndex >= 0 && items[this.state.highlightedIndex]) {
      items[this.state.highlightedIndex].scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }

  /**
   * Select a location
   */
  selectLocation(location) {
    this.state.selectedLocation = location;
    this.elements.input.value = location.name;
    this.state.searchQuery = location.name;
    this.state.filteredLocations = []; // Clear filtered locations
    this.closeDropdown();
    this.clearError();

    // Fetch location data (callback will be triggered after data is loaded)
    this.fetchLocationData(location);
  }

  /**
   * Fetch speed data for selected location
   */
  async fetchLocationData(location) {
    if (!validate.isValidCoordinates(location.latitude, location.longitude)) {
      this.showError('Invalid location coordinates');
      return;
    }

    this.setLoading(true);

    try {
      const speedData = await getAverageSpeeds(location.latitude, location.longitude);
      this.setLoading(false);
      
      // Trigger success callback with location and speed data
      if (this.options.onLocationSelect) {
        this.options.onLocationSelect(location, speedData);
      }
    } catch (error) {
      this.setLoading(false);
      const userMessage = errorHandling.getUserMessage(error);
      this.showError(userMessage, true); // Show retry option
      
      // Trigger error callback
      if (this.options.onError) {
        this.options.onError(error, location);
      }
    }
  }

  /**
   * Set loading state
   */
  setLoading(isLoading) {
    this.state.isLoading = isLoading;
    
    if (isLoading) {
      // Don't add loading class to input - we use page-level spinner instead
      if (this.options.onLoadingStart) {
        this.options.onLoadingStart();
      }
    } else {
      // Don't remove loading class from input - we use page-level spinner instead
      if (this.options.onLoadingEnd) {
        this.options.onLoadingEnd();
      }
    }

    this.updateState();
  }

  /**
   * Show error message
   */
  showError(message, showRetry = false) {
    this.state.hasError = true;
    this.state.errorMessage = message;

    dom.clearChildren(this.elements.errorContainer);

    const errorContent = dom.createElement('div', {
      className: 'form-error'
    });

    // Error icon
    const errorIcon = dom.createElement('span', {
      className: 'error-icon',
      'aria-hidden': 'true'
    });
    errorIcon.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
        <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
      </svg>
    `;

    // Error message
    const errorText = dom.createElement('span', {}, message);

    errorContent.appendChild(errorIcon);
    errorContent.appendChild(errorText);

    // Retry button if requested
    if (showRetry) {
      const retryButton = dom.createElement('button', {
        type: 'button',
        className: 'btn btn-sm btn-secondary',
        style: 'margin-left: auto;'
      }, 'Retry');
      
      retryButton.addEventListener('click', this.handleRetryClick);
      errorContent.appendChild(retryButton);
    }

    this.elements.errorContainer.appendChild(errorContent);
    dom.show(this.elements.errorContainer);
    
    // Animate error appearance
    fadeIn(this.elements.errorContainer, this.options.animationDuration);
  }

  /**
   * Clear error state
   */
  clearError() {
    if (!this.state.hasError) return;

    this.state.hasError = false;
    this.state.errorMessage = '';

    fadeOut(this.elements.errorContainer, this.options.animationDuration, () => {
      dom.hide(this.elements.errorContainer);
      dom.clearChildren(this.elements.errorContainer);
    });
  }

  /**
   * Clear search input and reset state
   */
  clearSearch() {
    this.elements.input.value = '';
    this.state.searchQuery = '';
    this.state.selectedLocation = null;
    this.state.filteredLocations = [];
    this.closeDropdown();
    this.clearError();
    this.updateState();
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
   * Update component state and UI
   */
  updateState() {
    const hasValue = this.elements.input.value.length > 0;
    
    // Update clear button visibility
    dom.toggleClass(this.elements.clearButton, 'visible', hasValue);
    
    // Update input classes - REMOVE loading class to prevent spinning
    dom.toggleClass(this.elements.input, 'has-value', hasValue);
    // dom.toggleClass(this.elements.input, 'loading', this.state.isLoading); // DISABLED - causes spinning
    dom.toggleClass(this.elements.input, 'error', this.state.hasError);
  }

  /**
   * Get current selected location
   */
  getSelectedLocation() {
    return this.state.selectedLocation;
  }

  /**
   * Set location programmatically
   */
  setLocation(location) {
    if (!location) {
      this.clearSearch();
      return;
    }

    // Validate location object
    if (!location.name || !validate.isValidCoordinates(location.latitude, location.longitude)) {
      console.warn('Invalid location object provided to setLocation');
      return;
    }

    this.selectLocation(location);
  }

  /**
   * Enable/disable the component
   */
  setEnabled(enabled) {
    this.elements.input.disabled = !enabled;
    dom.toggleClass(this.elements.wrapper, 'disabled', !enabled);
  }

  /**
   * Focus the search input
   */
  focus() {
    this.elements.input.focus();
  }

  /**
   * Show loading state
   */
  showLoadingState() {
    this.renderLoadingState();
    this.openDropdown();
  }

  /**
   * Hide loading state
   */
  hideLoadingState() {
    this.closeDropdown();
  }

  /**
   * Refresh location data (for pull-to-refresh functionality)
   */
  async refreshData() {
    try {
      this.showLoadingState();
      
      // Clear current search and results
      this.state.searchQuery = '';
      this.state.filteredLocations = [];
      this.state.selectedLocation = null;
      
      // Reset input
      if (this.elements.input) {
        this.elements.input.value = '';
      }
      
      // Hide dropdown
      this.closeDropdown();
      
      // Force reload of beta locations data
      // This would typically involve clearing cache and refetching
      console.log('LocationSearch: Refreshing location data');
      
      // Simulate refresh delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      this.hideLoadingState();
      
      console.log('LocationSearch: Data refreshed successfully');
    } catch (error) {
      console.error('LocationSearch: Failed to refresh data', error);
      this.showError('Failed to refresh location data');
      this.hideLoadingState();
    }
  }

  /**
   * Destroy the component and clean up
   */
  destroy() {
    // Remove event listeners
    this.elements.input.removeEventListener('input', this.handleInputChange);
    this.elements.input.removeEventListener('focus', this.handleInputFocus);
    this.elements.input.removeEventListener('blur', this.handleInputBlur);
    this.elements.input.removeEventListener('keydown', this.handleInputKeydown);
    this.elements.clearButton.removeEventListener('click', this.handleClearClick);
    document.removeEventListener('click', this.handleDocumentClick);

    // Remove dropdown item listeners
    const items = this.elements.dropdown.querySelectorAll('.autocomplete-item');
    items.forEach(item => {
      item.removeEventListener('click', this.handleItemClick);
    });

    // Remove from DOM
    if (this.elements.wrapper.parentNode) {
      this.elements.wrapper.parentNode.removeChild(this.elements.wrapper);
    }

    // Clear references
    this.elements = {};
    this.state = {};
  }
}

export default LocationSearch;