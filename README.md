<h1 align="center">Hakai 破壊</h1>

<p align="center">
  <img src="docs/hakai.gif" alt="Hakai animation in the terminal" width="720">
</p>

<p align="center">
  <b>Deletes folders and files that the system refuses to remove, in style.</b>
</p>

<p align="center">
  <a href="https://github.com/juninmd/Hakai/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/juninmd/Hakai/validate.yml?branch=master&style=flat-square&label=build" alt="Build status of the Validate workflow"></a>
  <a href="https://www.npmjs.com/package/hakai"><img src="https://img.shields.io/npm/v/hakai?style=flat-square" alt="Latest version on npm"></a>
  <a href="package.json"><img src="https://img.shields.io/npm/l/hakai?style=flat-square" alt="License: MIT"></a>
</p>

---

## Why it exists

On older Node.js versions, `node_modules` folders end up with very long paths. On Windows, the system refuses to delete them. Hakai works around this by renaming subfolders to shorter paths before removing them.

## Features

- Removes files and folders with long paths.
- Accepts a single file or a whole folder.
- Refuses the disk root, your home folder, the folder you are in (and anything above them) and system folders.
- Symbolic links are removed, never followed: the folder they point to is left untouched.
- Hakai energy animation in the terminal, with a counter of destroyed items.
- No animation when the output is not a terminal (pipes, logs, CI).

## How it works

```mermaid
flowchart LR
  A["app.js<br/>reads the path argument"] --> G["src/guard.js<br/>refuses protected paths"]
  G --> B["src/deleter.js<br/>walk, rename, unlink, rmdir"]
  A --> C["src/animator.js<br/>draws frames, counts items"]
  B -- "onDelete(path)" --> C
  C --> D["src/hakaiFrame.js<br/>renders one frame"]
  B -- "onError(message)" --> A
```

For each subfolder, `src/deleter.js` renames it to `<root><n>` (a short sibling path of the target), empties it and removes it. If an entry cannot be deleted, its folder is renamed back to the original path before the error is reported. Errors are collected and printed to stderr after the run; trailing path separators are stripped before deletion so a symlink root is unlinked instead of followed.

## Installation

```bash
yarn global add hakai
# or
npm install -g hakai
# or, without installing
npx hakai "D:\My Folder"
```

Hakai runs on Node.js; the test suite needs Node.js 18 or later.

## Usage

```bash
hakai "D:\My Folder"
```

> Use quotes when the path contains spaces. Unquoted extra arguments are rejected (exit 2) and nothing is deleted.

### Protected paths

A typo or an empty variable can turn a path into `/`, `~` or `..`. Hakai refuses these with exit code 2 and deletes nothing:

```text
$ hakai ..
[HAKAI] Recusado: .. contém a pasta em que você está. Nada foi apagado.
```

To delete the folder you are in, go up one level first: `cd .. && hakai "my-folder"`.

Running without a path prints the usage line (output is in Portuguese):

```text
$ hakai
[HAKAI] Utilize `$ hakai "<caminho>"` (Não se esqueça das aspas)
```

When the run ends it prints `[HAKAI] Exclusão concluída: <path>`; if any entry could not be deleted it prints `[HAKAI] Exclusão incompleta: <path> (N erro(s))` and lists the errors on stderr. Hakai has no flags or environment variables.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Target removed successfully. |
| `1` | Target path does not exist, or some entries could not be deleted. |
| `2` | Usage error: missing path or extra arguments. Nothing is deleted. |

## Known limitations

- Deletion is permanent: nothing goes to the recycle bin and there is no confirmation prompt.
- Messages are in Portuguese only.

## Development

```bash
npm test
```

Tests use `node:test`, which ships with Node.js 18 or later.

## License

MIT, as declared in [`package.json`](package.json).

---

<p align="center"><sub>Hakai is the destruction power wielded by the Gods of Destruction in Dragon Ball Super.</sub></p>
