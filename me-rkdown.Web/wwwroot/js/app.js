/**
 * me-rkdown Application Logic
 * Modern, GPU-Accelerated Markdown Workspace with Onion Architecture & SQLite Backend
 * Includes Full Chromium Tab Shortcuts & Middle-Click Closing
 */

class ObsidianApp {
  constructor() {
    this.state = {
      currentNote: null,
      openTabs: [],
      closedTabHistory: [], // For Ctrl+Shift+T
      activeTabId: null,
      folderTree: [],
      allTags: [],
      viewMode: 'split',
      theme: localStorage.getItem('merkdown-theme') || 'titanium-slate',
      fontSize: localStorage.getItem('merkdown-font-size') || '15',
      resolution: localStorage.getItem('merkdown-resolution') || '1440x900',
      uiScale: localStorage.getItem('merkdown-ui-scale') || '1.0',
      autoSaveTimeout: null,
      isDirty: false,
      contextTarget: null,
    };

    this.elements = {};
    this.init();
  }

  async init() {
    this.cacheElements();
    this.applyTheme(this.state.theme);
    this.applyFontSize(this.state.fontSize);
    this.applyResolution(this.state.resolution, false);
    this.applyUiScale(this.state.uiScale);
    
    // Initialize Feature Engines
    if (window.KnowledgeGraph) {
      this.graphEngine = new KnowledgeGraph('graph-pane', (noteId) => this.openNote(noteId));
    }
    if (window.SlashMenu) {
      this.slashMenu = new SlashMenu(this.elements.markdownEditor, () => this.onEditorInput());
    }
    this.initFindAndReplace();
    this.initAttachmentHandling();

    this.bindEvents();

    try {
      await this.loadFolderTree();
      await this.loadTags();
      await this.loadInitialNote();
    } catch (err) {
      this.showToast('Veriler yüklenirken bir hata oluştu.', 'error');
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  cacheElements() {
    this.elements = {
      appContainer: document.getElementById('app-container'),
      leftSidebar: document.getElementById('left-sidebar'),
      rightSidebar: document.getElementById('right-sidebar'),
      fileTree: document.getElementById('file-tree'),
      tabsContainer: document.getElementById('tabs-container'),
      noteTitleInput: document.getElementById('note-title-input'),
      markdownEditor: document.getElementById('markdown-editor'),
      markdownPreview: document.getElementById('markdown-preview'),
      lineNumbers: document.getElementById('line-numbers'),
      workspaceBody: document.getElementById('workspace-body'),
      breadcrumb: document.getElementById('note-breadcrumb'),
      
      // Status bar items
      statusSync: document.getElementById('status-sync'),
      statusWords: document.getElementById('status-words'),
      statusChars: document.getElementById('status-chars'),
      statusReadingTime: document.getElementById('status-reading-time'),
      statusCursor: document.getElementById('status-cursor'),
      
      // Metadata pane
      metaWords: document.getElementById('meta-words'),
      metaChars: document.getElementById('meta-chars'),
      metaLines: document.getElementById('meta-lines'),
      metaReadTime: document.getElementById('meta-read-time'),
      metaCreated: document.getElementById('meta-created'),
      metaUpdated: document.getElementById('meta-updated'),
      noteTagsChips: document.getElementById('note-tags-chips'),
      inputNewTag: document.getElementById('input-new-tag'),
      outlineTree: document.getElementById('outline-tree'),
      backlinksContainer: document.getElementById('backlinks-container'),
      
      // Search & tags
      searchInput: document.getElementById('search-input'),
      searchResults: document.getElementById('search-results'),
      searchResultsCount: document.getElementById('search-results-count'),
      tagsList: document.getElementById('tags-list'),
      totalTagsCount: document.getElementById('total-tags-count'),
      starredList: document.getElementById('starred-list'),
      
      // Modals
      quickSwitcherModal: document.getElementById('quick-switcher-modal'),
      quickSwitcherInput: document.getElementById('quick-switcher-input'),
      quickSwitcherResults: document.getElementById('quick-switcher-results'),
      
      commandPaletteModal: document.getElementById('command-palette-modal'),
      commandPaletteInput: document.getElementById('command-palette-input'),
      commandPaletteResults: document.getElementById('command-palette-results'),
      
      settingsModal: document.getElementById('settings-modal'),
      settingThemeSelect: document.getElementById('setting-theme-select'),
      settingResolutionSelect: document.getElementById('setting-resolution-select'),
      settingUiScale: document.getElementById('setting-ui-scale'),
      settingFontSize: document.getElementById('setting-font-size'),
      vaultStatsDesc: document.getElementById('vault-stats-desc'),
      
      // Context menu
      contextMenu: document.getElementById('context-menu'),
      exportDropdown: document.getElementById('export-dropdown'),
      toastContainer: document.getElementById('toast-container'),
      
      // Resizers
      resizerLeft: document.getElementById('resizer-left'),
      resizerRight: document.getElementById('resizer-right'),
      splitResizer: document.getElementById('split-resizer'),

      // Graph View, Find/Replace, History
      graphPane: document.getElementById('graph-pane'),
      editorFindReplace: document.getElementById('editor-find-replace'),
      findInput: document.getElementById('find-input'),
      replaceInput: document.getElementById('replace-input'),
      findMatchCount: document.getElementById('find-match-count'),
      btnFindPrev: document.getElementById('btn-find-prev'),
      btnFindNext: document.getElementById('btn-find-next'),
      btnFindCase: document.getElementById('btn-find-case'),
      btnFindClose: document.getElementById('btn-find-close'),
      btnReplaceOne: document.getElementById('btn-replace-one'),
      btnReplaceAll: document.getElementById('btn-replace-all'),
      historyList: document.getElementById('history-list'),
    };
  }

  bindEvents() {
    // Ribbon tab switches
    document.querySelectorAll('.ribbon-btn[data-sidebar-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.ribbon-btn[data-sidebar-tab]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.sidebarTab;
        this.switchLeftSidebarTab(tab);
      });
    });

