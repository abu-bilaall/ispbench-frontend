/**
 * Touch Gesture Utilities
 * Provides touch gesture support for swipe navigation and interactions
 */

class TouchGestureHandler {
    constructor() {
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.touchEndX = 0;
        this.touchEndY = 0;
        this.minSwipeDistance = 50;
        this.maxVerticalDistance = 100;
        this.swipeTimeout = 300;
        this.touchStartTime = 0;
        
        this.listeners = {
            swipeLeft: [],
            swipeRight: [],
            swipeUp: [],
            swipeDown: [],
            tap: [],
            longPress: []
        };
        
        this.longPressTimer = null;
        this.longPressDelay = 500;
    }

    /**
     * Initialize touch gesture handling on an element
     */
    init(element = document) {
        if (!element) return;

        // Add touch event listeners
        element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
        element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
        element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
        element.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: false });

        console.log('Touch gesture handler initialized');
    }

    /**
     * Handle touch start event
     */
    handleTouchStart(event) {
        if (event.touches.length !== 1) return;

        const touch = event.touches[0];
        this.touchStartX = touch.clientX;
        this.touchStartY = touch.clientY;
        this.touchStartTime = Date.now();

        // Start long press timer
        this.longPressTimer = setTimeout(() => {
            this.triggerLongPress(event);
        }, this.longPressDelay);
    }

    /**
     * Handle touch move event
     */
    handleTouchMove(event) {
        if (event.touches.length !== 1) return;

        // Clear long press timer on move
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }

        // Prevent default scrolling for horizontal swipes
        const touch = event.touches[0];
        const deltaX = Math.abs(touch.clientX - this.touchStartX);
        const deltaY = Math.abs(touch.clientY - this.touchStartY);

        if (deltaX > deltaY && deltaX > 10) {
            event.preventDefault();
        }
    }

    /**
     * Handle touch end event
     */
    handleTouchEnd(event) {
        if (event.changedTouches.length !== 1) return;

        // Clear long press timer
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }

        const touch = event.changedTouches[0];
        this.touchEndX = touch.clientX;
        this.touchEndY = touch.clientY;

        const touchDuration = Date.now() - this.touchStartTime;
        const deltaX = this.touchEndX - this.touchStartX;
        const deltaY = this.touchEndY - this.touchStartY;
        const absDeltaX = Math.abs(deltaX);
        const absDeltaY = Math.abs(deltaY);

        // Check if it's a tap (short duration, minimal movement)
        if (touchDuration < 200 && absDeltaX < 10 && absDeltaY < 10) {
            this.triggerTap(event);
            return;
        }

        // Check if it's a valid swipe
        if (touchDuration > this.swipeTimeout) return;
        if (absDeltaX < this.minSwipeDistance && absDeltaY < this.minSwipeDistance) return;

        // Determine swipe direction
        if (absDeltaX > absDeltaY) {
            // Horizontal swipe
            if (absDeltaY > this.maxVerticalDistance) return;
            
            if (deltaX > 0) {
                this.triggerSwipeRight(event);
            } else {
                this.triggerSwipeLeft(event);
            }
        } else {
            // Vertical swipe
            if (absDeltaX > this.maxVerticalDistance) return;
            
            if (deltaY > 0) {
                this.triggerSwipeDown(event);
            } else {
                this.triggerSwipeUp(event);
            }
        }
    }

    /**
     * Handle touch cancel event
     */
    handleTouchCancel(event) {
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
    }

    /**
     * Add event listener for gesture events
     */
    on(eventType, callback) {
        if (this.listeners[eventType]) {
            this.listeners[eventType].push(callback);
        }
    }

    /**
     * Remove event listener for gesture events
     */
    off(eventType, callback) {
        if (this.listeners[eventType]) {
            const index = this.listeners[eventType].indexOf(callback);
            if (index > -1) {
                this.listeners[eventType].splice(index, 1);
            }
        }
    }

    /**
     * Trigger swipe left event
     */
    triggerSwipeLeft(event) {
        this.listeners.swipeLeft.forEach(callback => {
            callback({
                type: 'swipeLeft',
                originalEvent: event,
                startX: this.touchStartX,
                startY: this.touchStartY,
                endX: this.touchEndX,
                endY: this.touchEndY,
                deltaX: this.touchEndX - this.touchStartX,
                deltaY: this.touchEndY - this.touchStartY
            });
        });
    }

    /**
     * Trigger swipe right event
     */
    triggerSwipeRight(event) {
        this.listeners.swipeRight.forEach(callback => {
            callback({
                type: 'swipeRight',
                originalEvent: event,
                startX: this.touchStartX,
                startY: this.touchStartY,
                endX: this.touchEndX,
                endY: this.touchEndY,
                deltaX: this.touchEndX - this.touchStartX,
                deltaY: this.touchEndY - this.touchStartY
            });
        });
    }

    /**
     * Trigger swipe up event
     */
    triggerSwipeUp(event) {
        this.listeners.swipeUp.forEach(callback => {
            callback({
                type: 'swipeUp',
                originalEvent: event,
                startX: this.touchStartX,
                startY: this.touchStartY,
                endX: this.touchEndX,
                endY: this.touchEndY,
                deltaX: this.touchEndX - this.touchStartX,
                deltaY: this.touchEndY - this.touchStartY
            });
        });
    }

    /**
     * Trigger swipe down event
     */
    triggerSwipeDown(event) {
        this.listeners.swipeDown.forEach(callback => {
            callback({
                type: 'swipeDown',
                originalEvent: event,
                startX: this.touchStartX,
                startY: this.touchStartY,
                endX: this.touchEndX,
                endY: this.touchEndY,
                deltaX: this.touchEndX - this.touchStartX,
                deltaY: this.touchEndY - this.touchStartY
            });
        });
    }

    /**
     * Trigger tap event
     */
    triggerTap(event) {
        this.listeners.tap.forEach(callback => {
            callback({
                type: 'tap',
                originalEvent: event,
                x: this.touchEndX,
                y: this.touchEndY
            });
        });
    }

    /**
     * Trigger long press event
     */
    triggerLongPress(event) {
        this.listeners.longPress.forEach(callback => {
            callback({
                type: 'longPress',
                originalEvent: event,
                x: this.touchStartX,
                y: this.touchStartY
            });
        });
    }

    /**
     * Destroy the gesture handler
     */
    destroy(element = document) {
        if (!element) return;

        element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
        element.removeEventListener('touchmove', this.handleTouchMove.bind(this));
        element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
        element.removeEventListener('touchcancel', this.handleTouchCancel.bind(this));

        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }

        // Clear all listeners
        Object.keys(this.listeners).forEach(key => {
            this.listeners[key] = [];
        });

        console.log('Touch gesture handler destroyed');
    }
}

