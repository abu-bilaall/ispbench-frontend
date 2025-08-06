/**
 * Enhanced Modal Component
 * 
 * Features:
 * - Accessibility with ARIA compliance and keyboard navigation
 * - Focus management and screen reader support
 * - Backdrop blur effects with smooth transitions
 * - Mobile-specific bottom sheet variant
 * - Swipe-to-dismiss functionality for mobile
 * - Multiple modal types and sizes
 */

import { screenReader, focusManager, AriaHelper } from '../utils/accessibility.js';

class Modal {
  constructor(options = {}) {
    this.options = {
      size: 'md', // sm, md, lg, xl, full
      type: 'default', // default, info, success, warning, error
      variant: 'center', // center, bottom-sheet, drawer-left, drawer-right
      backdrop: true,
      keyboard: true,
      focus: true,
      swipeToDismiss: true,
      autoDetectMobile: true,
      closeOnBackdrop: true,
      closeOnEscape: true,
      animation: true,
      ...options
    };

    this.isOpen = false;
    this.backdrop = null;
    this.modal = null;
    this.previousFocus = null;
    this.focusableElements = [];
    this.firstFocusable = null;
    this.lastFocusable = null;

    // Touch/swipe handling
    this.touchStartY = 0;
    this.touchCurrentY = 0;
    this.isDragging = false;
    this.dragThreshold = 100;

    // Bind methods
    this.handleKeydown = this.handleKeydown.bind(this);
    this.handleBackdropClick = this.handleBackdropClick.bind(this);
    this.handleTouchStart = this.handleTouchStart.bind(this);
    this.handleTouchMove = this.handleTouchMove.bind(this);
    this.handleTouchEnd = this.handleTouchEnd.bind(this);
    this.handleResize = this.handleResize.bind(this);

    this.init();
  }

  init() {
    this.createModal();
    this.setupEventListeners();

    // Auto-detect mobile and switch to bottom sheet
    if (this.options.autoDetectMobile && this.isMobile()) {
      this.options.variant = 'bottom-sheet';
    }
  }

  createModal() {
    // Create backdrop
    this.backdrop = document.createElement('div');
    this.backdrop.className = `modal-backdrop ${this.options.type !== 'default' ? `modal-${this.options.type}` : ''}`;
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.backdrop.tabIndex = -1;

    // Create modal container
    this.modal = document.createElement('div');
    this.modal.className = this.getModalClasses();
    this.modal.setAttribute('role', 'document');

    // Create modal structure
    this.modal.innerHTML = `
      <div class="modal-header">
        <div class="modal-title-container">
          <h2 class="modal-title" id="modal-title-${this.generateId()}"></h2>
          <p class="modal-subtitle" id="modal-subtitle-${this.generateId()}" style="display: none;"></p>
        </div>
        <button type="button" class="modal-close" aria-label="Close modal">
          <svg class="modal-close-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="modal-body" id="modal-body-${this.generateId()}"></div>
      <div class="modal-footer" style="display: none;"></div>
    `;

    this.backdrop.appendChild(this.modal);

    // Set ARIA attributes
    const titleId = this.modal.querySelector('.modal-title').id;
    const bodyId = this.modal.querySelector('.modal-body').id;
    this.backdrop.setAttribute('aria-labelledby', titleId);
    this.backdrop.setAttribute('aria-describedby', bodyId);
  }

  getModalClasses() {
    const classes = ['modal'];

    // Size
    classes.push(`modal-${this.options.size}`);

    // Variant
    if (this.options.variant === 'bottom-sheet') {
      classes.push('modal-bottom-sheet');
    } else if (this.options.variant === 'drawer-left') {
      classes.push('modal-drawer');
    } else if (this.options.variant === 'drawer-right') {
      classes.push('modal-drawer', 'right');
    } else {
      classes.push('modal-center');
    }

    return classes.join(' ');
  }

  setupEventListeners() {
    // Close button
    const closeBtn = this.modal.querySelector('.modal-close');
    closeBtn.addEventListener('click', () => this.hide());

    // Backdrop click
    if (this.options.closeOnBackdrop) {
      this.backdrop.addEventListener('click', this.handleBackdropClick);
    }

    // Keyboard events
    if (this.options.keyboard) {
      document.addEventListener('keydown', this.handleKeydown);
    }

    // Touch events for swipe-to-dismiss
    if (this.options.swipeToDismiss && (this.options.variant === 'bottom-sheet' || this.isMobile())) {
      this.modal.addEventListener('touchstart', this.handleTouchStart, { passive: true });
      this.modal.addEventListener('touchmove', this.handleTouchMove, { passive: false });
      this.modal.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    }

    // Resize events
    window.addEventListener('resize', this.handleResize);
  }

