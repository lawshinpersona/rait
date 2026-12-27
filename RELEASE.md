# Release

## Prepare

Set `version` in `manifest.json`, then copy it to the other version fields:

```bash
make
```

Review the version files and commit them.

## Tag

After the version commit is on a clean tree:

```bash
make release
```

This creates a local annotated tag `vx.y.z`. It does not push.
`make` fails if the current commit is tagged and that tag is not `v` plus the
`manifest.json` version.

## Publish

Push the tag when ready:

```bash
git push origin vx.y.z
```

The Build and Release XPI workflow builds the add-on and creates the GitHub
release from that tag.
