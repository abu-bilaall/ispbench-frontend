/**
 * Form Validation System
 * 
 * Provides comprehensive form validation with real-time feedback,
 * error messages, and accessibility support.
 */

import { dom } from './helpers.js';
import { fadeIn, fadeOut, getAnimationDuration } from './animations.js';
import { screenReader, AriaHelper } from './accessibility.js';

/**
 * Validation rule types
 */
export const ValidationRules = {
  REQUIRED: 'required',
  EMAIL: 'email',
  URL: 'url',
  PHONE: 'phone',
  NUMBER: 'number',
  MIN_LENGTH: 'minLength',
  MAX_LENGTH: 'maxLength',
  MIN_VALUE: 'minValue',
  MAX_VALUE: 'maxValue',
  PATTERN: 'pattern',
  CUSTOM: 'custom',
  COORDINATES: 'coordinates',
  LOCATION_NAME: 'locationName'
};

/**
 * Validation error types
 */
export const ValidationErrors = {
  REQUIRED: 'This field is required',
  EMAIL: 'Please enter a valid email address',
  URL: 'Please enter a valid URL',
  PHONE: 'Please enter a valid phone number',
  NUMBER: 'Please enter a valid number',
  MIN_LENGTH: 'This field must be at least {min} characters long',
  MAX_LENGTH: 'This field must be no more than {max} characters long',
  MIN_VALUE: 'Value must be at least {min}',
  MAX_VALUE: 'Value must be no more than {max}',
  PATTERN: 'Please enter a valid value',
  COORDINATES: 'Please enter valid coordinates (latitude, longitude)',
  LOCATION_NAME: 'Please enter a valid location name'
};

/**
 * Form validator class
 */
export class FormValidator {
  constructor(form, options = {}) {
    this.form = typeof form === 'string' ? document.querySelector(form) : form;
    if (!this.form) {
      throw new Error('Form element not found');
    }

    this.options = {
      validateOnInput: true,
      validateOnBlur: true,
      validateOnSubmit: true,
      showSuccessStates: true,
      debounceDelay: 300,
      animateErrors: true,
      focusFirstError: true,
      submitButton: null,
      onValidationChange: null,
      onSubmit: null,
      customRules: {},
      customMessages: {},
      ...options
    };

    this.fields = new Map();
    this.validationState = new Map();
    this.debounceTimers = new Map();
    this.isValid = false;

    this.init();
  }

  /**
   * Initialize form validator
   */
  init() {
    this.setupFields();
    this.setupEventListeners();
    this.setupSubmitButton();
    this.updateFormState();
  }

  /**
   * Set up form fields with validation rules
   */
  setupFields() {
    const inputs = this.form.querySelectorAll('input, textarea, select');
    
    inputs.forEach(input => {
      const fieldConfig = this.parseFieldConfig(input);
      if (fieldConfig.rules.length > 0) {
        this.fields.set(input, fieldConfig);
        this.setupFieldUI(input, fieldConfig);
        this.validationState.set(input, {
          isValid: false,
          errors: [],
          touched: false,
          dirty: false
        });
      }
    });
  }