  show(content = '', title = '', subtitle = '') {
    if (this.isOpen) return;

    // Store current focus using focusManager
    focusManager.saveFocus();

    // Set content
    this.setTitle(title);
    this.setSubtitle(subtitle);
    this.setContent(content);

    // Add to DOM
    document.body.appendChild(this.backdrop);

    // Prevent body scroll
    this.preventBodyScroll();

    // Announce modal opening to screen readers
    if (title) {
      screenReader.announce(`Dialog opened: ${title}`);
    } else {
      screenReader.announce('Dialog opened');
    }

    // Show modal with animation
    requestAnimationFrame(() => {
      this.backdrop.classList.add('show');
      this.backdrop.setAttribute('aria-hidden', 'false');
      this.isOpen = true;

      // Focus management
      if (this.options.focus) {
        this.setupFocusManagement();
        this.focusFirstElement();
      }

      // Dispatch show event
      this.dispatchEvent('modal:show');
    });

    return this;
  }

  hide() {
    if (!this.isOpen) return;

    // Announce modal closing to screen readers
    screenReader.announce('Dialog closed');

    // Hide modal with animation
    this.backdrop.classList.remove('show');
    this.backdrop.setAttribute('aria-hidden', 'true');

    // Wait for animation to complete
    const animationDuration = this.options.animation ? 300 : 0;
    setTimeout(() => {
      // Remove from DOM
      if (this.backdrop.parentNode) {
        document.body.removeChild(this.backdrop);
      }

      // Restore body scroll
      this.restoreBodyScroll();

      // Restore focus using focusManager
      if (this.options.focus) {
        focusManager.restoreFocus();
      }

      this.isOpen = false;

      // Dispatch hide event
      this.dispatchEvent('modal:hide');
    }, animationDuration);

    return this;
  }

  setTitle(title) {
    const titleElement = this.modal.querySelector('.modal-title');
    titleElement.textContent = title;
    titleElement.style.display = title ? 'block' : 'none';
    return this;
  }

  setSubtitle(subtitle) {
    const subtitleElement = this.modal.querySelector('.modal-subtitle');
    subtitleElement.textContent = subtitle;
    subtitleElement.style.display = subtitle ? 'block' : 'none';
    return this;
  }

  setContent(content) {
    const bodyElement = this.modal.querySelector('.modal-body');

    if (typeof content === 'string') {
      bodyElement.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      bodyElement.innerHTML = '';
      bodyElement.appendChild(content);
    }

    return this;
  }

  setFooter(content) {
    const footerElement = this.modal.querySelector('.modal-footer');

    if (content) {
      if (typeof content === 'string') {
        footerElement.innerHTML = content;
      } else if (content instanceof HTMLElement) {
        footerElement.innerHTML = '';
        footerElement.appendChild(content);
      }
      footerElement.style.display = 'flex';
    } else {
      footerElement.style.display = 'none';
    }

    return this;
  }

  // Focus Management
  setupFocusManagement() {
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ];

    this.focusableElements = Array.from(
      this.modal.querySelectorAll(focusableSelectors.join(', '))
    );

