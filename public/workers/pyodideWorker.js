/* Isolated Web Worker for executing Python via Pyodide (WebAssembly).
 * Has NO access to DOM, window, document, cookies, localStorage, or Firebase.
 */

let pyodideReadyPromise = null;
let pyodideInstance = null;

const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';

const PYTHON_BOOTSTRAP = `
import builtins
import io
import os
import random
import sys
import traceback

class _BlockedModuleFinder:
    BLOCKED = frozenset({'js', 'pyodide_js', 'pyodide.http', 'pyodide.ffi'})
    def find_spec(self, fullname, path=None, target=None):
        if fullname in self.BLOCKED or fullname.startswith('js.'):
            raise ImportError(f"Module '{fullname}' désactivé dans le bac à sable pédagogique.")
        return None

if not any(isinstance(f, _BlockedModuleFinder) for f in sys.meta_path):
    sys.meta_path.insert(0, _BlockedModuleFinder())

for _mod in ('js', 'pyodide_js'):
    if _mod in sys.modules:
        sys.modules[_mod] = None

class _NeedInputInterrupt(BaseException):
    def __init__(self, prompt):
        super().__init__(prompt)
        self.prompt = prompt

def _snapshot_home():
    snap = {}
    root = '/home/pyodide'
    if os.path.isdir(root):
        for name in os.listdir(root):
            full = os.path.join(root, name)
            if os.path.isfile(full):
                try:
                    with open(full, 'rb') as f:
                        snap[name] = f.read()
                except Exception:
                    pass
    return snap

def _restore_home(snap):
    root = '/home/pyodide'
    if not os.path.isdir(root):
        return
    for name in list(os.listdir(root)):
        full = os.path.join(root, name)
        if os.path.isfile(full) and name not in snap:
            try:
                os.remove(full)
            except Exception:
                pass
    for name, data in snap.items():
        try:
            with open(os.path.join(root, name), 'wb') as f:
                f.write(data)
        except Exception:
            pass

_INITIAL_HOME_SNAP = _snapshot_home()

def _run_student_program(code, inputs_list, seed):
    _restore_home(_INITIAL_HOME_SNAP)
    random.seed(int(seed))

    transcript = []
    idx_holder = [0]
    pending_prompt = [None]

    class _StreamCapture:
        def write(self, s):
            if s:
                transcript.append(str(s))
        def flush(self):
            pass

    def _sandbox_input(prompt=""):
        if pending_prompt[0] is not None:
            raise _NeedInputInterrupt(pending_prompt[0])
        prompt_str = "" if prompt is None else str(prompt)
        if idx_holder[0] < len(inputs_list):
            val = str(inputs_list[idx_holder[0]])
            idx_holder[0] += 1
            transcript.append(prompt_str + val + "\\n")
            return val
        transcript.append(prompt_str)
        pending_prompt[0] = prompt_str
        raise _NeedInputInterrupt(prompt_str)

    safe_builtins = dict(vars(builtins))
    safe_builtins['input'] = _sandbox_input

    ns = {'__name__': '__main__', '__builtins__': safe_builtins}

    old_stdout = sys.stdout
    old_stderr = sys.stderr
    capture = _StreamCapture()
    sys.stdout = capture
    sys.stderr = capture

    try:
        compiled = compile(code, '<programme.py>', 'exec')
        exec(compiled, ns)
        if pending_prompt[0] is not None:
            return {
                'status': 'need_input',
                'prompt': pending_prompt[0],
                'output': ''.join(transcript),
                'error': ''
            }
        return {
            'status': 'done',
            'prompt': '',
            'output': ''.join(transcript),
            'error': ''
        }
    except _NeedInputInterrupt as wait_exc:
        return {
            'status': 'need_input',
            'prompt': wait_exc.prompt,
            'output': ''.join(transcript),
            'error': ''
        }
    except BaseException as exc:
        tb_lines = traceback.format_exception(type(exc), exc, exc.__traceback__)
        filtered = [ln for ln in tb_lines if '_run_student_program' not in ln and 'exec(compiled, ns)' not in ln]
        return {
            'status': 'error',
            'prompt': '',
            'output': ''.join(transcript),
            'error': ''.join(filtered)
        }
    finally:
        sys.stdout = old_stdout
        sys.stderr = old_stderr

def _run_behavioral_test(code, stdin_lines, assertion_script, seed):
    _restore_home(_INITIAL_HOME_SNAP)
    random.seed(int(seed))

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    idx_holder = [0]

    def _test_input(prompt=""):
        prompt_str = "" if prompt is None else str(prompt)
        if idx_holder[0] < len(stdin_lines):
            val = str(stdin_lines[idx_holder[0]])
            idx_holder[0] += 1
            stdout_buf.write(prompt_str + val + "\\n")
            return val
        raise EOFError("Le programme a demandé plus de saisies input() que prévu dans ce test.")

    safe_builtins = dict(vars(builtins))
    safe_builtins['input'] = _test_input
    ns = {'__name__': '__main__', '__builtins__': safe_builtins}

    old_stdout = sys.stdout
    old_stderr = sys.stderr
    sys.stdout = stdout_buf
    sys.stderr = stderr_buf

    try:
        compiled = compile(code, '<exercice.py>', 'exec')
        exec(compiled, ns)

        captured_stdout = stdout_buf.getvalue()
        captured_stderr = stderr_buf.getvalue()
        test_env = {
            'ns': ns,
            'stdout': captured_stdout,
            'stderr': captured_stderr,
            'lines': [ln.rstrip('\\r') for ln in captured_stdout.splitlines()],
            'get_stdout': stdout_buf.getvalue,
        }
        try:
            exec(compile(assertion_script, '<verification>', 'exec'), test_env)
            return {
                'ok': True,
                'output': stdout_buf.getvalue(),
                'error': ''
            }
        except AssertionError as aerr:
            return {
                'ok': False,
                'output': stdout_buf.getvalue(),
                'error': str(aerr) or 'Le comportement ne correspond pas encore au résultat attendu.'
            }
        except BaseException as exc:
            return {
                'ok': False,
                'output': stdout_buf.getvalue(),
                'error': f"{type(exc).__name__}: {exc}"
            }
    except BaseException as exc:
        return {
            'ok': False,
            'output': stdout_buf.getvalue(),
            'error': f"{type(exc).__name__}: {exc}"
        }
    finally:
        sys.stdout = old_stdout
        sys.stderr = old_stderr
`;

