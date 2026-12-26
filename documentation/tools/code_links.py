"""MkDocs hook: turns the "Code references" of each page into links to the dashboard's code on GitHub.

In every "## Code references" section, a backticked file name (`queries.js`, `public/index.html`) becomes a link to that file, and the
backticked names after it (`renderStats()`, `SHOWN`) become links to the line where each is defined. Links are pinned to one commit
of the public repository (on the GitHub build, the commit being built; locally, origin/main), so they keep pointing at the code the docs describe even after the
code changes. The line numbers are looked up again at every build, from that commit's files.

A name that cannot be found is left as plain text and listed as a warning, so `mkdocs build --strict` stops on a stale reference.

Settings (mkdocs.yml, extra):  code_repo: https://github.com/<owner>/<repo>    code_path: .. (the documentation lives in the dashboard's
repository, in documentation/); the environment variable CODE_PATH overrides code_path.
"""
import logging
import os
import re
import subprocess
from pathlib import Path

log = logging.getLogger("mkdocs.hooks.code_links")
TICK = re.compile(r"`([^`]+)`")
FILE = re.compile(r"^[\w./-]+\.(js|mjs|html|sql|yml|json|py)$")
state = {}


def _git(*args):
    return subprocess.run(["git", "-C", state["path"], *args], capture_output=True, text=True, check=True).stdout


def on_config(config):
    extra = config.get("extra", {})
    # CODE_PATH (environment) overrides extra.code_path: on the GitHub build, the dashboard is checked out inside the workspace
    code_path = os.environ.get("CODE_PATH") or extra.get("code_path", "")
    state.update(repo=extra.get("code_repo"), path=str((Path(config["config_file_path"]).parent / code_path).resolve()))
    try:
        if os.environ.get("GITHUB_SHA"):         # the GitHub build: the commit being built, so the links match these docs exactly
            state["commit"] = _git("rev-parse", os.environ["GITHUB_SHA"]).strip()
        else:                                    # locally: the latest commit on GitHub, so the links open
            try:
                state["commit"] = _git("rev-parse", "origin/main").strip()
            except subprocess.CalledProcessError:
                state["commit"] = _git("rev-parse", "HEAD").strip()
        state["date"] = _git("log", "-1", "--format=%cs", state["commit"]).strip()
    except Exception as e:  # no clone: the references stay as plain text
        log.warning(f"code_links: no repository at {state['path']} ({e}); code references are not linked")
        state["commit"] = None
    state["files"] = {}
    config.setdefault("extra", {})["code_commit"] = state.get("commit")
    return config


def _lines(path):
    if path not in state["files"]:
        try:
            state["files"][path] = _git("show", f"{state['commit']}:{path}").splitlines()
        except subprocess.CalledProcessError:
            state["files"][path] = None
    return state["files"][path]


def _definition(lines, name):
    """The line (1-based) where a function, constant or variable is defined."""
    pats = [rf"\bfunction\s+{re.escape(name)}\s*\(", rf"\b(const|let|var)\s+{re.escape(name)}\b", rf"\b(const|let|var)\s+[^;]*,\s*{re.escape(name)}\s*=", rf"^\s*(async\s+)?{re.escape(name)}\s*\([^)]*\)\s*\{{",
            rf"^def\s+{re.escape(name)}\b", rf"\bCREATE TABLE IF NOT EXISTS\s+{re.escape(name)}\b", rf"^\s*{re.escape(name)}:\s"]
    for p in pats:
        rx = re.compile(p)
        for i, line in enumerate(lines, 1):
            if rx.search(line):
                return i
    return None


def _link_line(line, page):
    out, current, pos = [], None, 0
    for m in TICK.finditer(line):
        token = m.group(1)
        out.append(line[pos:m.start()])
        pos = m.end()
        base = f"{state['repo']}/blob/{state['commit']}"
        if FILE.match(token) and _lines(token) is not None:
            current = token
            out.append(f"[`{token}`]({base}/{token})")
            continue
        name = token[:-2] if token.endswith("()") else token
        lines = _lines(current) if current else None
        n = _definition(lines, name) if lines and re.fullmatch(r"[A-Za-z_$][\w$]*", name) else None
        if n:
            out.append(f"[`{token}`]({base}/{current}#L{n})")
        else:
            if current and (token.endswith("()") or name.isupper()):
                log.warning(f"code_links: {page.file.src_path}: `{token}` not found in {current} at {state['commit'][:7]}")
            out.append(m.group(0))
    out.append(line[pos:])
    return "".join(out)


def on_page_markdown(markdown, page, config, files):
    if not state.get("commit") or "## Code references" not in markdown:
        return markdown
    head, _, rest = markdown.partition("## Code references")
    body, sep, tail = rest.partition("\n## ")
    linked = "\n".join(_link_line(l, page) if l.lstrip().startswith("-") else l for l in body.split("\n"))
    note = (f"\n*Links open the code on GitHub as of commit [`{state['commit'][:7]}`]({state['repo']}/tree/{state['commit']}) "
            f"({state['date']}).*\n")
    return head + "## Code references" + linked.rstrip("\n") + "\n" + note + ("\n" + sep + tail if sep else "")
