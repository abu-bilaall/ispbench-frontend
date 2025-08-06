/**
 * Error Boundary System for JavaScript Errors
 * 
 * Provides comprehensive error handling, logging, and user feedback
 * for unhandled JavaScript errors and promise rejections.
 */

import { screenReader } from './accessibility.js';
import { dom } from './helpers.js';

/**
 * Error types for categorization
 */
export const ErrorTypes = {
  JAVASCRIPT: 'javascript',
  NETWORK: 'network',
  VALIDATION: 'validation',
  PERMISSION: 'permission',
  TIMEOUT: 'timeout',
  UNKNOWN: 'unknown'
};

/**
 * Error severity levels
 */
export const ErrorSeverity = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

/**
 * Global error boundary class
 */
export class ErrorBoundary {
  constructor(options = {}) {
    this.options = {
      enableLogging: true,
      enableUserNotification: true,
      enableRetry: true,
      maxRetries: 3,
      retryDelay: 1000,
      fallbackUI: true,
      onError: null,
      onRetry: null,
      onFallback: null,
      ...options
    };

    this.errorCount = 0;
    this.errorHistory = [];
    this.retryAttempts = new Map();
    this.fallbackActive = false;
    this.errorContainer = null;

    this.init();
  }

  /**
   * Initialize error boundary
   */
  init() {
    this.setupGlobalErrorHandlers();
    this.createErrorContainer();
    this.setupPerformanceMonitoring();
  }