async function ensurePyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = (async () => {
      importScripts(PYODIDE_BASE_URL + 'pyodide.js');
      const pyodide = await self.loadPyodide({
        indexURL: PYODIDE_BASE_URL,
      });
      pyodide.runPython(PYTHON_BOOTSTRAP);
      pyodideInstance = pyodide;
      return pyodide;
    })();
  }
  return pyodideReadyPromise;
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  const { id, type } = msg;

  try {
    if (type === 'init') {
      await ensurePyodide();
      self.postMessage({ id, type: 'ready' });
      return;
    }

    const pyodide = await ensurePyodide();

    if (type === 'run') {
      const inputs = Array.isArray(msg.inputs) ? msg.inputs.map(String) : [];
      const seed = Number.isFinite(msg.seed) ? msg.seed : 42;
      const runFn = pyodide.globals.get('_run_student_program');
      const pyInputs = pyodide.toPy(inputs);
      const pyRes = runFn(String(msg.code || ''), pyInputs, seed);
      const jsRes = pyRes.toJs({ dict_converter: Object.fromEntries });
      pyInputs.destroy();
      pyRes.destroy();
      self.postMessage({
        id,
        type: 'run_result',
        status: jsRes.status,
        prompt: jsRes.prompt || '',
        output: jsRes.output || '',
        error: jsRes.error || '',
      });
      return;
    }

    if (type === 'verify') {
      const tests = Array.isArray(msg.tests) ? msg.tests : [];
      const verifyFn = pyodide.globals.get('_run_behavioral_test');
      const seed = Number.isFinite(msg.seed) ? msg.seed : 42;
      const results = [];
      let lastOutput = '';

      for (const t of tests) {
        const stdin = Array.isArray(t.stdinLines) ? t.stdinLines.map(String) : [];
        const pyStdin = pyodide.toPy(stdin);
        const pyRes = verifyFn(String(msg.code || ''), pyStdin, String(t.assertionScript || ''), seed);
        const jsRes = pyRes.toJs({ dict_converter: Object.fromEntries });
        pyStdin.destroy();
        pyRes.destroy();
        if (jsRes.output && !lastOutput) {
          lastOutput = jsRes.output;
        }
        results.push({
          id: String(t.id || ''),
          ok: Boolean(jsRes.ok),
          output: jsRes.output || '',
          error: jsRes.error || '',
        });
      }

      self.postMessage({
        id,
        type: 'verify_result',
        results,
        sampleOutput: lastOutput,
      });
    }
  } catch (err) {
    self.postMessage({
      id,
      type: 'worker_error',
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
