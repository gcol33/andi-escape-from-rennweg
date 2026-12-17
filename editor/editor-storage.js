import { collection } from './data.ts';

const EditorStorage = {
    // Storage keys - single source of truth
    KEYS: {
        SCENES: 'andi_editor_markdown',
        CURRENT_SCENE: 'andi_editor_current_scene',
        GRAPH_POSITIONS: 'andi_editor_graph_positions'
    },

    /**
     * Save scenes to localStorage
     * @param {Object} scenes - Scene data object
     * @returns {boolean} Success status
     */
    saveScenes(scenes) {
        try {
            localStorage.setItem(this.KEYS.SCENES, JSON.stringify(scenes));
            return true;
        } catch (e) {
            console.warn('EditorStorage: Failed to save scenes:', e.message);
            return false;
        }
    },

    /**
     * Load scenes from localStorage
     * @returns {Object|null} Scene data or null if not found/error
     */
    loadScenes() {
        try {
            const data = localStorage.getItem(this.KEYS.SCENES);
            if (data) {
                const scenes = JSON.parse(data);
                if (scenes && typeof scenes === 'object' && Object.keys(scenes).length > 0) {
                    return scenes;
                }
            }
            return null;
        } catch (e) {
            console.warn('EditorStorage: Failed to load scenes:', e.message);
            return null;
        }
    },

    /**
     * Set current scene ID
     * @param {string} sceneId - Scene ID to save
     */
    setCurrentScene(sceneId) {
        try {
            if (sceneId) {
                localStorage.setItem(this.KEYS.CURRENT_SCENE, sceneId);
            }
        } catch {
            // Ignore storage errors for non-critical data
        }
    },

    /**
     * Get current scene ID
     * @returns {string|null} Scene ID or null
     */
    getCurrentScene() {
        try {
            return localStorage.getItem(this.KEYS.CURRENT_SCENE);
        } catch {
            return null;
        }
    },

    /**
     * Save graph node positions
     * @param {Object} positions - Node positions keyed by node ID
     */
    saveGraphPositions(positions) {
        try {
            localStorage.setItem(this.KEYS.GRAPH_POSITIONS, JSON.stringify(positions));
        } catch {
            // Ignore
        }
    },

    /**
     * Load graph node positions
     * @returns {Object} Node positions or empty object
     */
    loadGraphPositions() {
        try {
            const data = localStorage.getItem(this.KEYS.GRAPH_POSITIONS);
            return data ? JSON.parse(data) : {};
        } catch {
            return {};
        }
    },

    /**
     * Clear all editor data from localStorage
     */
    clear() {
        try {
            Object.values(this.KEYS).forEach(key => {
                localStorage.removeItem(key);
            });
        } catch (e) {
            console.warn('EditorStorage: Failed to clear storage:', e.message);
        }
    },

    autoLoad() {
        return this.loadScenes() ?? structuredClone(collection);
    }
};

export { EditorStorage };
