/**
 * API utilities for backend communication with error handling and retry logic
 * Provides fetch wrappers and standardized error handling
 */

// API configuration
const API_CONFIG = {
  baseUrl: 'https://api-production-473b.up.railway.app',
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  retryDelay: 1000 // 1 second
};

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
  constructor(message, status, response) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.response = response;
  }
}

/**
 * Sleep utility for retry delays
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise} Promise that resolves after delay
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Enhanced fetch wrapper with timeout, retry logic, and comprehensive error handling
 * @param {string} url - Request URL
 * @param {Object} options - Fetch options
 * @param {number} retryCount - Current retry attempt
 * @param {Function} onRetry - Callback for retry attempts
 * @returns {Promise<Response>} Fetch response
 */
async function fetchWithRetry(url, options = {}, retryCount = 0, onRetry = null) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData = {};
      try {
        errorData = await response.json();
      } catch (parseError) {
        // Response body is not JSON, use status text
        errorData = { message: response.statusText };
      }

      const apiError = new ApiError(
        errorData.message || `HTTP ${response.status}: ${response.statusText}`,
        response.status,
        {
          ...errorData,
          url,
          method: options.method || 'GET',
          retryCount
        }
      );

      // Check if error is retryable based on status code
      if (isRetryableStatus(response.status) && retryCount < API_CONFIG.retryAttempts) {
        console.warn(`Request failed with status ${response.status}, retrying... (${retryCount + 1}/${API_CONFIG.retryAttempts})`);
        
        if (onRetry) {
          onRetry(retryCount + 1, apiError);
        }

        await sleep(API_CONFIG.retryDelay * Math.pow(2, retryCount));
        return fetchWithRetry(url, options, retryCount + 1, onRetry);
      }

      throw apiError;
    }

    return response;
  } catch (error) {
    clearTimeout(timeoutId);

    // Handle network errors and timeouts with retry logic
    if (retryCount < API_CONFIG.retryAttempts && isRetryableError(error)) {
      const errorType = getErrorType(error);
      console.warn(`${errorType} error, retrying... (${retryCount + 1}/${API_CONFIG.retryAttempts})`);
      
      if (onRetry) {
        onRetry(retryCount + 1, error);
      }

      await sleep(API_CONFIG.retryDelay * Math.pow(2, retryCount)); // Exponential backoff
      return fetchWithRetry(url, options, retryCount + 1, onRetry);
    }

    // Re-throw ApiError as-is, wrap other errors
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError('Request timeout', 408, { 
        timeout: true, 
        url, 
        method: options.method || 'GET',
        retryCount 
      });
    }

    throw new ApiError('Network error', 0, { 
      networkError: true, 
      originalError: error,
      url,
      method: options.method || 'GET',
      retryCount
    });
  }
}

/**
 * Check if HTTP status code is retryable
 * @param {number} status - HTTP status code
 * @returns {boolean} True if retryable
 */
function isRetryableStatus(status) {
  // Retry on server errors and rate limiting
  return status >= 500 || status === 429 || status === 408;
}

/**
 * Check if error is retryable
 * @param {Error} error - Error object
 * @returns {boolean} True if retryable
 */
function isRetryableError(error) {
  return error.name === 'AbortError' || 
         error.name === 'TypeError' || 
         error.message.includes('fetch') ||
         error.message.includes('network') ||
         error.message.includes('timeout');
}

/**
 * Get error type for logging
 * @param {Error} error - Error object
 * @returns {string} Error type description
 */
function getErrorType(error) {
  if (error.name === 'AbortError') return 'Timeout';
  if (error.name === 'TypeError') return 'Network';
  return 'Request';
}

/**
 * GET request wrapper
 * @param {string} endpoint - API endpoint
 * @param {Object} params - Query parameters
 * @param {Object} options - Additional fetch options
 * @returns {Promise<any>} Response data
 */
export async function get(endpoint, params = {}, options = {}) {
  const url = new URL(endpoint, API_CONFIG.baseUrl);
  
  // Add query parameters
  Object.keys(params).forEach(key => {
    if (params[key] !== undefined && params[key] !== null) {
      url.searchParams.append(key, params[key]);
    }
  });

  const response = await fetchWithRetry(url.toString(), {
    method: 'GET',
    ...options
  });

  return response.json();
}

/**
 * POST request wrapper
 * @param {string} endpoint - API endpoint
 * @param {Object} data - Request body data
 * @param {Object} options - Additional fetch options
 * @returns {Promise<any>} Response data
 */
