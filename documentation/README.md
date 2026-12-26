# boldbot.io documentation

The documentation of the data behind [boldbot.io](https://boldbot.io), the redemption tracker and trove explorer for Liquity V2:
the protocol concepts, the data sources, every section of the site (data, transformations, how it is drawn), the dataset and its
weekly releases, and reference queries that reproduce the site's figures.

- `docs/` the documentation, in Markdown; `mkdocs.yml` its structure (MkDocs with the Material theme)
- `drafts/` working drafts and the list of open topics (not published)
- `tools/make_figures.py` draws the figures in `docs/assets/figures/` from the dated inputs in `figure-data/`
  (run with a Python that has matplotlib)

Build it locally, from this folder: `pip install -r requirements.txt`, then `mkdocs serve` (versions pinned: MkDocs 2.0 will not run the Material theme).

Data: [CC BY 4.0](LICENSE-DATA.md) · code (queries and scripts): [MIT](LICENSE).

## Links to the code

The "Code references" at the end of each site page link to the dashboard's code on GitHub. `tools/code_links.py` (an MkDocs hook)
does it at every build: it finds the line where each referenced function or constant is defined, in the repository this folder belongs
to, and links to it, pinned to one commit (on the GitHub build, the commit being built; locally, `origin/main`). A reference that no
longer exists is reported as a warning, and `mkdocs build --strict` stops on it.

## Publishing

The documentation is published at **docs.boldbot.io** by GitHub Pages, from this repository. `.github/workflows/docs.yml` (at the
repository's root) builds it with `mkdocs build --strict` on every push to `main` and on demand, and deploys it. Because every code
change rebuilds the docs, a change that removes a documented function or breaks a link shows at once as a failed run; the published
documentation then keeps its previous version.

`docs/CNAME` holds the custom domain; the DNS record is a CNAME from `docs.boldbot.io` to `oordinal.github.io`.
