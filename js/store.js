/*
  ============================================================================
  DATA LAYER
  ============================================================================
  Both pages use only `window.TournamentStore`. They never read or write
  localStorage or Firestore directly.

  This file holds:
    1. LocalStorageTeamStore  - per-browser storage (fallback only).
    2. FirestoreTeamStore     - shared online storage (default).
    3. StoreHub               - picks one adapter and exposes one small API.

  API (async unless noted):
    listTournaments()
    list()
    get(id)
    create(input)
    updateStatus(id, status)
    remove(id)
    subscribe(callback)   // returns an unsubscribe function

  Team fields (same as before):
    id, teamName, tournamentId, tournamentName, captainName, captainPhone,
    players: [{ id, name, phone }], status, createdAt, updatedAt
  Status values: "pending", "approved", "rejected".

  Firestore layout: collection "teams", one document per team.
  The document id is the team id; the "id" field is not stored.
  ============================================================================
*/
(function () {
  'use strict';

  const { cleanText, normalizePhone } = window.BDTools;

  const STORAGE_KEY = 'tuhin_tournament_teams_v1';
  const CHANGE_EVENT = 'tournament:teams-changed';
  const STATUS_EVENT = 'tournament:store-status';
  const VALID_STATUSES = ['pending', 'approved', 'rejected'];

  // Sample tournaments. Edit this list to add or rename tournaments.
  const TOURNAMENTS = Object.freeze([
    { id: 'inter-moholla-football-2026', name: 'আন্তঃমহল্লা ফুটবল কাপ ২০২৬' },
    { id: 'city-cricket-league-2026', name: 'শহর ক্রিকেট লিগ ২০২৬' },
    { id: 'youth-volleyball-2026', name: 'যুব ভলিবল চ্যাম্পিয়নশিপ ২০২৬' },
  ]);

  // Notice text lives in js/i18n.js so it follows the chosen language.
  const NOTICE_OFFLINE = 'notice.offline';
  const NOTICE_SYNC_ERROR = 'notice.syncError';

  let currentNoticeKey = '';

  function T(key) {
    if (window.I18N && typeof window.I18N.t === 'function') return window.I18N.t(key);
    return key;
  }

  function newId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return 'team-' + window.crypto.randomUUID();
    }
    return 'team-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function sortNewestFirst(teams) {
    return teams.slice().sort((a, b) => {
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }

  function buildTeam(input) {
    const tournament = TOURNAMENTS.find((item) => item.id === input.tournamentId);
    const now = new Date().toISOString();
    return {
      teamName: cleanText(input.teamName),
      tournamentId: input.tournamentId,
      tournamentName: tournament ? tournament.name : cleanText(input.tournamentName),
      captainName: cleanText(input.captainName),
      captainPhone: normalizePhone(input.captainPhone),
      players: (Array.isArray(input.players) ? input.players : []).map((player) => ({
        id: newId(),
        name: cleanText(player.name),
        phone: normalizePhone(player.phone),
      })),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
  }

  /* ==========================================================================
     1. Per-browser storage (fallback when Firestore cannot be reached).
     ========================================================================== */

  class LocalStorageTeamStore {
    constructor(storageKey, storage) {
      this.storageKey = storageKey || STORAGE_KEY;
      this.storage = storage || window.localStorage;
    }

    _read() {
      try {
        const raw = this.storage.getItem(this.storageKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed)
          ? parsed.filter((team) => team && typeof team.id === 'string')
          : [];
      } catch (error) {
        console.error('সংরক্ষিত দলের তথ্য পড়া যায়নি।', error);
        return [];
      }
    }

    _write(teams) {
      this.storage.setItem(this.storageKey, JSON.stringify(teams));
      this._emitChange();
    }

    _emitChange() {
      window.dispatchEvent(
        new CustomEvent(CHANGE_EVENT, { detail: { storageKey: this.storageKey } })
      );
    }

    async listTournaments() {
      return TOURNAMENTS.map((tournament) => ({ ...tournament }));
    }

    async list() {
      return sortNewestFirst(this._read());
    }

    async get(id) {
      const team = this._read().find((item) => item.id === id);
      return team ? clone(team) : null;
    }

    async create(input) {
      const team = { id: newId(), ...buildTeam(input) };
      const teams = this._read();
      teams.push(team);
      this._write(teams);
      return clone(team);
    }

    async updateStatus(id, status) {
      if (VALID_STATUSES.indexOf(status) === -1) {
        throw new Error(T('error.invalidStatus'));
      }
      const teams = this._read();
      const team = teams.find((item) => item.id === id);
      if (!team) throw new Error(T('error.teamNotFound'));

      team.status = status;
      team.updatedAt = new Date().toISOString();
      this._write(teams);
      return clone(team);
    }

    async remove(id) {
      const teams = this._read();
      const remaining = teams.filter((item) => item.id !== id);
      if (remaining.length === teams.length) throw new Error(T('error.teamNotFound'));
      this._write(remaining);
      return true;
    }

    // Calls `callback` when this tab or another tab changes the stored teams.
    subscribe(callback) {
      if (typeof callback !== 'function') return function () {};

      const onChange = (event) => {
        if (event.type === 'storage' && event.key !== null && event.key !== this.storageKey) {
          return;
        }
        callback();
      };

      window.addEventListener(CHANGE_EVENT, onChange);
      window.addEventListener('storage', onChange);

      return function unsubscribe() {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener('storage', onChange);
      };
    }
  }

  /* ==========================================================================
     2. Shared online storage: Cloud Firestore.
     `sdk` is the modular Firestore module imported from the gstatic CDN.
     ========================================================================== */

  class FirestoreTeamStore {
    constructor(sdk, db, collectionName, onSyncError) {
      this.sdk = sdk;
      this.db = db;
      this.collectionName = collectionName || 'teams';
      this.onSyncError = typeof onSyncError === 'function' ? onSyncError : function () {};
      this.cache = null;
    }

    _collection() {
      return this.sdk.collection(this.db, this.collectionName);
    }

    _document(id) {
      return this.sdk.doc(this.db, this.collectionName, id);
    }

    _toTeam(snapshot) {
      const data = snapshot.data() || {};
      const status = VALID_STATUSES.indexOf(data.status) === -1 ? 'pending' : data.status;
      const players = Array.isArray(data.players) ? data.players : [];

      return {
        id: snapshot.id,
        teamName: data.teamName || '',
        tournamentId: data.tournamentId || '',
        tournamentName: data.tournamentName || '',
        captainName: data.captainName || '',
        captainPhone: data.captainPhone || '',
        players: players.map((player) => ({
          id: (player && player.id) || '',
          name: (player && player.name) || '',
          phone: (player && player.phone) || '',
        })),
        status: status,
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || '',
      };
    }

    _query() {
      return this.sdk.query(this._collection(), this.sdk.orderBy('createdAt', 'desc'));
    }

    async listTournaments() {
      return TOURNAMENTS.map((tournament) => ({ ...tournament }));
    }

    async list() {
      if (this.cache) return clone(this.cache);
      const snapshot = await this.sdk.getDocs(this._query());
      const teams = sortNewestFirst(snapshot.docs.map((doc) => this._toTeam(doc)));
      this.cache = teams;
      return clone(teams);
    }

    async get(id) {
      const snapshot = await this.sdk.getDoc(this._document(id));
      return snapshot.exists() ? this._toTeam(snapshot) : null;
    }

    async create(input) {
      const team = buildTeam(input);
      const ref = await this.sdk.addDoc(this._collection(), team);
      return { id: ref.id, ...team };
    }

    async updateStatus(id, status) {
      if (VALID_STATUSES.indexOf(status) === -1) {
        throw new Error(T('error.invalidStatus'));
      }
      const updatedAt = new Date().toISOString();
      await this.sdk.updateDoc(this._document(id), { status: status, updatedAt: updatedAt });
      return { id: id, status: status, updatedAt: updatedAt };
    }

    async remove(id) {
      await this.sdk.deleteDoc(this._document(id));
      return true;
    }

    // Live updates for every open page. Returns an unsubscribe function.
    subscribe(callback) {
      if (typeof callback !== 'function') return function () {};

      const onSyncError = this.onSyncError;
      const toTeam = this._toTeam.bind(this);

      return this.sdk.onSnapshot(
        this._query(),
        (snapshot) => {
          if (snapshot.metadata && snapshot.metadata.hasPendingWrites && this.cache) {
            return;
          }
          this.cache = sortNewestFirst(snapshot.docs.map((doc) => toTeam(doc)));
          callback();
        },
        (error) => {
          console.error('অনলাইনের তালিকা হালনাগাদ করা যায়নি।', error);
          onSyncError(error);
        }
      );
    }
  }

  /* ==========================================================================
     3. Hub: chooses Firestore, or falls back to this browser only.
     ========================================================================== */

  // A slow connection must not freeze the page. After this many milliseconds an
  // online operation gives up and the user sees a message.
  const READ_TIMEOUT_MS = 45000;
  const WRITE_TIMEOUT_MS = 25000;

  function withTimeout(promise, ms, message) {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error(message)), ms);
      promise.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  // `key` is an i18n key, for example 'notice.offline'. An empty value hides it.
  function showNotice(key) {
    currentNoticeKey = key || '';

    const notice = document.getElementById('storeNotice');
    if (!notice) return;

    if (!currentNoticeKey) {
      notice.hidden = true;
      notice.textContent = '';
      return;
    }

    notice.textContent = T(currentNoticeKey);
    notice.hidden = false;
  }

  // Called after a language change so the notice uses the new language.
  function refreshNotice() {
    if (currentNoticeKey) showNotice(currentNoticeKey);
  }

  class StoreHub {
    constructor() {
      this.mode = 'connecting';
      this.adapter = null;
      this.ready = this._boot();
      // Nothing should reject the shared promise.
      this.ready.catch(function () {});
    }

    async _boot() {
      const settings = window.FIREBASE_SETTINGS || {};
      const config = window.FIREBASE_CONFIG;

      try {
        if (!config || !config.projectId) {
          throw new Error('Firebase কনফিগ পাওয়া যায়নি। / Firebase config not found.');
        }

        const version = settings.sdkVersion || '10.14.1';
        const base = 'https://www.gstatic.com/firebasejs/' + version + '/';

        const [appModule, firestoreModule] = await Promise.all([
          import(base + 'firebase-app.js'),
          import(base + 'firebase-firestore.js'),
        ]);

        const app = appModule.initializeApp(config);
        const db = firestoreModule.initializeFirestore(app, {
          // Helps on mobile networks and strict proxies.
          experimentalAutoDetectLongPolling: true,
        });

        const adapter = new FirestoreTeamStore(
          firestoreModule,
          db,
          settings.collectionName || 'teams',
          () => showNotice(NOTICE_SYNC_ERROR)
        );

        if (window.I18N && typeof window.I18N.onChange === 'function') {
          window.I18N.onChange(refreshNotice);
        }

        // The SDK loads now; the first real read or write shows whether the
        // database exists and whether the rules allow it.
        this.adapter = adapter;
        this.mode = 'firestore';
        this._emitStatus();
        return adapter;
      } catch (error) {
        console.error('অনলাইন ডাটাবেসে সংযোগ করা যায়নি। / Could not reach the online database.', error);
        this._fallbackToLocal();
        this._emitStatus(error);
        return this.adapter;
      }
    }

    // Keep the page usable when the online database cannot be reached.
    _fallbackToLocal() {
      if (this.mode === 'local' && this.adapter) return this.adapter;
      this.adapter = new LocalStorageTeamStore(STORAGE_KEY, window.localStorage);
      this.mode = 'local';
      showNotice(NOTICE_OFFLINE);
      return this.adapter;
    }

    _emitStatus(error) {
      window.dispatchEvent(
        new CustomEvent(STATUS_EVENT, {
          detail: { mode: this.mode, error: error || null },
        })
      );
    }

    async _get() {
      if (this.adapter) return this.adapter;
      return this.ready;
    }

    // The tournament list is fixed in this file. It never waits for the network.
    async listTournaments() {
      return TOURNAMENTS.map((tournament) => ({ ...tournament }));
    }

    showNotice(key) {
      showNotice(key);
    }

    refreshNotice() {
      refreshNotice();
    }

    async list() {
      const adapter = await this._get();

      try {
        return await withTimeout(
          adapter.list(),
          READ_TIMEOUT_MS,
          'অনলাইনের তালিকা আনার সময় শেষ হয়েছে। / The online list took too long.'
        );
      } catch (error) {
        if (this.mode !== 'firestore') throw error;
        console.error('অনলাইনের দলের তালিকা পাওয়া যায়নি, এই ব্রাউজারের তথ্য দেখানো হচ্ছে।', error);
        return this._fallbackToLocal().list();
      }
    }

    async get(id) {
      return (await this._get()).get(id);
    }

    async create(input) {
      const adapter = await this._get();
      return withTimeout(
        adapter.create(input),
        WRITE_TIMEOUT_MS,
        'জমা দেওয়ার সময় শেষ হয়েছে। / The submission took too long.'
      );
    }

    async updateStatus(id, status) {
      const adapter = await this._get();
      return withTimeout(
        adapter.updateStatus(id, status),
        WRITE_TIMEOUT_MS,
        'স্ট্যাটাস বদলানোর সময় শেষ হয়েছে। / The status change took too long.'
      );
    }

    async remove(id) {
      const adapter = await this._get();
      return withTimeout(
        adapter.remove(id),
        WRITE_TIMEOUT_MS,
        'মুছে ফেলার সময় শেষ হয়েছে। / The delete took too long.'
      );
    }

    subscribe(callback) {
      if (typeof callback !== 'function') return function () {};

      let disposed = false;
      let unsubscribe = null;

      this._get().then((adapter) => {
        if (disposed) return;
        unsubscribe = adapter.subscribe(callback);
      });

      return function stop() {
        disposed = true;
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    }
  }

  window.TournamentStore = new StoreHub();
  window.LocalStorageTeamStore = LocalStorageTeamStore;
  window.FirestoreTeamStore = FirestoreTeamStore;
})();
