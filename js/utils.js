/*
  Shared helpers for both pages: Bengali digits, phone cleanup, safe text output
  and status labels. No page-specific logic lives here.
*/
(function () {
  'use strict';

  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const BN_ZERO_CODE = '০'.charCodeAt(0);

  // Convert every Latin digit in a value to its Bengali digit.
  function toBn(value) {
    return String(value === null || value === undefined ? '' : value).replace(
      /\d/g,
      (digit) => BN_DIGITS[Number(digit)]
    );
  }

  // Convert Bengali digits typed by a user back to Latin digits.
  function normalizeDigits(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[০-৯]/g, (char) => {
      return String(char.charCodeAt(0) - BN_ZERO_CODE);
    });
  }

  // Accept "01712345678", "01712-345678", "+8801712345678" and Bengali digits.
  function normalizePhone(value) {
    let digits = normalizeDigits(value).replace(/\D/g, '');
    if (digits.length === 13 && digits.indexOf('880') === 0) {
      digits = '0' + digits.slice(3);
    }
    return digits;
  }

  // A valid Bangladeshi mobile number is 11 digits and starts with 013-019.
  function isValidPhone(value) {
    return /^01[3-9]\d{8}$/.test(normalizePhone(value));
  }

  // Show a stored phone number with the digits of the current language.
  function formatPhone(value) {
    const digits = normalizePhone(value);
    if (window.I18N && typeof window.I18N.num === 'function') return window.I18N.num(digits);
    return toBn(digits);
  }

  // Trim and collapse repeated spaces in names.
  function cleanText(value) {
    return String(value === null || value === undefined ? '' : value)
      .trim()
      .replace(/\s+/g, ' ');
  }

  // Escape user data before putting it inside an HTML template.
  function escapeHtml(value) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return String(value === null || value === undefined ? '' : value).replace(
      /[&<>"']/g,
      (char) => map[char]
    );
  }

  const STATUS_KEYS = Object.freeze({
    pending: 'status.pending',
    approved: 'status.approved',
    rejected: 'status.rejected',
  });

  // The label comes from js/i18n.js, so it follows the chosen language.
  function statusLabel(status) {
    if (window.I18N && typeof window.I18N.statusLabel === 'function') {
      return window.I18N.statusLabel(status);
    }
    return 'Unknown';
  }

  function statusBadge(status) {
    const key = Object.prototype.hasOwnProperty.call(STATUS_KEYS, status) ? status : 'unknown';
    return (
      '<span class="badge badge-' +
      key +
      '"><span class="badge-dot" aria-hidden="true"></span>' +
      statusLabel(status) +
      '</span>'
    );
  }

  window.BDTools = Object.freeze({
    toBn: toBn,
    normalizeDigits: normalizeDigits,
    normalizePhone: normalizePhone,
    isValidPhone: isValidPhone,
    formatPhone: formatPhone,
    cleanText: cleanText,
    escapeHtml: escapeHtml,
    statusLabel: statusLabel,
    statusBadge: statusBadge,
    STATUS_KEYS: STATUS_KEYS,
  });
})();