export async function post(endpoint, data = {}, options = {}) {
  const url = new URL(endpoint, API_CONFIG.baseUrl);

  const response = await fetchWithRetry(url.toString(), {
    method: 'POST',
    body: JSON.stringify(data),
    ...options
  });

  return response.json();
}

/**
 * PUT request wrapper
 * @param {string} endpoint - API endpoint
 * @param {Object} data - Request body data
 * @param {Object} options - Additional fetch options
 * @returns {Promise<any>} Response data
 */
export async function put(endpoint, data = {}, options = {}) {
  const url = new URL(endpoint, API_CONFIG.baseUrl);

  const response = await fetchWithRetry(url.toString(), {
    method: 'PUT',
    body: JSON.stringify(data),
    ...options
  });

  return response.json();
}

/**
 * DELETE request wrapper
 * @param {string} endpoint - API endpoint
 * @param {Object} options - Additional fetch options
 * @returns {Promise<any>} Response data
 */
export async function del(endpoint, options = {}) {
  const url = new URL(endpoint, API_CONFIG.baseUrl);

  const response = await fetchWithRetry(url.toString(), {
    method: 'DELETE',
    ...options
  });

  return response.json();
}

/**
 * Specialized API functions for the speed test application
 */

/**
 * Fetch average speeds for a specific location
 * @param {number} latitude - Location latitude
 * @param {number} longitude - Location longitude
 * @returns {Promise<Array>} Array of ISP speed data
 */
export async function getAverageSpeeds(latitude, longitude) {
  try {
    return await get('/api/average-speed', { latitude, longitude });
  } catch (error) {
    console.error('Failed to fetch average speeds:', error);
    throw new ApiError('Failed to load speed comparison data', error.status || 500);
  }
}

/**
 * Submit telemetry data to the backend
 * @param {Object} telemetryData - Speed test results and metadata
 * @returns {Promise<any>} Submission response
 */
export async function submitTelemetry(telemetryData) {
  try {
    return await post('/speedtest/results/telemetry.php', telemetryData);
  } catch (error) {
    console.error('Failed to submit telemetry:', error);
    // Don't throw for telemetry failures - they shouldn't break the user experience
    return null;
  }
}

/**
 * Health check endpoint
 * @returns {Promise<Object>} Health status
 */
export async function healthCheck() {
  try {
    return await get('/health');
  } catch (error) {
    console.error('Health check failed:', error);
    throw error;
  }
}

/**
 * Beta locations data
 */
export const BETA_LOCATIONS = [
  {
    name: "School of Engineering and Engineering Technology, FUTA (SEET)",
    shortName: "SEET",
    latitude: 7.30334,
    longitude: 5.13612
  },
  {
    name: "School of Agriculture and Agricultural Engineering, FUTA (SAAT)",
    shortName: "SAAT",
    latitude: 7.30176,
    longitude: 5.13923
  },
  {
    name: "School of Computing, FUTA (SOC)",
    shortName: "SOC",
    latitude: 7.304170,
    longitude: 5.132946
  },
  {
    name: "Test Hostel Location",
    shortName: "HOSTEL",
    latitude: 7.2872622,
    longitude: 5.1417408
  }
];

// Coordinate caching for beta locations
const COORDINATE_CACHE_KEY = 'betaLocationCoords';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Cache coordinates when user is within a beta location
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @param {Object} betaLocation - Beta location data
 */
function cacheCoordinates(lat, lng, betaLocation) {
  const cacheData = {
    latitude: lat,
    longitude: lng,
    betaLocation,
    timestamp: Date.now(),
    expiresAt: Date.now() + CACHE_DURATION_MS
  };
  
  try {
    localStorage.setItem(COORDINATE_CACHE_KEY, JSON.stringify(cacheData));
    console.log(`Cached coordinates for beta location: ${betaLocation.name}`);
  } catch (error) {
    console.warn('Failed to cache coordinates:', error);
  }
}

/**
 * Get cached coordinates if still valid
 * @returns {Object|null} Cached coordinate data or null if expired/invalid
 */
function getCachedCoordinates() {
  try {
    const cached = localStorage.getItem(COORDINATE_CACHE_KEY);
    if (!cached) return null;
    
    const cacheData = JSON.parse(cached);
    
    // Check if cache is still valid
    if (Date.now() > cacheData.expiresAt) {
      localStorage.removeItem(COORDINATE_CACHE_KEY);
      return null;
    }
    
    return cacheData;
  } catch (error) {
    console.warn('Failed to read cached coordinates:', error);
    localStorage.removeItem(COORDINATE_CACHE_KEY);
    return null;
  }
}

