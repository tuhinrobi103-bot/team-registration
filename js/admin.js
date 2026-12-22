/*
  Admin page logic: login, team table, approve/reject, player list dialog and
  delete confirmation. All team data goes through `window.TournamentStore`.
*/
(function () {
  'use strict';

  const { toBn, formatPhone, escapeHtml, statusBadge } = window.BDTools;
  const store = window.TournamentStore;
  const config = window.ADMIN_CONFIG || { username: '', password: '' };
  const AUTH_KEY = 'tuhin_admin_session';

  const loginView = document.getElementById('loginView');
  const dashboardView = document.getElementById('dashboardView');
  if (!loginView || !dashboardView) return;

  const loginTitle = document.getElementById('loginTitle');
  const dashboardTitle = document.getElementById('dashboardTitle');

  const loginForm = document.getElementById('loginForm');
  const usernameInput = document.getElementById('adminUsername');
  const passwordInput = document.getElementById('adminPassword');
  const togglePasswordBtn = document.getElementById('togglePasswordBtn');
  const loginError = document.getElementById('loginError');
  const loginErrorText = document.getElementById('loginErrorText');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  const statTotal = document.getElementById('statTotal');
  const statApproved = document.getElementById('statApproved');
  const statPending = document.getElementById('statPending');
  const adminTeamCount = document.getElementById('adminTeamCount');
  const adminLoading = document.getElementById('adminLoading');
  const adminEmpty = document.getElementById('adminEmpty');
  const adminTableWrap = document.getElementById('adminTableWrap');
  const adminTeamsBody = document.getElementById('adminTeamsBody');

  const playersDialog = document.getElementById('playersDialog');
  const playersDialogTitle = document.getElementById('playersDialogTitle');
  const playersDialogSub = document.getElementById('playersDialogSub');
  const playersDialogBody = document.getElementById('playersDialogBody');
  const deleteDialog = document.getElementById('deleteDialog');
  const deleteDialogText = document.getElementById('deleteDialogText');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');

  const dialogs = [playersDialog, deleteDialog];

  let teams = [];
  let pendingDeleteId = null;
  let actionBusy = false;
  let toastTimer = null;

  /* ---------- Session & toast ---------- */

  function isLoggedIn() {
    try {
      return window.sessionStorage.getItem(AUTH_KEY) === '1';
    } catch (error) {
      return false;
    }
  }

  function setLoggedIn(value) {
    try {
      if (value) {
        window.sessionStorage.setItem(AUTH_KEY, '1');
      } else {
        window.sessionStorage.removeItem(AUTH_KEY);
      }
    } catch (error) {
      console.warn('সেশনের তথ্য সংরক্ষণ করা যায়নি।', error);
    }
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    toast.hidden = true;
  }

  function showToast(message, variant) {
    const isError = variant === 'error';
    toast.classList.toggle('toast-error', isError);
    toastText.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, isError ? 4500 : 3500);
  }

  /* ---------- Login ---------- */

  function setLoginFieldError(input, message) {
    const errorId = input.getAttribute('aria-describedby');
    const errorEl = errorId ? document.getElementById(errorId) : null;

    if (errorEl) {
      errorEl.textContent = message || '';
      errorEl.hidden = !message;
    }

    input.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function showLoginError(message) {
    loginErrorText.textContent = message;
    loginError.hidden = false;
  }

  function hideLoginError() {
    loginError.hidden = true;
  }

  function clearLoginErrors() {
    hideLoginError();
    loginForm.querySelectorAll('.field-error').forEach((errorEl) => {
      errorEl.textContent = '';
      errorEl.hidden = true;
    });
    loginForm.querySelectorAll('.is-invalid').forEach((input) => {
      input.classList.remove('is-invalid');
      input.setAttribute('aria-invalid', 'false');
    });
  }

  function resetPasswordToggle() {
    passwordInput.type = 'password';
    togglePasswordBtn.textContent = 'দেখান';
    togglePasswordBtn.setAttribute('aria-label', 'পাসওয়ার্ড দেখান');
    togglePasswordBtn.setAttribute('aria-pressed', 'false');
  }

  function resetLoginForm() {
    loginForm.reset();
    clearLoginErrors();
    resetPasswordToggle();
  }

  togglePasswordBtn.addEventListener('click', () => {
    const showPassword = passwordInput.type === 'password';
    passwordInput.type = showPassword ? 'text' : 'password';
    togglePasswordBtn.textContent = showPassword ? 'লুকান' : 'দেখান';
    togglePasswordBtn.setAttribute('aria-label', showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান');
    togglePasswordBtn.setAttribute('aria-pressed', showPassword ? 'true' : 'false');
    passwordInput.focus();
  });

  loginForm.addEventListener('input', (event) => {
    const target = event.target;
    if (target && target.matches && target.matches('input')) {
      setLoginFieldError(target, '');
      hideLoginError();
    }
  });

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearLoginErrors();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    let firstInvalid = null;

    if (!username) {
      setLoginFieldError(usernameInput, 'ইউজারনেম দিন।');
      firstInvalid = usernameInput;
    }

    if (!password) {
      setLoginFieldError(passwordInput, 'পাসওয়ার্ড দিন।');
      firstInvalid = firstInvalid || passwordInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const credentialsReady = Boolean(config.username) && Boolean(config.password);
    const credentialsMatch = username === config.username && password === config.password;

    if (credentialsReady && credentialsMatch) {
      setLoggedIn(true);
      resetLoginForm();
      showDashboard(true);
      showToast('সফলভাবে লগইন করেছেন। স্বাগতম!', 'success');
      return;
    }

    clearLoginErrors();
    showLoginError('ইউজারনেম বা পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।');
    passwordInput.focus();
    passwordInput.select();
  });

  logoutBtn.addEventListener('click', () => {
    setLoggedIn(false);
    closeAllDialogs();
    hideToast();
    actionBusy = false;
    teams = [];
    adminTeamsBody.innerHTML = '';
    resetLoginForm();
    dashboardView.hidden = true;
    loginView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    loginTitle.focus({ preventScroll: true });
  });

  /* ---------- Views ---------- */

  function showDashboard(shouldFocusHeading) {
    loginView.hidden = true;
    dashboardView.hidden = false;
    loadTeams();
    if (shouldFocusHeading) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      dashboardTitle.focus({ preventScroll: true });
    }
  }

  /* ---------- Dashboard rendering ---------- */

  function getPlayers(team) {
    return Array.isArray(team.players) ? team.players : [];
  }

  function renderActions(team) {
    const safeId = escapeHtml(team.id);
    let buttons = '';

    buttons +=
      '<button type="button" class="btn btn-sm btn-ghost" data-action="view" data-id="' + safeId + '">খেলোয়াড় দেখুন</button>';

    if (team.status !== 'approved') {
      buttons +=
        '<button type="button" class="btn btn-sm btn-success" data-action="approve" data-id="' + safeId + '">অনুমোদন করুন</button>';
    }

    if (team.status !== 'rejected') {
      buttons +=
        '<button type="button" class="btn btn-sm btn-danger-soft" data-action="reject" data-id="' + safeId + '">প্রত্যাখ্যান করুন</button>';
    }

    buttons +=
      '<button type="button" class="btn btn-sm btn-danger-soft" data-action="delete" data-id="' + safeId + '">মুছুন</button>';

    return '<div class="actions-group">' + buttons + '</div>';
  }

  function renderRow(team) {
    const players = getPlayers(team);
    return (
      '<tr>' +
        '<td data-label="দলের নাম"><span class="team-name">' + escapeHtml(team.teamName) + '</span></td>' +
        '<td data-label="টুর্নামেন্ট">' + escapeHtml(team.tournamentName) + '</td>' +
        '<td data-label="অধিনায়ক">' + escapeHtml(team.captainName) + '</td>' +
        '<td data-label="ফোন"><span class="cell-phone">' + formatPhone(team.captainPhone) + '</span></td>' +
        '<td data-label="খেলোয়াড়">' + toBn(players.length) + ' জন</td>' +
        '<td data-label="স্ট্যাটাস">' + statusBadge(team.status) + '</td>' +
        '<td data-label="" class="cell-actions">' + renderActions(team) + '</td>' +
      '</tr>'
    );
  }

  function renderDashboard() {
    const total = teams.length;
    const approved = teams.filter((team) => team.status === 'approved').length;
    const pending = teams.filter((team) => team.status === 'pending').length;

    statTotal.textContent = toBn(total);
    statApproved.textContent = toBn(approved);
    statPending.textContent = toBn(pending);
    adminTeamCount.textContent = toBn(total);
    adminLoading.hidden = true;

    if (!total) {
      adminTeamsBody.innerHTML = '';
      adminTableWrap.hidden = true;
      adminEmpty.hidden = false;
      return;
    }

    adminEmpty.hidden = true;
    adminTableWrap.hidden = false;
    adminTeamsBody.innerHTML = teams.map(renderRow).join('');
  }

  async function loadTeams() {
    try {
      teams = await store.list();
    } catch (error) {
      console.error('দলের তথ্য লোড করা যায়নি।', error);
      teams = [];
      showToast('দলের তথ্য লোড করা যায়নি। পেজটি রিফ্রেশ করুন।', 'error');
    }

    if (dashboardView.hidden) return;
    renderDashboard();
  }

  /* ---------- Dialogs ---------- */

  function openDialog(dialog) {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.body.classList.add('modal-open');
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
      handleDialogClosed(dialog);
    }
  }

  function handleDialogClosed(dialog) {
    if (!document.querySelector('dialog[open]')) {
      document.body.classList.remove('modal-open');
    }
    if (dialog === deleteDialog) {
      pendingDeleteId = null;
      resetDeleteButton();
    }
  }

  function closeAllDialogs() {
    dialogs.forEach((dialog) => {
      if (dialog.open) closeDialog(dialog);
    });
    document.body.classList.remove('modal-open');
    pendingDeleteId = null;
    resetDeleteButton();
  }

  function resetDeleteButton() {
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = 'হ্যাঁ, মুছুন';
  }

  function openPlayersDialog(team) {
    const players = getPlayers(team);

    playersDialogTitle.textContent = team.teamName;
    playersDialogSub.textContent = team.tournamentName;

    const details =
      '<div class="detail-grid">' +
        '<div class="detail-item">' +
          '<span class="detail-label">অধিনায়ক</span>' +
          '<span class="detail-value">' + escapeHtml(team.captainName) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">ফোন নম্বর</span>' +
          '<span class="detail-value cell-phone">' + formatPhone(team.captainPhone) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">স্ট্যাটাস</span>' +
          '<span class="detail-value">' + statusBadge(team.status) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">মোট খেলোয়াড়</span>' +
          '<span class="detail-value">' + toBn(players.length) + ' জন</span>' +
        '</div>' +
      '</div>';

    const heading =
      '<div class="players-heading">' +
        '<h3>খেলোয়াড়ের তালিকা</h3>' +
        '<span class="count-pill">' + toBn(players.length) + ' জন খেলোয়াড়</span>' +
      '</div>';

    const list = players.length
      ? '<ol class="player-detail-list">' +
          players.map((player, index) => {
            return (
              '<li>' +
                '<span class="detail-index" aria-hidden="true">' + toBn(index + 1) + '</span>' +
                '<div class="player-detail-info">' +
                  '<span class="player-detail-name">' + escapeHtml(player.name) + '</span>' +
                  '<span class="player-detail-phone">ফোন: ' + formatPhone(player.phone) + '</span>' +
                '</div>' +
              '</li>'
            );
          }).join('') +
        '</ol>'
      : '<p class="detail-empty">এই দলে কোনো খেলোয়াড়ের তথ্য নেই।</p>';

    playersDialogBody.innerHTML = details + heading + list;

    const card = playersDialog.querySelector('.modal-card');
    if (card) card.scrollTop = 0;

    openDialog(playersDialog);
  }

  function openDeleteDialog(team) {
    pendingDeleteId = team.id;
    deleteDialogText.textContent =
      '«' + team.teamName + '» দলটি স্থায়ীভাবে মুছে যাবে। এর সঙ্গে খেলোয়াড়ের তথ্যও মুছে যাবে এবং এটি ফিরিয়ে আনা যাবে না।';
    resetDeleteButton();
    openDialog(deleteDialog);
  }

  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.getAttribute('data-close-dialog'));
      if (dialog) closeDialog(dialog);
    });
  });

  dialogs.forEach((dialog) => {
    let pointerDownOnBackdrop = false;

    dialog.addEventListener('pointerdown', (event) => {
      pointerDownOnBackdrop = event.target === dialog;
    });

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && pointerDownOnBackdrop) {
        closeDialog(dialog);
      }
      pointerDownOnBackdrop = false;
    });

    dialog.addEventListener('close', () => {
      handleDialogClosed(dialog);
    });
  });

  /* ---------- Admin actions ---------- */

  async function handleTableClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || !adminTeamsBody.contains(button) || actionBusy) return;

    const team = teams.find((item) => item.id === button.getAttribute('data-id'));
    if (!team) return;

    const action = button.getAttribute('data-action');

    if (action === 'view') {
      openPlayersDialog(team);
      return;
    }

    if (action === 'delete') {
      openDeleteDialog(team);
      return;
    }

    if (action !== 'approve' && action !== 'reject') return;

    const nextStatus = action === 'approve' ? 'approved' : 'rejected';
    actionBusy = true;
    button.disabled = true;

    try {
      await store.updateStatus(team.id, nextStatus);
      await loadTeams();

      if (nextStatus === 'approved') {
        showToast('«' + team.teamName + '» দলটি অনুমোদন করা হয়েছে।', 'success');
      } else {
        showToast('«' + team.teamName + '» দলটি প্রত্যাখ্যান করা হয়েছে।', 'success');
      }
    } catch (error) {
      console.error('স্ট্যাটাস পরিবর্তন করা যায়নি।', error);
      showToast('স্ট্যাটাস পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।', 'error');
      await loadTeams();
    } finally {
      actionBusy = false;
    }
  }

  adminTeamsBody.addEventListener('click', handleTableClick);

  confirmDeleteBtn.addEventListener('click', async () => {
    if (!pendingDeleteId) return;

    const id = pendingDeleteId;
    const team = teams.find((item) => item.id === id);
    const deletedName = team ? team.teamName : '';

    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = 'মুছে ফেলা হচ্ছে…';

    try {
      await store.remove(id);
      if (deleteDialog.open) closeDialog(deleteDialog);
      pendingDeleteId = null;
      await loadTeams();
      showToast(
        deletedName ? '«' + deletedName + '» দলটি মুছে ফেলা হয়েছে।' : 'দলটি মুছে ফেলা হয়েছে।',
        'success'
      );
    } catch (error) {
      console.error('দল মোছা যায়নি।', error);
      if (deleteDialog.open) closeDialog(deleteDialog);
      showToast('দলটি মোছা যায়নি। আবার চেষ্টা করুন।', 'error');
      await loadTeams();
    } finally {
      resetDeleteButton();
    }
  });

  /* ---------- Start ---------- */

  // Keep both pages in sync when the data changes in this tab or another tab.
  store.subscribe(() => {
    if (isLoggedIn() && !dashboardView.hidden) {
      loadTeams();
    }
  });

  if (isLoggedIn()) {
    showDashboard(false);
  } else {
    loginView.hidden = false;
    dashboardView.hidden = true;
  }
})();
