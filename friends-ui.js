// ===== Friends UI =====
// The friends screen, buttons on the results, the list in the lobby and the
// popup with an invite. All of them are redrawn when Friends change.

import { Friends, RELATION } from './friends.js';
import { t, getLang } from './helpers/i18n.js';
import { toSafeNumber } from './helpers/safe-html.js';
import { timeAgo } from './helpers/time-ago.js';
import { renderAvatarHtml } from './helpers/ui-utils.js';

const INVITE_AGAIN_MS = 15_000;

const ADD_ICONS = {
  [RELATION.NONE]: '+',
  [RELATION.INCOMING]: '+',
  [RELATION.SENT]: '…',
  [RELATION.FRIEND]: '✓',
};
const ADD_LABELS = {
  [RELATION.NONE]: 'friends.add',
  [RELATION.INCOMING]: 'friends.accept',
  [RELATION.SENT]: 'friends.sent',
  [RELATION.FRIEND]: 'friends.already',
};

function createElement(tag, className, text = '') {
  const $el = document.createElement(tag);
  $el.className = className;
  $el.textContent = text;
  return $el;
}

export const FriendsUI = {
  // { invite(uid), join(roomCode), isPlaying(), usePictures() }
  actions: null,
  openedUid: null, // friend with the stats shown
  removingUid: null, // friend waiting for the second tap
  isLoading: false,
  invitedAt: new Map(), // uid → time
  $$addButtons: new Map(), // uid → button on the results
  hasFreeSlot: false,
  popupError: null,
  hasFailed: false, // the last request to the database

  // ===== Init =====
  init(actions) {
    this.actions = actions;
    this.bindEvents();
    Friends.init(() => this.refresh());
  },

  bindEvents() {
    $btnLobbyInvite.addEventListener('click', () => {
      this.hasFailed = false;
      $screenInviteFriends.hidden = false;
      this.refresh();
      this.loadFriends();
    });
    $btnInviteFriendsClose.addEventListener('click', () => {
      $screenInviteFriends.hidden = true;
    });
    $btnInviteJoin.addEventListener('click', () => this.joinInvite());
    $btnInviteDismiss.addEventListener('click', () => this.dismissPopup());
  },

  refresh() {
    $friendsError.hidden = !this.hasFailed;
    $inviteFriendsError.hidden = !this.hasFailed;
    this.renderBadges();
    this.renderAddButtons();
    this.renderLobbyButton();
    this.renderPopup();
    if (!$screenFriends.hidden) this.renderScreen();
    if (!$screenInviteFriends.hidden) this.renderInviteList();
  },

  // Called on every change of the screen
  handleScreen() {
    if ($screenLobby.hidden) Friends.cancelInvites();
    Friends.setBusy(this.actions.isPlaying());
    this.renderPopup();
  },

  renderBadges() {
    const count = Friends.requests.size;
    document.querySelectorAll('.friends-badge').forEach(($badge) => {
      $badge.hidden = !count;
      $badge.textContent = count;
    });
  },

  // Runs a request to the database and shows if it has failed
  async run($btn, action) {
    $btn.disabled = true;
    this.hasFailed = false;
    try {
      await action();
    } catch (err) {
      console.warn('🤝 failed', err);
      this.hasFailed = true;
    }
    $btn.disabled = false;
    this.refresh();
  },

  // ===== Friends Screen =====
  async open() {
    this.openedUid = null;
    this.removingUid = null;
    this.hasFailed = false;
    this.isLoading = true;
    this.renderScreen();
    await this.loadFriends(true);
    this.isLoading = false;
    this.refresh();
  },

  async loadFriends(isFresh = false) {
    if (!Friends.isAvailable) return;
    try {
      await Friends.loadVersus();
      const rivals = Friends.getRecentRivals();
      await Promise.all([
        Friends.loadProfiles(
          [...Friends.friends, ...Friends.requests, ...rivals],
          { isFresh },
        ),
        Friends.loadSentRequests(rivals),
      ]);
    } catch (err) {
      console.warn('🤝 load failed', err);
    }
    this.refresh();
  },

  // Somebody new has appeared in a list that is already open
  loadMissingProfiles(uids) {
    const missing = uids.filter((uid) => !Friends.profiles.has(uid));
    if (!missing.length || this.isLoading) return;
    this.isLoading = true;
    Friends.loadProfiles(missing).then(() => {
      this.isLoading = false;
      // Offline: do not ask again and again
      missing
        .filter((uid) => !Friends.profiles.has(uid))
        .forEach((uid) => Friends.profiles.set(uid, {}));
      this.refresh();
    });
  },

  renderScreen() {
    const friends = Friends.getSortedFriends();
    const requests = [...Friends.requests];
    const rivals = Friends.getRecentRivals();
    this.loadMissingProfiles([...friends, ...requests]);

    const isKnown = (uid) => Friends.profiles.has(uid);
    $friendsList.replaceChildren(
      ...this.createSection(
        'friends.requests',
        requests.filter(isKnown).map((uid) => this.createRequestRow(uid)),
      ),
      ...this.createSection(
        'friends.title',
        friends.filter(isKnown).map((uid) => this.createFriendRow(uid)),
      ),
      ...this.createSection(
        'friends.recent',
        rivals.filter(isKnown).map((uid) => this.createRivalRow(uid)),
      ),
    );

    const isEmpty = !$friendsList.children.length;
    $friendsHint.hidden = !isEmpty && friends.length > 0;
    let hint = 'friends.empty';
    if (this.isLoading && isEmpty) hint = 'leaderboard.loading';
    else if (!Friends.isAvailable) hint = 'friends.unavailable';
    $friendsHint.textContent = t(hint);
  },

  createSection(titleKey, $$rows) {
    if (!$$rows.length) return [];
    return [createElement('h3', 'friends-section', t(titleKey)), ...$$rows];
  },

  // ===== Rows =====
  createPlayer(uid, tag = 'div') {
    const { displayName, avatar, avatarImage } = Friends.getProfile(uid);
    const $player = createElement(tag, 'friend-player');
    const $avatar = createElement('span', 'friend-avatar');
    const $picture = createElement('span', 'lobby-player-avatar');
    $picture.innerHTML = renderAvatarHtml(
      avatar,
      this.actions.usePictures(),
      avatarImage,
    );
    $avatar.append($picture);

    const $text = createElement('span', 'friend-text');
    $text.append(
      createElement('span', 'friend-name', displayName || t('player.anonymous')),
    );
    if (Friends.friends.has(uid)) {
      const { isOnline, isPlaying, lastSeen } = Friends.getPresence(uid);
      let status = t('friends.offline');
      if (isPlaying) status = t('friends.playing');
      else if (isOnline) status = t('friends.online');
      else if (lastSeen) status = timeAgo(lastSeen, getLang());
      const state = isPlaying ? 'playing' : isOnline ? 'online' : 'offline';
      $avatar.append(createElement('span', `friend-dot friend-dot--${state}`));
      $text.append(createElement('span', 'friend-status', status));
    }
    $player.append($avatar, $text);
    return $player;
  },

  createButton(className, text, label, onClick) {
    const $btn = createElement('button', `friend-btn ${className}`, text);
    if (label) $btn.setAttribute('aria-label', label);
    $btn.addEventListener('click', () => onClick($btn));
    return $btn;
  },

  createFriendRow(uid) {
    const isOpened = this.openedUid === uid;
    const $row = createElement('div', 'friend-row');
    const $line = createElement('div', 'friend-line');
    const $player = this.createPlayer(uid, 'button');
    $player.setAttribute('aria-expanded', isOpened);
    $player.addEventListener('click', () => {
      this.openedUid = isOpened ? null : uid;
      this.removingUid = null;
      this.renderScreen();
    });
    $line.append($player, this.createInviteButton(uid));
    $row.append($line);
    if (isOpened) $row.append(this.createStats(uid), this.createRemoveButton(uid));
    return $row;
  },

  createStats(uid) {
    const { record, mpGames, mpWins } = Friends.getProfile(uid);
    const { games, wins, losses } = Friends.versus[uid] || {};
    const number = toSafeNumber;
    const $stats = createElement('dl', 'friend-stats');
    const items = [
      ['friends.stat.versus', `${number(wins)} : ${number(losses)}`],
      ['friends.stat.together', number(games)],
      ['friends.stat.wins', mpGames ? `${number(mpWins)} / ${number(mpGames)}` : '–'],
      ['friends.stat.record', number(record) || '–'],
    ];
    for (const [key, value] of items) {
      const $stat = createElement('div', 'friend-stat');
      $stat.append(
        createElement('dt', '', t(key)),
        createElement('dd', '', `${value}`),
      );
      $stats.append($stat);
    }
    return $stats;
  },

  createRemoveButton(uid) {
    const isSure = this.removingUid === uid;
    return this.createButton(
      `friend-btn--remove${isSure ? ' friend-btn--sure' : ''}`,
      t(isSure ? 'friends.removeSure' : 'friends.remove'),
      null,
      ($btn) => {
        if (isSure) return this.run($btn, () => Friends.removeFriend(uid));
        this.removingUid = uid;
        this.renderScreen();
      },
    );
  },

  createRequestRow(uid) {
    const $line = createElement('div', 'friend-row friend-line');
    const { displayName } = Friends.getProfile(uid);
    const name = displayName || t('player.anonymous');
    $line.append(
      this.createPlayer(uid),
      this.createButton(
        'friend-btn--accept',
        t('friends.accept'),
        `${t('friends.accept')}: ${name}`,
        ($btn) => this.run($btn, () => Friends.accept(uid)),
      ),
      this.createButton(
        'friend-btn--round',
        '✕',
        `${t('friends.decline')}: ${name}`,
        ($btn) => this.run($btn, () => Friends.decline(uid)),
      ),
    );
    return $line;
  },

  createRivalRow(uid) {
    const $line = createElement('div', 'friend-row friend-line');
    $line.append(this.createPlayer(uid), this.createAddButton(uid));
    return $line;
  },

  // ===== Add Button =====
  createAddButton(uid) {
    const $btn = this.createButton('friend-btn--round friend-add', '', null, () =>
      this.run($btn, () => Friends.add(uid)),
    );
    this.updateAddButton($btn, uid);
    return $btn;
  },

  updateAddButton($btn, uid) {
    const relation = Friends.getRelation(uid);
    $btn.dataset.relation = relation;
    $btn.textContent = ADD_ICONS[relation];
    $btn.setAttribute('aria-label', t(ADD_LABELS[relation]));
    $btn.title = t(ADD_LABELS[relation]);
    $btn.disabled = [RELATION.SENT, RELATION.FRIEND].includes(relation);
  },

  // Buttons next to the rivals. $$rows: uid → row
  async showOnResults($$rows, myUid) {
    this.$$addButtons.clear();
    this.hasFailed = false;
    const uids = [...$$rows.keys()].filter((uid) => uid !== myUid);
    for (const uid of uids) {
      const $btn = this.createAddButton(uid);
      this.$$addButtons.set(uid, $btn);
      $$rows.get(uid).append($btn);
    }
    this.renderAddButtons();
    try {
      await Friends.loadSentRequests(uids);
    } catch (err) {
      console.warn('🤝 sent requests failed', err.code);
    }
    this.renderAddButtons();
  },

  renderAddButtons() {
    let hasIncoming = false;
    let hasSent = false;
    for (const [uid, $btn] of this.$$addButtons) {
      $btn.hidden = !Friends.isAvailable;
      this.updateAddButton($btn, uid);
      hasIncoming ||= $btn.dataset.relation === RELATION.INCOMING;
      hasSent ||= $btn.dataset.relation === RELATION.SENT;
    }
    let hint = '';
    if (this.hasFailed) hint = 'friends.error';
    else if (hasIncoming) hint = 'friends.wantsYou';
    else if (hasSent) hint = 'friends.sent';
    $mpResultsFriendHint.hidden = !hint;
    $mpResultsFriendHint.textContent = hint && t(hint);
  },

  // ===== Invite Friends =====
  createInviteButton(uid) {
    const { isOnline } = Friends.getPresence(uid);
    const isInvited = Date.now() - (this.invitedAt.get(uid) || 0) < INVITE_AGAIN_MS;
    const $btn = this.createButton(
      'friend-btn--invite',
      t(isInvited ? 'friends.invited' : 'friends.invite'),
      null,
      () => this.run($btn, () => this.invite(uid)),
    );
    // An invite reaches only an open game
    $btn.hidden = !isOnline;
    $btn.disabled = isInvited;
    return $btn;
  },

  async invite(uid) {
    const isSent = await this.actions.invite(uid);
    if (!isSent) return;
    this.invitedAt.set(uid, Date.now());
    setTimeout(() => this.refresh(), INVITE_AGAIN_MS + 100);
  },

  setLobby(hasFreeSlot) {
    this.hasFreeSlot = hasFreeSlot;
    if (!hasFreeSlot) $screenInviteFriends.hidden = true;
    this.renderLobbyButton();
  },

  renderLobbyButton() {
    $btnLobbyInvite.hidden = !this.hasFreeSlot || !Friends.friends.size;
  },

  renderInviteList() {
    const friends = Friends.getSortedFriends();
    this.loadMissingProfiles(friends);
    $inviteFriendsList.replaceChildren(
      ...friends
        .filter((uid) => Friends.profiles.has(uid))
        .map((uid) => {
          const $line = createElement('div', 'friend-row friend-line');
          $line.append(this.createPlayer(uid), this.createInviteButton(uid));
          return $line;
        }),
    );
    $inviteFriendsHint.hidden = friends.some(
      (uid) => Friends.getPresence(uid).isOnline,
    );
  },

  // ===== Invite Popup =====
  getInvite() {
    return [...Friends.invites]
      .filter(([uid]) => Friends.friends.has(uid))
      .sort(([, a], [, b]) => toSafeNumber(b.at) - toSafeNumber(a.at))[0];
  },

  renderPopup() {
    // Never over the cards: the invite waits until the match ends
    const isPlaying = this.actions.isPlaying();
    const [uid] = this.getInvite() || [];
    const isError = !!this.popupError;
    $invitePopup.hidden = isPlaying || (!uid && !isError);
    if ($invitePopup.hidden) return;

    $btnInviteJoin.hidden = isError;
    $btnInviteDismiss.textContent = t(isError ? 'btn.close' : 'friends.notNow');
    $invitePopupAvatar.hidden = isError;
    if (isError) {
      $invitePopupText.textContent = t(this.popupError);
      return;
    }
    this.loadMissingProfiles([uid]);
    const { displayName, avatar, avatarImage } = Friends.getProfile(uid);
    $invitePopupAvatar.innerHTML = renderAvatarHtml(
      avatar,
      this.actions.usePictures(),
      avatarImage,
    );
    $invitePopupText.textContent = t('friends.invitesYou', {
      name: displayName || t('player.anonymous'),
    });
  },

  async joinInvite() {
    const [uid, invite] = this.getInvite() || [];
    if (!uid) return;
    $btnInviteJoin.disabled = true;
    Friends.dismissInvite(uid);
    this.popupError = await this.actions.join(invite.roomCode);
    $btnInviteJoin.disabled = false;
    this.renderPopup();
  },

  dismissPopup() {
    const [uid] = this.getInvite() || [];
    if (this.popupError) this.popupError = null;
    else if (uid) Friends.dismissInvite(uid);
    this.renderPopup();
  },
};
