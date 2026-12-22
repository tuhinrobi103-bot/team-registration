/*
  ============================================================================
  LANGUAGE LAYER (English default, Bangla on request)
  ============================================================================
  Every visible string lives in DICT below. English is the default. The
  visitor's choice is saved in localStorage under `tuhin_lang`.

  How pages use it:
    - Static text:  <span data-i18n="key">English text</span>
    - Placeholder:  <input data-i18n-placeholder="key">
    - Title/aria:   data-i18n-title="key"  data-i18n-aria-label="key"
    - Scripts:      window.I18N.t('key', { name: 'value' })

  The English text is also written directly in the HTML, so an English page
  shows even before this script runs.
  ============================================================================
*/
(function () {
  'use strict';

  const STORAGE_KEY = 'tuhin_lang';
  const DEFAULT_LANG = 'en';
  const SUPPORTED = ['en', 'bn'];

  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  const EN = {
    'brand.name': 'Tournament Hub',
    'brand.home': 'Tournament Hub — home page',
    'nav.label': 'Main menu',
    'nav.registration': 'Registration',
    'nav.admin': 'Admin',
    'lang.label': 'Language',
    'footer.line1': 'Tournament Hub — team registration and management',
    'footer.line2': 'All teams are saved online in one place',

    'public.title': 'Team Registration | Tournament Hub',
    'public.description': 'Register your team for the tournament. Fill in the team name, captain and player details in one simple form.',
    'public.eyebrow': 'Tournament registration',
    'public.h1': 'Team Registration',
    'public.lead': 'Fill in the form below to enter your team in the tournament. An admin will review the team after you submit it.',
    'public.pointsLabel': 'Why register',
    'public.point1': 'Submit from your phone',
    'public.point2': 'Your team appears in the list at once',
    'public.point3': 'Confirmed after approval',

    'form.title': 'Registration form',
    'form.requiredNote': 'Fields marked with a star (*) are required.',
    'form.tag': 'New team',
    'form.step1': '1',
    'form.step2': '2',
    'form.teamSection': 'Team details',
    'form.playersSection': 'Player list',
    'form.playersHint': 'Add the name and phone number of at least 2 players. Add more members if the team has them.',
    'form.teamName': 'Team name',
    'form.tournament': 'Tournament',
    'form.captainName': 'Captain name',
    'form.captainPhone': 'Captain phone number',
    'form.teamNamePh': 'e.g. Dhaka Tigers',
    'form.tournamentPh': 'Select a tournament',
    'form.captainNamePh': 'Full name of the captain',
    'form.phonePh': '01712345678',
    'form.required': ' (required)',
    'form.addPlayer': 'Add another player',
    'form.submit': 'Submit registration',
    'form.submitting': 'Submitting…',
    'form.reset': 'Clear form',
    'form.successTitle': 'Team registered successfully!',
    'form.successText': '«{team}» has joined «{tournament}». The team is confirmed after approval.',

    'player.label': 'Player {n}',
    'player.name': 'Name',
    'player.phone': 'Phone number',
    'player.namePh': 'Full name of the player',
    'player.remove': 'Remove',
    'player.removeAria': 'Remove player {n} from the list',

    'teams.title': 'Registered teams',
    'teams.subtitle': 'The newest team is shown first.',
    'teams.countLead': 'Total',
    'teams.countTail': ' teams',
    'teams.loading': 'Loading teams…',
    'teams.emptyTitle': 'No teams yet',
    'teams.emptyText': 'Be the first. Submit the form and your team will appear here.',
    'teams.playersCell': '{n} players',

    'tournament.inter-moholla-football-2026': 'Inter-Moholla Football Cup 2026',
    'tournament.city-cricket-league-2026': 'City Cricket League 2026',
    'tournament.youth-volleyball-2026': 'Youth Volleyball Championship 2026',

    'table.team': 'Team',
    'table.tournament': 'Tournament',
    'table.captain': 'Captain',
    'table.players': 'Players',
    'table.status': 'Status',
    'table.phone': 'Phone',
    'table.playerName': 'Team name',
    'table.actions': 'Actions',

    'status.pending': 'Pending',
    'status.approved': 'Approved',
    'status.rejected': 'Rejected',
    'status.unknown': 'Unknown',

    'error.teamName': 'Enter the team name.',
    'error.captainName': 'Enter the captain name.',
    'error.captainPhoneRequired': 'Enter the captain phone number.',
    'error.captainPhoneInvalid': 'Enter a correct 11-digit mobile number for the captain (e.g. 01712345678).',
    'error.tournament': 'Select a tournament.',
    'error.minPlayers': 'Add the name and phone number of at least 2 players.',
    'error.playerName': 'Enter the name of player {n}.',
    'error.playerPhoneRequired': 'Enter the phone number of player {n}.',
    'error.playerPhoneInvalid': 'Enter a correct 11-digit mobile number for player {n}.',
    'error.formSummary': '{n} fields need attention. Check the marked fields again.',
    'error.saveFailed': 'The team could not be saved. Check your internet connection and try again.',
    'error.listFailed': 'The online team list could not be loaded. Refresh the page when your internet is back.',
    'error.invalidStatus': 'Invalid status.',
    'error.teamNotFound': 'Team not found.',
    'notice.offline': 'Could not reach the online database. Teams are saved only in this browser now. Other phones and browsers will not see them. Refresh the page when your internet is back.',
    'notice.syncError': 'The online list could not be refreshed. Refresh the page when your internet is back.',

    'admin.title': 'Admin Panel | Tournament Hub',
    'admin.description': 'Open the registered teams, approve or reject them and manage their details.',
    'login.eyebrow': 'Authorised users only',
    'login.title': 'Admin login',
    'login.lead': 'Enter your username and password to approve teams and manage registrations.',
    'login.username': 'Username',
    'login.password': 'Password',
    'login.usernamePh': 'Enter your username',
    'login.passwordPh': 'Enter your password',
    'login.show': 'Show',
    'login.hide': 'Hide',
    'login.showAria': 'Show password',
    'login.hideAria': 'Hide password',
    'login.button': 'Log in',
    'login.emptyUsername': 'Enter the username.',
    'login.emptyPassword': 'Enter the password.',
    'login.error': 'The username or password is not correct. Try again.',
    'login.welcome': 'You are logged in. Welcome!',

    'dashboard.eyebrow': 'Management centre',
    'dashboard.title': 'Admin panel',
    'dashboard.lead': 'Approve teams, view player lists and manage registrations.',
    'dashboard.logout': 'Log out',
    'stats.total': 'Total teams',
    'stats.approved': 'Approved',
    'stats.pending': 'Pending',
    'admin.tableTitle': 'All registrations',
    'admin.tableSubtitle': 'Approve, reject or delete teams here.',
    'admin.loading': 'Loading teams…',
    'admin.emptyTitle': 'No teams yet',
    'admin.emptyText': 'A team appears here when someone submits the form. Then you can approve or reject it.',
    'admin.emptyLink': 'Go to the registration page',

    'action.view': 'View players',
    'action.approve': 'Approve',
    'action.reject': 'Reject',
    'action.delete': 'Delete',

    'dialog.detailsEyebrow': 'Team details',
    'dialog.defaultTeamName': 'Team name',
    'dialog.close': 'Close',
    'dialog.captain': 'Captain',
    'dialog.phone': 'Phone number',
    'dialog.status': 'Status',
    'dialog.totalPlayers': 'Total players',
    'dialog.playersTitle': 'Player list',
    'dialog.playersCount': '{n} players',
    'dialog.playerPhone': 'Phone: {phone}',
    'dialog.noPlayers': 'This team has no player details.',
    'dialog.deleteTitle': 'Delete this team?',
    'dialog.deleteText': '«{team}» will be deleted permanently. Its player details will be deleted too and cannot be restored.',
    'dialog.cancel': 'Cancel',
    'dialog.confirmDelete': 'Yes, delete',
    'dialog.deleting': 'Deleting…',

    'toast.loadFailed': 'Team data could not be loaded. Refresh the page.',
    'toast.approved': '«{team}» has been approved.',
    'toast.rejected': '«{team}» has been rejected.',
    'toast.statusFailed': 'The status could not be changed. Try again.',
    'toast.deleted': '«{team}» has been deleted.',
    'toast.deleteFailed': 'The team could not be deleted. Try again.',
  };

  const BN = {
    'brand.name': 'টুর্নামেন্ট হাব',
    'brand.home': 'টুর্নামেন্ট হাব — হোমপেজ',
    'nav.label': 'প্রধান মেনু',
    'nav.registration': 'রেজিস্ট্রেশন',
    'nav.admin': 'অ্যাডমিন',
    'lang.label': 'ভাষা',
    'footer.line1': 'টুর্নামেন্ট হাব — দল রেজিস্ট্রেশন ও ব্যবস্থাপনা',
    'footer.line2': 'সব দল এক জায়গায় অনলাইনে সংরক্ষিত থাকে',

    'public.title': 'টিম রেজিস্ট্রেশন | টুর্নামেন্ট হাব',
    'public.description': 'টুর্নামেন্টের জন্য দল রেজিস্ট্রেশন করুন। দলের নাম, অধিনায়ক ও খেলোয়াড়ের তথ্য দিয়ে সহজে ফর্ম জমা দিন।',
    'public.eyebrow': 'টুর্নামেন্ট রেজিস্ট্রেশন',
    'public.h1': 'টিম রেজিস্ট্রেশন',
    'public.lead': 'আপনার দলকে টুর্নামেন্টে নামাতে নিচের ফর্মটি পূরণ করুন। জমা দেওয়ার পর অ্যাডমিন দলটি অনুমোদন করবেন।',
    'public.pointsLabel': 'রেজিস্ট্রেশনের সুবিধা',
    'public.point1': 'মোবাইল থেকেই জমা দিন',
    'public.point2': 'জমা দিলেই তালিকায় যুক্ত',
    'public.point3': 'অনুমোদনের পর নিশ্চিত',

    'form.title': 'রেজিস্ট্রেশন ফর্ম',
    'form.requiredNote': 'তারকা (*) চিহ্নিত ঘরগুলো পূরণ করা বাধ্যতামূলক।',
    'form.tag': 'নতুন দল',
    'form.step1': '১',
    'form.step2': '২',
    'form.teamSection': 'দলের তথ্য',
    'form.playersSection': 'খেলোয়াড়ের তালিকা',
    'form.playersHint': 'অন্তত ২ জন খেলোয়াড়ের নাম ও ফোন নম্বর দিন। দলে আরও সদস্য থাকলে তাঁদেরও যোগ করুন।',
    'form.teamName': 'দলের নাম',
    'form.tournament': 'টুর্নামেন্ট',
    'form.captainName': 'অধিনায়কের নাম',
    'form.captainPhone': 'অধিনায়কের ফোন নম্বর',
    'form.teamNamePh': 'যেমন: ঢাকা টাইগার্স',
    'form.tournamentPh': 'টুর্নামেন্ট নির্বাচন করুন',
    'form.captainNamePh': 'অধিনায়কের পূর্ণ নাম',
    'form.phonePh': '০১৭১২৩৪৫৬৭৮',
    'form.required': ' (আবশ্যক)',
    'form.addPlayer': 'আরও খেলোয়াড় যোগ করুন',
    'form.submit': 'রেজিস্ট্রেশন জমা দিন',
    'form.submitting': 'জমা দেওয়া হচ্ছে…',
    'form.reset': 'ফর্ম মুছুন',
    'form.successTitle': 'দল সফলভাবে রেজিস্টার হয়েছে!',
    'form.successText': '«{team}» দলটি «{tournament}» টুর্নামেন্টে যুক্ত হয়েছে। অনুমোদনের পর দলটি নিশ্চিত হবে।',

    'player.label': 'খেলোয়াড় {n}',
    'player.name': 'নাম',
    'player.phone': 'ফোন নম্বর',
    'player.namePh': 'খেলোয়াড়ের পূর্ণ নাম',
    'player.remove': 'সরান',
    'player.removeAria': 'খেলোয়াড় {n}-কে তালিকা থেকে সরান',

    'teams.title': 'রেজিস্টার্ড দল',
    'teams.subtitle': 'সর্বশেষ জমা দেওয়া দল সবার আগে দেখা যাচ্ছে।',
    'teams.countLead': 'মোট',
    'teams.countTail': 'টি দল',
    'teams.loading': 'দলগুলো লোড হচ্ছে…',
    'teams.emptyTitle': 'এখনও কোনো দল রেজিস্টার হয়নি',
    'teams.emptyText': 'প্রথম দল হিসেবে আপনার দল যুক্ত করুন। ফর্ম জমা দিলেই দলটি এখানে দেখা যাবে।',
    'teams.playersCell': '{n} জন',

    'tournament.inter-moholla-football-2026': 'আন্তঃমহল্লা ফুটবল কাপ ২০২৬',
    'tournament.city-cricket-league-2026': 'শহর ক্রিকেট লিগ ২০২৬',
    'tournament.youth-volleyball-2026': 'যুব ভলিবল চ্যাম্পিয়নশিপ ২০২৬',

    'table.team': 'দল',
    'table.tournament': 'টুর্নামেন্ট',
    'table.captain': 'অধিনায়ক',
    'table.players': 'খেলোয়াড়',
    'table.status': 'স্ট্যাটাস',
    'table.phone': 'ফোন',
    'table.playerName': 'দলের নাম',
    'table.actions': 'কার্যক্রম',

    'status.pending': 'অপেক্ষমাণ',
    'status.approved': 'অনুমোদিত',
    'status.rejected': 'প্রত্যাখ্যাত',
    'status.unknown': 'অজানা',

    'error.teamName': 'দলের নাম দিন।',
    'error.captainName': 'অধিনায়কের নাম দিন।',
    'error.captainPhoneRequired': 'অধিনায়কের ফোন নম্বর দিন।',
    'error.captainPhoneInvalid': 'অধিনায়কের সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: ০১৭১২৩৪৫৬৭৮)।',
    'error.tournament': 'টুর্নামেন্ট নির্বাচন করুন।',
    'error.minPlayers': 'অন্তত ২ জন খেলোয়াড়ের নাম ও ফোন নম্বর দিন।',
    'error.playerName': 'খেলোয়াড় {n}-এর নাম দিন।',
    'error.playerPhoneRequired': 'খেলোয়াড় {n}-এর ফোন নম্বর দিন।',
    'error.playerPhoneInvalid': 'খেলোয়াড় {n}-এর সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।',
    'error.formSummary': 'ফর্মে {n}টি তথ্য ঠিক করা দরকার। চিহ্নিত ঘরগুলো আবার দেখুন।',
    'error.saveFailed': 'দল সংরক্ষণ করা যায়নি। ইন্টারনেট ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।',
    'error.listFailed': 'দলগুলোর অনলাইন তালিকা লোড করা যায়নি। ইন্টারনেট ঠিক হলে পেজটি রিফ্রেশ করুন।',
    'error.invalidStatus': 'অবৈধ স্ট্যাটাস।',
    'error.teamNotFound': 'দলটি পাওয়া যায়নি।',
    'notice.offline': 'অনলাইন ডাটাবেসে সংযোগ করা যায়নি। এখন দলগুলো শুধু এই ব্রাউজারে সংরক্ষিত হচ্ছে। অন্য ফোন বা ব্রাউজারে এগুলো দেখা যাবে না। ইন্টারনেট ঠিক হলে পেজটি রিফ্রেশ করুন।',
    'notice.syncError': 'অনলাইনের তালিকা হালনাগাদ করা যায়নি। ইন্টারনেট ঠিক হলে পেজটি রিফ্রেশ করুন।',

    'admin.title': 'অ্যাডমিন প্যানেল | টুর্নামেন্ট হাব',
    'admin.description': 'দল রেজিস্ট্রেশন দেখুন, অনুমোদন করুন, প্রত্যাখ্যান করুন এবং পরিচালনা করুন।',
    'login.eyebrow': 'শুধু অনুমোদিত ব্যবহারকারীর জন্য',
    'login.title': 'অ্যাডমিন লগইন',
    'login.lead': 'দল অনুমোদন ও রেজিস্ট্রেশন পরিচালনা করতে নিচে আপনার ইউজারনেম ও পাসওয়ার্ড দিন।',
    'login.username': 'ইউজারনেম',
    'login.password': 'পাসওয়ার্ড',
    'login.usernamePh': 'আপনার ইউজারনেম লিখুন',
    'login.passwordPh': 'আপনার পাসওয়ার্ড লিখুন',
    'login.show': 'দেখান',
    'login.hide': 'লুকান',
    'login.showAria': 'পাসওয়ার্ড দেখান',
    'login.hideAria': 'পাসওয়ার্ড লুকান',
    'login.button': 'লগইন করুন',
    'login.emptyUsername': 'ইউজারনেম দিন।',
    'login.emptyPassword': 'পাসওয়ার্ড দিন।',
    'login.error': 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।',
    'login.welcome': 'সফলভাবে লগইন করেছেন। স্বাগতম!',

    'dashboard.eyebrow': 'ব্যবস্থাপনা কেন্দ্র',
    'dashboard.title': 'অ্যাডমিন প্যানেল',
    'dashboard.lead': 'দল অনুমোদন করুন, খেলোয়াড়ের তালিকা দেখুন এবং রেজিস্ট্রেশন পরিচালনা করুন।',
    'dashboard.logout': 'লগআউট',
    'stats.total': 'মোট দল',
    'stats.approved': 'অনুমোদিত',
    'stats.pending': 'অপেক্ষমাণ',
    'admin.tableTitle': 'সব রেজিস্ট্রেশন',
    'admin.tableSubtitle': 'এখান থেকে দল অনুমোদন, প্রত্যাখ্যান বা মুছে ফেলা যায়।',
    'admin.loading': 'দলগুলো লোড হচ্ছে…',
    'admin.emptyTitle': 'এখনও কোনো দল রেজিস্টার হয়নি',
    'admin.emptyText': 'কেউ ফর্ম জমা দিলে দলটি এখানে দেখা যাবে। এরপর আপনি দলটি অনুমোদন বা প্রত্যাখ্যান করতে পারবেন।',
    'admin.emptyLink': 'রেজিস্ট্রেশন পেজে যান',

    'action.view': 'খেলোয়াড় দেখুন',
    'action.approve': 'অনুমোদন করুন',
    'action.reject': 'প্রত্যাখ্যান করুন',
    'action.delete': 'মুছুন',

    'dialog.detailsEyebrow': 'দলের বিস্তারিত',
    'dialog.defaultTeamName': 'দলের নাম',
    'dialog.close': 'বন্ধ করুন',
    'dialog.captain': 'অধিনায়ক',
    'dialog.phone': 'ফোন নম্বর',
    'dialog.status': 'স্ট্যাটাস',
    'dialog.totalPlayers': 'মোট খেলোয়াড়',
    'dialog.playersTitle': 'খেলোয়াড়ের তালিকা',
    'dialog.playersCount': '{n} জন খেলোয়াড়',
    'dialog.playerPhone': 'ফোন: {phone}',
    'dialog.noPlayers': 'এই দলে কোনো খেলোয়াড়ের তথ্য নেই।',
    'dialog.deleteTitle': 'দল মুছে ফেলবেন?',
    'dialog.deleteText': '«{team}» দলটি স্থায়ীভাবে মুছে যাবে। এর সঙ্গে খেলোয়াড়ের তথ্যও মুছে যাবে এবং এটি ফিরিয়ে আনা যাবে না।',
    'dialog.cancel': 'বাতিল করুন',
    'dialog.confirmDelete': 'হ্যাঁ, মুছুন',
    'dialog.deleting': 'মুছে ফেলা হচ্ছে…',

    'toast.loadFailed': 'দলের তথ্য লোড করা যায়নি। পেজটি রিফ্রেশ করুন।',
    'toast.approved': '«{team}» দলটি অনুমোদন করা হয়েছে।',
    'toast.rejected': '«{team}» দলটি প্রত্যাখ্যান করা হয়েছে।',
    'toast.statusFailed': 'স্ট্যাটাস পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।',
    'toast.deleted': '«{team}» দলটি মুছে ফেলা হয়েছে।',
    'toast.deleteFailed': 'দলটি মোছা যায়নি। আবার চেষ্টা করুন।',
  };

  const DICT = { en: EN, bn: BN };
  const listeners = [];

  let current = DEFAULT_LANG;

  function normalizeLang(value) {
    return SUPPORTED.indexOf(value) === -1 ? DEFAULT_LANG : value;
  }

  function readStored() {
    try {
      return normalizeLang(window.localStorage.getItem(STORAGE_KEY) || '');
    } catch (error) {
      return DEFAULT_LANG;
    }
  }

  function interpolate(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, function (match, name) {
      if (vars && Object.prototype.hasOwnProperty.call(vars, name)) {
        return String(vars[name]);
      }
      return match;
    });
  }

  function t(key, vars) {
    const dict = DICT[current] || EN;
    let value = dict[key];
    if (value === undefined) value = EN[key];
    if (value === undefined) value = key;
    return interpolate(value, vars);
  }

  // Bengali digits in Bangla mode, Latin digits in English mode.
  function num(value) {
    const text = String(value === null || value === undefined ? '' : value);
    if (current !== 'bn') return text;
    return text.replace(/\d/g, function (digit) {
      return BN_DIGITS[Number(digit)];
    });
  }

  // Tournament names are stored by id, so both languages show the right name.
  function tournamentName(id, fallback) {
    if (!id) return fallback || '';
    const key = 'tournament.' + id;
    const dict = DICT[current] || EN;
    if (dict[key] !== undefined || EN[key] !== undefined) return t(key);
    return fallback || '';
  }

  function statusLabel(status) {
    const key = ['pending', 'approved', 'rejected'].indexOf(status) === -1 ? 'unknown' : status;
    return t('status.' + key);
  }

  function applyText(root) {
    const scope = root || document;

    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });

    scope.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });

    scope.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    });
  }

  function updateDocument() {
    document.documentElement.setAttribute('lang', current);
    document.documentElement.setAttribute('data-lang', current);

    const page = document.body ? document.body.getAttribute('data-page') : null;
    if (!page) return;

    document.title = t(page + '.title');
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', t(page + '.description'));
  }

  function updateSwitches() {
    document.querySelectorAll('[data-lang-set]').forEach(function (button) {
      const active = button.getAttribute('data-lang-set') === current;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function apply(root) {
    applyText(root || document);
    if (!root || root === document) {
      updateDocument();
      updateSwitches();
    }
  }

  function setLang(lang, options) {
    current = normalizeLang(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, current);
    } catch (error) {
      // Storage can be blocked; the choice then lasts for this page only.
    }

    apply();
    updateSwitches();

    if (!options || options.notify !== false) {
      listeners.slice().forEach(function (listener) {
        try {
          listener(current);
        } catch (error) {
          console.error('ভাষা বদলের পর পেজ হালনাগাদ করা যায়নি। / Could not update the page after the language change.', error);
        }
      });
    }

    return current;
  }

  function onChange(listener) {
    if (typeof listener !== 'function') return function () {};
    listeners.push(listener);
    return function unsubscribe() {
      const index = listeners.indexOf(listener);
      if (index !== -1) listeners.splice(index, 1);
    };
  }

  function getLang() {
    return current;
  }

  function bindSwitches() {
    document.addEventListener('click', function (event) {
      const button = event.target && event.target.closest
        ? event.target.closest('[data-lang-set]')
        : null;
      if (!button) return;

      const lang = button.getAttribute('data-lang-set');
      if (lang && lang !== current) setLang(lang);
    });
  }

  window.I18N = Object.freeze({
    t: t,
    num: num,
    apply: apply,
    setLang: setLang,
    getLang: getLang,
    onChange: onChange,
    statusLabel: statusLabel,
    tournamentName: tournamentName,
    languages: SUPPORTED,
  });

  current = readStored();

  function start() {
    bindSwitches();
    apply();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