  /**
   * Parse field configuration from HTML attributes
   * @param {HTMLElement} input - Input element
   * @returns {Object} Field configuration
   */
  parseFieldConfig(input) {
    const rules = [];
    const config = {
      rules,
      label: this.getFieldLabel(input),
      errorContainer: null,
      successContainer: null
    };

    // Required validation
    if (input.hasAttribute('required') || input.dataset.required === 'true') {
      rules.push({ type: ValidationRules.REQUIRED });
    }

    // Type-based validation
    switch (input.type) {
      case 'email':
        rules.push({ type: ValidationRules.EMAIL });
        break;
      case 'url':
        rules.push({ type: ValidationRules.URL });
        break;
      case 'tel':
        rules.push({ type: ValidationRules.PHONE });
        break;
      case 'number':
        rules.push({ type: ValidationRules.NUMBER });
        if (input.min) rules.push({ type: ValidationRules.MIN_VALUE, value: parseFloat(input.min) });
        if (input.max) rules.push({ type: ValidationRules.MAX_VALUE, value: parseFloat(input.max) });
        break;
    }

    // Length validation
    if (input.minLength) {
      rules.push({ type: ValidationRules.MIN_LENGTH, value: parseInt(input.minLength) });
    }
    if (input.maxLength) {
      rules.push({ type: ValidationRules.MAX_LENGTH, value: parseInt(input.maxLength) });
    }

    // Pattern validation
    if (input.pattern) {
      rules.push({ type: ValidationRules.PATTERN, value: new RegExp(input.pattern) });
    }

    // Custom validation rules from data attributes
    if (input.dataset.validation) {
      try {
        const customRules = JSON.parse(input.dataset.validation);
        rules.push(...customRules);
      } catch (error) {
        console.warn('Invalid validation rules in data-validation:', error);
      }
    }

    // Application-specific rules
    if (input.dataset.validateCoordinates === 'true') {
      rules.push({ type: ValidationRules.COORDINATES });
    }
    if (input.dataset.validateLocationName === 'true') {
      rules.push({ type: ValidationRules.LOCATION_NAME });
    }

    return config;
  }

  /**
   * Get field label for error messages
   * @param {HTMLElement} input - Input element
   * @returns {string} Field label
   */
  getFieldLabel(input) {
    // Try to find associated label
    const label = input.labels && input.labels[0];
    if (label) {
      return label.textContent.trim().replace(':', '');
    }

    // Try aria-label
    if (input.getAttribute('aria-label')) {
      return input.getAttribute('aria-label');
    }

    // Try placeholder
    if (input.placeholder) {
      return input.placeholder;
    }

    // Fallback to input name or id
    return input.name || input.id || 'Field';
  }

  /**
   * Set up field UI elements for validation feedback
   * @param {HTMLElement} input - Input element
   * @param {Object} config - Field configuration
   */
  setupFieldUI(input, config) {
    const fieldContainer = input.closest('.form-field') || input.parentElement;
    
    // Create error container
    const errorContainer = dom.createElement('div', {
      className: 'form-field-errors',
      style: 'display: none;',
      role: 'alert',
      'aria-live': 'polite'
    });
    
    // Create success container if enabled
    let successContainer = null;
    if (this.options.showSuccessStates) {
      successContainer = dom.createElement('div', {
        className: 'form-field-success',
        style: 'display: none;',
        role: 'status'
      });
    }

    // Insert containers after input
    fieldContainer.appendChild(errorContainer);
    if (successContainer) {
      fieldContainer.appendChild(successContainer);
    }

    // Update config
    config.errorContainer = errorContainer;
    config.successContainer = successContainer;

    // Set up ARIA attributes
    const errorId = AriaHelper.generateId('field-error');
    const successId = AriaHelper.generateId('field-success');
    
    errorContainer.id = errorId;
    if (successContainer) {
      successContainer.id = successId;
    }

    // Link input to error container
    const describedBy = input.getAttribute('aria-describedby') || '';
    const newDescribedBy = [describedBy, errorId, successId].filter(Boolean).join(' ');
    input.setAttribute('aria-describedby', newDescribedBy);
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    // Form submission
    if (this.options.validateOnSubmit) {
      this.form.addEventListener('submit', (event) => {
        event.preventDefault();
        this.handleSubmit();
      });
    }

    // Field-level events
    this.fields.forEach((config, input) => {
      if (this.options.validateOnInput) {
        input.addEventListener('input', () => {
          this.markFieldDirty(input);
          this.debounceValidation(input);
        });
      }

      if (this.options.validateOnBlur) {
        input.addEventListener('blur', () => {
          this.markFieldTouched(input);
          this.validateField(input);
        });
      }

      // Focus event for clearing errors
      input.addEventListener('focus', () => {
        this.clearFieldErrors(input, false);
      });
    });
  }

