# Contributing

Quire is an early prototype. Small, focused issues and pull requests are welcome.

## Development

Quire is a DeepSeek Harness bundle with two halves:

- `index.js` — the Host half: the `present_result` tool, the workspace result index, and the authenticated loopback channel.
- `client.js` — the browser half: the global Quire panel, the sidebar entry, the result list, the interactive iframe, and the follow-up composer.

There is no build step yet. Keep both files plain ESM/browser JavaScript and check them with `node --check`.

To try the bundle locally, install the directory through DSH's Plugin Manager (or `plugin_manager` `install_bundle`), then open **Quire** in the left sidebar.

## Scope

The current scope is deliberately narrow: **a result surface for sessions**, not a task scheduler. Please open an issue before adding task boards, queues, or cross-workspace automation.

## License

By contributing, you agree that your contribution is licensed under the MIT License in this repository.