/**
 * Clear cached coordinates
 */
export function clearCachedCoordinates() {
  localStorage.removeItem(COORDINATE_CACHE_KEY);
}

/**
 * Get cached coordinate info for debugging/display purposes
 * @returns {Object|null} Cache info or null if no cache
 */
export function getCachedCoordinateInfo() {
  const cached = getCachedCoordinates();
  if (!cached) return null;
  
  return {
    location: cached.betaLocation.name,
    shortName: cached.betaLocation.shortName,
    cachedAt: new Date(cached.timestamp).toLocaleString(),
    expiresAt: new Date(cached.expiresAt).toLocaleString(),
    timeRemaining: Math.max(0, cached.expiresAt - Date.now())
  };
}

/**
 * Validate if coordinates are within beta test zones with caching support
 * @param {number} userLat - User latitude
 * @param {number} userLng - User longitude
 * @param {boolean} useCache - Whether to use cached coordinates if available
 * @returns {Object|null} Matching location or null
 */
export function findBetaLocation(userLat, userLng, useCache = true) {
  const RADIUS_METERS = 200;

  // Check if we should use cached coordinates
  if (useCache) {
    const cached = getCachedCoordinates();
    if (cached) {
      console.log(`Using cached coordinates for ${cached.betaLocation.name}`);
      return {
        ...cached.betaLocation,
        distance: Math.round(calculateDistance(userLat, userLng, cached.latitude, cached.longitude)),
        fromCache: true,
        cachedCoords: {
          latitude: cached.latitude,
          longitude: cached.longitude
        }
      };
    }
  }

  // Check current coordinates against beta locations
  for (const location of BETA_LOCATIONS) {
    const distance = calculateDistance(userLat, userLng, location.latitude, location.longitude);
    
    if (distance <= RADIUS_METERS) {
      const betaLocation = {
        ...location,
        distance: Math.round(distance)
      };
      
      // Cache these coordinates since user is in a beta location
      cacheCoordinates(userLat, userLng, location);
      
      return betaLocation;
    }
  }

  return null;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - First latitude
 * @param {number} lon1 - First longitude
 * @param {number} lat2 - Second latitude
 * @param {number} lon2 - Second longitude
 * @returns {number} Distance in meters
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth's radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Error handling utilities
 */
export const errorHandling = {
  /**
   * Check if error is a network error
   * @param {Error} error - Error to check
   * @returns {boolean} True if network error
   */
  isNetworkError(error) {
    return error instanceof ApiError && error.response?.networkError;
  },

  /**
   * Check if error is a timeout
   * @param {Error} error - Error to check
   * @returns {boolean} True if timeout error
   */
  isTimeoutError(error) {
    return error instanceof ApiError && error.response?.timeout;
  },

  /**
   * Get user-friendly error message
   * @param {Error} error - Error to format
   * @returns {string} User-friendly message
   */
  getUserMessage(error) {
    if (!(error instanceof ApiError)) {
      return 'An unexpected error occurred. Please try again.';
    }

    if (error.response?.networkError) {
      return 'Unable to connect to the server. Please check your internet connection.';
    }

    if (error.response?.timeout) {
      return 'The request timed out. Please try again.';
    }

    switch (error.status) {
      case 400:
        return 'Invalid request. Please check your input.';
      case 404:
        return 'The requested resource was not found.';
      case 429:
        return 'Too many requests. Please wait a moment and try again.';
      case 500:
        return 'Server error. Please try again later.';
      default:
        return error.message || 'An error occurred. Please try again.';
    }
  }
};

/**
 * Configuration utilities
 */
export const config = {
  /**
   * Update API base URL
   * @param {string} newBaseUrl - New base URL
   */
  setBaseUrl(newBaseUrl) {
    API_CONFIG.baseUrl = newBaseUrl;
  },

  /**
   * Update timeout setting
   * @param {number} timeout - Timeout in milliseconds
   */
  setTimeout(timeout) {
    API_CONFIG.timeout = timeout;
  },

  /**
   * Update retry settings
   * @param {number} attempts - Number of retry attempts
   * @param {number} delay - Base delay between retries
   */
  setRetry(attempts, delay) {
    API_CONFIG.retryAttempts = attempts;
    API_CONFIG.retryDelay = delay;
  },

  /**
   * Get current configuration
   * @returns {Object} Current API configuration
   */
  getConfig() {
    return { ...API_CONFIG };
  }
};