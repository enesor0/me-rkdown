/**
 * me-rkdown Slash Command Menu
 * Notion-style fast insertion floating palette for textarea
 */
class SlashMenu {
  constructor(editorEl, onInsert) {
    this.editor = editorEl;
    this.onInsert = onInsert;
    this.menuEl = null;
    this.isOpen = false;
    this.selectedIndex = 0;
    this.filterQuery = '';
    this.slashPos = -1;

    this.items = [
      { id: 'h1', title: 'Başlık 1 (H1)', desc: 'Büyük bölüm başlığı', icon: 'heading-1', insert: '# ' },
      { id: 'h2', title: 'Başlık 2 (H2)', desc: 'Orta alt başlık', icon: 'heading-2', insert: '## ' },
      { id: 'h3', title: 'Başlık 3 (H3)', desc: 'Küçük alt başlık', icon: 'heading-3', insert: '### ' },
      { id: 'todo', title: 'Yapılacaklar Listesi', desc: 'İşaretlenebilir görev kutusu', icon: 'check-square', insert: '- [ ] ' },
      { id: 'bullet', title: 'Madde İmli Liste', desc: 'Noktalı liste', icon: 'list', insert: '- ' },
      { id: 'number', title: 'Numaralı Liste', desc: 'Sıralı liste', icon: 'list-ordered', insert: '1. ' },
      { id: 'callout-note', title: 'Bilgi Kutusu (Callout)', desc: 'Öne çıkan bilgi notu', icon: 'info', insert: '> [!NOTE]\n> ' },
      { id: 'callout-tip', title: 'İpucu Kutusu (Tip)', desc: 'Faydalı ipucu paneli', icon: 'lightbulb', insert: '> [!TIP]\n> ' },
      { id: 'callout-warn', title: 'Uyarı Kutusu (Warning)', desc: 'Kritik uyarı kutusu', icon: 'alert-triangle', insert: '> [!WARNING]\n> ' },
      { id: 'code', title: 'Kod Bloğu', desc: 'Sözdizimi vurgulamalı kod alanı', icon: 'code', insert: '```javascript\n\n```' },
      { id: 'table', title: 'Tablo Ekle', desc: '3x3 Markdown tablosu', icon: 'table', insert: '| Başlık 1 | Başlık 2 | Başlık 3 |\n| :--- | :--- | :--- |\n| Veri 1 | Veri 2 | Veri 3 |\n' },
      { id: 'math', title: 'Matematik Formülü (KaTeX)', desc: 'LaTeX matematik bloğu', icon: 'radical', insert: '$$\n\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$\n' },
      { id: 'mermaid', title: 'Mermaid Diyagramı', desc: 'Canlı akış ve süreç şeması', icon: 'git-merge', insert: '```mermaid\ngraph TD;\n    A[Başlangıç] --> B{Karar};\n    B -->|Evet| C[İşlem 1];\n    B -->|Hayır| D[İşlem 2];\n```\n' },
      { id: 'quote', title: 'Alıntı', desc: 'Alıntı bloğu', icon: 'quote', insert: '> ' },
      { id: 'hr', title: 'Yatay Ayırıcı Çizgi', desc: 'Bölüm ayracı', icon: 'minus', insert: '\n---\n\n' },
      { id: 'date', title: 'Günün Tarihi', desc: 'Şu anki tarih ve saati ekle', icon: 'calendar', insert: () => `${new Date().toLocaleDateString('tr-TR')} ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} ` }
    ];

    this.init();
  }

  init() {
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'slash-menu-popup hidden';
    document.body.appendChild(this.menuEl);

    this.editor.addEventListener('input', (e) => this.handleInput(e));
    this.editor.addEventListener('keydown', (e) => this.handleKeyDown(e));
    document.addEventListener('click', (e) => {
      if (!this.menuEl.contains(e.target) && e.target !== this.editor) {
        this.close();
      }
    });
  }

  handleInput(e) {
    const cursor = this.editor.selectionStart;
    const text = this.editor.value;
    const lineStart = text.lastIndexOf('\n', cursor - 1) + 1;
    const currentLine = text.substring(lineStart, cursor);

    const slashIndex = currentLine.lastIndexOf('/');
    if (slashIndex !== -1 && (slashIndex === 0 || currentLine[slashIndex - 1] === ' ')) {
      this.slashPos = lineStart + slashIndex;
      this.filterQuery = currentLine.substring(slashIndex + 1).toLowerCase();
      this.open();
    } else {
      this.close();
    }
  }

  handleKeyDown(e) {
    if (!this.isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex + 1) % this.getFilteredItems().length;
      this.renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const count = this.getFilteredItems().length;
      this.selectedIndex = (this.selectedIndex - 1 + count) % count;
      this.renderList();
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const items = this.getFilteredItems();
      if (items[this.selectedIndex]) {
        this.selectItem(items[this.selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    }
  }

  getFilteredItems() {
    if (!this.filterQuery) return this.items;
    return this.items.filter(item => 
      item.title.toLowerCase().includes(this.filterQuery) || 
      item.desc.toLowerCase().includes(this.filterQuery) ||
      item.id.includes(this.filterQuery)
    );
  }

  open() {
    this.isOpen = true;
    this.selectedIndex = 0;
    this.positionMenu();
    this.renderList();
    this.menuEl.classList.remove('hidden');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.menuEl.classList.add('hidden');
  }

  positionMenu() {
    const rect = this.editor.getBoundingClientRect();
    // Position floating above or beside the cursor
    this.menuEl.style.left = `${Math.min(rect.left + 40, window.innerWidth - 320)}px`;
    this.menuEl.style.top = `${Math.min(rect.top + 80, window.innerHeight - 340)}px`;
  }

  renderList() {
    const items = this.getFilteredItems();
    if (items.length === 0) {
      this.menuEl.innerHTML = `<div class="slash-empty">Eşleşen komut bulunamadı</div>`;
      return;
    }

    this.menuEl.innerHTML = `
      <div class="slash-header">
        <span>⚡ HIZLI EKLE</span>
        <span class="slash-hint">↑↓ gezin, Enter seç</span>
      </div>
      <div class="slash-items">
        ${items.map((item, idx) => `
          <div class="slash-item ${idx === this.selectedIndex ? 'selected' : ''}" data-index="${idx}">
            <div class="slash-item-icon"><i data-lucide="${item.icon}"></i></div>
            <div class="slash-item-info">
              <div class="slash-item-title">${item.title}</div>
              <div class="slash-item-desc">${item.desc}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    this.menuEl.querySelectorAll('.slash-item').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.index, 10);
        this.selectItem(items[idx]);
      });
      el.addEventListener('mouseenter', () => {
        this.selectedIndex = parseInt(el.dataset.index, 10);
        this.updateSelection();
      });
    });

    if (window.lucide) window.lucide.createIcons();
  }

  updateSelection() {
    this.menuEl.querySelectorAll('.slash-item').forEach((el, idx) => {
      el.classList.toggle('selected', idx === this.selectedIndex);
    });
  }

  selectItem(item) {
    const insertText = typeof item.insert === 'function' ? item.insert() : item.insert;
    const text = this.editor.value;
    const cursor = this.editor.selectionStart;

    const before = text.substring(0, this.slashPos);
    const after = text.substring(cursor);

    this.editor.value = before + insertText + after;
    const newCursor = before.length + insertText.length;
    this.editor.selectionStart = newCursor;
    this.editor.selectionEnd = newCursor;
    this.editor.focus();

    this.close();
    if (this.onInsert) this.onInsert();
  }
}

window.SlashMenu = SlashMenu;
