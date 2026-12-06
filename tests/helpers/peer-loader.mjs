const source = `
  export const defineTool = definition => definition
  export class ToolArgsError extends Error {}
  export class ToolContextUnavailableError extends Error {}
`

export function resolve(specifier, context, nextResolve) {
  if (specifier === '@deepseek-ai/dsh-llm') {
    return { shortCircuit: true, url: 'data:text/javascript,export const createUserMessage = input => input' }
  }
  if (specifier === '@deepseek-ai/dsh-tools') {
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) }
  }
  return nextResolve(specifier, context)
}
