/**
 * me-rkdown Interactive 2D Knowledge Graph View Engine
 * Canvas-based Hardware-Accelerated Force-Directed Graph
 */
class KnowledgeGraph {
  constructor(canvasContainerId, onNodeClick) {
    this.container = document.getElementById(canvasContainerId);
    this.onNodeClick = onNodeClick;
    this.canvas = null;
    this.ctx = null;
    
    this.nodes = [];
    this.links = [];
    this.nodeMap = new Map();
    
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.isDragging = false;
    this.dragNode = null;
    this.hoverNode = null;
    this.lastMouse = { x: 0, y: 0 };
    this.filterQuery = '';
    
    this.animId = null;
    this.isRunning = false;
    this.alpha = 1.0;
    
    this.init();
  }

  init() {
    if (!this.container) return;
    this.container.innerHTML = `
      <div class="graph-toolbar">
        <div class="graph-search-box">
          <i data-lucide="search"></i>
          <input type="text" id="graph-filter-input" placeholder="Grafikte ara..." autocomplete="off">
        </div>
        <div class="graph-actions">
          <button class="graph-btn" id="graph-btn-center" title="Merkeze Hizala"><i data-lucide="crosshair"></i></button>
          <button class="graph-btn" id="graph-btn-zoom-in" title="Yakınlaştır"><i data-lucide="zoom-in"></i></button>
          <button class="graph-btn" id="graph-btn-zoom-out" title="Uzaklaştır"><i data-lucide="zoom-out"></i></button>
          <button class="graph-btn" id="graph-btn-restart" title="Fiziği Yeniden Başlat"><i data-lucide="refresh-cw"></i></button>
        </div>
      </div>
      <canvas id="graph-view-canvas"></canvas>
      <div class="graph-tooltip" id="graph-tooltip"></div>
    `;

    this.canvas = this.container.querySelector('#graph-view-canvas');
    this.tooltip = this.container.querySelector('#graph-tooltip');
    this.ctx = this.canvas.getContext('2d');

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.setupEvents();
  }

  resizeCanvas() {
    if (!this.canvas || !this.container) return;
    const rect = this.container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  setupEvents() {
    const searchInput = this.container.querySelector('#graph-filter-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.filterQuery = e.target.value.toLowerCase().trim();
      });
    }

    const btnCenter = this.container.querySelector('#graph-btn-center');
    if (btnCenter) btnCenter.addEventListener('click', () => this.centerCamera());

    const btnZoomIn = this.container.querySelector('#graph-btn-zoom-in');
    if (btnZoomIn) btnZoomIn.addEventListener('click', () => { this.camera.zoom = Math.min(this.camera.zoom * 1.25, 3.5); });

    const btnZoomOut = this.container.querySelector('#graph-btn-zoom-out');
    if (btnZoomOut) btnZoomOut.addEventListener('click', () => { this.camera.zoom = Math.max(this.camera.zoom / 1.25, 0.2); });

    const btnRestart = this.container.querySelector('#graph-btn-restart');
    if (btnRestart) btnRestart.addEventListener('click', () => { this.alpha = 1.0; });

