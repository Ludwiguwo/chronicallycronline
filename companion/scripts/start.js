import { spawn } from 'node:child_process';
import electron from 'electron';

// Editor terminals can inherit this flag from their own Electron host.
delete process.env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, ['.'], { stdio: 'inherit' });
child.on('exit', code => { process.exitCode = code ?? 1; });