  /**
   * Set up submit button state management
   */
  setupSubmitButton() {
    const submitButton = this.options.submitButton || 
                        this.form.querySelector('button[type="submit"]') ||
                        this.form.querySelector('input[type="submit"]');
    
    if (submitButton) {
      this.submitButton = submitButton;
      this.updateSubmitButton();
    }
  }

  /**
   * Mark field as touched
   * @param {HTMLElement} input - Input element
   */
  markFieldTouched(input) {
    const state = this.validationState.get(input);
    if (state) {
      state.touched = true;
    }
  }

  /**
   * Mark field as dirty
   * @param {HTMLElement} input - Input element
   */
  markFieldDirty(input) {
    const state = this.validationState.get(input);
    if (state) {
      state.dirty = true;
    }
  }

  /**
   * Debounce field validation
   * @param {HTMLElement} input - Input element
   */
  debounceValidation(input) {
    const existingTimer = this.debounceTimers.get(input);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.validateField(input);
      this.debounceTimers.delete(input);
    }, this.options.debounceDelay);

    this.debounceTimers.set(input, timer);
  }

  /**
   * Validate individual field
   * @param {HTMLElement} input - Input element
   * @returns {boolean} True if field is valid
   */
  validateField(input) {
    const config = this.fields.get(input);
    const state = this.validationState.get(input);
    
    if (!config || !state) {
      return true;
    }

    const value = input.value.trim();
    const errors = [];

    // Run validation rules
    for (const rule of config.rules) {
      const error = this.validateRule(value, rule, config.label, input);
      if (error) {
        errors.push(error);
      }
    }

    // Update validation state
    state.isValid = errors.length === 0;
    state.errors = errors;

    // Update UI
    this.updateFieldUI(input, config, state);
    this.updateFormState();

    return state.isValid;
  }

  /**
   * Validate single rule
   * @param {string} value - Field value
   * @param {Object} rule - Validation rule
   * @param {string} label - Field label
   * @param {HTMLElement} input - Input element
   * @returns {string|null} Error message or null if valid
   */
  validateRule(value, rule, label, input) {
    switch (rule.type) {
      case ValidationRules.REQUIRED:
        return value === '' ? this.getErrorMessage(rule.type, { label }) : null;

      case ValidationRules.EMAIL:
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return value && !emailRegex.test(value) ? this.getErrorMessage(rule.type) : null;

      case ValidationRules.URL:
        try {
          new URL(value);
          return null;
        } catch {
          return value ? this.getErrorMessage(rule.type) : null;
        }

      case ValidationRules.PHONE:
        const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
        return value && !phoneRegex.test(value.replace(/[\s\-\(\)]/g, '')) ? 
               this.getErrorMessage(rule.type) : null;

      case ValidationRules.NUMBER:
        return value && isNaN(parseFloat(value)) ? this.getErrorMessage(rule.type) : null;

      case ValidationRules.MIN_LENGTH:
        return value.length < rule.value ? 
               this.getErrorMessage(rule.type, { min: rule.value }) : null;

      case ValidationRules.MAX_LENGTH:
        return value.length > rule.value ? 
               this.getErrorMessage(rule.type, { max: rule.value }) : null;

      case ValidationRules.MIN_VALUE:
        const minVal = parseFloat(value);
        return !isNaN(minVal) && minVal < rule.value ? 
               this.getErrorMessage(rule.type, { min: rule.value }) : null;

      case ValidationRules.MAX_VALUE:
        const maxVal = parseFloat(value);
        return !isNaN(maxVal) && maxVal > rule.value ? 
               this.getErrorMessage(rule.type, { max: rule.value }) : null;

      case ValidationRules.PATTERN:
        return value && !rule.value.test(value) ? this.getErrorMessage(rule.type) : null;

      case ValidationRules.COORDINATES:
        return this.validateCoordinates(value);

      case ValidationRules.LOCATION_NAME:
        return this.validateLocationName(value);

      case ValidationRules.CUSTOM:
        if (typeof rule.validator === 'function') {
          return rule.validator(value, input) || null;
        }
        return null;

      default:
        // Check custom rules
        if (this.options.customRules[rule.type]) {
          return this.options.customRules[rule.type](value, rule, input) || null;
        }
        return null;
    }
  }

  /**
   * Validate coordinates format
   * @param {string} value - Coordinates value
   * @returns {string|null} Error message or null if valid
   */
  validateCoordinates(value) {
    if (!value) return null;

    const coordRegex = /^-?\d+\.?\d*,\s*-?\d+\.?\d*$/;
    if (!coordRegex.test(value)) {
      return this.getErrorMessage(ValidationRules.COORDINATES);
    }

    const [lat, lng] = value.split(',').map(coord => parseFloat(coord.trim()));
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return this.getErrorMessage(ValidationRules.COORDINATES);
    }

    return null;
  }

  /**
   * Validate location name
   * @param {string} value - Location name
   * @returns {string|null} Error message or null if valid
   */
  validateLocationName(value) {
    if (!value) return null;

    // Check minimum length
    if (value.length < 2) {
      return 'Location name must be at least 2 characters long';
    }

    // Check for valid characters (letters, numbers, spaces, common punctuation)
    const nameRegex = /^[a-zA-Z0-9\s\-\.\,\(\)]+$/;
    if (!nameRegex.test(value)) {
      return 'Location name contains invalid characters';
    }

    return null;
  }

  /**
   * Get error message for validation rule
   * @param {string} ruleType - Rule type
   * @param {Object} params - Message parameters
   * @returns {string} Error message
   */
  getErrorMessage(ruleType, params = {}) {
    // Check custom messages first
    if (this.options.customMessages[ruleType]) {
      return this.interpolateMessage(this.options.customMessages[ruleType], params);
    }

    // Use default messages
    const message = ValidationErrors[ruleType] || 'Invalid value';
    return this.interpolateMessage(message, params);
  }

  /**
   * Interpolate message parameters
   * @param {string} message - Message template
   * @param {Object} params - Parameters
   * @returns {string} Interpolated message
   */
  interpolateMessage(message, params) {
    return message.replace(/\{(\w+)\}/g, (match, key) => {
      return params[key] !== undefined ? params[key] : match;
    });
  }

  /**
   * Update field UI based on validation state
   * @param {HTMLElement} input - Input element
   * @param {Object} config - Field configuration
   * @param {Object} state - Validation state
   */
  updateFieldUI(input, config, state) {
    const { errorContainer, successContainer } = config;
    const { isValid, errors, touched, dirty } = state;

    // Update input classes
    input.classList.remove('field-valid', 'field-invalid');
    
    if (touched || dirty) {
      if (isValid) {
        input.classList.add('field-valid');
        input.setAttribute('aria-invalid', 'false');
      } else {
        input.classList.add('field-invalid');
        input.setAttribute('aria-invalid', 'true');
      }
    }

    // Update error container
    if (errors.length > 0 && (touched || dirty)) {
      this.showFieldErrors(errorContainer, errors);
    } else {
      this.hideFieldErrors(errorContainer);
    }

    // Update success container
    if (successContainer) {
      if (isValid && (touched || dirty) && input.value.trim() !== '') {
        this.showFieldSuccess(successContainer);
      } else {
        this.hideFieldSuccess(successContainer);
      }
    }
  }

  /**
   * Show field errors
   * @param {HTMLElement} errorContainer - Error container element
   * @param {Array} errors - Error messages
   */
  showFieldErrors(errorContainer, errors) {
    dom.clearChildren(errorContainer);

    errors.forEach(error => {
      const errorElement = dom.createElement('div', {
        className: 'form-field-error'
      });

      const errorIcon = dom.createElement('span', {
        className: 'form-field-error-icon',
        'aria-hidden': 'true'
      });
      errorIcon.innerHTML = `
        <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
          <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
        </svg>
      `;

      const errorText = dom.createElement('span', {
        className: 'form-field-error-text'
      }, error);

      errorElement.appendChild(errorIcon);
      errorElement.appendChild(errorText);
      errorContainer.appendChild(errorElement);
    });

    dom.show(errorContainer);

    if (this.options.animateErrors) {
      fadeIn(errorContainer, getAnimationDuration(300));
    }

    // Announce first error to screen readers
    if (errors.length > 0) {
      screenReader.announce(`Validation error: ${errors[0]}`);
    }
  }

  /**
   * Hide field errors
   * @param {HTMLElement} errorContainer - Error container element
   */
  hideFieldErrors(errorContainer) {
    if (errorContainer.style.display === 'none') return;

    if (this.options.animateErrors) {
      fadeOut(errorContainer, getAnimationDuration(300), () => {
        dom.clearChildren(errorContainer);
      });
    } else {
      dom.hide(errorContainer);
      dom.clearChildren(errorContainer);
    }
  }

  /**
   * Show field success state
   * @param {HTMLElement} successContainer - Success container element
   */
  showFieldSuccess(successContainer) {
    successContainer.innerHTML = `
      <div class="form-field-success-content">
        <span class="form-field-success-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.236 4.53L7.53 10.53a.75.75 0 00-1.06 1.06l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clip-rule="evenodd" />
          </svg>
        </span>
        <span class="form-field-success-text">Valid</span>
      </div>
    `;

    dom.show(successContainer);

    if (this.options.animateErrors) {
      fadeIn(successContainer, getAnimationDuration(300));
    }
  }

  /**
   * Hide field success state
   * @param {HTMLElement} successContainer - Success container element
   */
  hideFieldSuccess(successContainer) {
    if (successContainer.style.display === 'none') return;

    if (this.options.animateErrors) {
      fadeOut(successContainer, getAnimationDuration(300), () => {
        dom.clearChildren(successContainer);
      });
    } else {
      dom.hide(successContainer);
      dom.clearChildren(successContainer);
    }
  }

  /**
   * Clear field errors without hiding
   * @param {HTMLElement} input - Input element
   * @param {boolean} clearState - Whether to clear validation state
   */
  clearFieldErrors(input, clearState = true) {
    const config = this.fields.get(input);
    const state = this.validationState.get(input);

    if (!config || !state) return;

    if (clearState) {
      state.errors = [];
      state.isValid = true;
    }

    // Remove visual error state temporarily
    input.classList.remove('field-invalid');
    input.setAttribute('aria-invalid', 'false');
  }

  /**
   * Validate entire form
   * @returns {boolean} True if form is valid
   */
  validateForm() {
    let isFormValid = true;
    const firstInvalidField = null;

    this.fields.forEach((config, input) => {
      const isFieldValid = this.validateField(input);
      if (!isFieldValid) {
        isFormValid = false;
        if (!firstInvalidField) {
          firstInvalidField = input;
        }
      }
    });

    this.isValid = isFormValid;
    this.updateFormState();

    // Focus first invalid field if requested
    if (!isFormValid && firstInvalidField && this.options.focusFirstError) {
      firstInvalidField.focus();
      firstInvalidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    return isFormValid;
  }

  /**
   * Update form state and UI
   */
  updateFormState() {
    const validFields = Array.from(this.validationState.values()).filter(state => state.isValid);
    const totalFields = this.validationState.size;
    
    this.isValid = validFields.length === totalFields && totalFields > 0;

    // Update submit button
    this.updateSubmitButton();

    // Trigger callback
    if (this.options.onValidationChange) {
      this.options.onValidationChange({
        isValid: this.isValid,
        validFields: validFields.length,
        totalFields,
        errors: this.getAllErrors()
      });
    }
  }

  /**
   * Update submit button state
   */
  updateSubmitButton() {
    if (!this.submitButton) return;

    this.submitButton.disabled = !this.isValid;
    
    if (this.isValid) {
      this.submitButton.classList.remove('btn-disabled');
      this.submitButton.classList.add('btn-enabled');
    } else {
      this.submitButton.classList.add('btn-disabled');
      this.submitButton.classList.remove('btn-enabled');
    }
  }

  /**
   * Handle form submission
   */
  handleSubmit() {
    const isValid = this.validateForm();

    if (isValid) {
      const formData = this.getFormData();
      
      if (this.options.onSubmit) {
        this.options.onSubmit(formData, this.form);
      } else {
        // Default submission
        this.form.submit();
      }

      screenReader.announce('Form submitted successfully');
    } else {
      const errorCount = this.getAllErrors().length;
      screenReader.announceUrgent(`Form has ${errorCount} validation error${errorCount === 1 ? '' : 's'}. Please correct the errors and try again.`);
    }
  }

  /**
   * Get all form errors
   * @returns {Array} All validation errors
   */
  getAllErrors() {
    const allErrors = [];
    
    this.validationState.forEach((state, input) => {
      if (state.errors.length > 0) {
        const config = this.fields.get(input);
        allErrors.push({
          field: input.name || input.id,
          label: config.label,
          errors: state.errors
        });
      }
    });

    return allErrors;
  }

  /**
   * Get form data
   * @returns {Object} Form data object
   */
  getFormData() {
    const formData = {};
    
    this.fields.forEach((config, input) => {
      const name = input.name || input.id;
      if (name) {
        formData[name] = input.value.trim();
      }
    });

    return formData;
  }

  /**
   * Reset form validation
   */
  reset() {
    // Clear all validation states
    this.validationState.forEach((state, input) => {
      state.isValid = false;
      state.errors = [];
      state.touched = false;
      state.dirty = false;

      // Clear UI state
      input.classList.remove('field-valid', 'field-invalid');
      input.setAttribute('aria-invalid', 'false');

      const config = this.fields.get(input);
      if (config) {
        this.hideFieldErrors(config.errorContainer);
        if (config.successContainer) {
          this.hideFieldSuccess(config.successContainer);
        }
      }
    });

    // Clear debounce timers
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();

    // Reset form state
    this.isValid = false;
    this.updateFormState();

    // Reset form
    this.form.reset();
  }

  /**
   * Add custom validation rule
   * @param {string} name - Rule name
   * @param {Function} validator - Validator function
   * @param {string} message - Error message
   */
  addCustomRule(name, validator, message) {
    this.options.customRules[name] = validator;
    this.options.customMessages[name] = message;
  }

  /**
   * Remove field from validation
   * @param {HTMLElement|string} field - Field element or selector
   */
  removeField(field) {
    const input = typeof field === 'string' ? this.form.querySelector(field) : field;
    if (input && this.fields.has(input)) {
      this.fields.delete(input);
      this.validationState.delete(input);
      
      const timer = this.debounceTimers.get(input);
      if (timer) {
        clearTimeout(timer);
        this.debounceTimers.delete(input);
      }

      this.updateFormState();
    }
  }

  /**
   * Destroy form validator
   */
  destroy() {
    // Clear timers
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();

    // Remove event listeners (would need to store references to remove properly)
    // For now, just clear data structures
    this.fields.clear();
    this.validationState.clear();
  }
}

// Export utility functions for common validation patterns
export const validation = {
  /**
   * Create form validator
   * @param {HTMLElement|string} form - Form element or selector
   * @param {Object} options - Validator options
   * @returns {FormValidator} Form validator instance
   */
  create(form, options = {}) {
    return new FormValidator(form, options);
  },

  /**
   * Validate single value against rules
   * @param {string} value - Value to validate
   * @param {Array} rules - Validation rules
   * @returns {Array} Validation errors
   */
  validateValue(value, rules) {
    const validator = new FormValidator(document.createElement('form'));
    const errors = [];

    for (const rule of rules) {
      const error = validator.validateRule(value, rule, 'Field', null);
      if (error) {
        errors.push(error);
      }
    }

    return errors;
  },

  /**
   * Check if email is valid
   * @param {string} email - Email address
   * @returns {boolean} True if valid
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  /**
   * Check if coordinates are valid
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @returns {boolean} True if valid
   */
  isValidCoordinates(lat, lng) {
    return typeof lat === 'number' && typeof lng === 'number' &&
           lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }
};

export default FormValidator;