/**
 * Pull-to-refresh functionality
 */
class PullToRefresh {
    constructor(element, options = {}) {
        this.element = element;
        this.options = {
            threshold: 80,
            maxPull: 120,
            onRefresh: options.onRefresh || (() => {}),
            onPull: options.onPull || (() => {}),
            refreshText: options.refreshText || 'Pull to refresh',
            releaseText: options.releaseText || 'Release to refresh',
            refreshingText: options.refreshingText || 'Refreshing...',
            ...options
        };

        this.isRefreshing = false;
        this.startY = 0;
        this.currentY = 0;
        this.pullDistance = 0;
        this.canPull = false;

        this.init();
    }

    init() {
        // Create refresh indicator
        this.createRefreshIndicator();

        // Add touch event listeners
        this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
        this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
        this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });

        console.log('Pull-to-refresh initialized');
    }

    createRefreshIndicator() {
        this.indicator = document.createElement('div');
        this.indicator.className = 'pull-to-refresh-indicator';
        this.indicator.innerHTML = `
            <div class="pull-to-refresh-content">
                <div class="pull-to-refresh-spinner"></div>
                <span class="pull-to-refresh-text">${this.options.refreshText}</span>
            </div>
        `;

        // Insert at the beginning of the element
        this.element.insertBefore(this.indicator, this.element.firstChild);

        // Add CSS styles
        this.addStyles();
    }

    addStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .pull-to-refresh-indicator {
                position: absolute;
                top: -80px;
                left: 0;
                right: 0;
                height: 80px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: var(--bg-secondary);
                color: var(--text-secondary);
                transition: transform 0.3s ease;
                z-index: 10;
            }

            .pull-to-refresh-content {
                display: flex;
                align-items: center;
                gap: var(--space-3);
            }

            .pull-to-refresh-spinner {
                width: 20px;
                height: 20px;
                border: 2px solid var(--bg-tertiary);
                border-top: 2px solid var(--primary-green);
                border-radius: 50%;
                opacity: 0;
                transition: opacity 0.3s ease;
            }

            .pull-to-refresh-spinner.spinning {
                animation: spin 1s linear infinite;
                opacity: 1;
            }

            .pull-to-refresh-text {
                font-size: var(--text-sm);
                font-weight: var(--font-medium);
            }

            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }

    handleTouchStart(event) {
        if (this.isRefreshing) return;

        // Only allow pull-to-refresh when at the top of the scroll
        if (this.element.scrollTop > 0) {
            this.canPull = false;
            return;
        }

        this.canPull = true;
        this.startY = event.touches[0].clientY;
    }

    handleTouchMove(event) {
        if (!this.canPull || this.isRefreshing) return;

        this.currentY = event.touches[0].clientY;
        this.pullDistance = Math.max(0, this.currentY - this.startY);

        if (this.pullDistance > 0) {
            event.preventDefault();

            // Apply resistance to the pull
            const resistance = Math.min(this.pullDistance / 2, this.options.maxPull);
            this.indicator.style.transform = `translateY(${resistance}px)`;

            // Update text based on pull distance
            const textElement = this.indicator.querySelector('.pull-to-refresh-text');
            if (this.pullDistance > this.options.threshold) {
                textElement.textContent = this.options.releaseText;
                this.indicator.classList.add('ready-to-refresh');
            } else {
                textElement.textContent = this.options.refreshText;
                this.indicator.classList.remove('ready-to-refresh');
            }

            // Trigger onPull callback
            this.options.onPull(this.pullDistance, this.options.threshold);
        }
    }

    handleTouchEnd(event) {
        if (!this.canPull || this.isRefreshing) return;

        if (this.pullDistance > this.options.threshold) {
            this.startRefresh();
        } else {
            this.resetPull();
        }

        this.canPull = false;
        this.pullDistance = 0;
    }

    startRefresh() {
        this.isRefreshing = true;
        
        // Update UI
        const textElement = this.indicator.querySelector('.pull-to-refresh-text');
        const spinner = this.indicator.querySelector('.pull-to-refresh-spinner');
        
        textElement.textContent = this.options.refreshingText;
        spinner.classList.add('spinning');
        
        this.indicator.style.transform = `translateY(${this.options.threshold}px)`;
        this.indicator.classList.add('refreshing');

        // Call refresh callback
        Promise.resolve(this.options.onRefresh()).finally(() => {
            this.endRefresh();
        });
    }

    endRefresh() {
        this.isRefreshing = false;
        
        // Reset UI
        const textElement = this.indicator.querySelector('.pull-to-refresh-text');
        const spinner = this.indicator.querySelector('.pull-to-refresh-spinner');
        
        textElement.textContent = this.options.refreshText;
        spinner.classList.remove('spinning');
        this.indicator.classList.remove('refreshing', 'ready-to-refresh');
        
        this.resetPull();
    }

    resetPull() {
        this.indicator.style.transform = 'translateY(0)';
    }

    destroy() {
        this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
        this.element.removeEventListener('touchmove', this.handleTouchMove.bind(this));
        this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));

        if (this.indicator && this.indicator.parentNode) {
            this.indicator.parentNode.removeChild(this.indicator);
        }

        console.log('Pull-to-refresh destroyed');
    }
}

// Export both classes
export { TouchGestureHandler, PullToRefresh };