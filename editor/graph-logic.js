import { connections } from './markdown.ts';

const SPECIAL_TARGETS = new Set(['_roll']);

// ============================================
// GraphData - Pure data model
// ============================================
class GraphData {
    constructor() {
        this.nodes = new Map();
        this.edges = [];
    }

    clear() {
        this.nodes.clear();
        this.edges = [];
    }

    /**
     * Build graph from scene data
     * This logic MUST match exactly between all editors
     *
     * @param {Object} scenes - Scene data keyed by scene ID
     */
    buildFromScenes(scenes) {
        this.clear();

        const hasIncoming = new Set();
        const hasOutgoing = new Set();
        const missingTargets = new Set();

        // Create nodes for each scene
        for (const [id, scene] of Object.entries(scenes)) {
            this.nodes.set(id, {
                id,
                type: GraphData.getSceneType(scene),
                exists: true,
                x: 0,
                y: 0,
                isStart: false,
                isEnding: false,
                hasFlags: scene.require_flags && scene.require_flags.length > 0
            });
        }

        // Build edges from choices and actions
        for (const [id, scene] of Object.entries(scenes)) {
            for (const { target, type, label } of connections(scene)) {
                if (target && !SPECIAL_TARGETS.has(target)) {
                    this.addEdgeTracked(id, target, type, label, hasOutgoing, hasIncoming, missingTargets);
                }
            }
        }

        // Add missing targets as placeholder nodes
        for (const id of missingTargets) {
            this.nodes.set(id, {
                id,
                type: 'scene',
                exists: false,
                x: 0,
                y: 0,
                isStart: false,
                isEnding: false,
                hasFlags: false
            });
        }

        // Mark start/ending nodes
        for (const [id, node] of this.nodes) {
            if (node.exists) {
                node.isStart = !hasIncoming.has(id);
                node.isEnding = !hasOutgoing.has(id);
            }
        }
    }

    /**
     * Add edge with tracking for start/ending detection
     */
    addEdgeTracked(from, to, type, label, hasOutgoing, hasIncoming, missingTargets) {
        // Track for start/ending detection
        hasOutgoing.add(from);
        hasIncoming.add(to);

        // Track missing targets
        if (!this.nodes.has(to)) {
            missingTargets.add(to);
        }

        // Avoid duplicate edges
        const exists = this.edges.some(e => e.from === from && e.to === to && e.type === type);
        if (!exists) {
            this.edges.push({ from, to, type, label });
        }
    }

    addEdge(from, to, type, label = '') {
        // Create placeholder node if target doesn't exist
        if (!this.nodes.has(to)) {
            this.nodes.set(to, {
                id: to,
                type: 'scene',
                exists: false,
                x: 0,
                y: 0,
                isStart: false,
                isEnding: false
            });
        }

        // Avoid duplicate edges
        const exists = this.edges.some(e => e.from === from && e.to === to && e.type === type);
        if (!exists) {
            this.edges.push({ from, to, type, label });
        }
    }

    static getSceneType(scene) {
        if (!scene.actions || scene.actions.length === 0) return 'scene';
        const action = scene.actions[0];
        if (action.type === 'start_battle') return 'battle';
        // Support both 'roll_dice' (used in scenes) and 'dice_roll' (legacy)
        if (action.type === 'roll_dice' || action.type === 'dice_roll') return 'dice';
        return 'scene';
    }