  /**
   * Set up global error handlers
   */
  setupGlobalErrorHandlers() {
    // Handle JavaScript errors
    window.addEventListener('error', (event) => {
      this.handleError({
        type: ErrorTypes.JAVASCRIPT,
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error,
        severity: ErrorSeverity.HIGH,
        context: 'Global JavaScript Error'
      });
    });

    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError({
        type: ErrorTypes.JAVASCRIPT,
        message: event.reason?.message || 'Unhandled Promise Rejection',
        error: event.reason,
        severity: ErrorSeverity.HIGH,
        context: 'Unhandled Promise Rejection'
      });
    });

    // Handle resource loading errors
    window.addEventListener('error', (event) => {
      if (event.target !== window) {
        this.handleError({
          type: ErrorTypes.NETWORK,
          message: `Failed to load resource: ${event.target.src || event.target.href}`,
          element: event.target,
          severity: ErrorSeverity.MEDIUM,
          context: 'Resource Loading Error'
        });
      }
    }, true);
  }

  /**
   * Create error notification container
   */
  createErrorContainer() {
    this.errorContainer = dom.createElement('div', {
      id: 'error-boundary-container',
      className: 'error-boundary-container',
      style: 'display: none;',
      role: 'alert',
      'aria-live': 'assertive'
    });

    document.body.appendChild(this.errorContainer);
  }

  /**
   * Set up performance monitoring for error detection
   */
  setupPerformanceMonitoring() {
    // Monitor for performance issues that might indicate errors
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.entryType === 'measure' && entry.duration > 5000) {
              this.handleError({
                type: ErrorTypes.UNKNOWN,
                message: `Performance issue detected: ${entry.name} took ${entry.duration}ms`,
                severity: ErrorSeverity.LOW,
                context: 'Performance Monitoring'
              });
            }
          });
        });

        observer.observe({ entryTypes: ['measure'] });
      } catch (error) {
        console.warn('Performance monitoring not available:', error);
      }
    }
  }

  /**
   * Handle error with comprehensive processing
   * @param {Object} errorInfo - Error information object
   */
  handleError(errorInfo) {
    try {
      this.errorCount++;
      
      // Create standardized error object
      const standardizedError = this.standardizeError(errorInfo);
      
      // Log error if enabled
      if (this.options.enableLogging) {
        this.logError(standardizedError);
      }

      // Add to error history
      this.errorHistory.push({
        ...standardizedError,
        timestamp: Date.now(),
        id: this.generateErrorId()
      });

      // Limit error history size
      if (this.errorHistory.length > 50) {
        this.errorHistory = this.errorHistory.slice(-50);
      }

      // Determine if error should trigger fallback UI
      if (this.shouldShowFallback(standardizedError)) {
        this.showFallbackUI(standardizedError);
      }

      // Show user notification if enabled
      if (this.options.enableUserNotification && this.shouldNotifyUser(standardizedError)) {
        this.showErrorNotification(standardizedError);
      }

      // Trigger callback if provided
      if (this.options.onError) {
        this.options.onError(standardizedError);
      }

      // Announce critical errors to screen readers
      if (standardizedError.severity === ErrorSeverity.CRITICAL) {
        screenReader.announceUrgent(`Critical error occurred: ${this.getUserFriendlyMessage(standardizedError)}`);
      }

    } catch (handlingError) {
      // Prevent infinite error loops
      console.error('Error in error handler:', handlingError);
    }
  }

  /**
   * Standardize error information
   * @param {Object} errorInfo - Raw error information
   * @returns {Object} Standardized error object
   */
  standardizeError(errorInfo) {
    return {
      type: errorInfo.type || ErrorTypes.UNKNOWN,
      message: errorInfo.message || 'Unknown error occurred',
      stack: errorInfo.error?.stack || null,
      filename: errorInfo.filename || null,
      lineno: errorInfo.lineno || null,
      colno: errorInfo.colno || null,
      severity: errorInfo.severity || ErrorSeverity.MEDIUM,
      context: errorInfo.context || 'Unknown Context',
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: Date.now(),
      retryable: this.isRetryable(errorInfo)
    };
  }

  /**
   * Determine if error is retryable
   * @param {Object} errorInfo - Error information
   * @returns {boolean} True if error can be retried
   */
  isRetryable(errorInfo) {
    const retryableTypes = [ErrorTypes.NETWORK, ErrorTypes.TIMEOUT];
    const retryableMessages = [
      'fetch',
      'network',
      'timeout',
      'connection',
      'server'
    ];

    if (retryableTypes.includes(errorInfo.type)) {
      return true;
    }

    const message = (errorInfo.message || '').toLowerCase();
    return retryableMessages.some(keyword => message.includes(keyword));
  }

  /**
   * Log error with detailed information
   * @param {Object} error - Standardized error object
   */
  logError(error) {
    const logLevel = this.getLogLevel(error.severity);
    const logMessage = `[${error.type.toUpperCase()}] ${error.message}`;
    
    console[logLevel](logMessage, {
      context: error.context,
      stack: error.stack,
      location: error.filename ? `${error.filename}:${error.lineno}:${error.colno}` : null,
      timestamp: new Date(error.timestamp).toISOString(),
      userAgent: error.userAgent,
      url: error.url
    });

    // Send to external logging service if configured
    this.sendToLoggingService(error);
  }

  /**
   * Get appropriate console log level for error severity
   * @param {string} severity - Error severity
   * @returns {string} Console method name
   */
  getLogLevel(severity) {
    switch (severity) {
      case ErrorSeverity.LOW:
        return 'info';
      case ErrorSeverity.MEDIUM:
        return 'warn';
      case ErrorSeverity.HIGH:
      case ErrorSeverity.CRITICAL:
        return 'error';
      default:
        return 'log';
    }
  }

  /**
   * Send error to external logging service
   * @param {Object} error - Error object
   */
  sendToLoggingService(error) {
    // This would integrate with services like Sentry, LogRocket, etc.
    // For now, we'll just store in localStorage for debugging
    try {
      const errorLogs = JSON.parse(localStorage.getItem('errorLogs') || '[]');
      errorLogs.push({
        ...error,
        id: this.generateErrorId()
      });
      
      // Keep only last 100 errors
      if (errorLogs.length > 100) {
        errorLogs.splice(0, errorLogs.length - 100);
      }
      
      localStorage.setItem('errorLogs', JSON.stringify(errorLogs));
    } catch (storageError) {
      console.warn('Failed to store error log:', storageError);
    }
  }

  /**
   * Determine if fallback UI should be shown
   * @param {Object} error - Error object
   * @returns {boolean} True if fallback should be shown
   */
  shouldShowFallback(error) {
    if (!this.options.fallbackUI || this.fallbackActive) {
      return false;
    }

    // Show fallback for critical errors or multiple high-severity errors
    return error.severity === ErrorSeverity.CRITICAL || 
           (error.severity === ErrorSeverity.HIGH && this.errorCount >= 3);
  }

  /**
   * Show fallback UI for critical errors
   * @param {Object} error - Error object
   */
  showFallbackUI(error) {
    this.fallbackActive = true;

    // Create fallback UI
    const fallbackContainer = dom.createElement('div', {
      className: 'error-fallback-ui',
      role: 'alert'
    });

    const fallbackContent = `
      <div class="error-fallback-content">
        <div class="error-fallback-icon">
          <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
        </div>
        <h2 class="error-fallback-title">Something went wrong</h2>
        <p class="error-fallback-message">
          We're experiencing technical difficulties. Please try refreshing the page or contact support if the problem persists.
        </p>
        <div class="error-fallback-actions">
          <button type="button" class="btn btn-primary" id="error-fallback-refresh">
            Refresh Page
          </button>
          <button type="button" class="btn btn-secondary" id="error-fallback-report">
            Report Issue
          </button>
        </div>
        <details class="error-fallback-details">
          <summary>Technical Details</summary>
          <pre class="error-fallback-stack">${error.message}\n${error.stack || 'No stack trace available'}</pre>
        </details>
      </div>
    `;

    fallbackContainer.innerHTML = fallbackContent;

    // Add event listeners
    const refreshBtn = fallbackContainer.querySelector('#error-fallback-refresh');
    const reportBtn = fallbackContainer.querySelector('#error-fallback-report');

    refreshBtn.addEventListener('click', () => {
      window.location.reload();
    });

    reportBtn.addEventListener('click', () => {
      this.reportError(error);
    });

    // Replace main content with fallback
    const mainContent = document.querySelector('main') || document.body;
    mainContent.innerHTML = '';
    mainContent.appendChild(fallbackContainer);

    // Trigger callback
    if (this.options.onFallback) {
      this.options.onFallback(error);
    }

    // Announce to screen readers
    screenReader.announceUrgent('The application has encountered a critical error. Please refresh the page or report the issue.');
  }

  /**
   * Determine if user should be notified of error
   * @param {Object} error - Error object
   * @returns {boolean} True if user should be notified
   */
  shouldNotifyUser(error) {
    // Don't notify for low severity errors or resource loading errors
    if (error.severity === ErrorSeverity.LOW || 
        (error.type === ErrorTypes.NETWORK && error.context === 'Resource Loading Error')) {
      return false;
    }

    // Don't spam notifications
    const recentErrors = this.errorHistory.filter(e => 
      Date.now() - e.timestamp < 5000 && e.type === error.type
    );
    
    return recentErrors.length <= 2;
  }

  /**
   * Show error notification to user
   * @param {Object} error - Error object
   */
  showErrorNotification(error) {
    const notification = dom.createElement('div', {
      className: `error-notification error-${error.severity}`,
      role: 'alert'
    });

    const userMessage = this.getUserFriendlyMessage(error);
    const canRetry = error.retryable && this.options.enableRetry;

    const notificationContent = `
      <div class="error-notification-content">
        <div class="error-notification-icon">
          <svg viewBox="0 0 20 20" fill="currentColor" width="20" height="20">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
          </svg>
        </div>
        <div class="error-notification-message">
          <strong>Error:</strong> ${userMessage}
        </div>
        <div class="error-notification-actions">
          ${canRetry ? '<button type="button" class="btn btn-sm btn-secondary error-retry-btn">Retry</button>' : ''}
          <button type="button" class="btn btn-sm btn-ghost error-dismiss-btn">Dismiss</button>
        </div>
      </div>
    `;

    notification.innerHTML = notificationContent;

    // Add event listeners
    const retryBtn = notification.querySelector('.error-retry-btn');
    const dismissBtn = notification.querySelector('.error-dismiss-btn');

    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        this.retryOperation(error);
        this.dismissNotification(notification);
      });
    }

    dismissBtn.addEventListener('click', () => {
      this.dismissNotification(notification);
    });

    // Show notification
    this.errorContainer.appendChild(notification);
    dom.show(this.errorContainer);

    // Auto-dismiss after delay
    setTimeout(() => {
      if (notification.parentNode) {
        this.dismissNotification(notification);
      }
    }, error.severity === ErrorSeverity.CRITICAL ? 10000 : 5000);

    // Announce to screen readers
    screenReader.announce(`Error notification: ${userMessage}`);
  }

  /**
   * Get user-friendly error message
   * @param {Object} error - Error object
   * @returns {string} User-friendly message
   */
  getUserFriendlyMessage(error) {
    const message = error.message.toLowerCase();

    if (error.type === ErrorTypes.NETWORK) {
      if (message.includes('fetch') || message.includes('network')) {
        return 'Unable to connect to the server. Please check your internet connection.';
      }
      if (message.includes('timeout')) {
        return 'The request timed out. Please try again.';
      }
      return 'Network error occurred. Please try again.';
    }

    if (error.type === ErrorTypes.PERMISSION) {
      return 'Permission denied. Please check your browser settings.';
    }

    if (error.type === ErrorTypes.VALIDATION) {
      return 'Invalid data provided. Please check your input.';
    }

    if (message.includes('script error')) {
      return 'A script error occurred. Please refresh the page.';
    }

    if (message.includes('out of memory')) {
      return 'The application is using too much memory. Please refresh the page.';
    }

    return 'An unexpected error occurred. Please try again.';
  }

  /**
   * Retry failed operation
   * @param {Object} error - Error object
   */
  retryOperation(error) {
    const errorId = error.id || this.generateErrorId();
    const currentAttempts = this.retryAttempts.get(errorId) || 0;

    if (currentAttempts >= this.options.maxRetries) {
      this.showErrorNotification({
        ...error,
        message: 'Maximum retry attempts reached. Please refresh the page.',
        retryable: false
      });
      return;
    }

    this.retryAttempts.set(errorId, currentAttempts + 1);

    // Trigger retry callback
    if (this.options.onRetry) {
      this.options.onRetry(error, currentAttempts + 1);
    }

    // Implement exponential backoff
    const delay = this.options.retryDelay * Math.pow(2, currentAttempts);
    
    setTimeout(() => {
      // This would typically re-execute the failed operation
      // For now, we'll just log the retry attempt
      console.log(`Retrying operation after error: ${error.message} (attempt ${currentAttempts + 1})`);
    }, delay);
  }

  /**
   * Dismiss error notification
   * @param {HTMLElement} notification - Notification element
   */
  dismissNotification(notification) {
    if (notification && notification.parentNode) {
      notification.style.opacity = '0';
      notification.style.transform = 'translateX(100%)';
      
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
        
        // Hide container if no more notifications
        if (this.errorContainer.children.length === 0) {
          dom.hide(this.errorContainer);
        }
      }, 300);
    }
  }

  /**
   * Report error to support system
   * @param {Object} error - Error object
   */
  reportError(error) {
    // This would typically send error to a support system
    const reportData = {
      error: error,
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: Date.now(),
      errorHistory: this.errorHistory.slice(-5) // Last 5 errors for context
    };

    console.log('Error report generated:', reportData);
    
    // For now, copy to clipboard for manual reporting
    if (navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(reportData, null, 2))
        .then(() => {
          alert('Error details copied to clipboard. Please paste this information when reporting the issue.');
        })
        .catch(() => {
          alert('Unable to copy error details. Please take a screenshot of the technical details.');
        });
    }
  }

  /**
   * Generate unique error ID
   * @returns {string} Unique error ID
   */
  generateErrorId() {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get error statistics
   * @returns {Object} Error statistics
   */
  getErrorStats() {
    const now = Date.now();
    const last24Hours = this.errorHistory.filter(e => now - e.timestamp < 24 * 60 * 60 * 1000);
    const lastHour = this.errorHistory.filter(e => now - e.timestamp < 60 * 60 * 1000);

    return {
      totalErrors: this.errorCount,
      errorsLast24Hours: last24Hours.length,
      errorsLastHour: lastHour.length,
      errorsByType: this.getErrorsByType(),
      errorsBySeverity: this.getErrorsBySeverity(),
      mostCommonErrors: this.getMostCommonErrors()
    };
  }

  /**
   * Get errors grouped by type
   * @returns {Object} Errors by type
   */
  getErrorsByType() {
    return this.errorHistory.reduce((acc, error) => {
      acc[error.type] = (acc[error.type] || 0) + 1;
      return acc;
    }, {});
  }

  /**
   * Get errors grouped by severity
   * @returns {Object} Errors by severity
   */
  getErrorsBySeverity() {
    return this.errorHistory.reduce((acc, error) => {
      acc[error.severity] = (acc[error.severity] || 0) + 1;
      return acc;
    }, {});
  }

  /**
   * Get most common error messages
   * @returns {Array} Most common errors
   */
  getMostCommonErrors() {
    const errorCounts = this.errorHistory.reduce((acc, error) => {
      acc[error.message] = (acc[error.message] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(errorCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([message, count]) => ({ message, count }));
  }

  /**
   * Clear error history
   */
  clearErrorHistory() {
    this.errorHistory = [];
    this.retryAttempts.clear();
    this.errorCount = 0;
    localStorage.removeItem('errorLogs');
  }

  /**
   * Destroy error boundary
   */
  destroy() {
    // Remove event listeners
    window.removeEventListener('error', this.handleError);
    window.removeEventListener('unhandledrejection', this.handleError);

    // Remove error container
    if (this.errorContainer && this.errorContainer.parentNode) {
      this.errorContainer.parentNode.removeChild(this.errorContainer);
    }

    // Clear data
    this.clearErrorHistory();
  }
}

// Create global error boundary instance
export const globalErrorBoundary = new ErrorBoundary({
  enableLogging: true,
  enableUserNotification: true,
  enableRetry: true,
  fallbackUI: true
});

// Export utility functions for manual error handling
export const errorBoundary = {
  /**
   * Wrap function with error boundary
   * @param {Function} fn - Function to wrap
   * @param {Object} context - Error context
   * @returns {Function} Wrapped function
   */
  wrap(fn, context = {}) {
    return function(...args) {
      try {
        const result = fn.apply(this, args);
        
        // Handle promises
        if (result && typeof result.catch === 'function') {
          return result.catch(error => {
            globalErrorBoundary.handleError({
              type: ErrorTypes.JAVASCRIPT,
              message: error.message,
              error: error,
              severity: ErrorSeverity.MEDIUM,
              context: context.name || 'Wrapped Function'
            });
            throw error;
          });
        }
        
        return result;
      } catch (error) {
        globalErrorBoundary.handleError({
          type: ErrorTypes.JAVASCRIPT,
          message: error.message,
          error: error,
          severity: ErrorSeverity.MEDIUM,
          context: context.name || 'Wrapped Function'
        });
        throw error;
      }
    };
  },

  /**
   * Handle async function with error boundary
   * @param {Function} asyncFn - Async function
   * @param {Object} context - Error context
   * @returns {Function} Wrapped async function
   */
  async(asyncFn, context = {}) {
    return async function(...args) {
      try {
        return await asyncFn.apply(this, args);
      } catch (error) {
        globalErrorBoundary.handleError({
          type: ErrorTypes.JAVASCRIPT,
          message: error.message,
          error: error,
          severity: ErrorSeverity.MEDIUM,
          context: context.name || 'Async Function'
        });
        throw error;
      }
    };
  },

  /**
   * Report custom error
   * @param {Object} errorInfo - Error information
   */
  reportError(errorInfo) {
    globalErrorBoundary.handleError(errorInfo);
  }
};

export default ErrorBoundary;