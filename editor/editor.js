import { fieldEditor } from './fields.ts';
import { EditorStorage as Storage } from './editor-storage.js';
import { GraphData, ChainCompressor } from './graph-logic.js';
import { initThemeSelector } from './data.ts';
import { ChoiceEditor } from './choice-editor.js';
import { EditorConfig as config } from './editor-config.js';
import { connections, retarget, parseMarkdownScene, generateMarkdown, metadataFields } from './markdown.ts';

const Editor = (function() {
    // === State ===
    const state = {
        scenes: {},           // All loaded scenes by ID
        currentSceneId: null, // Currently editing scene
        modified: false,      // Has current scene been modified?
        modifiedScenes: new Set(), // Track which scenes have unsaved changes
        draggedSprite: null,  // Currently dragged sprite element
        selectedSprite: null, // Currently selected sprite on canvas
        resizingSprite: null, // Sprite being resized with Shift
        initialResizeData: null, // Initial data for resize operation
        musicPlaying: false,
        // File System Access API
        scenesDirectoryHandle: null, // Handle to scenes folder for saving .md files
        // Text block navigation
        textBlocks: [''],     // Current text blocks array
        currentTextBlockIndex: 0,
        // Graph view state
        graph: {
            zoom: 1,
            panX: 0,
            panY: 0,
            isPanning: false,
            startPanX: 0,
            startPanY: 0,
            contextMenuNode: null,  // Node currently shown in context menu
            // Node dragging
            draggingNode: null,
            dragOffsetX: 0,
            dragOffsetY: 0,
            nodePositions: {},  // Custom positions keyed by node ID
            expandedChains: new Set(),  // Chain IDs that are expanded
            compressChains: true  // Whether to compress linear chains
        }
    };

    // === Logging Utilities ===
    // Standardized logging with consistent prefixes
    const log = {
        info: function(msg) {
            console.log('Editor: ' + msg);
        },
        warn: function(msg) {
            console.warn('Editor: ' + msg);
        },
        error: function(msg) {
            console.error('Editor: ' + msg);
        }
    };

    // === DOM References ===
    let elements = {};
    let refreshFields;

    // === Shared Component Instances ===
    let choiceEditor = null;
    // === Initialization ===
    function init() {
        cacheElements();
        initSharedComponents();
        setupEventListeners();
        populateAssetSelectors();
        populateSpriteGallery();
        initThemeSelector(elements.themeSelect);

        // Auto-load scenes on startup
        autoLoadScenes();
    }

    function initSharedComponents() {
        choiceEditor = new ChoiceEditor({
            container: elements.choicesContainer,
            onModified: onSceneModified,
            getSceneIds: () => Object.keys(state.scenes),
            currentSceneId: () => state.currentSceneId
        });
    }

    function autoLoadScenes() {
        state.scenes = Storage.autoLoad();
        renderSceneList();
        const id = new URLSearchParams(location.search).get('scene') ?? Storage.getCurrentScene();
        loadScene(Object.hasOwn(state.scenes, id) ? id : 'start');
    }

    function cacheElements() {
        elements = {
            // Scene list
            sceneList: document.getElementById('scene-list'),
            sceneSearchInput: document.getElementById('scene-search-input'),
            newSceneBtn: document.getElementById('new-scene-btn'),
            importScenesBtn: document.getElementById('import-scenes-btn'),

            // Canvas
            currentSceneName: document.getElementById('current-scene-name'),
            previewBtn: document.getElementById('preview-btn'),
            saveBtn: document.getElementById('save-btn'),
            downloadBtn: document.getElementById('download-btn'),
            exportAllBtn: document.getElementById('export-all-btn'),
            themeSelect: document.getElementById('theme-select'),
            canvasPreview: document.getElementById('canvas-preview'),
            previewBackground: document.getElementById('preview-background'),
            previewSprites: document.getElementById('preview-sprites'),
            previewText: document.getElementById('preview-text'),
            dropZone: document.getElementById('drop-zone'),
            spriteGallery: document.getElementById('sprite-gallery'),

            // Properties
            sceneId: document.getElementById('scene-id'),
            bgSelect: document.getElementById('bg-select'),
            bgPreview: document.getElementById('bg-preview'),
            musicSelect: document.getElementById('music-select'),
            musicPreviewBtn: document.getElementById('music-preview-btn'),
            musicPlayer: document.getElementById('music-player'),
            choicesContainer: document.getElementById('choices-container'),
            addChoiceBtn: document.getElementById('add-choice-btn'),

            // Text editing (on canvas)
            previewTextarea: document.getElementById('preview-text'),
            textBlockIndicator: document.getElementById('text-block-indicator'),
            textPrevBtn: document.getElementById('text-prev-btn'),
            textNextBtn: document.getElementById('text-next-btn'),
            textAddBtn: document.getElementById('text-add-btn'),
            textDeleteBtn: document.getElementById('text-delete-btn'),

            metadata: document.getElementById('metadata'),

            // Incoming (sidebar)
            incomingScenes: document.getElementById('incoming-scenes'),

            // Node connections panel
            incomingConnections: document.getElementById('incoming-connections'),
            outgoingConnections: document.getElementById('outgoing-connections'),
            nodeCurrentScene: document.getElementById('node-current-scene'),

            // Delete
            deleteSceneBtn: document.getElementById('delete-scene-btn'),
            deleteModal: document.getElementById('delete-modal'),
            deleteWarnings: document.getElementById('delete-warnings'),
            deleteCancelBtn: document.getElementById('delete-cancel-btn'),
            deleteConfirmBtn: document.getElementById('delete-confirm-btn'),

            // Graph
            graphBtn: document.getElementById('graph-btn'),
            graphModal: document.getElementById('graph-modal'),
            graphSvg: document.getElementById('graph-svg'),
            graphContainer: document.getElementById('graph-container'),
            graphClose: document.getElementById('graph-close'),
            graphZoomIn: document.getElementById('graph-zoom-in'),
            graphZoomOut: document.getElementById('graph-zoom-out'),
            graphReset: document.getElementById('graph-reset'),
            graphResetLayout: document.getElementById('graph-reset-layout'),
            graphExportPng: document.getElementById('graph-export-png'),
            graphFullEditor: document.getElementById('graph-full-editor'),

            // Graph context menu
            graphContextMenu: document.getElementById('graph-context-menu'),
            ctxEditScene: document.getElementById('ctx-edit-scene'),
            ctxRenameScene: document.getElementById('ctx-rename-scene'),
            ctxViewFlags: document.getElementById('ctx-view-flags'),
            ctxDeleteScene: document.getElementById('ctx-delete-scene')
        };
    }

    function setupEventListeners() {
        // Scene list
        elements.newSceneBtn.addEventListener('click', createNewScene);
        elements.importScenesBtn.addEventListener('click', importScenes);
        elements.sceneSearchInput.addEventListener('input', filterSceneList);

        // Save/Download
        elements.saveBtn.addEventListener('click', saveCurrentScene);
        elements.downloadBtn.addEventListener('click', downloadCurrentScene);
        elements.exportAllBtn.addEventListener('click', exportAllScenes);
        elements.previewBtn.addEventListener('click', previewInGame);

        // Scene properties
        elements.sceneId.addEventListener('input', onSceneModified);
        elements.bgSelect.addEventListener('change', onBackgroundChange);
        elements.musicSelect.addEventListener('change', onSceneModified);
        elements.musicPreviewBtn.addEventListener('click', toggleMusicPreview);

        // Text block navigation (on canvas)
        elements.textPrevBtn.addEventListener('click', () => navigateTextBlock(-1));
        elements.textNextBtn.addEventListener('click', () => navigateTextBlock(1));
        elements.textAddBtn.addEventListener('click', addNewTextBlock);
        elements.textDeleteBtn.addEventListener('click', deleteCurrentTextBlock);
        elements.previewTextarea.addEventListener('input', onTextBlockInput);

        elements.addChoiceBtn.addEventListener('click', () => choiceEditor.addChoice());
        refreshFields = fieldEditor(elements.metadata, onSceneModified);
        elements.metadata.addEventListener('input', onSceneModified);

        // Delete
        elements.deleteSceneBtn.addEventListener('click', showDeleteModal);
        elements.deleteCancelBtn.addEventListener('click', hideDeleteModal);
        elements.deleteConfirmBtn.addEventListener('click', confirmDelete);

        // Graph
        elements.graphBtn.addEventListener('click', showGraphModal);
        elements.graphClose.addEventListener('click', hideGraphModal);
        elements.graphZoomIn.addEventListener('click', () => zoomGraph(1.2));
        elements.graphZoomOut.addEventListener('click', () => zoomGraph(0.8));
        elements.graphReset.addEventListener('click', resetGraphView);
        elements.graphResetLayout.addEventListener('click', resetGraphLayout);
        elements.graphExportPng.addEventListener('click', exportGraphAsPng);
        if (elements.graphFullEditor) {
            elements.graphFullEditor.addEventListener('click', openFullGraphEditor);
        } else {
            console.error('graphFullEditor element not found');
        }
        elements.graphModal.addEventListener('click', (e) => {
            if (e.target === elements.graphModal) hideGraphModal();
        });

        // Graph context menu
        elements.ctxEditScene.addEventListener('click', ctxEditScene);
        elements.ctxRenameScene.addEventListener('click', ctxRenameScene);
        elements.ctxViewFlags.addEventListener('click', ctxViewFlags);
        elements.ctxDeleteScene.addEventListener('click', ctxDeleteScene);
        document.addEventListener('click', hideContextMenu);

        // Collapsible sections
        document.querySelectorAll('.collapsible-header').forEach(header => {
            header.addEventListener('click', toggleCollapsible);
        });

        // Drag & drop for sprites
        setupSpriteDragDrop();

        // Background drag & drop
        setupBackgroundDragDrop();

        // Click outside to deselect sprite
        elements.canvasPreview.addEventListener('click', (e) => {
            if (e.target === elements.previewSprites || e.target === elements.previewBackground) {
                deselectSprite();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', handleKeyboard);
    }

    // === Asset Selectors ===
    function populateAssetSelectors() {
        // Backgrounds
        config.assets.backgrounds.forEach(bg => {
            const option = document.createElement('option');
            option.value = bg;
            option.textContent = bg.replace('.jpg', '').replace(/_/g, ' ');
            elements.bgSelect.appendChild(option);
        });

        // Music
        config.assets.music.forEach(music => {
            const option = document.createElement('option');
            option.value = music;
            option.textContent = music.replace('.mp3', '').replace(/_/g, ' ');
            elements.musicSelect.appendChild(option);
        });
    }

    function populateSpriteGallery() {
        elements.spriteGallery.innerHTML = '';

        config.assets.sprites.forEach(sprite => {
            const thumb = document.createElement('div');
            thumb.className = 'sprite-thumb';
            thumb.dataset.sprite = sprite;
            thumb.draggable = true;
            thumb.title = sprite.replace('.svg', '').replace(/_/g, ' ');

            const img = document.createElement('img');
            img.src = config.assetPaths.char + sprite;
            img.alt = sprite;

            thumb.appendChild(img);
            elements.spriteGallery.appendChild(thumb);
        });
    }

    // === Sprite Drag & Drop ===
    function setupSpriteDragDrop() {
        // Drag from gallery
        elements.spriteGallery.addEventListener('dragstart', (e) => {
            const thumb = e.target.closest('.sprite-thumb');
            if (thumb) {
                thumb.classList.add('dragging');
                e.dataTransfer.setData('text/plain', thumb.dataset.sprite);
                e.dataTransfer.effectAllowed = 'copy';

                // Use the image inside the thumb as the drag image
                const img = thumb.querySelector('img');
                if (img) {
                    // Create a smaller drag image
                    e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2);
                }
            }
        });

        elements.spriteGallery.addEventListener('dragend', (e) => {
            const thumb = e.target.closest('.sprite-thumb');
            if (thumb) {
                thumb.classList.remove('dragging');
            }
        });

        // Drop on entire canvas (background + sprites area)
        elements.canvasPreview.addEventListener('dragover', (e) => {
            // Only allow sprite drops (not file drops which are for background)
            if (e.dataTransfer.types.includes('text/plain')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
            }
        });

        elements.canvasPreview.addEventListener('drop', (e) => {
            const spriteFile = e.dataTransfer.getData('text/plain');
            if (spriteFile && spriteFile.endsWith('.svg')) {
                e.preventDefault();
                // Calculate position relative to sprite layer
                const rect = elements.previewSprites.getBoundingClientRect();
                let x = ((e.clientX - rect.left) / rect.width) * 100;
                let yRaw = ((e.clientY - rect.top) / rect.height) * 100;

                // Snap Y to preset positions based on drop zone
                const thresholds = config.sprite.ySnapThresholds;
                const positions = config.sprite.ySnapPositions;
                let y = positions[positions.length - 1]; // default to lowest
                for (let i = 0; i < thresholds.length; i++) {
                    if (yRaw < thresholds[i]) {
                        y = positions[i];
                        break;
                    }
                }

                // Clamp X to reasonable bounds
                x = Math.max(config.sprite.minX, Math.min(config.sprite.maxX, x));

                addSpriteToCanvas(spriteFile, x, y);
            }
        });

        // Drag sprites on canvas
        elements.previewSprites.addEventListener('mousedown', onSpriteMouseDown);
        document.addEventListener('mousemove', onSpriteMouseMove);
        document.addEventListener('mouseup', onSpriteMouseUp);
    }

    function addSpriteToCanvas(spriteFile, x, y, scale, autoSelect, source = null) {
        // Use config defaults if not provided
        x = x !== undefined ? x : config.sprite.defaultX;
        y = y !== undefined ? y : config.sprite.defaultY;
        scale = scale !== undefined ? scale : config.sprite.defaultScale;
        autoSelect = autoSelect !== undefined ? autoSelect : true;
        const sprite = document.createElement('div');
        sprite.className = 'sprite';
        sprite.dataset.file = spriteFile;
        sprite.dataset.source = JSON.stringify(source);
        sprite.dataset.initial = JSON.stringify({ file: spriteFile, x, y, ...(scale !== 1 ? { scale } : {}) });
        sprite.dataset.x = x;
        sprite.dataset.y = y;
        sprite.dataset.scale = scale;

        // Position: x/y are center of sprite
        sprite.style.left = x + '%';
        sprite.style.top = y + '%';
        sprite.style.transform = `translate(-50%, -100%) scale(${scale})`;
        sprite.style.transformOrigin = 'bottom center';

        const img = document.createElement('img');
        img.src = config.assetPaths.char + spriteFile;
        img.alt = spriteFile;
        img.draggable = false;

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'sprite-delete-btn';
        deleteBtn.title = 'Remove sprite';
        deleteBtn.innerHTML = '<svg viewBox="0 0 10 10" width="8" height="8"><line x1="1" y1="1" x2="9" y2="9" stroke="white" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="1" x2="1" y2="9" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sprite.remove();
            onSceneModified();
        });

        sprite.appendChild(img);
        sprite.appendChild(deleteBtn);
        sprite.addEventListener('click', (e) => {
            e.stopPropagation();
            selectSprite(sprite);
        });

        elements.previewSprites.appendChild(sprite);
        if (autoSelect) {
            selectSprite(sprite);
            onSceneModified();
        }
    }

    function selectSprite(sprite) {
        deselectSprite();
        sprite.classList.add('selected');
        state.selectedSprite = sprite;
    }

    function deselectSprite() {
        if (state.selectedSprite) {
            state.selectedSprite.classList.remove('selected');
            state.selectedSprite = null;
        }
    }

    function onSpriteMouseDown(e) {
        const sprite = e.target.closest('.sprite');
        if (sprite && !e.target.classList.contains('sprite-delete-btn')) {
            selectSprite(sprite);
            e.preventDefault();

            if (e.shiftKey) {
                // Shift+drag = resize
                state.resizingSprite = sprite;
                state.initialResizeData = {
                    startY: e.clientY,
                    startScale: parseFloat(sprite.dataset.scale) || 1
                };
                sprite.classList.add('resizing');
            } else {
                // Normal drag = move
                state.draggedSprite = sprite;
                sprite.classList.add('dragging');
            }
        }
    }

    function onSpriteMouseMove(e) {
        if (state.draggedSprite) {
            // Moving sprite
            const rect = elements.previewSprites.getBoundingClientRect();
            let x = ((e.clientX - rect.left) / rect.width) * 100;
            let y = ((e.clientY - rect.top) / rect.height) * 100;

            // Clamp to bounds
            x = Math.max(config.sprite.minX, Math.min(config.sprite.maxX, x));
            y = Math.max(config.sprite.minY, Math.min(config.sprite.maxY, y));

            state.draggedSprite.style.left = x + '%';
            state.draggedSprite.style.top = y + '%';
            state.draggedSprite.dataset.x = x;
            state.draggedSprite.dataset.y = y;
        }

        if (state.resizingSprite && state.initialResizeData) {
            // Resizing sprite - drag up to grow, drag down to shrink
            const deltaY = state.initialResizeData.startY - e.clientY;
            const scaleFactor = deltaY / config.sprite.scaleDragFactor;
            let newScale = state.initialResizeData.startScale + scaleFactor;

            // Clamp scale between 0.2 and 3
            newScale = Math.max(0.2, Math.min(3, newScale));

            state.resizingSprite.dataset.scale = newScale;
            state.resizingSprite.style.transform = `translate(-50%, -100%) scale(${newScale})`;
        }
    }

    function onSpriteMouseUp() {
        if (state.draggedSprite) {
            state.draggedSprite.classList.remove('dragging');
            state.draggedSprite = null;
            onSceneModified();
        }

        if (state.resizingSprite) {
            state.resizingSprite.classList.remove('resizing');
            state.resizingSprite = null;
            state.initialResizeData = null;
            onSceneModified();
        }
    }

    // === Background Drag & Drop ===
    function setupBackgroundDragDrop() {
        const container = document.getElementById('canvas-container');

        container.addEventListener('dragover', (e) => {
            if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                elements.dropZone.classList.remove('hidden');
            }
        });

        container.addEventListener('dragleave', (e) => {
            if (!container.contains(e.relatedTarget)) {
                elements.dropZone.classList.add('hidden');
            }
        });

        container.addEventListener('drop', (e) => {
            e.preventDefault();
            elements.dropZone.classList.add('hidden');

            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].type.startsWith('image/')) {
                handleBackgroundDrop(files[0]);
            }
        });
    }

    function handleBackgroundDrop(file) {
        alert('Copy ' + file.name + ' to assets/bg/ and set bg: ' + file.name + ' in the scene Markdown. Then reload the editor.');
    }

    // === Scene Management ===
    function createNewScene() {

        const newId = 'new_scene_' + Date.now();
        const scene = {
            id: newId,
            bg: null,
            music: null,
            chars: [],
            set_flags: [],
            require_flags: [],
            add_items: [],
            remove_items: [],
            actions: [],
            textBlocks: ['Enter your story text here...'],
            choices: []
        };

        state.scenes[newId] = scene;
        state.currentSceneId = newId;
        state.modified = true;

        renderSceneList();
        loadSceneIntoEditor(scene);

        elements.sceneId.focus();
        elements.sceneId.select();
    }

    function loadScene(sceneId) {

        const scene = state.scenes[sceneId];
        if (!scene) return;

        state.currentSceneId = sceneId;
        state.modified = false;

        // Save current scene ID so it persists on refresh
        Storage.setCurrentScene(sceneId);

        loadSceneIntoEditor(scene);
        highlightCurrentScene();
    }

    function loadSceneIntoEditor(scene) {
        // Deselect any selected sprite
        deselectSprite();

        // Scene ID
        elements.sceneId.value = scene.id;
        elements.currentSceneName.textContent = scene.id;

        // Background
        elements.bgSelect.value = scene.bg || '';
        updateBackgroundPreview(scene.bg);

        // Music
        elements.musicSelect.value = scene.music || '';
        stopMusicPreview();

        // Clear and rebuild sprites
        elements.previewSprites.innerHTML = '';
        if (scene.chars && scene.chars.length > 0) {
            scene.chars.forEach((char, index) => {
                // Handle both old format (string) and new format (object with position)
                if (typeof char === 'string') {
                    // Old format: distribute evenly, vertically centered
                    const x = config.sprite.defaultX + (index - (scene.chars.length - 1) / 2) * config.sprite.spacing;
                    addSpriteToCanvas(char, x, config.sprite.defaultY, config.sprite.defaultScale, false, char);
                } else {
                    // New format with position and optional scale
                    addSpriteToCanvas(char.file, char.x === undefined ? config.sprite.defaultX : char.x * 100, char.y === undefined ? config.sprite.defaultY : char.y * 100, Number(char.scale ?? 1), false, char);
                }
            });
        }

        // Text blocks - load into state and display first
        state.textBlocks = scene.textBlocks && scene.textBlocks.length > 0
            ? [...scene.textBlocks]
            : [''];
        state.currentTextBlockIndex = 0;
        updateTextBlockDisplay();

        choiceEditor.loadChoices(scene.choices);
        elements.metadata.value = scene.metadata ?? '';
        refreshFields();

        // Incoming references (sidebar)
        updateIncomingScenes(scene.id);

        // Node connections panel
        updateNodeConnections(scene);

        // Enable buttons
        elements.saveBtn.disabled = false;
        elements.deleteSceneBtn.disabled = false;

        state.modified = false;
    }

    function updateBackgroundPreview(bg) {
        if (bg) {
            elements.previewBackground.style.backgroundImage = `url(${config.assetPaths.bg}${bg})`;
            elements.bgPreview.style.backgroundImage = `url(${config.assetPaths.bg}${bg})`;
            elements.bgPreview.innerHTML = '';
        } else {
            elements.previewBackground.style.backgroundImage = 'none';
            elements.bgPreview.style.backgroundImage = 'none';
            elements.bgPreview.innerHTML = '<span class="placeholder">No background</span>';
        }
    }

    // === Text Block Navigation (on canvas) ===
    function updateTextBlockDisplay() {
        const total = state.textBlocks.length;
        const current = state.currentTextBlockIndex + 1;

        // Update indicator
        elements.textBlockIndicator.textContent = `Block ${current} / ${total}`;

        // Update textarea content
        elements.previewTextarea.value = state.textBlocks[state.currentTextBlockIndex] || '';

        // Update button states
        elements.textPrevBtn.disabled = state.currentTextBlockIndex <= 0;
        elements.textNextBtn.disabled = state.currentTextBlockIndex >= total - 1;
        elements.textDeleteBtn.disabled = total <= 1; // Can't delete last block
    }

    function navigateTextBlock(direction) {
        // Save current text first
        saveCurrentTextBlock();

        const newIndex = state.currentTextBlockIndex + direction;
        if (newIndex >= 0 && newIndex < state.textBlocks.length) {
            state.currentTextBlockIndex = newIndex;
            updateTextBlockDisplay();
        }
    }

    function saveCurrentTextBlock() {
        state.textBlocks[state.currentTextBlockIndex] = elements.previewTextarea.value;
    }

    function onTextBlockInput() {
        saveCurrentTextBlock();
        onSceneModified();
    }

    function addNewTextBlock() {
        // Save current first
        saveCurrentTextBlock();

        // Add new block after current
        state.currentTextBlockIndex++;
        state.textBlocks.splice(state.currentTextBlockIndex, 0, '');

        updateTextBlockDisplay();
        elements.previewTextarea.focus();
        onSceneModified();
    }

    function deleteCurrentTextBlock() {
        if (state.textBlocks.length <= 1) return;

        state.textBlocks.splice(state.currentTextBlockIndex, 1);

        // Adjust index if we deleted the last block
        if (state.currentTextBlockIndex >= state.textBlocks.length) {
            state.currentTextBlockIndex = state.textBlocks.length - 1;
        }

        updateTextBlockDisplay();
        onSceneModified();
    }

    function getTextBlocksFromEditor() {
        // Make sure current is saved
        saveCurrentTextBlock();
        // Return non-empty blocks
        return state.textBlocks.filter(b => b.trim());
    }

    // === Scene List ===
    function renderSceneList() {
        elements.sceneList.innerHTML = '';

        const searchTerm = elements.sceneSearchInput.value.toLowerCase();
        const sortedIds = Object.keys(state.scenes).sort();

        sortedIds.forEach(id => {
            if (searchTerm && !id.toLowerCase().includes(searchTerm)) return;

            const item = document.createElement('div');
            item.className = 'scene-item';
            if (id === state.currentSceneId) item.classList.add('active');
            if (state.modifiedScenes.has(id)) item.classList.add('modified');

            const icon = document.createElement('span');
            icon.className = 'scene-icon';
            icon.textContent = id === 'start' ? '▶' : '•';

            const name = document.createElement('span');
            name.className = 'scene-name';
            name.textContent = id;

            item.appendChild(icon);
            item.appendChild(name);
            item.addEventListener('click', () => loadScene(id));

            elements.sceneList.appendChild(item);
        });
    }

    function filterSceneList() {
        renderSceneList();
    }

    function highlightCurrentScene() {
        elements.sceneList.querySelectorAll('.scene-item').forEach(item => {
            const name = item.querySelector('.scene-name').textContent;
            item.classList.toggle('active', name === state.currentSceneId);
        });
    }

    // === Incoming Scenes ===
    function updateIncomingScenes(sceneId) {
        elements.incomingScenes.innerHTML = '';

        const incoming = findIncomingScenes(sceneId);

        if (incoming.length === 0) {
            elements.incomingScenes.innerHTML = '<span class="placeholder">No scenes link here</span>';
            return;
        }

        incoming.forEach(ref => {
            const item = document.createElement('div');
            item.className = 'incoming-item';
            item.textContent = `${ref.from} (${ref.type})`;
            item.addEventListener('click', () => loadScene(ref.from));
            elements.incomingScenes.appendChild(item);
        });
    }

    function findIncomingScenes(targetId) {
        return Object.values(state.scenes).flatMap(scene =>
            connections(scene).filter(edge => scene.id !== targetId && edge.target === targetId)
                .map(edge => ({ from: scene.id, type: edge.type })));
    }

    // === Node Connections Panel ===
    function updateNodeConnections(scene) {
        // Update current scene name in center
        elements.nodeCurrentScene.textContent = scene.id || 'No scene';

        // Update incoming connections
        updateIncomingConnectionsPanel(scene.id);

        // Update outgoing connections
        updateOutgoingConnectionsPanel(scene);
    }

    function updateIncomingConnectionsPanel(sceneId) {
        elements.incomingConnections.innerHTML = '';

        const incoming = findIncomingScenes(sceneId);

        if (incoming.length === 0) {
            elements.incomingConnections.innerHTML = '<span class="placeholder">No scenes lead here</span>';
            return;
        }

        incoming.forEach(ref => {
            const node = document.createElement('div');
            node.className = 'connection-node';
            node.innerHTML = `
                <span class="connection-name">${ref.from}</span>
                <span class="connection-type type-${ref.type}">${ref.type}</span>
            `;
            node.title = `Click to go to ${ref.from}`;
            node.addEventListener('click', () => loadScene(ref.from));
            elements.incomingConnections.appendChild(node);
        });
    }

    function updateOutgoingConnectionsPanel(scene) {
        elements.outgoingConnections.innerHTML = '';

        const outgoing = connections(scene).filter(edge => edge.target !== scene.id);
        if (outgoing.length === 0) {
            elements.outgoingConnections.innerHTML = '<span class="placeholder">End scene (no outputs)</span>';
            return;
        }

        outgoing.forEach(ref => {
            const node = document.createElement('div');
            node.className = 'connection-node';

            // Check if target scene exists
            const exists = state.scenes[ref.target];

            node.innerHTML = `
                <span class="connection-name">${ref.target}</span>
                <span class="connection-type type-${ref.type}">${ref.type}</span>
            `;
            node.title = exists
                ? `Click to go to ${ref.target}`
                : `${ref.target} (scene not found - click to create)`;

            if (!exists) {
                node.style.borderColor = 'var(--warning)';
            }

            node.addEventListener('click', () => {
                if (exists) {
                    loadScene(ref.target);
                } else {
                    // Offer to create the scene
                    if (confirm(`Scene "${ref.target}" doesn't exist. Create it?`)) {
                        createSceneWithId(ref.target);
                    }
                }
            });
            elements.outgoingConnections.appendChild(node);
        });
    }

    function createSceneWithId(id) {
        const newScene = {
            id: id,
            bg: '',
            chars: [],
            textBlocks: [''],
            choices: [],
            set_flags: [],
            require_flags: [],
            add_items: [],
            remove_items: [],
            actions: []
        };

        state.scenes[id] = newScene;
        state.currentSceneId = id;

        loadSceneIntoEditor(newScene);
        renderSceneList();
        onSceneModified();
    }

    function clearNodeConnections() {
        elements.nodeCurrentScene.textContent = 'No scene selected';
        elements.incomingConnections.innerHTML = '<span class="placeholder">No scenes lead here</span>';
        elements.outgoingConnections.innerHTML = '<span class="placeholder">No outgoing connections</span>';
    }

    // === Story Graph ===
    function showGraphModal() {
        elements.graphModal.classList.remove('hidden');
        renderGraph();
        resetGraphView(); // Call after renderGraph so nodes exist
        setupGraphPanning();
    }

    function hideGraphModal() {
        elements.graphModal.classList.add('hidden');
    }

    function resetGraphView() {
        // Fit all nodes in view
        const container = elements.graphContainer;
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;
        const nodes = elements.graphSvg.querySelectorAll('.graph-node rect');

        if (nodes.length === 0) {
            state.graph.zoom = 1;
            state.graph.panX = 0;
            state.graph.panY = 0;
            updateGraphTransform();
            return;
        }

        // Calculate bounding box of all nodes
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        nodes.forEach(rect => {
            const x = parseFloat(rect.getAttribute('x'));
            const y = parseFloat(rect.getAttribute('y'));
            const width = parseFloat(rect.getAttribute('width'));
            const height = parseFloat(rect.getAttribute('height'));
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x + width);
            maxY = Math.max(maxY, y + height);
        });

        const graphWidth = maxX - minX;
        const graphHeight = maxY - minY;
        const padding = 50;

        // Calculate zoom to fit
        const scaleX = (containerWidth - padding * 2) / graphWidth;
        const scaleY = (containerHeight - padding * 2) / graphHeight;
        state.graph.zoom = Math.min(scaleX, scaleY, 1.5); // Cap at 1.5x zoom
        state.graph.zoom = Math.max(state.graph.zoom, 0.2); // Min 0.2x zoom

        // Center the graph
        const scaledWidth = graphWidth * state.graph.zoom;
        const scaledHeight = graphHeight * state.graph.zoom;
        state.graph.panX = (containerWidth - scaledWidth) / 2 - minX * state.graph.zoom;
        state.graph.panY = (containerHeight - scaledHeight) / 2 - minY * state.graph.zoom;

        updateGraphTransform();
    }

    function resetGraphLayout() {
        state.graph.nodePositions = {};
        renderGraph();
    }

    function zoomGraph(factor) {
        state.graph.zoom = Math.max(0.2, Math.min(3, state.graph.zoom * factor));
        updateGraphTransform();
    }

    function updateGraphTransform() {
        const g = elements.graphSvg.querySelector('g');
        if (g) {
            g.setAttribute('transform',
                `translate(${state.graph.panX}, ${state.graph.panY}) scale(${state.graph.zoom})`);
        }
    }

    function openFullGraphEditor() {
        console.log('openFullGraphEditor called');
        // Save current state first
        saveScenesToStorage();
        // Navigate to the full graph editor
        window.location.href = 'node_editor.html';
    }

    function exportGraphAsPng() {
        const svg = elements.graphSvg;
        const g = svg.querySelector('g');
        if (!g) return;

        // Get bounding box of all content
        const nodes = svg.querySelectorAll('.graph-node rect');
        if (nodes.length === 0) return;

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        nodes.forEach(rect => {
            const x = parseFloat(rect.getAttribute('x'));
            const y = parseFloat(rect.getAttribute('y'));
            const width = parseFloat(rect.getAttribute('width'));
            const height = parseFloat(rect.getAttribute('height'));
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x + width);
            maxY = Math.max(maxY, y + height);
        });

        const padding = 50;
        const exportWidth = maxX - minX + padding * 2;
        const exportHeight = maxY - minY + padding * 2;

        // Get computed styles for inline embedding
        const bgColor = getComputedStyle(elements.graphContainer).backgroundColor || '#1a1a2e';
        const styles = getComputedStyle(document.documentElement);
        const accentColor = styles.getPropertyValue('--accent').trim() || '#4a9eff';
        const successColor = styles.getPropertyValue('--success').trim() || '#4ade80';
        const dangerColor = styles.getPropertyValue('--danger').trim() || '#f87171';
        const warningColor = styles.getPropertyValue('--warning').trim() || '#fbbf24';
        const textColor = styles.getPropertyValue('--text-primary').trim() || '#ffffff';
        const bgTertiary = styles.getPropertyValue('--bg-tertiary').trim() || '#2a2a4a';
        const borderColor = styles.getPropertyValue('--border').trim() || '#444';

        // Clone SVG for export
        const clonedSvg = svg.cloneNode(true);
        clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clonedSvg.setAttribute('width', exportWidth);
        clonedSvg.setAttribute('height', exportHeight);
        clonedSvg.setAttribute('viewBox', `0 0 ${exportWidth} ${exportHeight}`);

        // Reset transform and translate to fit content
        const clonedG = clonedSvg.querySelector('g');
        clonedG.setAttribute('transform', `translate(${-minX + padding}, ${-minY + padding})`);

        // Add background rect
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('width', exportWidth);
        bgRect.setAttribute('height', exportHeight);
        bgRect.setAttribute('fill', bgColor);
        clonedSvg.insertBefore(bgRect, clonedG);

        // Apply inline styles to edges
        clonedSvg.querySelectorAll('.graph-edge').forEach(path => {
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke-width', '1.5');
            if (path.classList.contains('choice')) {
                path.setAttribute('stroke', accentColor);
            } else if (path.classList.contains('success')) {
                path.setAttribute('stroke', successColor);
            } else if (path.classList.contains('failure')) {
                path.setAttribute('stroke', dangerColor);
            }
        });

        // Apply inline styles to arrowheads
        clonedSvg.querySelectorAll('.graph-edge-arrow').forEach(arrow => {
            if (arrow.classList.contains('success')) {
                arrow.setAttribute('fill', successColor);
            } else if (arrow.classList.contains('failure')) {
                arrow.setAttribute('fill', dangerColor);
            } else {
                arrow.setAttribute('fill', accentColor);
            }
        });

        // Apply inline styles to nodes
        clonedSvg.querySelectorAll('.graph-node').forEach(node => {
            const rect = node.querySelector('rect');
            const text = node.querySelector('text');

            if (rect) {
                rect.setAttribute('rx', '4');
                rect.setAttribute('stroke-width', '1.5');
                if (node.classList.contains('start')) {
                    rect.setAttribute('fill', accentColor);
                    rect.setAttribute('stroke', accentColor);
                } else if (node.classList.contains('missing')) {
                    rect.setAttribute('fill', 'transparent');
                    rect.setAttribute('stroke', warningColor);
                    rect.setAttribute('stroke-dasharray', '4 2');
                } else if (node.classList.contains('ending')) {
                    rect.setAttribute('fill', bgTertiary);
                    rect.setAttribute('stroke', accentColor);
                    rect.setAttribute('stroke-width', '2');
                } else {
                    rect.setAttribute('fill', bgTertiary);
                    rect.setAttribute('stroke', borderColor);
                }
            }

            if (text) {
                text.setAttribute('font-size', '11px');
                text.setAttribute('font-family', 'sans-serif');
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('dominant-baseline', 'middle');
                if (node.classList.contains('start')) {
                    text.setAttribute('fill', '#ffffff');
                } else if (node.classList.contains('missing')) {
                    text.setAttribute('fill', warningColor);
                } else {
                    text.setAttribute('fill', textColor);
                }
            }
        });

        // Export as SVG
        const svgData = new XMLSerializer().serializeToString(clonedSvg);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'story-graph.svg';
        a.click();
        URL.revokeObjectURL(url);
    }

    function setupGraphPanning() {
        const container = elements.graphContainer;

        container.onmousedown = (e) => {
            // If clicking on a node, start node dragging
            const nodeGroup = e.target.closest('.graph-node');
            if (nodeGroup) {
                const nodeId = nodeGroup.dataset.nodeId;
                if (nodeId) {
                    state.graph.draggingNode = nodeId;
                    // Get the node's current position
                    const rect = nodeGroup.querySelector('rect');
                    const nodeX = parseFloat(rect.getAttribute('x')) + 50; // center of node (width/2)
                    const nodeY = parseFloat(rect.getAttribute('y')) + 15; // center of node (height/2)
                    // Calculate mouse position in graph space
                    const mouseX = (e.clientX - state.graph.panX) / state.graph.zoom;
                    const mouseY = (e.clientY - state.graph.panY) / state.graph.zoom;
                    // Store offset from mouse to node center
                    state.graph.dragOffsetX = nodeX - mouseX;
                    state.graph.dragOffsetY = nodeY - mouseY;
                    nodeGroup.classList.add('dragging');
                    e.preventDefault();
                    return;
                }
            }
            // Otherwise, start panning
            state.graph.isPanning = true;
            state.graph.startPanX = e.clientX - state.graph.panX;
            state.graph.startPanY = e.clientY - state.graph.panY;
        };

        container.onmousemove = (e) => {
            // Handle node dragging
            if (state.graph.draggingNode) {
                const nodeId = state.graph.draggingNode;
                // Calculate new position in graph coordinate space, applying the offset
                const mouseX = (e.clientX - state.graph.panX) / state.graph.zoom;
                const mouseY = (e.clientY - state.graph.panY) / state.graph.zoom;
                const newX = mouseX + state.graph.dragOffsetX;
                const newY = mouseY + state.graph.dragOffsetY;

                // Update stored position
                state.graph.nodePositions[nodeId] = { x: newX, y: newY };

                // Re-render graph with new position
                renderGraph();
                return;
            }

            // Handle panning
            if (!state.graph.isPanning) return;
            state.graph.panX = e.clientX - state.graph.startPanX;
            state.graph.panY = e.clientY - state.graph.startPanY;
            updateGraphTransform();
        };

        container.onmouseup = () => {
            if (state.graph.draggingNode) {
                const nodeGroup = elements.graphSvg.querySelector(`[data-node-id="${state.graph.draggingNode}"]`);
                if (nodeGroup) nodeGroup.classList.remove('dragging');
                state.graph.draggingNode = null;
            }
            state.graph.isPanning = false;
        };

        container.onmouseleave = () => {
            if (state.graph.draggingNode) {
                const nodeGroup = elements.graphSvg.querySelector(`[data-node-id="${state.graph.draggingNode}"]`);
                if (nodeGroup) nodeGroup.classList.remove('dragging');
                state.graph.draggingNode = null;
            }
            state.graph.isPanning = false;
        };

        // Mouse wheel zoom - zoom towards cursor position
        container.onwheel = (e) => {
            e.preventDefault();
            const rect = container.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const factor = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.2, Math.min(3, state.graph.zoom * factor));

            // Adjust pan to keep mouse position stable
            const zoomRatio = newZoom / state.graph.zoom;
            state.graph.panX = mouseX - (mouseX - state.graph.panX) * zoomRatio;
            state.graph.panY = mouseY - (mouseY - state.graph.panY) * zoomRatio;
            state.graph.zoom = newZoom;

            updateGraphTransform();
        };
    }

    function renderGraph() {
        const svg = elements.graphSvg;
        const container = elements.graphContainer;
        const width = container.clientWidth;
        const height = container.clientHeight;

        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.innerHTML = '';

        const graphData = new GraphData();
        graphData.buildFromScenes(state.scenes);

        // Convert GraphData to the format expected by chain compression and rendering
        const nodes = {};
        const edges = [...graphData.edges]; // Copy edges array

        for (const [id, node] of graphData.nodes) {
            nodes[id] = {
                id: node.id,
                exists: node.exists,
                hasFlags: node.hasFlags,
                isStart: node.isStart,
                isEnding: node.isEnding,
                type: node.type
            };
        }

        // Compress linear chains if enabled (using shared ChainCompressor)
        let displayNodes = nodes;
        let displayEdges = edges;
        const chains = {}; // chainId -> { nodes: [...], start: id, end: id }

        if (state.graph.compressChains) {
            const result = ChainCompressor.compress(nodes, edges, state.graph.expandedChains);
            displayNodes = result.nodes;
            displayEdges = result.edges;
            Object.assign(chains, result.chains);
        }

        // Layout using shared algorithm (via GraphData)
        // Convert displayNodes to GraphData format for layout
        const layoutGraphData = new GraphData();
        for (const [id, node] of Object.entries(displayNodes)) {
            layoutGraphData.nodes.set(id, {
                id,
                exists: node.exists !== false,
                isStart: node.isStart || false,
                isEnding: node.isEnding || false,
                hasFlags: node.hasFlags || false,
                type: node.type || 'scene',
                x: 0,
                y: 0
            });
        }
        layoutGraphData.edges = displayEdges;

        // Use shared layout algorithm
        layoutGraphData.autoLayout({
            horizontalSpacing: 180,
            verticalSpacing: 50,
            startX: 100,
            centerY: height / 2
        });

        // Build positions map from layoutGraphData
        const nodeList = Object.values(displayNodes);
        const positions = {};
        for (const [id, node] of layoutGraphData.nodes) {
            positions[id] = { x: node.x, y: node.y };
        }

        // Apply any custom positions from dragging
        Object.keys(state.graph.nodePositions).forEach(nodeId => {
            if (positions[nodeId]) {
                positions[nodeId] = { ...state.graph.nodePositions[nodeId] };
            }
        });

        // Create main group for transformations
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');

        // Draw edges first (behind nodes)
        edges.forEach(edge => {
            const fromPos = positions[edge.from];
            const toPos = positions[edge.to];
            if (!fromPos || !toPos) return;

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const d = createEdgePath(fromPos, toPos);
            path.setAttribute('d', d);
            path.classList.add('graph-edge', edge.type);
            g.appendChild(path);

            // Add arrowhead
            const arrow = createArrowhead(toPos, edge.type);
            g.appendChild(arrow);
        });

        // Draw nodes
        const nodeWidth = 100;
        const nodeHeight = 30;
        const chainNodeWidth = 120;

        nodeList.forEach(node => {
            const pos = positions[node.id];
            if (!pos) return;

            const isChainNode = node.isChain;
            const width = isChainNode ? chainNodeWidth : nodeWidth;

            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.classList.add('graph-node');
            group.dataset.nodeId = node.id;  // For drag handling
            if (!node.exists) group.classList.add('missing');
            if (node.isStart) group.classList.add('start');
            if (node.isEnding) group.classList.add('ending');
            if (node.hasFlags) group.classList.add('has-flags');
            if (isChainNode) group.classList.add('chain');
            if (node.id === state.currentSceneId) group.classList.add('current');
            if (state.graph.draggingNode === node.id) group.classList.add('dragging');

            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', pos.x - width / 2);
            rect.setAttribute('y', pos.y - nodeHeight / 2);
            rect.setAttribute('width', width);
            rect.setAttribute('height', nodeHeight);
            group.appendChild(rect);

            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', pos.x);
            text.setAttribute('y', pos.y);

            // Display name
            let displayName;
            if (isChainNode) {
                displayName = node.shortName;
            } else {
                displayName = node.id.length > 14 ? node.id.substring(0, 12) + '...' : node.id;
            }
            text.textContent = displayName;
            group.appendChild(text);

            // Click handler
            group.addEventListener('click', () => {
                if (isChainNode) {
                    // Toggle chain expansion
                    if (state.graph.expandedChains.has(node.id)) {
                        state.graph.expandedChains.delete(node.id);
                    } else {
                        state.graph.expandedChains.add(node.id);
                    }
                    renderGraph();
                    resetGraphView();
                } else if (node.exists) {
                    hideGraphModal();
                    loadScene(node.id);
                } else {
                    if (confirm(`Scene "${node.id}" doesn't exist. Create it?`)) {
                        hideGraphModal();
                        createSceneWithId(node.id);
                    }
                }
            });

            // Right-click for context menu (not for chains)
            if (!isChainNode) {
                group.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    showGraphContextMenu(e, node);
                });
            }

            // Tooltip
            const title = isChainNode ? node.displayName : node.id;
            group.setAttribute('title', title);
            g.appendChild(group);
        });

        svg.appendChild(g);
        updateGraphTransform();
    }

    // Note: Chain compression is now handled by shared ChainCompressor in graph-logic.js
    // Note: Layout is now handled by shared GraphData.autoLayout() in graph-logic.js

    function createEdgePath(fromNode, toNode) {
        const nodeWidth = 100;

        // Start from right edge of from node
        const startX = fromNode.x + nodeWidth / 2;
        const startY = fromNode.y;

        // End at left edge of to node
        const endX = toNode.x - nodeWidth / 2;
        const endY = toNode.y;

        // Create curved path
        const midX = (startX + endX) / 2;

        return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
    }

    function createArrowhead(toNode, type) {
        const nodeWidth = 100;
        const endX = toNode.x - nodeWidth / 2;
        const endY = toNode.y;

        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        const size = 6;

        // Arrow pointing left
        arrow.setAttribute('points',
            `${endX},${endY} ${endX + size},${endY - size/2} ${endX + size},${endY + size/2}`);
        arrow.classList.add('graph-edge-arrow', type);

        return arrow;
    }

    // === Graph Context Menu ===
    function showGraphContextMenu(e, node) {
        state.graph.contextMenuNode = node;

        const menu = elements.graphContextMenu;
        menu.classList.remove('hidden');

        // Position menu at click location
        menu.style.left = e.clientX + 'px';
        menu.style.top = e.clientY + 'px';

        // Adjust if menu would go off screen
        const rect = menu.getBoundingClientRect();
        if (rect.right > window.innerWidth) {
            menu.style.left = (e.clientX - rect.width) + 'px';
        }
        if (rect.bottom > window.innerHeight) {
            menu.style.top = (e.clientY - rect.height) + 'px';
        }

        // Disable options for missing nodes
        elements.ctxEditScene.disabled = !node.exists;
        elements.ctxRenameScene.disabled = !node.exists;
        elements.ctxDeleteScene.disabled = !node.exists;
    }

    function hideContextMenu() {
        elements.graphContextMenu.classList.add('hidden');
        state.graph.contextMenuNode = null;
    }

    function ctxEditScene() {
        const node = state.graph.contextMenuNode;
        if (!node || !node.exists) return;

        hideContextMenu();
        hideGraphModal();
        loadScene(node.id);
    }

    function ctxRenameScene() {
        const node = state.graph.contextMenuNode;
        if (!node || !node.exists) return;

        const newId = prompt(`Rename scene "${node.id}" to:`, node.id);
        if (!newId || newId === node.id) {
            hideContextMenu();
            return;
        }

        const cleanId = newId.trim().replace(/\s+/g, '_');

        // Check for conflicts
        if (state.scenes[cleanId]) {
            alert(`A scene with ID "${cleanId}" already exists.`);
            hideContextMenu();
            return;
        }

        // Rename the scene
        const scene = state.scenes[node.id];
        Reflect.deleteProperty(state.scenes, node.id);
        scene.id = cleanId;
        state.scenes[cleanId] = scene;

        retarget(Object.values(state.scenes), node.id, cleanId);

        // Update current scene if needed
        if (state.currentSceneId === node.id) {
            state.currentSceneId = cleanId;
            elements.sceneId.value = cleanId;
            elements.currentSceneName.textContent = cleanId;
        }

        saveScenesToStorage();
        renderSceneList();
        renderGraph();
        hideContextMenu();
    }

    function ctxViewFlags() {
        const node = state.graph.contextMenuNode;
        if (!node) {
            hideContextMenu();
            return;
        }

        const scene = state.scenes[node.id];
        let message = `Flags for "${node.id}":\n\n`;

        if (!scene) {
            message += '(Scene does not exist yet)';
        } else {
            // Required flags
            if (scene.require_flags && scene.require_flags.length > 0) {
                message += `Requires:\n  • ${scene.require_flags.join('\n  • ')}\n\n`;
            } else {
                message += 'Requires: (none)\n\n';
            }

            // Set flags
            if (scene.set_flags && scene.set_flags.length > 0) {
                message += `Sets:\n  • ${scene.set_flags.join('\n  • ')}`;
            } else {
                message += 'Sets: (none)';
            }
        }

        alert(message);
        hideContextMenu();
    }

    function ctxDeleteScene() {
        const node = state.graph.contextMenuNode;
        if (!node || !node.exists) return;

        // Check for incoming references
        const incoming = findIncomingScenes(node.id);
        let message = `Are you sure you want to delete "${node.id}"?`;

        if (incoming.length > 0) {
            const refs = incoming.map(r => r.from).join(', ');
            message += `\n\nWarning: This scene is referenced by: ${refs}`;
        }

        if (!confirm(message)) {
            hideContextMenu();
            return;
        }

        // Delete the scene
        Reflect.deleteProperty(state.scenes, node.id);

        // If this was the current scene, clear editor
        if (state.currentSceneId === node.id) {
            state.currentSceneId = null;
            elements.sceneId.value = '';
            elements.currentSceneName.textContent = 'No scene selected';
            elements.previewSprites.innerHTML = '';
            elements.saveBtn.disabled = true;
            elements.deleteSceneBtn.disabled = true;
            clearNodeConnections();
        }

        saveScenesToStorage();
        renderSceneList();
        renderGraph();
        hideContextMenu();
    }

    // === Save / Export ===
    function onSceneModified() {
        state.modified = true;
        if (state.currentSceneId) {
            state.modifiedScenes.add(state.currentSceneId);
        }
        elements.saveBtn.disabled = false;
        highlightCurrentScene();
    }

    function onBackgroundChange() {
        const bg = elements.bgSelect.value;
        updateBackgroundPreview(bg);
        onSceneModified();
    }

    function saveCurrentScene(event) {
        if (!state.currentSceneId) return;

        const oldId = state.currentSceneId;
        const newId = elements.sceneId.value.trim().replace(/\s+/g, '_');

        if (!newId) {
            alert('Scene ID is required');
            elements.sceneId.focus();
            return;
        }

        // Check for ID conflicts
        if (newId !== oldId && state.scenes[newId]) {
            alert(`A scene with ID "${newId}" already exists. Please choose a different ID.`);
            return;
        }

        let fields;
        try {
            fields = metadataFields(elements.metadata.value);
        } catch (error) {
            alert(error.message);
            return;
        }

        // Get sprites from canvas
        const sprites = [];
        elements.previewSprites.querySelectorAll('.sprite').forEach(sprite => {
            const spriteData = {
                file: sprite.dataset.file,
                x: parseFloat(sprite.dataset.x),
                y: parseFloat(sprite.dataset.y)
            };
            const scale = parseFloat(sprite.dataset.scale);
            if (scale && scale !== 1) {
                spriteData.scale = scale;
            }
            const original = JSON.parse(sprite.dataset.source);
            if (sprite.dataset.initial === JSON.stringify(spriteData) && original) {
                sprites.push(original);
            } else {
                spriteData.x /= 100;
                spriteData.y /= 100;
                sprites.push(spriteData);
            }
        });

        // Build scene object
        const scene = {
            id: newId,
            bg: elements.bgSelect.value || null,
            music: elements.musicSelect.value || null,
            chars: sprites,
            ...fields,
            metadata: elements.metadata.value,
            textBlocks: getTextBlocksFromEditor(),
            choices: choiceEditor.getChoices()
        };

        // Update scenes object
        if (newId !== oldId) {
            Reflect.deleteProperty(state.scenes, oldId);
            retarget([...Object.values(state.scenes), scene], oldId, newId);
            state.modifiedScenes.delete(oldId);
        }
        state.scenes[newId] = scene;
        state.currentSceneId = newId;
        if (newId !== oldId) loadSceneIntoEditor(scene);
        state.modified = false;
        state.modifiedScenes.delete(newId);

        // Save to localStorage
        saveScenesToStorage();

        // Save .md file to scenes folder
        if (event) saveSceneToFile(scene);

        // Update UI
        elements.currentSceneName.textContent = newId;
        renderSceneList();
        updateIncomingScenes(newId);
        updateNodeConnections(scene);

        return scene;
    }

    /**
     * Save scene as .md file to the scenes directory
     * Uses File System Access API if available
     */
    async function saveSceneToFile(scene) {
        const md = generateMarkdown(scene);
        const fileName = `${scene.id}.md`;

        if (!window.showDirectoryPicker) return;
        try {
            state.scenesDirectoryHandle ??= await window.showDirectoryPicker({
                id: 'scenes-folder', mode: 'readwrite'
            });
            const handle = await state.scenesDirectoryHandle.getFileHandle(fileName, { create: true });
            const writable = await handle.createWritable();
            await writable.write(md);
            await writable.close();
        } catch (error) {
            state.scenesDirectoryHandle = null;
            if (error.name !== 'AbortError') alert(error.message);
        }
    }

    function downloadCurrentScene() {
        if (!state.currentSceneId) {
            alert('No scene selected to download.');
            return;
        }

        // Validate scene ID first
        const sceneIdValue = elements.sceneId.value.trim().replace(/\s+/g, '_');
        if (!sceneIdValue) {
            alert('Scene ID is required before downloading.');
            elements.sceneId.focus();
            return;
        }

        const scene = saveCurrentScene();
        if (!scene) {
            alert('Scene could not be saved. Please check your scene data.');
            return;
        }

        const md = generateMarkdown(scene);

        // Download
        const blob = new Blob([md], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = scene.id + '.md';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    async function exportAllScenes() {
        const sceneIds = Object.keys(state.scenes);

        if (sceneIds.length === 0) {
            alert('No scenes to export.');
            return;
        }

        // Save current scene first if there's one being edited
        if (state.currentSceneId && !saveCurrentScene()) return;

        // Generate all markdown files and download them individually
        // Put them in a scenes/ folder structure via zip
        const files = [];

        sceneIds.forEach(sceneId => {
            const scene = state.scenes[sceneId];
            if (scene) {
                const md = generateMarkdown(scene);
                files.push({
                    name: `${scene.id}.md`,
                    content: md
                });
            }
        });

        if (files.length === 0) {
            alert('No valid scenes to export.');
            return;
        }

        // Create a simple zip file manually (no external library needed)
        const zipBlob = await createZipBlob(files);

        // Download the zip
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'scenes.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        log.info('Exported ' + files.length + ' scenes to scenes.zip');
    }

    // Simple ZIP file creator (no compression, just store)
    async function createZipBlob(files) {
        const localFiles = [];
        const centralDir = [];
        let offset = 0;

        for (const file of files) {
            const fileName = new TextEncoder().encode(file.name);
            const fileContent = new TextEncoder().encode(file.content);

            // Local file header
            const localHeader = new Uint8Array(30 + fileName.length);
            const localView = new DataView(localHeader.buffer);

            localView.setUint32(0, 0x04034b50, true); // Local file header signature
            localView.setUint16(4, 20, true);          // Version needed
            localView.setUint16(6, 0, true);           // General purpose flag
            localView.setUint16(8, 0, true);           // Compression method (store)
            localView.setUint16(10, 0, true);          // File time
            localView.setUint16(12, 0, true);          // File date
            localView.setUint32(14, crc32(fileContent), true); // CRC-32
            localView.setUint32(18, fileContent.length, true); // Compressed size
            localView.setUint32(22, fileContent.length, true); // Uncompressed size
            localView.setUint16(26, fileName.length, true);    // File name length
            localView.setUint16(28, 0, true);          // Extra field length
            localHeader.set(fileName, 30);

            // Central directory header
            const centralHeader = new Uint8Array(46 + fileName.length);
            const centralView = new DataView(centralHeader.buffer);

            centralView.setUint32(0, 0x02014b50, true);  // Central dir signature
            centralView.setUint16(4, 20, true);           // Version made by
            centralView.setUint16(6, 20, true);           // Version needed
            centralView.setUint16(8, 0, true);            // General purpose flag
            centralView.setUint16(10, 0, true);           // Compression method
            centralView.setUint16(12, 0, true);           // File time
            centralView.setUint16(14, 0, true);           // File date
            centralView.setUint32(16, crc32(fileContent), true); // CRC-32
            centralView.setUint32(20, fileContent.length, true); // Compressed size
            centralView.setUint32(24, fileContent.length, true); // Uncompressed size
            centralView.setUint16(28, fileName.length, true);    // File name length
            centralView.setUint16(30, 0, true);           // Extra field length
            centralView.setUint16(32, 0, true);           // Comment length
            centralView.setUint16(34, 0, true);           // Disk number start
            centralView.setUint16(36, 0, true);           // Internal attributes
            centralView.setUint32(38, 0, true);           // External attributes
            centralView.setUint32(42, offset, true);      // Offset of local header
            centralHeader.set(fileName, 46);

            localFiles.push(localHeader, fileContent);
            centralDir.push(centralHeader);

            offset += localHeader.length + fileContent.length;
        }

        // End of central directory
        const eocd = new Uint8Array(22);
        const eocdView = new DataView(eocd.buffer);
        const centralDirSize = centralDir.reduce((sum, h) => sum + h.length, 0);

        eocdView.setUint32(0, 0x06054b50, true);  // EOCD signature
        eocdView.setUint16(4, 0, true);           // Disk number
        eocdView.setUint16(6, 0, true);           // Disk with central dir
        eocdView.setUint16(8, files.length, true);  // Entries on this disk
        eocdView.setUint16(10, files.length, true); // Total entries
        eocdView.setUint32(12, centralDirSize, true); // Central dir size
        eocdView.setUint32(16, offset, true);     // Central dir offset
        eocdView.setUint16(20, 0, true);          // Comment length

        return new Blob([...localFiles, ...centralDir, eocd], { type: 'application/zip' });
    }

    // CRC-32 calculation for ZIP
    function crc32(data) {
        let crc = 0xFFFFFFFF;
        const table = getCrc32Table();

        for (let i = 0; i < data.length; i++) {
            crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 0xFF];
        }

        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function getCrc32Table() {
        if (!getCrc32Table.table) {
            const table = new Uint32Array(256);
            for (let i = 0; i < 256; i++) {
                let c = i;
                for (let j = 0; j < 8; j++) {
                    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                }
                table[i] = c;
            }
            getCrc32Table.table = table;
        }
        return getCrc32Table.table;
    }

    // === Delete Scene ===
    function showDeleteModal() {
        if (!state.currentSceneId) return;

        const dependencies = findIncomingScenes(state.currentSceneId);

        let warningsHtml = '';
        if (dependencies.length > 0) {
            warningsHtml = '<div class="warning">⚠️ This scene is referenced by:</div><ul class="warning-list">';
            dependencies.forEach(dep => {
                warningsHtml += `<li>${dep.from} (${dep.type})</li>`;
            });
            warningsHtml += '</ul><div class="warning">Deleting will break these connections!</div>';
        } else {
            warningsHtml = '<p>This scene is not referenced by any other scenes.</p>';
        }

        elements.deleteWarnings.innerHTML = warningsHtml;
        elements.deleteModal.classList.remove('hidden');
    }

    function hideDeleteModal() {
        elements.deleteModal.classList.add('hidden');
    }

    function confirmDelete() {
        if (!state.currentSceneId) return;

        const idToDelete = state.currentSceneId;
        Reflect.deleteProperty(state.scenes, idToDelete);
        state.modifiedScenes.delete(idToDelete);
        state.currentSceneId = null;
        state.modified = false;

        saveScenesToStorage();
        renderSceneList();

        // Clear editor
        elements.sceneId.value = '';
        elements.currentSceneName.textContent = 'No scene selected';
        elements.bgSelect.value = '';
        updateBackgroundPreview(null);
        elements.musicSelect.value = '';
        elements.previewSprites.innerHTML = '';
        elements.choicesContainer.innerHTML = '';
        elements.metadata.value = '';
        refreshFields();
        elements.incomingScenes.innerHTML = '<span class="placeholder">Save scene to see references</span>';

        // Clear text editor
        state.textBlocks = [''];
        state.currentTextBlockIndex = 0;
        elements.previewTextarea.value = '';
        elements.textBlockIndicator.textContent = 'Block 1 / 1';
        elements.textPrevBtn.disabled = true;
        elements.textNextBtn.disabled = true;
        elements.textDeleteBtn.disabled = true;

        elements.saveBtn.disabled = true;
        elements.deleteSceneBtn.disabled = true;

        hideDeleteModal();
    }

    // === Storage ===
    function saveScenesToStorage() {
        Storage.saveScenes(state.scenes);
        Storage.setCurrentScene(state.currentSceneId);
    }

    // === Import ===
    function importScenes() {
        // Create file input for importing .md files
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.md';
        input.multiple = true;

        input.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            let imported = 0;

            for (const file of files) {
                try {
                    const content = await file.text();
                    const scene = parseMarkdownScene(content);
                    if (scene && scene.id) {
                        state.scenes[scene.id] = scene;
                        imported++;
                    }
                } catch (err) {
                    log.error('Error importing ' + file.name + ': ' + err.message);
                }
            }

            if (imported > 0) {
                saveScenesToStorage();
                renderSceneList();
                if (state.currentSceneId) loadScene(state.currentSceneId);
                alert(`Imported ${imported} scene(s)`);
            }
        });

        input.click();
    }

    // === Music Preview ===
    function toggleMusicPreview() {
        const music = elements.musicSelect.value;

        if (state.musicPlaying) {
            stopMusicPreview();
        } else if (music && music !== 'none') {
            elements.musicPlayer.src = config.assetPaths.music + music;
            elements.musicPlayer.play();
            elements.musicPreviewBtn.textContent = 'Stop';
            state.musicPlaying = true;
        }
    }

    function stopMusicPreview() {
        elements.musicPlayer.pause();
        elements.musicPlayer.currentTime = 0;
        elements.musicPreviewBtn.textContent = 'Play';
        state.musicPlaying = false;
    }

    // === Preview in Game ===
    function previewInGame() {
        const query = new URLSearchParams({ scene: state.currentSceneId, theme: elements.themeSelect.value });
        window.open('../?' + query, '_blank', 'noopener');
    }

    // === Collapsible Sections ===
    function toggleCollapsible(e) {
        const header = e.currentTarget;
        const content = header.nextElementSibling;
        const icon = header.querySelector('.collapse-icon');

        content.classList.toggle('collapsed');
        icon.textContent = content.classList.contains('collapsed') ? '+' : '−';
    }

    // === Keyboard Shortcuts ===
    function handleKeyboard(e) {
        // Ctrl+S to save
        if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            saveCurrentScene(e);
        }

        // Delete selected sprite
        if (e.key === 'Delete' && state.selectedSprite) {
            state.selectedSprite.remove();
            state.selectedSprite = null;
            onSceneModified();
        }

        // Escape to deselect
        if (e.key === 'Escape') {
            deselectSprite();
        }

        // Arrow keys for text block navigation (only when not in textarea)
        if (!document.activeElement.matches('input, textarea, select')) {
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                navigateTextBlock(-1);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                navigateTextBlock(1);
            }
        }
    }

    // === Public API ===
    return {
        init: init,
        getScenes: () => state.scenes,
        getCurrentScene: () => state.scenes[state.currentSceneId]
    };

})();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Editor.init();
    // Show page after initialization to prevent FOUC
    document.documentElement.classList.add('loaded');
});
