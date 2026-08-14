/**
 * Me-Rkdown Client API Service
 * Encapsulates all REST calls to the ASP.NET Core backend.
 */
class ApiService {
  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    try {
      const response = await fetch(url, { ...options, headers });
      if (response.status === 204) return null;

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Request failed with status ${response.status}`);
      }
      return data;
    } catch (error) {
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  }

  // NOTE ENDPOINTS
  async getNotes(params = {}) {
    const query = new URLSearchParams();
    if (params.query) query.set('query', params.query);
    if (params.tag) query.set('tag', params.tag);
    if (params.folderId) query.set('folderId', params.folderId);
    if (params.onlyFavorites) query.set('onlyFavorites', 'true');

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request(`/notes${qs}`);
  }

  async getNoteById(id) {
    return this.request(`/notes/${id}`);
  }

  async createNote(dto) {
    return this.request('/notes', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async updateNote(id, dto) {
    return this.request(`/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  }

  async deleteNote(id) {
    return this.request(`/notes/${id}`, { method: 'DELETE' });
  }

  async toggleFavorite(id) {
    return this.request(`/notes/${id}/favorite`, { method: 'POST' });
  }

  async togglePin(id) {
    return this.request(`/notes/${id}/pin`, { method: 'POST' });
  }

  async moveNote(id, folderId) {
    return this.request(`/notes/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ folderId }),
    });
  }

  async renderMarkdown(markdown) {
    return this.request('/notes/render', {
      method: 'POST',
      body: JSON.stringify({ markdown }),
    });
  }

  async getTags() {
    return this.request('/notes/tags');
  }

  async getFavorites() {
    return this.request('/notes/favorites');
  }

  async getPinned() {
    return this.request('/notes/pinned');
  }

  // FOLDER ENDPOINTS
  async getFolders() {
    return this.request('/folders');
  }

  async getFolderTree() {
    return this.request('/folders/tree');
  }

  async createFolder(dto) {
    return this.request('/folders', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async updateFolder(id, dto) {
    return this.request(`/folders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  }

  async deleteFolder(id) {
    return this.request(`/folders/${id}`, { method: 'DELETE' });
  }

  // VAULT ENDPOINTS
  async getVaultStats() {
    return this.request('/vault/stats');
  }

  async syncVault(customVaultPath = null) {
    return this.request('/vault/sync', {
      method: 'POST',
      body: JSON.stringify({ customVaultPath }),
    });
  }

  async exportNote(noteId, targetDirectory = null) {
    return this.request(`/vault/export/${noteId}`, {
      method: 'POST',
      body: JSON.stringify({ targetDirectory }),
    });
  }

  async getOrCreateDailyNote(date = null) {
    return this.request('/notes/daily', {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
  }

  async getNoteHistory(noteId) {
    return this.request(`/notes/${noteId}/history`);
  }

  async restoreNoteHistory(noteId, snapshotId) {
    return this.request(`/notes/${noteId}/history/${snapshotId}/restore`, {
      method: 'POST'
    });
  }

  async getVaultGraph() {
    return this.request('/vault/graph');
  }

  async uploadAttachment(base64Data, fileName) {
    return this.request('/vault/attachments', {
      method: 'POST',
      body: JSON.stringify({ base64Data, fileName })
    });
  }

  downloadVaultZip() {
    window.location.href = `${this.baseUrl}/vault/export-zip`;
  }
}

window.api = new ApiService();
