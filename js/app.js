/*
  Registration page logic. All data access goes through `window.TournamentStore`
  and all visible text comes from `window.I18N`, so the page follows the chosen
  language without reloading.
*/
(function () {
  'use strict';

  const { normalizePhone, isValidPhone, cleanText, escapeHtml, statusBadge } = window.BDTools;
  const I18N = window.I18N;

  function t(key, vars) {
    return I18N.t(key, vars);
  }

  function num(value) {
    return I18N.num(value);
  }

  const store = window.TournamentStore;

  const form = document.getElementById('registrationForm');
  if (!form) return;

  const teamNameInput = document.getElementById('teamName');
  const captainNameInput = document.getElementById('captainName');
  const captainPhoneInput = document.getElementById('captainPhone');
  const tournamentSelect = document.getElementById('tournament');
  const playersList = document.getElementById('playersList');
  const playersError = document.getElementById('playersError');
  const addPlayerBtn = document.getElementById('addPlayerBtn');
  const submitBtn = document.getElementById('submitBtn');
  const submitBtnLabel = document.getElementById('submitBtnLabel');
  const resetBtn = document.getElementById('resetBtn');

  const formAlert = document.getElementById('formAlert');
  const formAlertText = document.getElementById('formAlertText');
  const successBanner = document.getElementById('successBanner');
  const successText = document.getElementById('successText');
  const closeSuccessBtn = document.getElementById('closeSuccessBtn');

  const publicTeamCount = document.getElementById('publicTeamCount');
  const publicLoading = document.getElementById('publicLoading');
  const publicEmpty = document.getElementById('publicEmpty');
  const publicTableWrap = document.getElementById('publicTableWrap');
  const publicTeamsBody = document.getElementById('publicTeamsBody');

  const MIN_PLAYER_ROWS = 2;
  let tournaments = [];
  let lastTeams = [];
  let lastAlertKey = '';
  let lastAlertVars = null;
  let lastSuccessTeam = null;
  let hasLoaded = false;
  let playerRowSequence = 0;
  let isSubmitting = false;
  let skipResetHandler = false;

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function scrollToElement(element, block) {
    if (!element) return;
    element.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: block || 'center',
    });
  }

  /* ---------- Inline errors ---------- */

  function setFieldError(input, key, vars) {
    const message = key ? t(key, vars) : '';
    const errorId = input.getAttribute('aria-describedby');
    const errorEl = errorId ? document.getElementById(errorId) : null;

    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = !message;
    }

    if (message) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.classList.remove('is-invalid');
      input.setAttribute('aria-invalid', 'false');
    }
  }

  function showFormAlert(key, vars) {
    lastAlertKey = key;
    lastAlertVars = vars || null;
    formAlertText.textContent = t(key, vars);
    formAlert.hidden = false;
  }

  function hideFormAlert() {
    lastAlertKey = '';
    lastAlertVars = null;
    formAlert.hidden = true;
  }

  function clearAllErrors() {
    hideFormAlert();
    playersError.hidden = true;
    playersError.textContent = '';

    form.querySelectorAll('.field-error').forEach((errorEl) => {
      errorEl.textContent = '';
      errorEl.hidden = true;
    });

    form.querySelectorAll('.is-invalid').forEach((input) => {
      input.classList.remove('is-invalid');
      input.setAttribute('aria-invalid', 'false');
    });
  }

  function showSuccess(team, options) {
    lastSuccessTeam = team;
    successText.textContent = t('form.successText', {
      team: team.teamName,
      tournament: I18N.tournamentName(team.tournamentId, team.tournamentName),
    });
    successBanner.hidden = false;

    if (!options || options.focus !== false) {
      scrollToElement(successBanner, 'center');
      successBanner.focus({ preventScroll: true });
    }
  }

  function hideSuccess() {
    lastSuccessTeam = null;
    successBanner.hidden = true;
  }

  /* ---------- Player rows ---------- */

  function createPlayerRow(values) {
    const key = ++playerRowSequence;
    const row = document.createElement('div');
    row.className = 'player-row';
    row.dataset.playerRow = '';
    row.setAttribute('role', 'group');

    row.innerHTML =
      '<div class="player-row-head">' +
        '<span class="player-number" id="player-label-' + key + '" data-player-label></span>' +
        '<button type="button" class="remove-player" data-remove-player>' +
          '<svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>' +
          '<span data-i18n="player.remove">Remove</span>' +
        '</button>' +
      '</div>' +
      '<div class="player-fields">' +
        '<div class="field">' +
          '<label for="player-name-' + key + '"><span data-i18n="player.name">Name</span> <span class="req" aria-hidden="true">*</span><span class="sr-only" data-i18n="form.required"> (required)</span></label>' +
          '<input type="text" id="player-name-' + key + '" data-player-name maxlength="60" placeholder="Full name of the player" data-i18n-placeholder="player.namePh" autocomplete="off" required aria-describedby="player-name-' + key + '-error">' +
          '<p class="field-error" id="player-name-' + key + '-error" hidden></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="player-phone-' + key + '"><span data-i18n="player.phone">Phone number</span> <span class="req" aria-hidden="true">*</span><span class="sr-only" data-i18n="form.required"> (required)</span></label>' +
          '<input type="tel" id="player-phone-' + key + '" data-player-phone maxlength="20" inputmode="tel" placeholder="01712345678" data-i18n-placeholder="form.phonePh" autocomplete="off" required aria-describedby="player-phone-' + key + '-error">' +
          '<p class="field-error" id="player-phone-' + key + '-error" hidden></p>' +
        '</div>' +
      '</div>';

    row.querySelector('[data-player-name]').value = (values && values.name) || '';
    row.querySelector('[data-player-phone]').value = (values && values.phone) || '';
    playersList.appendChild(row);
    I18N.apply(row);
    syncPlayerRows();
    return row;
  }

  function syncPlayerRows() {
    const rows = Array.prototype.slice.call(playersList.querySelectorAll('[data-player-row]'));
    const atMinimum = rows.length <= MIN_PLAYER_ROWS;

    rows.forEach((row, index) => {
      const numberText = num(index + 1);
      const label = row.querySelector('[data-player-label]');
      const removeBtn = row.querySelector('[data-remove-player]');
      const removeLabel = t('player.removeAria', { n: numberText });

      label.textContent = t('player.label', { n: numberText });
      row.setAttribute('aria-labelledby', label.id);
      removeBtn.hidden = atMinimum;
      removeBtn.setAttribute('aria-label', removeLabel);
      removeBtn.title = removeLabel;
    });
  }

  function resetPlayerRows() {
    playersList.innerHTML = '';
    for (let i = 0; i < MIN_PLAYER_ROWS; i += 1) {
      createPlayerRow();
    }
    syncPlayerRows();
  }

  function getPlayerRows() {
    return Array.prototype.slice.call(playersList.querySelectorAll('[data-player-row]')).map((row) => {
      const nameInput = row.querySelector('[data-player-name]');
      const phoneInput = row.querySelector('[data-player-phone]');
      return {
        row: row,
        nameInput: nameInput,
        phoneInput: phoneInput,
        name: cleanText(nameInput.value),
        phoneText: phoneInput.value.trim(),
        phone: normalizePhone(phoneInput.value),
      };
    });
  }

  /* ---------- Validation ---------- */

  function validateForm() {
    clearAllErrors();

    const invalidInputs = [];
    const flagError = (input, key, vars) => {
      setFieldError(input, key, vars);
      invalidInputs.push(input);
    };

    const teamName = cleanText(teamNameInput.value);
    const captainName = cleanText(captainNameInput.value);
    const captainPhone = normalizePhone(captainPhoneInput.value);
    const tournamentId = tournamentSelect.value;
    const tournament = tournaments.find((item) => item.id === tournamentId);

    if (!teamName) flagError(teamNameInput, 'error.teamName');
    if (!captainName) flagError(captainNameInput, 'error.captainName');

    if (!captainPhoneInput.value.trim()) {
      flagError(captainPhoneInput, 'error.captainPhoneRequired');
    } else if (!isValidPhone(captainPhoneInput.value)) {
      flagError(captainPhoneInput, 'error.captainPhoneInvalid');
    }

    if (!tournamentId || !tournament) {
      flagError(tournamentSelect, 'error.tournament');
    }

    const playerRows = getPlayerRows();

    if (playerRows.length < MIN_PLAYER_ROWS) {
      playersError.textContent = t('error.minPlayers');
      playersError.hidden = false;
      if (!invalidInputs.length) invalidInputs.push(addPlayerBtn);
    }

    playerRows.forEach((player, index) => {
      const numberText = num(index + 1);

      if (!player.name) {
        flagError(player.nameInput, 'error.playerName', { n: numberText });
      }

      if (!player.phoneText) {
        flagError(player.phoneInput, 'error.playerPhoneRequired', { n: numberText });
      } else if (!isValidPhone(player.phoneInput.value)) {
        flagError(player.phoneInput, 'error.playerPhoneInvalid', { n: numberText });
      }
    });

    if (invalidInputs.length > 0) {
      showFormAlert('error.formSummary', { n: num(invalidInputs.length) });
      const firstInvalid = invalidInputs[0];
      firstInvalid.focus({ preventScroll: true });
      scrollToElement(firstInvalid, 'center');
      return null;
    }

    return {
      teamName: teamName,
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      captainName: captainName,
      captainPhone: captainPhone,
      players: playerRows.map((player) => ({ name: player.name, phone: player.phone })),
    };
  }

  function setSubmitting(submitting) {
    isSubmitting = submitting;
    submitBtn.disabled = submitting;
    resetBtn.disabled = submitting;
    addPlayerBtn.disabled = submitting;
    submitBtnLabel.textContent = submitting ? t('form.submitting') : t('form.submit');
  }

  /* ---------- Registered teams list ---------- */

  function renderTeams(teams) {
    lastTeams = teams.slice();
    hasLoaded = true;
    publicLoading.hidden = true;
    publicTeamCount.textContent = num(teams.length);

    if (!teams.length) {
      publicTeamsBody.innerHTML = '';
      publicTableWrap.hidden = true;
      publicEmpty.hidden = false;
      return;
    }

    publicEmpty.hidden = true;
    publicTableWrap.hidden = false;

    const teamLabel = escapeHtml(t('table.team'));
    const tournamentLabel = escapeHtml(t('table.tournament'));
    const captainLabel = escapeHtml(t('table.captain'));
    const playersLabel = escapeHtml(t('table.players'));
    const statusLabel = escapeHtml(t('table.status'));

    publicTeamsBody.innerHTML = teams.map((team) => {
      const players = Array.isArray(team.players) ? team.players : [];
      return (
        '<tr>' +
          '<td data-label="' + teamLabel + '"><span class="team-name">' + escapeHtml(team.teamName) + '</span></td>' +
          '<td data-label="' + tournamentLabel + '">' + escapeHtml(I18N.tournamentName(team.tournamentId, team.tournamentName)) + '</td>' +
          '<td data-label="' + captainLabel + '">' + escapeHtml(team.captainName) + '</td>' +
          '<td data-label="' + playersLabel + '">' + t('teams.playersCell', { n: num(players.length) }) + '</td>' +
          '<td data-label="' + statusLabel + '">' + statusBadge(team.status) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refreshTeams() {
    try {
      const teams = await store.list();
      renderTeams(teams);
      // A later success clears a temporary sync warning.
      if (store.mode === 'firestore' && typeof store.showNotice === 'function') {
        store.showNotice('');
      }
    } catch (error) {
      console.error('দলের তালিকা লোড করা যায়নি। / Could not load the team list.', error);
      if (typeof store.showNotice === 'function') {
        store.showNotice('error.listFailed');
      }
    }
  }

  /* ---------- Language ---------- */

  function refreshLanguage() {
    I18N.apply();
    syncPlayerRows();
    if (hasLoaded) renderTeams(lastTeams);
    if (lastAlertKey && !formAlert.hidden) {
      formAlertText.textContent = t(lastAlertKey, lastAlertVars);
    }
    if (lastSuccessTeam && !successBanner.hidden) {
      showSuccess(lastSuccessTeam, { focus: false });
    }
    submitBtnLabel.textContent = isSubmitting ? t('form.submitting') : t('form.submit');
  }

  I18N.onChange(refreshLanguage);

  /* ---------- Events ---------- */

  addPlayerBtn.addEventListener('click', () => {
    clearAllErrors();
    hideSuccess();
    const row = createPlayerRow();
    const nameInput = row.querySelector('[data-player-name]');
    nameInput.focus();
    scrollToElement(row, 'nearest');
  });

  playersList.addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-player]');
    if (!removeBtn) return;

    const rows = playersList.querySelectorAll('[data-player-row]');
    if (rows.length <= MIN_PLAYER_ROWS) return;

    const row = removeBtn.closest('[data-player-row]');
    if (row) row.remove();

    clearAllErrors();
    hideSuccess();
    syncPlayerRows();
    addPlayerBtn.focus();
  });

  // Clear a field's error as soon as the user edits it.
  function handleFieldEdit(event) {
    const target = event.target;
    if (target && target.matches && target.matches('input, select')) {
      setFieldError(target, '');
      hideFormAlert();
      hideSuccess();
    }
  }

  form.addEventListener('input', handleFieldEdit);
  form.addEventListener('change', handleFieldEdit);

  closeSuccessBtn.addEventListener('click', () => {
    hideSuccess();
    teamNameInput.focus();
  });

  form.addEventListener('reset', () => {
    // The reset after a successful submit is handled in the submit handler.
    if (skipResetHandler) return;

    // Let the browser reset the native fields first, then rebuild the player rows.
    window.setTimeout(() => {
      resetPlayerRows();
      clearAllErrors();
      hideSuccess();
      teamNameInput.focus();
    }, 0);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    hideSuccess();

    const payload = validateForm();
    if (!payload) return;

    setSubmitting(true);

    try {
      const savedTeam = await store.create(payload);
      skipResetHandler = true;
      form.reset();
      skipResetHandler = false;
      resetPlayerRows();
      clearAllErrors();
      setSubmitting(false);
      showSuccess(savedTeam);
      await refreshTeams();
    } catch (error) {
      console.error('দল সংরক্ষণ করা যায়নি। / Could not save the team.', error);
      setSubmitting(false);
      showFormAlert('error.saveFailed');
      scrollToElement(formAlert, 'center');
    }
  });

  /* ---------- Start ---------- */

  async function init() {
    try {
      tournaments = await store.listTournaments();
    } catch (error) {
      console.error('টুর্নামেন্টের তালিকা লোড করা যায়নি। / Could not load the tournament list.', error);
      tournaments = [];
    }

    tournaments.forEach((tournament) => {
      const option = document.createElement('option');
      option.value = tournament.id;
      option.textContent = I18N.tournamentName(tournament.id, tournament.name);
      tournamentSelect.appendChild(option);
    });

    resetPlayerRows();
    await refreshTeams();
    store.subscribe(() => {
      refreshTeams();
    });
  }

  I18N.onChange(() => {
    tournaments.forEach((tournament) => {
      const option = tournamentSelect.querySelector('option[value="' + tournament.id + '"]');
      if (option) option.textContent = I18N.tournamentName(tournament.id, tournament.name);
    });
  });

  init();
})();