    /**
     * Auto-layout nodes using longest-path depth calculation
     * This ensures consistent layout between main editor and node editor
     */
    autoLayout(options = {}) {
        const {
            horizontalSpacing = 180,
            verticalSpacing = 50,
            startX = 100,
            centerY = 0  // Will be adjusted based on container if provided
        } = options;

        const nodeList = Array.from(this.nodes.values());
        if (nodeList.length === 0) return;

        // Build adjacency maps
        const outgoing = new Map();
        const incoming = new Map();
        const nodeIds = new Set(nodeList.map(n => n.id));

        // Initialize maps for all nodes
        for (const node of nodeList) {
            outgoing.set(node.id, []);
            incoming.set(node.id, []);
        }

        // Add edges only between known nodes
        for (const edge of this.edges) {
            if (nodeIds.has(edge.from) && nodeIds.has(edge.to)) {
                outgoing.get(edge.from).push(edge.to);
                incoming.get(edge.to).push(edge.from);
            }
        }

        // Calculate depth using longest path from any root
        // We need to ensure children always come after their parents
        const depth = new Map();
        const inProgress = new Set(); // For cycle detection

        const calcDepth = (nodeId, currentDepth) => {
            // Cycle detection - don't recurse into nodes we're currently processing
            if (inProgress.has(nodeId)) {
                return;
            }

            const existingDepth = depth.get(nodeId) || 0;

            // Only process if this path gives us a greater depth
            if (currentDepth <= existingDepth && depth.has(nodeId)) {
                return;
            }

            depth.set(nodeId, currentDepth);
            inProgress.add(nodeId);

            const targets = outgoing.get(nodeId) || [];
            for (const targetId of targets) {
                calcDepth(targetId, currentDepth + 1);
            }

            inProgress.delete(nodeId);
        };

        // Start from nodes with no incoming edges (roots)
        const roots = nodeList.filter(n => (incoming.get(n.id) || []).length === 0);
        if (roots.length === 0 && nodeList.length > 0) {
            // No clear roots, start from first node
            roots.push(nodeList[0]);
        }

        for (const root of roots) {
            calcDepth(root.id, 0);
        }

        // Handle any unvisited nodes (disconnected or in cycles)
        for (const node of nodeList) {
            if (!depth.has(node.id)) {
                calcDepth(node.id, 0);
            }
        }

        // Group nodes by depth (layer)
        const layers = new Map();
        for (const node of nodeList) {
            const d = depth.get(node.id) || 0;
            if (!layers.has(d)) layers.set(d, []);
            layers.get(d).push(node.id);
        }

        // Sort layer indices
        const layerIndices = Array.from(layers.keys()).sort((a, b) => a - b);

        // Position nodes
        for (let i = 0; i < layerIndices.length; i++) {
            const layerIdx = layerIndices[i];
            const layer = layers.get(layerIdx);
            const layerHeight = layer.length * verticalSpacing;
            const layerStartY = centerY - layerHeight / 2 + verticalSpacing / 2;

            layer.forEach((nodeId, nodeIndex) => {
                const node = this.nodes.get(nodeId);
                node.x = startX + i * horizontalSpacing;
                node.y = layerStartY + nodeIndex * verticalSpacing;
            });
        }
    }

    /**
     * Get bounding box of all nodes
     */
    getBounds(nodeWidth = 140, nodeHeight = 40) {
        const nodeList = Array.from(this.nodes.values());
        if (nodeList.length === 0) {
            return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 };
        }

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        for (const node of nodeList) {
            minX = Math.min(minX, node.x - nodeWidth / 2);
            maxX = Math.max(maxX, node.x + nodeWidth / 2);
            minY = Math.min(minY, node.y - nodeHeight / 2);
            maxY = Math.max(maxY, node.y + nodeHeight / 2);
        }

        return {
            minX, maxX, minY, maxY,
            width: maxX - minX,
            height: maxY - minY
        };
    }
}

