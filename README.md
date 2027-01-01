<h1 align="center">Hakai 破壊</h1>

<p align="center">
  <img src="docs/hakai.gif" alt="Hakai deleting a node_modules folder with 75,001 items in a terminal, with the counter, the elapsed time and the rate" width="720">
</p>

<p align="center">
  <b>Deletes folders and files that the system refuses to remove, in style.</b>
</p>

<p align="center">
  <a href="https://github.com/juninmd/Hakai/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/juninmd/Hakai/validate.yml?branch=master&style=flat-square&label=build" alt="Build status of the Validate workflow"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License: MIT"></a>
</p>

---

## Why it exists

On older Node.js versions, `node_modules` folders end up with very long paths. On Windows, the system refuses to delete them. Hakai works around this by renaming deep subfolders to shorter paths before removing them.

## Features

- Removes files and folders with long paths.
- Accepts a single file or a whole folder.
- Refuses the disk root, your home folder, the folder you are in (and anything above them) and system folders.
- Symbolic links are removed, never followed: the folder they point to is left untouched.
- Hakai energy animation in the terminal, with a counter of destroyed items.
- `--dry-run` shows what would go, without touching anything.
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

`src/deleter.js` deletes in place. Only a folder whose path passes 200 characters is first renamed to `<root><n>`, a short sibling of the target, so the paths below it stay short. If an entry cannot be deleted, a renamed folder goes back to its original path before the error is reported. Errors are collected and printed to stderr after the run; trailing path separators are stripped before deletion so a symlink root is unlinked instead of followed.

## Installation

```bash
npm install -g github:juninmd/Hakai
# or, without installing
npx github:juninmd/Hakai "D:\My Folder"
```

> [!WARNING]
> Do not use `npm install -g hakai` or `npx hakai`. The version on npm is still `1.0.0`, from 2018, and it follows symbolic links: it deletes the files of the folder the link points to, even outside the target. This repository only removes the link.

Hakai runs on Node.js; the test suite needs Node.js 22 or later.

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

When the run ends it prints `[HAKAI] Exclusão concluída: <path>`; if any entry could not be deleted it prints `[HAKAI] Exclusão incompleta: <path> (N erro(s))` and lists the errors on stderr. Hakai reads no environment variables.

## Options

| Option | What it does |
| --- | --- |
| `-n`, `--dry-run` | Counts files, folders and size, lists the 10 largest files, and deletes nothing. |
| `-h`, `--help` | Prints the usage, the options and the exit codes. |
| `-v`, `--version` | Prints the version. |

Look before you delete:

```text
$ hakai node_modules --dry-run
[HAKAI] Simulação: node_modules
  3 arquivos, 3 pastas, 2.4 MB
  Maiores arquivos:
      2.0 MB  node_modules/big/dist/bundle.js
    390.6 KB  node_modules/big/index.js
        12 B  node_modules/a.js
Nada foi apagado.
```

An unknown option stops with exit code 2 instead of being read as a path. For a name that starts with `-`, write `hakai "./-name"`.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Target removed successfully, or `--dry-run`, `--help` or `--version` finished. |
| `1` | Target path does not exist, or some entries could not be deleted. |
| `2` | Usage error: missing path, extra arguments or unknown option. Nothing is deleted. |

## Known limitations

- Deletion is permanent: nothing goes to the recycle bin and there is no confirmation prompt. Use `--dry-run` to check first.
- Messages are in Portuguese only.

## Development

```bash
npm test                 # unit and CLI tests
node scripts/bench.js    # time the deletion of 24,001 synthetic items in a temp folder
```

Tests use `node:test`, which ships with Node.js 22 or later (Node 18 and 20 are end of life).

## License

[MIT](LICENSE).

---

<p align="center"><sub>Hakai is the destruction power wielded by the Gods of Destruction in Dragon Ball Super.</sub></p>
