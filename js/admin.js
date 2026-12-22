/*
  Admin page logic: login, team table, approve/reject, player list dialog and
  delete confirmation. All team data goes through `window.TournamentStore`;
  all visible text goes through `window.I18N`.
*/
(function () {
  'use strict';

  const { formatPhone, escapeHtml, statusBadge } = window.BDTools;
  const I18N = window.I18N;

  function t(key, vars) {
    return I18N.t(key, vars);
  }

  function num(value) {
    return I18N.num(value);
  }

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
  let toastKey = '';
  let toastVars = null;
  let toastVariant = 'success';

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
      console.warn('সেশনের তথ্য সংরক্ষণ করা যায়নি। / Could not save the session.', error);
    }
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastKey = '';
    toastVars = null;
    toast.hidden = true;
  }

  function showToast(key, variant, vars) {
    const isError = variant === 'error';
    toastKey = key;
    toastVars = vars || null;
    toastVariant = isError ? 'error' : 'success';
    toast.classList.toggle('toast-error', isError);
    toastText.textContent = t(key, toastVars);
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, isError ? 4500 : 3500);
  }

  /* ---------- Login ---------- */

  function setLoginFieldError(input, key) {
    const message = key ? t(key) : '';
    const errorId = input.getAttribute('aria-describedby');
    const errorEl = errorId ? document.getElementById(errorId) : null;

    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = !message;
    }

    input.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function showLoginError() {
    loginErrorText.textContent = t('login.error');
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
    togglePasswordBtn.textContent = t('login.show');
    togglePasswordBtn.setAttribute('aria-label', t('login.showAria'));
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
    togglePasswordBtn.textContent = showPassword ? t('login.hide') : t('login.show');
    togglePasswordBtn.setAttribute('aria-label', showPassword ? t('login.hideAria') : t('login.showAria'));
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
      setLoginFieldError(usernameInput, 'login.emptyUsername');
      firstInvalid = usernameInput;
    }

    if (!password) {
      setLoginFieldError(passwordInput, 'login.emptyPassword');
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
      showToast('login.welcome', 'success');
      return;
    }

    clearLoginErrors();
    showLoginError();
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

  function tournamentText(team) {
    return I18N.tournamentName(team.tournamentId, team.tournamentName);
  }

  function renderActions(team) {
    const safeId = escapeHtml(team.id);
    let buttons = '';

    buttons +=
      '<button type="button" class="btn btn-sm btn-ghost" data-action="view" data-id="' + safeId + '">' + escapeHtml(t('action.view')) + '</button>';

    if (team.status !== 'approved') {
      buttons +=
        '<button type="button" class="btn btn-sm btn-success" data-action="approve" data-id="' + safeId + '">' + escapeHtml(t('action.approve')) + '</button>';
    }

    if (team.status !== 'rejected') {
      buttons +=
        '<button type="button" class="btn btn-sm btn-danger-soft" data-action="reject" data-id="' + safeId + '">' + escapeHtml(t('action.reject')) + '</button>';
    }

    buttons +=
      '<button type="button" class="btn btn-sm btn-danger-soft" data-action="delete" data-id="' + safeId + '">' + escapeHtml(t('action.delete')) + '</button>';

    return '<div class="actions-group">' + buttons + '</div>';
  }

  function renderRow(team) {
    const players = getPlayers(team);
    return (
      '<tr>' +
        '<td data-label="' + escapeHtml(t('table.playerName')) + '"><span class="team-name">' + escapeHtml(team.teamName) + '</span></td>' +
        '<td data-label="' + escapeHtml(t('table.tournament')) + '">' + escapeHtml(tournamentText(team)) + '</td>' +
        '<td data-label="' + escapeHtml(t('table.captain')) + '">' + escapeHtml(team.captainName) + '</td>' +
        '<td data-label="' + escapeHtml(t('table.phone')) + '"><span class="cell-phone">' + formatPhone(team.captainPhone) + '</span></td>' +
        '<td data-label="' + escapeHtml(t('table.players')) + '">' + t('teams.playersCell', { n: num(players.length) }) + '</td>' +
        '<td data-label="' + escapeHtml(t('table.status')) + '">' + statusBadge(team.status) + '</td>' +
        '<td data-label="" class="cell-actions">' + renderActions(team) + '</td>' +
      '</tr>'
    );
  }

  function renderDashboard() {
    const total = teams.length;
    const approved = teams.filter((team) => team.status === 'approved').length;
    const pending = teams.filter((team) => team.status === 'pending').length;

    statTotal.textContent = num(total);
    statApproved.textContent = num(approved);
    statPending.textContent = num(pending);
    adminTeamCount.textContent = num(total);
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
      console.error('দলের তথ্য লোড করা যায়নি। / Could not load team data.', error);
      teams = [];
      showToast('toast.loadFailed', 'error');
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
    confirmDeleteBtn.textContent = t('dialog.confirmDelete');
  }

  function openPlayersDialog(team) {
    const players = getPlayers(team);

    playersDialogTitle.textContent = team.teamName;
    playersDialogSub.textContent = tournamentText(team);

    const details =
      '<div class="detail-grid">' +
        '<div class="detail-item">' +
          '<span class="detail-label">' + escapeHtml(t('dialog.captain')) + '</span>' +
          '<span class="detail-value">' + escapeHtml(team.captainName) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">' + escapeHtml(t('dialog.phone')) + '</span>' +
          '<span class="detail-value cell-phone">' + formatPhone(team.captainPhone) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">' + escapeHtml(t('dialog.status')) + '</span>' +
          '<span class="detail-value">' + statusBadge(team.status) + '</span>' +
        '</div>' +
        '<div class="detail-item">' +
          '<span class="detail-label">' + escapeHtml(t('dialog.totalPlayers')) + '</span>' +
          '<span class="detail-value">' + t('teams.playersCell', { n: num(players.length) }) + '</span>' +
        '</div>' +
      '</div>';

    const heading =
      '<div class="players-heading">' +
        '<h3>' + escapeHtml(t('dialog.playersTitle')) + '</h3>' +
        '<span class="count-pill">' + t('dialog.playersCount', { n: num(players.length) }) + '</span>' +
      '</div>';

    const list = players.length
      ? '<ol class="player-detail-list">' +
          players.map((player, index) => {
            return (
              '<li>' +
                '<span class="detail-index" aria-hidden="true">' + num(index + 1) + '</span>' +
                '<div class="player-detail-info">' +
                  '<span class="player-detail-name">' + escapeHtml(player.name) + '</span>' +
                  '<span class="player-detail-phone">' + t('dialog.playerPhone', { phone: formatPhone(player.phone) }) + '</span>' +
                '</div>' +
              '</li>'
            );
          }).join('') +
        '</ol>'
      : '<p class="detail-empty">' + escapeHtml(t('dialog.noPlayers')) + '</p>';

    playersDialogBody.innerHTML = details + heading + list;

    const card = playersDialog.querySelector('.modal-card');
    if (card) card.scrollTop = 0;

    openDialog(playersDialog);
  }

  function openDeleteDialog(team) {
    pendingDeleteId = team.id;
    deleteDialogText.textContent = t('dialog.deleteText', { team: team.teamName });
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

      showToast(
        nextStatus === 'approved' ? 'toast.approved' : 'toast.rejected',
        'success',
        { team: team.teamName }
      );
    } catch (error) {
      console.error('স্ট্যাটাস পরিবর্তন করা যায়নি। / Could not change the status.', error);
      showToast('toast.statusFailed', 'error');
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
    confirmDeleteBtn.textContent = t('dialog.deleting');

    try {
      await store.remove(id);
      if (deleteDialog.open) closeDialog(deleteDialog);
      pendingDeleteId = null;
      await loadTeams();
      showToast(deletedName ? 'toast.deleted' : 'toast.deleteFailed', 'success', { team: deletedName });
    } catch (error) {
      console.error('দল মোছা যায়নি। / Could not delete the team.', error);
      if (deleteDialog.open) closeDialog(deleteDialog);
      showToast('toast.deleteFailed', 'error');
      await loadTeams();
    } finally {
      resetDeleteButton();
    }
  });

  /* ---------- Language ---------- */

  function refreshLanguage() {
    // The dialogs are built from the current text, so close them first.
    if (playersDialog.open) closeDialog(playersDialog);
    if (deleteDialog.open) closeDialog(deleteDialog);

    if (!loginError.hidden) loginErrorText.textContent = t('login.error');
    resetPasswordToggle();

    if (toastKey && !toast.hidden) {
      toastText.textContent = t(toastKey, toastVars);
      toast.classList.toggle('toast-error', toastVariant === 'error');
    }

    if (!confirmDeleteBtn.disabled) {
      confirmDeleteBtn.textContent = t('dialog.confirmDelete');
    }

    if (!dashboardView.hidden) renderDashboard();
  }

  I18N.onChange(refreshLanguage);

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
