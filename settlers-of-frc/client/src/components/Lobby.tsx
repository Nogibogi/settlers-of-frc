import React, { useState } from 'react';
import {
  getMapsForMode,
  t,
  type GameAction,
  type GameMode,
  type GameState,
  type Language,
} from '@settlers-frc/shared';
import { MapPreview } from './MapPreview';

interface LobbyProps {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  onAction: (action: GameAction) => void;
  onLeave: () => void;
}

const MODES: GameMode[] = ['base', 'expansion', 'seafarers', 'cities_knights', 'custom'];

export const Lobby: React.FC<LobbyProps> = ({ state, myPlayerId, lang, onAction, onLeave }) => {
  const [copied, setCopied] = useState(false);
  const me = state.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);

  const modeMaps = getMapsForMode(state.config.mode);
  const selectedMapId = state.config.mapId ?? modeMaps[0].id;
  const selectedMap = modeMaps.find((m) => m.id === selectedMapId) ?? modeMaps[0];

  const copyCode = () => {
    navigator.clipboard?.writeText(state.roomCode).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="lobby-shell">
      <div className="lobby-container">
        {/* Header strip */}
        <div className="lobby-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {t(lang, 'common.room_code')}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="room-code-badge">{state.roomCode}</span>
                <button className="pill-btn" onClick={copyCode}>
                  {copied ? t(lang, 'common.copied') : t(lang, 'common.copy')}
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isHost && (
              <button
                className="secondary-btn"
                disabled={state.players.length >= state.config.maxPlayers}
                onClick={() => onAction({ type: 'add_bot' })}
              >
                + {t(lang, 'common.add_bot')}
              </button>
            )}
            <button className="secondary-btn" onClick={onLeave}>
              {t(lang, 'common.leave')}
            </button>
          </div>
        </div>

        {/* Mode segmented bar */}
        <div className="mode-tabs">
          {MODES.map((m) => {
            const active = state.config.mode === m;
            return (
              <button
                key={m}
                disabled={!isHost}
                onClick={() => onAction({ type: 'update_config', config: { mode: m } })}
                className={`mode-tab ${active ? 'active' : ''}`}
              >
                {t(lang, `mode.${m}`)}
              </button>
            );
          })}
        </div>

        {/* Two-column studio body */}
        <div className="lobby-grid">
          {/* Left column: 7 real mini-map previews + House Rules */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="lobby-panel">
              <div className="lobby-panel-title">
                <span>{lang === 'he' ? 'בחירת מפה' : 'Choose Map'}</span>
                <span style={{ fontSize: 11.5, color: '#93c5fd', fontWeight: 700 }}>
                  {modeMaps.length} {lang === 'he' ? 'מפות פתוחות' : 'maps unlocked'}
                </span>
              </div>

              <div className="map-grid">
                {modeMaps.map((m) => {
                  const isSelected = selectedMapId === m.id;
                  return (
                    <button
                      key={m.id}
                      disabled={!isHost}
                      onClick={() =>
                        onAction({
                          type: 'update_config',
                          config: {
                            mapId: m.id,
                            mapSeed: Math.floor(Math.random() * 1_000_000_000),
                          },
                        })
                      }
                      className={`map-card ${isSelected ? 'selected' : ''}`}
                    >
                      <div className="map-card-thumb">
                        <MapPreview mode={state.config.mode} mapId={m.id} />
                      </div>
                      <span className="map-card-name">
                        {lang === 'he' ? m.nameHe : m.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* House Rules */}
            <div className="lobby-panel">
              <div className="lobby-panel-title">
                <span>{lang === 'he' ? 'חוקי משחק' : 'House Rules'}</span>
              </div>
              <div className="rules-grid">
                <label className="rule-field">
                  <span>{t(lang, 'cfg.vp')}</span>
                  <select
                    disabled={!isHost}
                    value={state.config.victoryPoints}
                    onChange={(e) => onAction({ type: 'update_config', config: { victoryPoints: Number(e.target.value) } })}
                  >
                    {[8, 10, 12, 13, 14, 16].map((vp) => (
                      <option key={vp} value={vp}>{vp}</option>
                    ))}
                  </select>
                </label>

                <label className="rule-field">
                  <span>{t(lang, 'cfg.timer')}</span>
                  <select
                    disabled={!isHost}
                    value={state.config.turnTimerSeconds}
                    onChange={(e) => onAction({ type: 'update_config', config: { turnTimerSeconds: Number(e.target.value) } })}
                  >
                    <option value={0}>{t(lang, 'cfg.timer_off')}</option>
                    {[30, 60, 90, 120, 180].map((s) => (
                      <option key={s} value={s}>{s}s</option>
                    ))}
                  </select>
                </label>

                <label className="rule-field">
                  <span>{t(lang, 'cfg.dice')}</span>
                  <select
                    disabled={!isHost}
                    value={state.config.diceMode}
                    onChange={(e) => onAction({ type: 'update_config', config: { diceMode: e.target.value as 'classic' | 'balanced' } })}
                  >
                    <option value="classic">{t(lang, 'cfg.dice_classic')}</option>
                    <option value="balanced">{t(lang, 'cfg.dice_balanced')}</option>
                  </select>
                </label>

                <label className="rule-field">
                  <span>{t(lang, 'cfg.draft')}</span>
                  <select
                    disabled={!isHost}
                    value={state.config.draftMode}
                    onChange={(e) => onAction({ type: 'update_config', config: { draftMode: e.target.value as 'snake' | 'reverse' } })}
                  >
                    <option value="snake">{t(lang, 'cfg.draft_snake')}</option>
                    <option value="reverse">{t(lang, 'cfg.draft_reverse')}</option>
                  </select>
                </label>
              </div>

              <div className="rule-toggles">
                <label className="rule-toggle">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={state.config.friendlyRobber}
                    onChange={(e) => onAction({ type: 'update_config', config: { friendlyRobber: e.target.checked } })}
                  />
                  <span>{t(lang, 'cfg.friendly_robber')}</span>
                </label>
                <label className="rule-toggle">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={state.config.enableSeafarers}
                    onChange={(e) => onAction({ type: 'update_config', config: { enableSeafarers: e.target.checked } })}
                  />
                  <span>{t(lang, 'cfg.seafarers')}</span>
                </label>
                <label className="rule-toggle">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={state.config.enableCitiesKnights}
                    onChange={(e) => onAction({ type: 'update_config', config: { enableCitiesKnights: e.target.checked } })}
                  />
                  <span>{t(lang, 'cfg.ck')}</span>
                </label>
              </div>
            </div>
          </div>

          {/* Right column: Big Live Map Preview + Players + Launch */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="lobby-panel" style={{ padding: 14 }}>
              <div className="lobby-panel-title" style={{ marginBottom: 8 }}>
                <span>{lang === 'he' ? selectedMap.nameHe : selectedMap.nameEn}</span>
                {isHost && (
                  <button
                    className="pill-btn"
                    onClick={() =>
                      onAction({
                        type: 'update_config',
                        config: { mapSeed: Math.floor(Math.random() * 1_000_000_000) },
                      })
                    }
                  >
                    {lang === 'he' ? 'ערבב לוח' : 'Shuffle'}
                  </button>
                )}
              </div>
              <div className="big-preview-frame">
                <MapPreview
                  mode={state.config.mode}
                  mapId={selectedMapId}
                  seed={state.config.mapSeed}
                  showNumbers
                />
              </div>
            </div>

            <div className="lobby-panel">
              <div className="lobby-panel-title">
                <span>{lang === 'he' ? 'שחקנים' : 'Players'}</span>
                <span style={{ color: '#fbbf24', fontSize: 12.5 }}>
                  {state.players.length}/{state.config.maxPlayers}
                </span>
              </div>
              <div className="seat-list">
                {state.players.map((p) => (
                  <div key={p.id} className="seat-row" style={{ borderInlineStart: `4px solid ${p.color}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <div className="seat-avatar" style={{ background: p.color }}>
                        {p.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {p.name}
                          {p.isHost && <span className="mini-tag host">HOST</span>}
                          {p.isBot && <span className="mini-tag bot">BOT</span>}
                        </div>
                      </div>
                    </div>
                    {isHost && p.isBot && (
                      <button
                        className="pill-btn"
                        style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.35)' }}
                        onClick={() => onAction({ type: 'remove_bot', botId: p.id })}
                      >
                        {t(lang, 'common.remove')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {isHost ? (
              <button
                className="gold-btn"
                style={{ width: '100%', padding: '15px 20px', fontSize: 16.5, borderRadius: 12 }}
                disabled={state.players.length < 2}
                onClick={() => onAction({ type: 'start_game' })}
              >
                {t(lang, 'common.play')} ({state.players.length}/{state.config.maxPlayers})
              </button>
            ) : (
              <div className="waiting-pill">{t(lang, 'common.waiting')}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
