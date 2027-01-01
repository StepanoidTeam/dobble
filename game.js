// ===== Dobble Game Engine =====

import {
  getValidOrders,
  symbolsPerCardForOrder,
  totalCardsForOrder,
  totalSymbolsForOrder,
} from './helpers/dobble-math.js';
import { AudioManager } from './audio-manager.js';
import { initPress } from './helpers/press.js';
import { createChestLock } from './campaign/chest-lock.js';
import { initTapLog } from './helpers/tap-log.js';
import { initTaps } from './helpers/taps.js';
import { buildDeck, findCommonSymbol } from './helpers/deck.js';
import { Random, stringToSeed, cardToSeed } from './helpers/seeded-random.js';
import {
  initI18n,
  setLang,
  t,
  getSupportedLangs,
  getLang,
} from './helpers/i18n.js';
import { normalizeRoomCode } from './helpers/room-codes.js';
import { preloadDeck } from './helpers/deck-preloader.js';
import { getEmojiImageUrl } from './emojis/emoji-images.js';
import { rankPlayers } from './helpers/mp-rankings.js';
import { roundUiNumber, renderAvatarHtml } from './helpers/ui-utils.js';
import { escapeHtml, toSafeNumber } from './helpers/safe-html.js';
import {
  EMOJI_SET_STORAGE_KEY,
  TIME_PER_CARD_STORAGE_KEY,
  TIME_PER_CARD_MIN_SECONDS,
  TIME_PER_CARD_MAX_SECONDS,
  TIME_PER_CARD_STEP_SECONDS,
  DEFAULT_TIME_PER_CARD_MS,
  DEFAULT_ICON_ROTATION_DEGREES,
  EMOJI_SETS,
  snapTimerSeconds,
} from './settings.js';
import { SettingsOptionsManager } from './settings-options/index.js';
import { editAvatarImage } from './components/avatar-editor.js';
import { Leaderboard } from './leaderboard.js';
import { Profile } from './profile.js';
import { Multiplayer } from './multiplayer.js';
import { Friends } from './friends.js';
import { FriendsUI } from './friends-ui.js';
import { auth, onAuthStateChanged } from './firebase/firebase.js';
import {
  rtdb,
  ref,
  remove,
  set,
  rtdbOnValue,
  push,
} from './firebase/firebase-rtdb.js';
import { launchConfetti, stopConfetti } from './helpers/confetti.js';
import {
  playLogoEffect,
  playLogoPress,
  startAutoPlay,
  stopAutoPlay,
  isPreviewDebuffed,
  stopPreviewDebuff,
} from './helpers/logo-animations.js';
import {
  flyCardDown,
  flyCardOffScreen,
  shakeCard,
  revealBufferOverDeck,
  assignCardRoles,
} from './helpers/card-animations.js';
import { Guard, SUPPORT, showGuardPop, showHint } from './abilities/support.js';
import {
  FEEDBACK_CORRECT,
  FEEDBACK_WRONG,
  flashOverlay,
  hudBump,
  showFeedbackIcon,
  showScorePopup,
} from './helpers/feedback.js';
import { Tutorial } from './tutorial.js';
import { ABILITIES } from './abilities/index.js';
import { AbilityPlayback, renderAbilityNotice } from './abilities/playback.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';

import './helpers/app-version.js';
import './firebase/auth.js';

import './components/input-range.js';
import './components/card.js';
import './components/player.js';
import './components/button-ability.js';

const SHIELD_EVENT = 'shieldWorked';
const GUARD_BUSY_EVENT = 'guardBusy';
const MP_WRONG_PENALTY_MS = 2000;
const MP_ROOM_CODE_KEY = 'dobble_mp_room';
const MP_JOIN_ERRORS = {
  ROOM_NOT_FOUND: 'mp.roomNotFound',
  ROOM_FULL: 'mp.roomFull',
  GAME_ALREADY_STARTED: 'mp.gameStarted',
};
const BEST_SCORE_KEY = 'dobble_best_score';
const DEV_UNLOCKED_KEY = 'dobble_dev_unlocked';
const DEV_UNLOCK_TAPS = 5;
const TUTORIAL_OFFERED_KEY = 'dobble_tutorial_offered';

// ===== Scoring Constants =====
const SCORE_BASE = 100;
const SCORE_SPEED_MAX = 100;
const SCORE_HINTED_BASE = 10;
const SCORE_PENALTY_BASE = 50;
const STREAK_CAP = 10;
const STREAK_BONUS_PER_LEVEL = 0.1;
const PROGRESSION_BONUS_PER_CARD = 0.02;