    // Mouse Interaction
    this.canvas.addEventListener('mousedown', (e) => {
      const mouse = this.getCanvasPoint(e);
      const hit = this.findNodeAt(mouse.x, mouse.y);
      if (hit) {
        this.dragNode = hit;
        this.alpha = 0.6;
      } else {
        this.isDragging = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.container.contains(e.target) && !this.isDragging && !this.dragNode) return;
      
      const mouse = this.getCanvasPoint(e);
      
      if (this.dragNode) {
        this.dragNode.x = mouse.x;
        this.dragNode.y = mouse.y;
        this.dragNode.vx = 0;
        this.dragNode.vy = 0;
        this.alpha = 0.4;
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.camera.x += dx;
        this.camera.y += dy;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else {
        const hit = this.findNodeAt(mouse.x, mouse.y);
        if (hit !== this.hoverNode) {
          this.hoverNode = hit;
          this.canvas.style.cursor = hit ? 'pointer' : 'grab';
          if (hit) {
            this.showTooltip(e.clientX, e.clientY, hit);
          } else {
            this.hideTooltip();
          }
        }
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
      this.dragNode = null;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      const mouse = this.getCanvasPoint(e);
      
      const newZoom = Math.min(Math.max(this.camera.zoom * zoomFactor, 0.2), 3.5);
      
      // Zoom toward cursor
      this.camera.x = e.offsetX - (e.offsetX - this.camera.x) * (newZoom / this.camera.zoom);
      this.camera.y = e.offsetY - (e.offsetY - this.camera.y) * (newZoom / this.camera.zoom);
      this.camera.zoom = newZoom;
    }, { passive: false });

    this.canvas.addEventListener('click', (e) => {
      const mouse = this.getCanvasPoint(e);
      const hit = this.findNodeAt(mouse.x, mouse.y);
      if (hit && this.onNodeClick) {
        this.onNodeClick(hit.id);
      }
    });
  }

  showTooltip(x, y, node) {
    if (!this.tooltip) return;
    const connCount = this.links.filter(l => l.source.id === node.id || l.target.id === node.id).length;
    this.tooltip.innerHTML = `
      <strong>${node.title}</strong>
      <span>${node.wordCount || 0} kelime • ${connCount} bağlantı</span>
    `;
    this.tooltip.style.left = `${x + 12}px`;
    this.tooltip.style.top = `${y + 12}px`;
    this.tooltip.style.display = 'block';
  }

  hideTooltip() {
    if (this.tooltip) this.tooltip.style.display = 'none';
  }

  getCanvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    return {
      x: (clientX - this.camera.x) / this.camera.zoom,
      y: (clientY - this.camera.y) / this.camera.zoom
    };
  }

