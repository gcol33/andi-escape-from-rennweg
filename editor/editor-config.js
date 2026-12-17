import { assets } from './data.ts';

const EditorConfig = {
    // Asset paths relative to editor directory
    assetPaths: {
        bg: '../game/assets/bg/',
        char: '../game/assets/char/',
        music: '../game/assets/music/',
        sfx: '../game/assets/sfx/'
    },

    // Sprite positioning defaults
    sprite: {
        defaultX: 50,
        defaultY: 50,
        defaultScale: 1,
        minX: 5,
        maxX: 95,
        minY: 5,
        maxY: 65,
        ySnapPositions: [10, 25, 45, 65],
        ySnapThresholds: [15, 35, 55],
        scaleDragFactor: 100,
        spacing: 25
    },

    // Graph rendering defaults
    // Note: horizontalSpacing and verticalSpacing must match values in
    // graph-logic.js autoLayout() and both editor renderGraph() functions
    graph: {
        nodeWidth: 140,
        nodeHeight: 50,
        horizontalSpacing: 180,  // Matches layout algorithm
        verticalSpacing: 50,    // Matches layout algorithm
        startX: 100,
        defaultZoom: 1,
        minZoom: 0.1,
        maxZoom: 3,
        zoomStep: 1.2
    },

    // Dice roll defaults
    dice: {
        defaultType: 'd20',
        defaultThreshold: 10,
        maxThreshold: 100
    },

    // UI timing
    ui: {
        autocompleteDelay: 150,
        maxAutocompleteItems: 10,
        toastDuration: 3000
    },

    // Special scene targets that aren't actual scenes
    specialTargets: ['_roll'],

    assets,

    /**
     * Get full asset path
     * @param {string} type - Asset type (bg, char, music, sfx)
     * @param {string} filename - Asset filename
     * @returns {string} Full path to asset
     */
    getAssetPath(type, filename) {
        const basePath = this.assetPaths[type];
        return basePath ? basePath + filename : filename;
    },

    /**
     * Check if a target is a special target (not an actual scene)
     * @param {string} target - Target to check
     * @returns {boolean}
     */
    isSpecialTarget(target) {
        return this.specialTargets.includes(target);
    }
};

export { EditorConfig };
