import { EditorConfig as Config } from './editor-config.js';

class AutocompleteHelper {
    /**
     * @param {Object} options
     * @param {Function} options.getSceneIds - Returns array of valid scene IDs
     * @param {Function} options.getCurrentSceneId - Returns current scene ID to exclude
     * @param {Function} options.onSelect - Callback when item is selected
     * @param {number} options.delay - Delay before hiding dropdown (ms)
     * @param {number} options.maxItems - Max autocomplete items to show
     */
    constructor(options = {}) {
        this.getSceneIds = options.getSceneIds || (() => []);
        this.getCurrentSceneId = options.getCurrentSceneId || (() => null);
        this.onSelect = options.onSelect || (() => {});
        this.delay = options.delay || Config?.ui?.autocompleteDelay || 150;
        this.maxItems = options.maxItems || Config?.ui?.maxAutocompleteItems || 10;

        this.activeDropdown = null;
        this.boundInputs = new WeakSet();
    }

    /**
     * Set up autocomplete on an input element
     * @param {HTMLInputElement} input - Input element to attach autocomplete to
     */
    attach(input) {
        if (this.boundInputs.has(input)) return;

        const showHandler = () => this.show(input);
        const hideHandler = () => {
            setTimeout(() => this.hide(), this.delay);
        };

        input.addEventListener('focus', showHandler);
        input.addEventListener('input', showHandler);
        input.addEventListener('blur', hideHandler);

        // Store handlers for potential cleanup
        input._autocompleteHandlers = { showHandler, hideHandler };
        this.boundInputs.add(input);
    }

    /**
     * Remove autocomplete from an input element
     * @param {HTMLInputElement} input - Input element to detach from
     */
    detach(input) {
        if (!this.boundInputs.has(input)) return;

        const handlers = input._autocompleteHandlers;
        if (handlers) {
            input.removeEventListener('focus', handlers.showHandler);
            input.removeEventListener('input', handlers.showHandler);
            input.removeEventListener('blur', handlers.hideHandler);
            delete input._autocompleteHandlers;
        }

        this.boundInputs.delete(input);
    }

    /**
     * Show autocomplete dropdown for an input
     * @param {HTMLInputElement} input - Input element
     */
    show(input) {
        this.hide();

        const value = input.value.toLowerCase();
        const currentId = this.getCurrentSceneId();
        const matches = this.getSceneIds()
            .filter(id => id.toLowerCase().includes(value) && id !== currentId)
            .slice(0, this.maxItems);

        if (matches.length === 0) return;

        const dropdown = document.createElement('div');
        dropdown.className = 'autocomplete-dropdown';

        matches.forEach(id => {
            const item = document.createElement('div');
            item.className = 'autocomplete-item';
            item.textContent = id;
            item.addEventListener('mousedown', () => {
                input.value = id;
                this.onSelect(id, input);
                this.hide();
            });
            dropdown.appendChild(item);
        });

        const rect = input.getBoundingClientRect();
        dropdown.style.position = 'fixed';
        dropdown.style.top = rect.bottom + 'px';
        dropdown.style.left = rect.left + 'px';
        dropdown.style.width = rect.width + 'px';
        dropdown.style.zIndex = '10000';

        document.body.appendChild(dropdown);
        this.activeDropdown = dropdown;
    }

    /**
     * Hide autocomplete dropdown
     */
    hide() {
        if (this.activeDropdown) {
            this.activeDropdown.remove();
            this.activeDropdown = null;
        }
    }

    /**
     * Destroy the helper and clean up
     */
    destroy() {
        this.hide();
    }
}

export { AutocompleteHelper };
