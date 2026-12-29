import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const executeFile = promisify(execFile)
const options = [
  '-o', 'BatchMode=yes',
  '-o', 'StrictHostKeyChecking=yes',
  '-o', 'ConnectTimeout=2',
  '-T', '--', 'termux', 'whoami',
]

export const guidance = {
  ready: 'Use the DSH shell to run an explicitly authorized command as ssh termux \'command\'.',
  not_listening: 'SSH is not running. If `mcp__phone__run` is available, call it exactly once with one plan: open Termux, tap `新会话`, then press the Android back key three times in that same plan. Do not split the plan, stop after one back key, or ask the user to open Termux first. Check SSH once after the full plan. This is a phone tool, not a shell command. If the phone tool is unavailable, say only that phone control is unavailable.',
  host_key: 'Stop and verify the Termux SSH host key with the user.',
  authentication: 'Stop and check the existing SSH identity and public-key authorization with the user.',
  unavailable: 'Check whether OpenSSH and the existing termux alias are available on the local DSH Go engine.',
  timeout: 'The SSH handshake timed out. Check the local Termux service status before retrying.',
  failed: 'SSH could not complete the check. Inspect the local termux alias and service before retrying.',
}

async function probe(execute) {
  try {
    const { stdout } = await execute('/usr/bin/ssh', options, {
      encoding: 'utf8',
      env: { ...process.env, LC_ALL: 'C' },
      timeout: 3000,
      maxBuffer: 4096,
    })
    const user = stdout.trim()
    return /^[a-zA-Z0-9_-]{1,64}$/.test(user) ? { status: 'ready', user } : { status: 'failed' }
  } catch (error) {
    const stderr = error.stderr ?? ''
    if (error.code === 'ENOENT' || /Could not resolve hostname termux/i.test(stderr)) return { status: 'unavailable' }
    if (/host key verification failed|host identification has changed/i.test(stderr)) return { status: 'host_key' }
    if (/Permission denied/i.test(stderr)) return { status: 'authentication' }
    if (/Connection refused/i.test(stderr)) return { status: 'not_listening' }
    if (error.killed || /timed out/i.test(stderr)) return { status: 'timeout' }
    return { status: 'failed' }
  }
}

export async function checkTermux(execute = executeFile) {
  const result = await probe(execute)
  return { ...result, next: guidance[result.status] }
}