    // Right sidebar tab switches
    document.querySelectorAll('.tab-header[data-right-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-header').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.rightTab;
        this.switchRightSidebarTab(tab);
      });
    });

    // View Mode switches (Split, Edit, Preview, Reading)
    document.querySelectorAll('.mode-btn[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.setViewMode(btn.dataset.mode);
      });
    });

    // New Note & Folder buttons
    document.getElementById('btn-new-note').addEventListener('click', () => this.promptCreateNote());
    document.getElementById('btn-new-folder').addEventListener('click', () => this.promptCreateFolder());
    document.getElementById('btn-collapse-sidebar').addEventListener('click', () => this.toggleLeftSidebar());
    document.getElementById('btn-toggle-right-sidebar').addEventListener('click', () => this.toggleRightSidebar());

    // Editor typing & input
    this.elements.markdownEditor.addEventListener('input', () => this.onEditorInput());
    this.elements.markdownEditor.addEventListener('keydown', (e) => this.onEditorKeyDown(e));
    this.elements.markdownEditor.addEventListener('keyup', () => this.updateCursorPosition());
    this.elements.markdownEditor.addEventListener('click', () => this.updateCursorPosition());

    // Synchronized scroll
    this.elements.markdownEditor.addEventListener('scroll', () => this.syncPreviewScroll());

    // Note title editing
    this.elements.noteTitleInput.addEventListener('input', () => {
      if (this.state.currentNote) {
        this.state.currentNote.title = this.elements.noteTitleInput.value.trim() || 'Untitled Note';
        this.triggerAutoSave();
      }
    });

    // Favorite and Pin buttons
    document.getElementById('btn-toggle-favorite').addEventListener('click', () => this.toggleCurrentFavorite());
    document.getElementById('btn-toggle-pin').addEventListener('click', () => this.toggleCurrentPin());

    // Export dropdown
    const exportBtn = document.getElementById('btn-export-menu');
    exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.elements.exportDropdown.classList.toggle('hidden');
    });
    document.getElementById('export-md').addEventListener('click', () => this.exportCurrentNoteAsMd());
    document.getElementById('export-html').addEventListener('click', () => this.exportCurrentNoteAsHtml());
    document.getElementById('export-print').addEventListener('click', () => window.print());
    const exportZipBtn = document.getElementById('export-zip');
    if (exportZipBtn) exportZipBtn.addEventListener('click', () => window.api.downloadVaultZip());

    // Ribbon quick tools
    document.getElementById('btn-quick-switcher').addEventListener('click', () => this.openQuickSwitcher());
    document.getElementById('btn-command-palette').addEventListener('click', () => this.openCommandPalette());
    document.getElementById('btn-sync-disk').addEventListener('click', () => this.syncVaultToDisk());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettingsModal());
    document.getElementById('btn-modal-sync-disk').addEventListener('click', () => this.syncVaultToDisk());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeModals());

    const btnGraph = document.getElementById('btn-graph-view');
    if (btnGraph) btnGraph.addEventListener('click', () => this.setViewMode('graph'));

    const btnDaily = document.getElementById('btn-daily-note');
    if (btnDaily) btnDaily.addEventListener('click', () => this.openDailyNote());

    // Modal background click to close
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.addEventListener('mousedown', (e) => {
        if (e.target === modal) {
          this.closeModals();
        }
      });
    });

    // Global keyboard shortcuts (Chromium & Productivity shortcuts)
    window.addEventListener('keydown', (e) => this.handleGlobalShortcuts(e));

    // Disable default browser context menu globally across the whole application
    window.addEventListener('contextmenu', (e) => {
      // Prevent browser default right-click menu everywhere
      if (!e.defaultPrevented) {
        e.preventDefault();
      }
    });

    // Global click to close dropdowns and context menus
    window.addEventListener('click', (e) => {
      if (!this.elements.exportDropdown.contains(e.target) && e.target !== exportBtn) {
        this.elements.exportDropdown.classList.add('hidden');
      }
      this.elements.contextMenu.classList.add('hidden');
    });

    // Search input
    this.elements.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));

    // Add tag input
    this.elements.inputNewTag.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.addTagToCurrentNote(this.elements.inputNewTag.value);
        this.elements.inputNewTag.value = '';
      }
    });

    // Toolbar buttons
    document.querySelectorAll('.toolbar-btn[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => this.applyToolbarTool(btn.dataset.tool));
    });

    // Initialize Modern Settings System
    this.initSettingsSystem();

    // Resizers
    this.initResizers();

    // Context menu actions
    this.initContextMenu();
  }

  // THEME, RESOLUTION & FONT MANAGEMENT
  applyTheme(theme) {
    this.state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('merkdown-theme', theme);
    if (this.elements.settingThemeSelect) {
      this.elements.settingThemeSelect.value = theme;
    }
    this.updateActiveThemeCard(theme);
  }

  updateActiveThemeCard(theme) {
    document.querySelectorAll('.theme-card').forEach(card => {
      card.classList.toggle('active', card.dataset.themeVal === theme);
    });
  }

  applyFontSize(size) {
    this.state.fontSize = size;
    document.documentElement.style.setProperty('--editor-font-size', `${size}px`);
    localStorage.setItem('merkdown-font-size', size);
    const fontBadge = document.getElementById('font-size-val-badge');
    if (fontBadge) fontBadge.textContent = `${size}px`;
    const fontSlider = document.getElementById('setting-font-size-slider');
    if (fontSlider) fontSlider.value = size;
    if (this.elements.settingFontSize) {
      this.elements.settingFontSize.value = size;
    }
  }

  initSettingsSystem() {
    // 1. Left sidebar tabs in Settings modal
    document.querySelectorAll('.settings-nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.settings-nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const targetTab = btn.dataset.settingsTab;
        document.querySelectorAll('.settings-tab-pane').forEach(p => p.classList.remove('active'));
        const pane = document.getElementById(`settings-tab-${targetTab}`);
        if (pane) pane.classList.add('active');
        if (window.lucide) window.lucide.createIcons();
      });
    });

    // 2. Visual Theme Cards Click Handlers
    document.querySelectorAll('.theme-card').forEach(card => {
      card.addEventListener('click', () => {
        const theme = card.dataset.themeVal;
        this.applyTheme(theme);
      });
    });

    // 3. Font Size Slider & Live Badge
    const fontSlider = document.getElementById('setting-font-size-slider');
    if (fontSlider) {
      fontSlider.value = this.state.fontSize;
      fontSlider.addEventListener('input', (e) => {
        this.applyFontSize(e.target.value);
      });
    }

    // 4. Font Family Selector
    const fontFamilySelect = document.getElementById('setting-font-family');
    if (fontFamilySelect) {
      const savedFont = localStorage.getItem('merkdown-font-family') || "'Inter', sans-serif";
      fontFamilySelect.value = savedFont;
      document.documentElement.style.setProperty('--font-ui', savedFont);
      fontFamilySelect.addEventListener('change', (e) => {
        const font = e.target.value;
        document.documentElement.style.setProperty('--font-ui', font);
        localStorage.setItem('merkdown-font-family', font);
        this.showToast('Yazı tipi ailesi güncellendi', 'info');
      });
    }

    // 5. Autosave Delay Slider
    const autosaveSlider = document.getElementById('setting-autosave-slider');
    const autosaveBadge = document.getElementById('autosave-val-badge');
    if (autosaveSlider) {
      const savedDelay = parseInt(localStorage.getItem('merkdown-autosave-delay') || '1500', 10);
      autosaveSlider.value = savedDelay;
      if (autosaveBadge) autosaveBadge.textContent = `${(savedDelay / 1000).toFixed(1)} sn`;
      autosaveSlider.addEventListener('input', (e) => {
        const ms = parseInt(e.target.value, 10);
        this.state.autoSaveDelay = ms;
        localStorage.setItem('merkdown-autosave-delay', ms);
        if (autosaveBadge) autosaveBadge.textContent = `${(ms / 1000).toFixed(1)} sn`;
      });
    }

    // 6. Line Numbers Toggle
    const toggleLineNumbers = document.getElementById('setting-toggle-line-numbers');
    if (toggleLineNumbers) {
      const show = localStorage.getItem('merkdown-show-linenumbers') !== 'false';
      toggleLineNumbers.checked = show;
      if (this.elements.lineNumbers) this.elements.lineNumbers.style.display = show ? 'block' : 'none';
      toggleLineNumbers.addEventListener('change', (e) => {
        const val = e.target.checked;
        if (this.elements.lineNumbers) this.elements.lineNumbers.style.display = val ? 'block' : 'none';
        localStorage.setItem('merkdown-show-linenumbers', val);
      });
    }

    // 7. Sync Scroll Toggle
    const toggleSyncScroll = document.getElementById('setting-toggle-sync-scroll');
    if (toggleSyncScroll) {
      const isSync = localStorage.getItem('merkdown-sync-scroll') !== 'false';
      toggleSyncScroll.checked = isSync;
      this.state.syncScroll = isSync;
      toggleSyncScroll.addEventListener('change', (e) => {
        this.state.syncScroll = e.target.checked;
        localStorage.setItem('merkdown-sync-scroll', e.target.checked);
      });
    }

    // 8. Tab Size Selector
    const tabSizeSelect = document.getElementById('setting-tab-size');
    if (tabSizeSelect) {
      const savedTab = localStorage.getItem('merkdown-tab-size') || '2';
      tabSizeSelect.value = savedTab;
      tabSizeSelect.addEventListener('change', (e) => {
        localStorage.setItem('merkdown-tab-size', e.target.value);
        this.showToast(`Girinti ${e.target.value} boşluk olarak ayarlandı`, 'info');
      });
    }

    // 9. Window Resolution & UI Scale
    if (this.elements.settingResolutionSelect) {
      this.elements.settingResolutionSelect.addEventListener('change', (e) => {
        this.applyResolution(e.target.value, true);
      });
    }
    if (this.elements.settingUiScale) {
      this.elements.settingUiScale.addEventListener('change', (e) => {
        this.applyUiScale(e.target.value);
      });
    }

    // 10. Center Window / Reset 1440 Buttons
    const btnCenter = document.getElementById('btn-center-window');
    if (btnCenter) {
      btnCenter.addEventListener('click', () => {
        this.applyResolution(this.state.resolution || '1440x900', true);
      });
    }
    const btnReset1440 = document.getElementById('btn-reset-1440');
    if (btnReset1440) {
      btnReset1440.addEventListener('click', () => {
        this.applyResolution('1440x900', true);
      });
    }

    // 11. Hotkeys Table Search Filter
    const hotkeySearch = document.getElementById('hotkeys-search-input');
    if (hotkeySearch) {
      hotkeySearch.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        document.querySelectorAll('#hotkeys-table tbody tr').forEach(row => {
          const text = row.textContent.toLowerCase();
          row.style.display = text.includes(query) ? '' : 'none';
        });
      });
    }
  }

  applyResolution(res, notify = false) {
    this.state.resolution = res;
    localStorage.setItem('merkdown-resolution', res);
    if (this.elements.settingResolutionSelect) {
      this.elements.settingResolutionSelect.value = res;
    }

    // Send IPC message to Photino.NET Desktop host
    try {
      if (window.external && typeof window.external.sendMessage === 'function') {
        window.external.sendMessage(JSON.stringify({
          type: 'set_resolution',
          resolution: res
        }));
      }
    } catch (err) {
      console.warn('Desktop IPC message failed:', err);
    }

    if (notify) {
      const labels = {
        '1280x720': '1280 × 720 (HD - Asgari)',
        '1366x768': '1366 × 768 (Standart Laptop)',
        '1440x900': '1440 × 900 (Geniş Çalışma Alanı)',
        '1600x900': '1600 × 900 (HD+ Geniş Ekran)',
        '1920x1080': '1920 × 1080 (Full HD - Üst Sınır)',
        'maximized': 'Pencereyi Kapla (Maks. 1080p)',
        'fullscreen': 'Tam Ekran Modu (Fullscreen)'
      };
      this.showToast(`Çözünürlük ayarlandı: ${labels[res] || res}`, 'info');
    }
  }

  applyUiScale(scale) {
    this.state.uiScale = scale;
    document.documentElement.style.setProperty('--ui-scale', scale);
    localStorage.setItem('merkdown-ui-scale', scale);
    if (this.elements.settingUiScale) {
      this.elements.settingUiScale.value = scale;
    }
  }

  applyFontSize(size) {
    this.state.fontSize = size;
    document.documentElement.style.setProperty('--editor-font-size', `${size}px`);
    localStorage.setItem('merkdown-font-size', size);
    if (this.elements.settingFontSize) {
      this.elements.settingFontSize.value = size;
    }
  }

  // VIEW MODE MANAGEMENT
  async setViewMode(mode) {
    this.state.viewMode = mode;
    this.elements.workspaceBody.className = `workspace-body ${mode}-mode`;
    
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    const editorPane = document.getElementById('editor-pane');
    const previewPane = document.getElementById('preview-pane');
    const splitResizer = document.getElementById('split-resizer');
    const graphPane = this.elements.graphPane;

    if (mode === 'graph') {
      if (editorPane) editorPane.style.display = 'none';
      if (previewPane) previewPane.style.display = 'none';
      if (splitResizer) splitResizer.style.display = 'none';
      if (graphPane) {
        graphPane.classList.remove('hidden');
        try {
          const data = await window.api.getVaultGraph();
          if (this.graphEngine) {
            this.graphEngine.resizeCanvas();
            this.graphEngine.loadData(data);
          }
        } catch (err) {
          console.warn('Graph data load error:', err);
        }
      }
    } else {
      if (editorPane) editorPane.style.display = (mode === 'preview' || mode === 'reading') ? 'none' : 'flex';
      if (previewPane) previewPane.style.display = (mode === 'edit') ? 'none' : 'flex';
      if (splitResizer) splitResizer.style.display = (mode === 'split') ? 'block' : 'none';
      if (graphPane) {
        graphPane.classList.add('hidden');
        if (this.graphEngine) this.graphEngine.stop();
      }

      if (mode === 'split' || mode === 'preview' || mode === 'reading') {
        this.renderCurrentPreview();
      }
    }
  }

  toggleLeftSidebar() {
    this.elements.leftSidebar.classList.toggle('collapsed');
  }

  toggleRightSidebar() {
    this.elements.rightSidebar.classList.toggle('collapsed');
  }

  switchLeftSidebarTab(tabName) {
    document.querySelectorAll('.sidebar-content-view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${tabName}`);
    if (target) target.classList.add('active');

    if (tabName === 'starred') this.loadStarredNotes();
    if (tabName === 'tags') this.loadTags();
  }

  switchRightSidebarTab(tabName) {
    document.querySelectorAll('.sidebar-tab-content').forEach(c => c.classList.remove('active'));
    const target = document.getElementById(`right-tab-${tabName}`);
    if (target) target.classList.add('active');

    if (tabName === 'history') {
      this.loadNoteHistory();
    }
  }

  // DATA LOADING
  async loadFolderTree() {
    const tree = await window.api.getFolderTree();
    this.state.folderTree = tree;
    this.renderFolderTree();
  }

  async loadTags() {
    const tags = await window.api.getTags();
    this.state.allTags = tags;
    this.renderTagsPanel();
  }

  async loadStarredNotes() {
    const [starred, pinned] = await Promise.all([
      window.api.getFavorites(),
      window.api.getPinned()
    ]);

    const combined = [...pinned, ...starred];
    const unique = Array.from(new Map(combined.map(n => [n.id, n])).values());
    this.renderStarredPanel(unique);
  }

  async loadInitialNote() {
    const notes = await window.api.getNotes();
    if (notes && notes.length > 0) {
      await this.openNote(notes[0].id);
    } else {
      await this.createInitialNote();
    }
  }

  async createInitialNote() {
    const newNote = await window.api.createNote({
      title: 'Başlıksız Not',
      content: '',
      tags: []
    });
    await this.loadFolderTree();
    await this.openNote(newNote.id);
  }

  // NOTE MANAGEMENT & TABS
  async openNote(noteId) {
    try {
      const note = await window.api.getNoteById(noteId);
      if (!note) return;

      this.state.currentNote = note;

      // Add to tabs if not already open
      if (!this.state.openTabs.some(t => t.id === note.id)) {
        this.state.openTabs.push({ id: note.id, title: note.title });
      }
      this.state.activeTabId = note.id;

      this.renderTabs();
      this.populateEditor();
      this.renderCurrentPreview();
      this.updateMetadataPanel();
      this.highlightActiveInTree(note.id);
    } catch (err) {
      this.showToast('Not açılırken hata oluştu: ' + err.message, 'error');
    }
  }

  closeTab(noteId, e) {
    if (e) e.stopPropagation();
    
    // Save to closed tab history for Ctrl+Shift+T
    const closedTab = this.state.openTabs.find(t => t.id === noteId);
    if (closedTab) {
      this.state.closedTabHistory.push(closedTab);
      if (this.state.closedTabHistory.length > 20) this.state.closedTabHistory.shift();
    }

    this.state.openTabs = this.state.openTabs.filter(t => t.id !== noteId);

    if (this.state.activeTabId === noteId) {
      if (this.state.openTabs.length > 0) {
        const next = this.state.openTabs[this.state.openTabs.length - 1];
        this.openNote(next.id);
      } else {
        this.state.currentNote = null;
        this.state.activeTabId = null;
        this.elements.noteTitleInput.value = '';
        this.elements.markdownEditor.value = '';
        this.elements.markdownPreview.innerHTML = '<div class="empty-hint">Açık bir not bulunmuyor. Yeni bir not oluşturun (Ctrl+N / Ctrl+T) veya sol panelden seçin.</div>';
        this.renderTabs();
      }
    } else {
      this.renderTabs();
    }
  }

  reopenLastClosedTab() {
    if (this.state.closedTabHistory.length > 0) {
      const tabToReopen = this.state.closedTabHistory.pop();
      this.openNote(tabToReopen.id);
      this.showToast(`"${tabToReopen.title}" sekmesi yeniden açıldı`, 'info');
    } else {
      this.showToast('Yeniden açılacak kapatılmış sekme bulunamadı.', 'info');
    }
  }

  renderTabs() {
    this.elements.tabsContainer.innerHTML = '';
    this.state.openTabs.forEach(tab => {
      const el = document.createElement('div');
      el.className = `tab-item ${tab.id === this.state.activeTabId ? 'active' : ''}`;
      el.innerHTML = `
        <span class="tab-title">${this.escapeHtml(tab.title)}</span>
        <span class="tab-close" title="Kapat (veya Orta Tuş Tıklaması)"><i data-lucide="x"></i></span>
      `;

      // Left click: switch tab
      el.addEventListener('click', (e) => {
        if (!e.target.closest('.tab-close')) {
          this.openNote(tab.id);
        }
      });

      // Middle click (scroll wheel click): close tab instantly!
      el.addEventListener('auxclick', (e) => {
        if (e.button === 1) { // Middle click
          e.preventDefault();
          this.closeTab(tab.id, e);
        }
      });

      // Close button
      el.querySelector('.tab-close').addEventListener('click', (e) => this.closeTab(tab.id, e));

      this.elements.tabsContainer.appendChild(el);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  switchToNextTab() {
    if (this.state.openTabs.length <= 1) return;
    const currentIndex = this.state.openTabs.findIndex(t => t.id === this.state.activeTabId);
    const nextIndex = (currentIndex + 1) % this.state.openTabs.length;
    this.openNote(this.state.openTabs[nextIndex].id);
  }

  switchToPrevTab() {
    if (this.state.openTabs.length <= 1) return;
    const currentIndex = this.state.openTabs.findIndex(t => t.id === this.state.activeTabId);
    const prevIndex = (currentIndex - 1 + this.state.openTabs.length) % this.state.openTabs.length;
    this.openNote(this.state.openTabs[prevIndex].id);
  }

  switchToTabIndex(index) {
    if (index >= 0 && index < this.state.openTabs.length) {
      this.openNote(this.state.openTabs[index].id);
    } else if (index === 8 && this.state.openTabs.length > 0) {
      // Ctrl+9 in Chromium goes to last tab
      this.openNote(this.state.openTabs[this.state.openTabs.length - 1].id);
    }
  }

  populateEditor() {
    if (!this.state.currentNote) return;
    this.elements.noteTitleInput.value = this.state.currentNote.title;
    this.elements.markdownEditor.value = this.state.currentNote.content;

    // Update breadcrumb
    this.elements.breadcrumb.innerHTML = `
      <span class="crumb-folder">me-rkdown</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-title">${this.escapeHtml(this.state.currentNote.title)}</span>
    `;

    // Update favorite & pin icon state
    const favBtn = document.getElementById('btn-toggle-favorite');
    favBtn.classList.toggle('active', this.state.currentNote.isFavorite);

    const pinBtn = document.getElementById('btn-toggle-pin');
    pinBtn.classList.toggle('active', this.state.currentNote.isPinned);

    this.updateLineNumbers();
    this.updateStatsBar();
  }

  // EDITOR INPUT & AUTO-SAVE
  onEditorInput() {
    if (!this.state.currentNote) return;

    this.state.currentNote.content = this.elements.markdownEditor.value;
    this.updateLineNumbers();
    this.renderCurrentPreview();
    this.updateStatsBar();
    this.triggerAutoSave();
  }

  triggerAutoSave() {
    this.elements.statusSync.innerHTML = '<i data-lucide="loader-2"></i> Kaydediliyor...';
    if (window.lucide) window.lucide.createIcons();

    clearTimeout(this.state.autoSaveTimeout);
    this.state.autoSaveTimeout = setTimeout(async () => {
      await this.saveCurrentNote();
    }, 400);
  }

  async saveCurrentNote() {
    if (!this.state.currentNote) return;

    try {
      const updated = await window.api.updateNote(this.state.currentNote.id, {
        title: this.state.currentNote.title,
        content: this.state.currentNote.content,
        folderId: this.state.currentNote.folderId,
        tags: this.state.currentNote.tags,
        isFavorite: this.state.currentNote.isFavorite,
        isPinned: this.state.currentNote.isPinned,
      });

      this.state.currentNote = updated;

      const currentTab = this.state.openTabs.find(t => t.id === updated.id);
      if (currentTab) currentTab.title = updated.title;
      this.renderTabs();

      this.elements.statusSync.innerHTML = '<i data-lucide="check-circle"></i> Kaydedildi (SQLite)';
      if (window.lucide) window.lucide.createIcons();
    } catch (err) {
      this.elements.statusSync.innerHTML = '<i data-lucide="alert-circle"></i> Kaydedilemedi';
      if (window.lucide) window.lucide.createIcons();
    }
  }

  // REAL-TIME PREVIEW & TEXT PROCESSING
  async renderCurrentPreview() {
    if (!this.state.currentNote) return;

    const content = this.elements.markdownEditor.value;
    const renderRes = await window.api.renderMarkdown(content);

    this.elements.markdownPreview.innerHTML = renderRes.html;

    // Apply syntax highlighting
    if (window.hljs) {
      this.elements.markdownPreview.querySelectorAll('pre code').forEach((block) => {
        window.hljs.highlightElement(block);

        const pre = block.parentElement;
        if (!pre.querySelector('.code-copy-btn')) {
          const btn = document.createElement('button');
          btn.className = 'code-copy-btn';
          btn.textContent = 'Kopyala';
          btn.addEventListener('click', () => {
            navigator.clipboard.writeText(block.innerText);
            btn.textContent = 'Kopyalandı!';
            setTimeout(() => { btn.textContent = 'Kopyala'; }, 1500);
          });
          pre.appendChild(btn);
        }
      });
    }

    // Apply KaTeX math equations
    if (window.renderMathInElement) {
      window.renderMathInElement(this.elements.markdownPreview, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
        ],
        throwOnError: false,
      });
    }

    // Render Mermaid diagrams
    if (window.mermaid) {
      const mermaidBlocks = this.elements.markdownPreview.querySelectorAll('pre code.language-mermaid, pre code.language-mmd');
      if (mermaidBlocks.length > 0) {
        mermaidBlocks.forEach(codeBlock => {
          const code = codeBlock.textContent;
          const container = document.createElement('div');
          container.className = 'mermaid';
          container.textContent = code;
          const pre = codeBlock.parentElement;
          if (pre && pre.parentElement) {
            pre.parentElement.replaceChild(container, pre);
          }
        });
        try {
          window.mermaid.run({ nodes: this.elements.markdownPreview.querySelectorAll('.mermaid') });
        } catch (mErr) {
          console.warn('Mermaid rendering error:', mErr);
        }
      }
    }

    this.bindInteractiveCheckboxes();

    // Bind wikilinks
    this.elements.markdownPreview.querySelectorAll('.wikilink').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.getAttribute('data-target');
        this.handleWikilinkClick(target);
      });
    });

    this.renderOutline(renderRes.tableOfContents);
    this.updateTagsFromRender(renderRes.tags);
  }

  bindInteractiveCheckboxes() {
    const checkboxes = this.elements.markdownPreview.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach((cb, index) => {
      cb.removeAttribute('disabled');
      cb.addEventListener('change', () => {
        this.toggleMarkdownCheckboxAtIndex(index, cb.checked);
      });
    });
  }

  toggleMarkdownCheckboxAtIndex(targetIndex, isChecked) {
    const text = this.elements.markdownEditor.value;
    const lines = text.split('\n');
    let checkboxCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(/^(\s*[-*+]\s+\[)([ xX])(\]\s+.*)$/);
      if (match) {
        if (checkboxCount === targetIndex) {
          lines[i] = `${match[1]}${isChecked ? 'x' : ' '}${match[3]}`;
          break;
        }
        checkboxCount++;
      }
    }

    const updatedText = lines.join('\n');
    this.elements.markdownEditor.value = updatedText;
    this.onEditorInput();
  }

  async handleWikilinkClick(noteTitle) {
    const allNotes = await window.api.getNotes({ query: noteTitle });
    const match = allNotes.find(n => n.title.toLowerCase() === noteTitle.toLowerCase());

    if (match) {
      await this.openNote(match.id);
    } else {
      const confirmed = await this.showModalConfirm({
        title: 'Yeni Not Oluştur',
        message: `"${noteTitle}" adında bir not henüz bulunmuyor. Bu bağlantı için yeni bir not oluşturmak ister misiniz?`,
        confirmText: 'Notu Oluştur',
        icon: 'link-2',
        type: 'info'
      });
      if (confirmed) {
        const created = await window.api.createNote({ title: noteTitle, content: `# ${noteTitle}\n\n` });
        await this.loadFolderTree();
        await this.openNote(created.id);
        this.showToast(`"${created.title}" bağlantı notu oluşturuldu`, 'success');
      }
    }
  }

  renderOutline(tocItems) {
    if (!tocItems || tocItems.length === 0) {
      this.elements.outlineTree.innerHTML = '<p class="empty-hint">Bu notta henüz başlık bulunmuyor.</p>';
      return;
    }

    this.elements.outlineTree.innerHTML = '';
    tocItems.forEach(item => {
      const a = document.createElement('a');
      a.className = `outline-item level-${item.level}`;
      a.textContent = item.title;
      a.href = `#${item.anchorId}`;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const headings = this.elements.markdownPreview.querySelectorAll('h1, h2, h3, h4, h5, h6');
        for (const h of headings) {
          if (h.textContent.trim().toLowerCase() === item.title.trim().toLowerCase()) {
            h.scrollIntoView({ behavior: 'smooth' });
            break;
          }
        }
      });
      this.elements.outlineTree.appendChild(a);
    });
  }

  // FOLDER TREE EXPLORER
  renderFolderTree() {
    this.elements.fileTree.innerHTML = '';

    const rootContainer = document.createElement('div');
    rootContainer.className = 'tree-root';

    const renderFolder = (folder) => {
      const node = document.createElement('div');
      node.className = 'tree-node';
      node.dataset.folderId = folder.id;

      const item = document.createElement('div');
      item.className = 'tree-item folder-item';
      item.innerHTML = `
        <i data-lucide="chevron-down" class="tree-chevron"></i>
        <i data-lucide="folder" class="tree-icon" style="color: ${folder.color || 'var(--text-muted)'}"></i>
        <span class="tree-title">${this.escapeHtml(folder.name)}</span>
        <span class="tree-badge">${folder.notes.length}</span>
      `;

      item.addEventListener('click', (e) => {
        node.classList.toggle('collapsed');
      });

      item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.openContextMenu(e, 'folder', folder);
      });

      const children = document.createElement('div');
      children.className = 'tree-children';

      folder.subFolders.forEach(sub => {
        children.appendChild(renderFolder(sub));
      });

      folder.notes.forEach(note => {
        children.appendChild(this.createNoteTreeItem(note));
      });

      node.appendChild(item);
      node.appendChild(children);
      return node;
    };

    this.state.folderTree.forEach(folder => {
      rootContainer.appendChild(renderFolder(folder));
    });

    this.elements.fileTree.appendChild(rootContainer);
    if (window.lucide) window.lucide.createIcons();
  }

  createNoteTreeItem(note) {
    const item = document.createElement('div');
    item.className = `tree-item note-item ${this.state.activeTabId === note.id ? 'active' : ''}`;
    item.dataset.noteId = note.id;

    const icon = note.isPinned ? 'pin' : (note.isFavorite ? 'star' : 'file-text');
    item.innerHTML = `
      <i data-lucide="${icon}" class="tree-icon"></i>
      <span class="tree-title">${this.escapeHtml(note.title)}</span>
    `;

    item.addEventListener('click', () => this.openNote(note.id));
    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.openContextMenu(e, 'note', note);
    });

    return item;
  }

  highlightActiveInTree(noteId) {
    document.querySelectorAll('.tree-item.note-item').forEach(el => {
      el.classList.toggle('active', el.dataset.noteId === noteId);
    });
  }

  // SEARCH PANEL
  async handleSearch(query) {
    if (!query || query.trim() === '') {
      this.elements.searchResults.innerHTML = '';
      this.elements.searchResultsCount.textContent = '0 sonuç';
      return;
    }

    const results = await window.api.getNotes({ query });
    this.elements.searchResultsCount.textContent = `${results.length} sonuç`;

    this.elements.searchResults.innerHTML = '';
    results.forEach(res => {
      const el = document.createElement('div');
      el.className = 'search-result-item';
      
      const highlightedSnippet = this.escapeHtml(res.snippet).replace(
        new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'),
        '<mark>$1</mark>'
      );

      el.innerHTML = `
        <div class="search-result-title">${this.escapeHtml(res.title)}</div>
        <div class="search-result-snippet">${highlightedSnippet}</div>
      `;
      el.addEventListener('click', () => this.openNote(res.id));
      this.elements.searchResults.appendChild(el);
    });
  }

  // TAGS PANEL
  renderTagsPanel() {
    this.elements.totalTagsCount.textContent = this.state.allTags.length;
    this.elements.tagsList.innerHTML = '';

    this.state.allTags.forEach(tag => {
      const el = document.createElement('div');
      el.className = 'tag-item-row';
      el.innerHTML = `
        <span>#${this.escapeHtml(tag)}</span>
        <i data-lucide="tag" style="width: 12px; height: 12px; color: var(--text-muted);"></i>
      `;
      el.addEventListener('click', async () => {
        const taggedNotes = await window.api.getNotes({ tag });
        this.switchLeftSidebarTab('search');
        this.elements.searchInput.value = `#${tag}`;
        this.elements.searchResultsCount.textContent = `${taggedNotes.length} not`;
        this.elements.searchResults.innerHTML = '';
        taggedNotes.forEach(res => {
          const item = document.createElement('div');
          item.className = 'search-result-item';
          item.innerHTML = `
            <div class="search-result-title">${this.escapeHtml(res.title)}</div>
            <div class="search-result-snippet">${this.escapeHtml(res.snippet)}</div>
          `;
          item.addEventListener('click', () => this.openNote(res.id));
          this.elements.searchResults.appendChild(item);
        });
      });
      this.elements.tagsList.appendChild(el);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  renderStarredPanel(notes) {
    this.elements.starredList.innerHTML = '';
    if (notes.length === 0) {
      this.elements.starredList.innerHTML = '<p class="empty-hint">Henüz yıldızlı veya sabitlenmiş not yok.</p>';
      return;
    }

    notes.forEach(n => {
      const el = document.createElement('div');
      el.className = 'search-result-item';
      const icon = n.isPinned ? '📌' : '⭐';
      el.innerHTML = `
        <div class="search-result-title">${icon} ${this.escapeHtml(n.title)}</div>
        <div class="search-result-snippet">${this.escapeHtml(n.snippet)}</div>
      `;
      el.addEventListener('click', () => this.openNote(n.id));
      this.elements.starredList.appendChild(el);
    });
  }

  // METADATA & STATS UPDATE
  updateMetadataPanel() {
    if (!this.state.currentNote) return;

    this.elements.metaWords.textContent = this.state.currentNote.wordCount;
    this.elements.metaChars.textContent = this.state.currentNote.characterCount;
    this.elements.metaLines.textContent = this.state.currentNote.lineCount;
    this.elements.metaReadTime.textContent = `${this.state.currentNote.readingTimeMinutes} dk`;

    this.elements.metaCreated.textContent = new Date(this.state.currentNote.createdAt).toLocaleString('tr-TR');
    this.elements.metaUpdated.textContent = new Date(this.state.currentNote.updatedAt).toLocaleString('tr-TR');

    this.renderNoteTagChips();
  }

  renderNoteTagChips() {
    this.elements.noteTagsChips.innerHTML = '';
    if (!this.state.currentNote || !this.state.currentNote.tags) return;

    this.state.currentNote.tags.forEach(tag => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.innerHTML = `#${this.escapeHtml(tag)} <span class="tag-chip-remove">&times;</span>`;
      chip.querySelector('.tag-chip-remove').addEventListener('click', () => {
        this.removeTagFromCurrentNote(tag);
      });
      this.elements.noteTagsChips.appendChild(chip);
    });
  }

  addTagToCurrentNote(tag) {
    if (!this.state.currentNote || !tag.trim()) return;
    const clean = tag.trim().toLowerCase().replace(/^#/, '');
    if (!this.state.currentNote.tags.includes(clean)) {
      this.state.currentNote.tags.push(clean);
      this.renderNoteTagChips();
      this.triggerAutoSave();
    }
  }

  removeTagFromCurrentNote(tag) {
    if (!this.state.currentNote) return;
    this.state.currentNote.tags = this.state.currentNote.tags.filter(t => t !== tag);
    this.renderNoteTagChips();
    this.triggerAutoSave();
  }

  updateTagsFromRender(tags) {
    if (!this.state.currentNote || !tags) return;
    let changed = false;
    tags.forEach(t => {
      if (!this.state.currentNote.tags.includes(t)) {
        this.state.currentNote.tags.push(t);
        changed = true;
      }
    });
    if (changed) {
      this.renderNoteTagChips();
      this.triggerAutoSave();
    }
  }

  // STATUS BAR & LINE NUMBERS
  updateLineNumbers() {
    const text = this.elements.markdownEditor.value;
    const lineCount = (text.match(/\n/g) || []).length + 1;
    const numbers = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');
    this.elements.lineNumbers.innerText = numbers;
  }

  updateCursorPosition() {
    const editor = this.elements.markdownEditor;
    const text = editor.value.substr(0, editor.selectionStart);
    const line = (text.match(/\n/g) || []).length + 1;
    const col = text.length - text.lastIndexOf('\n');
    this.elements.statusCursor.textContent = `Satır ${line}, Sütun ${col}`;
  }

  updateStatsBar() {
    const text = this.elements.markdownEditor.value;
    const words = text.split(/\s+/).filter(w => w.length > 0).length;
    const chars = text.length;
    const readTime = Math.max(1, Math.ceil(words / 200));

    this.elements.statusWords.textContent = `${words} kelime`;
    this.elements.statusChars.textContent = `${chars} karakter`;
    this.elements.statusReadingTime.textContent = `${readTime} dk okuma`;
  }

  syncPreviewScroll() {
    const editor = this.elements.markdownEditor;
    const preview = this.elements.markdownPreview.parentElement;

    const scrollPercentage = editor.scrollTop / (editor.scrollHeight - editor.clientHeight);
    if (!isNaN(scrollPercentage)) {
      preview.scrollTop = scrollPercentage * (preview.scrollHeight - preview.clientHeight);
    }
  }

  // TOOLBAR UTILITIES
  applyToolbarTool(tool) {
    const editor = this.elements.markdownEditor;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const text = editor.value;
    const selected = text.substring(start, end);

    let replacement = '';

    switch (tool) {
      case 'h1': replacement = `# ${selected || 'Başlık 1'}`; break;
      case 'h2': replacement = `## ${selected || 'Başlık 2'}`; break;
      case 'h3': replacement = `### ${selected || 'Başlık 3'}`; break;
      case 'bold': replacement = `**${selected || 'kalın metin'}**`; break;
      case 'italic': replacement = `*${selected || 'italik metin'}*`; break;
      case 'strike': replacement = `~~${selected || 'çizili metin'}~~`; break;
      case 'code': replacement = `\`${selected || 'kod'}\``; break;
      case 'codeblock': replacement = `\`\`\`csharp\n${selected || '// kodunuzu buraya yazın'}\n\`\`\``; break;
      case 'bullet-list': replacement = `\n- ${selected || 'Liste öğesi'}`; break;
      case 'number-list': replacement = `\n1. ${selected || 'Numaralı liste'}`; break;
      case 'task-list': replacement = `\n- [ ] ${selected || 'Yapılacak görev'}`; break;
      case 'quote': replacement = `\n> ${selected || 'Alıntı metni'}`; break;
      case 'table':
        replacement = `\n| Başlık 1 | Başlık 2 | Başlık 3 |\n| :--- | :---: | ---: |\n| Hücre 1 | Hücre 2 | Hücre 3 |\n`;
        break;
      case 'math': replacement = `\n$$\n${selected || 'E = mc^2'}\n$$\n`; break;
      case 'callout':
        replacement = `\n> [!NOTE]\n> ${selected || 'Buraya notunuzu ekleyin'}\n`;
        break;
      case 'wikilink': replacement = `[[${selected || 'Not Başlığı'}]]`; break;
      case 'hr': replacement = `\n---\n`; break;
    }

    editor.value = text.substring(0, start) + replacement + text.substring(end);
    editor.focus();
    editor.setSelectionRange(start + replacement.length, start + replacement.length);
    this.onEditorInput();
  }

  onEditorKeyDown(e) {
    const editor = this.elements.markdownEditor;

    // Tab key indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.value = editor.value.substring(0, start) + '  ' + editor.value.substring(end);
      editor.selectionStart = editor.selectionEnd = start + 2;
      this.onEditorInput();
      return;
    }

    // Auto-pairing brackets and quotes
    const pairs = { '(': ')', '[': ']', '{': '}', '"': '"', '`': '`', '*': '*' };
    if (pairs[e.key]) {
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      if (start !== end) {
        e.preventDefault();
        const selected = editor.value.substring(start, end);
        editor.value = editor.value.substring(0, start) + e.key + selected + pairs[e.key] + editor.value.substring(end);
        editor.selectionStart = start + 1;
        editor.selectionEnd = end + 1;
        this.onEditorInput();
      }
    }
  }

  // FAVORITE & PIN ACTIONS
  async toggleCurrentFavorite() {
    if (!this.state.currentNote) return;
    const updated = await window.api.toggleFavorite(this.state.currentNote.id);
    this.state.currentNote.isFavorite = updated.isFavorite;
    document.getElementById('btn-toggle-favorite').classList.toggle('active', updated.isFavorite);
    this.showToast(updated.isFavorite ? 'Not yıldızlandı ⭐' : 'Yıldız kaldırıldı', 'info');
  }

  async toggleCurrentPin() {
    if (!this.state.currentNote) return;
    const updated = await window.api.togglePin(this.state.currentNote.id);
    this.state.currentNote.isPinned = updated.isPinned;
    document.getElementById('btn-toggle-pin').classList.toggle('active', updated.isPinned);
    this.showToast(updated.isPinned ? 'Not başa sabitlendi 📌' : 'Sabitleme kaldırıldı', 'info');
    await this.loadFolderTree();
  }

  // EXPORT ACTIONS
  exportCurrentNoteAsMd() {
    if (!this.state.currentNote) return;
    const blob = new Blob([this.state.currentNote.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.state.currentNote.title || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Markdown dosyası indirildi (.md)', 'success');
  }

  exportCurrentNoteAsHtml() {
    if (!this.state.currentNote) return;
    const previewHtml = this.elements.markdownPreview.innerHTML;
    const fullHtml = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>${this.escapeHtml(this.state.currentNote.title)}</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #222; }
pre { background: #f4f4f4; padding: 12px; border-radius: 6px; overflow-x: auto; }
code { font-family: monospace; background: #eee; padding: 2px 4px; border-radius: 4px; }
table { width: 100%; border-collapse: collapse; margin: 20px 0; }
th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
th { background: #f8f8f8; }
blockquote { border-left: 4px solid #0ea5e9; margin: 1em 0; padding: 8px 16px; background: #f0f9ff; }
</style>
</head>
<body>
<h1>${this.escapeHtml(this.state.currentNote.title)}</h1>
${previewHtml}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.state.currentNote.title || 'note'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('HTML belgesi indirildi', 'success');
  }

  async syncVaultToDisk() {
    try {
      this.showToast('Disk senkronizasyonu başlatıldı...', 'info');
      const res = await window.api.syncVault();
      this.showToast(`Başarıyla ./vault klasörüne senkronize edildi!`, 'success');
    } catch (err) {
      this.showToast('Diske yazılırken hata oluştu: ' + err.message, 'error');
    }
  }

  // MODALS & SHORTCUTS
  openQuickSwitcher() {
    this.elements.quickSwitcherModal.classList.remove('hidden');
    this.elements.quickSwitcherInput.value = '';
    this.elements.quickSwitcherInput.focus();
    this.renderQuickSwitcherResults('');

    this.elements.quickSwitcherInput.oninput = (e) => {
      this.renderQuickSwitcherResults(e.target.value);
    };

    this.elements.quickSwitcherInput.onkeydown = async (e) => {
      if (e.key === 'Escape') this.closeModals();
      if (e.key === 'Enter') {
        const val = this.elements.quickSwitcherInput.value.trim();
        if (val) {
          const notes = await window.api.getNotes({ query: val });
          if (notes.length > 0) {
            await this.openNote(notes[0].id);
          } else {
            const created = await window.api.createNote({ title: val, content: `# ${val}\n\n` });
            await this.loadFolderTree();
            await this.openNote(created.id);
          }
          this.closeModals();
        }
      }
    };
  }

  async renderQuickSwitcherResults(query) {
    const notes = await window.api.getNotes({ query });
    this.elements.quickSwitcherResults.innerHTML = '';

    if (notes.length === 0 && query.trim()) {
      const createItem = document.createElement('div');
      createItem.className = 'modal-item';
      createItem.innerHTML = `
        <div class="modal-item-content">
          <div class="modal-item-icon"><i data-lucide="plus"></i></div>
          <div class="modal-item-title">"<strong>${this.escapeHtml(query)}</strong>" adında yeni not oluştur</div>
        </div>
      `;
      createItem.addEventListener('click', async () => {
        const created = await window.api.createNote({ title: query, content: `# ${query}\n\n` });
        await this.loadFolderTree();
        await this.openNote(created.id);
        this.closeModals();
      });
      this.elements.quickSwitcherResults.appendChild(createItem);
    }

    notes.slice(0, 10).forEach(n => {
      const el = document.createElement('div');
      el.className = 'modal-item';
      el.innerHTML = `
        <div class="modal-item-content">
          <div class="modal-item-icon"><i data-lucide="file-text"></i></div>
          <div class="modal-item-title">${this.escapeHtml(n.title)}</div>
        </div>
        <span class="modal-item-badge">${n.wordCount} kelime</span>
      `;
      el.addEventListener('click', () => {
        this.openNote(n.id);
        this.closeModals();
      });
      this.elements.quickSwitcherResults.appendChild(el);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  openCommandPalette() {
    this.elements.commandPaletteModal.classList.remove('hidden');
    this.elements.commandPaletteInput.value = '';
    this.elements.commandPaletteInput.focus();

    const commands = [
      { name: 'Yeni Not Oluştur (Ctrl+N / Ctrl+T)', action: () => this.promptCreateNote(), icon: 'file-plus' },
      { name: 'Yeni Klasör Oluştur (Ctrl+Shift+N)', action: () => this.promptCreateFolder(), icon: 'folder-plus' },
      { name: 'Geçerli Sekmeyi Kapat (Ctrl+W)', action: () => { if (this.state.activeTabId) this.closeTab(this.state.activeTabId); }, icon: 'x' },
      { name: 'Son Kapatılan Sekmeyi Aç (Ctrl+Shift+T)', action: () => this.reopenLastClosedTab(), icon: 'history' },
      { name: 'Görünüm: Bölünmüş Görünüm (Split View)', action: () => this.setViewMode('split'), icon: 'columns-2' },
      { name: 'Görünüm: Yalnızca Düzenleyici (Edit Mode)', action: () => this.setViewMode('edit'), icon: 'file-edit' },
      { name: 'Görünüm: Canlı Önizleme (Preview Mode)', action: () => this.setViewMode('preview'), icon: 'eye' },
      { name: 'Görünüm: Okuma Modu (Reading Mode)', action: () => this.setViewMode('book-open'), icon: 'book-open' },
      { name: 'Diske Senkronize Et (Sync Vault to Disk)', action: () => this.syncVaultToDisk(), icon: 'refresh-cw' },
      { name: 'Markdown (.md) Olarak İndir', action: () => this.exportCurrentNoteAsMd(), icon: 'download' },
      { name: 'HTML Belgesi Olarak İndir', action: () => this.exportCurrentNoteAsHtml(), icon: 'code' },
      { name: 'Temayı Değiştir: Titanium Slate (Cyan)', action: () => this.applyTheme('titanium-slate'), icon: 'layers' },
      { name: 'Temayı Değiştir: Emerald Forest (Yeşil)', action: () => this.applyTheme('emerald-forest'), icon: 'tree-pine' },
      { name: 'Temayı Değiştir: Midnight Sapphire (Mavi)', action: () => this.applyTheme('midnight-sapphire'), icon: 'moon' },
      { name: 'Temayı Değiştir: OLED Obsidian Black (Teal)', action: () => this.applyTheme('oled-black'), icon: 'circle-dot' },
      { name: 'Temayı Değiştir: Monokai Amber (Altın)', action: () => this.applyTheme('monokai-amber'), icon: 'sun' },
      { name: 'Temayı Değiştir: Nordic Clean Light', action: () => this.applyTheme('nordic-light'), icon: 'sun-medium' },
      { name: 'Çözünürlük: 1280 × 720 (HD Asgari)', action: () => this.applyResolution('1280x720', true), icon: 'monitor' },
      { name: 'Çözünürlük: 1440 × 900 (Geniş)', action: () => this.applyResolution('1440x900', true), icon: 'monitor' },
      { name: 'Çözünürlük: 1920 × 1080 (Full HD)', action: () => this.applyResolution('1920x1080', true), icon: 'monitor' },
      { name: 'Çözünürlük: Pencereyi Kapla (Maximized)', action: () => this.applyResolution('maximized', true), icon: 'maximize-2' },
      { name: 'Çözünürlük: Tam Ekran Modu (Fullscreen)', action: () => this.applyResolution('fullscreen', true), icon: 'maximize' },
      { name: 'Ayarlar Penceresini Aç', action: () => this.openSettingsModal(), icon: 'settings' },
    ];

    const render = (query) => {
      this.elements.commandPaletteResults.innerHTML = '';
      const filtered = commands.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));

      filtered.forEach(cmd => {
        const el = document.createElement('div');
        el.className = 'modal-item';
        el.innerHTML = `
          <div class="modal-item-content">
            <div class="modal-item-icon"><i data-lucide="${cmd.icon}"></i></div>
            <div class="modal-item-title">${cmd.name}</div>
          </div>
        `;
        el.addEventListener('click', () => {
          cmd.action();
          this.closeModals();
        });
        this.elements.commandPaletteResults.appendChild(el);
      });
      if (window.lucide) window.lucide.createIcons();
    };

    render('');

    this.elements.commandPaletteInput.oninput = (e) => render(e.target.value);
    this.elements.commandPaletteInput.onkeydown = (e) => {
      if (e.key === 'Escape') this.closeModals();
      if (e.key === 'Enter') {
        const first = this.elements.commandPaletteResults.querySelector('.modal-item');
        if (first) first.click();
      }
    };
  }

  async openSettingsModal() {
    this.elements.settingsModal.classList.remove('hidden');
    this.updateActiveThemeCard(this.state.theme);
    
    try {
      const stats = await window.api.getVaultStats();
      const notesEl = document.getElementById('vstat-notes');
      const foldersEl = document.getElementById('vstat-folders');
      const wordsEl = document.getElementById('vstat-words');
      const tagsEl = document.getElementById('vstat-tags');
      const pathEl = document.getElementById('vault-path-label');

      if (notesEl) notesEl.textContent = stats.totalNotes || 0;
      if (foldersEl) foldersEl.textContent = stats.totalFolders || 0;
      if (wordsEl) wordsEl.textContent = stats.totalWords || 0;
      if (tagsEl) tagsEl.textContent = this.state.allTags ? this.state.allTags.length : 0;
      if (pathEl) pathEl.textContent = stats.vaultPath || './vault';
    } catch (e) {
      console.warn('Could not load vault stats:', e);
    }

    if (window.lucide) window.lucide.createIcons();
  }

  closeModals() {
    this.elements.quickSwitcherModal.classList.add('hidden');
    this.elements.commandPaletteModal.classList.add('hidden');
    this.elements.settingsModal.classList.add('hidden');
  }

  // CHROMIUM & PRODUCTIVITY KEYBOARD SHORTCUTS
  handleGlobalShortcuts(e) {
    // ESCAPE Key: Always closes any open modal, dropdown, context menu, find bar
    if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) {
      this.closeModals();
      if (this.elements.contextMenu) this.elements.contextMenu.classList.add('hidden');
      if (this.elements.exportDropdown) this.elements.exportDropdown.classList.add('hidden');
      this.closeFindBar();
      return;
    }

    const isCtrl = e.ctrlKey || e.metaKey;
    const isAlt = e.altKey;
    const isShift = e.shiftKey;
    const key = e.key ? e.key.toLowerCase() : '';

    // Alt+D: Quick Daily Note
    if (isAlt && key === 'd') {
      e.preventDefault();
      this.openDailyNote();
      return;
    }

    if (isCtrl) {
      // Ctrl+W: Close current tab
      if (key === 'w' && !isShift) {
        e.preventDefault();
        if (this.state.activeTabId) {
          this.closeTab(this.state.activeTabId);
        }
        return;
      }

      // Ctrl+Shift+T: Reopen closed tab
      if (key === 't' && isShift) {
        e.preventDefault();
        this.reopenLastClosedTab();
        return;
      }

      // Ctrl+T or Ctrl+N: Create new note
      if ((key === 't' || key === 'n') && !isShift) {
        e.preventDefault();
        this.promptCreateNote();
        return;
      }

      // Ctrl+Shift+N: Create new folder
      if (key === 'n' && isShift) {
        e.preventDefault();
        this.promptCreateFolder();
        return;
      }

      // Ctrl+Tab: Switch to next tab
      if (e.key === 'Tab' && !isShift) {
        e.preventDefault();
        this.switchToNextTab();
        return;
      }

      // Ctrl+Shift+Tab: Switch to previous tab
      if (e.key === 'Tab' && isShift) {
        e.preventDefault();
        this.switchToPrevTab();
        return;
      }

      // Ctrl+1 through Ctrl+9: Direct tab switching
      if (!isShift && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const tabNumber = parseInt(e.key, 10);
        this.switchToTabIndex(tabNumber - 1);
        return;
      }

      // Ctrl+P: Command Palette
      if (key === 'p' && !isShift) {
        e.preventDefault();
        this.openCommandPalette();
        return;
      }

      // Ctrl+O: Quick Switcher
      if (key === 'o' && !isShift) {
        e.preventDefault();
        this.openQuickSwitcher();
        return;
      }

      // Ctrl+G: Knowledge Graph View
      if (key === 'g' && !isShift) {
        e.preventDefault();
        this.setViewMode(this.state.viewMode === 'graph' ? 'split' : 'graph');
        return;
      }

      // Ctrl+S: Save immediately
      if (key === 's' && !isShift) {
        e.preventDefault();
        this.saveCurrentNote();
        this.showToast('Not SQLite veritabanına kaydedildi', 'success');
        return;
      }

      // Ctrl+H: In-Editor Find & Replace
      if (key === 'h' && !isShift) {
        e.preventDefault();
        this.openFindBar(true);
        return;
      }

      // Ctrl+F or Ctrl+Shift+F: Find in note or search all
      if (key === 'f') {
        e.preventDefault();
        if (isShift) {
          this.switchLeftSidebarTab('search');
          document.querySelectorAll('.ribbon-btn[data-sidebar-tab]').forEach(b => {
            b.classList.toggle('active', b.dataset.sidebarTab === 'search');
          });
          this.elements.searchInput.focus();
          this.elements.searchInput.select();
        } else {
          this.openFindBar(false);
        }
        return;
      }

      // Ctrl+B: Toggle left sidebar (when not selecting text for bold)
      if (key === 'b' && !isShift) {
        if (document.activeElement !== this.elements.markdownEditor) {
          e.preventDefault();
          this.toggleLeftSidebar();
        } else {
          e.preventDefault();
          this.applyToolbarTool('bold');
        }
        return;
      }

      // Ctrl+\: Toggle right sidebar
      if (e.key === '\\') {
        e.preventDefault();
        this.toggleRightSidebar();
        return;
      }

      // Ctrl+E: Toggle view modes
      if (key === 'e' && !isShift) {
        e.preventDefault();
        const modes = ['split', 'edit', 'preview', 'reading', 'graph'];
        const curIdx = modes.indexOf(this.state.viewMode);
        const nextMode = modes[(curIdx + 1) % modes.length];
        this.setViewMode(nextMode);
        return;
      }

      // Ctrl+D: Duplicate note (or line if in editor)
      if (key === 'd' && !isShift) {
        if (document.activeElement !== this.elements.markdownEditor) {
          e.preventDefault();
          if (this.state.currentNote) {
            this.duplicateNote(this.state.currentNote.id);
          }
        }
        return;
      }
    }
  }

  // DAILY NOTES
  async openDailyNote() {
    try {
      const note = await window.api.getOrCreateDailyNote();
      await this.loadFolderTree();
      await this.openNote(note.id);
      this.showToast(`📅 Günlük Not Açıldı (${note.title})`, 'success');
    } catch (err) {
      this.showToast('Günlük not açılırken hata: ' + err.message, 'error');
    }
  }

  // VERSION HISTORY
  async loadNoteHistory() {
    if (!this.state.currentNote) {
      if (this.elements.historyList) {
        this.elements.historyList.innerHTML = '<p class="empty-hint">Açık bir not bulunmuyor.</p>';
      }
      return;
    }

    try {
      const history = await window.api.getNoteHistory(this.state.currentNote.id);
      if (!this.elements.historyList) return;

      if (!history || history.length === 0) {
        this.elements.historyList.innerHTML = '<p class="empty-hint">Bu not için henüz sürüm geçmişi kaydedilmedi.</p>';
        return;
      }

      this.elements.historyList.innerHTML = '';
      history.forEach(item => {
        const dateObj = new Date(item.createdAt);
        const timeStr = dateObj.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + dateObj.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        const el = document.createElement('div');
        el.className = 'history-item';
        el.innerHTML = `
          <div class="history-item-top">
            <span class="history-time">${timeStr}</span>
            <span class="history-words">${item.wordCount} kelime</span>
          </div>
          <div class="history-item-actions">
            <button class="history-restore-btn" data-snapshot-id="${item.id}">
              <i data-lucide="rotate-ccw"></i> Geri Yükle
            </button>
          </div>
        `;

        el.querySelector('.history-restore-btn').addEventListener('click', () => {
          this.restoreNoteSnapshot(item.id);
        });

        this.elements.historyList.appendChild(el);
      });

      if (window.lucide) window.lucide.createIcons();
    } catch (err) {
      if (this.elements.historyList) {
        this.elements.historyList.innerHTML = `<p class="empty-hint">Geçmiş yüklenemedi: ${err.message}</p>`;
      }
    }
  }

  async restoreNoteSnapshot(snapshotId) {
    if (!this.state.currentNote) return;
    const confirmed = await this.showModalConfirm({
      title: 'Geçmiş Sürüme Dön',
      message: 'Bu geçmiş anlık görüntüye geri dönmek istediğinize emin misiniz? Mevcut çalışma alanınız güncellenecektir.',
      confirmText: 'Geri Yükle',
      icon: 'rotate-ccw',
      type: 'warning'
    });
    if (!confirmed) return;

    try {
      const restored = await window.api.restoreNoteHistory(this.state.currentNote.id, snapshotId);
      this.state.currentNote = restored;
      this.populateEditor();
      this.renderCurrentPreview();
      this.showToast('Not seçilen geçmiş sürüme başarıyla geri yüklendi ⏱️', 'success');
      this.loadNoteHistory();
    } catch (err) {
      this.showToast('Geri yüklenirken hata oluştu: ' + err.message, 'error');
    }
  }

  // IN-EDITOR FIND & REPLACE
  initFindAndReplace() {
    this.findState = {
      caseSensitive: false,
      matches: [],
      currentIndex: -1
    };

    const findInput = this.elements.findInput;
    const replaceInput = this.elements.replaceInput;
    const findBar = this.elements.editorFindReplace;

    if (!findBar || !findInput) return;

    findInput.addEventListener('input', () => this.executeFind());
    findInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) this.findPrevMatch();
        else this.findNextMatch();
      }
      if (e.key === 'Escape') this.closeFindBar();
    });

    if (replaceInput) {
      replaceInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.replaceMatch();
        }
        if (e.key === 'Escape') this.closeFindBar();
      });
    }

    if (this.elements.btnFindPrev) this.elements.btnFindPrev.addEventListener('click', () => this.findPrevMatch());
    if (this.elements.btnFindNext) this.elements.btnFindNext.addEventListener('click', () => this.findNextMatch());
    if (this.elements.btnFindCase) {
      this.elements.btnFindCase.addEventListener('click', () => {
        this.findState.caseSensitive = !this.findState.caseSensitive;
        this.elements.btnFindCase.classList.toggle('active', this.findState.caseSensitive);
        this.executeFind();
      });
    }
    if (this.elements.btnFindClose) this.elements.btnFindClose.addEventListener('click', () => this.closeFindBar());
    if (this.elements.btnReplaceOne) this.elements.btnReplaceOne.addEventListener('click', () => this.replaceMatch());
    if (this.elements.btnReplaceAll) this.elements.btnReplaceAll.addEventListener('click', () => this.replaceAllMatches());
  }

  openFindBar(withReplace = false) {
    if (!this.elements.editorFindReplace) return;
    this.elements.editorFindReplace.classList.remove('hidden');
    const replaceRow = document.getElementById('replace-row');
    if (replaceRow) {
      replaceRow.style.display = withReplace ? 'flex' : 'none';
    }

    const selected = this.elements.markdownEditor.value.substring(
      this.elements.markdownEditor.selectionStart,
      this.elements.markdownEditor.selectionEnd
    );
    if (selected && !selected.includes('\n')) {
      this.elements.findInput.value = selected;
    }

    this.elements.findInput.focus();
    this.elements.findInput.select();
    this.executeFind();
  }

  closeFindBar() {
    if (this.elements.editorFindReplace) {
      this.elements.editorFindReplace.classList.add('hidden');
      this.elements.markdownEditor.focus();
    }
  }

  executeFind() {
    const query = this.elements.findInput.value;
    const text = this.elements.markdownEditor.value;
    this.findState.matches = [];

    if (!query) {
      this.elements.findMatchCount.textContent = '0/0';
      return;
    }

    const flags = this.findState.caseSensitive ? 'g' : 'gi';
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);

    let match;
    while ((match = regex.exec(text)) !== null) {
      this.findState.matches.push({ start: match.index, end: match.index + match[0].length });
    }

    if (this.findState.matches.length > 0) {
      const cursor = this.elements.markdownEditor.selectionStart;
      let nextIdx = this.findState.matches.findIndex(m => m.start >= cursor);
      if (nextIdx === -1) nextIdx = 0;
      this.findState.currentIndex = nextIdx;
      this.highlightCurrentMatch();
    } else {
      this.findState.currentIndex = -1;
      this.elements.findMatchCount.textContent = '0/0';
    }
  }

  findNextMatch() {
    if (this.findState.matches.length === 0) return;
    this.findState.currentIndex = (this.findState.currentIndex + 1) % this.findState.matches.length;
    this.highlightCurrentMatch();
  }

  findPrevMatch() {
    if (this.findState.matches.length === 0) return;
    const count = this.findState.matches.length;
    this.findState.currentIndex = (this.findState.currentIndex - 1 + count) % count;
    this.highlightCurrentMatch();
  }

  highlightCurrentMatch() {
    if (this.findState.currentIndex < 0 || this.findState.currentIndex >= this.findState.matches.length) return;
    const m = this.findState.matches[this.findState.currentIndex];
    this.elements.markdownEditor.focus();
    this.elements.markdownEditor.setSelectionRange(m.start, m.end);
    this.elements.findMatchCount.textContent = `${this.findState.currentIndex + 1}/${this.findState.matches.length}`;
  }

  replaceMatch() {
    if (this.findState.currentIndex < 0 || this.findState.currentIndex >= this.findState.matches.length) return;
    const m = this.findState.matches[this.findState.currentIndex];
    const replacement = this.elements.replaceInput.value || '';
    const text = this.elements.markdownEditor.value;

    this.elements.markdownEditor.value = text.substring(0, m.start) + replacement + text.substring(m.end);
    this.onEditorInput();
    this.executeFind();
  }

  replaceAllMatches() {
    const query = this.elements.findInput.value;
    if (!query) return;
    const replacement = this.elements.replaceInput.value || '';
    const flags = this.findState.caseSensitive ? 'g' : 'gi';
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);

    const count = (this.elements.markdownEditor.value.match(regex) || []).length;
    this.elements.markdownEditor.value = this.elements.markdownEditor.value.replace(regex, replacement);
    this.onEditorInput();
    this.executeFind();
    this.showToast(`${count} adet eşleşme değiştirildi.`, 'info');
  }

  // ATTACHMENT HANDLING (IMAGE PASTE & DRAG-DROP)
  initAttachmentHandling() {
    const editor = this.elements.markdownEditor;
    if (!editor) return;

    // Paste Image from Clipboard
    editor.addEventListener('paste', async (e) => {
      const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.indexOf('image') === 0) {
          e.preventDefault();
          const file = item.getAsFile();
          if (!file) continue;

          const reader = new FileReader();
          reader.onload = async (event) => {
            const base64Data = event.target.result;
            try {
              this.showToast('Görsel yükleniyor...', 'info');
              const res = await window.api.uploadAttachment(base64Data, 'screenshot.png');
              const markdownImage = `\n![${res.fileName}](${res.url})\n`;
              
              const start = editor.selectionStart;
              const text = editor.value;
              editor.value = text.substring(0, start) + markdownImage + text.substring(editor.selectionEnd);
              editor.selectionStart = editor.selectionEnd = start + markdownImage.length;
              this.onEditorInput();
              this.showToast('Görsel ./vault/attachments klasörüne kaydedildi!', 'success');
            } catch (err) {
              this.showToast('Görsel eklenemedi: ' + err.message, 'error');
            }
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    });

    // Drag and Drop Images into Editor
    editor.addEventListener('dragover', (e) => {
      e.preventDefault();
      editor.classList.add('dragover');
    });

    editor.addEventListener('dragleave', () => {
      editor.classList.remove('dragover');
    });

    editor.addEventListener('drop', async (e) => {
      e.preventDefault();
      editor.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        for (const file of e.dataTransfer.files) {
          if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = async (event) => {
              const base64Data = event.target.result;
              try {
                this.showToast('Görsel yükleniyor...', 'info');
                const res = await window.api.uploadAttachment(base64Data, file.name);
                const markdownImage = `\n![${res.fileName}](${res.url})\n`;
                const start = editor.selectionStart;
                const text = editor.value;
                editor.value = text.substring(0, start) + markdownImage + text.substring(editor.selectionEnd);
                this.onEditorInput();
                this.showToast(`"${file.name}" eklendi!`, 'success');
              } catch (err) {
                this.showToast('Görsel yükleme hatası: ' + err.message, 'error');
              }
            };
            reader.readAsDataURL(file);
          }
        }
      }
    });
  }

  async duplicateNote(noteId) {
    const fullNote = await window.api.getNoteById(noteId);
    if (!fullNote) return;
    const created = await window.api.createNote({
      title: `${fullNote.title} (Kopya)`,
      content: fullNote.content,
      folderId: fullNote.folderId,
      tags: fullNote.tags
    });
    await this.loadFolderTree();
    await this.openNote(created.id);
    this.showToast(`"${created.title}" çoğaltıldı`, 'success');
  }

  // PROMPTS & CONTEXT MENUS
  async promptCreateNote(folderId = null) {
    const title = await this.showModalPrompt({
      title: 'Yeni Not Oluştur',
      message: 'Not için bir başlık belirleyin:',
      placeholder: 'Örn: Günlük Plan, Toplantı Notu...',
      defaultValue: 'Yeni Not',
      confirmText: 'Oluştur'
    });
    if (!title || !title.trim()) return;

    const created = await window.api.createNote({
      title: title.trim(),
      content: `# ${title.trim()}\n\n`,
      folderId: folderId || (this.state.currentNote ? this.state.currentNote.folderId : null)
    });

    await this.loadFolderTree();
    await this.openNote(created.id);
    this.showToast(`"${created.title}" başarıyla oluşturuldu`, 'success');
  }

  async promptCreateFolder(parentId = null) {
    const name = await this.showModalPrompt({
      title: 'Yeni Klasör Oluştur',
      message: 'Klasör adını girin:',
      placeholder: 'Örn: Belgeler, Projeler...',
      defaultValue: 'Yeni Klasör',
      confirmText: 'Oluştur'
    });
    if (!name || !name.trim()) return;

    await window.api.createFolder({ name: name.trim(), parentId });
    await this.loadFolderTree();
    this.showToast(`"${name}" klasörü oluşturuldu`, 'success');
  }

  initContextMenu() {
    const cm = this.elements.contextMenu;

    document.getElementById('cm-rename').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget) return;

      const { type, data } = this.state.contextTarget;
      const currentName = data.title || data.name;
      const newName = await this.showModalPrompt({
        title: type === 'note' ? 'Notu Yeniden Adlandır' : 'Klasörü Yeniden Adlandır',
        message: 'Yeni ismi girin:',
        defaultValue: currentName,
        confirmText: 'Kaydet'
      });
      if (!newName || !newName.trim()) return;

      if (type === 'note') {
        await window.api.updateNote(data.id, { title: newName.trim(), content: data.content });
        if (this.state.currentNote && this.state.currentNote.id === data.id) {
          this.state.currentNote.title = newName.trim();
          this.elements.noteTitleInput.value = newName.trim();
        }
        this.showToast(`Not "${newName.trim()}" olarak yeniden adlandırıldı`, 'success');
      } else {
        await window.api.updateFolder(data.id, { name: newName.trim() });
        this.showToast(`Klasör "${newName.trim()}" olarak yeniden adlandırıldı`, 'success');
      }
      await this.loadFolderTree();
    });

    document.getElementById('cm-delete').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget) return;

      const { type, data } = this.state.contextTarget;
      const name = data.title || data.name;
      const confirmed = await this.showModalConfirm({
        title: type === 'note' ? 'Notu Sil' : 'Klasörü Sil',
        message: `"${name}" ${type === 'note' ? 'notunu' : 'klasörünü'} silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
        confirmText: 'Evet, Sil',
        icon: 'trash-2',
        type: 'danger'
      });
      if (!confirmed) return;

      if (type === 'note') {
        await window.api.deleteNote(data.id);
        this.closeTab(data.id);
        this.showToast(`"${name}" notu silindi`, 'info');
      } else {
        await window.api.deleteFolder(data.id);
        this.showToast(`"${name}" klasörü silindi`, 'info');
      }
      await this.loadFolderTree();
    });

    document.getElementById('cm-duplicate').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget || this.state.contextTarget.type !== 'note') return;
      this.duplicateNote(this.state.contextTarget.data.id);
    });

    document.getElementById('cm-pin').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget || this.state.contextTarget.type !== 'note') return;
      await window.api.togglePin(this.state.contextTarget.data.id);
      await this.loadFolderTree();
    });

    document.getElementById('cm-favorite').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget || this.state.contextTarget.type !== 'note') return;
      await window.api.toggleFavorite(this.state.contextTarget.data.id);
      await this.loadFolderTree();
    });

    document.getElementById('cm-export').addEventListener('click', async () => {
      cm.classList.add('hidden');
      if (!this.state.contextTarget || this.state.contextTarget.type !== 'note') return;
      await this.openNote(this.state.contextTarget.data.id);
      this.exportCurrentNoteAsMd();
    });
  }

  openContextMenu(e, type, data) {
    this.state.contextTarget = { type, data };
    const cm = this.elements.contextMenu;
    cm.style.top = `${Math.min(e.clientY, window.innerHeight - 200)}px`;
    cm.style.left = `${Math.min(e.clientX, window.innerWidth - 200)}px`;
    cm.classList.remove('hidden');
  }

  // RESIZERS
  initResizers() {
    this.makeResizable(this.elements.resizerLeft, (dx) => {
      const newWidth = Math.max(180, Math.min(500, this.elements.leftSidebar.offsetWidth + dx));
      this.elements.leftSidebar.style.width = `${newWidth}px`;
    });

    this.makeResizable(this.elements.resizerRight, (dx) => {
      const newWidth = Math.max(200, Math.min(500, this.elements.rightSidebar.offsetWidth - dx));
      this.elements.rightSidebar.style.width = `${newWidth}px`;
    });

    this.makeResizable(this.elements.splitResizer, (dx) => {
      const editorPane = document.getElementById('editor-pane');
      const newWidth = Math.max(250, editorPane.offsetWidth + dx);
      editorPane.style.flex = 'none';
      editorPane.style.width = `${newWidth}px`;
    });
  }

  makeResizable(resizer, onDrag) {
    if (!resizer) return;
    let startX = 0;

    const onMouseDown = (e) => {
      startX = e.clientX;
      resizer.classList.add('dragging');
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };

    const onMouseMove = (e) => {
      const dx = e.clientX - startX;
      startX = e.clientX;
      onDrag(dx);
    };

    const onMouseUp = () => {
      resizer.classList.remove('dragging');
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    resizer.addEventListener('mousedown', onMouseDown);
  }

  // ==========================================================================
  // CUSTOM TOAST NOTIFICATIONS & DIALOG SYSTEM
  // ==========================================================================
  showToast(message, type = 'info', options = {}) {
    const container = this.elements.toastContainer || document.getElementById('toast-container');
    if (!container) return;

    const duration = options.duration || (type === 'error' ? 5000 : 3500);
    const toast = document.createElement('div');
    toast.className = `toast-card toast-${type}`;

    let iconName = 'info';
    let defaultTitle = 'Bilgi';
    if (type === 'success') {
      iconName = 'check-circle';
      defaultTitle = 'Başarılı';
    } else if (type === 'warning') {
      iconName = 'alert-triangle';
      defaultTitle = 'Uyarı';
    } else if (type === 'error') {
      iconName = 'alert-octagon';
      defaultTitle = 'Hata';
    }

    const title = options.title || defaultTitle;
    let actionBtnHtml = '';
    if (options.actionText && typeof options.onAction === 'function') {
      actionBtnHtml = `<div class="toast-actions"><button class="toast-action-btn">${this.escapeHtml(options.actionText)}</button></div>`;
    }

    toast.innerHTML = `
      <div class="toast-icon-wrapper">
        <i data-lucide="${iconName}"></i>
      </div>
      <div class="toast-body">
        <div class="toast-title">${this.escapeHtml(title)}</div>
        <div class="toast-message">${this.escapeHtml(message)}</div>
        ${actionBtnHtml}
      </div>
      <button class="toast-close-btn" title="Kapat" aria-label="Kapat">
        <i data-lucide="x"></i>
      </button>
      <div class="toast-progress">
        <div class="toast-progress-bar" style="transition-duration: ${duration}ms; width: 100%;"></div>
      </div>
    `;

    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    // Start progress bar shrink
    requestAnimationFrame(() => {
      const bar = toast.querySelector('.toast-progress-bar');
      if (bar) {
        requestAnimationFrame(() => {
          bar.style.width = '0%';
        });
      }
    });

    let dismissTimeout;
    let startTime = Date.now();
    let remainingTime = duration;

    const removeToast = () => {
      if (toast.classList.contains('toast-removing')) return;
      toast.classList.add('toast-removing');
      setTimeout(() => {
        toast.remove();
      }, 260);
    };

    const startTimer = () => {
      startTime = Date.now();
      dismissTimeout = setTimeout(removeToast, remainingTime);
    };

    const pauseTimer = () => {
      clearTimeout(dismissTimeout);
      remainingTime -= Date.now() - startTime;
      const bar = toast.querySelector('.toast-progress-bar');
      if (bar) {
        const computedWidth = window.getComputedStyle(bar).width;
        bar.style.transition = 'none';
        bar.style.width = computedWidth;
      }
    };

    const resumeTimer = () => {
      const bar = toast.querySelector('.toast-progress-bar');
      if (bar) {
        bar.style.transition = `width ${remainingTime}ms linear`;
        bar.style.width = '0%';
      }
      startTimer();
    };

    startTimer();

    toast.addEventListener('mouseenter', () => {
      pauseTimer();
    });

    toast.addEventListener('mouseleave', () => {
      resumeTimer();
    });

    const closeBtn = toast.querySelector('.toast-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearTimeout(dismissTimeout);
        removeToast();
      });
    }

    const actionBtn = toast.querySelector('.toast-action-btn');
    if (actionBtn && options.onAction) {
      actionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearTimeout(dismissTimeout);
        removeToast();
        options.onAction();
      });
    }
  }

  showModalConfirm({ title = 'Onay Gerekli', message, icon = 'alert-triangle', confirmText = 'Onayla', cancelText = 'Vazgeç', type = 'danger' }) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'custom-dialog-overlay';

      const iconClass = type === 'danger' ? 'danger' : (type === 'warning' ? 'warning' : 'info');
      const confirmBtnClass = type === 'danger' ? 'btn-danger' : 'btn-confirm';

      overlay.innerHTML = `
        <div class="custom-dialog-box" role="dialog" aria-modal="true">
          <div class="custom-dialog-header">
            <div class="custom-dialog-icon ${iconClass}">
              <i data-lucide="${icon}"></i>
            </div>
            <div>
              <div class="custom-dialog-title">${this.escapeHtml(title)}</div>
            </div>
          </div>
          <div class="custom-dialog-message">${this.escapeHtml(message)}</div>
          <div class="custom-dialog-actions">
            <button class="custom-dialog-btn btn-cancel" id="dialog-btn-cancel">${this.escapeHtml(cancelText)}</button>
            <button class="custom-dialog-btn ${confirmBtnClass}" id="dialog-btn-confirm">${this.escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      if (window.lucide) window.lucide.createIcons();

      const btnConfirm = overlay.querySelector('#dialog-btn-confirm');
      const btnCancel = overlay.querySelector('#dialog-btn-cancel');
      btnConfirm.focus();

      const cleanup = (result) => {
        window.removeEventListener('keydown', handleKey);
        overlay.classList.add('fade-out');
        overlay.remove();
        resolve(result);
      };

      const handleKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          cleanup(true);
        }
      };

      window.addEventListener('keydown', handleKey);
      btnConfirm.addEventListener('click', () => cleanup(true));
      btnCancel.addEventListener('click', () => cleanup(false));
      overlay.addEventListener('mousedown', (e) => {
        if (e.target === overlay) cleanup(false);
      });
    });
  }

  showModalPrompt({ title = 'Giriş Yapın', message, placeholder = '', defaultValue = '', confirmText = 'Tamam', cancelText = 'Vazgeç' }) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'custom-dialog-overlay';

      overlay.innerHTML = `
        <div class="custom-dialog-box" role="dialog" aria-modal="true">
          <div class="custom-dialog-header">
            <div class="custom-dialog-icon info">
              <i data-lucide="edit-3"></i>
            </div>
            <div>
              <div class="custom-dialog-title">${this.escapeHtml(title)}</div>
            </div>
          </div>
          <div class="custom-dialog-message">${this.escapeHtml(message)}</div>
          <div class="custom-dialog-input-wrapper">
            <input type="text" class="custom-dialog-input" id="dialog-prompt-input" placeholder="${this.escapeHtml(placeholder)}" value="${this.escapeHtml(defaultValue)}">
          </div>
          <div class="custom-dialog-actions">
            <button class="custom-dialog-btn btn-cancel" id="dialog-btn-cancel">${this.escapeHtml(cancelText)}</button>
            <button class="custom-dialog-btn btn-confirm" id="dialog-btn-confirm">${this.escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      if (window.lucide) window.lucide.createIcons();

      const input = overlay.querySelector('#dialog-prompt-input');
      const btnConfirm = overlay.querySelector('#dialog-btn-confirm');
      const btnCancel = overlay.querySelector('#dialog-btn-cancel');

      input.focus();
      input.select();

      const cleanup = (result) => {
        window.removeEventListener('keydown', handleKey);
        overlay.remove();
        resolve(result);
      };

      const handleKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(null);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          cleanup(input.value);
        }
      };

      window.addEventListener('keydown', handleKey);
      btnConfirm.addEventListener('click', () => cleanup(input.value));
      btnCancel.addEventListener('click', () => cleanup(null));
      overlay.addEventListener('mousedown', (e) => {
        if (e.target === overlay) cleanup(null);
      });
    });
  }

  showModalAlert({ title = 'Bilgilendirme', message, type = 'info', icon = 'info', confirmText = 'Anladım' }) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'custom-dialog-overlay';

      const iconClass = type === 'error' ? 'danger' : (type === 'warning' ? 'warning' : (type === 'success' ? 'success' : 'info'));

      overlay.innerHTML = `
        <div class="custom-dialog-box" role="dialog" aria-modal="true">
          <div class="custom-dialog-header">
            <div class="custom-dialog-icon ${iconClass}">
              <i data-lucide="${icon}"></i>
            </div>
            <div>
              <div class="custom-dialog-title">${this.escapeHtml(title)}</div>
            </div>
          </div>
          <div class="custom-dialog-message">${this.escapeHtml(message)}</div>
          <div class="custom-dialog-actions">
            <button class="custom-dialog-btn btn-confirm" id="dialog-btn-ok">${this.escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      if (window.lucide) window.lucide.createIcons();

      const btnOk = overlay.querySelector('#dialog-btn-ok');
      btnOk.focus();

      const cleanup = () => {
        window.removeEventListener('keydown', handleKey);
        overlay.remove();
        resolve();
      };

      const handleKey = (e) => {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          cleanup();
        }
      };

      window.addEventListener('keydown', handleKey);
      btnOk.addEventListener('click', cleanup);
      overlay.addEventListener('mousedown', (e) => {
        if (e.target === overlay) cleanup();
      });
    });
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;')
                      .replace(/</g, '&lt;')
                      .replace(/>/g, '&gt;')
                      .replace(/"/g, '&quot;')
                      .replace(/'/g, '&#039;');
  }
}

// Initialize Application on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new ObsidianApp();
});