// ============================================
// ChainCompressor - Linear chain compression
// ============================================
const ChainCompressor = {
    /**
     * Compress linear chains (nodes with exactly 1 in and 1 out edge) into single nodes
     * @param {Object} nodes - Node map keyed by ID
     * @param {Array} edges - Edge array
     * @param {Set} expandedChains - Set of chain IDs that should remain expanded
     * @returns {Object} { nodes, edges, chains }
     */
    compress(nodes, edges, expandedChains = new Set()) {
        // Build adjacency
        const outgoing = {}; // nodeId -> [{ to, edge }]
        const incoming = {}; // nodeId -> [{ from, edge }]

        Object.keys(nodes).forEach(id => {
            outgoing[id] = [];
            incoming[id] = [];
        });

        edges.forEach(edge => {
            if (outgoing[edge.from]) outgoing[edge.from].push({ to: edge.to, edge });
            if (incoming[edge.to]) incoming[edge.to].push({ from: edge.from, edge });
        });

        // Find chain-able nodes: exactly 1 incoming, exactly 1 outgoing, same edge type
        const isChainable = (nodeId) => {
            const node = nodes[nodeId];
            if (!node || !node.exists) return false;
            if (node.isStart || node.isEnding) return false;
            if (node.hasFlags) return false; // Don't compress nodes with flags
            const inc = incoming[nodeId];
            const out = outgoing[nodeId];
            if (inc.length !== 1 || out.length !== 1) return false;
            // Must be same edge type (all choices)
            if (inc[0].edge.type !== 'choice' || out[0].edge.type !== 'choice') return false;
            return true;
        };

        // Find chains
        const visited = new Set();
        const chains = {};
        let chainId = 0;

        Object.keys(nodes).forEach(startId => {
            if (visited.has(startId)) return;
            if (!nodes[startId].exists) return;

            // Try to build a chain starting from this node
            const chain = [];
            let current = startId;

            // First, go backwards to find the start of any chain this node is part of
            while (true) {
                const inc = incoming[current];
                if (inc.length !== 1) break;
                const prevId = inc[0].from;
                if (!isChainable(prevId) && !isChainable(current)) break;
                if (visited.has(prevId)) break;
                current = prevId;
            }

            // Now go forward and collect the chain
            while (true) {
                if (visited.has(current)) break;

                const out = outgoing[current];
                if (out.length !== 1) {
                    // End of potential chain - only add if chainable
                    if (chain.length > 0 && isChainable(current)) {
                        chain.push(current);
                        visited.add(current);
                    }
                    break;
                }

                const nextId = out[0].to;

                // Current node can be part of chain if it's chainable
                if (isChainable(current)) {
                    chain.push(current);
                    visited.add(current);
                    current = nextId;
                } else {
                    // Not chainable, but might start a new chain
                    if (chain.length > 0) break;
                    current = nextId;
                }
            }

            // Only create chain if we have 2+ consecutive chainable nodes
            // All nodes in a valid chain must have exactly 1 outgoing edge
            if (chain.length >= 2) {
                const lastNode = chain[chain.length - 1];
                const lastOut = outgoing[lastNode];
                const firstIn = incoming[chain[0]];

                // Only create chain if first has incoming and last has outgoing
                if (firstIn && firstIn.length > 0 && lastOut && lastOut.length > 0) {
                    const id = `chain_${chainId++}`;
                    chains[id] = {
                        nodes: chain,
                        start: firstIn[0].from,
                        end: lastOut[0].to,
                        startEdge: firstIn[0].edge,
                        endEdge: lastOut[0].edge
                    };
                }
            }
        });

        // Build new nodes and edges
        const newNodes = {};
        const newEdges = [];
        const chainedNodes = new Set();

        // Mark all nodes that are part of chains
        Object.values(chains).forEach(chain => {
            chain.nodes.forEach(id => chainedNodes.add(id));
        });

        // Add non-chained nodes
        Object.keys(nodes).forEach(id => {
            if (!chainedNodes.has(id)) {
                newNodes[id] = { ...nodes[id] };
            }
        });

        // Add chain nodes (or expanded chain nodes)
        Object.entries(chains).forEach(([chainId, chain]) => {
            if (expandedChains.has(chainId)) {
                // Expanded - add all individual nodes
                chain.nodes.forEach(id => {
                    newNodes[id] = { ...nodes[id] };
                });
            } else {
                // Collapsed - add single chain node with display name showing first → ... → last
                const firstName = chain.nodes[0];
                const lastName = chain.nodes[chain.nodes.length - 1];
                newNodes[chainId] = {
                    id: chainId,
                    exists: true,
                    isChain: true,
                    chainNodes: chain.nodes,
                    chainLength: chain.nodes.length,
                    displayName: `${firstName} → ... → ${lastName}`,
                    shortName: `${firstName} → ${lastName}`
                };
            }
        });

        // Add edges
        edges.forEach(edge => {
            // Find which chain (if any) contains from/to
            let fromChainId = null, toChainId = null;
            Object.entries(chains).forEach(([cid, chain]) => {
                if (chain.nodes.includes(edge.from)) fromChainId = cid;
                if (chain.nodes.includes(edge.to)) toChainId = cid;
            });

            // Skip internal chain edges
            if (fromChainId && toChainId && fromChainId === toChainId && !expandedChains.has(fromChainId)) {
                return;
            }

            let newFrom = edge.from;
            let newTo = edge.to;

            // Replace with chain node if collapsed
            if (fromChainId && !expandedChains.has(fromChainId)) {
                // Only if this is the exit edge from the chain
                const chain = chains[fromChainId];
                if (edge.from === chain.nodes[chain.nodes.length - 1]) {
                    newFrom = fromChainId;
                } else {
                    return; // Internal edge, skip
                }
            }
            if (toChainId && !expandedChains.has(toChainId)) {
                // Only if this is the entry edge to the chain
                const chain = chains[toChainId];
                if (edge.to === chain.nodes[0]) {
                    newTo = toChainId;
                } else {
                    return; // Internal edge, skip
                }
            }

            // Avoid duplicate edges
            const edgeKey = `${newFrom}->${newTo}`;
            if (!newEdges.find(e => `${e.from}->${e.to}` === edgeKey)) {
                newEdges.push({ ...edge, from: newFrom, to: newTo });
            }
        });

        return { nodes: newNodes, edges: newEdges, chains };
    },

    /**
     * Find which chain a node belongs to
     * @param {string} nodeId - Node ID to look for
     * @param {Object} chains - Chains object from compress()
     * @returns {string|null} Chain ID or null
     */
    findChainForNode(nodeId, chains) {
        for (const [chainId, chain] of Object.entries(chains)) {
            if (chain.nodes.includes(nodeId)) {
                return chainId;
            }
        }
        return null;
    },

    /**
     * Get all chain IDs
     * @param {Object} chains - Chains object from compress()
     * @returns {Array<string>} Array of chain IDs
     */
    getChainIds(chains) {
        return Object.keys(chains);
    }
};

// ============================================

export { GraphData, ChainCompressor };
