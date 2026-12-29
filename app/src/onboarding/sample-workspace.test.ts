import { describe, expect, it } from 'vitest'

import { sampleWorkspaceFileAccess } from './sample-workspace'

describe('sample workspace acknowledgements content', () => {
  it('retains source markdown tables for the editor', async () => {
    const content = await sampleWorkspaceFileAccess.readFile('sample://workspace/ACKNOWLEDGEMENTS.md')

    expect(content).toContain('## Production Dependencies')
    expect(content).toContain('## Development Dependencies')
    expect(content).toContain('| Package | Installed Version | License |')
    expect(content).toContain('| [@ai-sdk/google](https://ai-sdk.dev/docs) | 4.0.63 | Apache-2.0 |')
  })

  it('includes the current core workflows in Getting Started', async () => {
    const content = await sampleWorkspaceFileAccess.readFile('sample://workspace/GettingStarted.md')

    expect(content).toContain('## Try Chat')
    expect(content).toContain('## PDF reader')
    expect(content).toContain('## Bubble Menus')
    expect(content).toContain('**Prompt Builder**')
    expect(content).toContain('https://github.com/Simon96Wa/writing-ide')
  })
})
