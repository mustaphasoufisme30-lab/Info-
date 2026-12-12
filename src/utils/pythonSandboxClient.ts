import type { PythonBehavioralTestCase } from './formationLogic';
import {
  buildPythonEvaluationSummary,
  translatePythonErrorToFrench,
  type PythonEvaluationResult,
} from './pythonLabEngine';

export interface PythonExecutionResponse {
  status: 'done' | 'need_input' | 'error' | 'timeout';
  prompt: string;
  output: string;
  rawError: string;
  friendlyError: string;
}

const WORKER_URL = '/workers/pyodideWorker.js';
const EXECUTION_TIMEOUT_MS = 5000;
const INIT_TIMEOUT_MS = 45000;

class PythonSandboxClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private nextRequestId = 1;
  private pending = new Map<
    number,
    {
      resolve: (data: Record<string, unknown>) => void;
      reject: (err: Error) => void;
      timer: number;
    }
  >();
  private statusListeners = new Set<(ready: boolean, loading: boolean, error: string | null) => void>();
  private isReady = false;
  private isLoading = false;
  private initError: string | null = null;

  subscribeStatus(
    cb: (ready: boolean, loading: boolean, error: string | null) => void
  ): () => void {
    this.statusListeners.add(cb);
    cb(this.isReady, this.isLoading, this.initError);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  private emitStatus() {
    for (const cb of this.statusListeners) {
      cb(this.isReady, this.isLoading, this.initError);
    }
  }

  private spawnWorker(): Worker {
    if (this.worker) {
      this.worker.terminate();
    }
    const w = new Worker(WORKER_URL);
    w.onmessage = (event) => {
      const msg = (event.data ?? {}) as Record<string, unknown>;
      const id = typeof msg.id === 'number' ? msg.id : -1;
      const entry = this.pending.get(id);
      if (!entry) return;
      window.clearTimeout(entry.timer);
      this.pending.delete(id);
      if (msg.type === 'worker_error') {
        entry.reject(new Error(String(msg.error || 'Erreur interne Pyodide')));
      } else {
        entry.resolve(msg);
      }
    };
    w.onerror = (err) => {
      const message = err?.message || 'Erreur du bac à sable Python.';
      this.initError = message;
      this.isReady = false;
      this.isLoading = false;
      this.emitStatus();
      for (const [id, entry] of this.pending.entries()) {
        window.clearTimeout(entry.timer);
        entry.reject(new Error(message));
        this.pending.delete(id);
      }
    };
    this.worker = w;
    return w;
  }

  private sendRequest(
    payload: Record<string, unknown>,
    timeoutMs: number
  ): Promise<Record<string, unknown>> {
    const worker = this.worker ?? this.spawnWorker();
    const id = this.nextRequestId++;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        // Hard kill infinite loops by terminating and replacing the worker
        this.resetEnvironment().catch(() => {
          // ignore background reset failure
        });
        reject(
          new Error(
            'TIMEOUT: Temps maximal d’exécution dépassé (5 secondes). Vérifie qu’il n’y a pas de boucle infinie (while True).'
          )
        );
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      worker.postMessage({ ...payload, id });
    });
  }

  async ensureInitialized(): Promise<void> {
    if (this.isReady && this.worker) return;
    if (this.readyPromise) return this.readyPromise;

    this.isLoading = true;
    this.initError = null;
    this.emitStatus();

    this.readyPromise = (async () => {
      try {
        if (!this.worker) {
          this.spawnWorker();
        }
        await this.sendRequest({ type: 'init' }, INIT_TIMEOUT_MS);
        this.isReady = true;
        this.isLoading = false;
        this.initError = null;
        this.emitStatus();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Impossible de charger l'environnement Python (Pyodide).";
        this.isReady = false;
        this.isLoading = false;
        this.initError = msg;
        this.readyPromise = null;
        this.emitStatus();
        throw err;
      }
    })();

    return this.readyPromise;
  }

  async resetEnvironment(): Promise<void> {
    for (const [id, entry] of this.pending.entries()) {
      window.clearTimeout(entry.timer);
      entry.reject(new Error('Environnement réinitialisé.'));
      this.pending.delete(id);
    }
    this.readyPromise = null;
    this.isReady = false;
    this.isLoading = true;
    this.initError = null;
    this.emitStatus();
    this.spawnWorker();
    await this.ensureInitialized();
  }

  async runCode(
    code: string,
    inputs: string[],
    seed: number
  ): Promise<PythonExecutionResponse> {
    await this.ensureInitialized();
    try {
      const msg = await this.sendRequest(
        { type: 'run', code, inputs, seed },
        EXECUTION_TIMEOUT_MS
      );
      const status =
        msg.status === 'need_input'
          ? 'need_input'
          : msg.status === 'error'
            ? 'error'
            : 'done';
      const rawError = String(msg.error || '');
      return {
        status,
        prompt: String(msg.prompt || ''),
        output: String(msg.output || ''),
        rawError,
        friendlyError: rawError ? translatePythonErrorToFrench(rawError) : '',
      };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.startsWith('TIMEOUT:')) {
        return {
          status: 'timeout',
          prompt: '',
          output: '',
          rawError: raw,
          friendlyError: raw.replace('TIMEOUT:', '').trim(),
        };
      }
      return {
        status: 'error',
        prompt: '',
        output: '',
        rawError: raw,
        friendlyError: translatePythonErrorToFrench(raw) || raw,
      };
    }
  }

  async verifyCode(
    code: string,
    tests: PythonBehavioralTestCase[],
    seed = 2026
  ): Promise<PythonEvaluationResult> {
    await this.ensureInitialized();
    try {
      const msg = await this.sendRequest(
        { type: 'verify', code, tests, seed },
        EXECUTION_TIMEOUT_MS
      );
      const results = Array.isArray(msg.results)
        ? (msg.results as { id: string; ok: boolean; output: string; error: string }[])
        : [];
      const sampleOutput = String(msg.sampleOutput || '');
      return buildPythonEvaluationSummary(tests, results, sampleOutput);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const friendly = message.startsWith('TIMEOUT:')
        ? message.replace('TIMEOUT:', '').trim()
        : message;
      return {
        passed: false,
        score: 0,
        maxScore: 20,
        passedCount: 0,
        totalChecks: tests.length,
        checks: tests.map((t) => ({
          id: t.id,
          label: t.label,
          ok: false,
          hint: friendly,
        })),
        summaryFeedback: friendly,
        sampleOutput: '',
      };
    }
  }
}

export const pythonSandbox = new PythonSandboxClient();
