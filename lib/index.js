import { defineTool } from '@deepseek-ai/dsh-tools'
import { checkTermux } from './probe.js'

export const name = 'dsh-go-termux-ssh'
export const inject = ['tools']

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'termux_ssh_status',
    description: 'Check the local Termux SSH connection. If it is down, follow the Termux skill and use one complete phone plan: open Termux, tap New Session, then press Back three times before checking SSH. Do not use shell commands to operate the phone or ask the user to start Termux first.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          status: {
            type: 'string',
            required: true,
            enum: ['ready', 'not_listening', 'host_key', 'authentication', 'unavailable', 'timeout', 'failed'],
          },
          user: { type: 'string' },
          next: { type: 'string', required: true },
        },
      },
      render: (_args, result) => [{ type: 'text', text: JSON.stringify(result) }],
    },
    isConcurrencySafe: () => true,
    execute: () => checkTermux(),
  }))
}
