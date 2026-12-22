/*
  Registration page logic. All data access goes through `window.TournamentStore`
  so the storage backend can be replaced without editing this file.
*/
(function () {
  'use strict';

  const { toBn, normalizePhone, isValidPhone, cleanText, escapeHtml, statusBadge } = window.BDTools;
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

  function setFieldError(input, message) {
    const errorId = input.getAttribute('aria-describedby');
    const errorEl = errorId ? document.getElementById(errorId) : null;

    if (errorEl) {
      errorEl.textContent = message || '';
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

  function showFormAlert(message) {
    formAlertText.textContent = message;
    formAlert.hidden = false;
  }

  function hideFormAlert() {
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

  function showSuccess(team) {
    successText.textContent =
      '«' + team.teamName + '» দলটি «' + team.tournamentName +
      '» টুর্নামেন্টে যুক্ত হয়েছে। অনুমোদনের পর দলটি নিশ্চিত হবে।';
    successBanner.hidden = false;
    scrollToElement(successBanner, 'center');
    successBanner.focus({ preventScroll: true });
  }

  function hideSuccess() {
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
          'সরান' +
        '</button>' +
      '</div>' +
      '<div class="player-fields">' +
        '<div class="field">' +
          '<label for="player-name-' + key + '">নাম <span class="req" aria-hidden="true">*</span><span class="sr-only"> (আবশ্যক)</span></label>' +
          '<input type="text" id="player-name-' + key + '" data-player-name maxlength="60" placeholder="খেলোয়াড়ের পূর্ণ নাম" autocomplete="off" required aria-describedby="player-name-' + key + '-error">' +
          '<p class="field-error" id="player-name-' + key + '-error" hidden></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="player-phone-' + key + '">ফোন নম্বর <span class="req" aria-hidden="true">*</span><span class="sr-only"> (আবশ্যক)</span></label>' +
          '<input type="tel" id="player-phone-' + key + '" data-player-phone maxlength="20" inputmode="tel" placeholder="০১৭১২৩৪৫৬৭৮" autocomplete="off" required aria-describedby="player-phone-' + key + '-error">' +
          '<p class="field-error" id="player-phone-' + key + '-error" hidden></p>' +
        '</div>' +
      '</div>';

    row.querySelector('[data-player-name]').value = (values && values.name) || '';
    row.querySelector('[data-player-phone]').value = (values && values.phone) || '';
    playersList.appendChild(row);
    syncPlayerRows();
    return row;
  }

  function syncPlayerRows() {
    const rows = Array.prototype.slice.call(playersList.querySelectorAll('[data-player-row]'));
    const atMinimum = rows.length <= MIN_PLAYER_ROWS;

    rows.forEach((row, index) => {
      const numberBn = toBn(index + 1);
      const label = row.querySelector('[data-player-label]');
      const removeBtn = row.querySelector('[data-remove-player]');
      const nameInput = row.querySelector('[data-player-name]');

      label.textContent = 'খেলোয়াড় ' + numberBn;
      row.setAttribute('aria-labelledby', label.id);
      removeBtn.hidden = atMinimum;
      removeBtn.setAttribute('aria-label', 'খেলোয়াড় ' + numberBn + '-কে তালিকা থেকে সরান');

      // Keep each "সরান" button clearly tied to its own row.
      if (nameInput) removeBtn.title = 'খেলোয়াড় ' + numberBn + '-কে সরান';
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
    const flagError = (input, message) => {
      setFieldError(input, message);
      invalidInputs.push(input);
    };

    const teamName = cleanText(teamNameInput.value);
    const captainName = cleanText(captainNameInput.value);
    const captainPhone = normalizePhone(captainPhoneInput.value);
    const tournamentId = tournamentSelect.value;
    const tournament = tournaments.find((item) => item.id === tournamentId);

    if (!teamName) flagError(teamNameInput, 'দলের নাম দিন।');
    if (!captainName) flagError(captainNameInput, 'অধিনায়কের নাম দিন।');

    if (!captainPhoneInput.value.trim()) {
      flagError(captainPhoneInput, 'অধিনায়কের ফোন নম্বর দিন।');
    } else if (!isValidPhone(captainPhoneInput.value)) {
      flagError(
        captainPhoneInput,
        'অধিনায়কের সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: ০১৭১২৩৪৫৬৭৮)।'
      );
    }

    if (!tournamentId || !tournament) {
      flagError(tournamentSelect, 'টুর্নামেন্ট নির্বাচন করুন।');
    }

    const playerRows = getPlayerRows();

    if (playerRows.length < MIN_PLAYER_ROWS) {
      playersError.textContent = 'অন্তত ২ জন খেলোয়াড়ের নাম ও ফোন নম্বর দিন।';
      playersError.hidden = false;
      if (!invalidInputs.length) invalidInputs.push(addPlayerBtn);
    }

    playerRows.forEach((player, index) => {
      const numberBn = toBn(index + 1);

      if (!player.name) {
        flagError(player.nameInput, 'খেলোয়াড় ' + numberBn + '-এর নাম দিন।');
      }

      if (!player.phoneText) {
        flagError(player.phoneInput, 'খেলোয়াড় ' + numberBn + '-এর ফোন নম্বর দিন।');
      } else if (!isValidPhone(player.phoneInput.value)) {
        flagError(player.phoneInput, 'খেলোয়াড় ' + numberBn + '-এর সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।');
      }
    });

    if (invalidInputs.length > 0) {
      showFormAlert(
        'ফর্মে ' + toBn(invalidInputs.length) + 'টি তথ্য ঠিক করা দরকার। চিহ্নিত ঘরগুলো আবার দেখুন।'
      );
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
    submitBtnLabel.textContent = submitting ? 'জমা দেওয়া হচ্ছে…' : 'রেজিস্ট্রেশন জমা দিন';
  }

  /* ---------- Registered teams list ---------- */

  function renderTeams(teams) {
    publicLoading.hidden = true;
    publicTeamCount.textContent = toBn(teams.length);

    if (!teams.length) {
      publicTeamsBody.innerHTML = '';
      publicTableWrap.hidden = true;
      publicEmpty.hidden = false;
      return;
    }

    publicEmpty.hidden = true;
    publicTableWrap.hidden = false;

    publicTeamsBody.innerHTML = teams.map((team) => {
      const players = Array.isArray(team.players) ? team.players : [];
      return (
        '<tr>' +
          '<td data-label="দল"><span class="team-name">' + escapeHtml(team.teamName) + '</span></td>' +
          '<td data-label="টুর্নামেন্ট">' + escapeHtml(team.tournamentName) + '</td>' +
          '<td data-label="অধিনায়ক">' + escapeHtml(team.captainName) + '</td>' +
          '<td data-label="খেলোয়াড়">' + toBn(players.length) + ' জন</td>' +
          '<td data-label="স্ট্যাটাস">' + statusBadge(team.status) + '</td>' +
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
      console.error('দলের তালিকা লোড করা যায়নি।', error);
      if (typeof store.showNotice === 'function') {
        store.showNotice(
          'দলগুলোর অনলাইন তালিকা লোড করা যায়নি। ইন্টারনেট ঠিক হলে পেজটি রিফ্রেশ করুন।'
        );
      }
    }
  }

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
      console.error('দল সংরক্ষণ করা যায়নি।', error);
      setSubmitting(false);
      showFormAlert('দল সংরক্ষণ করা যায়নি। ইন্টারনেট ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।');
      scrollToElement(formAlert, 'center');
    }
  });

  /* ---------- Start ---------- */

  async function init() {
    try {
      tournaments = await store.listTournaments();
    } catch (error) {
      console.error('টুর্নামেন্টের তালিকা লোড করা যায়নি।', error);
      tournaments = [];
    }

    tournaments.forEach((tournament) => {
      const option = document.createElement('option');
      option.value = tournament.id;
      option.textContent = tournament.name;
      tournamentSelect.appendChild(option);
    });

    resetPlayerRows();
    await refreshTeams();
    store.subscribe(() => {
      refreshTeams();
    });
  }

  init();
})();