    this.firstFocusable = this.focusableElements[0];
    this.lastFocusable = this.focusableElements[this.focusableElements.length - 1];
  }

  focusFirstElement() {
    if (this.firstFocusable) {
      this.firstFocusable.focus();
    } else {
      this.modal.focus();
    }
  }

  // Event Handlers
  handleKeydown(event) {
    if (!this.isOpen) return;

    switch (event.key) {
      case 'Escape':
        if (this.options.closeOnEscape) {
          event.preventDefault();
          this.hide();
        }
        break;

      case 'Tab':
        this.handleTabNavigation(event);
        break;
    }
  }

  handleTabNavigation(event) {
    if (this.focusableElements.length === 0) return;

    if (event.shiftKey) {
      // Shift + Tab (backward)
      if (document.activeElement === this.firstFocusable) {
        event.preventDefault();
        this.lastFocusable.focus();
      }
    } else {
      // Tab (forward)
      if (document.activeElement === this.lastFocusable) {
        event.preventDefault();
        this.firstFocusable.focus();
      }
    }
  }

  handleBackdropClick(event) {
    if (event.target === this.backdrop) {
      this.hide();
    }
  }

  // Touch/Swipe Handlers
  handleTouchStart(event) {
    if (this.options.variant !== 'bottom-sheet' && !this.isMobile()) return;

    this.touchStartY = event.touches[0].clientY;
    this.isDragging = false;
  }

  handleTouchMove(event) {
    if (this.options.variant !== 'bottom-sheet' && !this.isMobile()) return;

    this.touchCurrentY = event.touches[0].clientY;
    const deltaY = this.touchCurrentY - this.touchStartY;

    // Only allow downward swipes for bottom sheet
    if (deltaY > 0) {
      this.isDragging = true;

      // Prevent default scrolling
      event.preventDefault();

      // Apply transform for visual feedback
      const progress = Math.min(deltaY / this.dragThreshold, 1);
      const transform = `translateY(${deltaY * 0.5}px)`;
      const opacity = 1 - (progress * 0.3);

      this.modal.style.transform = transform;
      this.backdrop.style.opacity = opacity;
    }
  }

  handleTouchEnd(event) {
    if (this.options.variant !== 'bottom-sheet' && !this.isMobile()) return;
    if (!this.isDragging) return;

    const deltaY = this.touchCurrentY - this.touchStartY;

    // Reset styles
    this.modal.style.transform = '';
    this.backdrop.style.opacity = '';

    // Dismiss if dragged far enough
    if (deltaY > this.dragThreshold) {
      this.hide();
    }

    this.isDragging = false;
  }

  handleResize() {
    // Switch to bottom sheet on mobile
    if (this.options.autoDetectMobile && this.isOpen) {
      const shouldBeBottomSheet = this.isMobile();
      const isBottomSheet = this.options.variant === 'bottom-sheet';

      if (shouldBeBottomSheet && !isBottomSheet) {
        this.options.variant = 'bottom-sheet';
        this.modal.className = this.getModalClasses();
      } else if (!shouldBeBottomSheet && isBottomSheet && this.options.autoDetectMobile) {
        this.options.variant = 'center';
        this.modal.className = this.getModalClasses();
      }
    }
  }

  // Utility Methods
  preventBodyScroll() {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = `${scrollbarWidth}px`;
    document.body.classList.add('modal-open');
  }

  restoreBodyScroll() {
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    document.body.classList.remove('modal-open');
  }

  isMobile() {
    return window.innerWidth <= 768 || 'ontouchstart' in window;
  }

  generateId() {
    return Math.random().toString(36).substr(2, 9);
  }

  dispatchEvent(eventName, detail = {}) {
    const event = new CustomEvent(eventName, {
      detail: { modal: this, ...detail }
    });
    document.dispatchEvent(event);
  }

  // Public API Methods
  toggle() {
    return this.isOpen ? this.hide() : this.show();
  }

  destroy() {
    if (this.isOpen) {
      this.hide();
    }

    // Remove event listeners
    document.removeEventListener('keydown', this.handleKeydown);
    window.removeEventListener('resize', this.handleResize);

    // Clean up references
    this.backdrop = null;
    this.modal = null;
    this.previousFocus = null;
    this.focusableElements = [];
  }

  // Static Methods for Quick Modals
  static alert(message, title = 'Alert') {
    const modal = new Modal({
      size: 'sm',
      type: 'info',
      closeOnBackdrop: false
    });

    const content = `<p style="margin: 0; color: var(--text-primary);">${message}</p>`;
    const footer = `<button type="button" class="btn btn-primary modal-ok-btn">OK</button>`;

    modal.show(content, title);
    modal.setFooter(footer);

    // Handle OK button
    const okBtn = modal.modal.querySelector('.modal-ok-btn');
    okBtn.addEventListener('click', () => modal.hide());

    return modal;
  }

  static confirm(message, title = 'Confirm') {
    return new Promise((resolve) => {
      const modal = new Modal({
        size: 'sm',
        type: 'warning',
        closeOnBackdrop: false,
        closeOnEscape: false
      });

      const content = `<p style="margin: 0; color: var(--text-primary);">${message}</p>`;
      const footer = `
        <button type="button" class="btn btn-secondary modal-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-primary modal-confirm-btn">Confirm</button>
      `;

      modal.show(content, title);
      modal.setFooter(footer);

      // Handle buttons
      const cancelBtn = modal.modal.querySelector('.modal-cancel-btn');
      const confirmBtn = modal.modal.querySelector('.modal-confirm-btn');

      cancelBtn.addEventListener('click', () => {
        modal.hide();
        resolve(false);
      });

      confirmBtn.addEventListener('click', () => {
        modal.hide();
        resolve(true);
      });

      // Handle modal close
      document.addEventListener('modal:hide', function handler(event) {
        if (event.detail.modal === modal) {
          document.removeEventListener('modal:hide', handler);
          resolve(false);
        }
      });
    });
  }

  static prompt(message, defaultValue = '', title = 'Input') {
    return new Promise((resolve) => {
      const modal = new Modal({
        size: 'sm',
        type: 'info',
        closeOnBackdrop: false
      });

      const inputId = `modal-input-${modal.generateId()}`;
      const content = `
        <div>
          <p style="margin: 0 0 var(--space-4) 0; color: var(--text-primary);">${message}</p>
          <input type="text" id="${inputId}" class="form-input" value="${defaultValue}" style="width: 100%;">
        </div>
      `;
      const footer = `
        <button type="button" class="btn btn-secondary modal-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-primary modal-ok-btn">OK</button>
      `;

      modal.show(content, title);
      modal.setFooter(footer);

      const input = modal.modal.querySelector(`#${inputId}`);
      const cancelBtn = modal.modal.querySelector('.modal-cancel-btn');
      const okBtn = modal.modal.querySelector('.modal-ok-btn');

      // Focus input and select text
      setTimeout(() => {
        input.focus();
        input.select();
      }, 100);

      // Handle Enter key
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          okBtn.click();
        }
      });

      // Handle buttons
      cancelBtn.addEventListener('click', () => {
        modal.hide();
        resolve(null);
      });

      okBtn.addEventListener('click', () => {
        const value = input.value.trim();
        modal.hide();
        resolve(value);
      });

      // Handle modal close
      document.addEventListener('modal:hide', function handler(event) {
        if (event.detail.modal === modal) {
          document.removeEventListener('modal:hide', handler);
          resolve(null);
        }
      });
    });
  }
}

// Export for use in other modules
export { Modal };
export default Modal;