import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import type { NiveauClasse } from '../types';
import {
  computePathLatencyMs,
  evaluateNetworkStep,
  findNetworkEdge,
  getNetworkLabConfig,
  type MalwarePopupDef,
} from '../utils/game1Logic';
import {
  playMalwareAlertFx,
  playMalwareClearedFx,
  playPacketHopFx,
  playSparkErrorFx,
} from '../utils/game1Audio';

interface Game1NetworkLabProps {
  level: NiveauClasse;
  muted: boolean;
  stability: number;
  onDrainStability: (delta: number) => void;
  onComplete: (stats: {
    routeLatencyMs: number;
    optimalLatencyMs: number;
    correctMatches: number;
    totalMatches: number;
    malwareCleared: number;
    totalMalware: number;
  }) => void;
}

export function Game1NetworkLab({
  level,
  muted,
  stability,
  onDrainStability,
  onComplete,
}: Game1NetworkLabProps) {
  const config = useMemo(() => getNetworkLabConfig(level), [level]);

  // Packet routing state
  const [pathIds, setPathIds] = useState<string[]>([config.startNodeId]);
  const [routeDelivered, setRouteDelivered] = useState(false);
  const [routeMessage, setRouteMessage] = useState<string>(config.missionGoal);
  const [routeStatus, setRouteStatus] = useState<'info' | 'ok' | 'error'>('info');

  // DHCP / DNS / IP matching state
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchFeedback, setMatchFeedback] = useState<string | null>(null);
  const [matchFeedbackOk, setMatchFeedbackOk] = useState(true);

  const shuffledAnswers = useMemo(() => {
    const arr = [...config.matches];
    // Deterministic reorder based on level so definitions don't align trivially 1:1
    if (arr.length >= 3) {
      arr.push(arr.shift()!);
    }
    return arr;
  }, [config.matches]);

  // Malware popup defense state
  const [spawnedIndex, setSpawnedIndex] = useState(1); // Start with 1 popup immediately visible
  const [clearedIds, setClearedIds] = useState<string[]>([]);

  const activePopups: MalwarePopupDef[] = useMemo(
    () =>
      config.malwareQueue
        .slice(0, spawnedIndex)
        .filter((mw) => !clearedIds.includes(mw.id)),
    [config.malwareQueue, spawnedIndex, clearedIds]
  );

  // Periodically spawn next malware popup until queue exhausted
  useEffect(() => {
    if (spawnedIndex >= config.malwareQueue.length) return;
    const timer = window.setInterval(() => {
      setSpawnedIndex((prev) => {
        if (prev < config.malwareQueue.length) {
          playMalwareAlertFx(muted);
          return prev + 1;
        }
        return prev;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [spawnedIndex, config.malwareQueue.length, muted]);

  // Stability drain while active malware popups remain open
  useEffect(() => {
    if (activePopups.length === 0) return;
    const tick = window.setInterval(() => {
      onDrainStability(-Math.round(activePopups.length * config.stabilityDrainPerPopupPerSec));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activePopups.length, config.stabilityDrainPerPopupPerSec, onDrainStability]);

  const currentLatency = computePathLatencyMs(config, pathIds);
  const currentNodeId = pathIds[pathIds.length - 1];
  const currentNode = config.nodes.find((n) => n.id === currentNodeId) ?? config.nodes[0];

  const allMatchesDone = matchedIds.length === config.matches.length;
  const allMalwareDone = clearedIds.length === config.malwareQueue.length;
  const readyToFinish = routeDelivered && allMatchesDone && allMalwareDone;

  const handleClickNode = (nodeId: string) => {
    if (routeDelivered) return;
    const res = evaluateNetworkStep(config, pathIds, nodeId);
    setRouteMessage(res.message);
    if (!res.accepted) {
      playSparkErrorFx(muted);
      setRouteStatus('error');
      if (res.brokenNode) {
        onDrainStability(-6);
      }
      return;
    }
    playPacketHopFx(muted);
    setRouteStatus('ok');
    const nextPath = [...pathIds, nodeId];
    setPathIds(nextPath);
    if (res.reachedTarget) {
      setRouteDelivered(true);
      setRouteMessage(
        `Paquet livré en ${computePathLatencyMs(config, nextPath)} ms (optimal : ${
          config.optimalLatencyMs
        } ms) !`
      );
    }
  };

  const handleResetRoute = () => {
    setPathIds([config.startNodeId]);
    setRouteDelivered(false);
    setRouteStatus('info');
    setRouteMessage(config.missionGoal);
  };

  const handleMatchAnswer = (answerOwnerId: string) => {
    if (!selectedTermId || matchedIds.includes(answerOwnerId)) return;
    const term = config.matches.find((m) => m.id === selectedTermId);
    if (!term) return;

    if (selectedTermId === answerOwnerId) {
      playMalwareClearedFx(muted);
      setMatchedIds((prev) => [...prev, term.id]);
      setMatchFeedbackOk(true);
      setMatchFeedback(`${term.term} validé : ${term.explanation}`);
      setSelectedTermId(null);
    } else {
      playSparkErrorFx(muted);
      setMatchFeedbackOk(false);
      setMatchFeedback(`Pas tout à fait ! Vérifie la définition de « ${term.term} ».`);
      onDrainStability(-3);
    }
  };

  const handleClearMalware = (mwId: string) => {
    playMalwareClearedFx(muted);
    setClearedIds((prev) => (prev.includes(mwId) ? prev : [...prev, mwId]));
    // Reward quick defense with slight stability recovery
    onDrainStability(2);
  };

  const handleFinish = () => {
    onComplete({
      routeLatencyMs: currentLatency,
      optimalLatencyMs: config.optimalLatencyMs,
      correctMatches: matchedIds.length,
      totalMatches: config.matches.length,
      malwareCleared: clearedIds.length,
      totalMalware: config.malwareQueue.length,
    });
  };

  return (
    <div className="space-y-5" data-testid="game1-phase-network">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
            Phase B · {config.missionTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">{config.missionGoal}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-bold tabular-nums">
          <span className="inline-flex items-center gap-1 text-slate-700">
            <Wifi className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>{currentLatency} ms</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className={stability <= 35 ? 'text-rose-700' : 'text-emerald-700'}>
            Stabilité {stability}%
          </span>
        </div>
      </div>

      {/* Live Malware Popups Alert Bar */}
      {activePopups.length > 0 && (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          data-testid="game1-malware-zone"
        >
          {activePopups.map((mw) => (
            <div
              key={mw.id}
              role="alert"
              data-testid={`game1-malware-${mw.id}`}
              className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-start justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-rose-900">
                    {mw.title} · {mw.threatType}
                  </p>
                  <p className="text-xs text-rose-800 leading-snug">{mw.warning}</p>
                </div>
              </div>
              <button
                type="button"
                data-testid={`game1-clear-${mw.id}`}
                onClick={() => handleClearMalware(mw.id)}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold whitespace-nowrap shrink-0"
              >
                Nettoyer
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 1. Interactive 2.5D Network Routing Canvas */}
      <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#0B2336] via-[#0F2C4C] to-[#133A5C] p-3 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <Globe className="w-4 h-4 text-sky-300" aria-hidden="true" />
            <span>1. Routage de paquets ({pathIds.length - 1} saut{pathIds.length > 2 ? 's' : ''})</span>
          </span>
          <button
            type="button"
            onClick={handleResetRoute}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Recommencer le tracé</span>
          </button>
        </div>

        <svg
          viewBox="0 0 780 370"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Topologie réseau interactive LAN et WAN"
        >
          {/* Links / cables */}
          {config.edges.map((edge) => {
            const fromNode = config.nodes.find((n) => n.id === edge.from)!;
            const toNode = config.nodes.find((n) => n.id === edge.to)!;
            const onPath = pathIds.some(
              (id, i) =>
                i < pathIds.length - 1 &&
                ((id === edge.from && pathIds[i + 1] === edge.to) ||
                  (id === edge.to && pathIds[i + 1] === edge.from))
            );
            const isBrokenLink = fromNode.kind === 'broken' || toNode.kind === 'broken';
            const mx = (fromNode.x + toNode.x) / 2;
            const my = (fromNode.y + toNode.y) / 2;

            return (
              <g key={`${edge.from}-${edge.to}`}>
                <line
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke={onPath ? '#34D399' : isBrokenLink ? '#EF4444' : '#38BDF8'}
                  strokeWidth={onPath ? 5 : 2.5}
                  strokeOpacity={onPath ? 1 : isBrokenLink ? 0.7 : 0.45}
                  strokeDasharray={isBrokenLink ? '6 6' : undefined}
                />
                <rect
                  x={mx - 23}
                  y={my - 11}
                  width="46"
                  height="22"
                  rx="6"
                  fill={onPath ? '#065F46' : isBrokenLink ? '#7F1D1D' : '#0F172A'}
                  fillOpacity="0.95"
                  stroke={onPath ? '#34D399' : isBrokenLink ? '#EF4444' : '#38BDF8'}
                  strokeOpacity="0.7"
                  strokeWidth="1"
                />
                <text
                  x={mx}
                  y={my + 3.5}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="10.5"
                  fontWeight="700"
                >
                  {isBrokenLink ? 'HS' : `${edge.latencyMs}ms`}
                </text>
              </g>
            );
          })}

          {/* Interactive nodes */}
          {config.nodes.map((node) => {
            const isVisited = pathIds.includes(node.id);
            const isCurrent = node.id === currentNodeId;
            const isTarget = node.id === config.targetNodeId;
            const isNextValid =
              !routeDelivered &&
              !isVisited &&
              node.kind !== 'broken' &&
              Boolean(findNetworkEdge(config.edges, currentNodeId, node.id));
            const roleAbove = node.y < 140;

            const fill =
              node.kind === 'broken'
                ? '#7F1D1D'
                : isCurrent
                ? '#2563EB'
                : isVisited
                ? '#059669'
                : isTarget
                ? '#7C3AED'
                : isNextValid
                ? '#0EA5E9'
                : '#1E293B';

            const stroke =
              node.kind === 'broken'
                ? '#F87171'
                : isCurrent
                ? '#93C5FD'
                : isVisited
                ? '#6EE7B7'
                : isNextValid
                ? '#FDE047'
                : '#64748B';

            return (
              <g
                key={node.id}
                data-testid={`game1-node-${node.id}`}
                className={routeDelivered ? 'cursor-default' : 'cursor-pointer'}
                onClick={() => handleClickNode(node.id)}
              >
                {/* 2.5D Isometric Diamond Base */}
                <polygon
                  points={`${node.x},${node.y - 30} ${node.x + 56},${node.y} ${node.x},${node.y + 30} ${node.x - 56},${node.y}`}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isCurrent || isNextValid ? 3 : 2}
                />
                <polygon
                  points={`${node.x - 56},${node.y} ${node.x},${node.y + 30} ${node.x},${node.y + 42} ${node.x - 56},${node.y + 12}`}
                  fill="#020617"
                  fillOpacity="0.45"
                />
                <polygon
                  points={`${node.x},${node.y + 30} ${node.x + 56},${node.y} ${node.x + 56},${node.y + 12} ${node.x},${node.y + 42}`}
                  fill="#0F172A"
                  fillOpacity="0.55"
                />

                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="800"
                >
                  {node.label}
                </text>
                <text
                  x={node.x}
                  y={roleAbove ? node.y - 38 : node.y + 56}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontWeight="600"
                >
                  {node.role}
                </text>
              </g>
            );
          })}

          {/* Glowing Packet Marker on Current Node */}
          <circle
            cx={currentNode.x}
            cy={currentNode.y - 42}
            r="9"
            fill="#FACC15"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        </svg>

        <div
          role="status"
          data-testid="game1-route-feedback"
          className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            routeStatus === 'ok'
              ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/40'
              : routeStatus === 'error'
              ? 'bg-rose-500/25 text-rose-100 border border-rose-400/40'
              : 'bg-white/10 text-sky-100 border border-white/15'
          }`}
        >
          {routeStatus === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : routeStatus === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Wifi className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{routeMessage}</span>
        </div>
      </div>

      {/* 2. DHCP / DNS / IP Matching Challenge */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-[#112A5C]">
            2. Association DHCP / DNS / IP ({matchedIds.length}/{config.matches.length})
          </h3>
          <p className="text-xs text-slate-600">
            Touche un protocole puis associe-le à son rôle.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            {config.matches.map((m) => {
              const done = matchedIds.includes(m.id);
              const active = selectedTermId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={done}
                  data-testid={`game1-term-${m.id}`}
                  onClick={() => setSelectedTermId((cur) => (cur === m.id ? null : m.id))}
                  className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-all min-h-[44px] ${
                    done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 cursor-default'
                      : active
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-blue-300'
                  }`}
                >
                  <span>{m.term}</span>
                  <span className="text-[11px] font-semibold opacity-80">{done ? 'Validé ✓' : m.example}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {shuffledAnswers.map((m) => {
              const done = matchedIds.includes(m.id);
              return (
                <button
                  key={`ans-${m.id}`}
                  type="button"
                  disabled={done || !selectedTermId}
                  data-testid={`game1-ans-${m.id}`}
                  onClick={() => handleMatchAnswer(m.id)}
                  className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all min-h-[44px] ${
                    done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 cursor-default'
                      : selectedTermId
                      ? 'bg-white border-blue-300 text-slate-800 hover:bg-blue-50 cursor-pointer'
                      : 'bg-slate-50/70 border-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {m.answer}
                </button>
              );
            })}
          </div>
        </div>

        {matchFeedback && (
          <p
            role="status"
            className={`text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl ${
              matchFeedbackOk
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {matchFeedback}
          </p>
        )}
      </div>

      {/* Finish Mission Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
          <span className={routeDelivered ? 'text-emerald-700' : ''}>
            {routeDelivered ? 'Routage ✓' : 'Routage en cours'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={allMatchesDone ? 'text-emerald-700' : ''}>
            {allMatchesDone ? 'Protocoles ✓' : `Protocoles ${matchedIds.length}/${config.matches.length}`}
          </span>
          <span aria-hidden="true">·</span>
          <span className={allMalwareDone ? 'text-emerald-700 inline-flex items-center gap-1' : ''}>
            {allMalwareDone && <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            {allMalwareDone ? 'Sécurité ✓' : `Menaces ${clearedIds.length}/${config.malwareQueue.length}`}
          </span>
        </div>

        <button
          type="button"
          disabled={!readyToFinish}
          data-testid="game1-finish-btn"
          onClick={handleFinish}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all whitespace-nowrap ${
            readyToFinish
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Terminer la mission</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
