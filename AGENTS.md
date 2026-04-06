# AGENTS.md

<!-- tapsrc:start -->

## Package Source

This project uses `tapsrc` to store local copies of dependency source code in `.tapsrc/`.
Check `.tapsrc/.tapsrc-manifest.json` to see what packages are available and where they live.

When types or docs aren't enough to answer a question, read the source directly from `.tapsrc/<package>/`.

### Need a package that isn't there yet?

```bash
tapsrc <package>              # npm            (e.g. tapsrc lodash)
tapsrc --gem <package>        # RubyGems       (e.g. tapsrc --gem rails)
tapsrc --pip <package>        # PyPI           (e.g. tapsrc --pip requests)
```

<!-- tapsrc:end -->