// ===== Game State =====
const Game = {
  deck: [],
  selectedEmojiSetKey: EMOJI_SETS.at(0).key,
  soloEmojiSetKey: EMOJI_SETS[0].key,
  currentCardIndex: 0,
  topCard: null,
  bottomCard: null,
  bufferCard: null,
  // Card role references — rotated on each transition
  $deck: null, // visible deck card (top)
  $buffer: null, // hidden behind deck (pre-rendered)
  $player: null, // visible player card (bottom)
  score: 0,
  startTime: 0,
  timerAnimationFrameId: null,
  previewAnimationFrameId: null,
  timePerCard: DEFAULT_TIME_PER_CARD_MS,
  iconRotationDegrees: DEFAULT_ICON_ROTATION_DEGREES,
  rotateCard: false,
  rotateByPosition: false,
  useCustomEmojiRender: true,
  symbolsPerCardOrder: null, // null = use max for current set
  cardStartTime: 0,
  previewCardStartTime: 0,
  isPreviewTransitioning: false,
  pausedCardElapsed: 0,
  streak: 0,
  bestStreak: 0,
  hintedCurrentCard: false,
  $flashOverlay: null,
  isPlaying: false,
  isInputLocked: false,
  showHintOnWrong: true,
  totalCardsInGame: 20, // number of card pairs to play
  selectedMode: 'classic',
  mpLastRenderedRound: -1,
  abilitySelected: null,
  mpAbilitiesEnabled: false,
  _abilityListener: null,
  mpPlayers: {},
  mpSession: 0,
  devTaps: 0,
  mpTransition: null,
  mpPenalty: null,
  guard: new Guard((key) => {
    if (key) $mpCurrentPlayer.dataset.guard = SUPPORT[key].ICON;
    else delete $mpCurrentPlayer.dataset.guard;
    $screenGame.classList.toggle('guarded', !!key);
    for (const $btn of $supportPanel.children) {
      if (SUPPORT[$btn.key].guard) $btn.setAttribute('aria-disabled', String(!!key));
    }
    if (key && SUPPORT[Game.abilitySelected]?.guard) Game.abilityCancelSelection();
  }, () => Game.$player),
  effects: new AbilityPlayback(
    () => Game.$player.$circle,
    (current, immune) => {
      renderAbilityNotice($abilityNotice, current, immune);
      Game.mpReportDebuff();
    },
    (type, sender) => Game.mpTryGuard(type, sender),
  ),

  init() {
    this.loadEmojiSetPreference();
    this.loadTimerPreference();
    SettingsOptionsManager.init(this);
    this.populateLangOptions();
    AudioManager.init();
    this.lockModes();
    this.syncSettingsControls();
    this.bindEvents();
    initPress();
    initTaps();
    initTapLog();
    this.initFriends();
    this.createFlashOverlay();
    Tutorial.init({
      $flashOverlay: this.$flashOverlay,
      onExit: () => this.closeTutorial(this.$tutorialReturnTo),
      onMenu: () => this.closeTutorial($screenStart),
      onPlay: () => this.closeTutorial($screenPlayType),
    });
    initI18n(() => this.onLangApplied());
    this.renderPreviewCard();
    this.preloadDeck();
    this.startPreviewCycle();
    this.updateCardsRemaining();
    this.updateElapsedTime();
    Profile.init((displayName) => {
      if ($playerNameInput) $playerNameInput.value = displayName;
      this.renderAvatarPicker();
    });
    // Start logo auto-play if on start screen
    if (!$screenStart.hidden) {
      startAutoPlay($logoIcon, $logoContainer);
    }
  },

  getAbilityBtn(key) {
    return $screenGame.querySelector(`[data-ability="${key}"]`);
  },

  populateEmojiSetOptions() {
    if (!$emojiSetSelect) return;

    $emojiSetSelect.innerHTML = '';
    EMOJI_SETS.forEach((setConfig) => {
      const $option = document.createElement('option');
      $option.value = setConfig.key;
      const label = t(`emojiSet.${setConfig.key}`);
      $option.textContent = label;
      $emojiSetSelect.appendChild($option);
    });

    $emojiSetSelect.value = this.selectedEmojiSetKey;
    this.renderDeckIcon();
  },

  renderDeckIcon() {
    const deck = EMOJI_SETS.find(set => set.key === this.selectedEmojiSetKey);
    const url = deck && getEmojiImageUrl(deck.symbols[0], deck.key);
    $emojiSetSelect.style.setProperty('--deck-icon', `url("${url || './images/emojis/stats/🃏.png'}")`);
  },

  populateLangOptions() {
    if (!$langSelect) return;
    $langSelect.innerHTML = '';
    getSupportedLangs().forEach((lang) => {
      const $option = document.createElement('option');
      $option.value = lang.key;
      $option.textContent = lang.label;
      $option.title = lang.name;
      $option.setAttribute('aria-label', lang.name);
      $langSelect.appendChild($option);
    });
    $langSelect.value = getLang();
  },

  onLangApplied() {
    this.populateEmojiSetOptions();
    this.updateSymbolsPerCardDisplay(this.getEffectiveOrder());
    this.updateTimerDisplay(this.getTimePerCardSeconds());
    this.updateRotationDisplay(this.iconRotationDegrees);
    if ($langSelect) $langSelect.value = getLang();
    FriendsUI.refresh();
    if (this._mpRematchDraft) this.mpPopulateRematchSettings();
  },

  loadEmojiSetPreference() {
    const savedSetKey = localStorage.getItem(EMOJI_SET_STORAGE_KEY);
    if (savedSetKey && EMOJI_SETS.find((x) => x.key === savedSetKey)) {
      this.selectedEmojiSetKey = savedSetKey;
    }
  },

  loadTimerPreference() {
    const rawValue = localStorage.getItem(TIME_PER_CARD_STORAGE_KEY);
    const parsedValue = rawValue ? parseInt(rawValue, 10) : NaN;
    if (Number.isNaN(parsedValue)) return;

    const normalizedSeconds = snapTimerSeconds(Math.round(parsedValue / 1000));
    this.timePerCard = normalizedSeconds * 1000;
  },

  getTimePerCardSeconds() {
    return Math.round(this.timePerCard / 1000);
  },

  applyTimePerCardSeconds(seconds) {
    const snappedSeconds = snapTimerSeconds(seconds);
    // The paused card keeps its share of the time: a shorter timer must not
    // end the game at once
    this.pausedCardElapsed *= (snappedSeconds * 1000) / this.timePerCard;
    this.timePerCard = snappedSeconds * 1000;
    localStorage.setItem(TIME_PER_CARD_STORAGE_KEY, `${this.timePerCard}`);
    this.updateTimerDisplay(snappedSeconds);
    if ($timerRange) {
      $timerRange.value = `${snappedSeconds}`;
    }
    if (!$screenStart.hidden) {
      this.startPreviewCycle();
    }
  },

  applyIconRotationDegrees(degrees) {
    this.iconRotationDegrees = degrees;
    this.updateRotationDisplay(degrees);
    this.renderPreviewCard();
  },

  updateTimerDisplay(seconds) {
    if (!$timerValue) return;
    $timerValue.textContent = t('timer.seconds', { value: seconds });
  },

  updateRotationDisplay(degrees) {
    if (!$rotationValue) return;
    $rotationValue.textContent = t('rotation.degrees', { value: degrees });
  },

  updateSymbolsPerCardDisplay(n) {
    if (!$symbolsPerCardValue) return;
    $symbolsPerCardValue.textContent = t('settings.symbolsPerCardValue', {
      symbols: symbolsPerCardForOrder(n),
      cards: totalCardsForOrder(n),
    });
  },

  // Modes that are not ready yet are chained like the chest of the campaign
  lockModes() {
    for (const $card of document.querySelectorAll('.mode-card:is(:disabled, :has(:disabled))')) {
      $card.querySelector('.mode-card-icon').append(createChestLock());
    }
  },

  syncSettingsControls() {
    if ($toggleSound) {
      $toggleSound.checked = AudioManager.enabled;
    }

    if ($timerRange) {
      $timerRange.min = `${TIME_PER_CARD_MIN_SECONDS}`;
      $timerRange.max = `${TIME_PER_CARD_MAX_SECONDS}`;
      $timerRange.step = `${TIME_PER_CARD_STEP_SECONDS}`;
      $timerRange.value = `${this.getTimePerCardSeconds()}`;
    }

    this.updateTimerDisplay(this.getTimePerCardSeconds());
    SettingsOptionsManager.syncControls(this);
  },

  // In multiplayer the pictures of the abilities are needed too
  preloadDeck(key = this.selectedEmojiSetKey, withAbilities = false) {
    const set = EMOJI_SETS.find((x) => x.key === key);
    if (!set || !this.useCustomEmojiRender) return;
    const icons = withAbilities
      ? [...Object.values(ABILITIES), ...Object.values(SUPPORT)].map(({ ICON }) =>
          getEmojiImageUrl(ICON, 'classicSet'))
      : [];
    preloadDeck(set, icons);
  },

  getCurrentSymbols(key = this.selectedEmojiSetKey) {
    const setConfig =
      EMOJI_SETS.find((x) => x.key === key) ||
      EMOJI_SETS.at(0);
    return setConfig.symbols;
  },

  getCurrentDeckStats() {
    const n = this.getEffectiveOrder();
    return {
      totalCards: totalCardsForOrder(n),
      symbolsPerCard: symbolsPerCardForOrder(n),
      totalSymbolsUsed: totalSymbolsForOrder(n),
      n,
    };
  },

  getEffectiveOrder() {
    const symbols = this.getCurrentSymbols();
    const orders = getValidOrders(symbols.length);
    if (!orders.length) return 2;
    const maxN = orders[orders.length - 1].n;
    const minN = orders[0].n;
    if (this.symbolsPerCardOrder == null) return maxN;
    return Math.max(minN, Math.min(maxN, this.symbolsPerCardOrder));
  },

  bindEvents() {
    document.addEventListener('mascot-easter-egg', () => {
      $tabDev.hidden = false;
    });
    $logoIcon.addEventListener('click', () => {
      playLogoEffect($logoIcon, { fromClick: true });
      playLogoPress($logoContainer);
      startAutoPlay($logoIcon, $logoContainer);
    });

    $btnPlay.addEventListener('click', () => {
      if (this.isNewPlayer()) this.offerTutorial();
      else this.showScreen($screenPlayType);
    });
    $btnOfferTutorial.addEventListener('click', () => this.openTutorial());
    $btnOfferSkip.addEventListener('click', () => this.showScreen($screenPlayType));
    $btnSolo.addEventListener('click', () =>
      this.showScreen($screenModeSelect),
    );
    $btnPvP.addEventListener('click', () =>
      this.showScreen($screenMultiplayer),
    );
    $btnOnline.addEventListener('click', () => {
      this.showScreen($screenMultiplayer);
      this.mpRefreshRoomStats();
    });
    $btnPlayTypeBack.addEventListener('click', () =>
      this.showScreen($screenStart),
    );
    $btnStartWithMode.addEventListener('click', () => {
      // The adventure is a page of its own
      if (this.selectedMode === 'campaign') location.href = './campaign.html';
      else this.startGame();
    });
    $btnModeBack.addEventListener('click', () =>
      this.showScreen($screenPlayType),
    );
    $screenModeSelect
      .querySelector('.mode-cards')
      .addEventListener('change', (e) => {
        this.selectedMode = e.target.value;
      });
    $btnHowTo.addEventListener('click', () =>
      this.openTutorial($screenPlayType),
    );
    $btnOpenSettings.addEventListener('click', () => this.openSettings());
    $btnGameMenu.addEventListener('click', () => this.openGameMenu());
    $btnCloseSettings.addEventListener('click', () => this.closeSettings());
    // Settings tab switching
    $screenSettings
      .querySelector('.settings-tabs')
      .addEventListener('click', (e) => {
        const $tab = e.target.closest('.settings-tab');
        if (!$tab) return;
        if ($tab === $tabDev && !this.tryUnlockDev()) return;
        this.devTaps = 0;
        const tabKey = $tab.dataset.tab;
        $screenSettings.querySelectorAll('.settings-tab').forEach(($t) => {
          const isActive = $t.dataset.tab === tabKey;
          $t.classList.toggle('active', isActive);
          $t.setAttribute('aria-selected', isActive);
        });
        $screenSettings.querySelectorAll('[data-tab-content]').forEach(($c) => {
          $c.hidden = $c.dataset.tabContent !== tabKey;
        });
      });
    $btnResetProgress.addEventListener('click', () => {
      $screenResetConfirm.hidden = false;
    });
    $btnConfirmReset.addEventListener('click', () => this.resetProgress());
    $btnCancelReset.addEventListener('click', () => {
      $screenResetConfirm.hidden = true;
    });
    $btnMenuContinue.addEventListener('click', () => this.closeGameMenu());
    $btnMenuSettings.addEventListener('click', () => {
      $screenGameMenu.hidden = true;
      this.openSettings('game');
    });
    $btnMenuExit.addEventListener('click', () => this.quitGame());
    $btnPlayAgain.addEventListener('click', () => this.startGame());
    $btnMenu.addEventListener('click', () => this.quitGame());
    $btnLeaderboard.addEventListener('click', () => this.showLeaderboard($screenStart));
    $btnGameOverLeaderboard.addEventListener('click', () =>
      this.showLeaderboard($screenGameOver),
    );
    $gameOverPlace.addEventListener('click', () =>
      this.showLeaderboard($screenGameOver),
    );
    $btnMpResultsLeaderboard.addEventListener('click', () =>
      this.showLeaderboard($screenMpResults),
    );
    $btnLeaderboardBack.addEventListener('click', () =>
      this.showScreen(this.$leaderboardReturnTo),
    );

    // ===== Friends Events =====
    $btnFriends.addEventListener('click', () => this.showFriends($screenStart));
    $btnMpFriends.addEventListener('click', () =>
      this.showFriends($screenMultiplayer),
    );
    $btnFriendsBack.addEventListener('click', () =>
      this.showScreen(this.$friendsReturnTo),
    );

    // ===== Multiplayer Events =====
    $btnMultiplayerBack.addEventListener('click', () =>
      this.showScreen($screenPlayType),
    );
    $btnCreateRoom.addEventListener('click', () => this.mpCreateRoom());
    $btnJoinRoom.addEventListener('click', () => this.mpJoinRoom());
    $btnFindGame.addEventListener('click', () => this.mpFindGame());
    $btnCopyCode.addEventListener('click', () => this.mpCopyCode());
    $btnLeaveLobby.addEventListener('click', () => this.mpLeaveRoom());
    $btnMpResultsMenu.addEventListener('click', () => this.quitGame());
    $btnMpReplay.addEventListener('click', () => this.mpPlayAgain());
    $btnRematchStart.addEventListener('click', () => this.mpStartGame(this._mpRematchDraft));
    $rematchDeck.addEventListener('change', () => {
      if (!this._mpRematchDraft) return;
      this._mpRematchDraft.emojiSet = $rematchDeck.value;
      // The other players start loading this deck too
      Multiplayer.setDeck($rematchDeck.value).catch(console.warn);
      this.mpPopulateRematchSettings();
    });
    $rematchSymbols.addEventListener('input', () => {
      if (!this._mpRematchDraft) return;
      this._mpRematchDraft.symbolsPerCard = Number($rematchSymbols.value);
      $rematchSymbolsValue.textContent = $rematchSymbols.value;
    });
    $rematchAbilities.addEventListener('change', () => {
      if (this._mpRematchDraft) this._mpRematchDraft.abilitiesEnabled = $rematchAbilities.checked;
    });

    // ===== Ability Events =====
    $screenGame.addEventListener('click', (e) => {
      const $btn = e.target.closest('button-ability');
      if ($btn) this.abilityToggleSelect($btn.key);
    });
    $mpCurrentPlayer.addEventListener('click', () => {
      if (SUPPORT[this.abilitySelected]?.guard) {
        this.abilityUseOnPlayer(auth.currentUser?.uid);
      }
    });
    $mpPlayersList.addEventListener('click', (e) => {
      if (!this.abilitySelected) return;
      const $row = e.target.closest('.mp-player-row');
      if (!$row || !$row.classList.contains('ability-targetable')) return;
      this.abilityUseOnPlayer($row.dataset.uid);
    });

    $toggleSound.addEventListener('change', (e) => {
      AudioManager.setEnabled(e.target.checked);
    });

    if ($playerNameInput) {
      const saveName = () => Profile.updateDisplayName($playerNameInput.value);
      $playerNameInput.addEventListener('blur', saveName);
      $playerNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          $playerNameInput.blur();
        }
      });
    }

    this.bindAvatarPicker();

    if ($timerRange) {
      $timerRange.addEventListener('input', (e) => {
        const nextValue = parseInt(e.target.value, 10);
        if (Number.isNaN(nextValue)) return;
        this.applyTimePerCardSeconds(nextValue);
      });
    }

    if ($selectMaxPlayers && $maxPlayersValue) {
      const updateMaxPlayersValue = () => {
        $maxPlayersValue.textContent = `${$selectMaxPlayers.value}`;
      };

      $selectMaxPlayers.addEventListener('input', updateMaxPlayersValue);
      updateMaxPlayersValue();
    }

    SettingsOptionsManager.bindEvents(this);

    if (!$emojiSetSelect) return;

    $emojiSetSelect.addEventListener('change', (e) => {
      const nextSetKey = e.target.value;
      if (!EMOJI_SETS.find((x) => x.key === nextSetKey)) return;

      this.selectedEmojiSetKey = nextSetKey;
      this.renderDeckIcon();
      localStorage.setItem(EMOJI_SET_STORAGE_KEY, this.selectedEmojiSetKey);
      SettingsOptionsManager.syncControls(this);
      this.renderPreviewCard();
      this.preloadDeck();
    });

    if ($langSelect) {
      $langSelect.addEventListener('change', (e) => {
        setLang(e.target.value, () => this.onLangApplied());
      });
    }
  },

  createFlashOverlay() {
    this.$flashOverlay = document.createElement('div');
    this.$flashOverlay.classList.add('flash-overlay');
    document.body.appendChild(this.$flashOverlay);
  },

  selectMode(mode) {
    this.selectedMode = mode;
    const $radio = $screenModeSelect.querySelector(`input[value="${mode}"]`);
    if ($radio) $radio.checked = true;
  },

  // ===== Dev settings: hidden behind a lock, five taps open it for good =====
  isDevUnlocked() {
    return localStorage.getItem(DEV_UNLOCKED_KEY) === 'true';
  },

  renderDevLock() {
    const isUnlocked = this.isDevUnlocked();
    $tabDev.classList.toggle('locked', !isUnlocked);
    if (isUnlocked) $tabDev.hidden = false;
    $tabDevIcon.src = isUnlocked ? './images/emojis/classic/🔨.png' : './images/emojis/classic/🔒.png';
  },

  tryUnlockDev() {
    if (this.isDevUnlocked()) return true;
    this.devTaps++;
    if (this.devTaps >= DEV_UNLOCK_TAPS) {
      localStorage.setItem(DEV_UNLOCKED_KEY, 'true');
      this.renderDevLock();
    }
    // The lock gives way a bit more with every tap
    const angle = 6 * this.devTaps;
    $tabDevIcon.animate(
      [0, -angle, angle, -angle, 0].map((deg) => ({ transform: `rotate(${deg}deg)` })),
      { duration: 300, easing: 'ease-in-out' },
    );
    return this.isDevUnlocked();
  },

  isNewPlayer() {
    return ![TUTORIAL_OFFERED_KEY, BEST_SCORE_KEY].some((key) => localStorage.getItem(key));
  },

  // Over the menu, only once: before the very first game
  offerTutorial() {
    localStorage.setItem(TUTORIAL_OFFERED_KEY, 'true');
    $screenTutorialOffer.hidden = false;
    $btnOfferTutorial.focus();
  },

  openTutorial($returnTo = $screenStart) {
    this.$tutorialReturnTo = $returnTo;
    localStorage.setItem(TUTORIAL_OFFERED_KEY, 'true');
    this.showScreen($screenTutorial);
    Tutorial.start(this.getLayoutOptions());
  },

  closeTutorial($nextScreen) {
    Tutorial.stop();
    this.showScreen($nextScreen);
  },

  openSettings(returnTo) {
    this._settingsReturnTo = returnTo || null;
    this.devTaps = 0;
    this.renderDevLock();
    $nextDeckNote.hidden = returnTo !== 'game';
    this._layoutBeforeSettings = JSON.stringify(this.getCardLook());
    this.syncSettingsControls();
    this.showScreen($screenSettings);
  },

  closeSettings() {
    if (this._settingsReturnTo === 'game') {
      this._settingsReturnTo = null;
      this.showScreen($screenGame);
      if (JSON.stringify(this.getCardLook()) !== this._layoutBeforeSettings) {
        this.updateCardsLook();
      }
      // Resume solo game if was playing
      if (this.pausedCardElapsed > 0) {
        this.isPlaying = true;
        this.startCardTimer(this.pausedCardElapsed);
        this.pausedCardElapsed = 0;
      }
    } else {
      this.showScreen($screenStart);
    }
  },

  openGameMenu() {
    if (this.isPlaying && !Multiplayer.roomCode) {
      // Solo game — pause timer
      this.pausedCardElapsed = Date.now() - this.cardStartTime;
      this.isPlaying = false;
      this.stopCardTimer();
    }
    $screenGameMenu.hidden = false;
  },

  closeGameMenu() {
    $screenGameMenu.hidden = true;
    // Resume solo game if was paused
    if (this.pausedCardElapsed > 0 && !Multiplayer.roomCode) {
      this.isPlaying = true;
      this.startCardTimer(this.pausedCardElapsed);
      this.pausedCardElapsed = 0;
    }
  },

  startPreviewCycle() {
    if (!$cardPreview || $screenStart.hidden) {
      return;
    }

    this.stopPreviewCycle();
    this.previewCardStartTime = Date.now();
    $cardPreview.updateRingProgress(1);

    const tick = () => {
      if ($screenStart.hidden) {
        this.stopPreviewCycle();
        return;
      }

      const elapsed = Date.now() - this.previewCardStartTime;
      const remaining = Math.max(0, 1 - elapsed / this.timePerCard);

      $cardPreview.updateRingProgress(remaining);

      // The next card waits until the debuff is over
      if (
        remaining <= 0 &&
        !this.isPreviewTransitioning &&
        !isPreviewDebuffed()
      ) {
        this.isPreviewTransitioning = true;
        const exitAnim = $cardPreview.playAnimation('card-exit');

        exitAnim?.finished.then(() => {
          this.renderPreviewCard();
          $cardPreview.playAnimation('card-enter');
          this.previewCardStartTime = Date.now();
          $cardPreview.updateRingProgress(1);
          this.isPreviewTransitioning = false;
        });
      }

      this.previewAnimationFrameId = requestAnimationFrame(tick);
    };

    this.previewAnimationFrameId = requestAnimationFrame(tick);
  },

  stopPreviewCycle() {
    if (this.previewAnimationFrameId !== null) {
      cancelAnimationFrame(this.previewAnimationFrameId);
      this.previewAnimationFrameId = null;
    }
  },

  renderPreviewCard() {
    stopPreviewDebuff();
    const stats = this.getCurrentDeckStats();
    const symbolsPerCard = stats ? stats.symbolsPerCard : 8;
    const previewSymbols = Random.shuffle(this.getCurrentSymbols()).slice(
      0,
      symbolsPerCard,
    );
    $cardPreview.setEmojis(previewSymbols, false, null, this.getLayoutOptions());
  },

  formatElapsedTime(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  },

  // ===== Scoring =====
  calcDifficultyMult() {
    const maxMs = TIME_PER_CARD_MAX_SECONDS * 1000;
    return Math.sqrt(maxMs / this.timePerCard);
  },

  calcSymbolsMult() {
    const symbols = this.getCurrentSymbols(this.soloEmojiSetKey);
    const orders = getValidOrders(symbols.length);
    if (!orders.length) return 1;
    const maxSymbolsPerCard = orders[orders.length - 1].symbolsPerCard;
    const currentSymbolsPerCard =
      this.deck[0]?.length ?? symbolsPerCardForOrder(this.getEffectiveOrder());
    return currentSymbolsPerCard / maxSymbolsPerCard;
  },

  calcCardScore(elapsed, hinted) {
    const difficultyMult = this.calcDifficultyMult();
    const symbolsMult = this.calcSymbolsMult();

    if (hinted) {
      const progressionMult =
        1 + (this.currentCardIndex - 2) * PROGRESSION_BONUS_PER_CARD;
      return Math.round(
        SCORE_HINTED_BASE * difficultyMult * symbolsMult * progressionMult,
      );
    }

    const speedBonus = Math.max(
      0,
      Math.floor((1 - elapsed / this.timePerCard) * SCORE_SPEED_MAX),
    );
    const streakMult =
      1 + Math.min(this.streak, STREAK_CAP) * STREAK_BONUS_PER_LEVEL;
    const progressionMult =
      1 + (this.currentCardIndex - 2) * PROGRESSION_BONUS_PER_CARD;

    return Math.round(
      (SCORE_BASE + speedBonus) *
        difficultyMult *
        symbolsMult *
        streakMult *
        progressionMult,
    );
  },

  calcPenalty() {
    return Math.round(
      SCORE_PENALTY_BASE * this.calcDifficultyMult() * this.calcSymbolsMult(),
    );
  },

  calcTotalMult() {
    const difficultyMult = this.calcDifficultyMult();
    const symbolsMult = this.calcSymbolsMult();
    const streakMult =
      1 + Math.min(this.streak, STREAK_CAP) * STREAK_BONUS_PER_LEVEL;
    const progressionMult =
      1 + (this.currentCardIndex - 2) * PROGRESSION_BONUS_PER_CARD;
    return difficultyMult * symbolsMult * streakMult * progressionMult;
  },

  updateMultiplierDisplay() {
    const mult = this.calcTotalMult();
    $currentMultiplier.textContent = `×${mult.toFixed(1)}`;
  },

  hudBump($el) {
    hudBump($el);
  },

  showScorePopup(points) {
    showScorePopup($screenGame.querySelector('.game-area'), points);
  },

  updateElapsedTime() {
    const elapsed = this.startTime > 0 ? Date.now() - this.startTime : 0;
    $elapsedTime.textContent = this.formatElapsedTime(elapsed);
  },

  flash(feedbackType) {
    flashOverlay(this.$flashOverlay, feedbackType);
  },

  showFeedbackIcon(feedbackType) {
    showFeedbackIcon($feedbackIcon, feedbackType);
  },

  showScreen($screenEl) {
    document
      .querySelectorAll('.screen')
      .forEach(($screen) => ($screen.hidden = true));
    if ($screenEl) $screenEl.hidden = false;
    FriendsUI.handleScreen();

    if ($screenEl !== $screenGameOver && $screenEl !== $screenMpResults) {
      stopConfetti();
    }

    if ($screenEl === $screenStart) {
      this.renderPreviewCard();
      this.startPreviewCycle();
      startAutoPlay($logoIcon, $logoContainer);
    } else {
      this.stopPreviewCycle();
      stopAutoPlay();
      stopPreviewDebuff();
    }
  },

  startGame() {
    AudioManager.resume();

    // A preference changed while paused applies to the next match.
    this.soloEmojiSetKey = this.selectedEmojiSetKey;
    const { deck } = buildDeck(
      Random.shuffle(this.getCurrentSymbols()),
      this.getEffectiveOrder() + 1,
    );
    this.deck = Random.shuffle(deck);

    // Limit to totalCardsInGame + 1 cards (need pairs)
    this.deck = this.deck.slice(0, this.totalCardsInGame + 1);

    this.currentCardIndex = 2;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.hintedCurrentCard = false;
    this.startTime = Date.now();
    this.pausedCardElapsed = 0;
    this.isPlaying = true;
    this.isInputLocked = false;

    $currentScore.textContent = '0';
    $currentStreak.textContent = '0';
    this.updateMultiplierDisplay();
    this.updateElapsedTime();

    // Set up first pair + buffer
    this.topCard = this.deck[0];
    this.bottomCard = this.deck[1];
    this.bufferCard =
      this.currentCardIndex < this.deck.length
        ? this.deck[this.currentCardIndex]
        : null;

    // Assign initial card roles
    this.$deck = $cardA;
    this.$buffer = $cardB;
    this.$player = $cardC;
    this.assignCardRoles();

    this.renderCards();
    this.updateCardsRemaining();
    this.startCardTimer();
    this.showScreen($screenGame);
    this.mpToggleHud(false);
  },

  // ===== Card Layout Helpers =====

  // Dev options: they may change in the middle of a match
  getCardLook() {
    return {
      rotationRangeDegrees: this.iconRotationDegrees,
      rotateCard: this.rotateCard,
      rotateByPosition: this.rotateByPosition,
      useCustomEmojiImages: this.useCustomEmojiRender,
    };
  },

  getLayoutOptions(emojiSetKey = this.selectedEmojiSetKey) {
    return { ...this.getCardLook(), emojiSetKey };
  },

  // The deck of the match stays. A running debuff goes on over the new symbols.
  updateCardsLook() {
    this.clearFriendHint();
    this.effects.cancelAnimations();
    [this.$deck, this.$buffer, this.$player].forEach(($card) =>
      $card.updateLayout(this.getCardLook()),
    );
    this.effects.attach();
  },

  getSymbolClickHandler() {
    return (symbol, $el) => this.handleSymbolClick(symbol, $el);
  },

  assignCardRoles() {
    assignCardRoles(this);
    this.guard.attachRing();
  },

  renderCards() {
    const onSymbolClick = this.getSymbolClickHandler();
    const layoutOptions = this.getLayoutOptions(this.soloEmojiSetKey);

    this.$deck.setEmojis(this.topCard, true, onSymbolClick, layoutOptions);
    this.$player.setEmojis(this.bottomCard, true, onSymbolClick, layoutOptions);

    // Pre-render buffer card (hidden behind deck)
    if (this.bufferCard) {
      this.$buffer.setEmojis(
        this.bufferCard,
        true,
        onSymbolClick,
        layoutOptions,
      );
    }

    this.$deck.playAnimation('card-enter');
    this.$player.playAnimation('card-enter');
  },

  // ===== Unified Card Transition =====
  // Shared flow for solo and multiplayer card transitions.
  // Buffer must already have its content set before calling.
  transitionCards({ flyDirection = 'down', onBeforeFly, onSwapRoles }) {
    revealBufferOverDeck(this.$buffer, this.$deck);
    onBeforeFly?.();

    const $flyingCard = this.$deck;
    const animation =
      flyDirection === 'down'
        ? flyCardDown($flyingCard, this.$player)
        : flyCardOffScreen($flyingCard);

    const session = this.mpSession;
    return animation.finished.then(() => {
      if (session !== this.mpSession) {
        animation.cancel();
        return;
      }
      onSwapRoles();
      this.assignCardRoles();
      animation.cancel();
    });
  },

  transitionToNextCards() {
    this.transitionCards({
      flyDirection: 'down',
      onSwapRoles: () => {
        // Rotate roles: deck→player, buffer→deck, player→buffer
        const prevDeck = this.$deck;
        const prevBuffer = this.$buffer;
        const prevPlayer = this.$player;
        this.$player = prevDeck;
        this.$deck = prevBuffer;
        this.$buffer = prevPlayer;

        // Update card data
        this.bottomCard = this.topCard;
        this.topCard = this.bufferCard;
        this.bufferCard =
          this.currentCardIndex < this.deck.length
            ? this.deck[this.currentCardIndex]
            : null;

        // Pre-render next card on the hidden buffer (no flicker!)
        if (this.bufferCard) {
          const onSymbolClick = this.getSymbolClickHandler();
          const layoutOptions = this.getLayoutOptions(this.soloEmojiSetKey);
          this.$buffer.setEmojis(
            this.bufferCard,
            true,
            onSymbolClick,
            layoutOptions,
          );
        }
      },
    }).then(() => {
      this.updateCardsRemaining();
      this.startCardTimer();
      this.isInputLocked = false;
    });
  },

  handleSymbolClick(symbol, $el) {
    if (!this.isPlaying || this.isInputLocked) return;

    const commonSymbol = findCommonSymbol(this.topCard, this.bottomCard);

    if (symbol === commonSymbol) {
      this.isInputLocked = true;

      // Correct!
      $el.classList.add(FEEDBACK_CORRECT);
      this.flash(FEEDBACK_CORRECT);
      this.showFeedbackIcon(FEEDBACK_CORRECT);
      AudioManager.play(FEEDBACK_CORRECT);

      // Score based on remaining time, difficulty, streak, progression
      const elapsed = Date.now() - this.cardStartTime;
      const cardPoints = this.calcCardScore(elapsed, this.hintedCurrentCard);
      this.score += cardPoints;
      $currentScore.textContent = this.score;
      this.hudBump($currentScore);
      this.showScorePopup(cardPoints);

      // Streak: only grows on clean (not hinted) cards
      if (this.hintedCurrentCard) {
        this.streak = 0;
      } else {
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      }
      $currentStreak.textContent = this.streak;
      this.hudBump($currentStreak);
      this.hintedCurrentCard = false;
      this.updateMultiplierDisplay();
      this.hudBump($currentMultiplier);

      // Next card
      this.currentCardIndex++;
      if (this.currentCardIndex >= this.deck.length && !this.bufferCard) {
        // No buffer card left — game over after this match!
        setTimeout(() => this.endGame(true), 400);
      } else {
        this.transitionToNextCards();
      }
    } else {
      // Wrong!
      $el.classList.add(FEEDBACK_WRONG);
      this.flash(FEEDBACK_WRONG);
      this.showFeedbackIcon(FEEDBACK_WRONG);
      AudioManager.play(FEEDBACK_WRONG);

      shakeCard($el);

      // Penalty + streak reset
      const penalty = this.calcPenalty();
      this.score -= penalty;
      $currentScore.textContent = this.score;
      this.hudBump($currentScore);
      this.showScorePopup(-penalty);

      this.streak = 0;
      $currentStreak.textContent = this.streak;
      this.hudBump($currentStreak);
      this.hintedCurrentCard = true;
      this.updateMultiplierDisplay();
      this.hudBump($currentMultiplier);

      if (this.showHintOnWrong) {
        this.highlightCommonSymbol();
      }
      setTimeout(() => {
        $el.classList.remove(FEEDBACK_WRONG);
        this.clearHints();
      }, 1200);
    }
  },

  highlightCommonSymbol() {
    const commonSymbol = findCommonSymbol(this.topCard, this.bottomCard);
    if (!commonSymbol) return;
    document.querySelectorAll('.emoji-item').forEach(($el) => {
      if ($el.dataset.symbol === commonSymbol) {
        $el.classList.add('hint');
      }
    });
  },

  clearHints() {
    document.querySelectorAll('.emoji-item.hint').forEach(($el) => {
      $el.classList.remove('hint');
    });
  },

  startCardTimer(initialElapsed = 0) {
    this.cardStartTime = Date.now() - initialElapsed;
    this.stopCardTimer();

    const initialRemaining = Math.max(0, 1 - initialElapsed / this.timePerCard);
    $timerFill.style.width = `${roundUiNumber(initialRemaining * 100)}%`;
    $timerFill.classList.remove('warning');
    if (initialRemaining < 0.3) {
      $timerFill.classList.add('warning');
    }

    this.$deck.updateRingProgress(initialRemaining);
    this.$player.updateRingProgress(initialRemaining);

    const tick = () => {
      if (!this.isPlaying) {
        this.timerAnimationFrameId = null;
        return;
      }

      const elapsed = Date.now() - this.cardStartTime;
      const remaining = Math.max(0, 1 - elapsed / this.timePerCard);
      this.updateElapsedTime();

      $timerFill.style.width = `${roundUiNumber(remaining * 100)}%`;
      this.$deck.updateRingProgress(remaining);
      this.$player.updateRingProgress(remaining);

      if (remaining < 0.3) {
        $timerFill.classList.add('warning');
      }

      if (remaining <= 0) {
        // Time's up for this card — game over
        this.stopCardTimer();
        this.highlightCommonSymbol();
        setTimeout(() => this.endGame(false), 1200);
        return;
      }

      this.timerAnimationFrameId = requestAnimationFrame(tick);
    };

    this.timerAnimationFrameId = requestAnimationFrame(tick);
  },

  stopCardTimer() {
    if (this.timerAnimationFrameId !== null) {
      cancelAnimationFrame(this.timerAnimationFrameId);
      this.timerAnimationFrameId = null;
    }
  },

  updateCardsRemaining() {
    const total = Math.max(0, this.deck.length - 1);
    const done = Math.max(0, this.currentCardIndex - 2);
    $cardsRemaining.textContent = `${done} / ${total}`;
  },

  quitGame() {
    clearTimeout(this._mpLetsPlayTimer);
    this._mpLetsPlayTimer = null;
    Multiplayer.onRoomUpdate = null;
    this.isPlaying = false;
    this.isInputLocked = false;
    this.stopCardTimer();
    this.pausedCardElapsed = 0;
    this.mpToggleHud(false);
    $mpPlayersPanel.hidden = true;
    $abilitiesPanel.hidden = true;
    this.mpStopGameEffects();
    $screenGameMenu.hidden = true;

    // Leave multiplayer room if in one
    if (Multiplayer.roomCode) {
      Multiplayer.leaveRoom();
    }
    localStorage.removeItem(MP_ROOM_CODE_KEY);

    this.showScreen($screenStart);
  },

  endGame(won) {
    this.isPlaying = false;
    this.isInputLocked = false;
    this.stopCardTimer();
    $screenGameMenu.hidden = true;

    const elapsedMs = Date.now() - this.startTime;

    $gameOverTitle.textContent = won ? t('gameover.win') : t('gameover.lose');
    $finalScore.textContent = this.score;
    $finalTime.textContent = this.formatElapsedTime(elapsedMs);
    $finalStreak.textContent = this.bestStreak;

    // Best score from localStorage
    const bestKey = BEST_SCORE_KEY;
    const prevBest = parseInt(localStorage.getItem(bestKey) || '0', 10);
    if (this.score > prevBest) {
      localStorage.setItem(bestKey, this.score.toString());
    }
    $finalBest.textContent = Math.max(this.score, prevBest);

    // Submit to leaderboard
    Leaderboard.submitScore({
      score: this.score,
      timeMs: elapsedMs,
      bestStreak: this.bestStreak,
      timePerCardMs: this.timePerCard,
      cardsPlayed: this.currentCardIndex - 2,
      symbolsPerCard: this.deck[0].length,
      emojiSet: this.soloEmojiSetKey,
    });

    AudioManager.play('gameover');
    this.showScreen($screenGameOver);
    this.showMyPlace();
    if (won) launchConfetti();
  },

  // My place among the closest rivals, instead of the leaderboard button
  async showMyPlace() {
    const game = this.startTime;
    $gameOverPlaceList.replaceChildren();
    $gameOverPlace.hidden = true;
    $btnGameOverLeaderboard.hidden = false;
    const result = await Leaderboard.renderMyPlace($gameOverPlaceList);
    if (!result || game !== this.startTime) return; // offline or the next game
    $gameOverPlace.classList.toggle('lb-place--record', result.isRecord);
    $gameOverPlaceTitle.hidden = result.isRecord;
    $gameOverRecordTitle.hidden = !result.isRecord;
    $gameOverPlace.hidden = false;
    $btnGameOverLeaderboard.hidden = true;
  },

  resetProgress() {
    localStorage.removeItem(BEST_SCORE_KEY);
    $screenResetConfirm.hidden = true;
  },

  showLeaderboard($returnTo) {
    this.$leaderboardReturnTo = $returnTo;
    this.showScreen($screenLeaderboard);
    Leaderboard.render();
  },

  // ===== Friends =====
  initFriends() {
    FriendsUI.init({
      invite: (uid) => this.mpInviteFriend(uid),
      join: (roomCode) => this.mpJoinInvite(roomCode),
      isPlaying: () =>
        this.isPlaying || !$screenGame.hidden || !$screenTutorial.hidden,
      usePictures: () => this.useCustomEmojiRender,
    });
  },

  showFriends($returnTo) {
    this.$friendsReturnTo = $returnTo;
    this.showScreen($screenFriends);
    FriendsUI.open();
  },

  // From the lobby into the same room, from the menu into a new one for two.
  // Returns false if there is another match to finish first
  async mpInviteFriend(uid) {
    if (!Multiplayer.roomCode || $screenLobby.hidden) {
      const isInRoom = await this.mpCheckActiveGame();
      if (isInRoom && $screenLobby.hidden) return false;
      if (!isInRoom) await this.mpOpenRoom({ maxPlayers: 2, autoMatchmaking: false });
    }
    await Friends.invite(uid, Multiplayer.roomCode);
    return true;
  },

  // Returns the key of the error, or null
  async mpJoinInvite(roomCode) {
    if (Multiplayer.roomCode === roomCode) return null;
    try {
      if (Multiplayer.roomCode) await this.mpLeaveRoom();
      localStorage.removeItem(MP_ROOM_CODE_KEY);
      this.mpEnterLobby(await Multiplayer.joinRoom(roomCode));
      return null;
    } catch (err) {
      console.log('🎮 Invite error:', err.message);
      return MP_JOIN_ERRORS[err.message] || 'friends.inviteFailed';
    }
  },

  // ===== Avatar Picker =====
  avatarPhoto: null, // stays in the grid after an emoji has been chosen

  renderAvatarPicker() {
    this.avatarPhoto = Profile.avatarImage ?? this.avatarPhoto;

    const addItem = (emoji, image) => {
      const $btn = document.createElement('button');
      $btn.className = 'avatar-picker-item';
      if (image) {
        $btn.dataset.photo = '';
        $btn.setAttribute('aria-label', t('avatar.mine'));
      } else {
        $btn.dataset.emoji = emoji;
      }
      $btn.innerHTML = renderAvatarHtml(emoji, this.useCustomEmojiRender, image);
      $avatarGrid.append($btn);
    };

    $avatarGrid.innerHTML = '';
    if (this.avatarPhoto) addItem(null, this.avatarPhoto);
    EMOJIS_CLASSIC.forEach((emoji) => addItem(emoji));
    this.showCurrentAvatar();
  },

  showCurrentAvatar() {
    const { avatar, avatarImage } = Profile;
    $avatarCurrent.innerHTML = renderAvatarHtml(
      avatar,
      this.useCustomEmojiRender,
      avatarImage,
    );
    for (const $btn of $avatarGrid.children) {
      const isSelected = avatarImage
        ? $btn.dataset.photo !== undefined
        : $btn.dataset.emoji === avatar;
      $btn.classList.toggle('avatar-picker-item--selected', isSelected);
    }
  },

  bindAvatarPicker() {
    $avatarGrid.addEventListener('click', (e) => {
      const $btn = e.target.closest('.avatar-picker-item');
      if (!$btn) return;

      this.showAvatarError(null);
      if ($btn.dataset.photo !== undefined) {
        this.saveAvatarPhoto(this.avatarPhoto);
      } else {
        Profile.updateAvatar($btn.dataset.emoji);
        this.showCurrentAvatar();
      }
    });

    $btnAvatarUpload.addEventListener('click', () => $avatarFile.click());
    $avatarFile.addEventListener('change', async () => {
      const [file] = $avatarFile.files;
      $avatarFile.value = ''; // the same file may be chosen again
      if (!file) return;

      this.showAvatarError(null);
      try {
        const image = await editAvatarImage(file);
        if (image) await this.saveAvatarPhoto(image);
      } catch (err) {
        console.error('👤 avatar image failed', err);
        this.showAvatarError('avatar.badFile');
      }
    });
  },

  async saveAvatarPhoto(image) {
    const saving = Profile.updateAvatarImage(image);
    this.renderAvatarPicker();
    if (!(await saving)) this.showAvatarError('avatar.notSaved');
  },

  showAvatarError(key) {
    $avatarError.hidden = !key;
    $avatarError.textContent = key ? t(key) : '';
  },

  // ===== Multiplayer Methods =====
  async mpCreateRoom() {
    // If already in a game, rejoin instead
    if (await this.mpCheckActiveGame()) return;

    try {
      const maxPlayers = parseInt($selectMaxPlayers.value, 10) || 2;
      const autoMatchmaking = $toggleAutoMatch.checked;

      await this.mpOpenRoom({ maxPlayers, autoMatchmaking });
    } catch (err) {
      console.log('🎮 Create room error:', err);
      if (err.message === 'ROOM_CODE_UNAVAILABLE') {
        $lobbyStatus.textContent = t('mp.roomCodeUnavailable');
      }
    }
  },

  async mpOpenRoom({ maxPlayers, autoMatchmaking }) {
    const roomCode = await Multiplayer.createRoom({
      maxPlayers,
      autoMatchmaking,
      lang: getLang(),
      emojiSet: this.selectedEmojiSetKey,
      abilitiesEnabled: $toggleMpAbilities.checked,
    });
    this.mpEnterLobby(roomCode);
  },

  async mpJoinRoom() {
    // If already in a game, rejoin instead
    if (await this.mpCheckActiveGame()) return;

    const code = normalizeRoomCode($inputRoomCode.value);
    if (!code) {
      $lobbyStatus.textContent = t('mp.roomNotFound');
      return;
    }

    try {
      const joinedCode = await Multiplayer.joinRoom(code);
      this.mpEnterLobby(joinedCode);
    } catch (err) {
      console.log('🎮 Join error:', err.message);
      const msgKey = MP_JOIN_ERRORS[err.message];
      if (msgKey) $lobbyStatus.textContent = t(msgKey);
    }
  },

  async mpFindGame() {
    // If already in a game, rejoin instead
    if (await this.mpCheckActiveGame()) return;

    try {
      $lobbyStatus.textContent = t('leaderboard.loading');
      const roomCode = await Multiplayer.findRoom();
      if (roomCode) {
        this.mpEnterLobby(roomCode);
      } else {
        // No rooms found — create one with autoMatchmaking
        $toggleAutoMatch.checked = true;
        await this.mpCreateRoom();
      }
    } catch (err) {
      console.log('🎮 Find game error:', err);
    }
  },

  async mpRefreshRoomStats() {
    try {
      const { total, available } = await Multiplayer.getRoomStats();
      $roomStatsCount.textContent = `${available} / ${total}`;
    } catch {
      $roomStatsCount.textContent = '–';
    }
  },

  mpEnterLobby(roomCode, roomData = null) {
    this.mpSession++;
    this._mpStartingGame = false;
    clearTimeout(this._mpLetsPlayTimer);
    this._mpLetsPlayShowing = false;
    this._mpLetsPlayTimer = null;
    this._mpLobbyPrevUids = new Set();
    this._mpRematchDraft = null;
    this._mpStartingRequest = false;
    this._mpConnectedCount = 0;
    this._mpReplayPending = false;
    $rematchSettings.hidden = true;
    $lobbyAbilityMode.hidden = true;
    $countdownOverlay.hidden = true;
    $lobbyLetsPlay.hidden = true;
    this.showScreen($screenLobby);
    $lobbyRoomCode.textContent = roomCode;
    $inputRoomCode.value = '';
    localStorage.setItem(MP_ROOM_CODE_KEY, roomCode);

    Multiplayer.onRoomUpdate = (data) => this.mpRenderLobby(data);
    Multiplayer.onPlayerLeft = (uid) => {
      console.log('🎮 Player timed out:', uid);
    };
    if (roomData) this.mpRenderLobby(roomData);
    else {
      const session = this.mpSession;
      Multiplayer.getRoomData().then(data => {
        if (session === this.mpSession && Multiplayer.roomCode === roomCode &&
            !$screenLobby.hidden) this.mpRenderLobby(data);
      }).catch(console.warn);
    }
  },

  mpPopulateRematchSettings() {
    const draft = this._mpRematchDraft;
    if (!draft) return;
    $rematchDeck.replaceChildren(...EMOJI_SETS.map(set => {
      const option = document.createElement('option');
      option.value = set.key;
      option.textContent = t('emojiSet.' + set.key);
      return option;
    }));
    $rematchDeck.value = draft.emojiSet;
    const orders = getValidOrders(this.getCurrentSymbols(draft.emojiSet).length);
    const valid = orders.map(order => order.symbolsPerCard);
    if (!valid.includes(draft.symbolsPerCard)) draft.symbolsPerCard = valid.at(-1);
    $rematchSymbols.min = valid[0];
    $rematchSymbols.max = valid.at(-1);
    $rematchSymbols.step = 1;
    $rematchSymbols.value = draft.symbolsPerCard;
    $rematchSymbolsValue.textContent = draft.symbolsPerCard;
    $rematchAbilities.checked = draft.abilitiesEnabled !== false;
  },

  mpRenderLobby(roomData) {
    if (!roomData) return;
    if (roomData.status === 'playing') {
      clearTimeout(this._mpLetsPlayTimer);
      this._mpLetsPlayTimer = null;
      $lobbyLetsPlay.hidden = true;
      this.mpStartPlaying(roomData);
      return;
    }
    if (roomData.status !== 'waiting' || this._mpLetsPlayShowing) return;

    const currentUid = auth?.currentUser?.uid;
    const players = roomData.players || {};
    const maxPlayers = roomData.maxPlayers || 2;

    // Sort: host first, then by joinedAt
    const playerEntries = Object.entries(players).sort(([uidA], [uidB]) => {
      if (uidA === roomData.hostUid) return -1;
      if (uidB === roomData.hostUid) return 1;
      return (players[uidA].joinedAt || 0) - (players[uidB].joinedAt || 0);
    });

    FriendsUI.setLobby(playerEntries.length < maxPlayers);

    // Detect new and removed players
    const currentUids = new Set(playerEntries.map(([uid]) => uid));
    const prevUids = this._mpLobbyPrevUids || new Set();
    const newUids = new Set(
      [...currentUids].filter((uid) => !prevUids.has(uid)),
    );
    const removedUids = new Set(
      [...prevUids].filter((uid) => !currentUids.has(uid)),
    );
    this._mpLobbyPrevUids = currentUids;

    // Animate out removed players before rebuilding
    if (removedUids.size > 0) {
      const $$existing = $lobbyPlayersList.querySelectorAll(
        '.lobby-player[data-uid]',
      );
      const animations = [];
      $$existing.forEach(($row) => {
        if (removedUids.has($row.dataset.uid)) {
          const anim = $row.animate(
            [
              { opacity: 1, transform: 'translateX(0px)' },
              { opacity: 0, transform: 'translateX(-40px)' },
            ],
            { duration: 250, easing: 'ease-in', fill: 'forwards' },
          );
          animations.push(anim.finished);
        }
      });
      Promise.all(animations).then(() =>
        this._mpBuildLobbyList(
          roomData,
          playerEntries,
          maxPlayers,
          currentUid,
          newUids,
        ),
      );
    } else {
      this._mpBuildLobbyList(
        roomData,
        playerEntries,
        maxPlayers,
        currentUid,
        newUids,
      );
    }

    // Update status text
    const connectedCount = playerEntries.filter(([, p]) => p.connected).length;
    this._mpConnectedCount = connectedCount;
    $lobbyStatus.textContent =
      t('mp.waitingPlayers') + ` (${connectedCount}/${maxPlayers})`;

    this.preloadDeck(roomData.settings?.emojiSet, roomData.settings?.abilitiesEnabled !== false);
    $lobbyAbilityMode.hidden = !!roomData.rematch;
    $lobbyAbilityMode.textContent = t(roomData.settings?.abilitiesEnabled === false ? 'mp.abilitiesOff' : 'mp.abilitiesOn');

    if (roomData.rematch) {
      // Keep the lobby open until the host has chosen the next match's settings.
      clearTimeout(this._mpLetsPlayTimer);
      this._mpLetsPlayTimer = null;
      $rematchSettings.hidden = !Multiplayer.isHost;
      if (Multiplayer.isHost) {
        if (!this._mpRematchDraft) {
          const emojiSet = EMOJI_SETS.some(set => set.key === roomData.settings?.emojiSet)
            ? roomData.settings.emojiSet : this.selectedEmojiSetKey;
          this._mpRematchDraft = {
            emojiSet, symbolsPerCard: roomData.settings?.symbolsPerCard || 8,
            abilitiesEnabled: roomData.settings?.abilitiesEnabled !== false,
          };
          this.mpPopulateRematchSettings();
        }
        const ready = connectedCount >= 2;
        $btnRematchStart.disabled = !ready || this._mpStartingRequest;
        if (ready) $lobbyStatus.textContent = t('mp.ready') + ` (${connectedCount}/${maxPlayers})`;
      } else {
        this._mpRematchDraft = null;
        $lobbyStatus.textContent = t('mp.hostSettings');
      }
      return;
    }

    // Auto-start when room is full — show "Let's Play!" for everyone
    if (
      connectedCount >= maxPlayers &&
      roomData.status === 'waiting' &&
      !this._mpLetsPlayTimer &&
      !this._mpLetsPlayShowing
    ) {
      const session = this.mpSession;
      this._mpLetsPlayTimer = setTimeout(() => {
        this._mpLetsPlayTimer = null;
        if (session !== this.mpSession || $screenLobby.hidden) return;
        this.mpShowLetsPlay(() => {
          if (session === this.mpSession && Multiplayer.isHost && !$screenLobby.hidden) this.mpStartGame();
        });
      }, 2000);
    }

    // Cancel timer if room is no longer full
    if (connectedCount < maxPlayers && this._mpLetsPlayTimer) {
      clearTimeout(this._mpLetsPlayTimer);
      this._mpLetsPlayTimer = null;
    }

  },

  _mpBuildLobbyList(roomData, playerEntries, maxPlayers, currentUid, newUids) {
    $lobbyPlayersList.innerHTML = '';

    playerEntries.forEach(([playerUid, playerData]) => {
      const $row = document.createElement('div');
      $row.className = 'lobby-player';
      $row.dataset.uid = playerUid;
      if (playerUid === currentUid) $row.classList.add('lobby-player--me');
      if (!playerData.connected)
        $row.classList.add('lobby-player--disconnected');

      const isHost = playerUid === roomData.hostUid;
      const avatarHtml = renderAvatarHtml(
        playerData.avatar,
        this.useCustomEmojiRender,
        playerData.avatarImage,
      );
      const statusEmoji = !playerData.connected ? '🔌' : '✅';
      const statusClass = !playerData.connected
        ? 'status-disconnected'
        : 'status-ready';
      const statusText = !playerData.connected
        ? t('mp.disconnected')
        : t('mp.ready');

      $row.innerHTML = `
        <span class="lobby-player-avatar">${avatarHtml}</span>
        ${isHost ? '<span class="lobby-player-crown">👑</span>' : ''}
        <span class="lobby-player-name">${escapeHtml(playerData.displayName || t('player.anonymous'))}</span>
        <span class="lobby-player-status ${statusClass}">${statusEmoji} ${statusText}</span>
      `;

      $lobbyPlayersList.appendChild($row);

      // Animate new players in
      if (newUids.has(playerUid)) {
        $row.animate(
          [
            { opacity: 0, transform: 'translateX(40px)' },
            { opacity: 1, transform: 'translateX(0)' },
          ],
          { duration: 300, easing: 'ease-out' },
        );
      }
    });

    // Empty slots
    const emptySlots = maxPlayers - playerEntries.length;
    for (let i = 0; i < emptySlots; i++) {
      const $row = document.createElement('div');
      $row.className = 'lobby-player lobby-player--empty';
      $row.innerHTML = `
        <span class="lobby-player-avatar"><span class="avatar-emoji">👤</span></span>
        <span class="lobby-player-name">${t('mp.emptySlot')}</span>
      `;
      $lobbyPlayersList.appendChild($row);
    }
  },

  mpShowLetsPlay(onComplete) {
    this._mpLetsPlayShowing = true;
    const $overlay = $lobbyLetsPlay;
    const $text = $overlay.querySelector('.lobby-letsplay-text');
    $overlay.hidden = false;

    $text
      .animate(
        [
          { transform: 'scale(0.3)', opacity: 0 },
          { transform: 'scale(1.1)', opacity: 1, offset: 0.3 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 600, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => {
        setTimeout(() => {
          $overlay.hidden = true;
          this._mpLetsPlayShowing = false;
          onComplete();
        }, 1200);
      });
  },

  async mpStartGame(draft = null) {
    if (!Multiplayer.isHost || this._mpStartingRequest) return;
    this._mpStartingRequest = true;
    $btnRematchStart.disabled = true;
    const code = Multiplayer.roomCode;
    try {
      const emojiSet = draft?.emojiSet || this.selectedEmojiSetKey;
      const symbolsPerCard = draft?.symbolsPerCard || this.getEffectiveOrder() + 1;
      const started = await Multiplayer.startGame(
        Random.shuffle(this.getCurrentSymbols(emojiSet)),
        symbolsPerCard,
        emojiSet,
        draft?.abilitiesEnabled,
      );
      if (!started && Multiplayer.roomCode === code && !$screenLobby.hidden) {
        $lobbyStatus.textContent = t('mp.restartError');
      }
    } catch (err) {
      console.log('🎮 Start game error:', err.message);
      if (Multiplayer.roomCode === code && !$screenLobby.hidden) $lobbyStatus.textContent = t('mp.restartError');
    } finally {
      this._mpStartingRequest = false;
      if (Multiplayer.roomCode === code && !$screenLobby.hidden) {
        $btnRematchStart.disabled = this._mpConnectedCount < 2;
      }
    }
  },

  mpToggleHud(isMultiplayer) {
    const $hudPanel = document.querySelector('.hud-panel');
    if ($hudPanel) $hudPanel.hidden = isMultiplayer;

    $timerBar.hidden = isMultiplayer;
    $mpPlayersPanel.hidden = !isMultiplayer;
    $mpCurrentPlayer.hidden = !isMultiplayer;
    $supportPanel.hidden = !isMultiplayer || !this.mpAbilitiesEnabled;
    $abilitiesPanel.hidden = !isMultiplayer || !this.mpAbilitiesEnabled;
  },

  mpSetRoomAbilityMode(roomData) {
    // Rooms created by older versions retain their original abilities.
    this.mpAbilitiesEnabled = roomData.settings?.abilitiesEnabled !== false;
  },

  mpCanUseAbilities() {
    return this.mpAbilitiesEnabled && this.isPlaying && !!Multiplayer.roomCode;
  },

  async mpTryRejoin() {
    const savedRoom = localStorage.getItem(MP_ROOM_CODE_KEY);
    if (!savedRoom) return;

    try {
      const roomData = await Multiplayer.rejoinRoom(savedRoom);
      console.log('🎮 Rejoin successful, status:', roomData.status);

      if (roomData.status === 'playing') {
        this.mpRejoinGame(roomData);
        return true;
      } else if (roomData.status === 'waiting') {
        this.mpEnterLobby(savedRoom, roomData);
        return true;
      } else if (roomData.status === 'finished') {
        this.mpOpenSavedResults(roomData);
        return true;
      }
    } catch (err) {
      console.log('🎮 Rejoin failed:', err.message);
      localStorage.removeItem(MP_ROOM_CODE_KEY);
    }
    return false;
  },

  async mpCheckActiveGame() {
    const savedRoom = localStorage.getItem(MP_ROOM_CODE_KEY);
    if (!savedRoom) return false;

    try {
      const roomData = await Multiplayer.rejoinRoom(savedRoom);
      if (roomData.status === 'playing') {
        this.mpRejoinGame(roomData);
      } else if (roomData.status === 'waiting') {
        this.mpEnterLobby(savedRoom, roomData);
      } else if (roomData.status === 'finished') {
        this.mpOpenSavedResults(roomData);
      }
      return true;
    } catch {
      localStorage.removeItem(MP_ROOM_CODE_KEY);
      return false;
    }
  },

  mpRejoinGame(roomData) {
    this.mpSession++;
    this.mpLastRenderedRound = -1;
    this.mpMatchStartedAt = roomData.game?.startedAt;
    this.mpLastPopupRound = -1;
    this.mpLastPlayerCard = null;
    this.mpLastWrongTaps = {};
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.startTime = Date.now();

    // Assign card roles (lost on page reload)
    this.$deck = $cardA;
    this.$buffer = $cardB;
    this.$player = $cardC;
    this.assignCardRoles();

    this.showScreen($screenGame);
    $countdownOverlay.hidden = true;
    this.preloadDeck(roomData.settings?.emojiSet, roomData.settings?.abilitiesEnabled !== false);
    this.mpSetRoomAbilityMode(roomData);
    this.mpToggleHud(true);

    $mpPlayersPanel.hidden = false;
    this.mpRenderPlayersList(roomData);

    this.abilityResetAll();

    // Jump straight into the game — no countdown
    this.isPlaying = true;
    this.isInputLocked = false;
    this._mpStartingGame = false;

    this.mpRenderCards(roomData);
    this.mpListenAbilities();

    Multiplayer.onRoomUpdate = data => this.mpHandlePlayingUpdate(data);

    console.log('🎮 Rejoined active game');
  },

  mpStartPlaying(roomData) {
    // Prevent re-entry if already started
    if (this._mpStartingGame) return;
    this._mpStartingGame = true;
    this._mpRematchDraft = null;
    this._mpLetsPlayShowing = false;
    this._mpLatestRoomData = roomData;

    this.mpSession++;
    this.mpLastRenderedRound = -1;
    this.mpMatchStartedAt = roomData.game?.startedAt;
    this.mpLastPopupRound = -1;
    this.mpLastPlayerCard = null;
    this.mpLastWrongTaps = {};
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.startTime = Date.now();
    this.isInputLocked = true;

    // Assign card roles for multiplayer (no buffer needed)
    this.$deck = $cardA;
    this.$buffer = $cardB;
    this.$player = $cardC;
    this.assignCardRoles();

    this.showScreen($screenGame);
    $countdownOverlay.hidden = true;
    this.preloadDeck(roomData.settings?.emojiSet, roomData.settings?.abilitiesEnabled !== false);
    this.mpSetRoomAbilityMode(roomData);
    this.mpToggleHud(true);

    // Show player list panel
    $mpPlayersPanel.hidden = false;
    this.mpRenderPlayersList(roomData);

    // Show abilities panel
    this.abilityResetAll();

    // Keep the latest snapshot while the countdown is running.
    const session = this.mpSession;
    Multiplayer.onRoomUpdate = data => {
      if (data) this._mpLatestRoomData = data;
    };
    this.mpShowCountdown(() => {
      if (session !== this.mpSession || !Multiplayer.roomCode) return;
      this.isPlaying = true;
      this.isInputLocked = false;
      this._mpStartingGame = false;

      Multiplayer.onRoomUpdate = data => this.mpHandlePlayingUpdate(data);
      const latest = this._mpLatestRoomData || roomData;
      this.mpMatchStartedAt = latest.game?.startedAt;
      this.mpSetRoomAbilityMode(latest);
      this.mpToggleHud(true);
      if (latest.status === 'playing') this.mpListenAbilities();
      this.mpHandlePlayingUpdate(latest);
    });
  },

  mpHandlePlayingUpdate(data) {
    if (!data) return;
    if (data.status === 'waiting' && data.rematch) {
      this.isPlaying = false;
      this.mpStopGameEffects();
      this.mpEnterLobby(Multiplayer.roomCode, data);
      return;
    }
    if (data.status !== 'finished' && data.status !== 'playing') return;
    this.mpRenderPlayersList(data);
    this.mpShowRoundPopup(data);
    if (data.status === 'finished') {
      this.mpFinishAfterTransition(data);
      return;
    }
    this.mpShowWrongTapPopup(data);
    this.mpRenderCards(data);
  },

  mpShowCountdown(onComplete) {
    const $overlay = $countdownOverlay;
    const $number = $countdownNumber;
    $overlay.hidden = false;

    const steps = ['3', '2', '1', t('game.go')];
    const session = this.mpSession;
    let index = 0;

    const showNext = () => {
      if (session !== this.mpSession) return;
      if (index >= steps.length) {
        $overlay.hidden = true;
        onComplete();
        return;
      }

      $number.textContent = steps[index];
      $number
        .animate(
          [
            { transform: 'scale(0.3)', opacity: 0 },
            { transform: 'scale(1.1)', opacity: 1, offset: 0.4 },
            { transform: 'scale(1)', opacity: 1, offset: 0.6 },
            { transform: 'scale(1)', opacity: 0 },
          ],
          { duration: 800, easing: 'ease-out', fill: 'forwards' },
        )
        .finished.then(() => {
          index++;
          showNext();
        });
    };

    showNext();
  },

  // After an option that changes how the rivals look
  async mpRefreshPlayers() {
    if (!Multiplayer.roomCode) return;
    const session = this.mpSession;
    const roomData = await Multiplayer.getRoomData();
    if (session === this.mpSession && this.isPlaying) this.mpRenderPlayersList(roomData);
  },

  mpRenderPlayersList(roomData) {
    if (!roomData?.players) return;
    this.mpPlayers = roomData.players;

    const currentUid = auth?.currentUser?.uid;
    const players = roomData.players;
    const $list = $mpPlayersList;

    const sorted = Object.entries(players).sort(
      ([, a], [, b]) => (b.cardsWon || 0) - (a.cardsWon || 0),
    );

    // Track active opponent UIDs for cleanup
    const activeUids = new Set();

    sorted.forEach(([uid, data]) => {
      const playerData = {
        avatar: data.avatar,
        avatarImage: data.avatarImage,
        name: data.displayName,
        score: data.cardsWon || 0,
        useCustomImages: this.useCustomEmojiRender,
      };

      if (uid === currentUid) {
        $mpCurrentPlayer.update(playerData);
        $mpCurrentPlayer.hidden = false;
      } else {
        activeUids.add(uid);

        // Reuse existing row or create new one
        let $row = $list.querySelector(`[data-uid="${uid}"]`);
        if (!$row) {
          $row = document.createElement('dobble-player');
          $row.classList.add('mp-player-row');
          $row.dataset.uid = uid;
          $list.appendChild($row);
        }

        $row.classList.toggle('mp-player-row--disconnected', !data.connected);
        $row.hidden = false;
        $row.update(playerData);
        $row.showDebuff(this.mpGetDebuff(data));
      }
    });

    // Hide rows for players who left
    $list.querySelectorAll('.mp-player-row').forEach(($row) => {
      if (!activeUids.has($row.dataset.uid)) {
        $row.hidden = true;
      }
    });
    this.abilityUpdateTargets();
  },

  async mpRenderCards(roomData) {
    // Serialize room updates so overlapping flights cannot reuse the same buffer.
    const session = this.mpSession;
    while (this.mpTransition) {
      await this.mpTransition;
      if (session !== this.mpSession) return;
    }
    const cards = Multiplayer.getCurrentCards(roomData);
    if (!cards) return;

    const uid = auth?.currentUser?.uid;
    const myData = roomData.players?.[uid];
    if (myData) {
      this.score = myData.cardsWon || 0;
      $currentScore.textContent = this.score;
    }

    $cardsRemaining.textContent = `${cards.currentRound} / ${cards.totalRounds}`;

    // Skip re-render if same round already drawn (avoids flicker from intermediate DB updates)
    if (cards.currentRound <= this.mpLastRenderedRound) return;

    this.clearFriendHint();
    const isFirstRender = this.mpLastRenderedRound === -1;
    const playerCardChanged =
      !this.mpLastPlayerCard ||
      JSON.stringify(this.mpLastPlayerCard) !==
        JSON.stringify(cards.playerCard);
    this.mpLastRenderedRound = cards.currentRound;
    this.mpLastPlayerCard = cards.playerCard;

    const roomSeed = stringToSeed(Multiplayer.roomCode || '');
    const layoutOptions = this.getLayoutOptions(roomData.settings?.emojiSet);

    const renderNewCards = () => {
      if (cards.isPlayerDone) {
        this.$deck.setEmojis(cards.centralCard, false, null, {
          ...layoutOptions,
          seed: cardToSeed(cards.centralCard) ^ roomSeed,
        });
        this.$player.setContent(
          '<span style="font-size:2rem;opacity:0.5">⏳</span>',
        );
        this.$deck.playAnimation('card-enter');
        return;
      }

      const onSymbolClick = (symbol, $el) => this.mpTapSymbol(symbol, $el);

      // Central card (top) — clickable, seed shared across all players
      this.$deck.setEmojis(cards.centralCard, true, onSymbolClick, {
        ...layoutOptions,
        seed: cardToSeed(cards.centralCard) ^ roomSeed,
      });
      // Player card (bottom) — clickable, seed shared across all players
      this.$player.setEmojis(cards.playerCard, true, onSymbolClick, {
        ...layoutOptions,
        seed: cardToSeed(cards.playerCard) ^ roomSeed,
      });

      this.$deck.playAnimation('card-enter');
      if (playerCardChanged) {
        this.$player.playAnimation('card-enter');
      }
    };

    if (isFirstRender) {
      renderNewCards();
      return;
    } else {
      const onSymbolClick = (symbol, $el) => this.mpTapSymbol(symbol, $el);
      const flyDirection = playerCardChanged ? 'down' : 'up';

      // Pre-render new central card on the hidden buffer (like solo mode)
      if (cards.isPlayerDone) {
        this.$buffer.setEmojis(cards.centralCard, false, null, {
          ...layoutOptions,
          seed: cardToSeed(cards.centralCard) ^ roomSeed,
        });
      } else {
        this.$buffer.setEmojis(cards.centralCard, true, onSymbolClick, {
          ...layoutOptions,
          seed: cardToSeed(cards.centralCard) ^ roomSeed,
        });
      }

      this.mpTransition = this.transitionCards({
        flyDirection,
        onBeforeFly: () => {
          if (playerCardChanged) this.effects.endCurrent();
        },
        onSwapRoles: () => {
          if (playerCardChanged) {
            // Both cards change — same 3-way rotation as solo:
            // deck→player, buffer→deck, player→buffer
            const prevDeck = this.$deck;
            const prevBuffer = this.$buffer;
            const prevPlayer = this.$player;
            this.$player = prevDeck;
            this.$deck = prevBuffer;
            this.$buffer = prevPlayer;

            // Pre-render new player card on the now-buffer element (hidden)
            if (cards.isPlayerDone) {
              this.$buffer.setContent(
                '<span style="font-size:2rem;opacity:0.5">⏳</span>',
              );
            } else {
              this.$buffer.setEmojis(cards.playerCard, true, onSymbolClick, {
                ...layoutOptions,
                seed: cardToSeed(cards.playerCard) ^ roomSeed,
              });
            }
          } else {
            // Only deck changes — 2-way swap: buffer→deck, deck→buffer
            const prevDeck = this.$deck;
            this.$deck = this.$buffer;
            this.$buffer = prevDeck;
          }
        },
      });
      try {
        await this.mpTransition;
      } finally {
        if (session === this.mpSession) {
          this.mpTransition = null;
          if (!playerCardChanged) this.effects.retarget();
        }
      }
    }
  },

  renderCardSymbols($card, symbols, isClickable) {
    // Kept for backwards compat — multiplayer now uses mpRenderCards
    if (!$card || !symbols) return;
  },

  mpShowRoundPopup(roomData) {
    const game = roomData.game;
    if (!game) return;

    const currentRound = game.currentRound || 0;
    const prevRound = currentRound - 1;
    if (prevRound < 0 || prevRound <= this.mpLastPopupRound) return;

    const roundData = roomData.rounds?.[(game.roundKeyPrefix || '') + prevRound];
    if (!roundData) return;

    this.mpLastPopupRound = prevRound;
    const currentUid = auth?.currentUser?.uid;
    const winnerId = roundData.winnerId;
    const winnerName = roomData.players?.[winnerId]?.displayName || '???';

    if (winnerId === currentUid) {
      // Current player won this round
      this.showScorePopup(1);
    } else {
      // Opponent won — show their name
      this.mpShowOpponentPopup(winnerName);
    }
  },

  mpShowOpponentPopup(name) {
    const $popup = document.createElement('div');
    $popup.classList.add('score-popup', 'score-negative');
    $popup.textContent = `${name} 🎯`;

    const $gameArea = document.querySelector('.game-area');
    $gameArea.appendChild($popup);

    $popup
      .animate(
        [
          { opacity: 1, translate: '-50% -50%', scale: 0.6 },
          { opacity: 1, scale: 1.15, offset: 0.2 },
          { opacity: 0, translate: '-50% -180%', scale: 1 },
        ],
        { duration: 900, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => $popup.remove());
  },

  mpShowWrongTapPopup(roomData) {
    const wrongTaps = roomData.wrongTaps;
    if (!wrongTaps) return;

    const currentUid = auth?.currentUser?.uid;

    for (const [uid, timestamp] of Object.entries(wrongTaps)) {
      if (uid === currentUid) continue;
      if (timestamp <= (this.mpLastWrongTaps[uid] || 0) ||
          timestamp < (roomData.game?.startedAt || 0)) continue;

      this.mpLastWrongTaps[uid] = timestamp;
      const name = roomData.players?.[uid]?.displayName || '???';

      const $popup = document.createElement('div');
      $popup.classList.add('score-popup', 'score-negative');
      $popup.textContent = `${name} ❌`;

      const $gameArea = document.querySelector('.game-area');
      $gameArea.appendChild($popup);

      $popup
        .animate(
          [
            { opacity: 1, translate: '-50% -50%', scale: 0.6 },
            { opacity: 1, scale: 1.15, offset: 0.2 },
            { opacity: 0, translate: '-50% -180%', scale: 1 },
          ],
          { duration: 900, easing: 'ease-out', fill: 'forwards' },
        )
        .finished.then(() => $popup.remove());

      // The host clears old wrong taps when starting another match.
      // Do not delete another player's key (or a tap from a later match).
    }
  },

  async mpTapSymbol(symbol, $el) {
    if (
      !this.isPlaying || this.isInputLocked || this.mpTransition ||
      this.mpPenalty || this.effects.locksInput
    ) return;

    const session = this.mpSession;
    const round = this.mpLastRenderedRound;
    this.isInputLocked = true;
    try {
      const claimed = await Multiplayer.claimRound(symbol);
      if (session !== this.mpSession || !this.isPlaying) return;
      // A lost race for an old card is not a mistake on the new card.
      if (!claimed && round !== this.mpLastRenderedRound) return;

      const result = claimed ? FEEDBACK_CORRECT : FEEDBACK_WRONG;
      $el.classList.add(result);
      this.flash(result);
      this.showFeedbackIcon(result);
      AudioManager.play(result);
      if (claimed) return;

      Multiplayer.reportWrongTap();
      shakeCard($el);
      const $circle = this.$player.$circle;
      $circle.classList.add('card-penalty');
      this.mpPenalty = {
        $circle,
        timer: setTimeout(() => this.mpClearPenalty(), MP_WRONG_PENALTY_MS),
      };
    } finally {
      if (session === this.mpSession) this.isInputLocked = false;
    }
  },

  mpClearPenalty() {
    if (!this.mpPenalty) return;
    clearTimeout(this.mpPenalty.timer);
    this.mpPenalty.$circle.classList.remove('card-penalty');
    this.mpPenalty = null;
  },

  async mpFinishAfterTransition(roomData) {
    const session = this.mpSession;
    await this.mpRenderCards(roomData);
    if (session === this.mpSession && this.isPlaying) this.mpGameOver(roomData);
  },

  mpGameOver(roomData) {
    this.isPlaying = false;
    this.mpToggleHud(false);
    $mpPlayersPanel.hidden = true;
    $abilitiesPanel.hidden = true;
    this.mpStopGameEffects();
    Friends.recordMatch(roomData);
    // Keep room membership and heartbeat alive on the results screen.
    this._mpResultsRoom = roomData;
    this.mpWatchResults();
    const session = this.mpSession;

    const rankings = rankPlayers(roomData.players);
    const winners = rankings.filter(player => player.place === 1);
    const uid = auth?.currentUser?.uid;
    const winnerName = winners[0]?.data?.displayName || '???';
    const isWinner = winners.some(player => player.uid === uid);

    // Show winner announcement with countdown overlay
    const $overlay = $countdownOverlay;
    const $number = $countdownNumber;
    $overlay.hidden = false;

    const winnerText = winners.length > 1
      ? t('mp.tie')
      : isWinner ? t('gameover.win') : `${winnerName} ${t('mp.wins')}`;
    $number.textContent = winnerText;

    if (isWinner) launchConfetti();

    $number
      .animate(
        [
          { transform: 'scale(0.3)', opacity: 0 },
          { transform: 'scale(1.1)', opacity: 1, offset: 0.3 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 600, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => {
        setTimeout(() => {
          if (session !== this.mpSession) return;
          $overlay.hidden = true;
          stopConfetti();
          this.mpShowResults(rankings, uid);
        }, 2000);
      });
  },

  mpOpenSavedResults(roomData) {
    this.isPlaying = false;
    Friends.recordMatch(roomData);
    this.mpStopGameEffects();
    this._mpResultsRoom = roomData;
    this.mpWatchResults();
    this.mpShowResults(rankPlayers(roomData.players), auth.currentUser?.uid);
  },

  _mpResultsRoom: null,
  _mpResultRows: new Map(), // uid → row

  mpWatchResults() {
    this._mpReplayPending = false;
    Multiplayer.onRoomUpdate = data => {
      if (!data) return;
      if (data.status === 'waiting' && data.rematch) {
        this.mpEnterLobby(Multiplayer.roomCode, data);
      } else if (data.status === 'playing') {
        this.mpStartPlaying(data);
      } else if (data.status === 'finished') {
        this._mpResultsRoom = data;
        this.mpUpdateReplayControls();
      }
    };
  },

  // The host takes everyone back to the lobby, the others can only ask for it
  mpUpdateReplayControls() {
    const { players = {}, hostUid } = this._mpResultsRoom || {};
    const uid = auth.currentUser?.uid;
    const isInRoom = !!Multiplayer.roomCode;
    const isReady = !!players[uid]?.wantsRematch;
    const isHostHere = Multiplayer.isHost || !!players[hostUid]?.connected;

    $btnMpReplay.hidden = !isInRoom || isReady || !isHostHere;
    $btnMpReplay.disabled = this._mpReplayPending;

    for (const [playerUid, $row] of this._mpResultRows) {
      const player = players[playerUid];
      $row.classList.toggle('mp-result-row--ready', !!player?.wantsRematch);
      $row.classList.toggle('mp-result-row--gone', !player?.connected);
    }

    let status = '';
    if (isInRoom && !isHostHere) {
      status = t('mp.hostGone');
    } else if (isInRoom && isReady && !Multiplayer.isHost) {
      status = t('mp.waitingHost');
    } else if (isInRoom && Multiplayer.isHost) {
      const names = Object.entries(players)
        .filter(([id, player]) => id !== uid && player.wantsRematch)
        .map(([, player]) => player.displayName || t('player.anonymous'));
      if (names.length) status = `${t('mp.wantRematch')} ${names.join(', ')}`;
    }
    $mpReplayWaiting.hidden = !status;
    $mpReplayWaiting.textContent = status;
  },

  async mpPlayAgain() {
    if (Multiplayer.isHost) return this.mpReturnToLobby();
    if (this._mpReplayPending) return;
    this._mpReplayPending = true;
    this.mpUpdateReplayControls();
    let isFailed = false;
    try {
      // The room listener shows the answer to everyone, me included
      await Multiplayer.requestRematch();
    } catch (err) {
      console.warn('Unable to ask for a rematch', err);
      isFailed = true;
    }
    this._mpReplayPending = false;
    if ($screenMpResults.hidden) return;
    this.mpUpdateReplayControls();
    if (isFailed) this.mpShowReplayError();
  },

  mpShowReplayError() {
    $mpReplayWaiting.hidden = false;
    $mpReplayWaiting.textContent = t('mp.restartError');
  },

  async mpReturnToLobby() {
    if (!Multiplayer.isHost || this._mpReplayPending) return;
    const code = Multiplayer.roomCode;
    this._mpReplayPending = true;
    this.mpUpdateReplayControls();
    try {
      if (!await Multiplayer.returnToLobby()) throw new Error('REMATCH_NOT_AVAILABLE');
      // The existing room listener moves every player back to the lobby.
    } catch (err) {
      console.warn('Unable to return to lobby', err);
      if (Multiplayer.roomCode === code && !$screenMpResults.hidden) {
        this._mpReplayPending = false;
        this.mpUpdateReplayControls();
        this.mpShowReplayError();
      }
    }
  },

  mpShowResults(rankings, currentUid) {
    $mpResultsTitle.textContent = t('mp.results');
    $mpResultsList.innerHTML = '';
    this._mpResultRows.clear();

    rankings.forEach(({ uid, data, place }) => {
      const $row = document.createElement('div');
      $row.className = 'mp-result-row';
      if (place === 1) $row.classList.add('mp-result-row--winner');
      if (uid === currentUid) $row.classList.add('mp-result-row--me');

      const placeNumber = toSafeNumber(place);
      const avatarHtml = renderAvatarHtml(
        data.avatar,
        this.useCustomEmojiRender,
        data.avatarImage,
      );

      $row.innerHTML = `
        <span class="mp-result-place" data-place="${placeNumber}">${placeNumber}</span>
        <span class="mp-result-avatar">${avatarHtml}</span>
        <span class="mp-result-name">${escapeHtml(data.displayName || t('player.anonymous'))}</span>
        <span class="mp-result-cards">
          <span class="mp-result-cards-icon"><img class="menu-icon" src="./images/emojis/stats/🃏.png" alt="" aria-hidden="true" draggable="false" /></span>
          ${toSafeNumber(data.cardsWon)}
        </span>
        <span class="mp-result-mark" aria-hidden="true"></span>
      `;
      this._mpResultRows.set(uid, $row);
      $mpResultsList.appendChild($row);
    });

    FriendsUI.showOnResults(this._mpResultRows, currentUid);
    this.mpUpdateReplayControls();
    this.showScreen($screenMpResults);
  },

  async mpCopyCode() {
    const code = $lobbyRoomCode.textContent;
    try {
      await navigator.clipboard.writeText(code);
      $btnCopyCode.textContent = t('mp.copied');
      setTimeout(() => {
        $btnCopyCode.textContent = t('mp.copyCode');
      }, 2000);
    } catch {
      // Fallback
      $inputRoomCode.value = code;
      $inputRoomCode.select();
    }
  },

  async mpLeaveRoom() {
    this.mpSession++;
    Multiplayer.onRoomUpdate = null;
    if (this._mpLetsPlayTimer) {
      clearTimeout(this._mpLetsPlayTimer);
      this._mpLetsPlayTimer = null;
    }
    localStorage.removeItem(MP_ROOM_CODE_KEY);
    await Multiplayer.leaveRoom();
    this.showScreen($screenMultiplayer);
  },

  toggleSound() {
    const enabled = AudioManager.toggle();
    $toggleSound.checked = enabled;
  },

  // ===== Abilities =====
  abilityToggleSelect(key) {
    if (!this.mpCanUseAbilities()) return;
    const $btn = this.getAbilityBtn(key);
    if (!$btn || $btn.onCooldown) return;
    if (SUPPORT[key]?.guard && this.guard.key) return;

    if (this.abilitySelected === key) {
      this.abilityCancelSelection();
      return;
    }

    this.abilityCancelSelection();
    this.abilitySelected = key;
    $btn.select();
    this.abilityUpdateTargets();
  },

  abilityUpdateTargets() {
    const uid = auth?.currentUser?.uid;
    let hasTarget = false;
    $mpPlayersList.querySelectorAll('.mp-player-row').forEach(($row) => {
      const target = $row.dataset.uid;
      const enabled = !!(
        this.mpAbilitiesEnabled && this.abilitySelected && !$row.hidden && target !== uid &&
        this.mpPlayers[target]?.connected
      );
      $row.classList.toggle('ability-targetable', enabled);
      if (enabled) hasTarget = true;
    });
    const support = this.mpAbilitiesEnabled ? SUPPORT[this.abilitySelected] : null;
    $mpPlayersList.classList.toggle('support-targets', !!support);
    $mpCurrentPlayer.classList.toggle('ability-targetable', !!support?.guard);
    $abilityHint.hidden = !hasTarget && !support?.guard;
    $abilityHint.textContent = t(support?.guard ? 'mp.chooseGuard' : 'mp.chooseTarget');
  },

  abilityCancelSelection() {
    this.abilitySelected = null;
    $screenGame.querySelectorAll('button-ability').forEach(($btn) => {
      $btn.deselect();
    });
    this.abilityUpdateTargets();
  },

  abilityResetAll() {
    this.abilityCancelSelection();
    $screenGame.querySelectorAll('button-ability').forEach(($btn) => {
      $btn.reset();
    });
    if (this.mpAbilitiesEnabled) this.abilityDealAll();
  },

  // Every player starts with three random debuffs
  abilityDealAll() {
    const $$slots = [...$abilitiesPanel.children];
    for (const $slot of $$slots) delete $slot.dataset.ability;
    for (const $slot of $$slots) this.abilityDeal($slot);
  },

  // A new debuff for the slot: not the used one and not from the other slots
  abilityDeal($slot) {
    const taken = [...$abilitiesPanel.children].map(($btn) => $btn.key);
    const key = Random.sample(
      Object.keys(ABILITIES).filter((name) => !taken.includes(name)),
    );
    $slot.setAbility({
      key,
      icon: ABILITIES[key].ICON,
      label: t(`ability.${key}`),
    });
  },

  async abilityUseOnPlayer(targetUid) {
    if (!this.mpCanUseAbilities() || !this.abilitySelected || !targetUid) return;
    const currentUid = auth?.currentUser?.uid;
    if (
      !currentUid ||
      (targetUid === currentUid && !SUPPORT[this.abilitySelected]?.guard) ||
      !this.mpPlayers[targetUid]?.connected
    ) return;

    const key = this.abilitySelected;
    const ability = SUPPORT[key] || ABILITIES[key];
    if (!ability) return;

    const $btn = this.getAbilityBtn(key);
    this.abilityCancelSelection();

    $btn.startCooldown(ability.COOLDOWN_MS, () => {
      if (!SUPPORT[key]) this.abilityDeal($btn);
    });

    if (targetUid === currentUid) {
      this.guard.put(key);
      return;
    }
    try {
      await this.mpSendAbility(targetUid, key);
    } catch (err) {
      $btn.reset();
      console.warn('Ability could not be sent', err);
    }
  },

  // extra: { reflected } for a returned attack, { attack } for a blocked one,
  // { guard } for a gift that was not needed
  async mpSendAbility(targetUid, type, extra = {}) {
    const from = auth.currentUser?.uid;
    if (!this.mpCanUseAbilities() || !from || from === targetUid) return;
    // Separate IDs prevent simultaneous attacks and hints from erasing each other.
    const inbox = ref(rtdb, `rooms/${Multiplayer.roomCode}/abilities/${targetUid}`);
    const eventRef = push(inbox);
    await set(eventRef, {
      type, from, ...extra, timestamp: Date.now(), round: this.mpLastRenderedRound,
      ...(this.mpMatchStartedAt ? { matchStartedAt: this.mpMatchStartedAt } : {}),
    });
    console.log('🎮 Ability sent', type, targetUid);
    setTimeout(() => remove(eventRef).catch(console.warn), 2000);
  },

  mpListenAbilities() {
    const uid = auth.currentUser?.uid;
    if (!this.mpCanUseAbilities() || !uid) return;
    this._abilityListener?.();
    // Page reload: the debuff has gone, but the others may still see it
    this.mpReportedDebuff = undefined;
    this.mpReportDebuff();
    const inbox = ref(rtdb, `rooms/${Multiplayer.roomCode}/abilities/${uid}`);
    let seen = new Set();
    this._abilityListener = rtdbOnValue(inbox, (snapshot) => {
      const data = snapshot.val() || {};
      const events = Object.entries(data).filter(([, value]) => value?.type);
      // Accept the previous single-event format during rollout.
      if (typeof data.type === 'string') events.push([data.from + ':' + data.timestamp, data]);
      const next = new Set();
      for (const [id, event] of events) {
        next.add(id);
        if (!seen.has(id)) this.mpReceiveAbility(event);
      }
      seen = next;
    });
  },

  async mpReceiveAbility(data) {
    if (!this.mpCanUseAbilities() || (data.matchStartedAt && data.matchStartedAt !== this.mpMatchStartedAt)) return;
    const player = this.mpPlayers[data.from];
    if (!player || data.from === auth.currentUser?.uid) return;
    const sender = {
      uid: data.from,
      name: player.displayName || t('player.anonymous'),
      avatar: player.avatar,
      avatarImage: player.avatarImage,
    };

    if (SUPPORT[data.type]?.guard) {
      if (this.guard.put(data.type)) {
        this.showSupportNotice(SUPPORT[data.type], sender);
      } else {
        this.mpSendAbility(data.from, GUARD_BUSY_EVENT, { guard: data.type })
          .catch((err) => console.warn('Unable to return the guard', err));
      }
      return;
    }
    // My friend is guarded already: I get my guard back
    if (data.type === GUARD_BUSY_EVENT) {
      if (!SUPPORT[data.guard]?.guard) return;
      this.getAbilityBtn(data.guard).reset();
      this.showSupportText(`${sender.name}: ${t('mp.guardBusy')}`);
      return;
    }

    if (data.type === 'hint') {
      const session = this.mpSession;
      if (this.mpTransition) await this.mpTransition;
      if (session !== this.mpSession || data.round !== this.mpLastRenderedRound) return;
      this.clearFriendHint();
      this.removeHint = showHint(this.$deck, this.$player);
      this.showSupportNotice(SUPPORT.hint, sender);
      this.hintTimer = setTimeout(() => this.clearFriendHint(), 2200);
      return;
    }
    // My attack has hit a shield. Older versions ignore this event.
    if (data.type === SHIELD_EVENT) {
      if (Object.hasOwn(ABILITIES, data.attack)) {
        this.showGuardWork('shield', data.attack, sender, this.getPlayerRow(data.from));
      }
      return;
    }
    if (!Object.hasOwn(ABILITIES, data.type)) return;
    // The attacker also sees whose mirror has worked, even while immune
    if (data.reflected) {
      this.showGuardWork('mirror', data.type, sender, this.getPlayerRow(data.from));
    }
    if (this.effects.immune) return;
    sender.reflected = !!data.reflected;
    if (this.mpTryGuard(data.type, sender)) return;
    if (data.reflected) sender.name = '↩ ' + sender.name;
    this.effects.enqueue(data.type, sender);
    this.mpReportDebuff();
  },

  // Everyone sees my current debuff on my button. The clocks of the players
  // differ, so the others count its time from the moment they hear about it.
  mpReportDebuff() {
    if (!this.mpCanUseAbilities()) return;
    const { current, queue } = this.effects;
    if (current) current.id ??= Date.now();
    const debuff = current && {
      id: current.id,
      type: current.type,
      queue: queue.length,
      match: this.mpMatchStartedAt ?? null,
    };
    const state = JSON.stringify(debuff);
    if (state === this.mpReportedDebuff) return;
    this.mpReportedDebuff = state;
    Multiplayer.reportDebuff(debuff).catch((err) => {
      console.warn('Unable to report the debuff', err);
    });
  },

  mpGetDebuff({ debuff, connected }) {
    if (!connected || !debuff || !Object.hasOwn(ABILITIES, debuff.type)) return null;
    if (debuff.match !== (this.mpMatchStartedAt ?? null)) return null;
    const { ICON, DURATION_MS } = ABILITIES[debuff.type];
    return {
      id: debuff.id,
      icon: ICON,
      label: t(`ability.${debuff.type}`),
      durationMs: DURATION_MS,
      queue: debuff.queue,
    };
  },

  // Returns true if my guard has stopped the attack
  mpTryGuard(type, sender) {
    const guard = this.guard.intercept(sender.reflected);
    if (!guard) return false;
    this.showGuardWork(guard, type, sender);
    if (this.mpPlayers[sender.uid]?.connected) {
      const answer = guard === 'mirror'
        ? this.mpSendAbility(sender.uid, type, { reflected: true })
        : this.mpSendAbility(sender.uid, SHIELD_EVENT, { attack: type });
      answer.catch((err) => console.warn('Unable to answer the attack', err));
    }
    return true;
  },

  getPlayerRow(uid) {
    return $mpPlayersList.querySelector(`[data-uid="${uid}"]`);
  },

  // The icon flies off the one whose guard has worked: my card or a rival
  showGuardWork(guardKey, abilityKey, sender, $owner = this.$player) {
    if ($owner) showGuardPop($owner, guardKey);
    this.showSupportNotice(ABILITIES[abilityKey], sender, SUPPORT[guardKey]);
  },

  showSupportNotice(ability, sender, guard) {
    renderAbilityNotice($supportNotice, { ability, sender, guard });
    this.hideSupportNoticeLater();
  },

  showSupportText(text) {
    const $text = document.createElement('span');
    $text.textContent = text;
    $supportNotice.replaceChildren($text);
    $supportNotice.hidden = false;
    this.hideSupportNoticeLater();
  },

  hideSupportNoticeLater() {
    clearTimeout(this.supportTimer);
    this.supportTimer = setTimeout(() => {
      $supportNotice.hidden = true;
    }, 2200);
  },

  clearFriendHint() {
    clearTimeout(this.hintTimer);
    this.removeHint?.();
    this.removeHint = null;
  },

  mpStopGameEffects() {
    this.mpSession++;
    this.mpTransition = null;
    this.mpAbilitiesEnabled = false;
    this.mpClearPenalty();
    this.effects.reset();
    this.guard.set(null);
    this.clearFriendHint();
    clearTimeout(this.supportTimer);
    $supportNotice.hidden = true;
    this.abilityResetAll();
    this.mpPlayers = {};
    if (this._abilityListener) {
      this._abilityListener();
      this._abilityListener = null;
    }
  },
};

// ===== Start =====
document.addEventListener('DOMContentLoaded', () => {
  Game.init();

  // Wait for auth, then rejoin or show start screen
  onAuthStateChanged(auth, async (user) => {
    if (!user) return;

    const rejoined = await Game.mpTryRejoin();
    if (!rejoined) {
      $screenLoading.hidden = true;
      Game.showScreen($screenStart);
    }
  });
});