  findNodeAt(x, y) {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const node = this.nodes[i];
      const dx = node.x - x;
      const dy = node.y - y;
      const r = node.radius || 8;
      if (dx * dx + dy * dy <= (r + 4) * (r + 4)) {
        return node;
      }
    }
    return null;
  }

  centerCamera() {
    if (this.nodes.length === 0) {
      this.camera = { x: this.width / 2, y: this.height / 2, zoom: 1 };
      return;
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    this.nodes.forEach(n => {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    });
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.camera.x = this.width / 2 - cx * this.camera.zoom;
    this.camera.y = this.height / 2 - cy * this.camera.zoom;
  }

  loadData(graphData) {
    this.nodeMap.clear();
    const width = this.width || 800;
    const height = this.height || 600;

    this.nodes = (graphData.nodes || []).map((n, idx) => {
      const angle = (idx / (graphData.nodes.length || 1)) * Math.PI * 2;
      const radius = 100 + Math.random() * 150;
      const node = {
        id: n.id,
        title: n.title || 'Başlıksız Not',
        wordCount: n.wordCount || 0,
        tags: n.tags || [],
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        radius: Math.min(Math.max(6 + Math.sqrt(n.wordCount || 0) * 0.4, 6), 18)
      };
      this.nodeMap.set(n.id, node);
      return node;
    });

    this.links = (graphData.links || []).map(l => {
      const src = this.nodeMap.get(l.source);
      const tgt = this.nodeMap.get(l.target);
      return { source: src, target: tgt, type: l.type };
    }).filter(l => l.source && l.target);

    this.centerCamera();
    this.alpha = 1.0;
    this.start();
    
    if (window.lucide) window.lucide.createIcons();
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    const loop = () => {
      this.updatePhysics();
      this.render();
      if (this.isRunning) {
        this.animId = requestAnimationFrame(loop);
      }
    };
    this.animId = requestAnimationFrame(loop);
  }

  stop() {
    this.isRunning = false;
    if (this.animId) cancelAnimationFrame(this.animId);
  }

  updatePhysics() {
    if (this.alpha <= 0.005) return;
    this.alpha *= 0.985;

    const repulseDist = 120;
    const repulseForce = 800 * this.alpha;
    const springLen = 90;
    const springK = 0.05 * this.alpha;
    const gravity = 0.015 * this.alpha;

    // Center Gravity
    for (const node of this.nodes) {
      if (node === this.dragNode) continue;
      node.vx -= node.x * gravity;
      node.vy -= node.y * gravity;
    }

    // Node-to-Node Repulsion
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy || 1;
        const dist = Math.sqrt(distSq);

        if (dist < repulseDist) {
          const f = repulseForce / (distSq + 10);
          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;

          if (a !== this.dragNode) { a.vx -= fx; a.vy -= fy; }
          if (b !== this.dragNode) { b.vx += fx; b.vy += fy; }
        }
      }
    }

    // Link Spring Attraction
    for (const link of this.links) {
      const a = link.source;
      const b = link.target;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const disp = dist - springLen;
      const fx = (dx / dist) * disp * springK;
      const fy = (dy / dist) * disp * springK;

      if (a !== this.dragNode) { a.vx += fx; a.vy += fy; }
      if (b !== this.dragNode) { b.vx -= fx; b.vy -= fy; }
    }

    // Velocity & Damping
    const damping = 0.85;
    for (const node of this.nodes) {
      if (node === this.dragNode) continue;
      node.vx *= damping;
      node.vy *= damping;
      node.x += node.vx;
      node.y += node.vy;
    }
  }

  render() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.width, this.height);

    this.ctx.save();
    this.ctx.translate(this.camera.x, this.camera.y);
    this.ctx.scale(this.camera.zoom, this.camera.zoom);

    // Accent Color Variables from CSS
    const isDark = document.body.classList.contains('theme-light') ? false : true;
    const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#10b981';
    const linkColor = isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.12)';
    const nodeColor = isDark ? '#e2e8f0' : '#1e293b';

    const connectedNodeIds = new Set();
    if (this.hoverNode) {
      connectedNodeIds.add(this.hoverNode.id);
      this.links.forEach(l => {
        if (l.source.id === this.hoverNode.id) connectedNodeIds.add(l.target.id);
        if (l.target.id === this.hoverNode.id) connectedNodeIds.add(l.source.id);
      });
    }

    // 1. Draw Links
    for (const link of this.links) {
      const isHighlighted = this.hoverNode && (link.source.id === this.hoverNode.id || link.target.id === this.hoverNode.id);
      this.ctx.beginPath();
      this.ctx.moveTo(link.source.x, link.source.y);
      this.ctx.lineTo(link.target.x, link.target.y);
      
      if (isHighlighted) {
        this.ctx.strokeStyle = accentColor;
        this.ctx.lineWidth = 2.5 / this.camera.zoom;
        this.ctx.globalAlpha = 0.9;
      } else {
        this.ctx.strokeStyle = linkColor;
        this.ctx.lineWidth = 1.2 / this.camera.zoom;
        this.ctx.globalAlpha = this.hoverNode ? 0.2 : 0.6;
      }
      this.ctx.stroke();
    }

    // 2. Draw Nodes
    for (const node of this.nodes) {
      const isHovered = this.hoverNode === node;
      const isConnected = connectedNodeIds.has(node.id);
      const isMatch = this.filterQuery && node.title.toLowerCase().includes(this.filterQuery);
      
      let alpha = 1.0;
      if (this.hoverNode && !isConnected) alpha = 0.25;
      if (this.filterQuery && !isMatch) alpha = 0.15;

      this.ctx.globalAlpha = alpha;
      const r = node.radius;

      // Glow effect on hover/connected
      if (isHovered || isMatch) {
        this.ctx.shadowColor = accentColor;
        this.ctx.shadowBlur = 14;
      } else {
        this.ctx.shadowBlur = 0;
      }

      this.ctx.beginPath();
      this.ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      this.ctx.fillStyle = (isHovered || isMatch || isConnected) ? accentColor : nodeColor;
      this.ctx.fill();

      // Node border
      this.ctx.strokeStyle = isDark ? '#000000' : '#ffffff';
      this.ctx.lineWidth = 1.5 / this.camera.zoom;
      this.ctx.stroke();

      this.ctx.shadowBlur = 0;

      // 3. Draw Labels
      if (this.camera.zoom >= 0.7 || isHovered || isMatch || isConnected) {
        this.ctx.font = `${Math.max(11 / this.camera.zoom, 9)}px 'Plus Jakarta Sans', sans-serif`;
        this.ctx.fillStyle = (isHovered || isMatch) ? accentColor : (isDark ? '#cbd5e1' : '#334155');
        this.ctx.textAlign = 'center';
        this.ctx.fillText(node.title, node.x, node.y + r + (12 / this.camera.zoom));
      }
    }

    this.ctx.restore();
  }
}

window.KnowledgeGraph = KnowledgeGraph;
