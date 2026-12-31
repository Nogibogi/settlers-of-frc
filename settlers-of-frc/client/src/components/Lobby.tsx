import React, { useState } from 'react';
import { getMapsForMode, t, type GameAction, type GameMode, type GameState, type Language } from '@settlers-frc/shared';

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

  const copyCode = () => {
    navigator.clipboard?.writeText(state.roomCode).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div className="card" style={{ width: '100%', maxWidth: 880, padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: '#9cb0cc', fontWeight: 600 }}>{t(lang, 'common.room_code')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: '0.12em', color: '#f5b942' }}>
                {state.roomCode}
              </span>
              <button className="pill-btn" onClick={copyCode}>
                {copied ? t(lang, 'common.copied') : t(lang, 'common.copy')}
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {isHost && (
              <button
                className="secondary-btn"
                disabled={state.players.length >= state.config.maxPlayers}
                onClick={() => onAction({ type: 'add_bot' })}
              >
                + {t(lang, 'common.add_bot')}
              </button>
            )}
            <button className="secondary-btn" onClick={onLeave}>{t(lang, 'common.leave')}</button>
          </div>
        </div>

        {/* All unlocked modes */}
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            {MODES.map((m) => (
              <button
                key={m}
                disabled={!isHost}
                onClick={() => onAction({ type: 'update_config', config: { mode: m } })}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: `1.5px solid ${state.config.mode === m ? '#f5b942' : 'var(--border-subtle)'}`,
                  background: state.config.mode === m ? 'rgba(245, 185, 66, 0.14)' : 'var(--bg-panel)',
                  fontWeight: 700,
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                {t(lang, `mode.${m}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Map selector (7 distinct maps per mode) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <strong style={{ fontSize: 13, color: '#9cb0cc' }}>
              {lang === 'he' ? 'בחר מפה (7 מפות למוד):' : 'Select Map (7 per mode):'}
            </strong>
            {isHost && (
              <button
                className="pill-btn"
                onClick={() => onAction({ type: 'update_config', config: { mapSeed: Math.floor(Math.random() * 1_000_000_000) } })}
              >
                🎲 {lang === 'he' ? 'ערבב לוח' : 'Shuffle Board'}
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
            {getMapsForMode(state.config.mode).map((m) => {
              const selected = (state.config.mapId ?? getMapsForMode(state.config.mode)[0].id) === m.id;
              return (
                <button
                  key={m.id}
                  disabled={!isHost}
                  onClick={() => onAction({ type: 'update_config', config: { mapId: m.id, mapSeed: Math.floor(Math.random() * 1_000_000_000) } })}
                  style={{
                    padding: '9px 8px',
                    borderRadius: 10,
                    border: `1.5px solid ${selected ? '#3b82f6' : 'var(--border-subtle)'}`,
                    background: selected ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-panel)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <span style={{ fontSize: 18 }}>{m.icon}</span>
                  <span>{lang === 'he' ? m.nameHe : m.nameEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* House rules & config */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, padding: 14, background: 'var(--bg-panel)', borderRadius: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t(lang, 'cfg.vp')}</span>
            <select
              disabled={!isHost}
              value={state.config.victoryPoints}
              onChange={(e) => onAction({ type: 'update_config', config: { victoryPoints: Number(e.target.value) } })}
              style={{ padding: 7, borderRadius: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              {[8, 10, 12, 13, 14, 16].map((vp) => (
                <option key={vp} value={vp}>{vp}</option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t(lang, 'cfg.timer')}</span>
            <select
              disabled={!isHost}
              value={state.config.turnTimerSeconds}
              onChange={(e) => onAction({ type: 'update_config', config: { turnTimerSeconds: Number(e.target.value) } })}
              style={{ padding: 7, borderRadius: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <option value={0}>{t(lang, 'cfg.timer_off')}</option>
              {[30, 60, 90, 120, 180].map((s) => (
                <option key={s} value={s}>{s}s</option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t(lang, 'cfg.dice')}</span>
            <select
              disabled={!isHost}
              value={state.config.diceMode}
              onChange={(e) => onAction({ type: 'update_config', config: { diceMode: e.target.value as 'classic' | 'balanced' } })}
              style={{ padding: 7, borderRadius: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <option value="classic">{t(lang, 'cfg.dice_classic')}</option>
              <option value="balanced">{t(lang, 'cfg.dice_balanced')}</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t(lang, 'cfg.draft')}</span>
            <select
              disabled={!isHost}
              value={state.config.draftMode}
              onChange={(e) => onAction({ type: 'update_config', config: { draftMode: e.target.value as 'snake' | 'reverse' } })}
              style={{ padding: 7, borderRadius: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <option value="snake">{t(lang, 'cfg.draft_snake')}</option>
              <option value="reverse">{t(lang, 'cfg.draft_reverse')}</option>
            </select>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <input
              type="checkbox"
              disabled={!isHost}
              checked={state.config.friendlyRobber}
              onChange={(e) => onAction({ type: 'update_config', config: { friendlyRobber: e.target.checked } })}
            />
            {t(lang, 'cfg.friendly_robber')}
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <input
              type="checkbox"
              disabled={!isHost}
              checked={state.config.enableSeafarers}
              onChange={(e) => onAction({ type: 'update_config', config: { enableSeafarers: e.target.checked } })}
            />
            {t(lang, 'cfg.seafarers')}
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <input
              type="checkbox"
              disabled={!isHost}
              checked={state.config.enableCitiesKnights}
              onChange={(e) => onAction({ type: 'update_config', config: { enableCitiesKnights: e.target.checked } })}
            />
            {t(lang, 'cfg.ck')}
          </label>
        </div>

        {/* Players list */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
          {state.players.map((p) => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg-panel)',
                border: `1px solid ${p.color}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.color }} />
                <strong style={{ fontSize: 13 }}>{p.name}</strong>
              </div>
              {isHost && p.isBot && (
                <button
                  style={{ fontSize: 11, color: '#fca5a5' }}
                  onClick={() => onAction({ type: 'remove_bot', botId: p.id })}
                >
                  {t(lang, 'common.remove')}
                </button>
              )}
            </div>
          ))}
        </div>

        {isHost ? (
          <button
            className="primary-btn"
            style={{ width: '100%', padding: 14, fontSize: 16 }}
            disabled={state.players.length < 2}
            onClick={() => onAction({ type: 'start_game' })}
          >
            {t(lang, 'common.play')} ({state.players.length}/{state.config.maxPlayers})
          </button>
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {t(lang, 'common.waiting')}
          </div>
        )}
      </div>
    </div>
  );
};
